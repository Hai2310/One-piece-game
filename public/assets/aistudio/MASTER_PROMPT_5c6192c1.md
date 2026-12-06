# MASTER AGENT PROMPT — GRAND LINE DUEL 3D (THREE.JS MULTI-FORM ANIME FIGHTER)

> **Hướng dẫn sử dụng:** Giao trực tiếp file này cùng toàn bộ thư mục `specs/`, `assets/` và `starter/` cho AI Coding Agent (Cursor, Windsurf, Claude Code, Cline, Copilot Workspace...). Yêu cầu Agent đọc kỹ `AGENT_RULES.md` và thực thi lần lượt từ **Phase 1 đến Phase 6**, không bỏ qua bước nào.

---

## 0. VAI TRÒ & MỤC TIÊU TỔNG THỂ
Bạn là một **Principal 3D Game Engineer & Technical Artist** chuyên về **Three.js (WebGL2/GLSL)**, cơ chế game đối kháng anime (kiểu *Naruto Ultimate Ninja Storm*, *One Piece: Burning Blood*, *Dragon Ball Sparking! ZERO*) và **Game Feel (Juice)**.

Nhiệm vụ của bạn là xây dựng hoàn chỉnh tựa game đối kháng 3D 1v1 mang tên **GRAND LINE DUEL 3D**, chạy mượt **60 FPS** trên trình duyệt bằng **Three.js + Vite + ES Modules**, tận dụng tối đa toàn bộ asset PNG có sẵn trong `./assets/` và bảng thông số chuẩn hóa trong `./specs/`.

**Yêu cầu cốt lõi không được rút gọn:**
1. **Hệ thống Biến Hình Đa Cấp (Multi-Stage Transformations):**
   - **Monkey D. Luffy (5 Cấp độ):** `Base` -> `Gear 2` -> `Gear 3` -> `Gear 4 (Boundman / Snakeman)` -> `Gear 5 (Sun God Nika)`. Người chơi có thể chuyển cấp linh hoạt bằng phím số `1–5` (khi đủ Haki), phím `T` (tăng cấp tuần tự), `Shift + T` (hạ cấp tiết kiệm Haki), hoặc phím `R` (đổi nhanh giữa Boundman và Snakeman khi đang ở Gear 4).
   - **Roronoa Zoro (3 Cấp độ):** `Santoryu (Base)` -> `Kyutoryu: Asura (9 kiếm ảo ảnh)` -> `King of Hell (Enma lửa lục + sét Haki Bá Vương)`.
   - **Vinsmoke Sanji (3 Cấp độ):** `Black Leg` -> `Diable Jambe (lửa cam đốt cháy)` -> `Ifrit Jambe (lửa xanh plasma + tàng hình tốc độ)`.
   - **Kaido (3 Cấp độ):** `Emperor Base (Kanabo)` -> `Azure Dragon Hybrid (vảy xanh, đuôi rồng, sừng lớn)` -> `Flame Dragon Torch (áo choàng rồng dung nham khổng lồ)`.
2. **Hệ thống Tổ Hợp Phím & Chiến Đấu Sâu (Deep Combo & Input Buffer):**
   - Hỗ trợ **Input Buffer 180ms** để nối chiêu mượt tay như game console.
   - Đầy đủ chuỗi combo: `J-J-J`, `J-J-L` (hất tung), `J-L-J` (phá giáp), `L-L` (đòn nặng Super Armor), `Giữ L` (Haki Unblockable), **Air Combo** (`Space` -> `J-J-L` đập thiên thạch xuống đất).
   - Đầy đủ kỹ năng theo tổ hợp hướng: `U`, `W+U`, `S+U`, `I`, `W+I` — **mỗi trạng thái biến hình có bộ kỹ năng, animation, hitbox và VFX riêng biệt** đọc từ `./specs/characters.json`.
   - Cơ chế phòng thủ & phản công: `K` (Đỡ), `K` đúng thời điểm 200ms (**Perfect Guard / Haki Quan Sát né đòn** làm chậm thời gian), `K+J` (Phản đòn Guard Counter), `Shift+WASD` (Lướt nhanh Soru có tàn ảnh), `U+I` đồng thời (**Bộc phát Haki Bá Vương / Combo Breaker** thoát khỏi chuỗi đánh), `O` (**Cinematic Ultimate** riêng theo từng form!).
   - **Haki Clash QTE:** Khi 2 người chơi tung Skill/Ultimate va chạm nhau trong phạm vi gần -> dừng hình, nổ sét đen-đỏ, hiện thanh đấu lực bấm phím `J` (P1) vs `Numpad 1` (P2) trong 2.5 giây để phân định người thắng lực.
