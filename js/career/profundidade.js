// Chiều sâu sự nghiệp: phong độ, tâm lý loạt đấu + hội ý, đặc tính kiếm được, xu hướng patch, điểm nhấn sau trận.
// Chỉ đội của người chơi có trạng thái (CAR.dp); đội AI vẫn dùng lgChance như cũ.
const DP_FORM_K = 0.012, // phong độ ±1 -> ±1.2% sức mạnh (~4 OVR)
  DP_MOM_STEP = 0.006,
  DP_MOM_CHOKE = 0.008,
  DP_MOM_MAX = 0.012,
  DP_TRAIT_K = 0.006,
  DP_PSY_CAP = 0.02, // trần chung cho mọi hệ số tâm lý của một tuyển thủ
  DP_TREND_AMP = 1.5,
  DP_MAX_NAMES = 60,
  DP_KEY_RX = /^[^\u0000-\u001f]{1,40}$/;

const DP_TRAITS = Object.freeze({
  clutch: { n: "Decisivo", d: "Sente menos a pressão da série e rende mais no mapa decisivo." },
  palco: { n: "Palco grande", d: "Rende mais em playoffs e torneios internacionais." },
  pilar: { n: "Pilar", d: "A forma oscila pela metade, para cima e para baixo." },
  tilt: { n: "Tiltado", d: "Quedas de forma pesam mais. Some quando a forma passa de +50." },
});

const DP_TRENDS = Object.freeze([
  { id: "", n: "Patch equilibrado" },
  { id: "Top", n: "Meta do Top" },
  { id: "Jungle", n: "Meta da selva" },
  { id: "Mid", n: "Meta do meio" },
  { id: "ADC", n: "Meta dos atiradores" },
  { id: "Support", n: "Meta dos suportes" },
]);

const dpClamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function dpHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) (h ^= s.charCodeAt(i)), (h = Math.imul(h, 16777619) >>> 0);
  return h >>> 0;
}

const dpOn = () => typeof CAR !== "undefined" && !!CAR.dp && CAR.dp.seed === CAR.seed;
function dpState() {
  if (!dpOn()) CAR.dp = { seed: CAR.seed, f: Object.create(null), t: Object.create(null), s: Object.create(null), to: "" };
  return CAR.dp;
}
const dpFormOf = (name) => (dpOn() && hasOwn(CAR.dp.f, name) ? num(CAR.dp.f[name], -100, 100, 0) : 0);
const dpTraits = (name) => (dpOn() && hasOwn(CAR.dp.t, name) && Array.isArray(CAR.dp.t[name]) ? CAR.dp.t[name] : []);

// --- Xu hướng patch: cố định theo seed + năm + giai đoạn, không cần lưu ---
function dpTrend() {
  if (typeof CAR === "undefined" || !CAR.ready) return DP_TRENDS[0];
  const st = typeof ssStage === "function" ? ssStage() : null;
  return DP_TRENDS[dpHash((CAR.seed >>> 0) + "|" + CAR.year + "|" + (st ? st.id : "")) % DP_TRENDS.length];
}
const dpTrendName = () => I18N.t(dpTrend().n);
function dpTrendDesc() {
  const t = dpTrend();
  if (!t.id) return I18N.t("Nenhuma rota pesa mais que as outras.");
  return I18N.t("Neste split, a diferença de habilidade em {0} pesa 50% mais nas partidas.", t.id);
}

// --- Loạt đấu ---
// t: trận trong lịch (DR.res.f). Chỉ hợp lệ khi đúng là trận kế tiếp của sự nghiệp.
function dpSeries(t) {
  if (!t || typeof t !== "object" || !CAR.ready || !CAR.me || typeof carNext !== "function") return null;
  const nx = carNext();
  if (t.po ? !nx || !nx.po || nx.g !== t.g : nx !== t) return null;
  const c = t.po ? t.g : t;
  if (!c) return null;
  const me = CAR.me,
    home = (t.po ? c.a : c.home) === me,
    lg = typeof carMainLg === "function" ? carMainLg() : null,
    opp = t.home === me ? t.away : t.home;
  return {
    bo: num(c.bo, 1, 5, 1),
    p: num(home ? c.sa : c.sb, 0, 3, 0),
    h: num(home ? c.sb : c.sa, 0, 3, 0),
    lost: c.nw === "me", // carGameDone: đội thua ván trước được chọn bên
    key: String(lg ? lg.id : "") + "|" + (t.po ? "po" + t.k : "r" + t.ms) + "|" + String(opp && opp.id),
    big: !!t.po || !!(lg && lg.intl),
  };
}
function dpMomRaw(p, h, lost) {
  if (p + h === 0) return 0;
  let m = DP_MOM_STEP * (p - h) + (lost ? -DP_MOM_STEP : DP_MOM_STEP);
  if (lost && p >= 2 && h >= 1) m -= DP_MOM_CHOKE; // đang cầm điểm series thì bị gỡ
  if (!lost && h >= 2 && p >= 1) m += DP_MOM_CHOKE / 2; // đang lội ngược dòng
  return dpClamp(m, -DP_MOM_MAX, DP_MOM_MAX);
}
function dpMomNext(s) {
  if (!s) return 0;
  const m = dpMomRaw(s.p, s.h, s.lost);
  return m < 0 && dpOn() && CAR.dp.to === s.key ? 0 : m;
}

