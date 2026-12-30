# Dữ liệu cần Owner xác nhận trước khi xuất bản

Nguyên tắc:
- Không tự sinh bài mỏng, không bịa phòng, combo, giá, đánh giá hay toạ độ.
- Mỗi mục dưới đây chỉ được đưa lên website khi Owner (Đinh Vân) xác nhận đúng, kèm ảnh thật đúng địa điểm.

Số liệu kiểm kê ngày 30/12/2026, từ API công khai của production.

## 1. Hiện trạng nội dung

| Loại | Đã công khai | Ghi chú |
|------|-------------|---------|
| Nơi lưu trú | 0 | Có 11 cơ sở trong Admin nhưng chưa có hạng phòng/đơn vị và giá đã xác minh |
| Combo | 0 | |
| Điểm đến (trang chi tiết) | 0 | Các bài AI viết đang ở dạng nháp, chờ ảnh và duyệt |
| Bài viết cẩm nang | 0 | Nháp, chờ ảnh đại diện |
| Trang tĩnh (`/chinh-sach-bao-mat`…) | 0 | Bản nháp chính sách ở `docs/seo/drafts/` |
| Điểm trên bản đồ `/diem-den` | 33 | 25 điểm tham quan (10 điểm vị trí gần đúng) + 8 nơi lưu trú từ OpenStreetMap |

**Trang đủ điều kiện index ngay khi mở khóa:** trang chủ (sau khi deploy bản này), `/ve-minh`, `/lien-he`. Các danh mục (`/phong-nghi`, `/combo-du-lich`, `/diem-den`, `/bai-viet`) tự đủ điều kiện khi có ít nhất một mục đã xuất bản.

## 2. Chính sách và minh bạch (cần trước launch)

- [ ] **Chính sách bảo mật**: duyệt bản nháp `drafts/chinh-sach-bao-mat.md`, tạo trang slug `chinh-sach-bao-mat` (Admin › Chuyên trang).
- [ ] **Điều khoản sử dụng**: duyệt `drafts/dieu-khoan-su-dung.md`, slug `dieu-khoan-su-dung`.
- [ ] Thêm hai trang vào menu chân trang (Admin › Quản lý menu).
- [ ] Xác nhận thông tin liên hệ công khai: 0974045828, dinhvan511@gmail.com, địa chỉ "Đồng Tiến - Cúc Phương - Ninh Bình".
- [ ] Chỉ khi các thông tin trên là thông tin kinh doanh thật, bật "Dữ liệu doanh nghiệp đã xác minh" (`seo.structuredData.localBusiness`). Khi đó schema Organization mới chuyển thành TravelAgency.

## 3. E-E-A-T: người tư vấn

Trang `/ve-minh` đã phát schema Person "Đinh Vân" (người tư vấn địa phương), liên kết với Organization "Cúc Phương Travel".

- [ ] Xác nhận mô tả công việc hiện tại: "làm tại phòng kinh doanh Cúc Phương Mineral Retreat".
  - Đây là thông tin cá nhân công khai; website **không** nhận là đại diện chính thức của Cúc Phương Mineral Retreat hay Vườn quốc gia Cúc Phương.
  - Nếu cần, thêm câu "Cúc Phương Travel là trang cá nhân, không phải kênh chính thức của …".
- [ ] Ảnh chân dung thật (đang dùng ảnh phong cảnh làm ảnh Person).
- [ ] Mạng xã hội cá nhân hoặc thương hiệu có thật (Facebook, Zalo OA…) để đưa vào `sameAs`.
- [ ] Tác giả mặc định cho bài viết, ví dụ "Đinh Vân".

## 4. Bản đồ: 10 điểm vị trí gần đúng

Các điểm sau đang đặt theo sơ đồ tham quan của vườn, **chưa có toạ độ GPS**. Cần toạ độ (đo tại chỗ hoặc từ ban quản lý vườn):