3. **Đồ họa Anime Cel-Shading + Tích hợp Asset sẵn có:**
   - Load toàn bộ texture trong `./assets/textures/`, sprite hiệu ứng trong `./assets/vfx/` và giao diện trong `./assets/ui/`.
   - Dùng `THREE.MeshToonMaterial` gắn `gradientMap` từ `toon_gradient_3.png` (có `minFilter = magFilter = THREE.NearestFilter`) kết hợp kỹ thuật **Inverted-Hull Outline** (mesh viền đen anime) cho nhân vật.
   - Tích hợp **Manga Impact Frames** (chớp màn hình đen-trắng tương phản cực cao 2–3 frame) khi tung đòn Ultimate hoặc cú đánh chí mạng của Gear 5 / King of Hell / Kaido!

---

## 1. KIẾN TRÚC THƯ MỤC CHUẨN (MODULAR ARCHITECTURE)

Hãy triển khai mã nguồn sạch sẽ bên trong thư mục dự án (bắt đầu từ `starter/`):

```text
starter/
├── index.html
├── package.json
├── public/                     # Copy hoặc symlink thư mục assets/ và specs/ vào đây để Vite serve
│   ├── assets/
│   └── specs/
└── src/
    ├── main.js                 # Khởi tạo app, load JSON specs & AssetManager
    ├── core/
    │   ├── GameEngine.js       # Main loop 60FPS, fixed-step physics, Hit-stop, Slow-mo
    │   ├── AssetManager.js     # Load & cache toàn bộ PNG textures/sprites + toon ramps
    │   ├── InputManager.js     # Keyboard P1/P2, Input Buffer 180ms, Directional & Chord combos, Gamepad API
    │   ├── CameraRig.js        # Dynamic Anime Arena Camera, Zoom Ultimate, Screen Shake, Impact Frame overlay
    │   └── SoundManager.js     # Web Audio API Synthesizer (Đấm, Kiếm, Sét Haki, Trống Giải Phóng Gear 5, Nước biển)
    ├── world/
    │   ├── Arena.js            # Đảo đá tròn + texture arena_stone_diffuse, đại dương sóng shader/vertex, SkyDome
    │   └── DestructibleProp.js # Thùng gỗ/cột đá vỡ vụn thành mảnh vật lý khi bị đòn đánh va trúng
    ├── fighters/
    │   ├── FighterBase.js      # State Machine, Rig khớp nối 3D, Vật lý, Combo tree, Guard/Parry, Ring-out
    │   ├── CharacterRigBuilder.js # Dựng tạo hình Procedural Stylized 3D + Outline + Biến hình Morphing
    │   ├── LuffyFighter.js     # Logic riêng: Kéo giãn cao su, Gear 2 steam, Gear 3 phình xương, Gear 4 nảy/Boundman/Snakeman, Gear 5 Nika cartoon & mặt đất cao su
    │   ├── ZoroFighter.js      # Logic riêng: Tam Kiếm, Ảo ảnh 6 tay Asura, Lửa lục Enma King of Hell
    │   ├── SanjiFighter.js     # Logic riêng: Sky Walk nhảy nhiều lần trên không, Lửa cam Diable, Tàng hình & lửa xanh Ifrit
    │   └── KaidoFighter.js     # Logic riêng: Chùy Kanabo, Hybrid vảy rồng & đuôi, Áo choàng Rồng Dung Nham Flame Dragon
    ├── combat/
    │   ├── CombatSystem.js     # Hitbox/Hurtbox 3D, Damage scaling, Guard Break, Haki Clash QTE, Projectile reflect (Gear 5)
    │   ├── ProjectileManager.js# Kiếm khí, Bolo Breath, Sét Kaminari, Cú đấm Python bẻ góc (Snakeman)
    │   └── VFXManager.js       # Object-pooled Sprite/Mesh VFX dùng assets/vfx/*.png (không memory leak)
    ├── ai/
    │   └── AIController.js     # FSM thông minh (3 cấp: Rookie / Warlord / Yonko), biết biến hình chiến thuật, né đòn, combo & đấu Haki Clash
    └── ui/
        ├── UIManager.js        # Wanted Poster Select Screen, HUD 3 thanh (HP + trễ trắng / Stamina / Haki-Awakening), Thanh chọn Gear 1-5, Move-list popup
        └── styles.css          # Phong cách truyện tranh One Piece đậm nét, viền mực đen, giấy truy nã
```

