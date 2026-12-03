// Nạp sau cùng: lúc này SV và mọi section save (saves-game.js, profundidade.js, ...) đã đăng ký,
// nên mới khôi phục được ván đang chơi sau khi tải lại trang.
(function () {
  try {
    if (typeof SV === "undefined" || typeof SV.autoResume !== "function" || !SV.autoResume()) return;
    HOME.session = true;
    APP.paused = false;
    homeClose(false);
    APP.show(
      "career",
      preloadImgs(CAR.teams.map((t) => _logo(t)).concat(_starters(CAR.me).map((t) => IMG.playerPhoto(t.name))), 1500)
    );
  } catch (e) {
    console.error(e);
  }
})();
