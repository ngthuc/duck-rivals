# 🦆 Duck Rivals

Game đua vịt nhiều người chơi để học mô hình **Authoritative Game Server**: client chỉ gửi *ý định* (đổi làn, bấm buff), server là nơi duy nhất quyết định vị trí, va chạm, người thắng và bảng xếp hạng.

## Cấu trúc mono-repo (Nx)

| Thư mục | Vai trò |
| --- | --- |
| `lib_game-core/` | Thư viện dùng chung: hằng số luật chơi, kiểu dữ liệu giao thức, chuẩn hoá tên, **`RaceRoom`** (mô phỏng đua authoritative, không phụ thuộc mạng/DOM) |
| `client_duck-rivals/` | Client React + Vite, mobile first, HTML5 Canvas. Chạy online hoặc **standalone** |
| `server_duck-rivals/` | Server Node.js: WebSocket (phòng đua, tick 25 TPS) + HTTP `/ping`, `/sync`, `/leaderboard` |

Quy tắc đặt tên thư mục: `lib_<tên>`, `client_<tên>`, `server_<tên>`. Tên project Nx trùng tên thư mục (`nx run client_duck-rivals:dev`).

`RaceRoom` là điểm mấu chốt: **server thật** và **client standalone** chạy cùng một bộ luật, chỉ khác nơi nó chạy (Node.js hay trình duyệt).

## Bắt đầu

```bash
npm install
npm run dev:server        # server http+ws tại :8787
npm run dev:client        # client tại http://localhost:5173 (tự thử kết nối :8787)
```

Client (`client_duck-rivals`) có đủ 3 script:

```bash
npx nx run client_duck-rivals:dev      # vite dev server
npx nx run client_duck-rivals:build    # typecheck + build ra dist/
npx nx run client_duck-rivals:start    # build rồi vite preview (phục vụ bản build)
```

Các lệnh chung: `npm run build`, `npm run typecheck`, `npm test`, `npm run graph`.

### Biến môi trường

| Biến | Nơi dùng | Ý nghĩa |
| --- | --- | --- |
| `VITE_SERVER_URL` | client (lúc build/dev) | URL server. **Để trống = luôn standalone**. `dev` mặc định trỏ `http://localhost:8787` (`.env.development`) |
| `VITE_BASE` | client (lúc build) | Đường dẫn gốc, GitHub Pages dùng `/<tên-repo>/` |
| `PORT` | server | Mặc định 8787 |
| `CORS_ORIGIN` | server | Origin được phép gọi `/ping`, `/sync`, `/leaderboard` (mặc định `*`; nên đặt thành `https://<user>.github.io`) |
| `BOT_FILL_DELAY` | server | Số giây chờ người thật trước khi bot lấp chỗ trống (mặc định 4) |

## Chế độ standalone

- Khi khởi động client **ping** server (`GET /ping`, timeout 2,5 s). Có phản hồi → online (ván đấu chạy trên server qua WebSocket). Không phản hồi, hoặc không cấu hình server → **standalone**: ván đấu chạy cục bộ bằng `RaceRoom` ngay trong trình duyệt.
- Standalone ghi hồ sơ + kết quả vào **IndexedDB** (`duck-rivals`). Mỗi dòng người chơi có cờ `synced`. Dữ liệu mất theo cơ chế của IndexedDB (người dùng xoá, hết hạn, chế độ riêng tư…) – chấp nhận theo thiết kế. Nếu IndexedDB không dùng được, client rơi về bộ nhớ tạm.
- Đồng bộ: `POST /sync` gửi các trận chưa đồng bộ, **idempotent** theo `(matchId, tên)` nên gửi lại không ghi trùng. Server kiểm tra từng bản ghi (hạng ↔ điểm, thời gian hợp lý…) và từ chối nếu tên đã thuộc thiết bị khác (`409 name_taken`).
- Không có màn hình/thông báo nào nói “đang standalone”; chỉ mục **Giới thiệu (About)** trong game giải thích chế độ này.