| ID | Điểm | Cần |
|----|------|-----|
| `ho-yen-quang` | Hồ Yên Quang | GPS |
| `ban-cao-dang` | Bản Cao Đăng | GPS |
| `thac-may` | Thác Mây | GPS, tuyến đang mở hay không |
| `trung-tam-du-lich-2` | Trung tâm du lịch số 2 | GPS, còn hoạt động không |
| `ban-bien` | Bản Biện | GPS |
| `ban-trac` | Bản Trạc | GPS |
| `cay-sau` | Cây Sấu cổ thụ | GPS |
| `cay-dang-dong-dau` | Cây Dăng Đồng Dâu | GPS |
| `tram-kiem-lam-1`, `tram-kiem-lam-dang` | Trạm kiểm lâm | GPS (hoặc bỏ khỏi bản đồ) |
| `xuong-hoa-thach` | Bộ xương hoá thạch | GPS, có cho khách tham quan không |

- Thời gian đi bộ trên bản đồ lấy từ sơ đồ của vườn: cần xác nhận còn đúng.
- **Không tự chế** điều kiện tuyến, độ khó hay giá vé.
- Ảnh cho từng điểm: Admin › Điểm đến › Ảnh trên bản đồ. Chỉ dùng ảnh chụp đúng điểm đó.

## 5. Trang chi tiết điểm đến (cho mỗi bài trước khi xuất bản)

- [ ] Ảnh đại diện thật đúng địa điểm, kèm mô tả ảnh (ALT).
- [ ] Vị trí, đường đi từ cổng vườn hoặc Trung tâm Bống.
- [ ] Giờ mở cửa, giá vé: lấy từ thông báo chính thức của VQG Cúc Phương, ghi nguồn và ngày xác minh.
- [ ] Lưu ý mùa vụ, an toàn, quy định bắt buộc hướng dẫn viên.
- [ ] Ngày cập nhật hoặc xác minh gần nhất.

Nhập các thông tin này ở Admin › Điểm đến › mục **Thông tin hữu ích đã xác minh** (không cần viết lẫn trong thân bài):

- Giờ mở cửa, Thông tin vé, Mùa & thời điểm, Lưu ý an toàn: chép đúng theo nguồn chính thức. Để trống nếu chưa kiểm chứng; trang công khai chỉ hiện ô đã điền.
- Nguồn thông tin và Ngày xác minh: hiện dưới khối "Thông tin hữu ích" dạng "Nguồn: … · Xác minh ngày …". Khi đã điền giờ mở cửa hoặc thông tin vé thì bắt buộc có ngày xác minh (hệ thống không cho lưu nếu thiếu).
- Vĩ độ / Kinh độ: toạ độ GPS thật (khác với ghim trên bản đồ minh hoạ). Chỉ bật "Tọa độ GPS chính xác" khi đã đo tại chỗ hoặc lấy từ nguồn chính thức; chỉ khi đó toạ độ mới được đưa vào dữ liệu có cấu trúc (GeoCoordinates) cho Google. Toạ độ gần đúng vẫn hiện trên trang kèm ghi chú "vị trí gần đúng".
- Giờ mở cửa không được chuyển thành `openingHoursSpecification` vì là văn bản tự do.

## 6. Nơi lưu trú (cho mỗi cơ sở trước khi xuất bản)

- [ ] Tên, slug, địa chỉ, toạ độ (đã có trường latitude/longitude).
- [ ] Quan hệ cung cấp dịch vụ: Cúc Phương Travel **tư vấn hoặc nhận yêu cầu đặt phòng**, không phải chủ cơ sở.
- [ ] Hạng phòng: sức chứa đã xác minh (`capacityVerified`), số phòng, tiện nghi.
- [ ] Ảnh thật của cơ sở, có quyền sử dụng.
- [ ] Giá và điều kiện (nếu công bố) và phương thức xác nhận đặt phòng.
- [ ] Chỉ khi giá/tồn theo ngày đã xác minh mới bật Offer trong schema (đang tắt).

## 7. Combo

- [ ] Lịch trình theo ngày, thời lượng, đối tượng phù hợp.
- [ ] Bao gồm / không bao gồm, điều kiện bán, chính sách huỷ.
- [ ] Ảnh thật của dịch vụ trong combo.

## 8. Analytics

- [ ] Tạo GA4 property, lấy Measurement ID `G-…`, nhập vào Admin › Cài đặt › Thống kê, rồi bật.
- [ ] Trong GA4: đánh dấu `generate_lead` là sự kiện chính; thêm bộ lọc IP nội bộ.
