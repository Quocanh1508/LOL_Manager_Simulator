// Nạp script theo yêu cầu, để máy yếu không phải tải + phân tích những thứ chưa dùng tới lúc mở game.
const _lazyP = Object.create(null);
// Nạp lần lượt theo đúng thứ tự (async=false). Trả về Promise<boolean>: true nếu mọi file nạp được.
function lazyScripts(files) {
  const key = files.join("|");
  if (_lazyP[key]) return _lazyP[key];
  return (_lazyP[key] = new Promise((done) => {
    let left = files.length,
      ok = true;
    files.forEach((src) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = s.onerror = (ev) => {
        if (ev.type === "error") ok = false;
        if (--left === 0) {
          if (!ok) delete _lazyP[key]; // lỗi mạng: lần sau thử lại
          done(ok);
        }
      };
      document.head.appendChild(s);
    });
  }));
}

// Gói tiếng Trung (~300 KB). vi và zh đều dự phòng sang en, nên en vẫn nạp sẵn trong index.html.
const I18N_PACKS = Object.freeze({
  zh: [
    "js/data/i18n-zh.js", "js/data/i18n-zh-tweets.js", "js/data/i18n-zh-eventos.js", "js/data/i18n-zh-motor2.js",
    "js/data/i18n-zh-partida.js", "js/data/i18n-zh-carreira.js", "js/data/i18n-zh-menus.js", "js/data/i18n-zh-mercado.js",
    "js/data/i18n-zh-elenco.js", "js/data/i18n-zh-soloq.js", "js/data/i18n-zh-maeventos.js", "js/data/i18n-zh-saves.js",
    "js/data/i18n-zh-gerenciar.js", "js/data/i18n-zh-career.js", "js/data/i18n-zh-extra4.js", "js/data/i18n-zh-draft.js",
    "js/data/i18n-zh-extra.js", "js/data/i18n-zh-social.js", "js/data/i18n-zh-patchnotes2.js", "js/data/i18n-zh-financas.js",
    "js/data/i18n-zh-patchnotes.js",
  ],
});
const _i18nPackDone = Object.create(null);
// Gọi từ I18N.set: nếu ngôn ngữ cần gói chưa nạp thì nạp rồi dịch lại trang.
function i18nPack(lang) {
  if (!hasOwn(I18N_PACKS, lang) || _i18nPackDone[lang]) return;
  lazyScripts(I18N_PACKS[lang]).then((ok) => {
    if (!ok) return;
    _i18nPackDone[lang] = true;
    I18N.lang === lang && I18N.set(lang);
  });
}

// Bộ dựng trận 3D (~600 KB, chứa three.js riêng): chỉ cần khi vào trận đầu tiên.
const match3dLoad = () => lazyScripts(["js/core/three-quiet.js", "js/vendor/match3d.js"]);
