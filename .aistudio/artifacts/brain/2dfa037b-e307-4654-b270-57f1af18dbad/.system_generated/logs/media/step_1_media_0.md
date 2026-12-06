# AGENT RULES (Copy file này thành `.cursorrules` hoặc `CLAUDE.md` ở thư mục gốc dự án)

1. **Nguồn chân lý duy nhất (Single Source of Truth):**
   - Mọi thông số nhân vật, bậc biến hình, cooldown, sát thương phải đọc từ `./specs/characters.json` và `./specs/combos_and_inputs.json`. Không hardcode lệch spec.
2. **Đường dẫn Asset:**
   - Luôn sử dụng toàn bộ 26 file ảnh PNG có sẵn trong `./assets/textures/`, `./assets/vfx/` và `./assets/ui/`.
   - Khi load `toon_gradient_3.png` hoặc `toon_gradient_5.png` cho `THREE.MeshToonMaterial`, BẮT BUỘC đặt:
     `tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false;`
3. **Hiệu năng & Bộ nhớ Three.js:**
   - Luôn clamp `deltaTime = Math.min(rawDt, 0.05)` để tránh xuyên sàn khi chuyển tab trình duyệt.
   - Tái sử dụng Geometry & Material chung giữa các hạt VFX (Object Pooling) hoặc gọi `.dispose()` khi hủy.
   - Bật `renderer.shadowMap.enabled = true` với `THREE.PCFSoftShadowMap` và giới hạn shadow frustum quanh bán kính sân đấu `[-28, 28]`.
4. **Cảm giác chiến đấu (Game Feel):**
   - Mọi đòn đánh phải có đủ 3 giai đoạn: `startup` -> `active` (bật hitbox) -> `recovery`, cho phép cancel vào `Dash (Shift)` hoặc `Skill` khi đánh trúng (Hit-Cancel).
   - Mọi lần biến hình (`1-5`, `T`) phải có 0.6s bất tử (I-frames), đẩy nhẹ kẻ địch xung quanh, rung camera và phát âm thanh đặc trưng.
5. **Không cắt bớt mã nguồn:**
   - Luôn xuất code đầy đủ, sạch ES Modules, dễ bảo trì, không lỗi undefined reference.
