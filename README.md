# LOL Manager Simulator

Trò chơi mô phỏng quản lý & huấn luyện đội tuyển Liên Minh Huyền Thoại (Esports Coach Simulator) chạy hoàn toàn trên trình duyệt (static web app, không cần backend).

Người chơi sẽ đóng vai HLV trưởng dẫn dắt một đội tuyển qua các giải quốc nội (**LCK, LPL, LEC, LCS, CBLOL, LCP**) và quốc tế (**MSI, Worlds**): quản lý đội hình, chuyển nhượng, scrims, cấm/chọn (Draft), mô phỏng trận đấu 3D, tài chính, thương hiệu và nhà tài trợ.

---

## Tính năng nổi bật

- **Giao diện Tiếng Việt mặc định** (hỗ trợ chuyển đổi Tiếng Việt / English / 中文 / Português), giữ nguyên tên tướng, tên tuyển thủ và các thuật ngữ game quen thuộc; tối ưu font chữ hỗ trợ đầy đủ dấu tiếng Việt.
- **Hệ thống Cấm/Chọn có chiều sâu (Khắc chế & Combo đội hình)**:
  - Dữ liệu đặc tính cho toàn bộ **173 tướng** (`js/draft/champ-traits.js`).
  - Phân tích trực quan 8 nhóm **Khắc chế** và 8 nhóm **Combo đội hình** ngay trong màn Draft, tích hợp trực tiếp vào engine mô phỏng trận đấu (`js/match/motor2.js`).
- **Mở rộng thương hiệu & Nhà tài trợ theo Split**:
  - 4 hạng mục phát triển (**Người hâm mộ, Mạng xã hội, Cửa hàng chính thức, Phòng VIP**) với cấp độ 1–5 và đặc quyền chiến lược riêng (tăng tinh thần thi đấu, giảm lãi vay, tăng tỷ lệ chiêu mộ, tăng giá bán tuyển thủ, giảm phí lót tay SoloQ, hiệu ứng vô địch).
  - Hệ thống **9 Nhà tài trợ** chia 3 Hạng mở khóa theo giá trị thương hiệu, trả thu nhập hàng tuần và thưởng mục tiêu cuối Split.
- **Chế độ Sự nghiệp đầy đủ**:
  - Thị trường chuyển nhượng, tuyển trạch Solo Queue, luyện tập / Scrims, tiến hóa & lão hóa tuyển thủ theo mùa, sự kiện nội bộ, bảng xếp hạng Meta và hệ thống Save/Export.
- **Công cụ tự động đồng bộ Roster, OVR & Patch Notes (`scripts/sync-rosters.mjs` + `scripts/update-patchnotes.mjs`)**:
  - Kéo đội hình hiện tại và thống kê trận đấu từ **Leaguepedia Cargo API** để cập nhật chuyển nhượng, tính toán **Hybrid OVR/POT** và hồ sơ phong cách (`js/data/estilo.js`).
  - Tự động ghi nhận thay đổi vào **Patch Notes** và hiển thị thẻ thông báo cập nhật ngay tại **Main Menu** khi có dữ liệu mới.
  - Tích hợp **GitHub Actions** (`.github/workflows/sync-rosters.yml`) tự chạy định kỳ **mỗi ngày** hoặc chạy tay theo khu vực.

---

## Chạy thử ở máy local

Dự án là static web app thuần HTML/CSS/JS (không cần build/bundler), chỉ cần chạy một HTTP server tĩnh:

```bash
# Dùng Python
python -m http.server 8080

# Hoặc dùng Node.js
npx serve .
```

Sau đó mở trình duyệt tại `http://localhost:8080`.

---

## Đồng bộ Roster tự động (CLI)

Yêu cầu Node.js >= 18:

```bash
# Xem trước chuyển nhượng & biến động OVR (không sửa file game)
node scripts/sync-rosters.mjs --dry-run

# Đồng bộ riêng một số khu vực
node scripts/sync-rosters.mjs --dry-run --region=KR,VN

# Bỏ qua cache cục bộ để tải dữ liệu mới nhất từ Leaguepedia
node scripts/sync-rosters.mjs --dry-run --fresh

# Áp dụng thay đổi vào js/data/teams.js, freeagents.js, potencial.js, estilo.js và xuất báo cáo
node scripts/sync-rosters.mjs --apply --report=scripts/.sync-report.json

# Tự động cập nhật Patch Notes & thông báo Main Menu từ báo cáo sync (hoặc từ lịch sử Git commit)
node scripts/update-patchnotes.mjs --from-sync=scripts/.sync-report.json
node scripts/update-patchnotes.mjs --ver=2.1 --dry-run

# Chỉ tính lại phong cách thi đấu (js/data/estilo.js) từ cache, không đụng roster
node scripts/sync-rosters.mjs --style-only
```

`estilo.js` lưu độ lệch 9 chỉ số của từng tuyển thủ, tính từ K/D/A, CS, vàng, sát thương và tỉ lệ thắng so với các tuyển thủ cùng vị trí. Tuyển thủ không có dữ liệu (SoloQ, học viện) giữ độ lệch ngẫu nhiên nhỏ như cũ.

Cấu hình tên đội Leaguepedia, mốc OVR từng khu vực và `overrides` cho từng tuyển thủ nằm tại `scripts/roster-config.json`.

---

## Deploy lên Vercel + Tự động cập nhật qua GitHub Actions

1. Import repository này vào [Vercel](https://vercel.com/new) với cấu hình mặc định (Framework Preset: **Other**, Root Directory: `./`) rồi bấm **Deploy**.
2. Trong GitHub repo, vào **Settings → Actions → General → Workflow permissions** chọn **Read and write permissions**.
3. Workflow `.github/workflows/sync-rosters.yml` sẽ tự động đồng bộ roster vào **10:00 sáng mỗi ngày** (hoặc chạy thủ công trong tab **Actions → Auto Sync LoL Rosters → Run workflow**). Khi có thay đổi dữ liệu, workflow tự cập nhật Patch Notes + thông báo Main Menu và commit lên nhánh `main` để Vercel tự động re-deploy.

---

## Cấu trúc thư mục

```text
index.html                     # Điểm vào chính, nạp CSS và toàn bộ module JS
manifest.webmanifest           # Cấu hình PWA
.github/workflows/
  sync-rosters.yml             # GitHub Actions tự động đồng bộ roster hàng tuần
scripts/
  sync-rosters.mjs             # CLI đồng bộ đội hình & tính OVR từ Leaguepedia
  roster-config.json           # Mapping tên đội, mốc OVR khu vực & overrides
js/
  core/                        # App router, i18n, audio, utils
  data/                        # Dữ liệu tướng, trang bị, ngọc, đội tuyển, i18n (vi/en/zh)
  draft/                       # Draft UI, bot AI, khắc chế & combo tướng (champ-traits.js)
  match/                       # Engine mô phỏng trận đấu (motor2.js) & hiển thị 3D
  career/                      # Sự nghiệp, mùa giải, chuyển nhượng, SoloQ, Scrims, sự kiện
  finance/                     # Mở rộng thương hiệu, đặc quyền, nhà tài trợ & khoản vay
  saves/                       # Lưu trữ localStorage & export/import save
css/                           # Stylesheet tách theo từng màn hình
assets/                        # Ảnh tuyển thủ, logo đội, icon UI, âm thanh & mô hình 3D
```

---

## Miễn trừ trách nhiệm

**LOL Manager Simulator** là dự án mô phỏng phi lợi nhuận do fan phát triển cho mục đích giải trí và học tập. Dự án không liên kết, không được tài trợ hay xác nhận bởi Riot Games hoặc League of Legends. Mọi thương hiệu, hình ảnh và tài sản trí tuệ liên quan đều thuộc quyền sở hữu của chủ sở hữu tương ứng.