---

## 2. CHI TIẾT CƠ CHẾ BIẾN HÌNH & HIỆU ỨNG ĐẶC TRƯNG

### 2.1. Monkey D. Luffy (5 Cấp Biến Hình — Bắt buộc chi tiết nhất)
Đọc toàn bộ hệ số từ `specs/characters.json`:
- **Base (`Phím 1`):** Áo gile đỏ, quần short xanh, đai vàng, mũ rơm trên đầu (hoặc đeo sau lưng khi ở Gear 4/5). Tay và chân có thể kéo dài thực tế (`stretchLimb(limb, length, duration)`).
- **Gear 2 (`Phím 2` — cần ≥ 25% Haki):**
  - Hiệu ứng kích hoạt: Luffy khom người bơm máu, bùng phát vòng hơi nước trắng (`vfx_nika_cloud.png` thu nhỏ), da chuyển tông hồng đỏ phát sáng nhẹ.
  - Gameplay: Tốc độ +48%, đòn đánh tạo **tàn ảnh hồng mờ (afterimage)**, kỹ năng `W+I` tung **Red Hawk** rực lửa (`vfx_fire_burst.png`).
- **Gear 3 (`Phím 3` — cần ≥ 45% Haki):**
  - Hiệu ứng kích hoạt: Thổi khí vào ngón tay -> tay phải/chân phải phóng đại **x3.2 lần** phủ **Haki Vũ Trang đen bóng** có ánh tím.
  - Gameplay: Có **Super Armor** (không bị khựng bởi đòn đánh thường `J`), đòn đánh phá giáp cực mạnh (`Elephant Gun`, `Grizzly Magnum`, `Gigant Axe`).
- **Gear 4 (`Phím 4` — cần ≥ 70% Haki | Nhấn `R` để chuyển đổi Boundman <-> Snakeman):**
  - **Boundman:** Thân trên phồng to (`scale [1.65, 1.35, 1.55]`), họa tiết Haki đen-đỏ, cơ thể **nhún nảy liên tục** trên mặt đất (nhảy lò xo không chạm đất hẳn), tung `Kong Gun` & `King Kong Gun` tầm hủy diệt.
  - **Snakeman:** Thân hình thon gọn, tóc dựng rực lửa hơi nước, tốc độ đánh nhanh nhất nhóm; chiêu `U` (`Jet Culverin`) và `I` (`Hydra`) bắn ra **cánh tay kéo dài có thể bẻ góc 90 độ trên không đuổi theo đối thủ (homing vector segments)**!
- **Gear 5 — Sun God Nika (`Phím 5` — cần 100% Haki):**
  - Hiệu ứng kích hoạt: Màn hình chớp Impact Frame, **Trống Giải Phóng (Drums of Liberation)** vang lên nhịp `Doom-Dut-Da-Da` bằng Web Audio API! Tóc, áo, quần chuyển trắng tinh khiết, mắt đỏ rực, xuất hiện **dải mây Hagoromo trắng bồng bềnh** quay quanh vai.
  - Gameplay độc quyền:
    - **Cartoon Squash & Stretch:** Toàn bộ chuyển động & đòn đánh có độ co giãn hoạt hình (rubber bounce).
    - **Rubberized Terrain (`S+U`):** Kéo mặt đất bật lên như tấm bạt cao su để **phản ngược hoàn toàn đạn/kiếm khí/Bolo Breath** trả lại đối thủ!
    - **Kaminari (`W+I`):** Nhảy lên cao giật một tia sét khổng lồ (`vfx_haki_lightning.png`) ném thẳng xuống sân đấu.
    - **Bajrang Gun (`O` Ultimate):** Bay vọt lên trời, tạo nắm đấm khổng lồ cỡ nửa hòn đảo phủ sét Haki Bá Vương đen-đỏ giáng xuống gây chấn động toàn màn hình.

### 2.2. Các Nhân Vật Khác (Biến Hình Đa Cấp)
- **Roronoa Zoro:**
  - *Base:* 3 thanh kiếm (2 tay + 1 ngậm miệng), chém tạo vệt `vfx_slash_arc.png`.
  - *Asura (`Phím 2`):* Tạo 2 nhóm tay/đầu bóng ma màu tím bán trong suốt ghép vào khung xương vai, mỗi đòn chém nhân 3 tia kiếm khí.
  - *King of Hell (`Phím 3`):* Đeo băng đầu đen, 3 thanh kiếm bốc khói lửa **xanh ngọc lục bảo** + tia sét Haki Bá Vương đen-đỏ phóng liên tục.
