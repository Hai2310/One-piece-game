# GRAND LINE DUEL 3D — Full AI Agent Starter Pack

Gói tài nguyên này bao gồm **Full Prompt chi tiết**, **File quy tắc Agent**, **JSON thông số nhân vật/tổ hợp phím**, **26 ảnh PNG Texture/VFX/UI** và **Khung dự án Vite + Three.js** để AI Agent (Cursor, Windsurf, Claude Code, Cline...) xây dựng hoàn chỉnh tựa game đối kháng 3D One Piece đa cấp biến hình.

## Cấu trúc gói file
- `MASTER_PROMPT.md` — Prompt tổng thể chi tiết 6 giai đoạn cho AI Agent.
- `AGENT_RULES.md` — Quy tắc kỹ thuật (đổi tên thành `.cursorrules` hoặc `CLAUDE.md` khi đưa vào dự án).
- `specs/characters.json` — Thông số đầy đủ 4 nhân vật (Luffy 5 form Base/G2/G3/G4/G5, Zoro 3 form, Sanji 3 form, Kaido 3 form).
- `specs/combos_and_inputs.json` — Toàn bộ bảng tổ hợp phím P1/P2, chuỗi combo, Perfect Guard, Haki Clash.
- `specs/vfx_and_audio.json` — Ánh xạ asset ảnh VFX và công thức âm thanh Web Audio API.
- `assets/textures/` — 6 texture 3D (`toon_gradient_3/5`, `arena_stone_diffuse`, `ocean_water_diffuse`, `wood_crate_diffuse`, `sky_grandline`).
- `assets/vfx/` — 6 sprite hiệu ứng alpha PNG (`vfx_slash_arc`, `vfx_haki_lightning`, `vfx_fire_burst`, `vfx_nika_cloud`, `vfx_impact_star`, `vfx_shockwave_ring`).
- `assets/ui/` — 14 ảnh giao diện (4 Wanted Poster, 4 badge Gear 2–5, 4 skill icon, logo game, nền giấy truy nã).
- `starter/` — Khung Vite + Three.js chạy thử ngay.

## Cách dùng nhanh với AI Agent
1. Giải nén file `GrandLineDuel3D_AgentPack.zip`.
2. Copy 2 thư mục `assets/` và `specs/` vào bên trong `starter/public/` (để Vite phục vụ tĩnh tại `/assets/...` và `/specs/...`).
3. Copy `AGENT_RULES.md` vào `starter/.cursorrules` (nếu dùng Cursor) hoặc `starter/CLAUDE.md` (nếu dùng Claude Code).
4. Mở thư mục `starter/` trong IDE, chạy `npm install`, rồi dán lệnh cho Agent:
   > *"Đọc kỹ `../MASTER_PROMPT.md`, `AGENT_RULES.md` và toàn bộ file JSON trong `public/specs/`. Hãy thực hiện xây dựng game hoàn chỉnh từng phase từ Phase 1 đến Phase 6, sử dụng toàn bộ ảnh trong `public/assets/`. Sau mỗi phase hãy chạy build kiểm tra lỗi rồi làm tiếp cho tới khi hoàn thiện."*
5. Chạy `npm run dev` và trải nghiệm!
