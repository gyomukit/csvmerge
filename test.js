// node test.js
const assert = require("assert");
const C = require("./csvmerge.js");
let n = 0;
const t = (name, fn) => { fn(); n++; };

t("引用符・改行・カンマ", () => {
  assert.deepStrictEqual(C.parse('a,b\r\n"x,1","he said ""hi"""\n"two\nlines",3'), [["a", "b"], ["x,1", 'he said "hi"'], ["two\nlines", "3"]]);
});
t("末尾の空行と空欄", () => assert.deepStrictEqual(C.parse("a,b,\n1,,3\n\n"), [["a", "b", ""], ["1", "", "3"]]));
t("タブ区切り", () => assert.deepStrictEqual(C.parse("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]));
t("UTF-8 と BOM", () => {
  const r = C.decode(new Uint8Array([0xEF, 0xBB, 0xBF, ...Buffer.from("氏名,金額")]));
  assert.deepStrictEqual(r, { text: "氏名,金額", encoding: "UTF-8" });
});
t("Shift_JIS", () => {
  // 「氏名」を Shift_JIS で
  const r = C.decode(new Uint8Array([0x8E, 0x81, 0x96, 0xBC]));
  assert.deepStrictEqual(r, { text: "氏名", encoding: "Shift_JIS" });
});
t("列名で揃える", () => {
  const r = C.merge([
    { name: "4月.csv", rows: [["日付", "金額"], ["4/1", "100"]] },
    { name: "5月.csv", rows: [["金額", "日付", "担当"], ["200", "5/1", "佐藤"]] },
  ], { fileColumn: true });
  assert.deepStrictEqual(r.header, ["ファイル名", "日付", "金額", "担当"]);
  assert.deepStrictEqual(r.rows, [["4月.csv", "4/1", "100", ""], ["5月.csv", "5/1", "200", "佐藤"]]);
});
t("見出しなし", () => {
  const r = C.merge([{ name: "a", rows: [["1", "2"]] }, { name: "b", rows: [["3", "4", "5"]] }], { header: false });
  assert.deepStrictEqual(r.header, ["列1", "列2", "列3"]);
  assert.deepStrictEqual(r.rows, [["1", "2", ""], ["3", "4", "5"]]);
});
t("はみ出しと空ファイル", () => {
  const r = C.merge([{ name: "a", rows: [["x"], ["1", "9"]] }, { name: "b", rows: [] }]);
  assert.strictEqual(r.notes.length, 2);
  assert.deepStrictEqual(r.rows, [["1"]]);
});
t("同じ見出しが2つ", () => {
  const r = C.merge([{ name: "a", rows: [["x", "x"], ["1", "2"]] }]);
  assert.deepStrictEqual(r.header, ["x", "x(2)"]);
});
t("書き出し", () => {
  assert.strictEqual(C.toCSV(["a", "b"], [["1,2", 'q"']]), '﻿a,b\r\n"1,2","q"""\r\n');
});
t("往復", () => {
  const rows = [["a", "b"], ["x\ny", "z"]];
  const out = C.toCSV(rows[0], rows.slice(1)).slice(1);
  assert.deepStrictEqual(C.parse(out), rows);
});
console.log(n + " 件すべて通りました");
