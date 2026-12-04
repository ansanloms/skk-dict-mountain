import assert from "node:assert/strict";
import { test } from "node:test";
import {
  katakanaToHiragana,
  parseDegreeMinute,
  parsePageText,
  splitAlias,
} from "./convert-geojson-gazetteer.ts";

// --- katakanaToHiragana ---

test("katakanaToHiragana: 全カタカナ", () => {
  assert.deepStrictEqual(katakanaToHiragana("アトサヌプリ"), "あとさぬぷり");
});

test("katakanaToHiragana: カタカナ+ひらがな混在", () => {
  assert.deepStrictEqual(katakanaToHiragana("アポイだけ"), "あぽいだけ");
});

test("katakanaToHiragana: ひらがなのみはそのまま", () => {
  assert.deepStrictEqual(katakanaToHiragana("ふじさん"), "ふじさん");
});

test("katakanaToHiragana: 漢字混在はカタカナ部分のみ変換", () => {
  assert.deepStrictEqual(katakanaToHiragana("みなみアルプスし"), "みなみあるぷすし");
});

// --- splitAlias ---

test("splitAlias: 末尾（）を分解", () => {
  const result = splitAlias("烏帽子岳（乳頭山）", "えぼしだけ（にゅうとうざん）");
  assert.deepStrictEqual(result, {
    name: "烏帽子岳",
    reading: "えぼしだけ",
    aliases: [{ name: "乳頭山", reading: "にゅうとうざん" }],
  });
});

test("splitAlias: 途中の（）は分解しない", () => {
  const result = splitAlias("火山（硫黄）列島", "かざん（いおう）れっとう");
  assert.deepStrictEqual(result, {
    name: "火山（硫黄）列島",
    reading: "かざん（いおう）れっとう",
    aliases: [],
  });
});

test("splitAlias: 読みだけに（）がある場合", () => {
  const result = splitAlias("蔵王山", "ざおうざん（ざおうさん）");
  assert.deepStrictEqual(result, {
    name: "蔵王山",
    reading: "ざおうざん",
    aliases: [{ name: "", reading: "ざおうさん" }],
  });
});

test("splitAlias: （）なし", () => {
  const result = splitAlias("富士山", "ふじさん");
  assert.deepStrictEqual(result, { name: "富士山", reading: "ふじさん", aliases: [] });
});

test("splitAlias: 名前に（）あるが読みにない", () => {
  const result = splitAlias("冠着山（姨捨山）", "かむりきやま");
  assert.deepStrictEqual(result, {
    name: "冠着山",
    reading: "かむりきやま",
    aliases: [{ name: "姨捨山", reading: "" }],
  });
});

// --- parseDegreeMinute ---

test("parseDegreeMinute: 整数度と整数分", () => {
  // 44°01' = 44 + 1/60 = 44.016666...
  const result = parseDegreeMinute("44°01'");
  assert.deepStrictEqual(Math.round(result * 1_000_000) / 1_000_000, 44.016667);
});

test("parseDegreeMinute: 3桁度数", () => {
  // 144°17' = 144 + 17/60 = 144.283333...
  const result = parseDegreeMinute("144°17'");
  assert.deepStrictEqual(Math.round(result * 1_000_000) / 1_000_000, 144.283333);
});

test("parseDegreeMinute: 分が0", () => {
  const result = parseDegreeMinute("35°00'");
  assert.deepStrictEqual(result, 35);
});

test("parseDegreeMinute: 右シングルクォート", () => {
  const result = parseDegreeMinute("35°30'");
  assert.deepStrictEqual(result, 35.5);
});

test("parseDegreeMinute: プライム記号", () => {
  const result = parseDegreeMinute("35°30′");
  assert.deepStrictEqual(result, 35.5);
});

test("parseDegreeMinute: 分記号なし", () => {
  const result = parseDegreeMinute("35°30");
  assert.deepStrictEqual(result, 35.5);
});

test("parseDegreeMinute: 不正入力で例外", () => {
  assert.throws(
    () => parseDegreeMinute("invalid"),
    (e: unknown) =>
      e instanceof Error && e.message.includes('Failed to parse degree-minute: "invalid"'),
  );
});

test("parseDegreeMinute: 空文字で例外", () => {
  assert.throws(() => parseDegreeMinute(""), Error);
});

// --- parsePageText ---

