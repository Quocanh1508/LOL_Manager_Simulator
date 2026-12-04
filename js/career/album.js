// Khung thẻ theo danh hiệu cao nhất + album thẻ kỷ niệm dùng chung mọi sự nghiệp.
// Thuần trang trí: không đổi chỉ số, không vào save của sự nghiệp.
const AL_KEY = "braslol2.album.v1",
  AL_MAX = 300,
  AL_TXT = 2e5;
// 0 thường · 1 vô địch quốc nội · 2 MSI · 3 Worlds (Tier 2 không tính).
const alTierOf = (k) => (k === "WORLDS" ? 3 : k === "MSI" ? 2 : k && k !== "T2" && typeof TF_LIST < "u" && TF_LIST.some((x) => x.k === k) ? 1 : 0);

// Danh hiệu thật (HIST_JOG) + danh hiệu trong sự nghiệp này (CAR.hist ghi đội hình vô địch, CAR.ach ghi mùa hiện tại).
function cardTier(p) {
  const n = p && typeof p.name == "string" ? p.name : "";
  if (!n) return 0;
  let t = 0;
  const up = (k) => {
    t = Math.max(t, alTierOf(k));
  };
  const hx = typeof achHx == "function" ? achHx(n) : null;
  hx && typeof achTroKey == "function" && hx.all.forEach((a) => up(achTroKey(a.n)));
  (Array.isArray(CAR.hist) ? CAR.hist : []).forEach((s) => {
    const o = s && typeof s.res == "object" && s.res ? s.res : null;
    o &&
      Object.keys(o).forEach((m) => {
        const f = o[m];
        f && f.champion && Array.isArray(f.ros) && f.ros.indexOf(n) >= 0 && up(tfKey(m));
      });
  });
  const a = CAR.ach && hasOwn(CAR.ach, n) ? CAR.ach[n] : null;
  a && Array.isArray(a.tl) && a.tl.forEach((x) => up(x && x.k));
  return t;
}
const cardCls = (p) => "cr-" + cardTier(p);

const alId = (c) => c.n + "|" + c.k + "|" + c.y + "|" + c.g;
const alStr = (v, n) => (typeof v == "string" && v.length <= n ? v : "");
// localStorage là đầu vào không tin cậy: chỉ giữ thẻ đúng dạng.
function alClean(c) {
  if (!c || typeof c != "object" || !alStr(c.n, 40) || !alTierOf(c.k)) return null;
  return {
    n: c.n,
    l: alStr(c.l, 10),
    o: Math.round(num(c.o, 0, 100, 50)),
    k: c.k,
    y: Math.round(num(c.y, 0, 9999, 0)),
    g: alStr(c.g, 60),
    t: alStr(c.t, 60),
  };
}
function alLoad() {
  const o = store.json(AL_KEY, AL_TXT);
  return o && Array.isArray(o.c) ? o.c.slice(-AL_MAX).map(alClean).filter(Boolean) : [];
}
// Ván có chỉnh bằng editor thì không ghi thẻ, để album còn giá trị.
const alModded = () =>
  typeof ED < "u" && !!ED.live && Object.keys(ED.live.teams || {}).length + Object.keys(ED.live.players || {}).length > 0;

// Gọi khi đội mình vô địch (cùng chỗ với achTitle). Tải lại trang rồi đá lại trận chung kết thì không bị trùng thẻ.
function albumAdd(lg) {
  try {
    const k = lg && typeof lg.id == "string" ? tfKey(lg.id) : "";
    if (!alTierOf(k) || !CAR.me || alModded()) return;
    const c = alLoad(),
      seen = new Set(c.map(alId));
    _starters(CAR.me).forEach((p) => {
      const x = alClean({ n: String(p.name).slice(0, 40), l: String(p.lane || "").slice(0, 10), o: p.over, k, y: CAR.year, g: String(CAR.me.id).slice(0, 60), t: String(CAR.me.name).slice(0, 60) });
      x && !seen.has(alId(x)) && (seen.add(alId(x)), c.push(x));
    });
    // shortcut: đầy thì bỏ thẻ cũ nhất, nâng cấp nếu người chơi muốn tự chọn thẻ để giữ.
    store.set(AL_KEY, JSON.stringify({ v: 1, c: c.slice(-AL_MAX) })) || console.warn("album: không ghi được localStorage");
  } catch (e) {
    console.warn(e);
  }
}

const alCard = (c) => {
  const tf = TF_LIST.find((x) => x.k === c.k),
    tm = tfTeam(c.g);
  return html`<li class="al-c cr-${alTierOf(c.k)}" title="${c.n + " · " + tf.n + " " + c.y + " · " + c.t}">${_img(IMG.playerPhotoHD(c.n, 320), "al-img", !0)}<span class="al-o"><b>${c.o}</b><small>OVR</small></span>${tm ? _img(_logo(tm), "al-lg", !0) : ""}<span class="al-cap"><small>${(_LANE_TAG[c.l] || "") + " · " + tf.n + " " + c.y}</small><b>${c.n}</b></span></li>`;
};
function alPanel() {
  const c = alLoad().reverse();
  return html`<section class="c-p al-panel" aria-labelledby="al-h"><div class="c-ph c-ph-i">${trofeuIc()}<div class="tf-ht"><h2 id="al-h">Álbum de cartas</h2><small>${c.length + " / " + AL_MAX}</small></div><button type="button" class="tf-x x-btn" data-act="album" aria-label="Fechar">×</button></div>${
    c.length
      ? html`<ul class="al-grid" aria-label="Álbum de cartas">${_j(c.map(alCard))}</ul>`
      : html`<p class="tf-empty">Vença um título para guardar aqui as cartas dos titulares. O álbum vale para todas as carreiras.</p>`
  }</section>`;
}
