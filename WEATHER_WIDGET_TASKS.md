# Kế hoạch tích hợp widget thời tiết

Ngày lập: 22/11/2026. Trạng thái: đề xuất, chưa triển khai.

Mục tiêu: hiển thị widget ngay phía trên mục **Các tiện ích** trong `app/(app)/index.tsx` của mobile. Backend cung cấp API chung để web có thể sử dụng sau. Widget gồm nhiệt độ, độ ẩm, trạng thái thời tiết và xác suất mưa theo khung giờ; không làm chậm thao tác SOS.

## Kiến trúc đề xuất

Luồng: **Mobile hoặc Web → API Gateway → integration-service → cache Redis hoặc API thời tiết**.

| Phương án | Ưu điểm | Đánh đổi | Đánh giá |
| --- | --- | --- | --- |
| Frontend gọi nhà cung cấp trực tiếp | Làm thử nhanh, ít mã backend | Không giữ bí mật được key nhúng trong app; mỗi thiết bị dùng quota riêng; web phụ thuộc CORS của nhà cung cấp | Phù hợp bản thử nhỏ với API cho phép gọi công khai |
| Frontend gọi backend | Giữ key phía server khi có; cache dùng chung; chuẩn hóa dữ liệu; dễ thay nhà cung cấp | Thêm một chặng mạng, cần vận hành endpoint và cache | Chọn cho hệ thống này |

Đặt module thời tiết trong `core-service/integration-service`, vì đây là nơi tích hợp nguồn ngoài. Gateway xử lý định tuyến và giới hạn request; logic lấy dữ liệu nằm trong service. Chưa cần tạo microservice riêng, lưu lịch sử vào database, Kafka hay WebSocket cho MVP.

Backend dùng cache theo khu vực với thời gian dữ liệu còn mới là 10 phút; frontend dùng React Query với `staleTime` 10 phút. Đây là thông số khởi đầu để điều chỉnh sau khi đo quota và độ trễ. Cache frontend giảm request từ một thiết bị, cache backend giảm request tới nhà cung cấp giữa nhiều thiết bị.

## Nhà cung cấp và dữ liệu

