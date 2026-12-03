import { gcm } from "@noble/ciphers/aes.js";
import { concatBytes } from "@noble/ciphers/utils.js";
import { p256 } from "@noble/curves/nist.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

const ascii = texto => Uint8Array.from(texto, caracter => caracter.charCodeAt(0));

export function claveValida(privada) {
  return p256.utils.isValidSecretKey(privada);
}

export function clavePublica(privada) {
  return p256.getPublicKey(privada, false);
}

export function publicaValida(publica) {
  if (publica.length !== 65 || publica[0] !== 4) return false;
  try {
    p256.Point.fromBytes(publica);
    return true;
  } catch (_) {
    return false;
  }
}

export function firmaJwt(mensaje, privada) {
  return p256.sign(mensaje, privada, { prehash: true, format: "compact" });
}

export function cifrarMensaje(mensaje, publicaDispositivo, auth, privadaEfimera, sal) {
  // RFC 8291. El receptor y el emisor web push usan claves P-256 sin comprimir.
  const publicaEfimera = clavePublica(privadaEfimera);
  const secreto = p256.getSharedSecret(privadaEfimera, publicaDispositivo, false).slice(1, 33);
  const info = concatBytes(ascii("WebPush: info\0"), publicaDispositivo, publicaEfimera);
  const material = hkdf(sha256, secreto, auth, info, 32);
  const clave = hkdf(sha256, material, sal, ascii("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(sha256, material, sal, ascii("Content-Encoding: nonce\0"), 12);
  const cifrado = gcm(clave, nonce).encrypt(concatBytes(mensaje, Uint8Array.of(2)));
  // Tamaño del registro de 4096 bytes en orden de red, seguido por la clave efímera.
  return concatBytes(sal, Uint8Array.of(0, 0, 16, 0, publicaEfimera.length), publicaEfimera, cifrado);
}
