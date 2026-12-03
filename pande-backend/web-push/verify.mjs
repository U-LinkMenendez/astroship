import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createHash, createPublicKey, hkdfSync, randomBytes, randomUUID, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const archivo = ruta => readFileSync(new URL(ruta, import.meta.url), "utf8");
const fuente = process.env.PANDE_CODE_ENSAYO
  ? readFileSync(process.env.PANDE_CODE_ENSAYO, "utf8")
  : archivo("../Code.gs");
const mismaFecha = "2026-12-03T18:00:00Z";
let ahora = Number(new Date(mismaFecha));
class Reloj extends Date {
  constructor(...args) { super(...(args.length ? args : [ahora])); }
  static now() { return ahora; }
}
class Hoja {
  constructor(filas = []) { this.filas = filas; }
  getLastRow() { return this.filas.length; }
  getLastColumn() { return Math.max(1, ...this.filas.map(fila => fila.length)); }
  getMaxColumns() { return Math.max(26, this.getLastColumn()); }
  insertColumnsAfter() {}
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
  getRange(fila, columna, alto = 1, ancho = 1) {
    const matriz = fn => Array.from({ length: alto }, (_, i) =>
      Array.from({ length: ancho }, (_, j) => fn(fila - 1 + i, columna - 1 + j, i, j)));
    const getValues = () => matriz((f, c) => this.filas[f]?.[c] ?? "");
    const setValues = valores => matriz((f, c, i, j) => {
      this.filas[f] ??= [];
      this.filas[f][c] = valores[i][j];
    });
    return { getValues, getValue: () => getValues()[0][0], setValues,
      setValue: valor => setValues([[valor]]), clearContent: () => setValues(matriz(() => "")) };
  }
}
const pedidos = new Hoja([["Pedidos"], [], []]);
const usuarios = new Hoja([
  ["Usuario"],
  ["U-DZ", "Ensayo Dzityá", "", "sal", "DZITYA", "Dzityá", "tienda", true],
  ["U-LA", "Ensayo Lavín", "", "sal", "LAVIN", "García Lavín", "tienda", true],
  ["U-TE", "Ensayo Temozón", "", "sal", "TEMOZON", "Temozón Norte", "tienda", true]
]);
const tiendas = new Hoja([
  ["ID", "Nombre"],
  ["DZITYA", "Dzityá", "", 0, 0, "", true],
  ["LAVIN", "García Lavín", "", 0, 0, "", true],
  ["TEMOZON", "Temozón Norte", "", 0, 0, "", true]
]);
const config = new Hoja([["Config"], [], [], ["Token Admin Master", "ensayo-master"]]);
const hojas = new Map([["Pedidos", pedidos], ["Usuarios", usuarios], ["Tiendas", tiendas], ["Config", config]]);
const propiedades = new Map();
const cache = new Map();
const disparadores = [];
const envios = [];
const dispositivos = new Map();
const respuestas = new Map();
const bytes = array => [...array].map(n => n > 127 ? n - 256 : n);
const respuesta = codigo => ({ getResponseCode: () => codigo });
const ss = { getSheetByName: k => hojas.get(k), insertSheet: k => { const hoja = new Hoja(); hojas.set(k, hoja); return hoja; } };

