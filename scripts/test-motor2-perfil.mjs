// Tự kiểm tra hồ sơ đội (cfg.perfil) trong motor2: node scripts/test-motor2-perfil.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const ctx = vm.createContext({ Math, Object, Array, String, Number, JSON });
vm.runInContext(
  "var hasOwn=(t,e)=>t!=null&&Object.prototype.hasOwnProperty.call(t,e);var num=(t,e=-1/0,r=1/0,n=0)=>{const o=typeof t=='number'?t:parseFloat(t);return Number.isFinite(o)?Math.min(r,Math.max(e,o)):n};var I18N={x:String};",
  ctx
);
vm.runInContext(fs.readFileSync(new URL("../js/match/motor2.js", import.meta.url), "utf8"), ctx);
const pf = vm.runInContext("m2Pf", ctx);
const dps = vm.runInContext("m2PfDps", ctx);
const P = (tr, ev) => ({
  treino: Object.fromEntries(["teamfight", "side", "tempo", "setup", "visao", "macro", "finalizar", "comunicacao"].map((k) => [k, tr])),
  eventos: Object.fromEntries(["clima", "sinergia", "confianca", "foco"].map((k) => [k, ev])),
});

// Không có hồ sơ hoặc hồ sơ trung tính (40/60) -> không đổi gì
for (const p of [undefined, null, [P(40, 60), P(40, 60)]]) {
  for (const t of pf(p)) {
    for (const k of ["mor", "fight", "tempo", "gvis", "setup", "fin"]) assert.equal(t[k], 1, k);
    assert.equal(t.macro, 0);
    assert.equal(t.side, 0);
  }
}
// Mạnh hơn -> hệ số lớn hơn; chặn ở mức nhỏ
const [hi, lo] = pf([P(100, 100), P(0, 0)]);
for (const k of ["mor", "fight", "tempo", "setup", "fin"]) assert.ok(hi[k] > 1 && lo[k] < 1, k);
assert.ok(hi.gvis < 1 && lo.gvis > 1, "visao cao -> bị gank ít hơn");
assert.ok(hi.mor <= 1.02 && lo.mor >= 0.97);
assert.ok(hi.fight <= 1.031 && lo.fight >= 0.979);
// m2PfDps: chỉ cộng teamfight khi >= 6 tướng, macro khi bị dẫn > 1500 vàng
const e = { pf: [hi, lo], teams: [{ gold: 0 }, { gold: 0 }] };
assert.equal(dps(e, 0, 2), 1);
assert.equal(dps(e, 0, 6), hi.fight);
e.teams[1].gold = 2000;
assert.equal(dps(e, 0, 2), 1 + hi.macro);
assert.equal(dps({ teams: e.teams }, 0, 6), 1, "không có pf -> trung tính");
console.log("motor2 perfil: OK");
