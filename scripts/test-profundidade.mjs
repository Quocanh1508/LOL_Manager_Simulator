// Tự kiểm tra js/career/profundidade.js: node scripts/test-profundidade.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const regs = {};
const ctx = vm.createContext({
  Math, Object, Array, Set, String, Number, JSON,
  hasOwn: (t, e) => t != null && Object.prototype.hasOwnProperty.call(t, e),
  num: (t, e = -1 / 0, r = 1 / 0, n = 0) => {
    const o = typeof t == "number" ? t : parseFloat(t);
    return Number.isFinite(o) ? Math.min(r, Math.max(e, o)) : n;
  },
  I18N: { t: (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]) },
  SV: { register: (id, o) => (regs[id] = o) },
  psStat: () => 60,
  ssStage: () => ({ id: "spring" }),
});
vm.runInContext(fs.readFileSync(new URL("../js/career/profundidade.js", import.meta.url), "utf8") + ";this.api={dpMomRaw,dpLive,dpSkill,dpAfterGame,dpPotRange,dpState,dpTrend,getLive:()=>DP_LIVE}", ctx);
const { api } = ctx;

// Đội và lịch giả
const mk = (n, lane) => ({ name: n, lane });
const me = { id: "ME", players: ["A", "B", "C", "D", "E"].map((n, i) => mk(n, ["Top", "Jungle", "Mid", "ADC", "Support"][i])) };
const opp = { id: "OP", players: ["V", "W", "X", "Y", "Z"].map((n) => mk(n, "Top")) };
const fx = { home: me, away: opp, bo: 5, sa: 2, sb: 1, nw: "me", ms: 1 };
ctx.CAR = { ready: true, seed: 7, year: 2026, me };
ctx.carNext = () => fx;
ctx.carMainLg = () => ({ id: "LCK", intl: false });

// Tâm lý loạt đấu
assert.equal(api.dpMomRaw(0, 0, false), 0);
assert.ok(api.dpMomRaw(2, 1, true) < 0, "dẫn 2-0 rồi thua ván 3 -> tâm lý âm");
assert.ok(api.dpMomRaw(1, 2, false) > 0, "đang lội ngược dòng -> tâm lý dương");
assert.ok(Math.abs(api.dpMomRaw(2, 2, true)) <= 0.012, "có trần");

// Trận chính thức chốt trạng thái; trận không thuộc lịch thì không
api.dpLive({ f: { ...fx }, opp });
assert.equal(api.getLive(), null, "trận ngoài lịch không có tâm lý");
api.dpLive({ f: fx, opp });
assert.ok(api.getLive().me < 0);

// Hệ số kỹ năng: luôn trong trần tâm lý (cộng thêm phần khuếch đại của meta)
for (const p of me.players.concat(opp.players)) {
  const v = api.dpSkill(p, 1.05);
  assert.ok(Math.abs(v / (1 + (0.05 * (api.dpTrend().id === p.lane ? 1.5 : 1))) - 1) <= 0.0201, p.name);
}

// Hội ý: xoá tâm lý âm của ván sau
api.dpState().to = "LCK|r1|OP";
api.dpLive({ f: fx, opp });
assert.equal(api.getLive().me, 0);

// Phong độ + đặc tính "Bản lĩnh" sau 2 ván quyết định thắng
fx.sa = 2; fx.sb = 2;
api.dpLive({ f: fx, opp });
assert.ok(api.getLive().dec);
const res = { champs: me.players.map((p, i) => ({ team: 0, name: p.name, k: 5 - i, d: 2, a: 5, dmg: 20000 - i * 1000 })) };
api.dpAfterGame(res, true, 0);
const notes = api.dpAfterGame(res, true, 0);
assert.ok(notes.some((x) => x.includes("Decisivo")), JSON.stringify(notes));
assert.ok(ctx.CAR.dp.f.A > 0, "thắng -> phong độ tăng");

// Lưu / tải
const ser = JSON.parse(JSON.stringify(regs.profund.serializar()));
const san = regs.profund.sanitizar(ser);
assert.deepEqual(san.dp.t.A, ["clutch"]);
assert.equal(regs.profund.sanitizar({ dp: { f: { A: 999 }, t: { A: ["hack", "tilt", "tilt"] } } }).dp.f.A, 100);
assert.deepEqual(regs.profund.sanitizar({ dp: { t: { A: ["hack", "tilt", "tilt"] } } }).dp.t.A, ["tilt"]);
assert.equal(regs.profund.sanitizar({}).dp, null);

// POT SoloQ: khoảng luôn chứa POT thật, hẹp dần theo số trận
for (let i = 0; i < 300; i++) {
  const pot = 70 + (i % 30), t = { name: "p" + i, ovr: Math.min(pot, 65 + (i % 20)), pot, games: 700 + i * 5 };
  const [lo, hi = lo] = api.dpPotRange(t).split("–").map(Number);
  assert.ok(lo <= pot && pot <= hi && hi <= 99 && lo >= t.ovr, JSON.stringify([t, lo, hi]));
}
const width = (g) => { const [a, b] = api.dpPotRange({ name: "x", ovr: 60, pot: 85, games: g }).split("–").map(Number); return (b ?? a) - a; };
assert.ok(width(2100) < width(700));

console.log("profundidade: OK");