test("parsePageText: 正常な1エントリ", () => {
  const text = [
    "1",
    "6644",
    "網走川",
    "あばしりがわ",
    "Abashiri Gawa",
    "44°01'",
    "144°17'",
    "River",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].meshCode, "6644");
  assert.deepStrictEqual(entries[0].name, "網走川");
  assert.deepStrictEqual(entries[0].reading, "あばしりがわ");
  assert.deepStrictEqual(entries[0].aliases, []);
  assert.deepStrictEqual(entries[0].romanized, "Abashiri Gawa");
  assert.deepStrictEqual(entries[0].classification, "River");
  assert.deepStrictEqual(Math.round(entries[0].latitude * 1_000_000) / 1_000_000, 44.016667);
  assert.deepStrictEqual(Math.round(entries[0].longitude * 1_000_000) / 1_000_000, 144.283333);
});

test("parsePageText: 複数エントリ", () => {
  const text = [
    "1",
    "5030",
    "足立山",
    "あだちやま",
    "Adachi Yama",
    "33°52'",
    "130°55'",
    "Mountain",
    "2",
    "5640",
    "安達太良山",
    "あだたらやま",
    "Adatara Yama",
    "37°37'",
    "140°17'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 2);
  assert.deepStrictEqual(entries[0].name, "足立山");
  assert.deepStrictEqual(entries[0].classification, "Mountain");
  assert.deepStrictEqual(entries[1].name, "安達太良山");
  assert.deepStrictEqual(entries[1].classification, "Mountain");
});

test("parsePageText: 連番以外の行をスキップ", () => {
  const text = [
    "2021", // ヘッダ的な行（4桁だが連番直後のメッシュコードと区別される）
    "Grid",
    "Japanese(Kanji)",
    "1",
    "5030",
    "足立山",
    "あだちやま",
    "Adachi Yama",
    "33°52'",
    "130°55'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].name, "足立山");
});

test("parsePageText: メッシュコードが4桁でない場合スキップ", () => {
  const text = [
    "1",
    "12345", // 5桁 → スキップ
    "名前",
    "なまえ",
    "Name",
    "35°00'",
    "135°00'",
    "Mountain",
    "2",
    "5030",
    "足立山",
    "あだちやま",
    "Adachi Yama",
    "33°52'",
    "130°55'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].name, "足立山");
});

test("parsePageText: 緯度経度が度分形式でない場合スキップ", () => {
  const text = [
    "1",
    "5030",
    "壊れたデータ",
    "こわれたでーた",
    "Broken Data",
    "not-a-lat",
    "not-a-lon",
    "Mountain",
    "2",
    "5030",
    "足立山",
    "あだちやま",
    "Adachi Yama",
    "33°52'",
    "130°55'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].name, "足立山");
});

test("parsePageText: （）付きエントリの alias 分解", () => {
  const text = [
    "1",
    "5539",
    "烏帽子岳（乳頭山）",
    "えぼしだけ（にゅうとうざん）",
    "Eboshi Dake",
    "39°51'",
    "140°47'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].name, "烏帽子岳");
  assert.deepStrictEqual(entries[0].reading, "えぼしだけ");
  assert.deepStrictEqual(entries[0].aliases, [{ name: "乳頭山", reading: "にゅうとうざん" }]);
});

test("parsePageText: カタカナ reading がひらがなに変換される", () => {
  const text = [
    "1",
    "6544",
    "アトサヌプリ",
    "アトサヌプリ",
    "Atosa Nupuri",
    "43°37'",
    "144°27'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].name, "アトサヌプリ");
  assert.deepStrictEqual(entries[0].reading, "あとさぬぷり");
});

test("parsePageText: カタカナ混在 reading の変換", () => {
  const text = [
    "1",
    "6544",
    "アポイ岳",
    "アポイだけ",
    "Apoi Dake",
    "42°06'",
    "143°01'",
    "Mountain",
  ].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 1);
  assert.deepStrictEqual(entries[0].reading, "あぽいだけ");
});

test("parsePageText: 空テキスト", () => {
  const entries = parsePageText("");
  assert.deepStrictEqual(entries.length, 0);
});

test("parsePageText: データが8行に満たない場合", () => {
  const text = ["1", "5030", "足立山"].join("\n");

  const entries = parsePageText(text);
  assert.deepStrictEqual(entries.length, 0);
});
