// Tự kiểm tra scripts/update-patchnotes.mjs và thông báo Main Menu trong js/game/notas.js
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { runUpdatePatchnotes } from "./update-patchnotes.mjs";

const root = new URL("..", import.meta.url);

// 1. Kiểm tra update-patchnotes.mjs trên file tạm
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lol-pn-test-"));
const tmpPatch = path.join(tmpDir, "patchnotesdados.js");
const tmpRep = path.join(tmpDir, "sync-report.json");

fs.copyFileSync(new URL("js/data/patchnotesdados.js", root), tmpPatch);
fs.writeFileSync(
  tmpRep,
  JSON.stringify({
    generatedAt: "2026-12-04T03:00:00.000Z",
    regions: ["KR", "VN"],
    matchedCount: 18,
    transfers: [
      { region: "KR", team: "T1", lane: "Top", in: "Zeus", from: "HLE", over: 90, pot: 95, games: 320 },
      { region: "VN", team: "GAM", lane: "ADC", in: "Artemis", from: "TSW", over: 83, pot: 86, games: 210 },
    ],
    ovrChanges: [{ region: "KR", team: "GENG", name: "Chovy", lane: "Mid", oldOver: 93, newOver: 95, delta: 2, games: 300, wr: 72 }],
    displacedToFA: [{ name: "Doran", lane: "Top", over: 88, age: 23, nat: "kr", pot: 90, fromTeam: "T1" }],
  }),
  "utf8"
);

const resSync = runUpdatePatchnotes([`--from-sync=${tmpRep}`, "--force"], tmpPatch);
assert.equal(resSync.updated, true);

const ctxData = vm.createContext({ Object });
vm.runInContext(fs.readFileSync(tmpPatch, "utf8") + ";this.V=PN_VERSOES;this.L=PN_LIVE_UPDATE;", ctxData);
assert.match(ctxData.V[0].v, /^[0-9.]{1,8}$/, "version phải khớp regex của notas.js");
assert.equal(ctxData.V[0].v, "26.12.04");
assert.ok(ctxData.L && ctxData.L.id.startsWith("sync-20261204-"));
assert.ok(ctxData.L.msg.vi.includes("2 chuyển nhượng"));
assert.ok(ctxData.L.msg.en.includes("2 transfers"));

// Chạy lại cùng ngày phải ghi đè đúng mục 26.12.04 thay vì nhân đôi
const countBefore = ctxData.V.length;
runUpdatePatchnotes([`--from-sync=${tmpRep}`, "--force"], tmpPatch);
const ctxData2 = vm.createContext({ Object });
vm.runInContext(fs.readFileSync(tmpPatch, "utf8") + ";this.V=PN_VERSOES;", ctxData2);
assert.equal(ctxData2.V.length, countBefore, "không được nhân đôi bản auto cùng ngày");

fs.rmSync(tmpDir, { recursive: true, force: true });

// 2. Kiểm tra CSP (không inline style) và render banner Main Menu của notas.js
const notasSrc = fs.readFileSync(new URL("js/game/notas.js", root), "utf8");
assert.ok(!/\.style\b|setAttribute\(\s*["']style["']/.test(notasSrc), "notas.js không được dùng inline style");

// Giả lập DOM tối giản kiểm tra #hpnotes + #hpn-alert
function mkEl(tag, cls, txt) {
  const el = {
    tagName: String(tag).toUpperCase(),
    className: cls || "",
    textContent: txt != null ? String(txt) : "",
    id: "",
    type: "",
    hidden: false,
    tabIndex: 0,
    attrs: {},
    children: [],
    listeners: {},
    afterSibling: null,
    appendChild(c) { this.children.push(c); return c; },
    insertAdjacentElement(pos, c) { if (pos === "afterend") this.afterSibling = c; return c; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k); },
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
    trigger(ev) { (this.listeners[ev] || []).forEach((fn) => fn({ key: "", preventDefault() {}, stopPropagation() {} })); },
    querySelector(sel) {
      const clsName = sel.replace(/^\./, "");
      const walk = (node) => {
        for (const ch of node.children) {
          if (String(ch.className).split(/\s+/).includes(clsName)) return ch;
          const found = walk(ch);
          if (found) return found;
        }
        return null;
      };
      return walk(this);
    },
    focus() {},
    remove() {},
  };
  return el;
}

const hpnotes = mkEl("button", "hpn-link", "Patch Notes");
hpnotes.id = "hpnotes";
const hidm = mkEl("div", "hidm");
hidm.id = "hidm";
const body = mkEl("body");
const storeMem = new Map();

const domCtx = vm.createContext({
  Object, Array, String, Number, Math,
  I18N: { lang: "vi" },
  HOME: { open: true },
  mk: mkEl,
  store: {
    get: (k) => (storeMem.has(k) ? storeMem.get(k) : null),
    set: (k, v) => (storeMem.set(k, String(v)), true),
  },
  setTimeout: (fn) => { fn(); return 1; },
  document: {
    body,
    activeElement: null,
    getElementById: (id) => (id === "hpnotes" ? hpnotes : id === "hidm" ? hidm : null),
    createElementNS: (_, tag) => mkEl(tag),
  },
  PN_VERSOES: ctxData.V,
  PN_LIVE_UPDATE: ctxData.L,
});

vm.runInContext(notasSrc, domCtx, { filename: "notas.js" });
const banner = hpnotes.afterSibling;
assert.ok(banner && banner.id === "hpn-alert", "phải chèn #hpn-alert ngay sau #hpnotes");
assert.equal(hpnotes.children[0].textContent, "MỚI");
assert.ok(banner.querySelector(".hpn-am").textContent.includes("2 chuyển nhượng"));

// Đổi ngôn ngữ sang EN -> cập nhật text sang tiếng Anh
domCtx.I18N.lang = "en";
hidm.trigger("click");
assert.equal(hpnotes.children[0].textContent, "NEW");
assert.ok(banner.querySelector(".hpn-am").textContent.includes("2 transfers"));

// Đóng banner -> ẩn và lưu seen ID
banner.querySelector(".hpn-ax").trigger("click");
assert.equal(banner.hidden, true);
assert.equal(storeMem.get("braslol2_live_seen_v1"), ctxData.L.id);

console.log("patchnotes & live banner: OK");