### Khi nào ping?

Chỉ 3 trường hợp, không có ping định kỳ:

1. Khi khởi động client.
2. Khi đồng bộ dữ liệu sau mỗi trận.
3. Khi đồng bộ thủ công ở màn hình **Cài đặt**.

### Badge kết nối

- Mất kết nối → badge **vàng, chữ đen** “Mất kết nối máy chủ”.
- Kết nối lại → badge **xanh lá, chữ trắng đậm** “Đã kết nối lại”.
- Badge tự biến mất sau **5 giây**.
- Badge “mất kết nối” chỉ hiện **1 lần mỗi giờ truy cập liên tục**; riêng khi người dùng **chủ động ping lại** (đồng bộ thủ công) thì luôn hiện. Kết nối lại thành công sẽ đặt lại bộ đếm này.
- Chưa cấu hình server (ví dụ bản GitHub Pages chưa có server): hoàn toàn im lặng, không có badge.

Logic nằm ở `client_duck-rivals/src/net/connectivity.ts`.

## Deploy client lên GitHub Pages

Workflow `.github/workflows/deploy-client.yml` build và deploy client mỗi khi đẩy lên `master`/`main`, **bất kể đã có server hay chưa**.

- **Tự động:** push lên `master`/`main`.
- **Thủ công:** *Actions → Deploy client to GitHub Pages → Run workflow*, chọn **nhánh bất kỳ** ở ô *Use workflow from*. Bỏ chọn `deploy` nếu chỉ muốn build kiểm tra.
- Lưu ý: nút *Run workflow* chỉ xuất hiện sau khi file workflow có trên nhánh mặc định. Môi trường `github-pages` mặc định chỉ cho deploy từ nhánh mặc định; muốn deploy từ nhánh khác, vào *Settings → Environments → github-pages → Deployment branches* và thêm nhánh (hoặc chọn *No restriction*).

1. Repo → *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
2. (Tuỳ chọn) Khi đã có server: *Settings → Secrets and variables → Actions → Variables* → thêm `SERVER_URL` (vd. `https://api.example.com`). Không đặt = bản Pages chạy standalone.

## Cài đặt như ứng dụng (PWA)

Client có `manifest.webmanifest`, icon và service worker (`client_duck-rivals/public/`), nên Chrome/Android cho **Cài đặt ứng dụng** (WebAPK) và game mở lại được khi offline. Service worker chỉ cache file tĩnh của game; request tới server (`/ping`, `/sync`, WebSocket…) không bao giờ bị cache. Khi đổi cách cache, tăng `CACHE` trong `public/sw.js`.

## Giao thức

HTTP: `GET /ping` · `GET /leaderboard` · `POST /sync` (`SyncRequest` → `SyncResponse`).
WebSocket `/ws`: `hello{sid,name}` → `hello_ok | name_taken` → `join{mode,cfg}` → `joined{pid,obstacles}` → luồng `snap`; client gửi `input{lane|dash|team}`. Server giới hạn tốc độ input và không tin dữ liệu nào khác.
Kiểu dữ liệu ở `lib_game-core/src/types.ts`.

## Chưa làm / hướng tiếp theo

- Lưu trữ server hiện ở bộ nhớ (`MemoryStore`, mất khi restart). `Store` là giao diện để cắm **Redis** (giữ tên, leaderboard) và **MySQL** (kết quả bền vững).
- Docker + nginx (proxy WebSocket, sticky theo phòng) chưa có.
- Client prediction cho chuyển làn của chính mình; hiện chỉ nội suy snapshot (độ trễ ~90 ms).
- Kết quả từ standalone là dữ liệu do client tự báo cáo – server chỉ kiểm tra tính hợp lệ cơ bản, không thể chứng minh ván đó có thật.
- Nhân vật dạng chồng lớp đang sinh bằng code; asset đồ hoạ theo poster là việc riêng.
