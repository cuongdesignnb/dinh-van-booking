# Báo cáo chuẩn bị launch SEO: 30/12/2026

**Trạng thái: READY FOR REVIEW.** Production vẫn **noindex** (cả HTML lẫn header HTTP), sitemap rỗng, chưa submit GSC, chưa đổi DNS.

- Nhánh: `feat/seo-launch-readiness`.
- Không có migration DB, nên không cần rollback dữ liệu.
- Checklist mở index: `gsc-launch-checklist.md`. Dữ liệu cần Owner xác nhận: `owner-data-to-verify.md`.

## 1. Trước và sau (7 trang chính và biến thể URL)

- **"Trước":** production ngày 30/12/2026.
- **"Sau":** bản này chạy local trên dữ liệu production (trạng thái KHÓA). Bảng cuối mục mô phỏng trạng thái MỞ ở local.

| Hạng mục | Trước | Sau (khóa) |
|---|---|---|
| HTTP status 7 trang chính | 200 | 200 |
| `http://`, `www.` | 200 (trùng nội dung) | `www.` → 301 về `https://cucphuongtravel.com` (ứng dụng). `http://` cần bật Force HTTPS ở Nginx (checklist mục 2) |
| Trailing slash `/phong-nghi/` | 308 → `/phong-nghi` | giữ nguyên |
| Trang không tồn tại | 404 | 404 |
| Canonical | **không có** ở mọi trang | tự trỏ về chính nó, URL tuyệt đối `https://cucphuongtravel.com/...` trên 7 trang và mọi trang chi tiết |
| `/lien-he?intent=combo`, `?intent=stay&adults=2&rooms=1` | không canonical | `noindex, follow` + canonical `/lien-he`; form vẫn nhận tham số (đã kiểm: "2 khách · 1 phòng") |
| Robots meta | `noindex, follow` | `noindex, follow` (khóa) |
| `X-Robots-Tag` | `noindex, follow` | `noindex, follow` (khóa) |
| Title / H1 | riêng từng trang, đúng 1 H1 | giữ nguyên (đã đúng) |
| Meta description | có | giữ nguyên |
| `og:url` | không có | có |
| `og:image` | **không có** | ảnh thương hiệu 1200×630 (`/og/cucphuongtravel-1200x630.jpg`), hoặc ảnh đại diện của trang chi tiết |
| Twitter Card | `summary` | `summary_large_image` |
| Favicon | `/api/v1/public/favicon.png` → **404** | `/favicon.ico`, `/icon.png` 512px, `/apple-icon.png` từ biểu tượng lá trong logo thật. Sửa luôn lỗi backend làm favicon 404 |
| JSON-LD | **0/7** trang | trang chủ: Organization + WebSite + WebPage. `/ve-minh`: AboutPage + Person (Đinh Vân) + Breadcrumb + FAQPage (FAQ đang hiển thị). `/lien-he`: ContactPage + Breadcrumb + ContactPoint. Danh mục rỗng: không phát (chưa có mục) |
| Sitemap | rỗng | rỗng (khóa) |
| robots.txt | `Disallow: /admin/, /api/`, không Sitemap | giữ nguyên. Không trang public nào cần tài nguyên dưới `/api/` (favicon đã chuyển ra ngoài) |
| ALT logo | "Logo" | tên thương hiệu |
| Logo | tải bản 2172×724 (128 KB) để hiển thị khoảng 130px | srcset 320/720px (sau khi chạy `backfill:media-renditions`), tải ngay ở header |
| Liên kết nội bộ | 14–15 link/trang, crawl được | giữ nguyên |

### Trạng thái MỞ (mô phỏng local, không bật trên production)

| URL | Robots | X-Robots-Tag |
|---|---|---|
| `/ve-minh`, `/lien-he` | `index, follow` | không có |
| `/` | `noindex` cho tới khi deploy backend mới (trang chủ sẽ vào danh sách SEO) | không có |
| `/phong-nghi`, `/diem-den`, `/combo-du-lich`, `/bai-viet` | `noindex` (danh mục chưa có mục nào được xuất bản) | không có |
| `/lien-he?intent=combo`, `/phong-nghi?adults=2` | `noindex` | không có |
| `/lich-phong`, `/doi-tac` | `noindex` | `noindex, follow` |
| `robots.txt` | có `Sitemap: https://cucphuongtravel.com/sitemap.xml` | |
| `sitemap.xml` | chỉ `/lien-he`, `/ve-minh` | |

## 2. Lighthouse (lab, không phải số liệu thực tế của người dùng)

Production **trước khi sửa**, 3 lượt mobile mỗi trang (lấy trung vị) và 1 lượt desktop:

| Trang | Mobile Perf | LCP | CLS | TBT | A11y | Desktop Perf / LCP / CLS |
|---|---|---|---|---|---|---|
| Trang chủ | 89–90 | 3,27s | 0,069 | 69ms | 96 | 100 / 0,59s / 0,011 |
| Danh mục phòng | 91–95 | 2,72s | 0,039 | 23ms | 100 | 100 / 0,57s / 0,006 |
| Bản đồ `/diem-den` | 76–94 | 2,82s | 0,000 | 48ms | 96 | 100 / 0,57s / 0,010 |