let DP_LIVE = null;
// Gọi từ matchOpen trước khi tạo engine.
function dpLive(res) {
  DP_LIVE = null;
  const s = res && dpSeries(res.f);
  if (!s) return;
  const need = Math.ceil(s.bo / 2);
  DP_LIVE = {
    me: dpMomNext(s),
    opp: dpMomRaw(s.h, s.p, !s.lost),
    oppT: res.opp,
    big: s.big,
    dec: s.bo > 1 && s.p === s.h && s.p === need - 1,
  };
}
function dpPsy(p, L) {
  const tr = dpTraits(p.name);
  let m = L.me;
  if (m < 0) {
    if (tr.indexOf("clutch") >= 0) m *= 0.4;
    else {
      const c = typeof psStat === "function" ? psStat(p, "consistencia") : 60;
      m *= c >= 80 ? 0.6 : c >= 70 ? 0.8 : 1;
    }
  }
  let f = dpFormOf(p.name) / 100;
  if (f < 0 && tr.indexOf("tilt") >= 0) f *= 1.3;
  let x = f * DP_FORM_K + m;
  if (L.big && tr.indexOf("palco") >= 0) x += DP_TRAIT_K;
  if (L.dec && tr.indexOf("clutch") >= 0) x += DP_TRAIT_K;
  return dpClamp(x, -DP_PSY_CAP, DP_PSY_CAP);
}
// Gọi từ m2Skill: b là hệ số kỹ năng gốc của tuyển thủ p.
function dpSkill(p, b) {
  if (!p || typeof p !== "object") return b;
  const tr = dpTrend();
  let v = tr.id && p.lane === tr.id ? 1 + (b - 1) * DP_TREND_AMP : b;
  const L = DP_LIVE;
  if (!L || !CAR.me || !Array.isArray(CAR.me.players)) return v;
  if (CAR.me.players.indexOf(p) >= 0) v *= 1 + dpPsy(p, L);
  else if (L.oppT && Array.isArray(L.oppT.players) && L.oppT.players.indexOf(p) >= 0) v *= 1 + L.opp;
  return v;
}

// --- Sau trận: phong độ + đặc tính. Trả về các dòng thông báo. ---
function dpAddTrait(name, id, notes) {
  const st = CAR.dp,
    cur = dpTraits(name);
  if (cur.indexOf(id) >= 0) return;
  st.t[name] = cur.concat(id);
  notes.push(I18N.t("{0} ganhou o traço {1}", name, I18N.t(DP_TRAITS[id].n)));
}
function dpAfterGame(n, win, meTeam) {
  const L = DP_LIVE;
  if (!L || !n || !Array.isArray(n.champs) || !CAR.me || !Array.isArray(CAR.me.players)) return [];
  const st = dpState(),
    notes = [],
    mine = n.champs.filter((c) => c.team === meTeam),
    top = Math.max(1, ...mine.map((c) => num(c.dmg, 0, 1e8, 0))),
    sc = (c) => (num(c.k, 0, 99, 0) + num(c.a, 0, 99, 0)) / Math.max(1, num(c.d, 0, 99, 0)) + (2 * num(c.dmg, 0, 1e8, 0)) / top,
    order = mine.slice().sort((a, b) => sc(b) - sc(a)).map((c) => String(c.name));
  CAR.me.players.forEach((p) => {
    const nm = String(p.name);
    let f = dpFormOf(nm) / 100;
    const rk = order.indexOf(nm);
    if (rk < 0) f *= 0.8; // dự bị: nghỉ ngơi kéo phong độ về 0
    else {
      const tr = dpTraits(nm);
      let d = (win ? 0.1 : -0.1) + (rk === 0 ? 0.08 : rk === order.length - 1 ? -0.06 : 0) + (Math.random() - 0.5) * 0.12;
      if (tr.indexOf("pilar") >= 0) d *= 0.5;
      if (tr.indexOf("tilt") >= 0 && d < 0) d *= 1.4;
      f = f * 0.9 + d;
      const s = Array.isArray(st.s[nm]) ? st.s[nm] : (st.s[nm] = [0, 0, 0]);
      s[0]++;
      if (win && L.dec) s[1]++;
      if (win && L.big && rk === 0) s[2]++;
      if (s[1] >= 2) dpAddTrait(nm, "clutch", notes);
      if (s[2] >= 3) dpAddTrait(nm, "palco", notes);
      if (s[0] >= 30) dpAddTrait(nm, "pilar", notes);
    }
    f = dpClamp(f, -1, 1);
    if (f <= -0.9) dpAddTrait(nm, "tilt", notes);
    else if (f >= 0.5 && dpTraits(nm).indexOf("tilt") >= 0) {
      st.t[nm] = dpTraits(nm).filter((x) => x !== "tilt");
      notes.push(I18N.t("{0} perdeu o traço {1}", nm, I18N.t(DP_TRAITS.tilt.n)));
    }
    st.f[nm] = Math.round(f * 100);
  });
  dpPrune();
  return notes;
}
// Giữ save nhỏ: chỉ tuyển thủ còn trong đội.
function dpPrune() {
  if (!dpOn() || !CAR.me) return;
  const keep = new Set(CAR.me.players.map((p) => String(p.name)));
  ["f", "t", "s"].forEach((k) => Object.keys(CAR.dp[k]).forEach((nm) => keep.has(nm) || delete CAR.dp[k][nm]));
}