Ưu tiên thử **Open-Meteo** cho giai đoạn khóa luận. Gói miễn phí dành cho sử dụng phi thương mại, có giới hạn truy cập và không bảo đảm uptime; cần ghi nguồn dữ liệu. Đánh giá lại gói dịch vụ trước khi vận hành thương mại. Xem [gói sử dụng Open-Meteo](https://open-meteo.com/en/pricing).

Theo [Forecast API](https://open-meteo.com/en/docs), có thể lấy nhiệt độ và độ ẩm qua `current`, xác suất giáng thủy qua `hourly.precipitation_probability`. Dữ liệu current dựa trên mô hình thời tiết, không nên ghi là đo trực tiếp tại thiết bị. Xác suất theo giờ của nhà cung cấp áp dụng cho một giờ trước timestamp trả về.

MVP chọn khung giờ chứa thời điểm hiện tại: ví dụ lúc 14:20, lấy xác suất tại timestamp 15:00 và hiển thị “Khả năng mưa 14:00–15:00”. Không ghi “một giờ tới” vì khoảng đó không phải 14:20–15:20. Backend trả rõ đầu/cuối khoảng dự báo; kiểm tra lại quy ước khi đổi nhà cung cấp.

## Hợp đồng API dự kiến

`GET /api/v1/weather?latitude={lat}&longitude={lon}`

Endpoint đọc công khai để khách ở trang chủ cũng dùng được; có rate limit. Phản hồi theo `ApiResponse<WeatherResponse>` của `common-lib`.

| Nhóm | Trường dự kiến | Quy ước |
| --- | --- | --- |
| Khu vực | `location.latitude`, `location.longitude` | Tọa độ đại diện khu vực cache, không khẳng định là GPS chính xác của người dùng |
| Thời tiết hiện tại | `current.temperatureC`, `current.humidityPercent`, `current.conditionCode`, `current.isDay`, `current.validAt` | Đơn vị cố định; mã trạng thái chuẩn nội bộ; thời điểm dữ liệu có hiệu lực |
| Dự báo mưa | `forecast.precipitationProbabilityPercent`, `forecast.periodStart`, `forecast.periodEnd` | Xác suất 0–100 và khoảng thời gian rõ ràng |
| Độ mới | `meta.fetchedAt`, `meta.freshUntil`, `meta.usableUntil`, `meta.isStale` | Phân biệt thời điểm lấy dữ liệu với thời điểm dự báo; không đổi timestamp khi đọc cache |
| Nguồn | `meta.provider`, `meta.attributionUrl`, `meta.timezone` | Hiển thị nguồn; Việt Nam dùng `Asia/Ho_Chi_Minh` |

Timestamp API dùng ISO 8601 có UTC offset hoặc UTC. Giá trị không có dữ liệu là `null`, UI hiện “—”; không thay bằng 0. Dùng tên `precipitationProbabilityPercent` để giữ đúng nghĩa dữ liệu giáng thủy của nhà cung cấp, dù nhãn UI tiếng Việt là “Khả năng mưa”.

## Checklist triển khai

### 1. Chốt phạm vi và kiểm chứng dữ liệu

- [ ] Chốt MVP mobile gồm tên khu vực hoặc “Gần vị trí của bạn”, nhiệt độ, độ ẩm, icon/trạng thái, xác suất mưa kèm giờ, thời điểm cập nhật và nguồn.
- [ ] Kiểm tra điều kiện sử dụng, quota và attribution của nhà cung cấp tại thời điểm triển khai; ghi cách cấu hình endpoint/key nếu dùng gói có key.
- [ ] Gọi thử dữ liệu tại một số tọa độ Việt Nam, kiểm tra trường bị thiếu, đơn vị, múi giờ và độ trễ; chỉ yêu cầu những trường cần dùng.
- [ ] Chốt fallback khi chưa có GPS: khu vực người dùng đã chọn, nếu chưa có thì TP.HCM và ghi rõ “Khu vực mặc định”.
- [ ] Chốt contract trên trước khi làm backend và UI; bổ sung gió/cảm giác như ở giai đoạn sau nếu cần.

### 2. Backend trong integration service

- [ ] Tạo `WeatherController`, `WeatherService`/`WeatherServiceImpl`, DTO và adapter `WeatherProviderClient`; tách mapping nhà cung cấp khỏi controller.
- [ ] Validate latitude từ -90 đến 90, longitude từ -180 đến 180; từ chối số không hữu hạn, tham số thiếu hoặc sai định dạng.
- [ ] Chuẩn hóa đơn vị, mã thời tiết, giá trị null và thời gian; chọn đúng khung giờ dự báo, kể cả sát nửa đêm.
- [ ] Cấu hình HTTP timeout tổng khoảng 5 giây làm điểm khởi đầu; giới hạn retry trong ngân sách thời gian, không retry ngay với lỗi 4xx/429.
- [ ] Bổ sung dependency và cấu hình Redis cho integration-service nếu chưa có; dùng namespace cache riêng, không đọc dữ liệu nghiệp vụ của service khác.
- [ ] Chuẩn hóa tọa độ thành ô khu vực, khởi đầu khoảng 0,02 độ; dùng cùng tọa độ đại diện cho cache key và request nhà cung cấp. Đánh giá lại ở ven biển/địa hình cao.
- [ ] Cache key gồm phiên bản contract, nhà cung cấp, khu vực, đơn vị và múi giờ; không dùng từng tọa độ GPS dao động làm một key mới.
- [ ] Lưu bản tốt gần nhất tối đa 30 phút, nhưng đánh dấu hết mới sau 10 phút. Khi provider lỗi, chỉ phục vụ bản cũ còn trong hạn và đặt `isStale=true`.
- [ ] Khi khung dự báo đã hết hiệu lực, ẩn xác suất mưa hoặc ghi rõ giờ cũ; không trình bày dự báo cũ như khung giờ hiện tại. Không có cache hợp lệ thì trả lỗi chuẩn, không tạo dữ liệu giả.
- [ ] Gộp các request đồng thời cùng khu vực khi cache hết mới để tránh nhiều lượt gọi provider. Redis lỗi phải có hành vi giới hạn tải, không chuyển mọi request thành gọi provider không kiểm soát.
- [ ] Map lỗi qua `BusinessException`/`ErrorCode` và `GlobalExceptionHandler`; định nghĩa lỗi đầu vào, provider không sẵn sàng và rate limit theo chuẩn dự án.

### 3. Gateway và cấu hình vận hành

- [ ] Thêm route `/api/v1/weather` tới `INTEGRATION-SERVICE` trong cấu hình gateway local/prod; kiểm tra thứ tự route.
- [ ] Cho phép GET thời tiết ở cơ chế xác thực gateway và security của service nếu có; kiểm tra cả khách chưa đăng nhập và người đã đăng nhập.
- [ ] Áp dụng rate limit cho endpoint và ngân sách gọi provider toàn hệ thống; theo dõi để không vượt quota khi số khu vực tăng.
- [ ] Đưa URL provider, key nếu có, timeout, thời hạn cache vào Config Server và biến môi trường; không hardcode key trong frontend/repository.
- [ ] Kiểm tra cấu hình kết nối Redis, secret và workflow deploy integration-service/gateway nếu cần bổ sung biến mới.
- [ ] Ghi metric số lần gọi provider, cache hit/miss, timeout, 429 và độ trễ; không log key hoặc tọa độ người dùng chi tiết không cần thiết.

### 4. Frontend mobile

- [ ] Tạo `types/weather.ts`, `services/weather.service.ts`, `hooks/queries/useWeatherQuery.ts`; dùng Axios/API wrapper hiện có và export hook qua `hooks/queries/index.ts`.
- [ ] Tái sử dụng `useUserCoordinates()` và `useLocationStatus()` trong `hooks/useLocation.ts`; kiểm tra `isRealLocation` để phân biệt GPS với `DEFAULT_COORDS`.
- [ ] Tách lựa chọn khu vực thời tiết khỏi tọa độ dùng cho SOS; không ghi vị trí mặc định hoặc vị trí chọn tay vào nguồn GPS cứu hộ.
- [ ] Không tạo watcher GPS mới cho widget. Nếu cần quyền vị trí, dùng luồng foreground hiện có; xem [Expo Location](https://docs.expo.dev/versions/v54.0.0/sdk/location/).
- [ ] Query key chứa khu vực đã chuẩn hóa; chỉ bật query khi xác định được khu vực thật hoặc fallback rõ ràng. Debounce đổi khu vực, không refetch theo từng lần GPS cập nhật.
- [ ] Đặt `staleTime` 10 phút, retry giới hạn; chỉ cập nhật định kỳ khi màn hình hiện và app hoạt động. Khi quay lại app/màn hình, chỉ fetch nếu đã cũ; thao tác làm mới vẫn tuân thủ cache backend.
- [ ] Tạo `components/home/WeatherWidget.tsx`, dùng theme/NativeWind hiện có; chèn trước `<Section title="Các tiện ích">` trong `app/(app)/index.tsx`.
- [ ] Có skeleton gọn, trạng thái thiếu quyền/GPS, mất mạng, lỗi provider, dữ liệu cũ và nút thử lại; widget tải độc lập với tiện ích, tin tức và SOS.
- [ ] Hiện tên khu vực chọn tay/mặc định hoặc nhãn “Gần vị trí của bạn”; chưa cần thêm API reverse geocoding cho MVP.
- [ ] Khi offline, chỉ hiển thị cache cùng khu vực còn trong `usableUntil` và ghi rõ dữ liệu cũ. Nếu muốn giữ dữ liệu qua lần khởi động app, làm persistence riêng có hạn dùng; cache RAM không tự bảo đảm việc này.
- [ ] Hiện attribution và giờ dự báo; hỗ trợ dark mode, chữ lớn, màn hình nhỏ, nhãn đọc màn hình và icon ngày/đêm.

### 5. Kiểm thử và nghiệm thu

- [ ] Test backend mapping dữ liệu thiếu/null, đơn vị, mã thời tiết lạ, timestamp có offset, chuyển giờ và chuyển ngày.
- [ ] Test cache miss/hit/hết mới/hết hạn, nhiều request cùng khu vực, provider timeout/429/5xx và Redis lỗi.
- [ ] Test endpoint qua gateway với khách/đã đăng nhập, tọa độ sai và rate limit.
- [ ] Test UI với GPS thật, tọa độ mặc định, từ chối quyền, tắt GPS, di chuyển qua khu vực mới, mất mạng và mở lại app.
- [ ] Xác nhận dữ liệu khu vực trước không xuất hiện như dữ liệu khu vực mới; null không thành 0%; khung giờ hết hạn không mang nhãn hiện tại.
- [ ] Xác nhận widget nằm trên Các tiện ích và lỗi thời tiết không chặn nút SOS hoặc tải trang chủ.
- [ ] Đo request: nhiều lần mở trang trong 10 phút ở cùng khu vực không làm phát sinh một request provider cho mỗi lần mở; cùng lúc nhiều người không gây dồn request.
- [ ] Chạy lint/typecheck frontend và test/build backend phù hợp với module thay đổi; smoke test trên thiết bị Android/iOS và môi trường staging.

## Thứ tự thực hiện

1. Kiểm chứng nhà cung cấp và chốt contract, vị trí/fallback.
2. Làm endpoint, cache, route và cấu hình backend.
3. Làm service/hook, widget và gắn vào trang index mobile.
4. Kiểm thử lỗi, quota, độ mới dữ liệu và triển khai thử.

Web tái sử dụng cùng endpoint khi mở rộng. Dự báo nhiều giờ/ngày, gió, cảm giác như và nguồn cảnh báo khí tượng chính thức là các hạng mục sau MVP. Không suy ra cảnh báo ngập/lũ hoặc kích hoạt SOS tự động chỉ từ xác suất mưa của widget.
