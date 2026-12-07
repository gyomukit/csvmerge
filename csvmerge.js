// 複数の CSV を1つにまとめる。ブラウザと Node の両方で動く。
(function (root) {
  "use strict";

  // UTF-8 として読めなければ Shift_JIS として読む。先頭の BOM は外す
  function decode(bytes) {
    try {
      var s = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return { text: s.replace(/^﻿/, ""), encoding: "UTF-8" };
    } catch (e) {
      return { text: new TextDecoder("shift_jis").decode(bytes), encoding: "Shift_JIS" };
    }
  }

  // RFC 4180 の CSV(引用符の中の改行・カンマ・"" に対応)。区切りはカンマかタブ
  function parse(text, delim) {
    delim = delim || (text.split(/\r?\n/, 1)[0].indexOf("\t") >= 0 && text.split(/\r?\n/, 1)[0].indexOf(",") < 0 ? "\t" : ",");
    var rows = [], row = [], f = "", q = false, i = 0, c;
    while (i < text.length) {
      c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { f += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        f += c; i++; continue;
      }
      if (c === '"' && f === "") { q = true; i++; continue; }
      if (c === delim) { row.push(f); f = ""; i++; continue; }
      if (c === "\r" || c === "\n") {
        row.push(f); f = "";
        rows.push(row); row = [];
        if (c === "\r" && text[i + 1] === "\n") i++;
        i++; continue;
      }
      f += c; i++;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return !(r.length === 1 && r[0] === ""); });
  }

  /**
   * files: [{ name, rows }]
   * opts.header: 1行目を見出しとして扱い、列名で揃える(既定 true)
   * opts.fileColumn: 先頭に「ファイル名」の列を足す
   * 返り値: { header, rows, notes }
   */
  function merge(files, opts) {
    opts = opts || {};
    var useHeader = opts.header !== false;
    var notes = [];
    var header = [], index = {}, out = [];
    files.forEach(function (f) {
      if (!f.rows.length) { notes.push(f.name + ":中身が空でした"); return; }
      var body = f.rows, cols;
      if (useHeader) {
        cols = f.rows[0].map(function (h, i) {
          var k = String(h).trim() || ("列" + (i + 1));
          return k;
        });
        // 同じファイルの中で見出しがかぶったら番号を付ける
        var seen = {};
        cols = cols.map(function (k) { if (seen[k]) { seen[k]++; return k + "(" + seen[k] + ")"; } seen[k] = 1; return k; });
        cols.forEach(function (k) { if (!(k in index)) { index[k] = header.length; header.push(k); } });
        body = f.rows.slice(1);
      } else {
        var w = Math.max.apply(null, f.rows.map(function (r) { return r.length; }));
        for (var i = header.length; i < w; i++) { index["列" + (i + 1)] = i; header.push("列" + (i + 1)); }
        cols = header.slice(0, w);
      }
      var extra = 0;
      body.forEach(function (r) {
        var o = new Array(header.length);
        r.forEach(function (v, i) {
          if (i < cols.length) o[index[cols[i]]] = v;
          else if (v !== "") extra++;
        });
        o.file = f.name;
        out.push(o);
      });
      if (extra) notes.push(f.name + ":見出しより右にはみ出た値が " + extra + " 個あったので外しました");
    });
    var rows = out.map(function (o) {
      var r = [];
      for (var i = 0; i < header.length; i++) r.push(o[i] === undefined ? "" : o[i]);
      if (opts.fileColumn) r.unshift(o.file);
      return r;
    });
    var h = opts.fileColumn ? ["ファイル名"].concat(header) : header;
    return { header: h, rows: rows, notes: notes };
  }

  function cell(v) {
    v = String(v);
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  // Excel で文字化けしないよう BOM 付き UTF-8・CRLF で書く
  function toCSV(header, rows, withHeader) {
    var lines = (withHeader === false ? [] : [header]).concat(rows);
    return "﻿" + lines.map(function (r) { return r.map(cell).join(","); }).join("\r\n") + "\r\n";
  }

  var api = { decode: decode, parse: parse, merge: merge, toCSV: toCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CsvMerge = api;
})(this);