function verificarEnvio(opciones) {
  const receptor = dispositivos.get(opciones.url);
  assert.ok(receptor, "No se permiten envíos fuera de los dispositivos de prueba");
  assert.equal(opciones.followRedirects, false);
  const contenido = Buffer.from(opciones.payload);
  const sal = contenido.subarray(0, 16);
  assert.equal(contenido.readUInt32BE(16), 4096);
  assert.equal(contenido[20], 65);
  const publicaEfimera = contenido.subarray(21, 86);
  const secreto = receptor.ecdh.computeSecret(publicaEfimera);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), receptor.publica, publicaEfimera]);
  const ikm = hkdfSync("sha256", secreto, receptor.auth, info, 32);
  const clave = hkdfSync("sha256", ikm, sal, "Content-Encoding: aes128gcm\0", 16);
  const nonce = hkdfSync("sha256", ikm, sal, "Content-Encoding: nonce\0", 12);
  const decipher = createDecipheriv("aes-128-gcm", Buffer.from(clave), Buffer.from(nonce));
  decipher.setAuthTag(contenido.subarray(-16));
  const claro = Buffer.concat([decipher.update(contenido.subarray(86, -16)), decipher.final()]);
  assert.equal(claro.at(-1), 2);
  const [, jwt, llave] = /^vapid t=([\w.-]+), k=([\w-]+)$/.exec(opciones.headers.Authorization);
  assert.equal(opciones.headers["Content-Encoding"], "aes128gcm");
  assert.match(opciones.headers.Topic, /^[\w-]{32}$/);
  const [header, claims, firma] = jwt.split(".");
  const publica = Buffer.from(llave, "base64url");
  const key = createPublicKey({ key: { kty: "EC", crv: "P-256",
    x: publica.subarray(1, 33).toString("base64url"), y: publica.subarray(33).toString("base64url") }, format: "jwk" });
  assert.equal(verify("sha256", Buffer.from(header + "." + claims),
    { key, dsaEncoding: "ieee-p1363" }, Buffer.from(firma, "base64url")), true);
  assert.equal(JSON.parse(Buffer.from(claims, "base64url")).aud, new URL(opciones.url).origin);
  const datos = JSON.parse(claro.subarray(0, -1));
  assert.ok(Object.keys(datos).every(k => ["prueba", "folio", "sucursal"].includes(k)));
  envios.push({ destino: receptor.token, datos, topic: opciones.headers.Topic });
  return respuesta(respuestas.get(receptor.token) || 201);
}

const consola = Object.assign({}, console, { log: () => {} });
const sandbox = vm.createContext({
  console: consola, Date: Reloj,
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
  ContentService: { MimeType: { JSON: "application/json" }, createTextOutput: s => ({ texto: s, setMimeType() { return this; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => propiedades.get(k), setProperty: (k, v) => propiedades.set(k, v) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k), put: (k, v) => cache.set(k, v) }) },
  ScriptApp: {
    getProjectTriggers: () => disparadores.map(fn => ({ getHandlerFunction: () => fn })),
    newTrigger: fn => ({ timeBased() { return this; }, everyMinutes(n) { assert.equal(n, 1); return this; }, create() { disparadores.push(fn); } })
  },
  Utilities: {
    DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" }, getUuid: randomUUID,
    base64EncodeWebSafe: array => Buffer.from(array).toString("base64url"),
    base64DecodeWebSafe: s => bytes(Buffer.from(s, "base64url")),
    newBlob: s => ({ getBytes: () => bytes(Buffer.from(s)) }),
    computeDigest: (metodo, s) => bytes(createHash(metodo).update(s).digest()),
    formatDate: (_, __, formato) => { assert.equal(formato, "yyyyMMdd"); return "20261203"; }
  },
  UrlFetchApp: { fetch: (url, restantes) => verificarEnvio({ url, ...restantes }), fetchAll: lista => lista.map(verificarEnvio) }
});
const evaluar = codigo => vm.runInContext(codigo, sandbox);
evaluar("Uint8Array.prototype.toHex = undefined; Uint8Array.fromHex = undefined;");
evaluar(fuente.includes("const PANDE_AVISOS")
  ? fuente
  : fuente + "\n" + archivo("../AvisosPedidosCrypto.gs") + "\n" + archivo("../AvisosPedidos.gs"));
for (const [i, clave] of ["ensayo-dz", "ensayo-la", "ensayo-te"].entries()) {
  usuarios.filas[i + 1][2] = evaluar(`hashAccessToken("${clave}", "sal")`);
}
const operar = (panel, token, operacion, datos = {}) => {
  const contents = JSON.stringify({ action: "avisosPedidos", panel, token, operacion, ...datos });
  return JSON.parse(sandbox.doPost({ postData: { contents } }).texto);
};

