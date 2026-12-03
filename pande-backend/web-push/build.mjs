import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const licenses = await Promise.all(["ciphers", "curves", "hashes"].map(name =>
  readFile(new URL(`./node_modules/@noble/${name}/LICENSE`, import.meta.url), "utf8")
));

await build({
  entryPoints: [fileURLToPath(new URL("./crypto.mjs", import.meta.url))],
  outfile: fileURLToPath(new URL("../AvisosPedidosCrypto.gs", import.meta.url)),
  globalName: "PandePushCrypto",
  format: "iife",
  platform: "neutral",
  target: "es2020",
  bundle: true,
  minify: true,
  legalComments: "none",
  banner: { js: `/* Compilado desde web-push/crypto.mjs.
${[...new Set(licenses)].join("\n\n")}
*/` }
});
