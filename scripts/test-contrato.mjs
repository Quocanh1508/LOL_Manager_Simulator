// Tự kiểm tra cạnh tranh gia hạn hợp đồng: node scripts/test-contrato.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const noop = () => {};
const DAY = 864e5;
const rolls = { ctr: [0.1, 0.5, 0.5, 0.5], ctl: [0.9, 0.5, 0.5, 0.5], ct0: [0.5, 0.5, 0.5, 0.5] };
const ctx = vm.createContext({
  Math, Object, Array, String, Number, JSON, console,
  hasOwn: (t, e) => t != null && Object.prototype.hasOwnProperty.call(t, e),
  num: (t, e = -1 / 0, r = 1 / 0, n = 0) => { const o = typeof t == "number" ? t : parseFloat(t); return Number.isFinite(o) ? Math.min(r, Math.max(e, o)) : n; },
  _DAY: DAY, SEASON_FIRST_YEAR: 2026, SEASON_STAGES: [{ kind: "split", start: [0, 10] }, { kind: "split", start: [5, 10] }],
  carWageOf: (t) => Math.max(1e4, Math.round((48e3 * Math.exp(0.081 * (t - 60))) / 1e3) * 1e3),
  carWage: () => 1e4,
  sqRnd: (k, s) => rolls[s].slice(),
  $: () => ({ addEventListener: noop }), document: { addEventListener: noop }, setInterval: noop, APP: {},
  I18N: { t: (s, ...a) => s.replace(/\{(\d)\}/g, (m, i) => a[i]) }, _usd: (x) => "$" + x,
  plPotOf: (p) => p.pot || p.over,
  MK: { msg: [], seq: 0 }, MK_MSG_MAX: 50, MK_ROSTER: 10, LANES: ["TOP", "JNG", "MID", "ADC", "SUP"],
  rtForget: noop, roFinance: noop, iaNews: noop, iaFaAdd: noop, IMG: {}, iaDismiss: noop,
  mkNewPlayer: (p) => ({ name: p.name, lane: p.lane, over: p.over }),
  mkHasName: (e, r) => e.players.some((n) => n !== r && n.name === r.name),
});
const R1 = { id: "R1", name: "Rival", players: [] }, R2 = { id: "R2", name: "Other", players: [] };
const ME = { id: "ME", name: "Me", players: [] };
Object.assign(ctx, {
  ALL_TEAMS: [ME, R1, R2],
  CAR: { ready: true, job: false, me: ME, date: Date.UTC(2027, 3, 1), year: 2027, stage: 0, seed: 1 },
  iaBuyer: () => R1,
  mkMine: (e) => e === ME,
  mkRoomFor: (e) => e.players.length < 10,
  tfTeamList: () => [],
});
vm.runInContext(fs.readFileSync(new URL("../js/career/contrato.js", import.meta.url), "utf8"), ctx);
const f = (n) => vm.runInContext(n, ctx);
const C = ctx.CAR;
const base = (ov) => ctx.carWageOf(ov) * 1.1;
const r1k = (w) => Math.round(w / 1e3) * 1e3;
const pl = (o) => Object.assign({ name: "P" + Math.random(), lane: "MID", over: 70, age: 24, isStarter: true, jd: C.date - 30 * DAY }, o);
const ask = (p) => (f("ctEnsure")(p), f("ctAskWage")(p));

// Hệ số tham vọng
assert.equal(ask(pl()), r1k(base(70)), "trung tính");
assert.equal(ask(pl({ over: 85 })), r1k(base(85) * 1.2), "săn danh hiệu khi đội không có cúp");
assert.equal(ask(pl({ jd: C.date - 600 * DAY })), r1k(base(70) * 0.9), "gắn bó");
ctx.tfTeamList = () => [{ y: 2027 }];
assert.equal(ask(pl({ over: 85 })), r1k(base(85) * 0.9), "đội vừa vô địch");
ctx.tfTeamList = () => [];

// Cờ không gia hạn: x1.3, vô địch thì gỡ
const angry = pl();
ME.players = [angry];
f("ctRefused")(angry);
assert.equal(ask(angry), r1k(base(70) * 1.3));
f("ctTitle")();
assert.equal(ask(angry), r1k(base(70)));

// Đội đối thủ: chọn một lần lúc cảnh báo, mức đòi >= lương đối thủ, tối đa 2 ca
const star = pl({ over: 80 }), bench = pl({ over: 90, isStarter: false });
ME.players = [star, bench];
f("ctMsgWarn")(star, 40, 2);
f("ctMsgWarn")(bench, 40, 2);
assert.equal(star.contract.rv, 2, "R1 = ALL_TEAMS[1]");
assert.equal(star.contract.rw, r1k(ctx.carWageOf(80) * 1.275));
assert.equal(bench.contract.rv, -1, "dự bị không bị hỏi");
assert.ok(ask(star) >= star.contract.rw);
ctx.iaBuyer = () => R2;
f("ctRival")(star);
assert.equal(star.contract.rv, 2, "không chọn lại");
assert.match(f("ctRivalNote")(star), /Rival/);
assert.equal(f("ctTalk")(star).length, 2, "đối thủ + săn danh hiệu");
const s2 = pl({ over: 80 }), s3 = pl({ over: 80 });
ME.players.push(s2, s3);
f("ctRival")(s2);
f("ctRival")(s3);
assert.deepEqual([s2.contract.rv > 0, s3.contract.rv], [true, -1], "tối đa 2 ca");

// Hết hạn: sang đúng đội đã hỏi dù roll ngẫu nhiên nói "tự do"
assert.ok(f("ctLeave")(star));
assert.ok(R1.players.some((p) => p.name === star.name));
assert.ok(!ME.players.includes(star));
// Đội đã hỏi hết chỗ: quay về logic cũ (roll 0.9 -> tự do)
R2.players = Array.from({ length: 10 }, (_, i) => ({ name: "x" + i }));
assert.equal(f("ctRivalOf")(s2), null);
assert.ok(f("ctLeave")(s2));
assert.ok(!R2.players.some((p) => p.name === s2.name));

// Hợp đồng mới xóa đối thủ và cờ
const re = pl();
ME.players.push(re);
f("ctEnsure")(re);
re.contract.rv = 2; re.contract.nr = 1;
re.contract.since = C.date - 300 * DAY; re.contract.months = 12;
assert.ok(f("ctSign")({ p: re, offer: 50000, months: 12 }));
assert.ok(!re.contract.rv && !re.contract.nr);

// Save: 3 chỗ trong saves-game.js đều mang rv/rw/nr
const sg = fs.readFileSync(new URL("../js/saves/saves-game.js", import.meta.url), "utf8");
assert.equal((sg.match(/rv:s\.contract\.rv\|\|0,rw:s\.contract\.rw\|\|0,nr:s\.contract\.nr\|\|0/g) || []).length, 2);
assert.ok(sg.includes('rv:o.rv===void 0?0:svInt(o.rv,-1,1e6,"rv")'));

console.log("contrato: OK");