sandbox.prepararAvisosPedidos();
const llaveInicial = operar("master", "ensayo-master", "estado").clavePublica;
sandbox.prepararAvisosPedidos();
assert.deepEqual(disparadores, ["despacharAvisosPedidos"]);
assert.equal(operar("master", "ensayo-master", "estado").clavePublica, llaveInicial);
assert.equal(operar("master", "ensayo-dz", "estado").ok, false);
assert.equal(operar("admin", "ensayo-incorrecto", "estado").ok, false);
const suscripciones = {};
for (const [indice, token] of ["ensayo-master", "ensayo-dz", "ensayo-la", "ensayo-te"].entries()) {
  const panel = indice === 0 ? "master" : "admin";
  const ecdh = createECDH("prime256v1");
  const publica = ecdh.generateKeys();
  const auth = randomBytes(16);
  const endpoint = "https://fcm.googleapis.com/fcm/send/pande-ensayo-" + indice;
  dispositivos.set(endpoint, { token, ecdh, publica, auth });
  const suscripcion = { endpoint, keys: { p256dh: publica.toString("base64url"), auth: auth.toString("base64url") } };
  suscripciones[token] = suscripcion;
  assert.equal(operar(panel, token, "activar", { suscripcion }).ok, true);
  assert.equal(operar(panel, token, "activar", { suscripcion }).ok, true);
  assert.equal(operar(panel, token, "estado", { endpoint }).activo, true);
}
const fake = { ...suscripciones["ensayo-dz"], endpoint: "https://fcm.googleapis.com.ejemplo.test/fcm/send/ensayo" };
assert.equal(operar("admin", "ensayo-dz", "activar", { suscripcion: fake }).ok, false);
assert.equal(operar("admin", "ensayo-dz", "estado", { endpoint: suscripciones["ensayo-la"].endpoint }).activo, false);

function pedido(id, tienda, encolar) {
  const fila = Array(43).fill("");
  Object.assign(fila, {
    0: id, 1: new Date(ahora), 3: "Cliente simulado", 5: "Recoger", 6: "Dirección simulada",
    14: "Nuevo", 24: tienda, 25: tiendas.filas.find(row => row[0] === tienda)[1]
  });
  if (encolar) sandbox.marcarPedidoParaAviso_(pedidos, fila);
  pedidos.filas.push(fila);
}

pedido("P-20261203-00001", "DZITYA", false);
ahora += 1000;
pedido("P-20261203-00002", "DZITYA", true);
pedido("P-20261203-00003", "LAVIN", true);
pedido("P-20261203-00004", "TEMOZON", true);
pedido("P-20261203-01000", "LAVIN", false);
assert.equal(sandbox.generarIdPedido(), "P-20261203-01001");
respuestas.set("ensayo-dz", 503);
respuestas.set("ensayo-te", 410);
sandbox.despacharAvisosPedidos();
assert.deepEqual(envios.map(e => [e.datos.folio, e.destino]), [
  ["P-20261203-00002", "ensayo-master"], ["P-20261203-00002", "ensayo-dz"],
  ["P-20261203-00003", "ensayo-master"], ["P-20261203-00003", "ensayo-la"],
  ["P-20261203-00004", "ensayo-master"], ["P-20261203-00004", "ensayo-te"]
]);
assert.equal(operar("admin", "ensayo-te", "estado", { endpoint: suscripciones["ensayo-te"].endpoint }).activo, false);
ahora += 60_000;
respuestas.delete("ensayo-dz");
sandbox.despacharAvisosPedidos();
sandbox.despacharAvisosPedidos();
assert.equal(envios.length, 7);
assert.equal(envios.at(-1).destino, "ensayo-dz");
assert.equal(envios.at(-1).topic, envios[1].topic);
assert.equal(operar("admin", "ensayo-dz", "pedido", { folio: "P-20261203-00002" }).pedido.nombre_tienda, "Dzityá");
assert.equal(operar("admin", "ensayo-la", "pedido", { folio: "P-20261203-00002" }).ok, false);
assert.equal(operar("master", "ensayo-master", "pedido", { folio: "P-20261203-00002" }).ok, true);
assert.equal(operar("admin", "ensayo-dz", "prueba", { endpoint: suscripciones["ensayo-la"].endpoint }).ok, false);
assert.equal(operar("admin", "ensayo-dz", "prueba", { endpoint: suscripciones["ensayo-dz"].endpoint }).ok, true);
assert.deepEqual(envios.at(-1).datos, { prueba: true, sucursal: "Dzityá", folio: "P-20261203-00002" });
assert.equal(operar("admin", "ensayo-dz", "desactivar", { endpoint: suscripciones["ensayo-dz"].endpoint }).ok, true);
assert.equal(operar("admin", "ensayo-dz", "estado", { endpoint: suscripciones["ensayo-dz"].endpoint }).activo, false);
usuarios.filas[2][7] = false;
pedido("P-20261203-00999", "LAVIN", true);
sandbox.despacharAvisosPedidos();
assert.equal(envios.length, 9);
assert.equal(envios.at(-1).destino, "ensayo-master");
console.log("Web Push verificado: cifrado, firma, tres sucursales, Máster, renovación, reintento, duplicados y folio.");
