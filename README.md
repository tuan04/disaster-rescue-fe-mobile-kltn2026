# Hệ thống Quản lý & Điều phối Cứu hộ Thiên tai — Mobile App

> **Smart Crisis Management System (KLTN 2026)** — Ứng dụng di động đa nền tảng xây dựng bằng **React Native (Expo)** dành cho **Người dân (Citizen)** và **Cứu hộ viên (Rescuer)**, tích hợp bản đồ GIS, cơ chế **Offline-first**, dự phòng gửi **SMS cầu cứu** và theo dõi vị trí thời gian thực.

---

## 1. Tính năng chính

### Dành cho Người dân (Citizen)
- **Gửi yêu cầu cầu cứu (SOS):** Gửi nhanh tọa độ GPS, số điện thoại, mức độ tình huống, mô tả và hình ảnh hiện trường; hỗ trợ lưu cục bộ (**Offline-first với SQLite**) khi mất mạng và tự động đồng bộ khi có kết nối trở lại, đồng thời hỗ trợ gửi **SMS cầu cứu** dự phòng (`expo-sms`).
- **Theo dõi yêu cầu & lộ trình cứu hộ:** Xem danh sách yêu cầu SOS của bản thân, cập nhật thông tin và theo dõi trực tiếp vị trí/lộ trình đội cứu hộ đang đến hỗ trợ.
- **Bản đồ thiên tai GIS:** Xem điểm SOS, điểm nguy hiểm (ngập lụt, sạt lở, cây đổ...), điểm trú ẩn an toàn và kho cứu trợ; gom cụm thông minh (`supercluster`).
- **Báo cáo điểm nguy hiểm:** Gửi cảnh báo sự cố thiên tai kèm vị trí để cộng đồng và đội cứu hộ phòng tránh.
- **Tiện ích cộng đồng:** Dự báo thời tiết theo vị trí, tin tức thiên tai, danh bạ khẩn cấp, hướng dẫn kỹ năng ứng phó và đăng ký nâng cấp lên tài khoản Cứu hộ viên (chụp ảnh CCCD trực tiếp).

### Dành cho Cứu hộ viên (Rescuer)
- **Quản lý đội cứu hộ:** Tạo đội, xin gia nhập đội, quản lý lời mời/yêu cầu tham gia và xem danh sách thành viên.
- **Tiếp nhận & Điều hướng nhiệm vụ:** Xem danh sách nhiệm vụ được phân công (`pending-assignments`) hoặc các điểm SOS lân cận, chấp nhận/từ chối/hủy/hoàn thành nhiệm vụ.
- **Dẫn đường theo mức độ rủi ro (`mission-navigation`):** Gợi ý lộ trình né/giảm thiểu đi qua vùng nguy hiểm và phát tọa độ GPS thời gian thực về trung tâm điều phối.
- **Quản lý vật tư đội & Lịch sử cứu hộ:** Theo dõi vật tư của đội (`team-inventory`), lịch sử các ca cứu hộ đã thực hiện kèm quãng đường di chuyển (`team-rescue-history`) và trao đổi nhanh (`rescue-chat`).

### Chung
- Đăng ký, đăng nhập, xác thực OTP, quên/đặt lại mật khẩu, quản lý hồ sơ cá nhân.
- Thông báo thời gian thực qua WebSocket (STOMP) với điều hướng trực tiếp tới màn hình liên quan.
- Hỗ trợ giao diện Sáng / Tối (**Light / Dark Mode**).

---

## 2. Công nghệ sử dụng