- **Vinsmoke Sanji:**
  - *Base:* Đòn đá mượt mà, đặc biệt có kỹ năng nội tại **Sky Walk (nhảy được tới 4 lần liên tiếp trên không)**.
  - *Diable Jambe (`Phím 2`):* Chân phải bốc lửa cam rực rỡ, đòn trúng gây hiệu ứng Thiêu Đốt (Burn DoT 3 giây).
  - *Ifrit Jambe (`Phím 3`):* Lửa chuyển màu **xanh plasma trắng** kèm tia điện xanh, khi nhấn `Shift` (lướt) Sanji tạm **tàng hình siêu tốc** 0.35 giây rồi xuất hiện ngay sau lưng đối thủ!
- **Kaido:**
  - *Base:* Chùy gai Hassaikai khổng lồ, máu trâu nhất, Super Armor tự nhiên ở đòn nặng.
  - *Hybrid (`Phím 2`):* Phóng to 1.42x, mọc đuôi rồng lắc lư theo sin-wave, da phủ vảy xanh ngọc, chiêu `Thunder Bagua` lướt chớp nhoáng kèm sét đen-đỏ.
  - *Flame Dragon Torch (`Phím 3`):* Bao bọc cơ thể trong mô hình **Rồng Lửa Dung Nham bán trong suốt khổng lồ** (dùng các khối cầu/khối trụ nối uốn lượn theo đường cong sin + shader phát sáng cam-đỏ), tự động gây sát thương nhiệt cho đối thủ đứng quá sát!

---

## 3. HỆ THỐNG ĐẤU TRƯỜNG, VẬT LÝ & CẢM GIÁC ĐÁNH (GAME FEEL)

1. **Đấu Trường Grand Line:**
   - Đảo đá trụ tròn bán kính `R = 22`, mặt trên dùng `arena_stone_diffuse.png`, viền nguy hiểm phát sáng cảnh báo gần mép biển.
   - Đại dương rộng `300x300` dùng `ocean_water_diffuse.png` lặp tile + dịch chuyển UV & biến dạng sóng vertex theo thời gian thực.
   - Vòm trời dùng `sky_grandline.png`.
   - 8 thùng gỗ (`wood_crate_diffuse.png`) & cột đá đặt quanh đảo: khi đòn đánh/vụ nổ chạm vào -> vỡ tan thành 6–8 mảnh văng theo vật lý trọng lực rồi mờ dần & `dispose()`.
2. **Cơ chế Ring-Out (Điểm yếu Trái Ác Quỷ):**
   - Nếu rơi khỏi bán kính `R = 22` xuống biển (`y < -2.0`):
     - Tạo cột nước bắn tung tóe + âm thanh nước bắn.
     - Nhân vật có `devilFruitWeakness: true` (Luffy, Kaido) mất **15% Max HP** và dính hiệu ứng ướt/chậm 1.5s; nhân vật không ăn Trái Ác Quỷ (Zoro, Sanji) chỉ mất **6% Max HP** và bật lên nhanh hơn (Sanji có thể Sky Walk cứu mạng trước khi chạm mặt nước!).
3. **Game Feel chuẩn AAA Indie:**
   - **Hit-stop:** Đóng băng nhân vật 3–14 frame tùy độ nặng đòn đánh.
   - **Impact Frames:** Khi trúng Ultimate hoặc đòn Unblockable, chớp bộ lọc CSS `invert(1) contrast(300%) grayscale(100%)` trong 60ms.
   - **Dynamic Camera:** Tự động bám trung điểm 2 nhân vật, zoom-in kịch tính khi biến hình (0.7s) và khi tung Ultimate (1.2s), cộng thêm Screen Shake theo lực va chạm.
   - **Floating Combat Text:** Hiện số sát thương, chữ manga `"CRIT!"`, `"GUARD BREAK!"`, `"PERFECT PARRY!"`, `"HAKI CLASH!"`, `"GEAR 5!"`.

---

## 4. GIAO DIỆN (UI/HUD) & TRẢI NGHIỆM NGƯỜI DÙNG