- Điểm SEO 66 trên Lighthouse là do đang `noindex`: đúng chủ ý khi còn khóa.
- Chưa có trang chi tiết nào được xuất bản để đo.

**Lỗi Lighthouse đã sửa trong bản này:**
- favicon 404 (lỗi console duy nhất);
- tương phản chữ placeholder ở ô chọn ngày;
- tên truy cập (accessible name) của 3 nút chọn ngày/khách không khớp chữ hiển thị;
- logo quá khổ (~124 KB lãng phí);
- ảnh LCP thiếu `fetchpriority=high`;
- ảnh hero dùng srcset khi đã có bản thu nhỏ.

**Còn lại, cần làm ngoài code:**
- Nginx aaPanel ghi đè cache: js/css/font bị `max-age=60`, ảnh bị thêm `no-cache`. Lighthouse báo ~316 KiB có thể cache tốt hơn. Xem checklist mục 2.
- LCP mobile khoảng 2,7–3,3s, gồm TTFB ~0,6s (trang render động) và CSS chặn hiển thị. Đo lại sau deploy, Nginx cache và backfill ảnh. Nếu vẫn trên 2,5s, bước tiếp theo là cache HTML ngắn hạn ở tầng proxy cho trang public.

**Lighthouse "sau":** chạy lại cùng cấu hình (3 lượt mobile) sau khi deploy và sửa Nginx.

## 3. GA4 và phễu chuyển đổi

- **Cấu hình:** Admin › Cài đặt › Thống kê (Google Analytics 4). ID được kiểm dạng `G-XXXXXXXXXX` ở cả form và API. Đọc lúc chạy, không cần build lại.
- **Khi nào chạy:** chỉ trên domain chính, sau khi khách bấm "Đồng ý"; không chạy ở `/admin` và `/doi-tac`.
- **Sự kiện:** `page_view`, `click_phone`, `click_zalo`, `search_availability`, `view_item`, `request_quote`.
  - `generate_lead`: chỉ sau khi API lưu yêu cầu, mỗi mã yêu cầu một lần.
  - `booking_confirmed`: chỉ khi đơn có trạng thái đã xác nhận.
  - Không có `purchase` (website không thu tiền).
- **Dữ liệu gửi đi:** danh sách tham số được phép (allow-list); không bao giờ gửi tên, số điện thoại, email hay nội dung form. Có test kiểm tra.

## 4. Quản trị SEO trong CMS

- **Admin › Cài đặt:** bảng 3 khóa index ✓/✗, giải thích rõ những gì vẫn noindex sau launch.
- **Trình sửa nội dung và nơi lưu trú** (đã có tiêu đề SEO, mô tả, slug, noindex, xem trước Google, trạng thái schema), bổ sung:
  - xem trước khi chia sẻ Facebook/Zalo;
  - canonical luôn hiển thị;
  - cảnh báo: thiếu ALT (ảnh đại diện, ảnh trong bài), có H1 trong thân bài, tiêu đề nhảy cấp, trùng tiêu đề/mô tả/slug;
  - nút kiểm tra liên kết nội bộ lỗi.
- **Ảnh trên bản đồ** (PR #22): album cho từng điểm.

## 5. Chưa làm trong đợt này (đề xuất đợt sau)

- **Trường có cấu trúc cho điểm đến:** giờ mở cửa, vé, lưu ý mùa vụ/an toàn, nguồn, ngày xác minh, toạ độ GPS kèm cờ chính xác/gần đúng. Cần migration và màn sửa; hiện viết trong thân bài.
- Trường "người duyệt / nguồn tham khảo" cho bài viết cẩm nang.
- Trang Chính sách bảo mật và Điều khoản: bản nháp ở `drafts/`, Owner duyệt rồi đăng.
- Không tự sinh 33 bài cho các điểm bản đồ, không tạo phòng hay combo mẫu.

## 6. Kiểm thử đã chạy

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` (web, backend) | đạt |
| `npm run lint` | 0 lỗi (3 cảnh báo cũ trong backend) |
| `npx playwright test -c playwright.seo.config.ts` | 28/28 đạt: 7 test mới mô phỏng index BẬT/TẮT, 2 test GA4 không gửi dữ liệu cá nhân, cùng các test cũ |
| `node backend/scripts/test.mjs` (sau `nest build`) | 112/112 đạt, gồm test kiểm tra ID GA4 và script tạo bản thu nhỏ ảnh |
| `next build` | đạt |
| **Local trên dữ liệu production** | head tags 7 trang + 2 biến thể; JSON-LD phân tích được; form `/lien-he?intent=stay&adults=2&rooms=1` nhận tham số; không tràn ngang; không lỗi console (ngoài HMR của bộ chạy thử) |
| **Mô phỏng index MỞ (local)** | robots, header, sitemap, robots.txt như bảng mục 1 |

Chưa chạy bộ Playwright đầy đủ trên Docker (cần stack local).

**Sau deploy cần kiểm tra lại:** form tư vấn với dữ liệu giả, tìm phòng `/lich-phong`, bản đồ 33 điểm, cổng đối tác `/doi-tac`.
