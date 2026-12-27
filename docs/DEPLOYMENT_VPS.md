# Triển khai Grand Battle Grounds trên VPS

Tên kết nối SSH là `grandline`. Website, API, tài khoản và máy chủ điều phối chạy tại `/data/workspace/grandline-app`. Máy chủ trận EU tại `/data/workspace/grandline` là dịch vụ riêng.

Domain chính là `grandbattleground.online`. `www` chuyển về domain chính. Domain cũ `grandline.voxadub.indevs.in` tiếp tục truy cập cùng hệ thống.

## Dịch vụ

- `grandline-app.service` chạy Node và tsx ở cổng 3007.
- `grandline-app-tunnel.service` kết nối Cloudflare Tunnel cho website và game.
- `grandline-eu.service` và `grandline-eu-tunnel.service` phục vụ máy chủ trận EU.

Dùng `sudo systemctl status`, `sudo journalctl -u` trên VPS để kiểm tra dịch vụ.

## Dữ liệu và cấu hình

Dữ liệu thực nằm trong `/data/workspace/grandline-app/data`. Giữ nguyên thư mục này khi cập nhật. Không chép dữ liệu từ máy phát triển đè lên sau khi hệ thống đã nhận người chơi trên VPS.

Các file `.env`, `hub.env`, `tunnel.json` trên VPS là cấu hình riêng, không đưa vào Git hay công khai qua HTTP. Giữ cùng khóa phiên đăng nhập để phiên hiện tại tiếp tục hợp lệ.

`dist` chứa bản build và toàn bộ tài nguyên công khai. `public` trên VPS là liên kết đến `dist`, để mã máy chủ đọc cùng bộ tài nguyên. Các file JSON trong thư mục `public/assets/aistudio` cần tồn tại khi khởi động.

## Cập nhật

1. Kiểm tra thay đổi và build trên máy phát triển hoặc một thư mục release riêng.
2. Sao lưu mã và dữ liệu hiện hành trên VPS.
3. Chuyển mã, bản build cùng các tài nguyên mới lên VPS. Giữ cấu hình riêng và dữ liệu hiện hành.
4. Chờ hết trận và hàng chờ trước khi khởi động lại dịch vụ ứng dụng. Chỉ cần khởi động lại tunnel khi cấu hình tunnel thay đổi.
5. Kiểm tra trang VN, EN, `/play`, `/admin`, API sức khỏe và WebSocket trên domain công cộng.

Máy phát triển không còn là nguồn dữ liệu vận hành sau khi chuyển sang VPS. Chuyển về máy cũ cần sao chép dữ liệu mới nhất từ VPS trước, tránh mất tài khoản và tiến độ.

## Xác minh

`curl -fsS http://127.0.0.1:3007/api/health` phải trả về `ok: true`.

Kiểm tra HTTPS qua domain công cộng. Trình duyệt phải tải được tài nguyên game và kết nối `wss://grandbattleground.online/ws`. Kiểm tra tên máy trong `/proc/<pid>/cwd` hoặc WorkingDirectory của dịch vụ trên VPS, không suy luận vị trí máy chủ chỉ từ ping.

Cloudflare chỉ kích hoạt domain sau khi nameserver tại nhà đăng ký đã cập nhật. Hai nameserver được gán là `aliza.ns.cloudflare.com` và `rajeev.ns.cloudflare.com`.

Thiết lập tự tạm dừng và giới hạn thời gian chạy của Instabox thuộc tài khoản quản trị Instabox. Dịch vụ systemd không tự vô hiệu hóa được các giới hạn đó.
