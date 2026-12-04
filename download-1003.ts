/**
 * 国土地理院「日本の主な山岳一覧（1003山）」の GeoJSON (ZIP) をダウンロードする。
 */

import { constants } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import https from "node:https";

// ファイル名に版の日付が入っており、国土地理院が版を更新すると URL が変わる (20260130 -> 20260331 で確認)。
// 旧 URL はトップページへ転送されるので、このスクリプトは 302 のエラーで止まる。
// そのときは掲載ページ https://www.gsi.go.jp/kihonjohochousa/kihonjohochousa41139.html で現行の URL を確かめる。
const SOURCE_URL = "https://www.gsi.go.jp/KOKUJYOHO/MOUNTAIN/1003zan20260331.zip";
const DIST_DIR = new URL("./dist/", import.meta.url);
const DEST = new URL("1003zan.zip", DIST_DIR);

function download(): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      SOURCE_URL,
      // www.gsi.go.jp は古い方式の TLS 再ネゴシエーションを要求し、Node の既定では接続できない。
      // この取得に限って SSL_OP_LEGACY_SERVER_CONNECT で許可する。
      { secureOptions: constants.SSL_OP_LEGACY_SERVER_CONNECT },
      (res) => {
        // 転送 (3xx) は追わずエラーにする。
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