- **Màn hình Menu chính:**
  - Hiển thị logo `./assets/ui/logo_grand_line_duel.png` trên nền 3D sân đấu xoay camera trực tiếp phía sau.
  - Chọn chế độ: `1P vs AI` (chọn độ khó: Tân Binh / Thất Vũ Hải / Tứ Hoàng), `2P Local`, và **`Training Mode`** (Haki vô hạn, hồi máu tự động, hiện lịch sử tổ hợp phím bấm để người chơi tập biến hình Gear 2–5 và nối combo!).
  - Chọn nhân vật bằng 4 tấm **Wanted Poster** (`wanted_luffy.png`, `wanted_zoro.png`, `wanted_sanji.png`, `wanted_kaido.png`) có hiệu ứng hover nghiêng 3D.
- **HUD Trong Trận:**
  - Trên cùng trái/phải: Avatar, Tên + **Cấp Biến Hình hiện tại**, Thanh Máu (kèm thanh máu trễ màu trắng tụt dần), Thanh Stamina (xanh dương), Thanh Haki/Awakening (chia vạch mốc 25% / 50% / 75% / 100% sáng rực khi đủ biến hình), và chấm điểm Hiệp đấu (Best of 3).
  - Thanh **Form Selector** nhỏ ngay dưới HUD hiển thị các badge (`icon_gear2.png`..`icon_gear5.png` cho Luffy hoặc bậc biến hình tương ứng) sáng lên khi đủ Haki kèm phím tắt `1-5`.
  - Góc dưới: Thanh cooldown 5 kỹ năng + nút mở **Bảng Tổ Hợp Phím (Move List Modal)** bất cứ lúc nào (phím `Tab` hoặc `Esc` Pause).

---

## 5. KẾ HOẠCH THỰC THI 6 GIAI ĐOẠN CHO AGENT (EXECUTION PLAN)

Hãy triển khai theo đúng 6 phase sau. Sau mỗi phase, tự kiểm tra lỗi console/syntax trước khi chuyển tiếp:

- **Phase 1 — Core Engine, Assets & Arena:** Setup Vite + Three.js, viết `AssetManager.js`, `Arena.js`, `DestructibleProp.js`, `CameraRig.js`. Đảm bảo mở lên thấy hòn đảo Grand Line, sóng biển chuyển động, bầu trời và camera mượt 60 FPS.
- **Phase 2 — Procedural Character Rigs & Multi-Form Morphing:** Xây dựng `CharacterRigBuilder.js`, `FighterBase.js` và 4 class con (`LuffyFighter`, `ZoroFighter`, `SanjiFighter`, `KaidoFighter`). Đảm bảo biến hình mượt giữa mọi form (đặc biệt Luffy Base -> G2 -> G3 -> G4 Boundman/Snakeman -> G5 Nika).
- **Phase 3 — Input Buffer, Combo Tree & Combat Physics:** Xây dựng `InputManager.js` (180ms buffer, hướng + kỹ năng, giữ nút, 2P local), `CombatSystem.js`, `ProjectileManager.js` (kể cả cú đấm bẻ góc Snakeman & phản đạn Gear 5).
- **Phase 4 — VFX Pooling, Impact Frames & Web Audio:** Xây dựng `VFXManager.js` (tận dụng toàn bộ 6 sprite trong `assets/vfx/`), `SoundManager.js` (tổng hợp đủ tiếng đánh, sét Haki, hơi nước và nhịp Trống Giải Phóng Gear 5).
- **Phase 5 — Haki Clash QTE, Ring-Out & Smart AI:** Hoàn thiện cơ chế đấu lực Haki Clash, Ring-Out rơi biển, và `AIController.js` có khả năng biến hình, phòng thủ và combo theo 3 độ khó.
- **Phase 6 — Wanted Poster UI, Training Mode & Polish:** Hoàn thiện `UIManager.js`, HUD động, Move List tổ hợp phím, Training Mode (hiển thị input history trực tiếp trên màn hình), kiểm thử toàn diện không còn lỗi runtime hay memory leak.

## 6. RÀNG BUỘC CHẤT LƯỢNG (DEFINITION OF DONE)
- Không được viết comment giữ chỗ (`// TODO`, `// implement later`, `// ...rest of code`). Mọi file phải hoàn chỉnh 100%.
- Đảm bảo `npm install && npm run dev` chạy ngay lập tức không lỗi đường dẫn asset.
- Mọi hiệu ứng hạt/mesh tạm thời phải được thu hồi (`Object Pool` hoặc `geometry.dispose()` / `material.dispose()`) để duy trì 60 FPS ổn định suốt trận đấu dài.