// --- Hiển thị ---
const dpSigned = (v) => (v > 0 ? "+" : "") + v;
function dpRosterTag(p) {
  const f = dpFormOf(p.name),
    tr = dpTraits(p.name).map((id) => I18N.t(DP_TRAITS[id].n));
  return " · " + I18N.t("Forma {0}", dpSigned(f)) + (tr.length ? " · " + tr.join(", ") : "");
}
function dpRosterTip(p) {
  return dpTraits(p.name)
    .map((id) => I18N.t(DP_TRAITS[id].n) + ": " + I18N.t(DP_TRAITS[id].d))
    .join("\n");
}
// SoloQ: khoảng ước lượng POT, hẹp dần khi tuyển thủ có nhiều trận (700 → 2100).
function dpPotRange(t) {
  const pot = num(t && t.pot, 0, 100, 0),
    ovr = num(t && t.ovr, 0, 100, 0),
    w = Math.round(10 - 6 * dpClamp((num(t && t.games, 0, 1e6, 700) - 700) / 1400, 0, 1)),
    off = dpHash(String(t && t.name)) % (w + 1),
    lo = Math.max(ovr, pot - off),
    hi = Math.max(pot, Math.min(99, lo + w));
  return lo === hi ? String(lo) : lo + "–" + hi;
}

