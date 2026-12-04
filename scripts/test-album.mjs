// Tự kiểm tra khung thẻ + album: node scripts/test-album.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const mem = new Map();
const noop = () => {};
const ctx = vm.createContext({
  Math, Object, Array, String, Number, JSON, Set, console,
  hasOwn: (t, e) => t != null && Object.prototype.hasOwnProperty.call(t, e),
  num: (t, e = -1 / 0, r = 1 / 0, n = 0) => { const o = typeof t == "number" ? t : parseFloat(t); return Number.isFinite(o) ? Math.min(r, Math.max(e, o)) : n; },
  safeParse: (t) => { try { return JSON.parse(t); } catch { return null; } },
  store: {
    get: (k, m) => (mem.has(k) && mem.get(k).length <= m ? mem.get(k) : null),
    set: (k, v) => (mem.set(k, String(v)), true),
    json(k, m) { const r = this.get(k, m), o = r ? JSON.parse(r) : null; return o && typeof o == "object" && !Array.isArray(o) ? o : null; },
  },
  APP: { register: noop }, $: () => ({ addEventListener: noop }), addEventListener: noop, document: { addEventListener: noop },
  html: (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? v[i] : ""), ""),
  CAR: {},
});
const run = (f) => vm.runInContext(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"), ctx);
run("js/career/trofeus.js");
run("js/career/album.js");
const C = vm.runInContext("CAR", ctx);
const tier = (n) => vm.runInContext("cardTier", ctx)({ name: n });

// Khung thẻ: lấy danh hiệu cao nhất, Tier 2 không tính.
C.hist = [
  { year: 2026, res: { "KR.1": { champion: "T1", ros: ["A", "B"] }, "KR.2": { champion: "X", ros: ["C"] } } },
  { year: 2027, res: { "MSI.1": { champion: "T1", ros: ["B"] }, "WOR.1": { champion: "T1", ros: ["D"] } } },
];
C.ach = { E: { tl: [{ k: "MSI" }] } };
assert.deepEqual(["A", "B", "C", "D", "E", "Z"].map(tier), [1, 2, 0, 3, 2, 0]);
assert.equal(tier(undefined), 0);

// Album: 5 thẻ khi vô địch, không trùng khi đá lại chung kết sau khi tải lại trang.
const team = (id) => ({ id, name: "Team " + id, players: [1, 2, 3, 4, 5, 6].map((i) => ({ name: id + i, lane: "MID", over: 80 + i, isStarter: i <= 5 })) });
ctx._starters = (t) => t.players.filter((p) => p.isStarter);
C.me = team("T1");
C.year = 2028;
const add = vm.runInContext("albumAdd", ctx), load = vm.runInContext("alLoad", ctx);
add({ id: "WOR.1" });
add({ id: "WOR.1" });
assert.equal(load().length, 5);
assert.ok(load().every((c) => c.k === "WORLDS" && c.y === 2028 && c.g === "T1"));
add({ id: "KR.2" }); // Tier 2: không ghi
assert.equal(load().length, 5);

// Ván có chỉnh editor: không ghi.
ctx.ED = { live: { teams: { T1: {} }, players: {} } };
vm.runInContext("var ED=this.ED", ctx);
add({ id: "MSI.1" });
assert.equal(load().length, 5);
vm.runInContext("ED={live:{teams:{},players:{}}}", ctx);

// localStorage bị sửa tay: bỏ thẻ sai dạng, giới hạn AL_MAX.
mem.set("braslol2.album.v1", JSON.stringify({ v: 1, c: [{ n: "<x>", k: "HACK", y: 1 }, null, { n: "ok", k: "MSI", y: "2025", o: 999 }] }));
assert.deepEqual(load().map((c) => [c.n, c.o, c.y]), [["ok", 100, 2025]]);
for (let y = 0; y < 70; y++) (C.year = 3000 + y), add({ id: "KR.1" });
assert.equal(load().length, vm.runInContext("AL_MAX", ctx));
assert.equal(load().at(-1).y, 3069);

console.log("album: OK");