| Nhóm | Công nghệ |
| :--- | :--- |
| **Core** | React Native 0.81, Expo SDK 54, TypeScript 5.9 |
| **Routing** | Expo Router v6 (File-based Routing) |
| **Styling & UI** | NativeWind v4 (Tailwind CSS), `@gorhom/bottom-sheet`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-keyboard-controller` |
| **State & Data Fetching** | Redux Toolkit, TanStack React Query v5, Axios, React Hook Form + Yup |
| **Bản đồ GIS** | MapLibre React Native (`@maplibre/maplibre-react-native`), Supercluster, Goong Maps |
| **Lưu trữ Offline & Bảo mật** | `expo-sqlite` (Offline-first SOS queue), `expo-secure-store` (JWT token), `@react-native-async-storage/async-storage`, `@react-native-community/netinfo` |
| **Thiết bị & Cảm biến** | `expo-location` (GPS), `expo-camera`, `expo-image-picker`, `expo-sms`, `expo-haptics` |
| **Thời gian thực** | STOMP over WebSocket (`@stomp/stompjs`) |
| **Build & Phân phối** | Expo Development Client (`expo-dev-client`), EAS Build |

---

## 3. Cấu trúc dự án

```text
disaster-rescue-fe-mobile-kltn2026/
├── app/                           # Expo Router (File-based routing)
│   ├── (auth)/                    # Đăng nhập, đăng ký, OTP, quên/đặt lại mật khẩu
│   ├── (app)/                     # 4 tab chính: Home (index), Map, Notifications, Setting
│   └── (pages)/                   # Các màn hình chức năng chi tiết:
│                                  # sos-request, my-sos-requests, update-sos-request,
│                                  # create-hazard, hazard-point, safe-point, warehouse-point,
│                                  # sos-point, rescue-team, team-invitations, team-inventory,
│                                  # team-rescue-history, pending-assignments, mission-navigation,
│                                  # rescue-team-tracking, rescue-chat, weather-forecast,
│                                  # news-list, news-detail, emergency-contacts, profile, ...
├── assets/                        # Icon, splash screen, hình ảnh & font
├── components/                    # Các component tái sử dụng (map, bottom-sheet, cards, modals...)
├── constants/                     # Màu sắc theme (Light/Dark), hằng số cấu hình
├── contexts/                      # React Context (Theme, WebSocket, Offline Sync, Location...)
├── database/                      # Khởi tạo & thao tác SQLite cục bộ (Offline-first)
├── helpers/                       # Hàm hỗ trợ (điều hướng thông báo, tính khoảng cách, format...)
├── hooks/                         # Custom hooks (React Query, GPS, mạng, quyền thiết bị...)
├── services/                      # Tầng gọi API Backend & Goong Maps
├── store/                         # Redux store & slices
├── types/                         # TypeScript interfaces/types
├── validations/                   # Schema validate form (Yup)
├── android/                       # Native Android project (Expo Prebuild / Dev Client)
├── app.json                       # Cấu hình Expo (permissions, plugins, icons)
├── eas.json                       # Cấu hình profile build EAS (development, preview, production)
└── package.json
```

---

## 4. Biến môi trường

Tạo file `.env` ở thư mục gốc của dự án với các biến sau:

```env
EXPO_PUBLIC_BACKEND_URL=http://10.0.2.2:8000
EXPO_PUBLIC_WS_URL=ws://10.0.2.2:8000/ws
EXPO_PUBLIC_LOCATION_URL=http://10.0.2.2:8000
EXPO_PUBLIC_GOONG_MAP_KEY=your_goong_map_tiles_key
EXPO_PUBLIC_GOONG_API_KEY=your_goong_rest_api_key
```

> **Lưu ý:** Khi chạy trên Android Emulator kết nối Backend local, sử dụng `10.0.2.2` thay cho `localhost`. Khi chạy trên máy thật hoặc bản deploy, thay bằng domain/IP của Backend production (HTTPS/WSS).

---

## 5. Hướng dẫn cài đặt & chạy

### Yêu cầu môi trường
- **Node.js** `>= 20`
- **Android Studio / Android SDK** (nếu chạy Android Emulator hoặc build local)
- **EAS CLI** (`npm install -g eas-cli`) nếu build APK/AAB trên Expo Cloud

> Vì ứng dụng sử dụng các native module như `@maplibre/maplibre-react-native`, `expo-sqlite`, `expo-camera`..., cần chạy bằng **Development Build** (`expo-dev-client`) thay vì Expo Go.

### Cài đặt dependencies
```bash
npm install
```

### Chạy trên Android (Local Development Build)
```bash
# Build & cài đặt lên emulator/thiết bị Android
npm run android

# Hoặc khởi động Metro bundler cho dev-client đã cài sẵn
npm start
```

### Kiểm tra TypeScript & Lint
```bash
npx tsc --noEmit
npm run lint
```

### Build APK trên Cloud với EAS
```bash
# Build bản preview (APK cài đặt trực tiếp trên Android)
eas build --platform android --profile preview

# Build bản production
eas build --platform android --profile production
```

---

## 6. Hệ sinh thái dự án

- **Backend Microservices:** `disaster-rescue-be-kltn2026`
- **Web Admin & Cổng thông tin:** `disaster-rescue-fe-web-kltn2026`
- **Mobile App (Repo này):** `disaster-rescue-fe-mobile-kltn2026`

## 7. Nhóm thực hiện

- **Đề tài:** Khóa luận tốt nghiệp (KLTN 2026) — Khoa Công nghệ Thông tin, Trường Đại học Công nghiệp TP.HCM (IUH)
- **Sinh viên thực hiện:** Hà Thanh Tuấn, Trần Minh Trí
