# Checklist mở index và đưa vào Google Search Console

Trạng thái hiện tại: **READY FOR REVIEW, index vẫn KHÓA**. Không mở index, không submit sitemap hay GSC, không đổi DNS cho tới khi Owner duyệt launch.

## 1. Cơ chế khóa index

Website chỉ được index khi **đủ cả ba khóa**. Thiếu một khóa thì mọi trang public trả `noindex, follow` (thẻ meta và header `X-Robots-Tag`), sitemap rỗng và robots.txt không khai báo sitemap.

| # | Khóa | Ai đặt | Ở đâu | Mặc định |
|---|------|--------|-------|----------|
| 1 | `SEO_INDEXING_ALLOWED=true` | Người vận hành server, khi Owner duyệt | file `.env` cạnh `compose.yaml` (`api` + `web`) | `false` |
| 2 | "Cho phép index (SEO_INDEX_ENABLED)" | Tài khoản có quyền `settings.write` | Admin › Cài đặt › SEO › SEO mặc định | tắt |
| 3 | Tên miền chính thức = `SEO_APPROVED_CANONICAL_ORIGIN` | Admin (domain) + server (domain được duyệt) | Admin › Cài đặt › SEO và `.env` | trống |

- Deploy, restart hay migration **không bật** khóa nào: giá trị mặc định trong `compose.yaml` là `false` và trống.
- Admin › Cài đặt hiển thị trạng thái ✓/✗ của từng khóa.
- Canonical, `og:url` và JSON-LD luôn trỏ về `https://cucphuongtravel.com` ở cả hai trạng thái. Đó **không** phải là mở index.

**Khi đã mở index, vẫn luôn noindex:**
- `/doi-tac`, `/lich-phong`, `/dat-phong`, `/tai-khoan`, `/tra-cuu`, `/admin`, `/api` (thêm header `X-Robots-Tag`);
- nội dung nháp hoặc bật "Ẩn khỏi Google";
- trang mỏng (dưới 160 ký tự nội dung) hoặc không có ảnh đại diện;
- danh mục rỗng;
- URL có tham số lọc hoặc cá nhân hóa (`?adults=…`, `?sort=…`);
- `/lien-he?intent=…`: noindex, canonical về `/lien-he`.

`robots.txt` không phải cơ chế bảo mật: Admin và API đã yêu cầu đăng nhập và phân quyền.

## 2. Nginx trên server (aaPanel), cần làm trước launch

Hiện tại HTTP, HTTPS, www và non-www đều trả 200. Ứng dụng đã tự chuyển `www.` về domain chính (301), nhưng **HTTP→HTTPS phải làm ở Nginx phía trước**, vì ứng dụng chỉ nhận HTTP từ gateway.

**Bước 1. Bật Force HTTPS.** aaPanel › Website › cucphuongtravel.com › SSL › bật **Force HTTPS**. Chứng chỉ phải phủ cả `www.cucphuongtravel.com`.

**Bước 2. Chuyển `www` về domain chính** ở cấp Nginx (dự phòng cho `/api`, `/media`). Thêm vào config site:

```nginx
# HTTP (mọi host) → https://cucphuongtravel.com, giữ đường dẫn và query
server {
    listen 80;
    server_name cucphuongtravel.com www.cucphuongtravel.com;
    location ^~ /.well-known/acme-challenge/ { root /www/wwwroot/cucphuongtravel.com; }
    location / { return 301 https://cucphuongtravel.com$request_uri; }
}
# https://www → https://cucphuongtravel.com
server {
    listen 443 ssl;
    http2 on;
    server_name www.cucphuongtravel.com;
    # ssl_certificate / ssl_certificate_key: dùng cùng chứng chỉ của site
    return 301 https://cucphuongtravel.com$request_uri;
}
```

**Bước 3. Bỏ khối cache mặc định của reverse proxy aaPanel** (file trong `/www/server/panel/vhost/nginx/proxy/cucphuongtravel.com/`). Nó đang:
- đặt `expires 1m` cho js/css/font, trong khi Next.js đã gửi `max-age=31536000, immutable`;
- thêm `Cache-Control: no-cache` thứ hai cho ảnh `/media`. Hai header mâu thuẫn nhau nên trình duyệt không cache ảnh.

Xóa hoặc comment đoạn tương tự:

```nginx
set $static_fileXX 0;
if ( $uri ~* "\.(gif|png|jpg|css|js|woff|woff2)$" ) { set $static_fileXX 1; expires 1m; }
if ( $static_fileXX = 0 ) { add_header Cache-Control no-cache; }
```

Ứng dụng đã tự đặt header cache đúng: HTML `no-store`, `/_next/static` và `/media` cache 1 năm.

