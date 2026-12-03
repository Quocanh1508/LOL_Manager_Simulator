// Tự kiểm tra thứ tự nạp trong index.html: node scripts/test-index-order.mjs
// Lỗi cũ: main.js gọi SV.autoResume() trước khi saves.js định nghĩa SV -> tải lại trang là mất ván.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const root = new URL("..", import.meta.url);
const html = fs.readFileSync(new URL("index.html", root), "utf8");
const srcs = [...html.matchAll(/<script src="([^"?]+)[^"]*"([^>]*)>/g)].map((m) => ({ src: m[1], defer: /\bdefer\b/.test(m[2]) }));
const sync = srcs.filter((s) => !s.defer).map((s) => s.src);
const at = (f) => {
  const i = sync.indexOf(f);
  assert.ok(i >= 0, f + " không có trong index.html");
  return i;
};

// Resume phải chạy sau SV và mọi section save.
const boot = at("js/game/boot.js");
for (const f of ["js/saves/saves.js", "js/saves/saves-game.js", "js/career/profundidade.js", "js/saves/saves-ui.js", "js/game/main.js"])
  assert.ok(at(f) < boot, f + " phải nạp trước boot.js");
assert.equal(boot, sync.length - 1, "boot.js phải là script đồng bộ cuối cùng");
assert.ok(!/autoResume/.test(fs.readFileSync(new URL("js/game/main.js", root), "utf8")), "main.js không được tự resume");

// Nạp theo yêu cầu: lazy.js sau i18n.js, file tồn tại, không bị nạp trùng trong index.
assert.ok(at("js/core/i18n.js") < at("js/core/lazy.js"));
const ctx = vm.createContext({ Object, Promise, hasOwn: (t, e) => Object.prototype.hasOwnProperty.call(t, e) });
vm.runInContext(fs.readFileSync(new URL("js/core/lazy.js", root), "utf8") + ";this.P=I18N_PACKS", ctx);
const lazy = [...ctx.P.zh, "js/core/three-quiet.js", "js/vendor/match3d.js"];
for (const f of lazy) assert.ok(fs.existsSync(new URL(f, root)), f + " không tồn tại");
for (const f of ctx.P.zh.concat("js/vendor/match3d.js")) assert.ok(!srcs.some((s) => s.src === f), f + " vẫn còn trong index.html");
const zhOnDisk = fs.readdirSync(new URL("js/data/", root)).filter((f) => /^i18n-zh(-[a-z0-9]+)?\.js$/.test(f)).map((f) => "js/data/" + f);
assert.deepEqual([...zhOnDisk].sort(), [...ctx.P.zh].sort(), "danh sách gói zh trong lazy.js lệch với thư mục");

// Thanh tiến trình: data-n khớp số script sau #load (lệch thì thanh chỉ kém chính xác, nên chỉ cảnh báo).
const n = (html.slice(html.indexOf('<div id="load"')).match(/<script src=/g) || []).length;
const dn = +(/<div id="load" data-n="(\d+)"/.exec(html) || [])[1];
if (dn !== n) console.warn(`cảnh báo: #load data-n=${dn} nhưng có ${n} script phía sau`);

console.log("index order: OK");