const dpPct = (m) => dpSigned(Math.round(m * 1000) / 10).replace(".", ",") + "%";
function dpStory(n, names) {
  const w = n.winner,
    sgn = w === 0 ? 1 : -1,
    gh = Array.isArray(n.gh) ? n.gh : [];
  let deficit = 0,
    lead = 0;
  gh.forEach((g) => {
    const d = sgn * num(g && g[1], -1e7, 1e7, 0);
    deficit = Math.max(deficit, -d);
    lead = Math.max(lead, d);
  });
  const ks = (v) => (Math.round(v / 100) / 10).toFixed(1).replace(".", ",") + "k";
  if (deficit >= 2500) return I18N.t("Virada: {0} chegou a ficar {1} de ouro atrás", names[w], ks(deficit));
  const min = Math.round(num(n.time, 0, 1e5, 0) / 60);
  if (min > 0 && min < 26) return I18N.t("Vitória rápida: {0} fechou o jogo em {1} min", names[w], min);
  return lead >= 1000 ? I18N.t("Domínio: {0} abriu {1} de ouro de vantagem", names[w], ks(lead)) : "";
}
// Gọi từ matchEnd. M = MATCH, out = "next" | "done" | "".
function dpEndPanel(n, M, out) {
  const frag = document.createDocumentFragment();
  if (!n || !Array.isArray(n.champs) || n.winner < 0) return frag;
  const lines = [],
    win = n.champs.filter((c) => c.team === n.winner),
    sc = (c) => (num(c.k, 0, 99, 0) + num(c.a, 0, 99, 0)) / Math.max(1, num(c.d, 0, 99, 0)) + num(c.dmg, 0, 1e8, 0) / 8000,
    mvp = win.slice().sort((a, b) => sc(b) - sc(a))[0],
    chName = (id) => (typeof _mtCh === "function" ? _mtCh(id) : id);
  if (mvp)
    lines.push(
      I18N.t("MVP: {0} ({1}) · {2} · {3} de dano", mvp.name, chName(mvp.champ), mvp.k + "/" + mvp.d + "/" + mvp.a, (Math.round(mvp.dmg / 100) / 10).toFixed(1).replace(".", ",") + "k")
    );
  const story = dpStory(n, M.names || []);
  story && lines.push(story);
  const killer = n.champs.slice().sort((a, b) => num(b.k, 0, 99, 0) - num(a.k, 0, 99, 0))[0];
  killer && killer !== mvp && num(killer.k, 0, 99, 0) >= 5 && lines.push(I18N.t("{0} liderou em abates: {1}", killer.name, killer.k));
  (Array.isArray(M.dpN) ? M.dpN : []).forEach((x) => lines.push(x));

  const box = mk("div", "m-ep m-dp");
  box.appendChild(mk("h3", "m-e3", I18N.t("DESTAQUES")));
  const ul = mk("ul", "m-dpl");
  lines.slice(0, 6).forEach((x) => ul.appendChild(mk("li", "", x)));
  box.appendChild(ul);

  const s = out === "next" && typeof carNext === "function" ? dpSeries(carNext()) : null;
  if (s) {
    const m = dpMomNext(s),
      row = mk("div", "m-dpm");
    row.appendChild(mk("span", "m-dpv " + (m < 0 ? "neg" : m > 0 ? "pos" : ""), I18N.t("Clima da série no próximo mapa: {0}", dpPct(m))));
    const raw = dpMomRaw(s.p, s.h, s.lost);
    if (raw < 0) {
      const used = dpOn() && CAR.dp.to === s.key,
        b = mk("button", "m-dpb", used ? I18N.t("Tempo técnico usado") : I18N.t("Pedir tempo técnico"));
      b.type = "button";
      b.title = I18N.t("Uma vez por série: zera a pressão negativa no próximo mapa.");
      b.disabled = used;
      b.onclick = (ev) => {
        ev.stopPropagation();
        if (!dpSeries(carNext()) || (dpOn() && CAR.dp.to === s.key)) return;
        dpState().to = s.key;
        b.disabled = true;
        b.textContent = I18N.t("Tempo técnico usado");
        row.firstChild.className = "m-dpv";
        row.firstChild.textContent = I18N.t("Clima da série no próximo mapa: {0}", dpPct(0));
        typeof svAutosave === "function" && svAutosave();
      };
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  frag.appendChild(box);
  return frag;
}

// --- Lưu ---
if (typeof SV !== "undefined" && SV && typeof SV.register === "function")
  SV.register("profund", {
    serialize: () => {
      if (!dpOn()) return { dp: null };
      dpPrune();
      const d = CAR.dp;
      return { dp: { f: Object.assign({}, d.f), t: Object.assign({}, d.t), s: Object.assign({}, d.s), to: d.to } };
    },
    sanitize: (s) => {
      const d = s && typeof s === "object" && s.dp && typeof s.dp === "object" ? s.dp : null;
      if (!d) return { dp: null };
      const out = { f: {}, t: {}, s: {}, to: typeof d.to === "string" ? d.to.slice(0, 160) : "" },
        keys = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.keys(o).filter((k) => DP_KEY_RX.test(k)).slice(0, DP_MAX_NAMES) : []);
      keys(d.f).forEach((k) => (out.f[k] = Math.round(num(d.f[k], -100, 100, 0))));
      keys(d.t).forEach((k) => {
        const a = Array.isArray(d.t[k]) ? d.t[k].filter((x, i, l) => typeof x === "string" && hasOwn(DP_TRAITS, x) && l.indexOf(x) === i) : [];
        a.length && (out.t[k] = a);
      });
      keys(d.s).forEach((k) => {
        const a = Array.isArray(d.s[k]) ? d.s[k] : [];
        out.s[k] = [0, 1, 2].map((i) => Math.round(num(a[i], 0, 1e5, 0)));
      });
      return { dp: out };
    },
    defaults: () => ({ dp: null }),
    prepare: (s, n) => {
      const had = hasOwn(CAR, "dp"),
        old = CAR.dp,
        m = (o) => Object.assign(Object.create(null), o),
        nv = s.dp ? { seed: n.sec.carreira.seed, f: m(s.dp.f), t: m(s.dp.t), s: m(s.dp.s), to: s.dp.to } : null;
      return {
        commit: () => {
          nv ? (CAR.dp = nv) : delete CAR.dp;
        },
        undo: () => {
          had ? (CAR.dp = old) : delete CAR.dp;
        },
      };
    },
  });