**Bước 4. Kiểm tra lại** bằng các lệnh dưới. Ba lệnh đầu phải trả `301` về `https://cucphuongtravel.com/`, lệnh cuối chỉ còn **một** dòng `Cache-Control` có `immutable`:

```bash
curl -sI http://cucphuongtravel.com/ | head -3
curl -sI http://www.cucphuongtravel.com/phong-nghi | head -3
curl -sI https://www.cucphuongtravel.com/phong-nghi?x=1 | head -3
curl -sI https://cucphuongtravel.com/_next/static/css/<tên-file>.css | grep -i cache
```

## 3. Việc nội dung trước launch

Xem `owner-data-to-verify.md`. Tối thiểu cần:
- [ ] Trang **Chính sách bảo mật** (slug `chinh-sach-bao-mat`) và **Điều khoản sử dụng** (slug `dieu-khoan-su-dung`) đã xuất bản. Bản nháp ở `docs/seo/drafts/`. Banner thống kê tự hiện link khi trang chính sách tồn tại.
- [ ] Ít nhất vài trang chi tiết thật (điểm đến hoặc bài viết) đã xuất bản, có ảnh đại diện thật đúng địa điểm và nội dung ≥ 160 ký tự. Danh mục chỉ được index khi có mục.
- [ ] Đã chạy script tạo bản thu nhỏ ảnh (mục 5).

## 4. Các bước mở index (chỉ khi Owner duyệt)

1. Backup:
   - `docker compose exec postgres pg_dump -U <user> -Fc <db> > backup-$(date +%F).dump`;
   - nén thư mục media volume.
2. Admin › Cài đặt › SEO › SEO mặc định:
   - Tên miền chính thức: `https://cucphuongtravel.com`;
   - bật "Cho phép index";
   - (tùy chọn) dán mã xác minh Google Search Console.
3. Trên server: thêm vào `.env` hai dòng `SEO_INDEXING_ALLOWED=true` và `SEO_APPROVED_CANONICAL_ORIGIN=https://cucphuongtravel.com`, rồi chạy `docker compose up -d api web && docker compose restart gateway`.
4. Kiểm tra:
   - Admin › Cài đặt hiện ✓ cả ba khóa;
   - `curl -sI https://cucphuongtravel.com/ve-minh` không còn `x-robots-tag`;
   - HTML có `<meta name="robots" content="index, follow">`;
   - `https://cucphuongtravel.com/sitemap.xml` liệt kê đúng các URL đủ điều kiện;
   - `robots.txt` có dòng `Sitemap:`.
5. Google Search Console:
   - thêm property dạng Domain (xác minh DNS TXT) hoặc URL-prefix `https://cucphuongtravel.com/`;
   - submit `https://cucphuongtravel.com/sitemap.xml`;
   - dùng **URL Inspection** cho trang chủ, `/ve-minh`, `/lien-he` và từng trang chi tiết đã xuất bản.
6. **Rich Results Test** và **Schema Markup Validator** cho trang chủ, `/ve-minh` và một trang chi tiết.
7. Theo dõi GSC 2–4 tuần: Coverage, Page indexing, Core Web Vitals (số liệu thực tế của người dùng).

**Rollback:** tắt công tắc Admin hoặc đặt lại `SEO_INDEXING_ALLOWED=false`. Mọi trang lập tức trả noindex và sitemap rỗng, không cần build lại. Không có migration DB trong đợt này.

## 5. Sau khi deploy bản này

```bash
cd /www/wwwroot/cucphuongtravel.com && git fetch && git merge --ff-only origin/main && docker compose up -d --build api web && docker compose restart gateway
# Tạo bản thu nhỏ cho ảnh đã có (chạy thử trước, rồi mới --apply):
docker compose exec api npm run backfill:media-renditions
docker compose exec api npm run backfill:media-renditions -- --apply
```

## 6. GA4 (tùy chọn, độc lập với index)

Admin › Cài đặt › SEO › Thống kê (Google Analytics 4): nhập Measurement ID `G-XXXXXXXXXX` rồi bật.

- **Phạm vi:** chỉ chạy trên `cucphuongtravel.com`, sau khi khách bấm "Đồng ý"; không chạy ở `/admin` và `/doi-tac`.
- **Sự kiện:** `page_view`, `click_phone`, `click_zalo`, `search_availability`, `view_item`, `request_quote`.
  - `generate_lead`: chỉ khi API đã lưu yêu cầu.
  - `booking_confirmed`: chỉ khi đơn có trạng thái đã xác nhận.
- **Không gửi:** tên, số điện thoại, email hay nội dung form.
- **Trong GA4:** đánh dấu `generate_lead` là sự kiện chính; loại trừ IP văn phòng hoặc nội bộ.
