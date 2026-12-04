import assert from "node:assert/strict";
import { test } from "node:test";
import { addEntry, buildAnnotation, formatDictLine, formatNumber } from "./convert-skk-dict.ts";

// --- formatNumber ---

test("formatNumber: 4桁以上はカンマ区切り", () => {
  assert.deepStrictEqual(formatNumber(1131), "1,131");
});

test("formatNumber: 3桁以下はそのまま", () => {
  assert.deepStrictEqual(formatNumber(999), "999");
});

test("formatNumber: 0", () => {
  assert.deepStrictEqual(formatNumber(0), "0");
});

// --- buildAnnotation ---

test("buildAnnotation: 標高と都道府県の両方", () => {
  assert.deepStrictEqual(
    buildAnnotation(3776, ["静岡県", "山梨県"], undefined),
    "3,776m 静岡県,山梨県",
  );
});

test("buildAnnotation: 標高のみ", () => {
  assert.deepStrictEqual(buildAnnotation(1131, undefined, undefined), "1,131m");
});

test("buildAnnotation: 都道府県のみ", () => {
  assert.deepStrictEqual(buildAnnotation(undefined, ["北海道"], undefined), "北海道");
});

test("buildAnnotation: 都道府県3県", () => {
  assert.deepStrictEqual(
    buildAnnotation(2899, ["埼玉県", "山梨県", "長野県"], undefined),
    "2,899m 埼玉県,山梨県,長野県",
  );
});

test("buildAnnotation: 両方なし → undefined", () => {
  assert.deepStrictEqual(buildAnnotation(undefined, undefined, undefined), undefined);
});

test("buildAnnotation: 空配列 → 標高のみ", () => {
  assert.deepStrictEqual(buildAnnotation(100, [], undefined), "100m");
});

test("buildAnnotation: parent あり", () => {
  assert.deepStrictEqual(
    buildAnnotation(1841, ["山形県", "宮城県"], "蔵王山"),
    "1,841m 山形県,宮城県 蔵王山の一座",
  );
});

test("buildAnnotation: parent のみ", () => {
  assert.deepStrictEqual(buildAnnotation(undefined, undefined, "蔵王山"), "蔵王山の一座");
});

// --- addEntry ---

test("addEntry: 基本追加", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "ふじさん", "富士山", "3,776m");
  assert.deepStrictEqual(dict.get("ふじさん"), [
    {
      kanji: "富士山",
      annotation: "3,776m",
    },
  ]);
});

test("addEntry: 同一漢字の重複は追加しない", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "ふじさん", "富士山", "3,776m");
  addEntry(dict, "ふじさん", "富士山", undefined);
  assert.deepStrictEqual(dict.get("ふじさん")!.length, 1);
});

test("addEntry: annotation なし → あり で置き換え", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "ふじさん", "富士山", undefined);
  addEntry(dict, "ふじさん", "富士山", "3,776m");
  assert.deepStrictEqual(dict.get("ふじさん")!.length, 1);
  assert.deepStrictEqual(dict.get("ふじさん")![0].annotation, "3,776m");
});

test("addEntry: 空文字の読みは無視", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "", "富士山", undefined);
  assert.deepStrictEqual(dict.size, 0);
});

test("addEntry: 空文字の漢字は無視", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "ふじさん", "", undefined);
  assert.deepStrictEqual(dict.size, 0);
});

test("addEntry: 同一漢字でも annotation が違えば別候補", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "こまがたけ", "駒ヶ岳", "1,158m 秋田県");
  addEntry(dict, "こまがたけ", "駒ヶ岳", "2,956m 長野県");
  addEntry(dict, "こまがたけ", "駒ヶ岳", "2,967m 山梨県,長野県");
  assert.deepStrictEqual(dict.get("こまがたけ")!.length, 3);
  assert.deepStrictEqual(dict.get("こまがたけ")![0].annotation, "1,158m 秋田県");
  assert.deepStrictEqual(dict.get("こまがたけ")![1].annotation, "2,956m 長野県");
  assert.deepStrictEqual(dict.get("こまがたけ")![2].annotation, "2,967m 山梨県,長野県");
});

test("addEntry: 完全一致（漢字+annotation）は重複追加しない", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "こまがたけ", "駒ヶ岳", "1,158m 秋田県");
  addEntry(dict, "こまがたけ", "駒ヶ岳", "1,158m 秋田県");
  assert.deepStrictEqual(dict.get("こまがたけ")!.length, 1);
});

test("addEntry: 同一読みに異なる漢字を追加", () => {
  const dict = new Map<string, { kanji: string; annotation: string | undefined }[]>();
  addEntry(dict, "こまがたけ", "駒ヶ岳", "1,131m 北海道");
  addEntry(dict, "こまがたけ", "駒ケ岳", "1,500m 秋田県");
  assert.deepStrictEqual(dict.get("こまがたけ")!.length, 2);
});

// --- formatDictLine ---

test("formatDictLine: annotation あり", () => {
  const line = formatDictLine("ふじさん", [
    { kanji: "富士山", annotation: "3,776m 静岡県,山梨県" },
  ]);
  assert.deepStrictEqual(line, "ふじさん /富士山;3,776m 静岡県,山梨県/");
});

test("formatDictLine: annotation なし", () => {
  const line = formatDictLine("たかおさん", [{ kanji: "高尾山", annotation: undefined }]);
  assert.deepStrictEqual(line, "たかおさん /高尾山/");
});

test("formatDictLine: 複数候補", () => {
  const line = formatDictLine("こまがたけ", [
    { kanji: "駒ヶ岳", annotation: "1,131m 北海道" },
    { kanji: "駒ケ岳", annotation: "1,500m 秋田県" },
  ]);
  assert.deepStrictEqual(line, "こまがたけ /駒ヶ岳;1,131m 北海道/駒ケ岳;1,500m 秋田県/");
});
