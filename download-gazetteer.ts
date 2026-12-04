/**
 * 国土地理院「地名集日本」PDF をダウンロードする。
 */

import { constants } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import https from "node:https";

const SOURCE_URL = "https://www.gsi.go.jp/common/000238259.pdf";
const DIST_DIR = new URL("./dist/", import.meta.url);
const DEST = new URL("gazetteer.pdf", DIST_DIR);

function download(): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      SOURCE_URL,
      // www.gsi.go.jp は古い方式の TLS 再ネゴシエーションを要求し、Node の既定では接続できない。
      // この取得に限って SSL_OP_LEGACY_SERVER_CONNECT で許可する。
      { secureOptions: constants.SSL_OP_LEGACY_SERVER_CONNECT },
      (res) => {
        // 転送 (3xx) は追わずエラーにする。転送先が HTML を返しても成功扱いで保存してしまわないため。
        // URL が変わったら SOURCE_URL を直す。
        if (res.statusCode !== 200) {
          res.resume();
          const location = res.headers.location ? ` (Location: ${res.headers.location})` : "";
          reject(new Error(`${res.statusCode} ${res.statusMessage}: ${SOURCE_URL}${location}`));
          return;
        }
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => resolve(Buffer.concat(chunks)));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
  });
}

async function main() {
  await mkdir(DIST_DIR, { recursive: true });

  console.log(`Downloading ${SOURCE_URL} ...`);
  const data = await download();
  await writeFile(DEST, data);
  console.log(`  -> ${DEST.pathname} (${(data.byteLength / 1024).toFixed(0)} KB)`);
}

if (import.meta.main) {
  main();
}
