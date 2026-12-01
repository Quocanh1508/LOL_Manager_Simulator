# BRASLOL 2 — bản tải về (full source + assets)

 web app tĩnh, host Cloudflare Pages.
Tải ngày 2026-12-01. Đầy đủ 100% file có trên server.

## Tổng quan

| Hạng mục | Số lượng | Dung lượng |
|---|---|---|
| HTML | 1 (index.html, 20 KB) | 0.02 MB |
| JS | 146 file | 4.7 MB |
| CSS | 32 file | 0.3 MB |
| Asset | 763 file | 77 MB |
| **Tổng** | **942 file** | **~82 MB** |

Không có bundler. 146 thẻ `<script>` load trực tiếp trong `index.html`, mỗi module 1 file.
Không obfuscate, không sourcemap, không anti-debug — pretty-print trong DevTools là đọc được.

## Cấu trúc

```
index.html                 # toàn bộ script/css được nạp ở đây (thứ tự load = thứ tự phụ thuộc)
manifest.webmanifest
js/
  core/       # app, audio, save, i18n, utils, gfx
  data/       # TOÀN BỘ SỐ LIỆU CÂN BẰNG: champions, items, runes, builds, teams, leagues, seasons
  draft/      # logic cấm/chọn tướng
  match/      # motor2.js = toán mô phỏng trận; match.js = render 3D
  career/     # sự nghiệp: hợp đồng, chuyển nhượng, scrim, MSI, Worlds, danh tiếng, nghỉ hưu
  saves/      # localStorage + export/import file
css/          # 32 file, tách theo màn hình
assets/
  models/     # 35 file .glb — 43.9 MB (tướng, Baron, rồng, Herald, lính, trụ, nhà chính)
  img/
    players/  # 515 ảnh player (.webp)
    teams/    # 96 logo team
    ui/       # 43 file
    backgrounds/ objectives/ flags/ social/
  video/      # 4 file, 2.0 MB
  sounds/     # 21 file .mp3/.ogg (SFX)
  music/      # musica-fundo.ogg — 9.3 MB
  fonts/      # 3 file
```

## Lưu ý quan trọng khi đọc code

- `js/match/motor2.js` (60 KB) — toàn bộ toán trận nằm trong object `M2_G`:
  `firstGank:240, gankCd:130, csGold:9, jgGold:15, xpCs:72, goldSec:2.04,
  startGold:500, dps:.105, dt:.5, maxSteps:24`, `M2_END=2400` (trận 40 phút game).
  Đây là chỗ duy nhất đáng tách ra thành hàm thuần + test.
- `js/data/*` là 90% "luật chơi". Muốn chỉnh cân bằng thì sửa ở đây, đừng sửa logic.
- `js/core/audio.js` — SFX load kiểu `assets/sounds/<file>`, nhạc nền `assets/music/musica-fundo.ogg`,
  voice tướng `assets/sounds/champ-<TênTướng>/<pick|ban>.ogg`.
- `js/data/images.js` — ảnh tướng/item/rune KHÔNG nằm trong repo, nó build URL trỏ
  `ddragon.leagueoflegends.com` theo `IMG.ddragonVersion`; cờ thì `flagcdn.com`.

## Những file không tồn tại trên server (đường dẫn chết trong code gốc)

Các path này có trong code nhưng server trả về trang chủ, tức là file chưa từng được deploy.
Bản tải này không có chúng, và bản gốc cũng không có:

- `assets/img/backgrounds/config.jpg`
- `assets/img/home-bg.jpg`
- `assets/img/ui/challengerEmblem.png`
- `assets/img/ui/rps.png`
- `assets/img/cartas/*.webp` — cả thư mục không có (dùng cho mặt thẻ trong trận)
- `assets/sounds/champ-<TênTướng>/<pick|ban>.ogg` — cả cây voice tướng không có

Muốn có ảnh tướng/item/rune thì phải tự build URL theo ddragon. Carta/voice thì phải tự làm.

## Chạy thử

Cần HTTP server (không mở bằng `file://` được vì có fetch + module):

```bash
python3 -m http.server 8080
# mở http://localhost:8080
```

## Gợi ý bước tiếp theo

1. Đọc `js/data/*` trước để nắm toàn bộ bảng số.
2. Tách `motor2.js` → pure function + test, rồi mới chỉnh nhịp trận / snowball / tỉ lệ gank.
3. Đừng patch code cũ — rebuild: Vite + TypeScript, data ra JSON, sim là pure function.
4. Bản gốc nhúng three.js 5 lần (mỗi scene 1 bản) — gộp lại tiết kiệm ~2 MB ngay.
5. i18n bản gốc có PT/EN/ZH, cấu trúc `i18n-*` theo module, copy pattern đó dùng lại được.
