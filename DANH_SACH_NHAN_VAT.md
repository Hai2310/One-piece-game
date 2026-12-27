# DANH SÁCH TỔNG HỢP TOÀN BỘ NHÂN VẬT — GRAND LINE DUEL 3D

> Tài liệu tổng hợp đầy đủ **42 nhân vật playable**, **103 hình dạng chiến đấu & biến hình**, **62 thẻ thức tỉnh**, **43 trang phục (Skins)**, **10 bộ 3D Outfit Kits**, **10 thú cưng đồng hành (Pets)** và toàn bộ tệp mô hình 3D (`.glb` / `.fbx`) trích xuất trực tiếp từ mã nguồn dự án.

## Tổng Quan Dữ Liệu Dự Án

| Hạng mục | Số lượng | Nguồn mã nguồn chính |
|---|---:|---|
| **Nhân vật playable** | **42** | `shared/economyCatalog.ts` (`ALL_FIGHTER_IDS`, `FIGHTER_CATALOG`) |
| **Tổng số hình dạng chiến đấu** | **103** | `src/game/specsLoader.ts` (`getCharacterSpec`) |
| **Thẻ hình dạng thức tỉnh** | **62** | `shared/masteryAndFormsCatalog.ts` (`ROSTER_FORM_CARDS_CATALOG`) |
| **Trang phục (Skins)** | **43** (11 dùng chung + 32 riêng theo nhân vật) | `shared/economyCatalog.ts` (`SKIN_CATALOG`) |
| **Bộ phụ kiện 3D Outfit Kits** | **10** | `src/game/OutfitKits.ts` (`buildOutfitKit`) |
| **Thú cưng đồng hành (Pets)** | **10** | `shared/petsCatalog.ts` (`PETS_CATALOG`) |
| **Slot model trong Manifest** | **114** | `public/specs/model_manifest.json` |
| **Tệp mô hình 3D trên ổ đĩa** | **64** hero `.glb` · **10** outfit `.glb` · **10** pet `.glb` · bộ Luffy `.fbx` & Gear 5 `.glb` | `public/models/` |

## Mục Lục Tra Cứu Nhanh 42 Nhân Vật

| STT | Nhân vật | ID | Hạng | Truy nã | Số dạng | Vũ khí / Đạo cụ chính | Skin riêng |
|---:|---|---|---|---:|---:|---|---:|
| 1 | [Monkey D. Luffy (Trước Time-Skip · Đông Hải / Enies Lobby)](#luffy) | `luffy` | **S** | 300.000.000 Berry | 3 | `straw_hat` | 4 |
| 2 | [Roronoa Zoro (Trước Time-Skip · Enies Lobby)](#zoro-pre-ts) | `zoro_pre_ts` | **A** | 120.000.000 Berry | 3 | `triple_katana` | 2 |
| 3 | [Vinsmoke Sanji (Trước Time-Skip · Baratie)](#sanji-pre-ts) | `sanji_pre_ts` | **A** | 77.000.000 Berry | 2 | `none` | 2 |
| 4 | [Nami (Trước Time-Skip · Hoa Tiêu Clima-Tact)](#nami-pre-ts) | `nami_pre_ts` | **B** | 16.000.000 Berry | 2 | `clima_tact` | 0 |
| 5 | [Usopp / Sogeking (Trước Time-Skip · Vua Bắn Tỉa)](#usopp-sogeking) | `usopp_sogeking` | **A** | 30.000.000 Berry | 2 | `slingshot_kabuto` | 0 |
| 6 | [Tony Tony Chopper (Trước Time-Skip · Rumble Ball)](#chopper-pre-ts) | `chopper_pre_ts` | **B** | 50 Berry | 3 | `karate_tide` | 0 |
| 7 | [Nico Robin (Trước Time-Skip · Enies Lobby)](#robin-pre-ts) | `robin_pre_ts` | **A** | 80.000.000 Berry | 2 | `demonio_wings` | 0 |
| 8 | [Franky (Trước Time-Skip · Cyborg Water 7)](#franky-pre-ts) | `franky_pre_ts` | **A** | 44.000.000 Berry | 2 | `cyborg_arms` | 0 |
| 9 | [Brook (Trước Time-Skip · Nhạc Công Thriller Bark)](#brook-pre-ts) | `brook_pre_ts` | **A** | 33.000.000 Berry | 2 | `cane_sword_ice` | 0 |
| 10 | [Monkey D. Luffy (Timeskip)](#luffy-post-ts) | `luffy_post_ts` | **SS** | 3.000.000.000 Berry | 4 | `straw_hat` | 4 |
| 11 | [Roronoa Zoro](#zoro) | `zoro` | **S** | 1.111.000.000 Berry | 3 | `triple_katana` | 2 |
| 12 | [Vinsmoke Sanji](#sanji) | `sanji` | **A** | 1.032.000.000 Berry | 3 | `none` | 2 |
| 13 | [Nami](#nami-storm) | `nami_storm` | **C** | 366.000.000 Berry | 2 | `clima_tact` | 2 |
| 14 | [Usopp](#usopp-snipe) | `usopp_snipe` | **C** | 500.000.000 Berry | 2 | `slingshot_kabuto` | 0 |
| 15 | [Tony Tony Chopper](#chopper-monster) | `chopper_monster` | **A** | 1.000 Berry | 3 | `karate_tide` | 2 |
| 16 | [Nico Robin](#robin-bloom) | `robin_bloom` | **B** | 930.000.000 Berry | 2 | `demonio_wings` | 2 |
| 17 | [Franky](#franky-cyborg) | `franky_cyborg` | **B** | 394.000.000 Berry | 2 | `cyborg_arms` | 0 |
| 18 | [Brook](#brook-soul) | `brook_soul` | **B** | 383.000.000 Berry | 2 | `cane_sword_ice` | 0 |
| 19 | [Jinbe](#jinbe-tide) | `jinbe_tide` | **S** | 1.100.000.000 Berry | 2 | `karate_tide` | 0 |
| 20 | [Boa Hancock](#boa-empress) | `boa_empress` | **S** | 1.659.000.000 Berry | 2 | `empress_cape` | 2 |
| 21 | [Trafalgar Law](#law-surgeon) | `law_surgeon` | **S** | 3.000.000.000 Berry | 2 | `nodachi_room` | 2 |
| 22 | [Portgas D. Ace (Hỏa Quyền)](#ace-flame) | `ace_flame` | **SS** | 550.000.000 Berry | 3 | `magma_fist_admiral` | 2 |
| 23 | [Marco](#marco-phoenix) | `marco_phoenix` | **SS** | 1.374.000.000 Berry | 3 | `phoenix_wings` | 0 |
| 24 | [Charlotte Katakuri](#katakuri-mochi) | `katakuri_mochi` | **SSS** | 1.057.000.000 Berry | 3 | `bisento_quake` | 2 |
| 25 | [Donquixote Doflamingo](#doflamingo-string) | `doflamingo_string` | **SS** | 340.000.000 Berry | 3 | `feather_strings` | 0 |
| 26 | [Chúa Trời Enel (Skypiea)](#enel-god) | `enel_god` | **SS** | 500.000.000 Berry | 3 | `clima_tact` | 2 |
| 27 | [Ngục Trưởng Magellan (Impel Down)](#magellan-venom) | `magellan_venom` | **SS** | 1.150.000.000 Berry | 2 | `demonio_wings` | 2 |
| 28 | [Phó Đô Đốc Smoker (Thợ Săn Trắng)](#smoker-white) | `smoker_white` | **S** | 820.000.000 Berry | 2 | `kanabo` | 0 |
| 29 | [Kizaru (Borsalino)](#kizaru-light) | `kizaru_light` | **SS** | 3.000.000.000 Berry | 2 | `light_sword_admiral` | 0 |
| 30 | [Akainu (Sakazuki)](#akainu-magma) | `akainu_magma` | **SS** | 5.000.000.000 Berry | 2 | `magma_fist_admiral` | 0 |
| 31 | [Aokiji (Kuzan)](#aokiji-frost) | `aokiji_frost` | **SS** | 3.000.000.000 Berry | 2 | `ice_sabre_admiral` | 0 |
| 32 | [Đô Đốc Fujitora (Issho)](#fujitora-gravity) | `fujitora_gravity` | **SSS** | 3.000.000.000 Berry | 3 | `cane_sword_ice` | 2 |
| 33 | [Thủy Sư Đô Đốc Sengoku](#sengoku-buddha) | `sengoku_buddha` | **SSS+** | 3.800.000.000 Berry | 2 | `galaxy_iron_fist` | 2 |
| 34 | [Monkey D. Garp](#garp-fist) | `garp_fist` | **SSS+** | 3.000.000.000 Berry | 2 | `galaxy_iron_fist` | 0 |
| 35 | [Kaido Bách Thú](#kaido) | `kaido` | **SSS** | 4.611.100.000 Berry | 4 | `kanabo` | 0 |
| 36 | [Big Mom (Linlin)](#bigmom-soul) | `bigmom_soul` | **SSS** | 4.388.000.000 Berry | 2 | `napoleon_homies` | 0 |
| 37 | [Loki Elbaf](#loki-elbaf) | `loki_elbaf` | **SSS+** | 2.600.000.000 Berry | 4 | `ragnir_thunder_hammer` | 0 |
| 38 | [Shanks Tóc Đỏ](#shanks-crimson) | `shanks_crimson` | **SSS+** | 4.048.900.000 Berry | 2 | `gryphon_red_saber` | 0 |
| 39 | [Edward Newgate (Râu Trắng)](#whitebeard-quake) | `whitebeard_quake` | **SSS+** | 5.046.000.000 Berry | 3 | `bisento_quake` | 0 |
| 40 | [Tứ Hoàng Râu Đen (Teach)](#blackbeard-dark) | `blackbeard_dark` | **SSS+** | 3.996.000.000 Berry | 2 | `galaxy_iron_fist` | 2 |
| 41 | [Vua Bóng Tối Silvers Rayleigh](#rayleigh-dark) | `rayleigh_dark` | **SSS+** | 3.880.000.000 Berry | 2 | `gryphon_red_saber` | 0 |
| 42 | [Gol D. Roger](#roger-king) | `roger_king` | **SSS+** | 5.564.800.000 Berry | 2 | `ace_supreme_cutlass` | 0 |

---

# PHẦN 1 · HỒ SƠ CHI TIẾT TOÀN BỘ 42 NHÂN VẬT

*Ghi chú hệ thống:* Ngoài skin riêng của từng nhân vật, **mọi nhân vật** đều có thể trang bị **10 bộ Skin dùng chung (`targetFighter: ALL`)** được mô tả chi tiết ở [Phần 2](#phần-2--hệ-thống-10-bộ-3d-outfit-kits--danh-mục-43-trang-phục-skins).

## Nhóm 1 · Băng Mũ Rơm — Thời Kỳ Trước Time-Skip (Pre-Timeskip · 9 nhân vật)

<a id="luffy"></a>
### 1. Monkey D. Luffy (Trước Time-Skip · Đông Hải / Enies Lobby) (`luffy`)

- **Danh hiệu:** Tân Binh Đông Hải · Gear 2 Enies Lobby & Gear 3 Bone Balloon
- **Hạng (Tier):** `S` · **Truy nã:** 300.000.000 Berry · **Lối chơi:** Cao Su Nguyên Bản · Huyết Tốc Gear 2 & Cốt Khí Gear 3
- **Thông số nền:** HP `1120` · Công `120` · Thủ `18%` · Tốc chạy `1.15` · Chí mạng `24%` (×`1.8`) · Nội tại: *Ý Chí Mũ Rơm Enies Lobby*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình thiếu niên săn chắc, tỷ lệ tay chân dài linh hoạt (`rigArchetype: luffy`, `baseBodyScale: 1.06`). Da rám nắng ấm (`#e2a47b`). Tóc đen tuyền (`#141722`) xù lộn xộn gồm chỏm mũ tóc + 7 lọn mái phủ trán và 18 lọn gai quanh đầu. Khuôn mặt anime mắt tròn to đen sâu, chân mày rậm tự tin, sẹo cong 2 mũi khâu đặc trưng dưới mắt trái, nụ cười chiến đấu đầy quyết tâm.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo khoác cardigan mở ngực màu đỏ tươi (`#d92626`) cổ đứng, tay xắn gập khuỷu, hàng 3 cúc vàng bên trái và chuỗi hạt tối màu trên cổ; ngực trần để lộ cơ bụng 6 múi và vết sẹo chữ X lớn trên ngực (dùng chung texture `assets.torsos.luffy`). Quần đùi jean xanh lam (`#1e4fd6`) có viền bông trắng xù ở gấu quần, thắt lưng vải vàng (`#fbbf24`) buộc nút bên hông với 2 dải ruy-băng bay phấp phới. Đi chân trần mang dép cói rơm quai chữ V màu đỏ (`#c81e1e`) và đội Mũ Rơm đặc trưng trên đầu.
- **Vũ khí & Đạo cụ chính (`propStyle: straw_hat`):** Mũ Rơm đan cói viền ruy-băng đỏ (đội trên đầu ở dạng thường, treo sau lưng ở Gear 4/Gear 5).
- **Bảng màu mặc định:** Da `#e2a47b` · Tóc `#141722` · Trang phục chính `#d92626` · Trang phục phụ `#1e4fd6` · Điểm nhấn `#fbbf24` · Aura ngoài `#fb7185` · Lõi Aura `#ffffff` · Sét Haki `#ef4444`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Base -> Gear 2 Enies Lobby -> Gear 3 Bone Balloon
- **Bộ chiêu thức đặc trưng:** EX: *Gomu Gomu no Gatling EX / Jet Gatling EX* · Super 1: *Gomu Gomu no Bazooka / Twin Jet Pistol* · Super 2: *Gomu Gomu no Rifle / Gigant Whip* · Ultimate: **Gomu Gomu no Gigant Jet Shell!**

  - **Bậc 0 · Đông Hải / Enies Lobby · Mũ Rơm** (`luffy_base`)
    - *Ngoại hình 3D:* Giữ nguyên ngoại hình Đông Hải / Enies Lobby: áo đỏ mở ngực, quần jean xanh viền bông trắng, đai vàng, dép cói và Mũ Rơm đội đầu.
  - **Bậc 1 · Gear 2 · Huyết Tốc Enies Lobby** (`luffy_gear2`) — Thẻ thức tỉnh: `formcard_luffy_gear2` (Hạng **S** · Bơm máu Soru cực tốc · Jet Gatling & Twin Jet Pistol)
    - *Ngoại hình 3D:* Toàn thân ửng hồng đỏ nóng bừng (`#ff9aa2`, phát sáng emissive `#ff4d6d` cường độ 0.34), tỏa hào quang hơi nước đỏ hồng (`#ff4d6d` / `#fda4af`) và ánh sáng điểm hồng đỏ bao quanh.
  - **Bậc 2 · Gear 3 · Bone Balloon Cốt Khí** (`luffy_gear3`) — Thẻ thức tỉnh: `formcard_luffy_gear3` (Hạng **SS** · Cốt Khí Khổng Lồ Đập Vỡ Tháp Tư Pháp · Gigant Pistol & Gigant Jet Shell)
    - *Ngoại hình 3D:* Cẳng tay và nắm đấm hai bên phình to cơ bản (`scale 1.26×1.12×1.26`), phủ lớp Haki Vũ Trang đen bóng ánh đỏ (`#120618`, emissive `#be123c`), tự động bơm phồng gấp 6–7.5× khi tung đòn Cốt Khí; hào quang đỏ thẫm (`#be123c` / `#fda4af`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Áo Choàng Tứ Hoàng Đỉnh Onigashima** (`skin_luffy_onigashima_coat` · **MYTHIC** · *Đỉnh Onigashima*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Áo Choàng Đen Khoác Vai Tứ Hoàng, Áo Cardigan Đỏ Mở Ngực, Đai Lưng Lụa Tím-Vàng · Bảng màu: Chính `#111827`, Phụ `#b91c1c`, Nhấn `#facc15`, Aura `#dc2626`/`#fef08a` · Giá/Nguồn: 1.580 Kim Cương · Model: `/models/outfits/luffy_onigashima_cape.glb` (đã có file `.glb`).
  - **Chiến Y Tương Lai Đảo Egghead** (`skin_luffy_egghead_astro` · **LEGENDARY** · *Đảo Egghead*): Dùng bộ 3D Kit `egghead_future` · Mảnh trang phục: Áo Hoodie Tương Lai Vegapunk, Tai Nghe Liên Lạc Holo, Ủng Phản Lực DOM Shoes · Bảng màu: Chính `#ea580c`, Phụ `#f8fafc`, Nhấn `#22d3ee`, Aura `#38bdf8`/`#ffffff` · Giá/Nguồn: 36.000 Vàng / 1.180 Kim Cương · Model: `/models/outfits/luffy_egghead_astro.glb` (đã có file `.glb`).
  - **Đấu Sĩ Giác Đấu Lucy Dressrosa** (`skin_luffy_lucy_dressrosa` · **EPIC** · *Đấu Trường Corrida*): Dùng bộ 3D Kit `dressrosa_gladiator` · Mảnh trang phục: Mũ Sắt Giác Đấu Sĩ Vàng, Râu Giả Cải Trang Lucy, Áo Sơ Mi Hoa Hướng Dương & Áo Choàng Đỏ · Bảng màu: Chính `#d97706`, Phụ `#991b1b`, Nhấn `#fef08a`, Aura `#f59e0b`/`#fef9c3` · Giá/Nguồn: 22.000 Vàng / 680 Kim Cương · Model: `/models/outfits/luffy_lucy_gladiator.glb` (đã có file `.glb`).
  - **Thuyền Trưởng Lịch Lãm Strong World** (`skin_luffy_enies_captain` · **LEGENDARY** · *Strong World*): Dùng bộ 3D Kit `emperor_gold_suit` · Mảnh trang phục: Áo Vest Đen Mafia Hải Tặc, Cà Vạt Đỏ Thẫm, Áo Choàng Vai Đại Đội Trưởng · Bảng màu: Chính `#090b10`, Phụ `#991b1b`, Nhấn `#facc15`, Aura `#ef4444`/`#fef08a` · Giá/Nguồn: 30.000 Vàng / 960 Kim Cương · Model: `/models/outfits/luffy_strong_world_suit.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `emperor_gold_suit`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `luffy_base` (*Luffy · Base (Straw Hat FBX)*, cao mục tiêu `3.18m`, viền `#ef4444`): `/models/luffy/animations/punch.fbx` — **Có sẵn**
  - Slot `luffy_pre_ts_base` (*Luffy Trước Time-Skip*, cao mục tiêu `3.18m`, viền `#ef4444`): `/models/luffy/animations/punch.fbx` — **Có sẵn**
  - Slot `luffy_gear2` (*Luffy · Gear 2 (Second)*, cao mục tiêu `3.18m`, viền `#fb7185`): `/models/heroes/luffy_gear2.glb` — **Có sẵn**
  - Slot `luffy_gear3` (*Luffy · Gear 3 (Bone Balloon)*, cao mục tiêu `3.35m`, viền `#f43f5e`): `/models/heroes/luffy_gear3.glb` — **Có sẵn**

---

<a id="zoro-pre-ts"></a>
### 2. Roronoa Zoro (Trước Time-Skip · Enies Lobby) (`zoro_pre_ts`)

- **Danh hiệu:** Thợ Săn Hải Tặc Đông Hải · Sư Tử Ca & Cửu Kiếm Asura
- **Hạng (Tier):** `A` · **Truy nã:** 120.000.000 Berry · **Lối chơi:** Tam Kiếm Sát Khí · Đột Kích Shishi Sonson & Asura
- **Thông số nền:** HP `1085` · Công `120` · Thủ `17%` · Tốc chạy `1.11` · Chí mạng `27%` (×`1.86`) · Nội tại: *Hơi Thở Vạn Vật Chém Thép*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình kiếm sĩ Đông Hải / Enies Lobby săn chắc (`bodyScale: 1.0`, dùng chung rig `zoro`). Da rám nắng (`#dba076`), tóc xanh rêu cắt gai nhọn (`#2ecc71`), 3 khuyên tai vàng tai trái, mặt kiếm sĩ sắc lạnh cùng vết sẹo chéo Mihawk trên ngực.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Biến thể bảng màu cổ điển Trước Time-Skip: áo thun/yukata trắng (`#f8fafc`) phối đai bụng Haramaki xanh lục (`#166534`), quần xanh rêu đậm (`#14532d`), bốt da cao cổ viền vàng, 3 vỏ kiếm sơn mài đeo hông và bộ Tam Kiếm.
- **Vũ khí & Đạo cụ chính (`propStyle: triple_katana`):** Tam Kiếm (Enma chuôi tím tay phải, Sandai Kitetsu chuôi đỏ tay trái, Wado Ichimonji chuôi trắng ngậm miệng) + 3 vỏ kiếm sơn mài đeo hông phải.
- **Bảng màu mặc định:** Da `#dba076` · Tóc `#2ecc71` · Trang phục chính `#f8fafc` · Trang phục phụ `#14532d` · Điểm nhấn `#166534` · Aura ngoài `#22c55e` · Lõi Aura `#c084fc` · Sét Haki `#4ade80`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Khăn Đen Shishi Sonson -> Cửu Kiếm Quỷ Thần Asura
- **Bộ chiêu thức đặc trưng:** EX: *108 Pound Phoenix EX* · Super 1: *Ittoryu Iai: Shishi Sonson* · Super 2: *Rashomon & Yaki Oni Giri* · Ultimate: **Kyutoryu Asura: Ichibugin!**

  - **Bậc 0 · Tam Kiếm Phái Đông Hải (Santoryu)** (`zoro_pre_ts_base`)
    - *Ngoại hình 3D:* Ngoại hình Tam Kiếm Đông Hải cổ điển áo trắng – quần xanh rêu đậm, chưa quấn khăn bandana.
  - **Bậc 1 · Khăn Đen Huyết Chiến · Iai Shishi Sonson** (`zoro_pre_ts_bandana`) — Thẻ thức tỉnh: `formcard_zoro_pre_ts_bandana` (Hạng **A** · Hơi Thở Vạn Vật Chém Thép · Sư Tử Ca & Phi Long Hỏa Diễm)
    - *Ngoại hình 3D:* Quấn **khăn đen Bandana** lên đầu; lưỡi kiếm và cơ thể bốc hỏa khí sát chiêu đỏ rực – vàng kim (`#ef4444` / `#fef08a`).
  - **Bậc 2 · Cửu Kiếm Phái · Quỷ Thần Asura Enies Lobby** (`zoro_pre_ts_asura`) — Thẻ thức tỉnh: `formcard_zoro_pre_ts_asura` (Hạng **S** · Quỷ Khí Enies Lobby 3 Đầu 6 Tay · Asura Ichibugin Chém Tan Lục Thức)
    - *Ngoại hình 3D:* Giữ **khăn đen Bandana**; hiện **ảo ảnh Quỷ Thần Asura 3 đầu 6 tay 9 kiếm** màu tím (`#a855f7`) sau lưng, cả 3 thanh kiếm bọc lửa tím (`#9333ea` / `#d8b4fe`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Hắc Y Kiếm Hào Onigashima** (`skin_zoro_onigashima_coat` · **MYTHIC** · *Đột Kích Onigashima*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Hắc Y Choàng Dài Kiếm Hào, Đai Bụng Đỏ Thẫm Thắt Nơ, Tam Đao Enma Tỏa Hắc Hỏa · Bảng màu: Chính `#090d16`, Phụ `#991b1b`, Nhấn `#22c55e`, Aura `#10b981`/`#a7f3d0` · Giá/Nguồn: 1.480 Kim Cương · Model: `/models/outfits/zoro_onigashima_coat.glb` (đã có file `.glb`).
  - **Kiếm Sĩ Kính Bay Đảo Trời Skypiea** (`skin_zoro_pre_ts_skypiea` · **EPIC** · *Arc Skypiea*): Dùng bộ 3D Kit `summer_beach` · Mảnh trang phục: Áo Ba Lỗ Xanh Navy Thợ Săn, Kính Phi Công Đảo Trời, Băng Tay Đen Chiến Đấu · Bảng màu: Chính `#1e3a8a`, Phụ `#14532d`, Nhấn `#facc15`, Aura `#22c55e`/`#dcfce7` · Giá/Nguồn: 19.000 Vàng / 580 Kim Cương · Model: `/models/outfits/zoro_skypiea_goggles.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `summer_beach`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `zoro_pre_ts_base` (*Zoro (Pre-TS) · Tam Kiếm Phái Đông Hải*, cao mục tiêu `3.2m`, viền `#22c55e`): `/models/heroes/zoro_pre_ts_classic.glb` — **Có sẵn**
  - Slot `zoro_pre_ts_bandana` (*Zoro (Pre-TS) · Khăn Đen Shishi Sonson*, cao mục tiêu `3.2m`, viền `#22c55e`): `/models/heroes/zoro_pre_ts_classic.glb` — **Có sẵn**
  - Slot `zoro_pre_ts_asura` (*Zoro (Pre-TS) · Cửu Kiếm Quỷ Thần Asura*, cao mục tiêu `3.35m`, viền `#a855f7`): `/models/heroes/zoro_asura.glb` — **Có sẵn**

---

<a id="sanji-pre-ts"></a>
### 3. Vinsmoke Sanji (Trước Time-Skip · Baratie) (`sanji_pre_ts`)

- **Danh hiệu:** Hắc Cước Đông Hải · Diable Jambe Flambage Shot
- **Hạng (Tier):** `A` · **Truy nã:** 77.000.000 Berry · **Lối chơi:** Cước Pháp Tốc Độ · Ác Quỷ Cước Enies Lobby
- **Thông số nền:** HP `1060` · Công `116` · Thủ `16%` · Tốc chạy `1.2` · Chí mạng `24%` (×`1.76`) · Nội tại: *Ma Sát Ác Quỷ Cước*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.99` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cao gầy, chân dài linh hoạt (`bodyScale: 0.99`, rig `sanji`). Tóc vàng mái rủ che một mắt (`#facc15`), chân mày xoắn ốc, ngậm điếu thuốc lá đầu tàn cam rực.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Phối màu Baratie / Enies Lobby kinh điển: vest đen xanh đậm (`#0f172a`), điểm nhấn cổ ve & áo sơ mi xanh dương hoàng gia (`#1d4ed8`), quần âu đen (`#141824`), cổ tay sơ mi trắng và giày da bóng mũi nhọn.
- **Vũ khí & Đạo cụ chính (`propStyle: none`):** Tay không / Cước pháp hoặc dùng đạo cụ chuyên biệt của từng nhân vật.
- **Bảng màu mặc định:** Da `#e8b58e` · Tóc `#facc15` · Trang phục chính `#0f172a` · Trang phục phụ `#1d4ed8` · Điểm nhấn `#f59e0b` · Aura ngoài `#f97316` · Lõi Aura `#fef08a` · Sét Haki `#fb923c`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hắc Cước -> Diable Jambe Flambage Shot
- **Bộ chiêu thức đặc trưng:** EX: *Mouton Shot / Frit Assorti EX* · Super 1: *Anti-Manner Kick Course* · Super 2: *Veau Shot Combo Blitz* · Ultimate: **Diable Jambe: Flambage Shot!**

  - **Bậc 0 · Hắc Cước Baratie (Black Leg Style)** (`sanji_pre_ts_base`)
    - *Ngoại hình 3D:* Hắc Cước Baratie cổ điển với vest đen phối sơ mi xanh dương, chưa bật lửa.
  - **Bậc 1 · Diable Jambe · Flambage Shot Enies Lobby** (`sanji_pre_ts_diable`) — Thẻ thức tỉnh: `formcard_sanji_pre_ts_diable` (Hạng **S** · Xoay Tròn Nung Đỏ Chân Phải · Đá Nổ Lồng Ngực Thiết Khối)
    - *Ngoại hình 3D:* **Diable Jambe Flambage Shot:** Chân phải rực xoáy lửa cam-vàng (`#ea580c` / `#facc15`) quay tròn dữ dội và tỏa hào quang cam nóng.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Chiến Giáp Tàng Hình Germa 66 Stealth Black** (`skin_sanji_stealth_black` · **MYTHIC** · *Raid Suit Số 3*): Dùng bộ 3D Kit `egghead_future` · Mảnh trang phục: Áo Choàng Chắn Đạn Số 3, Mặt Nạ & Kính Tàng Hình Germa, Ủng Phản Lực Nổi Trên Không · Bảng màu: Chính `#090b10`, Phụ `#1e293b`, Nhấn `#facc15`, Aura `#0284c7`/`#e0f2fe` · Giá/Nguồn: 1.880 Kim Cương · Model: `/models/outfits/sanji_stealth_black.glb` (đã có file `.glb`).
  - **Mr. Prince Điệp Viên Cát Alabasta** (`skin_sanji_pre_ts_mr_prince` · **EPIC** · *Arc Alabasta*): Dùng bộ 3D Kit `whole_cake_tux` · Mảnh trang phục: Kính Tròn Xanh Mr. Prince, Áo Choàng Sa Mạc Rainbase, Vest Đen Lịch Lãm Đông Hải · Bảng màu: Chính `#1e293b`, Phụ `#f59e0b`, Nhấn `#38bdf8`, Aura `#f97316`/`#fef3c7` · Giá/Nguồn: 18.500 Vàng / 560 Kim Cương · Model: `/models/outfits/sanji_mr_prince.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `whole_cake_tux`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `sanji_pre_ts_base` (*Sanji (Pre-TS) · Hắc Cước Baratie*, cao mục tiêu `3.18m`, viền `#f59e0b`): `/models/heroes/sanji_pre_ts_classic.glb` — **Có sẵn**
  - Slot `sanji_pre_ts_diable` (*Sanji (Pre-TS) · Diable Jambe Flambage Shot*, cao mục tiêu `3.18m`, viền `#f59e0b`): `/models/heroes/sanji_pre_ts_classic.glb` — **Có sẵn**

---

<a id="nami-pre-ts"></a>
### 4. Nami (Trước Time-Skip · Hoa Tiêu Clima-Tact) (`nami_pre_ts`)

- **Danh hiệu:** Miêu Tặc Đông Hải · Mirage, Cyclone & Thunderbolt Tempo
- **Hạng (Tier):** `B` · **Truy nã:** 16.000.000 Berry · **Lối chơi:** Ảo Ảnh Khí Tượng Clima-Tact · Mây Đen Sấm Sét Enies Lobby
- **Thông số nền:** HP `1005` · Công `111` · Thủ `14%` · Tốc chạy `1.16` · Chí mạng `25%` (×`1.75`) · Nội tại: *Bong Bóng Sét Perfect Clima-Tact*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nữ thon gọn, eo nhỏ, chân dài · `bodyScale: 0.94` · `heightScale: 0.96` · `shoulderScale: 0.84` · `limbRadiusScale: 0.76` · `legRatio: 1.08`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Dáng nữ nhỏ nhắn thanh mảnh (`bodyType: female`, `bodyScale: 0.94`, `heightScale: 0.96`, `legRatio: 1.08`). Da trắng hồng (`#f5ccb0`), tóc cam dài gợn sóng (`#f97316`), mắt anime to màu nâu hổ phách (`#b45309`), má ửng hồng và nụ cười tinh nghịch (dùng chung face/hair/accessories từ `nami_storm`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `nami_storm`, kiểu tóc `nami_storm` (phối màu tóc `#f97316`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Trang phục Hoa Tiêu Trước Time-Skip tông xanh lam – trắng – vàng (`#2563eb` / `#f8fafc` / `#facc15`): thân trên hở cánh tay (`upperArmSkin`, `forearmSkin`), váy ngắn xếp ly (`mini_pleated`) màu trắng, chân trần thon dài đi giày/bốt mảnh, cổ tay trái đeo **Log Pose vòng vàng mặt kính xanh** và tay phải cầm gậy thời tiết **Clima-Tact**.
- **Vũ khí & Đạo cụ chính (`propStyle: clima_tact`):** Gậy Thời Tiết Clima-Tact thân kim loại xanh dương (`#0ea5e9`), đỉnh cầu năng lượng phát sáng + vòng vàng và chuôi cầu vàng.
- **Thông số quần áo 3D:** Kiểu áo khoác `none` · Kiểu váy/quần rộng `mini_pleated` · Độ lộ da: hở bắp tay, hở cẳng tay, chân trần.
- **Bảng màu mặc định:** Da `#f1c2a0` · Tóc `#f97316` · Trang phục chính `#2563eb` · Trang phục phụ `#f8fafc` · Điểm nhấn `#facc15` · Aura ngoài `#38bdf8` · Lõi Aura `#fef08a` · Sét Haki `#60a5fa`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Clima-Tact -> Perfect Clima-Tact Thunderbolt
- **Bộ chiêu thức đặc trưng:** EX: *Thunder Charge: Swing Arm EX* · Super 1: *Mirage Tempo: Fata Morgana* · Super 2: *Cyclone & Thunderbolt Tempo* · Ultimate: **Dark Cloud Tempo: Thunder Lance Tempo!**

  - **Bậc 0 · Hoa Tiêu Clima-Tact · Alabasta & Skypiea** (`nami_pre_ts_base`)
    - *Ngoại hình 3D:* Trang phục hoa tiêu xanh-cam cầm Clima-Tact tiêu chuẩn.
  - **Bậc 1 · Perfect Clima-Tact · Thunderbolt Enies Lobby** (`nami_pre_ts_thunderbolt`) — Thẻ thức tỉnh: `formcard_nami_pre_ts_thunderbolt` (Hạng **A** · Ảo Ảnh Fata Morgana & Đòn Phóng Lôi Thunder Lance Enies Lobby)
    - *Ngoại hình 3D:* Kích hoạt Perfect Clima-Tact với hào quang điện khí xanh dương – vàng chớp (`#38bdf8` / `#fef08a`) và ánh sáng sấm sét quanh thân.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `nami_pre_ts_base` (*Nami (Pre-TS) · Gậy Thời Tiết Clima-Tact*, cao mục tiêu `3.15m`, viền `#38bdf8`): `/models/heroes/nami_pre_ts.glb` — **Có sẵn**
  - Slot `nami_pre_ts_thunderbolt` (*Nami (Pre-TS) · Perfect Clima-Tact Thunderbolt*, cao mục tiêu `3.15m`, viền `#38bdf8`): `/models/heroes/nami_pre_ts.glb` — **Có sẵn**
  - Slot `nami_pre_ts_awakened` (*Nami (Pre-TS) · Perfect Clima-Tact Thunderbolt*, cao mục tiêu `3.15m`, viền `#38bdf8`): `/models/heroes/nami_pre_ts.glb` — **Có sẵn**

---

<a id="usopp-sogeking"></a>
### 5. Usopp / Sogeking (Trước Time-Skip · Vua Bắn Tỉa) (`usopp_sogeking`)

- **Danh hiệu:** Vua Bắn Tỉa Từ Đảo Xạ Thủ · Impact Dial & Hỏa Điểu Tinh Kabuto
- **Hạng (Tier):** `A` · **Truy nã:** 30.000.000 Berry · **Lối chơi:** Xạ Thủ Giàn Ná Kabuto · Phản Chấn Impact Dial & Đạn Lửa
- **Thông số nền:** HP `1035` · Công `115` · Thủ `15%` · Tốc chạy `1.14` · Chí mạng `29%` (×`1.84`) · Nội tại: *Hỏa Điểu Tinh Bắn Cháy Cờ Thế Giới*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.98` · `heightScale: 0.98` · `shoulderScale: 0.94` · `limbRadiusScale: 0.9` · `legRatio: 1.02`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình nam gầy vừa (`bodyType: male`, `bodyScale: 0.98`, `shoulderScale: 0.94`, `limbRadiusScale: 0.90`). Da rám nắng (`#d89d72`), tóc đen xoăn xù (`#171717`, mượn `usopp_snipe`), mắt tròn nâu sẫm và chiếc **mũi dài đặc trưng** (ẩn sau mũi mặt nạ vàng).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `usopp_snipe`, kiểu tóc `usopp_snipe` (phối màu tóc `#171717`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Trang phục Xạ Thủ & Vua Bắn Tỉa Enies Lobby tông đỏ thẫm – nâu đất – vàng (`#b91c1c` / `#78350f` / `#facc15`), cánh tay trần, đeo **Mặt Nạ Mặt Trời Sogeking bằng vàng** (`#fef08a`) có 5 tia mặt trời vàng-đỏ tỏa quanh và mũi dài nhọn, khoác **áo choàng đỏ thẫm viền vàng** (`#b91c1c`) bay sau lưng, tay phải cầm giàn ná dài **Kabuto**.
- **Vũ khí & Đạo cụ chính (`propStyle: slingshot_kabuto`):** Giàn ná dài Kabuto màu xanh rêu (`#3f6212` / `#166534`) với khung chữ V bo tròn và lõi năng lượng ở giữa.
- **Thông số quần áo 3D:** Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Độ lộ da: hở bắp tay, hở cẳng tay.
- **Bảng màu mặc định:** Da `#d89d72` · Tóc `#171717` · Trang phục chính `#b91c1c` · Trang phục phụ `#78350f` · Điểm nhấn `#facc15` · Aura ngoài `#eab308` · Lõi Aura `#fef08a` · Sét Haki `#f59e0b`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Xạ Thủ Usopp -> Mặt Nạ Vua Bắn Tỉa Sogeking
- **Bộ chiêu thức đặc trưng:** EX: *Kayaku Boshi Triple Volley EX* · Super 1: *Kemuri Boshi & Impact Dial Counter* · Super 2: *Atlas Suisei (Sao Chổi Bốn Sừng)* · Ultimate: **Kabuto: Hi no Tori Boshi (Hỏa Điểu Tinh)!**

  - **Bậc 0 · Xạ Thủ Usopp · Túi Đạn Chiến Thuật & Skypiea Dial** (`usopp_pre_ts_base`)
    - *Ngoại hình 3D:* Ngoại hình Usopp / Sogeking với mặt nạ mặt trời vàng, áo choàng đỏ và giàn ná Kabuto.
  - **Bậc 1 · Sogeking · Vua Bắn Tỉa Giàn Ná Kabuto** (`usopp_sogeking_mask`) — Thẻ thức tỉnh: `formcard_usopp_sogeking_mask` (Hạng **S** · Đeo Mặt Nạ Sogeking & Ná Kabuto Bắn Cháy Cờ Chính Phủ Thế Giới)
    - *Ngoại hình 3D:* Bùng phát hào quang Xạ Thủ Hoàng Kim – Hỏa Điểu Tinh vàng cam (`#eab308` / `#fef08a`), thân áo ánh sắc hỏa lực.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `usopp_sogeking_base` (*Usopp (Pre-TS) · Xạ Thủ Làng Syrup*, cao mục tiêu `3.18m`, viền `#eab308`): `/models/heroes/usopp_sogeking.glb` — **Có sẵn**
  - Slot `usopp_sogeking_awakened` (*Sogeking · Vua Bắn Tỉa Đảo Xạ Thủ*, cao mục tiêu `3.18m`, viền `#eab308`): `/models/heroes/usopp_sogeking.glb` — **Có sẵn**
  - Slot `usopp_pre_ts_base` (*Usopp (Pre-TS) · Xạ Thủ Làng Syrup*, cao mục tiêu `3.18m`, viền `#eab308`): `/models/heroes/usopp_sogeking.glb` — **Có sẵn**
  - Slot `usopp_sogeking_mask` (*Sogeking · Vua Bắn Tỉa Đảo Xạ Thủ*, cao mục tiêu `3.18m`, viền `#eab308`): `/models/heroes/usopp_sogeking.glb` — **Có sẵn**

---

<a id="chopper-pre-ts"></a>
### 6. Tony Tony Chopper (Trước Time-Skip · Rumble Ball) (`chopper_pre_ts`)

- **Danh hiệu:** Bác Sĩ Đảo Drum · Rumble Ball 7 Biến Hình & Monster Point Enies Lobby
- **Hạng (Tier):** `B` · **Truy nã:** 50 Berry · **Lối chơi:** Phân Tích Điểm Yếu Scope · Arm Point & Quái Thú Enies Lobby
- **Thông số nền:** HP `1095` · Công `113` · Thủ `19%` · Tốc chạy `1.11` · Chí mạng `23%` (×`1.76`) · Nội tại: *Brain Point: Scope Điểm Yếu*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.76` · `heightScale: 0.86` · `shoulderScale: 1.02` · `limbRadiusScale: 1.06` · `legRatio: 0.85`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình tuần lộc nhỏ nhắn, thấp bé dễ thương (`bodyScale: 0.76`, `heightScale: 0.86`, `legRatio: 0.85`). Toàn thân phủ lông/da nâu ấm (`#c08457`), tóc/lông đầu nâu sẫm (`#78350f`), khuôn mặt tròn đáng yêu mượn khung `usopp_snipe`.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `usopp_snipe`, kiểu tóc `whitebeard_quake` (phối màu tóc `#78350f`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Nổi bật nhất là chiếc **mũ chóp cao màu hồng đỏ (rose-crimson `#e11d48`)** có **chữ X trắng lớn** phía trước mặt mũ cùng **cặp sừng tuần lộc 3D màu nâu sẫm** (`#78350f`) phân nhánh hai bên. Thân phối tông hồng đỏ – nâu – hồng phấn (`#f43f5e` / `#78350f` / `#fbcfe8`), tay chân trần lộ lông nâu và vòng xoáy năng lượng quanh tay (`karate_tide`).
- **Vũ khí & Đạo cụ chính (`propStyle: karate_tide`):** Song quyền xoáy nước Karate Người Cá (hình nón dòng chảy xanh dương `#0284c7`, 2 vòng nước & bọt trắng + 6 giọt nước bay quanh cả hai tay).
- **Thông số quần áo 3D:** Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Độ lộ da: hở bắp tay, hở cẳng tay, chân trần.
- **Bảng màu mặc định:** Da `#c08457` · Tóc `#78350f` · Trang phục chính `#f43f5e` · Trang phục phụ `#78350f` · Điểm nhấn `#fbcfe8` · Aura ngoài `#f472b6` · Lõi Aura `#fce7f3` · Sét Haki `#fb7185`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Brain/Heavy -> Arm Point -> Berserk Monster Point
- **Bộ chiêu thức đặc trưng:** EX: *Heavy Gong & Jumping Point EX* · Super 1: *Brain Point Scope -> Kokutei Cross* · Super 2: *Kokutei Roseo Metel (Mưa Hoa Anh Đào)* · Ultimate: **Enies Lobby Berserk Monster Point!**

  - **Bậc 0 · Brain & Heavy Point · Bác Sĩ Đảo Drum** (`chopper_pre_ts_base`)
    - *Ngoại hình 3D:* Dạng Bác Sĩ Đảo Drum (Brain & Heavy Point) đội mũ hồng đỏ chữ X trắng và sừng tuần lộc nâu.
  - **Bậc 1 · Rumble Ball · Arm Point Kokutei Roseo** (`chopper_pre_ts_arm`) — Thẻ thức tỉnh: `formcard_chopper_pre_ts_arm` (Hạng **A** · Scope Nhìn Thấu Điểm Yếu & Mưa Móng Guốc Hoa Anh Đào Roseo Metel)
    - *Ngoại hình 3D:* Rumble Ball Arm Point kích hoạt hào quang hoa anh đào hồng rực (`#f43f5e` / `#fbcfe8`).
  - **Bậc 2 · 3 Rumble Balls · Enies Lobby Berserk Monster Point** (`chopper_pre_ts_monster`) — Thẻ thức tỉnh: `formcard_chopper_pre_ts_monster` (Hạng **S** · Cắn Viên Rumble Ball Thứ 3 Hóa Quái Thú Mất Kiểm Soát Đập Sập Tháp Tư Pháp)
    - *Ngoại hình 3D:* 3 Rumble Balls Berserk Monster Point bùng nổ hào quang hồng đỏ cực đại và ánh sáng điểm hồng-đỏ cường độ cao (`emissive` sét hồng `#fb7185`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `chopper_pre_ts_base` (*Chopper (Pre-TS) · Brain Point Bác Sĩ Tuần Lộc*, cao mục tiêu `2.25m`, viền `#f472b6`): `/models/heroes/chopper_pre_ts.glb` — **Có sẵn**
  - Slot `chopper_pre_ts_arm` (*Chopper (Pre-TS) · Arm Point Kokutei*, cao mục tiêu `3.2m`, viền `#f472b6`): `/models/heroes/chopper_pre_ts.glb` — **Có sẵn**
  - Slot `chopper_pre_ts_monster` (*Chopper (Pre-TS) · Monster Point Enies Lobby*, cao mục tiêu `5.6m`, viền `#dc2626`): `/models/heroes/chopper_monster.glb` — **Có sẵn**
  - Slot `chopper_pre_ts_awakened` (*Chopper (Pre-TS) · Monster Point Enies Lobby*, cao mục tiêu `5.6m`, viền `#dc2626`): `/models/heroes/chopper_monster.glb` — **Có sẵn**

---

<a id="robin-pre-ts"></a>
### 7. Nico Robin (Trước Time-Skip · Enies Lobby) (`robin_pre_ts`)

- **Danh hiệu:** Nhà Khảo Cổ Ohara · Seis Fleur Clutch & Cien Fleur Wing
- **Hạng (Tier):** `A` · **Truy nã:** 80.000.000 Berry · **Lối chơi:** Khống Chế Tầm Trung Hana Hana · Bẻ Khớp Liên Hoàn Cien Fleur
- **Thông số nền:** HP `1050` · Công `116` · Thủ `16%` · Tốc chạy `1.1` · Chí mạng `25%` (×`1.79`) · Nội tại: *Hana Hana: Cien Fleur Khóa Cứng*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nữ thon gọn, eo nhỏ, chân dài · `bodyScale: 0.96` · `heightScale: 1.0` · `shoulderScale: 0.84` · `limbRadiusScale: 0.78` · `legRatio: 1.1`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Dáng nữ cao thanh lịch (`bodyType: female`, `bodyScale: 0.96`, `heightScale: 1.0`, `legRatio: 1.10`). Da trắng mịn (`#f3ccb4`), tóc đen dài thẳng mượt (`robin_straight_long`, `#0f172a`), mắt anime to màu xanh ngọc (`#06b6d4`), má hồng nhẹ và nụ cười bí ẩn.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `robin_bloom`, kiểu tóc `robin_bloom` (phối màu tóc `#090b10`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Phong cách Miss All Sunday / Enies Lobby tông xanh chàm đen – tím – tím hồng (`#1e1b4b` / `#6b21a8` / `#e879f9`): áo khoác ôm thân (`fitted`) xanh chàm đen, váy ngắn xếp ly (`mini_pleated`) tím đậm, chân trần đi bốt cao cổ, phía sau lưng mọc **đôi cánh 8 lông (Cien Fleur Wing)** (`demonio_wings`).
- **Vũ khí & Đạo cụ chính (`propStyle: demonio_wings`):** Đôi cánh 8 lông (4 mỗi bên) mở sau lưng phối theo tông màu trang phục nhân vật.
- **Thông số quần áo 3D:** Kiểu áo khoác `fitted` · Kiểu váy/quần rộng `mini_pleated` · Độ lộ da: chân trần.
- **Bảng màu mặc định:** Da `#f2cab1` · Tóc `#090b10` · Trang phục chính `#1e1b4b` · Trang phục phụ `#6b21a8` · Điểm nhấn `#e879f9` · Aura ngoài `#a855f7` · Lõi Aura `#f5d0fe` · Sét Haki `#c084fc`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hana Hana -> Cien Fleur Đôi Cánh Tự Do Enies Lobby
- **Bộ chiêu thức đặc trưng:** EX: *Veinte Fleur Calendula & Slap EX* · Super 1: *Seis Fleur: Clutch Bone Snap* · Super 2: *Treinta Fleur: Strangle Sweep* · Ultimate: **Cien Fleur: Wing & Delphinium Takedown!**

  - **Bậc 0 · Miss All Sunday / Ohara · Hana Hana no Mi** (`robin_pre_ts_base`)
    - *Ngoại hình 3D:* Trang phục Enies Lobby áo khoác đen ôm, váy ngắn tím thẫm và đôi cánh hoa sau lưng.
  - **Bậc 1 · Enies Lobby · Cien Fleur Wing & Delphinium** (`robin_pre_ts_cien_fleur`) — Thẻ thức tỉnh: `formcard_robin_pre_ts_cien_fleur` (Hạng **S** · "Tôi Muốn Sống!" · Trăm Hoa Cánh Phượng & Đại Khóa Delphinium Clutch)
    - *Ngoại hình 3D:* Bùng phát hào quang hoa anh đào – tím huyền ảo (`#9333ea` / `#f5d0fe`) cho Cien Fleur Wing & Delphinium.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `robin_pre_ts_base` (*Nico Robin (Pre-TS) · Miss All Sunday*, cao mục tiêu `3.18m`, viền `#c084fc`): `/models/heroes/robin_pre_ts.glb` — **Có sẵn**
  - Slot `robin_pre_ts_cien_fleur` (*Nico Robin (Pre-TS) · Cien Fleur Enies Lobby*, cao mục tiêu `3.18m`, viền `#c084fc`): `/models/heroes/robin_pre_ts.glb` — **Có sẵn**
  - Slot `robin_pre_ts_awakened` (*Nico Robin (Pre-TS) · Cien Fleur Enies Lobby*, cao mục tiêu `3.18m`, viền `#c084fc`): `/models/heroes/robin_pre_ts.glb` — **Có sẵn**

---

<a id="franky-pre-ts"></a>
### 8. Franky (Trước Time-Skip · Cyborg Water 7) (`franky_pre_ts`)

- **Danh hiệu:** Đại Ca Thợ Đóng Tàu BF-36 · Franky Centaur & Max Cola Coup de Vent
- **Hạng (Tier):** `A` · **Truy nã:** 44.000.000 Berry · **Lối chơi:** Pháo Đài Cơ Khí Cola · Strong Right, Fresh Fire & Coup de Vent
- **Thông số nền:** HP `1185` · Công `117` · Thủ `23%` · Tốc chạy `0.99` · Chí mạng `20%` (×`1.8`) · Nội tại: *Nạp Đầy 3 Chai Cola Super!*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.93` · `heightScale: 1.03` · `shoulderScale: 1.08` · `limbRadiusScale: 1.04` · `legRatio: 0.98`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cơ bắp vai rộng kiểu Water 7 (`bodyType: male`, `bodyScale: 0.93`, `heightScale: 1.03`, `shoulderScale: 1.08`, `limbRadiusScale: 1.04`). Da rám nắng (`#e2a47b`), kiểu tóc **pompadour xanh da trời** (`#38bdf8`) chải dựng đặc trưng, chân mày rậm và nụ cười phóng khoáng.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `franky_cyborg`, kiểu tóc `franky_cyborg` (phối màu tóc `#38bdf8`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Phong cách Battle Franky BF-36 Water 7: áo sơ mi mở ngực tông xanh biển (`#0284c7`) kết hợp quần bơi xanh đen (`#1e293b`), điểm nhấn vàng (`#facc15`), chân trần. Kính râm đen gọng vàng gài trên trán và **đôi cẳng tay Cyborg thép xanh dương khổng lồ** gắn **ngôi sao trắng 5 cánh** ở mặt ngoài (mượn từ `franky_cyborg`).
- **Vũ khí & Đạo cụ chính (`propStyle: cyborg_arms`):** Cánh tay Cyborg cỡ đại bọc giáp thép xanh dương (`#0284c7`) với viền cổ tay kim loại tối và ngôi sao trắng 5 cánh ngoài cẳng tay.
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none` · Độ lộ da: chân trần.
- **Bảng màu mặc định:** Da `#e2a47b` · Tóc `#38bdf8` · Trang phục chính `#0284c7` · Trang phục phụ `#1e293b` · Điểm nhấn `#facc15` · Aura ngoài `#06b6d4` · Lõi Aura `#fef08a` · Sét Haki `#22d3ee`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** BF-36 Cyborg -> Franky Centaur & Max Cola Overdrive
- **Bộ chiêu thức đặc trưng:** EX: *Weapons Left & Beans Left Volley EX* · Super 1: *Strong Right Chain Grapple* · Super 2: *Fresh Fire & Franky Boxing* · Ultimate: **Max 70mm Cola: Coup de Vent!**

  - **Bậc 0 · Battle Franky BF-36 · Cyborg Water 7** (`franky_pre_ts_base`)
    - *Ngoại hình 3D:* Battle Franky BF-36 Water 7 áo xanh mở ngực, kính râm trán và song thủ Cyborg sao trắng.
  - **Bậc 1 · Franky Centaur & 3-Bottle Max Cola Overdrive** (`franky_pre_ts_centaur`) — Thẻ thức tỉnh: `formcard_franky_pre_ts_centaur` (Hạng **S** · Biến Hình Nhân Mã Bốn Chân Khóa Địch & Pháo Khí Nén Coup de Vent Cực Đại)
    - *Ngoại hình 3D:* Kích hoạt Max Cola Overdrive / Franky Centaur: tỏa hào quang khí nén xanh ngọc – vàng sáng (`#06b6d4` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `franky_pre_ts_base` (*Franky (Pre-TS) · Cyborg BF-36 Water 7*, cao mục tiêu `3.48m`, viền `#06b6d4`): `/models/heroes/franky_pre_ts.glb` — **Có sẵn**
  - Slot `franky_pre_ts_centaur` (*Franky (Pre-TS) · Centaur & Coup de Vent*, cao mục tiêu `3.48m`, viền `#06b6d4`): `/models/heroes/franky_pre_ts.glb` — **Có sẵn**
  - Slot `franky_pre_ts_awakened` (*Franky (Pre-TS) · Centaur & Coup de Vent*, cao mục tiêu `3.48m`, viền `#06b6d4`): `/models/heroes/franky_pre_ts.glb` — **Có sẵn**

---

<a id="brook-pre-ts"></a>
### 9. Brook (Trước Time-Skip · Nhạc Công Thriller Bark) (`brook_pre_ts`)

- **Danh hiệu:** Kiếm Sĩ Ngân Nga Hanauta · Yahazu Giri Ba Bước Trảm
- **Hạng (Tier):** `A` · **Truy nã:** 33.000.000 Berry · **Lối chơi:** Kiếm Pháp Đấu Kiếm Tốc Biến · Khúc Ru Ngủ Nemuriuta
- **Thông số nền:** HP `1030` · Công `116` · Thủ `15%` · Tốc chạy `1.24` · Chí mạng `27%` (×`1.8`) · Nội tại: *Khúc Ngân Nga Ba Bước Trảm*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Bộ xương siêu gầy, chân tay dài khẳng khiu (không tai/không mi) · `bodyScale: 1.05` · `heightScale: 1.05` · `shoulderScale: 0.86` · `limbRadiusScale: 0.72` · `legRatio: 1.12`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Cơ thể bộ xương siêu cao gầy (`bodyType: skeleton`, `bodyScale: 1.05`, `heightScale: 1.05`, `shoulderScale: 0.86`, `limbRadiusScale: 0.72`, `legRatio: 1.12`, không tai, không lông mi). Xương hộp sọ trắng xám (`#f1f5f9`), hốc mắt đen sâu lóe đốm hồn lửa xanh dương, hàm răng xương nhe cười, cùng mái tóc **Afro xù tròn đen tuyền** (`#090b10`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `brook_soul`, kiểu tóc `brook_soul` (phối màu tóc `#090b10`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Phong cách quý ông Thriller Bark cổ điển: bộ vest đuôi tôm đen xanh – tím đậm (`#0f172a` / `#4c1d95`) ôm dáng (`fitted`), điểm nhấn bạc trắng (`#e2e8f0`), đội **mũ chóp cao quý ông màu đen thắt ruy-băng đỏ** (`#090b10` / `#dc2626`) trên đỉnh tóc Afro, tay phải cầm **kiếm trượng Shikomizue** phát sáng linh hồn tím-bạc.
- **Vũ khí & Đạo cụ chính (`propStyle: cane_sword_ice`):** Kiếm trượng / Đao mảnh (katana tạo hình theo tông màu điểm nhấn) bọc hiệu ứng lửa/băng/trọng lực phát sáng trên lưỡi kiếm.
- **Thông số quần áo 3D:** Kiểu áo khoác `fitted` · Kiểu váy/quần rộng `none`.
- **Bảng màu mặc định:** Da `#f1f5f9` · Tóc `#090b10` · Trang phục chính `#0f172a` · Trang phục phụ `#4c1d95` · Điểm nhấn `#e2e8f0` · Aura ngoài `#8b5cf6` · Lõi Aura `#ede9fe` · Sét Haki `#a78bfa`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Nhạc Công Gentleman -> Kiếm Nhạc Hanauta Tốc Biến
- **Bộ chiêu thức đặc trưng:** EX: *Aubade Coup Droit Thrust EX* · Super 1: *Gavotte Bond en Avant Blitz* · Super 2: *Nemuriuta Flanc (Khúc Hát Ru Ngủ)* · Ultimate: **Hanauta Sancho: Yahazu Giri (Ba Bước Trảm)!**

  - **Bậc 0 · Nhạc Công Quý Ông · Kiếm Trượng Shikomizue** (`brook_pre_ts_base`)
    - *Ngoại hình 3D:* Quý ông bộ xương Thriller Bark đội mũ chóp đen ruy-băng đỏ, cầm kiếm trượng Shikomizue.
  - **Bậc 1 · Kiếm Nhạc Hanauta · Ba Bước Trảm Yahazu Giri** (`brook_pre_ts_hanauta`) — Thẻ thức tỉnh: `formcard_brook_pre_ts_hanauta` (Hạng **S** · Khúc Ru Ngủ Thriller Bark & Nhát Chém Ba Bước Chân Mới Đổ Gục)
    - *Ngoại hình 3D:* Chế độ Kiếm Nhạc Hanauta tỏa hào quang u minh tím – trắng bạc (`#8b5cf6` / `#ede9fe`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `brook_pre_ts_base` (*Brook (Pre-TS) · Kiếm Sĩ Ngân Nga Thriller Bark*, cao mục tiêu `3.52m`, viền `#2dd4bf`): `/models/heroes/brook_pre_ts.glb` — **Có sẵn**
  - Slot `brook_pre_ts_hanauta` (*Brook (Pre-TS) · Yahazu Giri Hanauta*, cao mục tiêu `3.52m`, viền `#2dd4bf`): `/models/heroes/brook_pre_ts.glb` — **Có sẵn**
  - Slot `brook_pre_ts_awakened` (*Brook (Pre-TS) · Yahazu Giri Hanauta*, cao mục tiêu `3.52m`, viền `#2dd4bf`): `/models/heroes/brook_pre_ts.glb` — **Có sẵn**

---

## Nhóm 2 · Băng Mũ Rơm — Tân Thế Giới / Sau Time-Skip (Post-Timeskip · 10 nhân vật)

<a id="luffy-post-ts"></a>
### 10. Monkey D. Luffy (Timeskip) (`luffy_post_ts`)

- **Danh hiệu:** Tam Đại Haki Cấp Cao · Bá Vương Quấn Quanh & Ryuo
- **Hạng (Tier):** `SS` · **Truy nã:** 3.000.000.000 Berry · **Lối chơi:** Đấu Sĩ Tam Đại Haki · Thức Tỉnh Gear 4 & Gear 5 Nika
- **Thông số nền:** HP `1280` · Công `141` · Thủ `25%` · Tốc chạy `1.2` · Chí mạng `30%` (×`2.02`) · Nội tại: *Nhịp Trống Giải Phóng Thần Mặt Trời*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.02` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình thanh niên Tân Thế Giới rắn rỏi (`bodyScale: 1.02`, `rigArchetype: luffy`). Da rám nắng (`#e2a47b`), tóc đen xù 18 lọn + 7 mái phủ trán (`#141722`), khuôn mặt góc cạnh hơn với sẹo khâu 2 mũi dưới mắt trái và sẹo bỏng chữ X lớn do Akainu gây ra giữa ngực.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo khoác cardigan dài tay mở ngực màu đỏ thẫm (`#b91c1c`, đậm hơn bản Pre-TS), tay áo xắn khuỷu, 3 cúc vàng và chuỗi hạt cổ. Đai vải lụa vàng (`#fbbf24`) thắt nút hông trái thả 2 đuôi dài, quần short jean xanh navy đậm (`#1e3a8a`) viền lông trắng, dép cói quai đỏ, đội Mũ Rơm trên đầu (chuyển sang đeo sau lưng khi hóa Gear 4 & Gear 5).
- **Vũ khí & Đạo cụ chính (`propStyle: straw_hat`):** Mũ Rơm đan cói viền ruy-băng đỏ (đội trên đầu ở dạng thường, treo sau lưng ở Gear 4/Gear 5).
- **Bảng màu mặc định:** Da `#e2a47b` · Tóc `#141722` · Trang phục chính `#b91c1c` · Trang phục phụ `#1e3a8a` · Điểm nhấn `#facc15` · Aura ngoài `#fef08a` · Lõi Aura `#ffffff` · Sét Haki `#dc2626`.

#### 3. Các Hình dạng & Biến hình (4 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Red Hawk -> Gear 4 (Boundman/Snakeman) -> Gear 5 Nika
- **Bộ chiêu thức đặc trưng:** EX: *Hawk Gatling EX / Dawn Gatling EX* · Super 1: *Red Hawk / White Star Gun (Lún Mặt 3D)* · Super 2: *Over Kong Gun / Hydra / Kaminari (Ném Sét)* · Ultimate: **Gomu Gomu no Bajrang Gun: Đảo Thần Quyền!**

  - **Bậc 0 · Tân Thế Giới · Haki Bá Vương** (`luffy_post_ts_base`)
    - *Ngoại hình 3D:* Ngoại hình Tân Thế Giới chuẩn: áo đỏ thẫm mở ngực lộ sẹo chữ X, đai vàng, quần xanh đậm viền lông trắng, dép cói và Mũ Rơm đội đầu.
  - **Bậc 1 · Red Hawk Overdrive · Hỏa Quyền Kế Thừa** (`luffy_post_ts_redhawk`) — Thẻ thức tỉnh: `formcard_luffy_post_ts_redhawk` (Hạng **SS** · Hỏa Quyền Haki Kế Thừa Ý Chí Ace · Red Hawk & Roc Gatling)
    - *Ngoại hình 3D:* Lớp da chuyển đỏ cam rực nóng (`#fca5a5`, phát sáng lửa cam `#ea580c`), hào quang hỏa lực cam-vàng rực rỡ (`#ea580c` / `#fef08a`) kế thừa Hỏa Quyền Ace.
  - **Bậc 2 · Gear 4 · Boundman & Snakeman [R]** (`luffy_gear4`) — Thẻ thức tỉnh: `formcard_luffy_gear4_boundman` (Hạng **SS** · Cơ Bắp Đàn Hồi Không Chiến · Over Kong Gun & King Kong Gun); `formcard_luffy_gear4_snakeman` (Hạng **SS** · Mãng Xà Truy Kích Siêu Tốc · Hydra & King Cobra Haki Bá Vương)
    - *Ngoại hình 3D:* **Tách thành 2 tiểu hình thái chuyển đổi bằng phím `[R]`** (cả 2 đều bỏ áo cardigan, đeo Mũ Rơm sau lưng, đeo vòng Haki xoay quanh 2 cẳng tay và dải mây hơi nước Hagoromo 16 cụm sau vai):
    - **Boundman (`boundman`):** Thân trên bơm phồng cơ bắp cực đại (`torso scale 1.84×1.42×1.74`), cẳng tay cực to (`1.64×1.22×1.64`), toàn bộ cẳng tay, bàn tay và cẳng chân bọc Haki đen bóng ánh đỏ (`#120618`), 3 vòng Haki đỏ tươi (`#ef4444`) mỗi tay, dải mây Hagoromo trắng tinh phát sáng hồng nhạt, hào quang đỏ rực (`#dc2626`).
    - **Snakeman (`snakeman`):** Thân hình thon cao mảnh dẻ tốc độ (`torso scale 0.88×1.22×0.86`), cẳng tay dài gọn như rắn hổ mang (`0.94×1.2×0.94`), ngực phủ hoa văn Haki ngọn lửa đỏ-đen đặc trưng (`createSnakemanHakiTorsoTexture`), da ánh hồng đỏ (`#fda4af`), tóc dựng ngược dài vút phát sáng đỏ tím (`scale 1.42×2.22×1.42`, nghiêng ra sau), vòng Haki cẳng tay màu tím hồng (`#e879f9`) xoay cực nhanh, dải Hagoromo tím đen phát sáng hồng neon (`#e879f9`), hào quang tím hồng-đỏ (`#86198f` / `#f43f5e`).
  - **Bậc 3 · Gear 5 · Thần Mặt Trời Nika** (`luffy_gear5`) — Thẻ thức tỉnh: `formcard_luffy_gear5` (Hạng **SSS+** · Thức Tỉnh Thần Thoại Đỉnh Cao · White Star Gun & Bajrang Gun Cỡ Đảo)
    - *Ngoại hình 3D:* Thức tỉnh Thần Mặt Trời Nika: toàn bộ tóc chuyển **trắng tinh phát sáng vàng nhạt** với 18 lọn xoăn dạng ngọn lửa mây (`luffyG5HairGroup`), lông mày xoắn trắng viền mực tối, tròng mắt tròn nhiều vòng **đỏ-vàng phát sáng**, nụ cười rộng rạng rỡ; da sáng kem ấm (`#f8eee4`), áo cardigan và quần đùi chuyển **trắng muốt** (`#f8fafc` / `#f1f5f9`), đai lưng đổi sang **tím hoàng gia** (`#7e22ce`), Mũ Rơm đeo sau lưng, dải mây Hagoromo trắng tỏa sáng vàng kem quanh cổ vai, hào quang Bá Vương đỏ-vàng rực cháy (`#dc2626` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Áo Choàng Tứ Hoàng Đỉnh Onigashima** (`skin_luffy_onigashima_coat` · **MYTHIC** · *Đỉnh Onigashima*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Áo Choàng Đen Khoác Vai Tứ Hoàng, Áo Cardigan Đỏ Mở Ngực, Đai Lưng Lụa Tím-Vàng · Bảng màu: Chính `#111827`, Phụ `#b91c1c`, Nhấn `#facc15`, Aura `#dc2626`/`#fef08a` · Giá/Nguồn: 1.580 Kim Cương · Model: `/models/outfits/luffy_onigashima_cape.glb` (đã có file `.glb`).
  - **Chiến Y Tương Lai Đảo Egghead** (`skin_luffy_egghead_astro` · **LEGENDARY** · *Đảo Egghead*): Dùng bộ 3D Kit `egghead_future` · Mảnh trang phục: Áo Hoodie Tương Lai Vegapunk, Tai Nghe Liên Lạc Holo, Ủng Phản Lực DOM Shoes · Bảng màu: Chính `#ea580c`, Phụ `#f8fafc`, Nhấn `#22d3ee`, Aura `#38bdf8`/`#ffffff` · Giá/Nguồn: 36.000 Vàng / 1.180 Kim Cương · Model: `/models/outfits/luffy_egghead_astro.glb` (đã có file `.glb`).
  - **Đấu Sĩ Giác Đấu Lucy Dressrosa** (`skin_luffy_lucy_dressrosa` · **EPIC** · *Đấu Trường Corrida*): Dùng bộ 3D Kit `dressrosa_gladiator` · Mảnh trang phục: Mũ Sắt Giác Đấu Sĩ Vàng, Râu Giả Cải Trang Lucy, Áo Sơ Mi Hoa Hướng Dương & Áo Choàng Đỏ · Bảng màu: Chính `#d97706`, Phụ `#991b1b`, Nhấn `#fef08a`, Aura `#f59e0b`/`#fef9c3` · Giá/Nguồn: 22.000 Vàng / 680 Kim Cương · Model: `/models/outfits/luffy_lucy_gladiator.glb` (đã có file `.glb`).
  - **Thuyền Trưởng Lịch Lãm Strong World** (`skin_luffy_enies_captain` · **LEGENDARY** · *Strong World*): Dùng bộ 3D Kit `emperor_gold_suit` · Mảnh trang phục: Áo Vest Đen Mafia Hải Tặc, Cà Vạt Đỏ Thẫm, Áo Choàng Vai Đại Đội Trưởng · Bảng màu: Chính `#090b10`, Phụ `#991b1b`, Nhấn `#facc15`, Aura `#ef4444`/`#fef08a` · Giá/Nguồn: 30.000 Vàng / 960 Kim Cương · Model: `/models/outfits/luffy_strong_world_suit.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `emperor_gold_suit`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `luffy_post_ts_base` (*Luffy (Post-TS) · Tân Thế Giới Haki Bá Vương*, cao mục tiêu `3.18m`, viền `#ef4444`): `/models/heroes/luffy_post_ts.glb` — **Có sẵn**
  - Slot `luffy_post_ts_redhawk` (*Luffy (Post-TS) · Red Hawk Overdrive*, cao mục tiêu `3.2m`, viền `#f97316`): `/models/heroes/luffy_gear2.glb` — **Có sẵn**
  - Slot `luffy_gear4_boundman` (*Luffy · Gear 4 Boundman*, cao mục tiêu `3.85m`, viền `#dc2626`): `/models/heroes/luffy_gear4_boundman.glb` — **Có sẵn**
  - Slot `luffy_gear4_snakeman` (*Luffy · Gear 4 Snakeman*, cao mục tiêu `3.48m`, viền `#e11d48`): `/models/heroes/luffy_gear4_snakeman.glb` — **Có sẵn**
  - Slot `luffy_gear5` (*Luffy · Gear 5 Sun God Nika*, cao mục tiêu `3.28m`, viền `#fef08a`): `/models/luffy-gear5/luffy-gear5-fast.glb` — **Có sẵn**

---

<a id="zoro"></a>
### 11. Roronoa Zoro (`zoro`)

- **Danh hiệu:** Thợ Săn Hải Tặc · Diêm Vương Tam Kiếm
- **Hạng (Tier):** `S` · **Truy nã:** 1.111.000.000 Berry · **Lối chơi:** Kiếm Sĩ Bùng Nổ Chí Mạng · Xuyên Giáp Enma
- **Thông số nền:** HP `1120` · Công `128` · Thủ `18%` · Tốc chạy `1.1` · Chí mạng `29%` (×`1.95`) · Nội tại: *Hắc Kiếm Enma Chém Giáp*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.01` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình kiếm sĩ vạm vỡ, vai rộng (`baseShoulderW: 0.43`, `bodyScale: 1.01`). Da rám nắng (`#dba076`), tóc rêu xanh lá (`#2ecc71`) cắt ngắn 2 tầng gai nhọn (26 lọn + 7 gai trán). Mắt phải sắc bén màu hổ phách-vàng, mắt trái nhắm nghiền mang vết sẹo dọc sâu từ trán xuống má; 3 khuyên tai giọt nước bằng vàng ở tai trái; vết sẹo chéo khâu chỉ lớn do Mihawk chém ngang ngực.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo yukata samurai Wano màu xanh lục đậm (`#14532d`) in họa tiết sóng Seigaiha xanh nhạt (`createZoroYukataTexture`), ve áo xanh lục sẫm mở ngực lộ sẹo ngực, ống tay xắn khuỷu. Bụng quấn đai Haramaki xanh lục gân nổi (`#166534`) kèm thắt lưng Obi đỏ thẫm (`#991b1b`), vạt áo choàng dưới xẻ tà trước; quần tối màu (`#131926`) và bốt da cao cổ samurai xanh đen (`#14261c`) viền cổ giày vàng kim. Hông phải đeo 3 vỏ kiếm sơn mài (Trắng, Tím, Đỏ); cầm Enma (chuôi tím), Sandai Kitetsu (chuôi đỏ) và ngậm Wado Ichimonji (chuôi trắng).
- **Vũ khí & Đạo cụ chính (`propStyle: triple_katana`):** Tam Kiếm (Enma chuôi tím tay phải, Sandai Kitetsu chuôi đỏ tay trái, Wado Ichimonji chuôi trắng ngậm miệng) + 3 vỏ kiếm sơn mài đeo hông phải.
- **Bảng màu mặc định:** Da `#dba076` · Tóc `#2ecc71` · Trang phục chính `#14532d` · Trang phục phụ `#131926` · Điểm nhấn `#991b1b` · Aura ngoài `#10b981` · Lõi Aura `#86efac` · Sét Haki `#22c55e`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Asura 9 Kiếm -> Diêm Vương Haki
- **Bộ chiêu thức đặc trưng:** EX: *1080 Pound Phoenix EX* · Super 1: *Purgatory Onigiri Blitz* · Super 2: *Billion-Fold World Trichiliocosm* · Ultimate: **King of Hell: Three-Sword Dragon Damnation**

  - **Bậc 0 · Santoryu (Three-Sword Style)** (`zoro_base`)
    - *Ngoại hình 3D:* Trạng thái Tam Kiếm Phái Wano chuẩn (chưa đội khăn đen bandana), không có hào quang lửa trên lưỡi kiếm.
  - **Bậc 1 · Kyutoryu: Asura (Nine-Sword)** (`zoro_asura`) — Thẻ thức tỉnh: `formcard_zoro_asura` (Hạng **SS** · Ảo ảnh 3 Đầu 6 Tay 9 Kiếm · Nhát Chém Tử Nhân)
    - *Ngoại hình 3D:* Quấn **khăn đen Bandana** lên đầu kèm 2 dải đuôi bay phía sau; triệu hồi **ảo ảnh Quỷ Thần Asura** bán trong suốt màu tím (`#a855f7`) gồm 2 đầu phụ và 4 cánh tay cầm 4 thanh kiếm ảo ở hai bên thân; 3 thanh kiếm chính bốc lửa tím-tím nhạt (`#9333ea` / `#d8b4fe`).
  - **Bậc 2 · King of Hell (Enma Conqueror)** (`zoro_koh`) — Thẻ thức tỉnh: `formcard_zoro_koh` (Hạng **SSS** · Diêm Vương Tam Kiếm · Haki Bá Vương Lục Diễm)
    - *Ngoại hình 3D:* Giữ **khăn đen Bandana**; kích hoạt **Diêm Vương Tam Kiếm (King of Hell)** bọc lửa Haki Bá Vương **xanh lục bảo – vàng chanh** (`#10b981` / `#d9f99d`) bùng cháy dọc cả 3 lưỡi kiếm cùng hào quang lục diễm cường độ cao (`#22c55e`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Hắc Y Kiếm Hào Onigashima** (`skin_zoro_onigashima_coat` · **MYTHIC** · *Đột Kích Onigashima*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Hắc Y Choàng Dài Kiếm Hào, Đai Bụng Đỏ Thẫm Thắt Nơ, Tam Đao Enma Tỏa Hắc Hỏa · Bảng màu: Chính `#090d16`, Phụ `#991b1b`, Nhấn `#22c55e`, Aura `#10b981`/`#a7f3d0` · Giá/Nguồn: 1.480 Kim Cương · Model: `/models/outfits/zoro_onigashima_coat.glb` (đã có file `.glb`).
  - **Kiếm Sĩ Kính Bay Đảo Trời Skypiea** (`skin_zoro_pre_ts_skypiea` · **EPIC** · *Arc Skypiea*): Dùng bộ 3D Kit `summer_beach` · Mảnh trang phục: Áo Ba Lỗ Xanh Navy Thợ Săn, Kính Phi Công Đảo Trời, Băng Tay Đen Chiến Đấu · Bảng màu: Chính `#1e3a8a`, Phụ `#14532d`, Nhấn `#facc15`, Aura `#22c55e`/`#dcfce7` · Giá/Nguồn: 19.000 Vàng / 580 Kim Cương · Model: `/models/outfits/zoro_skypiea_goggles.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `summer_beach`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `zoro_base` (*Zoro · Santoryu Base*, cao mục tiêu `3.22m`, viền `#10b981`): `/models/heroes/zoro_base.glb` — **Có sẵn**
  - Slot `zoro_asura` (*Zoro · Kyutoryu Asura*, cao mục tiêu `3.32m`, viền `#a855f7`): `/models/heroes/zoro_asura.glb` — **Có sẵn**
  - Slot `zoro_koh` (*Zoro · King of Hell*, cao mục tiêu `3.28m`, viền `#22c55e`): `/models/heroes/zoro_koh.glb` — **Có sẵn**

---

<a id="sanji"></a>
### 12. Vinsmoke Sanji (`sanji`)

- **Danh hiệu:** Hắc Cước · Ifrit Jambe Lửa Xanh
- **Hạng (Tier):** `A` · **Truy nã:** 1.032.000.000 Berry · **Lối chơi:** Sát Thủ Không Chiến · Liên Hoàn Cước Lửa
- **Thông số nền:** HP `1090` · Công `118` · Thủ `18%` · Tốc chạy `1.22` · Chí mạng `25%` (×`1.78`) · Nội tại: *Hỏa Cước Ifrit Thiêu Đốt*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cao thanh lịch, đôi chân dài nhất trong nhóm cơ bản (`baseLegLen: 1.40`, `bodyScale: 1.0`). Da sáng ấm (`#e8b58e`), tóc vàng óng (`#facc15`) rẽ mái dài 7 lọn rủ che mắt phải, để lộ mắt trái xanh đại dương sắc bén cùng **chân mày xoắn ốc** đặc trưng. Cằm có râu dê nhỏ màu nâu hổ phách (`#78350f`), miệng luôn ngậm **điếu thuốc lá trắng đầu tàn đỏ rực**.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Bộ vest 2 hàng cúc kiểu Onigashima: áo khoác vest đen (`#181c28`) cổ ve nhọn màu đỏ rượu vang (`#7f1d32`) viền chỉ vàng, áo sơ mi đen bên trong, cà vạt lụa vàng kim, khăn túi ngực đỏ rượu vang, cúc vàng đôi và cổ tay áo sơ mi trắng lộ nhẹ dưới ống tay vest. Quần âu đen (`#141824`) và giày tây da bóng mũi nhọn (`clearcoat: 0.96`).
- **Vũ khí & Đạo cụ chính (`propStyle: none`):** Tay không / Cước pháp hoặc dùng đạo cụ chuyên biệt của từng nhân vật.
- **Bảng màu mặc định:** Da `#e8b58e` · Tóc `#facc15` · Trang phục chính `#181c28` · Trang phục phụ `#141824` · Điểm nhấn `#7f1d32` · Aura ngoài `#0284c7` · Lõi Aura `#7dd3fc` · Sét Haki `#38bdf8`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Diable -> Ifrit Jambe Lửa Xanh
- **Bộ chiêu thức đặc trưng:** EX: *Diable Mouton Shot EX* · Super 1: *Spectre Meteor Rain* · Super 2: *Hell Memories Ignited Blitz* · Ultimate: **Ifrit Jambe: Boeuf Burst Plasma**

  - **Bậc 0 · Black Leg Style** (`sanji_base`)
    - *Ngoại hình 3D:* Vest đen ve đỏ rượu vang Onigashima lịch lãm, chưa kích lửa cước pháp.
  - **Bậc 1 · Diable Jambe** (`sanji_diable`) — Thẻ thức tỉnh: `formcard_sanji_diable` (Hạng **S** · Cước Lửa Đỏ Xoáy Cao Nhiệt · Hell Memories)
    - *Ngoại hình 3D:* **Diable Jambe:** Ống chân phải bùng phát cột xoáy lửa plasma **cam-vàng rực** (`#ea580c` / `#facc15`) xoay tốc độ cao (14 rad/s) kèm hào quang cam vàng.
  - **Bậc 2 · Ifrit Jambe (Exoskeleton Awakening)** (`sanji_ifrit`) — Thẻ thức tỉnh: `formcard_sanji_ifrit` (Hạng **SS** · Khung Xương Ngoại Giáp & Lửa Xanh Sét Trắng · Boeuf Burst)
    - *Ngoại hình 3D:* **Ifrit Jambe (Thức Tỉnh Ngoại Xương):** Cả **hai chân** (phải và trái) bùng cháy xoáy lửa plasma **xanh lam điện – trắng xanh** (`#0284c7` / `#7dd3fc` / `#e0f2fe`) xoay ngược chiều nhau cực mạnh, ánh sáng điểm xanh điện (`#38bdf8`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Chiến Giáp Tàng Hình Germa 66 Stealth Black** (`skin_sanji_stealth_black` · **MYTHIC** · *Raid Suit Số 3*): Dùng bộ 3D Kit `egghead_future` · Mảnh trang phục: Áo Choàng Chắn Đạn Số 3, Mặt Nạ & Kính Tàng Hình Germa, Ủng Phản Lực Nổi Trên Không · Bảng màu: Chính `#090b10`, Phụ `#1e293b`, Nhấn `#facc15`, Aura `#0284c7`/`#e0f2fe` · Giá/Nguồn: 1.880 Kim Cương · Model: `/models/outfits/sanji_stealth_black.glb` (đã có file `.glb`).
  - **Mr. Prince Điệp Viên Cát Alabasta** (`skin_sanji_pre_ts_mr_prince` · **EPIC** · *Arc Alabasta*): Dùng bộ 3D Kit `whole_cake_tux` · Mảnh trang phục: Kính Tròn Xanh Mr. Prince, Áo Choàng Sa Mạc Rainbase, Vest Đen Lịch Lãm Đông Hải · Bảng màu: Chính `#1e293b`, Phụ `#f59e0b`, Nhấn `#38bdf8`, Aura `#f97316`/`#fef3c7` · Giá/Nguồn: 18.500 Vàng / 560 Kim Cương · Model: `/models/outfits/sanji_mr_prince.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `whole_cake_tux`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `sanji_base` (*Sanji · Black Leg Base*, cao mục tiêu `3.18m`, viền `#f59e0b`): `/models/heroes/sanji_base.glb` — **Có sẵn**
  - Slot `sanji_diable` (*Sanji · Diable Jambe*, cao mục tiêu `3.2m`, viền `#f97316`): `/models/heroes/sanji_diable.glb` — **Có sẵn**
  - Slot `sanji_ifrit` (*Sanji · Ifrit Jambe*, cao mục tiêu `3.24m`, viền `#38bdf8`): `/models/heroes/sanji_ifrit.glb` — **Có sẵn**

---

<a id="nami-storm"></a>
### 13. Nami (`nami_storm`)

- **Danh hiệu:** Miêu Tặc · Hoa Tiêu Bão Tố
- **Hạng (Tier):** `C` · **Truy nã:** 366.000.000 Berry · **Lối chơi:** Pháp Sư Thời Tiết · Giật Sét Diện Rộng
- **Thông số nền:** HP `980` · Công `108` · Thủ `12%` · Tốc chạy `1.14` · Chí mạng `24%` (×`1.72`) · Nội tại: *Tia Sét Zeus Liên Hoàn*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nữ thon gọn, eo nhỏ, chân dài · `bodyScale: 0.94` · `heightScale: 0.96` · `shoulderScale: 0.84` · `limbRadiusScale: 0.76` · `legRatio: 1.08`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Dáng nữ gợi cảm, eo thon, chân dài (`bodyType: female`, `heightScale: 0.96`, `shoulderScale: 0.84`, `limbRadiusScale: 0.76`, `legRatio: 1.08`). Da trắng ấm (`#f5ccb0`), mái tóc cam dài bồng bềnh gợn sóng (`nami_wavy_long`, `#f97316`), mắt anime to nâu hổ phách (`#b45309`), lông mày mảnh, má hồng và nụ cười tự tin.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `nami_wavy_long` (Tóc cam dài gợn sóng bồng bềnh) · Dáng mắt `large_anime` (tròng `#b45309`) · Chân mày `delicate` · Miệng `smirk` · Đặc điểm thêm: má ửng hồng.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo **bikini dây cổ kẻ sọc xanh dương – trắng** (`striped_bikini`, `#0ea5e9` / `#ffffff`) đính nút tròn vàng giữa ngực, để lộ vai và hai cánh tay; váy ngắn xếp ly màu xanh navy (`#1e3a8a`) kèm đai lưng vàng (`#facc15`), chân trần thon dài đi bốt mũi nhọn. Tay trái đeo **La Bàn Từ Trường Log Pose** vàng có vòm cầu xanh phát sáng, tay phải cầm **Sorcery Clima-Tact** xanh dương đỉnh cầu phát sáng.
- **Vũ khí & Đạo cụ chính (`propStyle: clima_tact`):** Gậy Thời Tiết Clima-Tact thân kim loại xanh dương (`#0ea5e9`), đỉnh cầu năng lượng phát sáng + vòng vàng và chuôi cầu vàng.
- **Thông số quần áo 3D:** Họa tiết thân `striped_bikini` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `mini_pleated` · Phụ kiện 3D: `log_pose_wrist`.
- **Bảng màu mặc định:** Da `#f5ccb0` · Tóc `#f97316` · Trang phục chính `#0ea5e9` · Trang phục phụ `#1e3a8a` · Điểm nhấn `#facc15` · Aura ngoài `#38bdf8` · Lõi Aura `#fef08a` · Sét Haki `#38bdf8`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Thức Tỉnh Thần Mây Zeus
- **Bộ chiêu thức đặc trưng:** EX: *Thunderbolt Tempo EX* · Super 1: *Mirage Tempo Counter* · Super 2: *Zeus Breeze Homing Storm* · Ultimate: **Zeus Raitei: Sky Cataclysm**

  - **Bậc 0 · Nami (Chuẩn)** (`nami_storm_base`)
    - *Ngoại hình 3D:* Ngoại hình Tân Thế Giới áo bikini sọc xanh trắng, váy ngắn xanh navy, cầm gậy Clima-Tact.
  - **Bậc 1 · Thức Tỉnh Thần Mây Zeus** (`nami_storm_awakened`) — Thẻ thức tỉnh: `formcard_nami_storm_awakened` (Hạng **A** · Gậy Thời Tiết Hợp Thể Zeus · Sét Truy Kích Tận Diệt)
    - *Ngoại hình 3D:* Trạng thái **Zeus Thiên Lôi** bùng phát hào quang sấm sét xanh da trời – vàng chói (`#38bdf8` / `#fef08a`) và phát sáng nhẹ trên thân.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Nami Chiến Đấu Bikini Đảo Người Cá & Mùa Hè** (`skin_nami_bikini_summer` · **MYTHIC** · *Đảo Người Cá & Mùa Hè*): Dùng bộ 3D Kit `summer_beach` · Mảnh trang phục: Bikini Xanh Ngọc Đảo Người Cá, Quần Jeans Cạp Thấp Log Pose, Gậy Clima-Tact Sét Vàng · Bảng màu: Chính `#06b6d4`, Phụ `#1d4ed8`, Nhấn `#facc15`, Aura `#38bdf8`/`#fef9c3` · Giá/Nguồn: 1.680 Kim Cương · Model: `/models/outfits/nami_bikini_summer.glb` (đã có file `.glb`).
  - **Nami Kunoichi Onigashima** (`skin_nami_kunoichi_wano` · **LEGENDARY** · *Onigashima*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Y Phục Kunoichi Xanh Biển, Đai Lưng Lụa Đỏ Obi, Trâm Cài Tóc Hoa Anh Đào · Bảng màu: Chính `#7dd3fc`, Phụ `#be123c`, Nhấn `#fbbf24`, Aura `#0ea5e9`/`#fef08a` · Giá/Nguồn: 28.000 Vàng / 880 Kim Cương · Model: `/models/outfits/nami_onigashima_kunoichi.glb` (đã có file `.glb`).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `nami_storm_base` (*Nami · Cat Burglar & Zeus*, cao mục tiêu `3.12m`, viền `#38bdf8`): `/models/heroes/nami_storm.glb` — **Có sẵn**
  - Slot `nami_storm_awakened` (*Nami · Zeus Breeze Tempo*, cao mục tiêu `3.18m`, viền `#facc15`): `/models/heroes/nami_storm.glb` — **Có sẵn**

---

<a id="usopp-snipe"></a>
### 14. Usopp (`usopp_snipe`)

- **Danh hiệu:** Thánh Usopp · Vua Bắn Tỉa
- **Hạng (Tier):** `C` · **Truy nã:** 500.000.000 Berry · **Lối chơi:** Xạ Thủ Chí Mạng Cao · Bẫy Cây Pop Green
- **Thông số nền:** HP `990` · Công `106` · Thủ `13%` · Tốc chạy `1.12` · Chí mạng `30%` (×`1.82`) · Nội tại: *Xuyên Tâm Thần Nhãn*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.98` · `heightScale: 0.98` · `shoulderScale: 0.94` · `limbRadiusScale: 0.9` · `legRatio: 1.02`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình nam săn chắc hơn sau Time-Skip (`bodyType: male`, `bodyScale: 0.96`, `heightScale: 0.98`). Da rám nắng (`#d89d72`), tóc đen xoăn phồng buộc khăn băng trán xanh rêu (`usopp_afro_bandana`, `#171717`). Khuôn mặt mắt tròn nâu đậm (`#451a03`), lông mày rậm, nụ cười nhe răng, nổi bật với **mũi dài 3D hình nón** nhô ra trước mặt.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `usopp_afro_bandana` (Tóc đen xoăn xù quấn khăn băng trán xanh rêu) · Dáng mắt `round` (tròng `#451a03`) · Chân mày `fierce` · Miệng `grin_teeth`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Ngực trần rám nắng mặc **quần yếm xanh rêu** (`overalls_bib`, `#3f6212`) với 2 dây đeo vai nâu 3D (`#78350f`) có khóa đồng vàng, cánh tay trần; trên trán đeo **kính ngắm xạ thủ tròng vàng phát sáng** (`sniper_goggles`, `#facc15`) gài trên khăn băng trán xanh ô-liu. Tay phải cầm **Black Kabuto**.
- **Vũ khí & Đạo cụ chính (`propStyle: slingshot_kabuto`):** Giàn ná dài Kabuto màu xanh rêu (`#3f6212` / `#166534`) với khung chữ V bo tròn và lõi năng lượng ở giữa.
- **Thông số quần áo 3D:** Họa tiết thân `overalls_bib` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `long_nose_3d, sniper_goggles, overalls_straps`.
- **Bảng màu mặc định:** Da `#d89d72` · Tóc `#171717` · Trang phục chính `#d97706` · Trang phục phụ `#3f6212` · Điểm nhấn `#facc15` · Aura ngoài `#65a30d` · Lõi Aura `#fde047` · Sét Haki `#84cc16`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Haki Quan Sát Thần Nhãn
- **Bộ chiêu thức đặc trưng:** EX: *Pop Green: Devil Vine Trap EX* · Super 1: *Firebird Star Piercer* · Super 2: *Skull Exploding Grass Barrage* · Ultimate: **God Sniper: Impact Wolf Nova**

  - **Bậc 0 · Usopp (Chuẩn)** (`usopp_snipe_base`)
    - *Ngoại hình 3D:* Ngoại hình Tân Thế Giới quần yếm xanh rêu, kính ngắm tròng vàng trên trán và giàn ná Kabuto.
  - **Bậc 1 · Haki Quan Sát Thần Nhãn** (`usopp_snipe_awakened`) — Thẻ thức tỉnh: `formcard_usopp_snipe_awakened` (Hạng **B** · Nhìn Xuyên Vạn Dặm & Hắc Kabuto Impact Wolf)
    - *Ngoại hình 3D:* Kích hoạt **Haki Quan Sát God Usopp**: tỏa hào quang vàng kim – cam rực (`#facc15` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `usopp_snipe_base` (*God Usopp · Pop Green Sniper*, cao mục tiêu `3.16m`, viền `#22c55e`): `/models/heroes/usopp_snipe.glb` — **Có sẵn**
  - Slot `usopp_snipe_awakened` (*God Usopp · Observation Haki*, cao mục tiêu `3.22m`, viền `#84cc16`): `/models/heroes/usopp_snipe.glb` — **Có sẵn**

---

<a id="chopper-monster"></a>
### 15. Tony Tony Chopper (`chopper_monster`)

- **Danh hiệu:** Bác Sĩ Tuần Lộc · Kung-Fu, Horn/Guard & Monster Point Bạo Chúa
- **Hạng (Tier):** `A` · **Truy nã:** 1.000 Berry · **Lối chơi:** Đa Hình Rumble Ball · Hóa Khổng Lồ Monster Point
- **Thông số nền:** HP `1130` · Công `114` · Thủ `21%` · Tốc chạy `1.12` · Chí mạng `21%` (×`1.76`) · Nội tại: *Xung Lực Rumble Ball Bạo Chúa*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.78` · `heightScale: 0.88` · `shoulderScale: 1.04` · `limbRadiusScale: 1.08` · `legRatio: 0.86`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình tuần lộc nhỏ gọn sau Time-Skip (`bodyScale: 0.78`, `heightScale: 0.88`, `shoulderScale: 1.04`, `limbRadiusScale: 1.08`, `legRatio: 0.86`). Lông nâu ấm (`#c08457`), sừng tuần lộc nâu sẫm (`#78350f`) mọc hai bên mũ.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `usopp_snipe`, kiểu tóc `whitebeard_quake` (phối màu tóc `#78350f`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Đội chiếc **mũ chóp cao màu hồng phấn (`#f472b6`)** có dấu **chữ X trắng** phía trước cùng cặp sừng tuần lộc 3D phân nhánh. Trang phục phối đỏ hồng – xanh dương – hồng nhạt (`#e11d48` / `#0284c7` / `#f9a8d4`), tay chân trần lộ lông nâu (khác với bản Pre-TS ở tông mũ hồng sáng và phối quần xanh dương).
- **Vũ khí & Đạo cụ chính (`propStyle: karate_tide`):** Song quyền xoáy nước Karate Người Cá (hình nón dòng chảy xanh dương `#0284c7`, 2 vòng nước & bọt trắng + 6 giọt nước bay quanh cả hai tay).
- **Thông số quần áo 3D:** Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Độ lộ da: hở bắp tay, hở cẳng tay, chân trần.
- **Bảng màu mặc định:** Da `#c08457` · Tóc `#78350f` · Trang phục chính `#e11d48` · Trang phục phụ `#0284c7` · Điểm nhấn `#f9a8d4` · Aura ngoài `#f43f5e` · Lõi Aura `#fbcfe8` · Sét Haki `#fb7185`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Horn/Guard Point -> Monster Point Bạo Chúa Khổng Lồ
- **Bộ chiêu thức đặc trưng:** EX: *Kung-Fu Jugon Flurry EX* · Super 1: *Kokutei Cross (Cloven Rose)* · Super 2: *Horn Point: Roseo Colonnade* · Ultimate: **Monster Point: Bạo Chúa Nghiền Nát**

  - **Bậc 0 · Kung-Fu & Heavy Point** (`chopper_kungfu_heavy`)
    - *Ngoại hình 3D:* Dạng Kung Fu & Heavy Point Tân Thế Giới với mũ hồng phấn chữ X trắng và sừng nâu.
  - **Bậc 1 · Horn & Guard Point · Rumble Ball** (`chopper_horn_guard`) — Thẻ thức tỉnh: `formcard_chopper_horn_guard` (Hạng **A** · Cặp Sừng Tuần Lộc Đại Chiến & Cầu Lông Phòng Thủ Bật Nảy)
    - *Ngoại hình 3D:* Dạng Horn & Guard Point kích hoạt hào quang hồng anh đào (`#f43f5e` / `#fbcfe8`).
  - **Bậc 2 · Monster Point · Bạo Chúa Khổng Lồ** (`chopper_monster_point`) — Thẻ thức tỉnh: `formcard_chopper_monster_point` (Hạng **SS** · 3 Viên Rumble Ball Hóa Khổng Lồ · Kokutei Palme Chấn Động)
    - *Ngoại hình 3D:* Dạng **Monster Point Khổng Lồ** (có tệp 3D riêng `chopper_monster.glb` với chiều cao mục tiêu 3.55m) bùng nổ hào quang hoa anh đào rực sáng (`#fb7185`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Chiến Giáp Võ Sĩ Chopperemon Wano** (`skin_chopper_samurai_armor` · **MYTHIC** · *Arc Wano*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Mũ Giáp Sừng Vàng Kabuto, Giáp Lụa Xanh Lá Ninja Chopperemon, Hào Quang Hoa Anh Đào Drum · Bảng màu: Chính `#15803d`, Phụ `#dc2626`, Nhấn `#facc15`, Aura `#f43f5e`/`#fce7f3` · Giá/Nguồn: 1.380 Kim Cương · Model: `/models/outfits/chopper_samurai_armor.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `wano_kimono`)*.
  - **Bác Sĩ Tương Lai Phi Hành Gia Egghead** (`skin_chopper_egghead_astro` · **EPIC** · *Đảo Egghead*): Dùng bộ 3D Kit `egghead_future` · Mảnh trang phục: Mũ Bảo Hộ Sừng Holo Hồng, Áo Khoác Phòng Thí Nghiệm Vegapunk, Ba Lô Y Tế Phản Lực · Bảng màu: Chính `#ec4899`, Phụ `#f8fafc`, Nhấn `#38bdf8`, Aura `#38bdf8`/`#fce7f3` · Giá/Nguồn: 18.000 Vàng / 560 Kim Cương · Model: `/models/outfits/chopper_egghead_astro.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `egghead_future`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `chopper_kungfu_heavy` (*Chopper · Kung-Fu & Heavy Point*, cao mục tiêu `2.35m`, viền `#f472b6`): `/models/heroes/chopper_base.glb` — **Có sẵn**
  - Slot `chopper_horn_guard` (*Chopper · Horn & Guard Point*, cao mục tiêu `2.85m`, viền `#f472b6`): `/models/heroes/chopper_base.glb` — **Có sẵn**
  - Slot `chopper_monster_point` (*Chopper · Monster Point Bạo Chúa*, cao mục tiêu `5.6m`, viền `#dc2626`): `/models/heroes/chopper_monster.glb` — **Có sẵn**

---

<a id="robin-bloom"></a>
### 16. Nico Robin (`robin_bloom`)

- **Danh hiệu:** Đứa Con Của Quỷ · Demonio Fleur
- **Hạng (Tier):** `B` · **Truy nã:** 930.000.000 Berry · **Lối chơi:** Khống Chế Vùng Rộng · Bẻ Khóa Ác Quỷ
- **Thông số nền:** HP `1030` · Công `112` · Thủ `16%` · Tốc chạy `1.08` · Chí mạng `23%` (×`1.76`) · Nội tại: *Khóa Khớp Hoa Quỷ*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nữ thon gọn, eo nhỏ, chân dài · `bodyScale: 0.96` · `heightScale: 1` · `shoulderScale: 0.84` · `limbRadiusScale: 0.78` · `legRatio: 1.1`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Dáng nữ cao ráo, eo thon, chân siêu dài (`bodyType: female`, `heightScale: 1.0`, `shoulderScale: 0.84`, `limbRadiusScale: 0.78`, `legRatio: 1.10`). Da sáng mịn (`#f3ccb4`), tóc đen dài thẳng óng mượt (`robin_straight_long`, `#0f172a`), mắt to xanh lam ngọc (`#06b6d4`), lông mày thanh tú, má ửng hồng.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `robin_straight_long` (Tóc đen dài thẳng mượt) · Dáng mắt `large_anime` (tròng `#06b6d4`) · Chân mày `delicate` · Miệng `smirk` · Đặc điểm thêm: má ửng hồng.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo ôm cổ chữ V sâu màu tím đậm (`floral_violet`, `#3b0764` / `#581c87`) thêu 4 bông hoa hồng phấn nhụy vàng và viền eo vàng; áo khoác ôm (`fitted`) tím đậm; **váy dài xẻ tà cao** (`long_slit_dress`) để lộ chân thon dài mang bốt mũi nhọn. Trên trán cài **kính râm tròng tím** (`forehead_shades`, `#581c87`), sau lưng bung **đôi cánh Demonio Fleur** (`demonio_wings`).
- **Vũ khí & Đạo cụ chính (`propStyle: demonio_wings`):** Đôi cánh 8 lông (4 mỗi bên) mở sau lưng phối theo tông màu trang phục nhân vật.
- **Thông số quần áo 3D:** Họa tiết thân `floral_violet` · Kiểu áo khoác `fitted` · Kiểu váy/quần rộng `long_slit_dress` · Phụ kiện 3D: `forehead_shades`.
- **Bảng màu mặc định:** Da `#f3ccb4` · Tóc `#0f172a` · Trang phục chính `#581c87` · Trang phục phụ `#1e1b4b` · Điểm nhấn `#ec4899` · Aura ngoài `#9333ea` · Lõi Aura `#f5d0fe` · Sét Haki `#c084fc`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hóa Thân Ác Quỷ Demonio
- **Bộ chiêu thức đặc trưng:** EX: *Mil Fleur: Spank Wave EX* · Super 1: *Gigantesco Mano: Twin Stomp* · Super 2: *Clutch Blossom Lock* · Ultimate: **Demonio Fleur: Grand Jacuzzi Clutch**

  - **Bậc 0 · Nico Robin (Chuẩn)** (`robin_bloom_base`)
    - *Ngoại hình 3D:* Ngoại hình Tân Thế Giới áo tím hoa hồng, váy dài xẻ tà, kính râm cài trán và cánh hoa sau lưng.
  - **Bậc 1 · Hóa Thân Ác Quỷ Demonio** (`robin_bloom_awakened`) — Thẻ thức tỉnh: `formcard_robin_bloom_awakened` (Hạng **S** · Cánh Dơi Khổng Lồ Hắc Ám · Grand Jacuzzi Clutch)
    - *Ngoại hình 3D:* Thức tỉnh **Demonio Fleur Hắc Quỷ**: tỏa hào quang tím đen – hồng phấn (`#c026d3` / `#f5d0fe`) và ánh sáng phát quang trên thân.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Robin Bikini & Kính Râm Mùa Hè Dressrosa** (`skin_robin_summer_resort` · **MYTHIC** · *Mùa Hè Dressrosa*): Dùng bộ 3D Kit `summer_beach` · Mảnh trang phục: Bikini Tím Hoa Hồng Nhiệt Đới, Khăn Sarong Biển Dressrosa, Kính Râm Thời Thượng · Bảng màu: Chính `#a21caf`, Phụ `#fdf4ff`, Nhấn `#f43f5e`, Aura `#d946ef`/`#fce7f3` · Giá/Nguồn: 1.680 Kim Cương · Model: `/models/outfits/robin_summer_resort.glb` (đã có file `.glb`).
  - **O-Robi Geisha Đảo Quỷ Wano** (`skin_robin_wano_geisha` · **LEGENDARY** · *Arc Wano*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Kimono Trắng Hoa Trà Đỏ, Quạt Giấy Nghệ Nhân, Trâm Cài Oiran Vàng · Bảng màu: Chính `#f8fafc`, Phụ `#9f1239`, Nhấn `#facc15`, Aura `#a855f7`/`#fce7f3` · Giá/Nguồn: 26.000 Vàng / 840 Kim Cương · Model: `/models/outfits/robin_wano_geisha.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `wano_kimono`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `robin_bloom_base` (*Nico Robin · Hana Hana Bloom*, cao mục tiêu `3.18m`, viền `#c084fc`): `/models/heroes/robin_bloom.glb` — **Có sẵn**
  - Slot `robin_bloom_awakened` (*Nico Robin · Demonio Fleur*, cao mục tiêu `3.35m`, viền `#e11d48`): `/models/heroes/robin_bloom.glb` — **Có sẵn**

---

<a id="franky-cyborg"></a>
### 17. Franky (`franky_cyborg`)

- **Danh hiệu:** Người Máy Cyborg · Đại Tướng Thiết Giáp
- **Hạng (Tier):** `B` · **Truy nã:** 394.000.000 Berry · **Lối chơi:** Đấu Sĩ Giáp Cứng · Pháo Laser Radical
- **Thông số nền:** HP `1180` · Công `114` · Thủ `24%` · Tốc chạy `0.96` · Chí mạng `17%` (×`1.78`) · Nội tại: *Quá Tải Cola Bùng Nổ*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.92` · `heightScale: 1.06` · `shoulderScale: 1.18` · `limbRadiusScale: 1.12` · `legRatio: 0.94`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Cyborg BF-37 đồ sộ, vai cực rộng (`bodyType: male`, `bodyScale: 1.12`, `heightScale: 1.06`, `shoulderScale: 1.18`, `limbRadiusScale: 1.12`, `legRatio: 0.94`). Da rám nắng (`#e2a47b`), tóc **pompadour xanh lơ** (`franky_pompadour`, `#38bdf8`), mắt sắc tối màu, chân mày rậm và nụ cười hào sảng.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `franky_pompadour` (Tóc Pompadour xanh da trời chải dựng đặc trưng) · Dáng mắt `sharp` (tròng `#1e293b`) · Chân mày `bushy` · Miệng `grin_teeth`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo sơ mi **Hawaii đỏ tươi mở ngực** (`cyborg_hawaiian`, `#dc2626`) in chấm sao vàng, để lộ ngực cơ bắp có các **đường ghép giáp kim loại Cyborg**; áo khoác mở rộng (`open_wide`), quần xanh dương (`#0284c7`), đai vàng (`#facc15`). Trên trán cài **kính râm đen gọng vàng**; hai cánh tay lắp **giáp cẳng tay thép xanh dương khổng lồ** (`#0284c7`) có cổ tay kim loại đen và **ngôi sao trắng 5 cánh**.
- **Vũ khí & Đạo cụ chính (`propStyle: cyborg_arms`):** Cánh tay Cyborg cỡ đại bọc giáp thép xanh dương (`#0284c7`) với viền cổ tay kim loại tối và ngôi sao trắng 5 cánh ngoài cẳng tay.
- **Thông số quần áo 3D:** Họa tiết thân `cyborg_hawaiian` · Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `cyborg_star_forearms, forehead_sunglasses`.
- **Bảng màu mặc định:** Da `#e2a47b` · Tóc `#38bdf8` · Trang phục chính `#dc2626` · Trang phục phụ `#0284c7` · Điểm nhấn `#facc15` · Aura ngoài `#06b6d4` · Lõi Aura `#fef08a` · Sét Haki `#22d3ee`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Chế Độ Đại Tướng Giáp Sắt
- **Bộ chiêu thức đặc trưng:** EX: *Strong Right Rocket Chain EX* · Super 1: *Coup de Vent Shock Cannon* · Super 2: *Weapons Left Missile Salvo* · Ultimate: **Franky Radical Beam: Hyperion**

  - **Bậc 0 · Franky (Chuẩn)** (`franky_cyborg_base`)
    - *Ngoại hình 3D:* Ngoại hình BF-37 áo Hawaii đỏ, kính râm trán và đôi cẳng tay thép xanh sao trắng.
  - **Bậc 1 · Chế Độ Đại Tướng Giáp Sắt** (`franky_cyborg_awakened`) — Thẻ thức tỉnh: `formcard_franky_cyborg_awakened` (Hạng **A** · Giáp Hợp Kim Wapometal & Đại Pháo Radical Beam)
    - *Ngoại hình 3D:* Kích hoạt **Tướng Quân Franky (General Franky)**: bùng phát hào quang laser xanh cyan – vàng điện (`#0284c7` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `franky_cyborg_base` (*Franky · Iron Pirate BF-37*, cao mục tiêu `3.58m`, viền `#38bdf8`): `/models/heroes/franky_cyborg.glb` — **Có sẵn**
  - Slot `franky_cyborg_awakened` (*Franky · General Radical Beam*, cao mục tiêu `3.72m`, viền `#facc15`): `/models/heroes/franky_cyborg.glb` — **Có sẵn**

---

<a id="brook-soul"></a>
### 18. Brook (`brook_soul`)

- **Danh hiệu:** Linh Hồn Vương · Kiếm Sĩ Băng Hồn
- **Hạng (Tier):** `B` · **Truy nã:** 383.000.000 Berry · **Lối chơi:** Kiếm Khách Tốc Độ Cực Nhanh · Băng Âm Giới
- **Thông số nền:** HP `1010` · Công `110` · Thủ `14%` · Tốc chạy `1.24` · Chí mạng `27%` (×`1.74`) · Nội tại: *Hàn Khí Âm Giới*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Bộ xương siêu gầy, chân tay dài khẳng khiu (không tai/không mi) · `bodyScale: 1.05` · `heightScale: 1.08` · `shoulderScale: 0.88` · `limbRadiusScale: 0.52` · `legRatio: 1.16`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Bộ xương siêu cao, tay chân mảnh mai khẳng khiu nhất game (`bodyType: skeleton`, `bodyScale: 1.08`, `heightScale: 1.08`, `shoulderScale: 0.88`, `limbRadiusScale: 0.52`, `legRatio: 1.16`). Xương trắng tinh (`#f8fafc`), hốc mắt đen có tia linh hồn xanh cyan (`#38bdf8`), hàm răng xương trắng bóc, đầu tóc **Afro xù tròn đen tuyền** (`brook_afro`, `#090b10`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `brook_afro` (Tóc Afro đen tuyền tròn xù cỡ lớn) · Dáng mắt `skull` (tròng `#38bdf8`) · Chân mày `none` · Miệng `skull_teeth`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Phong cách **Soul King (Vua Linh Hồn)**: bộ vest rockstar đen ôm thân (`rockstar_cravat`, `#111827`) ve áo viền vàng, yếm cổ màu chàm (`#312e81`) đính **khăn cổ xếp nếp cravat trắng viền vàng**, quần xanh đen (`#1e1b4b`), đai vàng hổ phách (`#f59e0b`). Trên đỉnh tóc Afro đội nghiêng **vương miện vàng kim Soul King**, tay phải cầm **kiếm trượng băng Soul Solid** tỏa hàn khí xanh lam.
- **Vũ khí & Đạo cụ chính (`propStyle: cane_sword_ice`):** Kiếm trượng / Đao mảnh (katana tạo hình theo tông màu điểm nhấn) bọc hiệu ứng lửa/băng/trọng lực phát sáng trên lưỡi kiếm.
- **Thông số quần áo 3D:** Họa tiết thân `rockstar_cravat` · Kiểu áo khoác `fitted` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `soul_king_crown, rockstar_scarf`.
- **Bảng màu mặc định:** Da `#f8fafc` · Tóc `#090b10` · Trang phục chính `#111827` · Trang phục phụ `#1e1b4b` · Điểm nhấn `#f59e0b` · Aura ngoài `#06b6d4` · Lõi Aura `#e0f2fe` · Sét Haki `#67e8f9`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Linh Hồn Âm Giới Băng Giá
- **Bộ chiêu thức đặc trưng:** EX: *Aubade Coup Droit Ice Thrust EX* · Super 1: *Soul Parade: Freeze Counter* · Super 2: *Swallow Banderole Blitz* · Ultimate: **Three-Verse Humming: Arrow Notch Slash**

  - **Bậc 0 · Brook (Chuẩn)** (`brook_soul_base`)
    - *Ngoại hình 3D:* Trang phục Soul King đội vương miện vàng, vest đen cravat trắng và kiếm trượng băng.
  - **Bậc 1 · Linh Hồn Âm Giới Băng Giá** (`brook_soul_awakened`) — Thẻ thức tỉnh: `formcard_brook_soul_awakened` (Hạng **A** · Triệu Hồi Linh Hồn Khổng Lồ & Kiếm Băng Soul Solid)
    - *Ngoại hình 3D:* Thức tỉnh **Linh Hồn Minh Giới (Soul Solid)**: bùng nổ hào quang u minh xanh ngọc – băng tuyết (`#06b6d4` / `#e0f2fe`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `brook_soul_base` (*Brook · Soul King*, cao mục tiêu `3.48m`, viền `#67e8f9`): `/models/heroes/brook_soul.glb` — **Có sẵn**
  - Slot `brook_soul_awakened` (*Brook · Underworld Chill*, cao mục tiêu `3.55m`, viền `#a855f7`): `/models/heroes/brook_soul.glb` — **Có sẵn**

---

<a id="jinbe-tide"></a>
### 19. Jinbe (`jinbe_tide`)

- **Danh hiệu:** Hiệp Sĩ Biển Khơi · Đại Võ Sư Người Cá
- **Hạng (Tier):** `S` · **Truy nã:** 1.100.000.000 Berry · **Lối chơi:** Karate Người Cá · Phản Đòn Phá Giáp
- **Thông số nền:** HP `1210` · Công `116` · Thủ `26%` · Tốc chạy `0.98` · Chí mạng `18%` (×`1.75`) · Nội tại: *Nội Kình Thủy Triều*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Người Cá vạm vỡ, cổ dày, vai rộng · `bodyScale: 0.9` · `heightScale: 1.04` · `shoulderScale: 1.14` · `limbRadiusScale: 1.12` · `legRatio: 0.92`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Người Cá Cá Mập Voi cực kỳ vạm vỡ, cổ dày, vai rộng, chân ngắn chắc khỏe (`bodyType: fishman`, `bodyScale: 1.16`, `heightScale: 1.04`, `shoulderScale: 1.14`, `limbRadiusScale: 1.12`, `legRatio: 0.92`). Da xanh dương đặc trưng (`#3b6fd8`), tóc đen búi đỉnh đầu **Chonmage** (`jinbe_chonmage`, `#0f172a`). Khuôn mặt sắc lạnh mắt vàng hổ phách (`#d97706`), **chân mày xoắn ốc rậm**, râu quai nón & râu cằm đen, 3 cặp **khe mang cá 3D** hai bên cổ hàm và **2 răng nanh hàm dưới** nhô lên.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `jinbe_chonmage` (Tóc đen búi đỉnh đầu kiểu Samurai Chonmage) · Dáng mắt `sharp` (tròng `#d97706`) · Chân mày `coiled` · Miệng `tusks` · Đặc điểm thêm: râu `jinbe_chin`, khe mang cá.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo **Kimono cam-vàng họa tiết sóng biển xanh dương** (`kimono_waves`, `#f97316` / `#ea580c` / `#0284c7`) viền cổ xanh đen, mở chữ V giữa ngực để lộ da xanh dương cùng **hình xăm Mặt Trời đỏ của Băng Hải Tặc Mặt Trời** ngay giữa ngực. Thắt lưng đai Obi đen viền vàng (`#1e293b` / `#facc15`), quần rộng kiểu `kimono_hakama`. Hai tay quấn **vòng xoáy nước Karate Người Cá** với nón nước xanh và các giọt bọt biển xoay quanh.
- **Vũ khí & Đạo cụ chính (`propStyle: karate_tide`):** Song quyền xoáy nước Karate Người Cá (hình nón dòng chảy xanh dương `#0284c7`, 2 vòng nước & bọt trắng + 6 giọt nước bay quanh cả hai tay).
- **Thông số quần áo 3D:** Họa tiết thân `kimono_waves` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `kimono_hakama` · Phụ kiện 3D: `gill_ridges, lower_tusks, karate_water_vortex`.
- **Bảng màu mặc định:** Da `#3b6fd8` · Tóc `#0f172a` · Trang phục chính `#ea580c` · Trang phục phụ `#1e293b` · Điểm nhấn `#facc15` · Aura ngoài `#0284c7` · Lõi Aura `#bae6fd` · Sét Haki `#38bdf8`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Lục Hải Đại Võ Sư
- **Bộ chiêu thức đặc trưng:** EX: *Five Thousand Brick Fist EX* · Super 1: *Uchimizu Ocean Spear* · Super 2: *Samehada Palm Shockwave* · Ultimate: **Demon Brick Fist: Abyssal Whirlpool**

  - **Bậc 0 · Jinbe (Chuẩn)** (`jinbe_tide_base`)
    - *Ngoại hình 3D:* Ngoại hình Hiệp Sĩ Biển Cả mặc Kimono cam sóng xanh, lộ biểu tượng Mặt Trời đỏ trên ngực và song quyền xoáy nước.
  - **Bậc 1 · Lục Hải Đại Võ Sư** (`jinbe_tide_awakened`) — Thẻ thức tỉnh: `formcard_jinbe_tide_awakened` (Hạng **SS** · Haki Vũ Trang Toàn Thân & Quỷ Ngư Ngũ Thiên Ngõa Quyền)
    - *Ngoại hình 3D:* Kích hoạt **Ngư Nhân Không Thủ Đạo Cực Đại**: bùng phát hào quang hải lưu xanh dương – trắng bọt (`#0284c7` / `#bae6fd`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `jinbe_tide_base` (*Jinbe · Knight of the Sea*, cao mục tiêu `3.52m`, viền `#0ea5e9`): `/models/heroes/jinbe_tide.glb` — **Có sẵn**
  - Slot `jinbe_tide_awakened` (*Jinbe · Demon Brick Fist*, cao mục tiêu `3.6m`, viền `#38bdf8`): `/models/heroes/jinbe_tide.glb` — **Có sẵn**

---

## Nhóm 3 · Thất Vũ Hải, Siêu Tân Tinh, Chỉ Huy & Phản Diện Nổi Bật (9 nhân vật)

<a id="boa-empress"></a>
### 20. Boa Hancock (`boa_empress`)

- **Danh hiệu:** Nữ Hoàng Hải Tặc · Mero Mero Hóa Đá
- **Hạng (Tier):** `S` · **Truy nã:** 1.659.000.000 Berry · **Lối chơi:** Cước Pháp Hóa Đá · Khống Chế Chí Mạng
- **Thông số nền:** HP `1060` · Công `120` · Thủ `17%` · Tốc chạy `1.16` · Chí mạng `26%` (×`1.82`) · Nội tại: *Hóa Đá Mê Hoặc*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nữ thon gọn, eo nhỏ, chân dài · `bodyScale: 0.99` · `heightScale: 1.02` · `shoulderScale: 0.84` · `limbRadiusScale: 0.78` · `legRatio: 1.12`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Dáng nữ cao sang quyến rũ, chân siêu dài (`bodyType: female`, `bodyScale: 1.01`, `heightScale: 1.02`, `shoulderScale: 0.84`, `limbRadiusScale: 0.78`, `legRatio: 1.12`). Da trắng sứ (`#fae0d2`), tóc đen dài óng ả cắt kiểu công chúa Nhật **Hime-cut** (`boa_hime_long`, `#090b10`). Mắt anime to màu xanh lam đậm (`#2563eb`), lông mày thanh mảnh, tô son đỏ quý phái và biểu cảm kiêu kỳ.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `boa_hime_long` (Tóc đen dài kiểu công chúa Hime-cut) · Dáng mắt `large_anime` (tròng `#2563eb`) · Chân mày `delicate` · Miệng `smirk` · Đặc điểm thêm: son môi đậm.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo dài **Sườn Xám (Cheongsam) đỏ thẫm** (`kuja_cheongsam`, `#be123c`) cổ cao màu đỏ rượu (`#4c0519`) viền chỉ vàng, thêu họa tiết **rắn & ngọn lửa Kuja bằng chỉ vàng kim** hai bên thân, đai eo vàng (`#fbbf24`), **váy dài xẻ tà cao** (`long_slit_dress`) để lộ đôi chân thon dài mang giày cao gót/bốt mũi nhọn. Hai tai đeo **khuyên tai vòng vàng hình rắn**, sau lưng khoác **áo choàng dài Nữ Hoàng đỏ thẫm viền hồng-đỏ** (`#7f1d1d` / `#f43f5e`).
- **Vũ khí & Đạo cụ chính (`propStyle: empress_cape`):** Áo choàng dài Nữ Hoàng màu đỏ thẫm viền hồng-đỏ (`#7f1d1d` / `#f43f5e`) phủ lưng.
- **Thông số quần áo 3D:** Họa tiết thân `kuja_cheongsam` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `long_slit_dress` · Phụ kiện 3D: `snake_earrings, empress_flowing_cape`.
- **Bảng màu mặc định:** Da `#fae0d2` · Tóc `#090b10` · Trang phục chính `#be123c` · Trang phục phụ `#4c0519` · Điểm nhấn `#fbbf24` · Aura ngoài `#f43f5e` · Lõi Aura `#fbcfe8` · Sét Haki `#fb7185`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Bá Vương Nữ Đế Kuja
- **Bộ chiêu thức đặc trưng:** EX: *Slave Arrow Volley EX* · Super 1: *Mero Mero Petrify Beam* · Super 2: *Pistol Kiss Teleport Kick* · Ultimate: **Perfume Femur: Sovereign Stone Shatter**

  - **Bậc 0 · Boa Hancock (Chuẩn)** (`boa_empress_base`)
    - *Ngoại hình 3D:* Nữ Hoàng Hải Tặc trong bộ Sườn Xám đỏ thẫm Kuja, khuyên tai rắn vàng và áo choàng đỏ.
  - **Bậc 1 · Bá Vương Nữ Đế Kuja** (`boa_empress_awakened`) — Thẻ thức tỉnh: `formcard_boa_empress_awakened` (Hạng **SS** · Cước Pháp Bá Vương Hóa Đá · Perfume Femur Tuyệt Đỉnh)
    - *Ngoại hình 3D:* Trạng thái **Mero Mero Nhan Sắc Tuyệt Đối**: tỏa hào quang hồng phấn – tím mộng mơ (`#ec4899` / `#fbcfe8`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Nữ Hoàng Boa Bikini Hoàng Kim Đảo Nữ Nhi** (`skin_boa_summer_empress` · **MYTHIC** · *Amazon Lily Mùa Hè*): Dùng bộ 3D Kit `summer_beach` · Mảnh trang phục: Bikini Lụa Đỏ Viền Hoàng Kim, Khăn Choàng Voan Nữ Đế, Khuyên Tai Xà Vương Vàng · Bảng màu: Chính `#e11d48`, Phụ `#facc15`, Nhấn `#fef08a`, Aura `#f43f5e`/`#fef9c3` · Giá/Nguồn: 1.980 Kim Cương · Model: `/models/outfits/boa_summer_empress.glb` (đã có file `.glb`).
  - **Nữ Đế Boa Lễ Phục Tím Stampede** (`skin_boa_stampede_gown` · **LEGENDARY** · *Stampede*): Dùng bộ 3D Kit `emperor_gold_suit` · Mảnh trang phục: Sườn Xám Xẻ Tà Tím Thẫm, Áo Choàng Lông Trắng Kuja, Vương Miện Xà Hoàng · Bảng màu: Chính `#6b21a8`, Phụ `#f8fafc`, Nhấn `#fbbf24`, Aura `#ec4899`/`#fce7f3` · Giá/Nguồn: 32.000 Vàng / 980 Kim Cương · Model: `/models/outfits/boa_stampede_gown.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `emperor_gold_suit`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `boa_empress_base` (*Boa Hancock · Pirate Empress*, cao mục tiêu `3.2m`, viền `#f472b6`): `/models/heroes/boa_empress.glb` — **Có sẵn**
  - Slot `boa_empress_awakened` (*Boa Hancock · Perfume Femur*, cao mục tiêu `3.26m`, viền `#ec4899`): `/models/heroes/boa_empress.glb` — **Có sẵn**

---

<a id="law-surgeon"></a>
### 21. Trafalgar Law (`law_surgeon`)

- **Danh hiệu:** Bác Sĩ Tử Thần · Trái Ope Ope K-ROOM
- **Hạng (Tier):** `S` · **Truy nã:** 3.000.000.000 Berry · **Lối chơi:** Dịch Chuyển ROOM · Đâm Xuyên Nội Tạng
- **Thông số nền:** HP `1080` · Công `124` · Thủ `16%` · Tốc chạy `1.15` · Chí mạng `26%` (×`1.88`) · Nội tại: *Dao Mổ Gamma Xuyên Tâm*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1` · `heightScale: 1` · `shoulderScale: 0.98` · `limbRadiusScale: 0.94` · `legRatio: 1.04`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cao mảnh lịch lãm (`bodyType: male`, `bodyScale: 1.01`, `heightScale: 1.0`, `shoulderScale: 0.98`, `limbRadiusScale: 0.94`, `legRatio: 1.04`). Da sáng ấm (`#e2ab84`), tóc đen ngắn (`law_under_hat`, `#090b10`) lộ dưới vành mũ. Mắt sắc xám thép (`#64748b`) có **quầng thâm dưới mắt** đặc trưng, lông mày sắc, râu cằm dê đen gọn (`law_goatee`) và nụ cười lạnh lùng.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `law_under_hat` (Tóc đen ngắn gọn lộ dưới vành mũ lông) · Dáng mắt `sharp` (tròng `#64748b`) · Chân mày `fierce` · Miệng `smirk` · Đặc điểm thêm: râu `law_goatee`, quầng thâm mắt.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo choàng chiến thuật ôm dáng (`fitted`) màu **xanh đen hải quân** (`heart_coat`, `#0f172a`) viền vai và gấu áo màu vàng tươi (`#facc15`), chính giữa ngực in **biểu tượng mặt cười Băng Hải Tặc Trái Tim** nền vàng nét đen. Quần tối màu (`#1e293b`), đội **mũ lông trắng xù đốm đen Bắc Hải** (`law_spotted_hat`, 9 đốm tròn đen quanh vành). Tay phải cầm **thanh đại đao Kikoku** cỡ lớn (`nodachi_room`).
- **Vũ khí & Đạo cụ chính (`propStyle: nodachi_room`):** Đại đao Kikoku kích thước lớn (tỷ lệ 1.22×1.32×1.22) tay phải.
- **Thông số quần áo 3D:** Họa tiết thân `heart_coat` · Kiểu áo khoác `fitted` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `law_spotted_hat`.
- **Bảng màu mặc định:** Da `#e2ab84` · Tóc `#090b10` · Trang phục chính `#0f172a` · Trang phục phụ `#1e293b` · Điểm nhấn `#facc15` · Aura ngoài `#0284c7` · Lõi Aura `#e0f2fe` · Sét Haki `#38bdf8`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Thức Tỉnh Phẫu Thuật K-ROOM
- **Bộ chiêu thức đặc trưng:** EX: *ROOM: Shambles Tact Slash EX* · Super 1: *Gamma Knife Internal Rupture* · Super 2: *K-ROOM: Shock Wille Surge* · Ultimate: **Awakened K-ROOM: Puncture Wille Abyss**

  - **Bậc 0 · Trafalgar Law (Chuẩn)** (`law_surgeon_base`)
    - *Ngoại hình 3D:* Bác Sĩ Tử Thần trong áo choàng Heart Pirates đen-vàng, mũ lông đốm trắng và đại đao Kikoku.
  - **Bậc 1 · Thức Tỉnh Phẫu Thuật K-ROOM** (`law_surgeon_awakened`) — Thẻ thức tỉnh: `formcard_law_surgeon_awakened` (Hạng **SS** · Bọc Kiếm Kikoku Xuyên Thấu · Shock Wille & Puncture Wille)
    - *Ngoại hình 3D:* Thức tỉnh **K-ROOM & Puncture Wille**: bùng phát hào quang không gian xanh dương – xanh lơ (`#0284c7` / `#bae6fd`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Áo Choàng Lông Vũ Wano Law** (`skin_law_onigashima_cloak` · **LEGENDARY** · *Liên Minh Onigashima*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Áo Choàng Lông Đen Vàng Corazon, Mũ Lông Đốm Tuyết Bắc Hải, Thanh Đại Đao Kikoku Bọc ROOM · Bảng màu: Chính `#0f172a`, Phụ `#eab308`, Nhấn `#38bdf8`, Aura `#0284c7`/`#e0f2fe` · Giá/Nguồn: 34.000 Vàng / 1.120 Kim Cương · Model: `/models/outfits/law_onigashima_cloak.glb` (đã có file `.glb`).
  - **Áo Choàng Thất Vũ Hải Punk Hazard Law** (`skin_law_punk_hazard_coat` · **MYTHIC** · *Punk Hazard*): Dùng bộ 3D Kit `winter_drum` · Mảnh trang phục: Áo Dài Đen Huy Hiệu Trái Tim, Mũ Lông Trắng Tuyết Lạnh, Hào Quang Phẫu Thuật Tím Xanh · Bảng màu: Chính `#090d16`, Phụ `#1e3a8a`, Nhấn `#22d3ee`, Aura `#06b6d4`/`#f0f9ff` · Giá/Nguồn: 1.520 Kim Cương · Model: `/models/outfits/law_punk_hazard_coat.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `winter_drum`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `law_surgeon_base` (*Trafalgar Law · Surgeon of Death*, cao mục tiêu `3.22m`, viền `#38bdf8`): `/models/heroes/law_surgeon.glb` — **Có sẵn**
  - Slot `law_surgeon_awakened` (*Trafalgar Law · K-ROOM Puncture Wille*, cao mục tiêu `3.28m`, viền `#22d3ee`): `/models/heroes/law_surgeon.glb` — **Có sẵn**

---

<a id="ace-flame"></a>
### 22. Portgas D. Ace (Hỏa Quyền) (`ace_flame`)

- **Danh hiệu:** Đội Trưởng Đội 2 Râu Trắng · Hiken, Hỏa Đạt Ma & Đại Viêm Đế Entei
- **Hạng (Tier):** `SS` · **Truy nã:** 550.000.000 Berry · **Lối chơi:** Xạ Kích & Bùng Nổ Lửa Đỏ · Mặt Trời Lửa Entei
- **Thông số nền:** HP `1140` · Công `131` · Thủ `19%` · Tốc chạy `1.19` · Chí mạng `28%` (×`1.9`) · Nội tại: *Viêm Đế Bất Diệt*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: luffy` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.02` · `heightScale: 1.01` · `shoulderScale: 1.02` · `limbRadiusScale: 1.0` · `legRatio: 1.02`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình thanh niên săn chắc, cân đối (`bodyType: male`, `bodyScale: 1.02`, `heightScale: 1.01`, `shoulderScale: 1.02`, `legRatio: 1.02`). Da rám nắng (`#e0a57c`), tóc đen rẽ mái lòa xòa (`#090b10`, proxy `shanks_crimson`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `shanks_crimson`, kiểu tóc `shanks_crimson` (phối màu tóc `#090b10`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Phong cách Hỏa Quyền kinh điển: **ngực trần và tay chân trần** (`upperArmSkin`, `forearmSkin`, `bareLegs`), trang phục phối đen – cam – đỏ (`#18181b` / `#ea580c` / `#dc2626`). Cổ đeo **chuỗi vòng hạt đỏ** (`#dc2626`), trên đầu đội **mũ cao bồi màu cam rực** (`#ea580c`) quấn dải hạt đỏ quanh chóp mũ. Tay phải bùng cháy **Hỏa Quyền Hiken** dạng nón lửa cam-vàng sống động.
- **Vũ khí & Đạo cụ chính (`propStyle: magma_fist_admiral`):** Song quyền dung nham/găng giáp phát sáng (`#f97316`/`#dc2626`) viền cổ tay vàng + Áo choàng Công Lý trắng (`#f8fafc`).
- **Thông số quần áo 3D:** Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Độ lộ da: hở bắp tay, hở cẳng tay, chân trần.
- **Bảng màu mặc định:** Da `#e0a57c` · Tóc `#090b10` · Trang phục chính `#18181b` · Trang phục phụ `#ea580c` · Điểm nhấn `#dc2626` · Aura ngoài `#f97316` · Lõi Aura `#fef08a` · Sét Haki `#ef4444`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hotarubi Hỏa Đạt Ma -> Đại Viêm Đế Entei
- **Bộ chiêu thức đặc trưng:** EX: *Higan (Súng Lửa Liên Thanh) EX* · Super 1: *Hiken (Hỏa Quyền Xuyên Phá)* · Super 2: *Hotarubi: Hidaruma (Hỏa Đạt Ma)* · Ultimate: **Dai Enkai: Entei (Đại Viêm Đế Mặt Trời Lửa)**

  - **Bậc 0 · Hỏa Quyền Ace · Hiken Bùng Cháy** (`ace_flame_base`)
    - *Ngoại hình 3D:* Hỏa Quyền Ace ngực trần, mũ cao bồi cam, vòng cổ hạt đỏ và nắm đấm Hiken bốc lửa.
  - **Bậc 1 · Hotarubi · Hỏa Đạt Ma Hidaruma** (`ace_flame_hidaruma`) — Thẻ thức tỉnh: `formcard_ace_flame_hidaruma` (Hạng **SS** · Đom Đóm Lửa Vây Hãm Phát Nổ Liên Hoàn & Song Thương Shiranui)
    - *Ngoại hình 3D:* Trạng thái **Hỏa Chụ & Hỏa Diễm Đạt Ma**: tỏa hào quang lửa cam rực – vàng sáng (`#f97316` / `#fef08a`).
  - **Bậc 2 · Đại Viêm Đế · Entei Mặt Trời Lửa** (`ace_flame_entei`) — Thẻ thức tỉnh: `formcard_ace_flame_entei` (Hạng **SSS** · Ngưng Tụ Thái Dương Hỏa Cầu Khổng Lồ Đốt Cháy Cả Hòn Đảo Banaro)
    - *Ngoại hình 3D:* Trạng thái **Viêm Đế Entei Mặt Trời Đen**: bùng nổ hào quang hỏa lực đỏ thẫm – vàng rực cường độ tối đa (`#ef4444` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Hỏa Quyền Du Hiệp Nón Trúc Wano** (`skin_ace_wano_ronin` · **MYTHIC** · *Ký Ức Làng Amigasa*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Nón Trúc Đan Tay Kasa Đỏ, Áo Haori Lửa Xoáy Hiken, Vòng Cổ Hạt Đỏ & Dao Găm Hải Tặc · Bảng màu: Chính `#991b1b`, Phụ `#18181b`, Nhấn `#facc15`, Aura `#f97316`/`#fef08a` · Giá/Nguồn: 1.880 Kim Cương · Model: `/models/outfits/ace_wano_ronin.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `wano_kimono`)*.
  - **Lữ Khách Sa Mạc Áo Choàng Alabasta** (`skin_ace_alabasta_cloak` · **EPIC** · *Arc Alabasta*): Dùng bộ 3D Kit `dressrosa_gladiator` · Mảnh trang phục: Áo Choàng Trắng Chắn Bão Cát, Mũ Cao Bồi Cam Biểu Tượng Cười-Buồn, Đai Lưng Chữ A Bạc · Bảng màu: Chính `#f8fafc`, Phụ `#c2410c`, Nhấn `#fbbf24`, Aura `#ea580c`/`#fef3c7` · Giá/Nguồn: 25.000 Vàng / 790 Kim Cương · Model: `/models/outfits/ace_alabasta_cloak.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `dressrosa_gladiator`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `ace_flame_base` (*Portgas D. Ace · Hỏa Quyền Hiken*, cao mục tiêu `3.22m`, viền `#f97316`): `/models/heroes/ace_flame.glb` — **Có sẵn**
  - Slot `ace_flame_hidaruma` (*Portgas D. Ace · Hotarubi Hidaruma*, cao mục tiêu `3.22m`, viền `#f97316`): `/models/heroes/ace_flame.glb` — **Có sẵn**
  - Slot `ace_flame_entei` (*Portgas D. Ace · Dai Enkai Entei*, cao mục tiêu `3.22m`, viền `#f97316`): `/models/heroes/ace_flame.glb` — **Có sẵn**

---

<a id="marco-phoenix"></a>
### 23. Marco (`marco_phoenix`)

- **Danh hiệu:** Phượng Hoàng Lửa Xanh · Đội Trưởng Đội 1 Râu Trắng
- **Hạng (Tier):** `SS` · **Truy nã:** 1.374.000.000 Berry · **Lối chơi:** Không Chiến Bất Tử · Hồi Máu Lửa Xanh
- **Thông số nền:** HP `1150` · Công `121` · Thủ `21%` · Tốc chạy `1.24` · Chí mạng `24%` (×`1.72`) · Nội tại: *Tái Sinh Lửa Xanh Phượng Hoàng*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.02` · `heightScale: 1.01` · `shoulderScale: 1` · `limbRadiusScale: 0.96` · `legRatio: 1.03`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cao cân đối (`bodyType: male`, `bodyScale: 1.02`, `heightScale: 1.01`, `legRatio: 1.03`). Da sáng ấm (`#e8b58e`), kiểu tóc **quả dứa (pineapple) màu vàng rực** (`marco_pineapple`, `#facc15`) đặc trưng. Đôi mắt lim dim lờ đờ (`half_lidded`, `#1e293b`), lông mày mảnh, râu lún phún quanh cằm (`marco_stubble`) và nụ cười điềm tĩnh.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `marco_pineapple` (Tóc vàng dựng chỏm hình quả dứa) · Dáng mắt `half_lidded` (tròng `#1e293b`) · Chân mày `delicate` · Miệng `smirk` · Đặc điểm thêm: râu `marco_stubble`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo ghi-lê mở rộng màu **tím sẫm viền chỉ vàng** (`whitebeard_tattoo`, `#581c87` / `#facc15`), để lộ ngực trần cơ bắp in **hình xăm Biểu Tượng Băng Râu Trắng (đầu lâu chữ thập & bộ ria lưỡi liềm) màu xanh dương** ngay chính giữa ngực, cánh tay trần, đai lưng xanh dương (`#0284c7`) và quần chàm tối (`#1e1b4b`). Sau lưng bung **đôi cánh Phượng Hoàng lửa xanh ngọc – vàng sáng** (6 chùm lửa mỗi bên phấp phới) và hai tay phủ **vuốt lửa Phượng Hoàng**.
- **Vũ khí & Đạo cụ chính (`propStyle: phoenix_wings`):** Đôi cánh Phượng Hoàng lửa xanh lục lam – vàng kim (`#06b6d4` / `#38bdf8` / `#fef08a`, 6 chùm lông lửa mỗi bên có nhịp đập) + vuốt lửa ở hai tay.
- **Thông số quần áo 3D:** Họa tiết thân `whitebeard_tattoo` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `vest_lapels`.
- **Bảng màu mặc định:** Da `#e8b58e` · Tóc `#facc15` · Trang phục chính `#581c87` · Trang phục phụ `#1e1b4b` · Điểm nhấn `#38bdf8` · Aura ngoài `#06b6d4` · Lõi Aura `#fef08a` · Sét Haki `#22d3ee`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Bán Hóa Phượng Hoàng -> Bất Tử Lửa Xanh
- **Bộ chiêu thức đặc trưng:** EX: *Bluebird Phoenix Charge EX* · Super 1: *Phoenix Brand Shockwave* · Super 2: *Crane Talon Aerial Dive* · Ultimate: **Immortal Blue Phoenix: Rebirth Nova**

  - **Bậc 0 · Đội Trưởng Đội 1 · Lửa Xanh Phượng Hoàng** (`marco_phoenix_base`)
    - *Ngoại hình 3D:* Đội Trưởng Đội 1 mặc ghi-lê tím mở ngực lộ hình xăm Râu Trắng xanh dương, cánh lửa và vuốt Phượng Hoàng.
  - **Bậc 1 · Bán Hóa Phượng Hoàng · Đôi Cánh Lửa Xanh** (`marco_phoenix_hybrid`) — Thẻ thức tỉnh: `formcard_marco_phoenix_hybrid` (Hạng **SS** · Không Chiến Tốc Độ Cao · Dấu Ấn Phượng Hoàng Lửa Xanh)
    - *Ngoại hình 3D:* Dạng **Lai Phượng Hoàng Lửa Xanh**: đôi cánh đập mạnh nhanh hơn (`8.5 rad/s`), tỏa hào quang lửa hồi sinh xanh cyan – vàng nhạt (`#06b6d4` / `#fef08a`).
  - **Bậc 2 · Thần Điểu Bất Tử · Tái Sinh Lửa Xanh** (`marco_phoenix_immortal`) — Thẻ thức tỉnh: `formcard_marco_phoenix_immortal` (Hạng **SSS** · Hóa Thân Lửa Xanh Tái Sinh Toàn Diện · Rebirth Nova)
    - *Ngoại hình 3D:* Dạng **Bất Tử Thanh Diễm**: toàn thân bừng sáng hào quang xanh ngọc – trắng vàng cường độ tối đa (`2.9`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `marco_phoenix_base` (*Marco · Phoenix Commander*, cao mục tiêu `3.22m`, viền `#38bdf8`): `/models/heroes/marco_phoenix.glb` — **Có sẵn**
  - Slot `marco_phoenix_hybrid` (*Marco · Blue Flame Wings*, cao mục tiêu `3.3m`, viền `#22d3ee`): `/models/heroes/marco_phoenix.glb` — **Có sẵn**
  - Slot `marco_phoenix_immortal` (*Marco · Immortal Phoenix*, cao mục tiêu `3.38m`, viền `#fde047`): `/models/heroes/marco_phoenix.glb` — **Có sẵn**

---

<a id="katakuri-mochi"></a>
### 24. Charlotte Katakuri (`katakuri_mochi`)

- **Danh hiệu:** Tư Lệnh Ngọt Tối Cao · Thấu Thị Tương Lai, Muso Donuts & Zangiri Mochi
- **Hạng (Tier):** `SSS` · **Truy nã:** 1.057.000.000 Berry · **Lối chơi:** Kiến Văn Thấu Thị Tương Lai · Đinh Ba Mogura & Mochi Bá Vương
- **Thông số nền:** HP `1230` · Công `135` · Thủ `24%` · Tốc chạy `1.18` · Chí mạng `30%` (×`1.96`) · Nội tại: *Thấu Thị Tương Lai Bất Bại*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.09` · `heightScale: 1.08` · `shoulderScale: 1.1` · `limbRadiusScale: 1.06` · `legRatio: 1.08`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình chiến binh cực cao vạm vỡ, đôi chân siêu dài (`bodyType: male`, `bodyScale: 1.09`, `heightScale: 1.08`, `shoulderScale: 1.10`, `limbRadiusScale: 1.06`, `legRatio: 1.08`). Da rám nắng (`#dca482`), tóc gai dựng màu **đỏ rượu tía** (`#9f1239`, kiểu `doflamingo_spiky`), ánh mắt sắc lạnh (proxy `law_surgeon`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `law_surgeon`, kiểu tóc `doflamingo_string` (phối màu tóc `#9f1239`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo khoác biker da mở rộng màu **đen tuyền** (`#18181b`), cánh tay trần lộ cơ bắp (`upperArmSkin`, `forearmSkin`), phối phụ màu trắng (`#f8fafc`) và điểm nhấn đỏ tía (`#be123c`). Cổ và hàm quấn **khăn choàng lông trắng dày bản lớn** (`#f8fafc`) che kín phần miệng, tay phải cầm **Đinh Ba 3 mũi Mogura** dài 2.45m cán kim loại tối, chắn vàng và 3 mũi giáo thép sắc.
- **Vũ khí & Đạo cụ chính (`propStyle: bisento_quake`):** Đại đao Bisento Murakumogiri cán kim loại dài 2.7m, lưỡi thép có vầng sáng chấn động tay phải + Quả cầu Chấn Động Gura Gura 2 vòng hào quang ở tay trái + Áo choàng Thuyền Trưởng trắng phủ lưng.
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none` · Độ lộ da: hở bắp tay, hở cẳng tay.
- **Bảng màu mặc định:** Da `#dca482` · Tóc `#9f1239` · Trang phục chính `#18181b` · Trang phục phụ `#f8fafc` · Điểm nhấn `#be123c` · Aura ngoài `#e11d48` · Lõi Aura `#fce7f3` · Sét Haki `#f43f5e`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Muso Donuts -> Zangiri Mochi Bá Vương
- **Bộ chiêu thức đặc trưng:** EX: *Yanagi Mochi / Chikara Mochi EX* · Super 1: *Mogura Thrust & Yaki Mochi* · Super 2: *Muso Donuts: Song Quyền Vô Song* · Ultimate: **Zangiri Mochi: Bá Vương Nghiền Nát!**

  - **Bậc 0 · Đinh Ba Mogura & Thấu Thị Tương Lai** (`katakuri_mochi_base`)
    - *Ngoại hình 3D:* Tư Lệnh Ngọt áo da biker đen, tóc đỏ tía, khăn lông trắng che miệng và Đinh Ba Mogura.
  - **Bậc 1 · Thức Tỉnh Mochi · Muso Donuts Vô Song** (`katakuri_mochi_donuts`) — Thẻ thức tỉnh: `formcard_katakuri_mochi_donuts` (Hạng **SSS** · Đồng Hóa Đấu Trường Thành Mochi & Cổng Nắm Đấm Haki Khổng Lồ)
    - *Ngoại hình 3D:* Thức tỉnh **Muso Donuts Vô Song**: tỏa hào quang Mochi đỏ hồng – trắng phấn (`#e11d48` / `#fce7f3`).
  - **Bậc 2 · Zangiri Mochi · Haki Bá Vương Bất Bại** (`katakuri_mochi_zangiri`) — Thẻ thức tỉnh: `formcard_katakuri_mochi_zangiri` (Hạng **SSS+** · Bánh Xe Gai Mochi Bọc Haki Bá Vương Đỏ-Đen Nghiền Nát Tất Cả)
    - *Ngoại hình 3D:* **Zangiri Mochi Bá Vương**: bùng nổ hào quang Haki Bá Vương đỏ rực (`#f43f5e`) cường độ cực đại.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Chiến Thần Da Thuộc Gai Tím Bá Vương** (`skin_katakuri_crimson_biker` · **MYTHIC** · *Thế Giới Gương*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Giáp Vai Đinh Nhọn Hắc Kim, Hình Xăm Cánh Dơi Đỏ Lộ Ngực, Đinh Ba Mogura Quấn Haki Đỏ-Đen · Bảng màu: Chính `#090b10`, Phụ `#881337`, Nhấn `#f43f5e`, Aura `#e11d48`/`#fce7f3` · Giá/Nguồn: 1.880 Kim Cương · Model: `/models/outfits/katakuri_crimson_biker.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `conqueror_cape`)*.
  - **Tư Lệnh Tiệc Trà Khăn Lông Trắng** (`skin_katakuri_tea_party` · **EPIC** · *Whole Cake Island*): Dùng bộ 3D Kit `whole_cake_tux` · Mảnh trang phục: Khăn Choàng Lông Trắng Che Miệng, Găng Tay Da Tư Lệnh Ngọt, Ủng Chiến Binh Cựa Sắt · Bảng màu: Chính `#3b0764`, Phụ `#f8fafc`, Nhấn `#ec4899`, Aura `#db2777`/`#fdf2f8` · Giá/Nguồn: 26.000 Vàng / 820 Kim Cương · Model: `/models/outfits/katakuri_tea_party.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `whole_cake_tux`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `katakuri_mochi_base` (*Charlotte Katakuri · Đinh Ba Mogura*, cao mục tiêu `4.05m`, viền `#ec4899`): `/models/heroes/katakuri_mochi.glb` — **Có sẵn**
  - Slot `katakuri_mochi_donuts` (*Charlotte Katakuri · Muso Donuts Thức Tỉnh*, cao mục tiêu `4.05m`, viền `#ec4899`): `/models/heroes/katakuri_mochi.glb` — **Có sẵn**
  - Slot `katakuri_mochi_zangiri` (*Charlotte Katakuri · Zangiri Mochi Bá Vương*, cao mục tiêu `4.05m`, viền `#ec4899`): `/models/heroes/katakuri_mochi.glb` — **Có sẵn**

---

<a id="doflamingo-string"></a>
### 25. Donquixote Doflamingo (`doflamingo_string`)

- **Danh hiệu:** Thiên Dạ Xoa · Vua Ngầm Dressrosa (Ito Ito)
- **Hạng (Tier):** `SS` · **Truy nã:** 340.000.000 Berry · **Lối chơi:** Sát Thủ Chí Mạng Tơ Sắc · Khống Chế Lồng Chim
- **Thông số nền:** HP `1100` · Công `126` · Thủ `17%` · Tốc chạy `1.2` · Chí mạng `31%` (×`1.88`) · Nội tại: *Tơ Cắt Huyết Mạch*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.07` · `heightScale: 1.06` · `shoulderScale: 1.02` · `limbRadiusScale: 0.96` · `legRatio: 1.08`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình siêu cao thanh mảnh kiểu quý tộc ác nhân (`bodyType: male`, `bodyScale: 1.1`, `heightScale: 1.06`, `shoulderScale: 1.02`, `legRatio: 1.08`). Da rám nắng (`#e6af8a`), tóc vàng sáng dựng gai sắc (`doflamingo_spiky`, `#fde047`). Mắt sắc đỏ (`#dc2626`) ẩn sau **cặp kính râm góc nhọn màu hồng đỏ gọng trắng** (`doffy_angular_shades`, `#f43f5e`), nụ cười nhe răng ngạo mạn.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `doflamingo_spiky` (Tóc vàng dựng gai sắc cạnh) · Dáng mắt `sharp` (tròng `#dc2626`) · Chân mày `fierce` · Miệng `grin_teeth`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo sơ mi trắng kẻ sọc mở cúc (`open_white_shirt`, `#f8fafc`) lộ ngực cơ bắp, đai lưng hồng sen đậm (`#be185d`), quần tối (`#18181b`). Khoác ngoài chiếc **áo choàng lông hồng hạc phồng lớn** (`feather_strings`, 16 chùm lông `#f472b6` / `#be185d`) rủ dài sau lưng. Hai bàn tay bắn ra **quạt 5 sợi tơ Ito Ito phát sáng hồng phấn** (`#f9a8d4`).
- **Vũ khí & Đạo cụ chính (`propStyle: feather_strings`):** Áo choàng lông hồng hạc phồng 16 cụm (`#f472b6` / `#be185d`) + quạt 5 sợi tơ Ito Ito phát sáng hồng phấn (`#f9a8d4`) ở hai tay.
- **Thông số quần áo 3D:** Họa tiết thân `open_white_shirt` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `doffy_angular_shades`.
- **Bảng màu mặc định:** Da `#e6af8a` · Tóc `#fde047` · Trang phục chính `#db2777` · Trang phục phụ `#18181b` · Điểm nhấn `#f9a8d4` · Aura ngoài `#ec4899` · Lõi Aura `#ffffff` · Sét Haki `#f472b6`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Lồng Chim Tử Thần -> Thức Tỉnh 16 Mũi Thần Thánh
- **Bộ chiêu thức đặc trưng:** EX: *Goshikito (Ngũ Sắc Tơ) EX* · Super 1: *Overheat Flame Whip String* · Super 2: *Athlete & Parasite Marionette* · Ultimate: **God Thread: 16 Holy Bullets Awakening**

  - **Bậc 0 · Thiên Dạ Xoa · Trái Ito Ito no Mi** (`doflamingo_string_base`)
    - *Ngoại hình 3D:* Thiên Dạ Xoa khoác áo lông hồng hạc, sơ mi trắng mở ngực, kính hồng góc nhọn và quạt tơ phát sáng hai tay.
  - **Bậc 1 · Lồng Chim Tử Thần · Torikago** (`doflamingo_string_birdcage`) — Thẻ thức tỉnh: `formcard_doflamingo_string_birdcage` (Hạng **SS** · Phân Thân Hắc Kỵ Sĩ & Lồng Tơ Khống Chế Đấu Trường)
    - *Ngoại hình 3D:* Trạng thái **Lồng Chim Hủy Diệt (Birdcage)**: áo choàng lông rung mạnh theo nhịp chiến đấu, hào quang hồng rực – hồng phấn (`#db2777` / `#fbcfe8`).
  - **Bậc 2 · Thức Tỉnh Ito Ito · 16 Mũi Thần Thánh** (`doflamingo_string_awakened`) — Thẻ thức tỉnh: `formcard_doflamingo_string_awakened` (Hạng **SSS** · Đồng Hóa Mặt Đất Thành Biển Tơ · God Thread Haki)
    - *Ngoại hình 3D:* Thức tỉnh **Thập Lục Thần Tiễn (God Thread)**: bùng phát hào quang tơ Haki hồng đỏ – tím rực cường độ cao.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `doflamingo_string_base` (*Doflamingo · Heavenly Demon*, cao mục tiêu `3.42m`, viền `#ec4899`): `/models/heroes/doflamingo_string.glb` — **Có sẵn**
  - Slot `doflamingo_string_birdcage` (*Doflamingo · Birdcage Overlord*, cao mục tiêu `3.46m`, viền `#f472b6`): `/models/heroes/doflamingo_string.glb` — **Có sẵn**
  - Slot `doflamingo_string_awakened` (*Doflamingo · Sixteen Holy Bullets*, cao mục tiêu `3.5m`, viền `#f43f5e`): `/models/heroes/doflamingo_string.glb` — **Có sẵn**

---

<a id="enel-god"></a>
### 26. Chúa Trời Enel (Skypiea) (`enel_god`)

- **Danh hiệu:** Lôi Thần Đảo Trời · El Thor, Raigo & 200 Triệu Volt Amaru
- **Hạng (Tier):** `SS` · **Truy nã:** 500.000.000 Berry · **Lối chơi:** Logia Sấm Sét Diện Rộng · Tốc Biến Mantra Toàn Sân
- **Thông số nền:** HP `1110` · Công `130` · Thủ `18%` · Tốc chạy `1.25` · Chí mạng `29%` (×`1.9`) · Nội tại: *200 Triệu Volt Thiên Phạt*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.05` · `heightScale: 1.04` · `shoulderScale: 1.04` · `limbRadiusScale: 1.0` · `legRatio: 1.04`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cao lớn vạm vỡ (`bodyType: male`, `bodyScale: 1.05`, `heightScale: 1.04`, `shoulderScale: 1.04`, `legRatio: 1.04`). Da sáng rám nắng (`#e6b692`), đầu quấn khăn trùm trắng ôm sát (dùng kiểu `whitebeard_bandana_tufts` màu trắng `#f8fafc`), khuôn mặt kiêu ngạo sắc bén (proxy `doflamingo_string`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `doflamingo_string`, kiểu tóc `whitebeard_quake` (phối màu tóc `#f8fafc`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Ngực trần và cánh tay trần (`upperArmSkin`, `forearmSkin`), mặc **quần thụng kiểu Hakama màu trắng – cam** (`#f8fafc` / `#ea580c`) thắt đai vàng (`#facc15`). Sau lưng gắn **vòng tròn vàng Raijin đính 4 chiếc Trống Lôi Thần Tomoe** màu vàng kem viền đen. Tay phải cầm **Hoàng Kim Trượng Nonosama Bo** dài 2.55m bằng vàng ròng có 2 đầu cầu vàng.
- **Vũ khí & Đạo cụ chính (`propStyle: clima_tact`):** Gậy Thời Tiết Clima-Tact thân kim loại xanh dương (`#0ea5e9`), đỉnh cầu năng lượng phát sáng + vòng vàng và chuôi cầu vàng.
- **Thông số quần áo 3D:** Kiểu áo khoác `none` · Kiểu váy/quần rộng `kimono_hakama` · Độ lộ da: hở bắp tay, hở cẳng tay.
- **Bảng màu mặc định:** Da `#e6b692` · Tóc `#f8fafc` · Trang phục chính `#f8fafc` · Trang phục phụ `#ea580c` · Điểm nhấn `#facc15` · Aura ngoài `#38bdf8` · Lõi Aura `#fef08a` · Sét Haki `#60a5fa`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Kiten & Raigo -> 200 Triệu Volt Amaru Lôi Đế
- **Bộ chiêu thức đặc trưng:** EX: *30M Volt Sango Lightning EX* · Super 1: *El Thor (Phán Quyết Của Chúa)* · Super 2: *60M Volt Julungul & Kiten* · Ultimate: **200 Triệu Volt Amaru: Đại Lôi Nghinh Raigo**

  - **Bậc 0 · Chúa Trời Skypiea · Lôi Thần El Thor** (`enel_god_base`)
    - *Ngoại hình 3D:* Chúa Trời Skypiea ngực trần, quần thụng cam-trắng, vòng 4 Trống Lôi Thần sau lưng và trượng vàng Nonosama Bo.
  - **Bậc 1 · Kiten Lôi Thú & Đảo Mây Raigo** (`enel_god_raigo`) — Thẻ thức tỉnh: `formcard_enel_god_raigo` (Hạng **SS** · 60 Triệu Volt Lôi Long Julungul & Cầu Mây Đen Xóa Sổ Skypiea)
    - *Ngoại hình 3D:* Trạng thái **Lôi Nghinh Raigo**: tỏa hào quang sấm sét xanh điện – vàng chớp (`#38bdf8` / `#fef08a`).
  - **Bậc 2 · 200 Triệu Volt Amaru · Lôi Đế Hóa Thân** (`enel_god_amaru`) — Thẻ thức tỉnh: `formcard_enel_god_amaru` (Hạng **SSS** · Hóa Thân Lôi Thần Khổng Lồ Thuần Điện Năng · Vạn Lôi Phán Quyết)
    - *Ngoại hình 3D:* **200 Triệu Vôn Lôi Thần Amaru** (`formTier >= 2`, có file 3D riêng `enel_amaru.glb`): toàn bộ làn da và thân thể hóa **điện quang xanh băng phát sáng rực** (`#e0f2fe`, bóng `#0284c7`, emissive `#38bdf8` cường độ 0.36), tỏa ánh sáng điểm sét xanh cường độ cao (`2.9`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Lôi Đế Vương Quốc Mặt Trăng Fairy Vearth** (`skin_enel_moon_emperor` · **MYTHIC** · *Fairy Vearth*): Dùng bộ 3D Kit `emperor_gold_suit` · Mảnh trang phục: Vòng Trống Lôi Thần Bạch Kim, Áo Choàng Đế Vương Mặt Trăng, Trượng Hoàng Kim Nonosama · Bảng màu: Chính `#f8fafc`, Phụ `#0284c7`, Nhấn `#facc15`, Aura `#38bdf8`/`#ffffff` · Giá/Nguồn: 1.780 Kim Cương · Model: `/models/outfits/enel_moon_emperor.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `emperor_gold_suit`)*.
  - **Chúa Trời Hoàng Kim Đền Thượng Skypiea** (`skin_enel_skypiea_gold` · **EPIC** · *Đảo Trời Skypiea*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Khăn Trùm Đầu Trắng Chúa Trời, Quần Thụng Cam Hoa Văn Shandora, Vòng Vàng Cổ Tay Đúc Nóng · Bảng màu: Chính `#f59e0b`, Phụ `#f8fafc`, Nhấn `#38bdf8`, Aura `#facc15`/`#e0f2fe` · Giá/Nguồn: 24.000 Vàng / 760 Kim Cương · Model: `/models/outfits/enel_skypiea_gold.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `conqueror_cape`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `enel_god_base` (*God Enel · Lôi Thần Skypiea*, cao mục tiêu `3.42m`, viền `#38bdf8`): `/models/heroes/enel_god.glb` — **Có sẵn**
  - Slot `enel_god_raigo` (*God Enel · Lôi Thú Kiten & Đảo Mây Raigo*, cao mục tiêu `3.42m`, viền `#38bdf8`): `/models/heroes/enel_god.glb` — **Có sẵn**
  - Slot `enel_god_amaru` (*God Enel · 200 Triệu Volt Amaru*, cao mục tiêu `5.4m`, viền `#facc15`): `/models/heroes/enel_amaru.glb` — **Có sẵn**

---

<a id="magellan-venom"></a>
### 27. Ngục Trưởng Magellan (Impel Down) (`magellan_venom`)

- **Danh hiệu:** Chúa Tể Độc Dược · Hydra Tam Đầu Độc Long & Venom Demon
- **Hạng (Tier):** `SS` · **Truy nã:** 1.150.000.000 Berry · **Lối chơi:** Khống Chế Vùng Độc · Ác Quỷ Kinjite Ăn Mòn Giáp
- **Thông số nền:** HP `1210` · Công `128` · Thủ `24%` · Tốc chạy `0.99` · Chí mạng `22%` (×`1.86`) · Nội tại: *Kịch Độc Kinjite Ăn Mòn*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1.06` · `heightScale: 1.06` · `shoulderScale: 1.12` · `limbRadiusScale: 1.08` · `legRatio: 0.95`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình khổng lồ nặng nề kiểu quỷ ngục (`bodyType: giant`, `bodyScale: 1.06`, `heightScale: 1.06`, `shoulderScale: 1.12`, `limbRadiusScale: 1.08`, `legRatio: 0.95`). Da sạm nâu tím (`#c9967a`), tóc đen ngắn (`#090b10`), khuôn mặt dữ tợn nghiêm nghị (proxy `akainu_magma`). Trên đầu mọc **cặp sừng quỷ ác ma 3D màu xanh đen** (`#1e1b4b`) có vòng sọc đỏ (`#dc2626`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `akainu_magma`, kiểu tóc `akainu_magma` (phối màu tóc `#090b10`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Quân phục Ngục Trưởng Impel Down ôm sát (`fitted`) màu **chàm đen – tím đậm** (`#1e1b4b` / `#4c1d95`) nhấn đỏ (`#dc2626`). Sau lưng bung **đôi cánh quỷ đen-tím** (`demonio_wings`), hai tay bọc **lớp găng kịch độc Venom Hydra** phát sáng tím – đỏ tươi (`#7e22ce` / `#f43f5e`) chuyển động liên tục.
- **Vũ khí & Đạo cụ chính (`propStyle: demonio_wings`):** Đôi cánh 8 lông (4 mỗi bên) mở sau lưng phối theo tông màu trang phục nhân vật.
- **Thông số quần áo 3D:** Kiểu áo khoác `fitted` · Kiểu váy/quần rộng `none`.
- **Bảng màu mặc định:** Da `#c9967a` · Tóc `#090b10` · Trang phục chính `#1e1b4b` · Trang phục phụ `#4c1d95` · Điểm nhấn `#dc2626` · Aura ngoài `#9333ea` · Lõi Aura `#f43f5e` · Sét Haki `#c026d3`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hydra Độc Long -> Venom Demon Địa Ngục
- **Bộ chiêu thức đặc trưng:** EX: *Chloro Ball Poison Volley EX* · Super 1: *Hydra: Tam Đầu Độc Long* · Super 2: *Doku Fugu & Venom Road* · Ultimate: **Venom Demon: Jigoku no Shinpan**

  - **Bậc 0 · Ngục Trưởng Impel Down · Tam Đầu Độc Long Hydra** (`magellan_venom_base`)
    - *Ngoại hình 3D:* Ngục Trưởng Impel Down quân phục chàm đen, cặp sừng quỷ sọc đỏ, cánh quỷ sau lưng và song thủ bọc độc tím.
  - **Bậc 1 · Venom Demon · Ác Quỷ Độc Tố Địa Ngục Kinjite** (`magellan_venom_demon`) — Thẻ thức tỉnh: `formcard_magellan_venom_demon` (Hạng **SSS** · Kịch Độc Đỏ Thẫm Kinjite Ăn Mòn Cả Đá Ngục Impel Down)
    - *Ngoại hình 3D:* **Độc Long Quỷ Thần Kinjite (Venom Demon)** (`formTier >= 1`, có file 3D riêng `magellan_demon.glb`): toàn bộ áo giáp và thân mình chuyển sang **lớp kịch độc đỏ máu – đỏ tía phát sáng** (`#881337` / `#9f1239`, emissive `#e11d48` cường độ 0.32), tỏa hào quang độc tím hồng chết chóc.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Diêm Vương Độc Long Kinjite Đỏ Thẫm** (`skin_magellan_crimson_warden` · **MYTHIC** · *Tầng 6 Vĩnh Ngục*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Đôi Cánh Quỷ Đỏ Rực Kinjite, Sừng Ác Ma Bọc Kịch Độc, Quân Phục Ngục Trưởng Đen Viền Vàng · Bảng màu: Chính `#7f1d1d`, Phụ `#090b10`, Nhấn `#f43f5e`, Aura `#dc2626`/`#fda4af` · Giá/Nguồn: 1.680 Kim Cương · Model: `/models/outfits/magellan_crimson_warden.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `conqueror_cape`)*.
  - **Thiết Giáp Ngục Trưởng Impel Down** (`skin_magellan_iron_warden` · **EPIC** · *Đại Ngục Impel Down*): Dùng bộ 3D Kit `marineford_war` · Mảnh trang phục: Cầu Vai Đầu Lâu Hải Quân Ngục Tối, Áo Khoác Da Chống Axit, Xiềng Xích Hải Lâu Thạch · Bảng màu: Chính `#1e1b4b`, Phụ `#581c87`, Nhấn `#c084fc`, Aura `#9333ea`/`#e9d5ff` · Giá/Nguồn: 23.000 Vàng / 720 Kim Cương · Model: `/models/outfits/magellan_iron_warden.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `marineford_war`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `magellan_venom_base` (*Magellan · Ngục Trưởng Hydra Impel Down*, cao mục tiêu `3.95m`, viền `#a855f7`): `/models/heroes/magellan_venom.glb` — **Có sẵn**
  - Slot `magellan_venom_demon` (*Magellan · Venom Demon Kinjite*, cao mục tiêu `5.3m`, viền `#e11d48`): `/models/heroes/magellan_demon.glb` — **Có sẵn**

---

<a id="smoker-white"></a>
### 28. Phó Đô Đốc Smoker (Thợ Săn Trắng) (`smoker_white`)

- **Danh hiệu:** Thợ Săn Trắng Hải Quân G-5 · Moku Moku Bạch Yên & Thập Thủ Đá Biển
- **Hạng (Tier):** `S` · **Truy nã:** 820.000.000 Berry · **Lối chơi:** Logia Khói Trắng Truy Kích · Khóa Năng Lực Bằng Đá Biển Jutte
- **Thông số nền:** HP `1170` · Công `123` · Thủ `22%` · Tốc chạy `1.16` · Chí mạng `25%` (×`1.84`) · Nội tại: *Đầu Thập Thủ Hải Lâu Thạch (Sea-Prism Jutte)*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.96` · `heightScale: 1.02` · `shoulderScale: 1.06` · `limbRadiusScale: 1.04` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình cao lớn vạm vỡ kiểu sĩ quan Hải Quân (`bodyType: male`, `bodyScale: 1.03`, `heightScale: 1.02`, `shoulderScale: 1.06`, `limbRadiusScale: 1.04`). Da rám nắng (`#dfb08c`), tóc cắt ngắn chải ngược màu **trắng bạc** (`#e2e8f0`, dùng form tóc `akainu_crop`), khuôn mặt nghiêm nghị sắc lạnh (proxy `akainu_magma`), miệng luôn ngậm **2 điếu xì gà nâu đầu đỏ rực** cùng lúc.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `akainu_magma`, kiểu tóc `akainu_magma` (phối màu tóc `#e2e8f0`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo khoác chiến đấu mở rộng (`open_wide`) màu trắng (`#f8fafc`), quần xanh ngọc đậm (`#0f766e`), điểm nhấn xám bạc (`#94a3b8`), khoác ngoài **Áo choàng Công Lý Hải Quân trắng viền xanh lá** phủ sau lưng. Tay phải cầm **Thất Xích Thập Thủ Nanashaku Jitte** dài 2.05m thân thép bạc, tay cầm nâu có móc chắn và **đầu gậy gắn Hải Lâu Thạch đen tuyền** (`#0f172a`).
- **Vũ khí & Đạo cụ chính (`propStyle: kanabo`):** Chùy sắt gai Hassaikai (Kanabo) khổng lồ tay phải (tỏa hào quang Haki tím-đen ở dạng Lai).
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none`.
- **Bảng màu mặc định:** Da `#dca480` · Tóc `#e2e8f0` · Trang phục chính `#f8fafc` · Trang phục phụ `#0f766e` · Điểm nhấn `#94a3b8` · Aura ngoài `#cbd5e1` · Lõi Aura `#ffffff` · Sét Haki `#38bdf8`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Thợ Săn Trắng -> Hóa Khói Logia Bạch Yên & Haki G-5
- **Bộ chiêu thức đặc trưng:** EX: *White Blow Smoke Fist EX* · Super 1: *White Snake Homing Pursuit* · Super 2: *Sea-Prism Jutte Haki Takedown* · Ultimate: **White Out & White Launcher Tornado!**

  - **Bậc 0 · Thợ Săn Trắng · Thập Thủ Hải Lâu Thạch** (`smoker_white_base`)
    - *Ngoại hình 3D:* Phó Đô Đốc Thợ Săn Trắng áo khoác trắng, ngậm 2 điếu xì gà và cầm Jitte Hải Lâu Thạch.
  - **Bậc 1 · Bạch Yên Logia G-5 · Haki Vũ Trang Thập Thủ** (`smoker_white_logia`) — Thẻ thức tỉnh: `formcard_smoker_white_logia` (Hạng **SS** · Hóa Khói Trắng Toàn Thân · White Out & Hải Lâu Thạch Khóa Cứng)
    - *Ngoại hình 3D:* Hóa thân **Moku Moku Khói Trắng Logia**: tỏa luồng khói hào quang xám bạc – trắng tinh (`#94a3b8` / `#f8fafc`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `smoker_white_base` (*Smoker · Thợ Săn Trắng Hải Quân*, cao mục tiêu `3.35m`, viền `#cbd5e1`): `/models/heroes/smoker_white.glb` — **Có sẵn**
  - Slot `smoker_white_logia` (*Smoker · Thức Tỉnh Khói Trắng Moku Moku*, cao mục tiêu `3.65m`, viền `#f8fafc`): `/models/heroes/smoker_logia.glb` — **Có sẵn**
  - Slot `smoker_white_awakened` (*Smoker · Thức Tỉnh Khói Trắng Moku Moku*, cao mục tiêu `3.65m`, viền `#f8fafc`): `/models/heroes/smoker_logia.glb` — **Có sẵn**

---

## Nhóm 4 · Hải Quân — Đô Đốc & Anh Hùng Huyền Thoại (6 nhân vật)

<a id="kizaru-light"></a>
### 29. Kizaru (Borsalino) (`kizaru_light`)

- **Danh hiệu:** Đô Đốc Ánh Sáng · Trái Pika Pika no Mi
- **Hạng (Tier):** `SS` · **Truy nã:** 3.000.000.000 Berry · **Lối chơi:** Tốc Độ Ánh Sáng · Mưa Laser Chí Mạng
- **Thông số nền:** HP `1120` · Công `125` · Thủ `18%` · Tốc chạy `1.26` · Chí mạng `28%` (×`1.84`) · Nội tại: *Phản Xạ Quang Tốc*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.07` · `heightScale: 1.06` · `shoulderScale: 1` · `limbRadiusScale: 0.96` · `legRatio: 1.08`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Đô Đốc cao gầy, chân dài (`bodyType: male`, `bodyScale: 1.08`, `heightScale: 1.06`, `legRatio: 1.08`). Da rám nắng (`#dca078`), tóc đen ngắn uốn gợn (`kizaru_wavy_short`, `#171717`). Khuôn mặt mắt lim dim (`half_lidded`), râu lún phún quanh miệng (`kizaru_stubble`), nụ cười nhếch mép thản nhiên, đeo **kính râm hổ phách màu vàng trong** (`kizaru_amber_shades`, `#facc15`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `kizaru_wavy_short` (Tóc đen ngắn uốn gợn cổ điển) · Dáng mắt `half_lidded` (tròng `#451a03`) · Chân mày `delicate` · Miệng `smirk` · Đặc điểm thêm: râu `kizaru_stubble`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Bộ **vest Đô Đốc 2 hàng cúc kẻ sọc vàng nghệ** (`pinstripe_yellow`, `#eab308` kẻ sọc nâu `#713f12`), bên trong áo sơ mi xanh lục đậm (`#14532d`), cà vạt trắng và 4 cúc vàng đôi. Khoác ngoài **Áo choàng Công Lý trắng** (`#f8fafc`), tay phải cầm **Thanh Kiếm Ánh Sáng Ama no Murakumo** rực hào quang vàng kim.
- **Vũ khí & Đạo cụ chính (`propStyle: light_sword_admiral`):** Kiếm ánh sáng Ama no Murakumo phát sáng vàng kim tay phải + Áo choàng Công Lý trắng (`#f8fafc`) khoác vai.
- **Thông số quần áo 3D:** Họa tiết thân `pinstripe_yellow` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `kizaru_amber_shades`.
- **Bảng màu mặc định:** Da `#dca078` · Tóc `#171717` · Trang phục chính `#eab308` · Trang phục phụ `#713f12` · Điểm nhấn `#f8fafc` · Aura ngoài `#facc15` · Lõi Aura `#ffffff` · Sét Haki `#fde047`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Thức Tỉnh Quang Tốc Cực Đại
- **Bộ chiêu thức đặc trưng:** EX: *Yata no Kagami Light Warp EX* · Super 1: *Ama no Murakumo Photon Slash* · Super 2: *Light-Speed Kick: Horizon* · Ultimate: **Yasakani no Magatama: Golden Starfall**

  - **Bậc 0 · Kizaru (Borsalino) (Chuẩn)** (`kizaru_light_base`)
    - *Ngoại hình 3D:* Đô Đốc Khỉ Vàng vest kẻ sọc vàng, kính râm hổ phách, áo choàng trắng và kiếm ánh sáng.
  - **Bậc 1 · Thức Tỉnh Quang Tốc Cực Đại** (`kizaru_light_awakened`) — Thẻ thức tỉnh: `formcard_kizaru_light_awakened` (Hạng **SSS** · Phân Thân Ánh Sáng & Mưa Ngọc Yasakani no Magatama)
    - *Ngoại hình 3D:* Trạng thái **Quang Tốc Bát Xích Quỳnh Câu Ngọc**: bùng phát hào quang ánh sáng vàng chói – trắng tinh (`#facc15` / `#ffffff`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `kizaru_light_base` (*Admiral Kizaru · Pika Pika Light*, cao mục tiêu `3.42m`, viền `#fde047`): `/models/heroes/kizaru_light.glb` — **Có sẵn**
  - Slot `kizaru_light_awakened` (*Admiral Kizaru · Yasakani Sacred Jewel*, cao mục tiêu `3.48m`, viền `#facc15`): `/models/heroes/kizaru_light.glb` — **Có sẵn**

---

<a id="akainu-magma"></a>
### 30. Akainu (Sakazuki) (`akainu_magma`)

- **Danh hiệu:** Thủy Sư Đô Đốc · Dung Nham Tuyệt Đối
- **Hạng (Tier):** `SS` · **Truy nã:** 5.000.000.000 Berry · **Lối chơi:** Sát Thương Thiêu Đốt Khủng · Phun Trào Núi Lửa
- **Thông số nền:** HP `1200` · Công `134` · Thủ `24%` · Tốc chạy `1` · Chí mạng `22%` (×`1.92`) · Nội tại: *Dung Nham Minh Cẩu*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.94` · `heightScale: 1.03` · `shoulderScale: 1.08` · `limbRadiusScale: 1.04` · `legRatio: 1`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Thủy Sư Đô Đốc vạm vỡ, vai rộng cơ bắp (`bodyType: male`, `bodyScale: 1.1`, `heightScale: 1.03`, `shoulderScale: 1.08`, `limbRadiusScale: 1.04`). Da sạm cứng rắn (`#d2916c`), tóc đen cắt ngắn gọn (`akainu_crop`, `#111827`). Ánh mắt sắc đỏ sẫm (`#7f1d1d`), chân mày cau dữ và biểu cảm nghiêm nghị gầm gừ (`scowl`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `akainu_crop` (Tóc ngắn gọn chải sát (đội mũ/cắt cua)) · Dáng mắt `sharp` (tròng `#7f1d1d`) · Chân mày `fierce` · Miệng `scowl`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Bộ **vest 2 hàng cúc kẻ sọc đỏ thẫm** (`pinstripe_crimson_rose`, `#991b1b` sọc xám đen `#1f2937`), áo sơ mi trong hồng hoa (`#f472b6`) và cà vạt đen, 4 cúc vàng. Đầu đội **mũ lưỡi trai trắng Thủy Sư Đô Đốc** vành lưỡi trai kim loại tối (`marine_fleet_cap`), khoác **Áo choàng Công Lý trắng** phủ lưng. Cả hai tay bọc **găng quyền dung nham phát sáng** viền cổ tay vàng.
- **Vũ khí & Đạo cụ chính (`propStyle: magma_fist_admiral`):** Song quyền dung nham/găng giáp phát sáng (`#f97316`/`#dc2626`) viền cổ tay vàng + Áo choàng Công Lý trắng (`#f8fafc`).
- **Thông số quần áo 3D:** Họa tiết thân `pinstripe_crimson_rose` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `marine_fleet_cap, rose_boutonniere`.
- **Bảng màu mặc định:** Da `#d2916c` · Tóc `#111827` · Trang phục chính `#991b1b` · Trang phục phụ `#1f2937` · Điểm nhấn `#f8fafc` · Aura ngoài `#dc2626` · Lõi Aura `#fbbf24` · Sét Haki `#f97316`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Địa Ngục Dung Nham Tuyệt Đối
- **Bộ chiêu thức đặc trưng:** EX: *Dai Funka Giant Magma Fist EX* · Super 1: *Inugami Guren Hound Bite* · Super 2: *Meigo Hellhound Core Rip* · Ultimate: **Ryusei Kazan: Meteor Volcano Apocalypse**

  - **Bậc 0 · Akainu (Sakazuki) (Chuẩn)** (`akainu_magma_base`)
    - *Ngoại hình 3D:* Thủy Sư Đô Đốc Chó Đỏ vest đỏ sọc, mũ trắng Hải Quân, áo choàng Công Lý và song quyền dung nham.
  - **Bậc 1 · Địa Ngục Dung Nham Tuyệt Đối** (`akainu_magma_awakened`) — Thẻ thức tỉnh: `formcard_akainu_magma_awakened` (Hạng **SSS** · Thủy Sư Đô Đốc Hoá Dung Nham Tuyệt Đối · Ryusei Kazan)
    - *Ngoại hình 3D:* Trạng thái **Đại Phun Trào Minh Khuyển (Meigo)**: tỏa hào quang dung nham đỏ cam – vàng rực cháy (`#ea580c` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `akainu_magma_base` (*Fleet Admiral Akainu · Magu Magma*, cao mục tiêu `3.45m`, viền `#ef4444`): `/models/heroes/akainu_magma.glb` — **Có sẵn**
  - Slot `akainu_magma_awakened` (*Fleet Admiral Akainu · Dai Funka*, cao mục tiêu `3.54m`, viền `#f97316`): `/models/heroes/akainu_magma.glb` — **Có sẵn**

---

<a id="aokiji-frost"></a>
### 31. Aokiji (Kuzan) (`aokiji_frost`)

- **Danh hiệu:** Cựu Đô Đốc Băng Giá · Kỷ Băng Hà
- **Hạng (Tier):** `SS` · **Truy nã:** 3.000.000.000 Berry · **Lối chơi:** Đóng Băng Toàn Sân · Kiếm Băng Haki
- **Thông số nền:** HP `1160` · Công `124` · Thủ `22%` · Tốc chạy `1.08` · Chí mạng `23%` (×`1.82`) · Nội tại: *Đóng Băng Tuyệt Đối*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: sanji` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.07` · `heightScale: 1.06` · `shoulderScale: 1.02` · `limbRadiusScale: 0.96` · `legRatio: 1.08`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình siêu cao thanh thoát, chân rất dài (`bodyType: male`, `bodyScale: 1.1`, `heightScale: 1.06`, `legRatio: 1.08`). Da ngăm rám nắng (`#c98a63`), tóc đen xoăn xù dựng cao (`aokiji_tall_curls`, `#090b10`). Mắt lim dim điềm tĩnh (`half_lidded`, `#334155`), râu cằm và ria nhẹ (`aokiji_beard`). Trên trán cài **băng bịt mắt ngủ màu xanh lá** (`aokiji_sleep_mask`, `#16a34a`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `aokiji_tall_curls` (Tóc đen xoăn xù dựng cao) · Dáng mắt `half_lidded` (tròng `#334155`) · Chân mày `delicate` · Miệng `smirk` · Đặc điểm thêm: râu `aokiji_beard`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Bộ **vest 2 hàng cúc kẻ sọc xanh đen hải quân** (`pinstripe_navy`, `#0f172a` sọc xanh `#1e3a8a`), áo sơ mi trắng bên trong, cà vạt xanh dương (`#0284c7`) và 4 cúc vàng. Khoác **áo choàng dài màu xanh đen** sau lưng, tay phải cầm **Đao Băng Ice Saber** tỏa sương lạnh xanh băng.
- **Vũ khí & Đạo cụ chính (`propStyle: ice_sabre_admiral`):** Đao băng Ice Saber phát sáng xanh băng tay phải + Áo choàng khoác vai màu xanh đen (`#0f172a`).
- **Thông số quần áo 3D:** Họa tiết thân `pinstripe_navy` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `aokiji_sleep_mask`.
- **Bảng màu mặc định:** Da `#c98a63` · Tóc `#090b10` · Trang phục chính `#0f172a` · Trang phục phụ `#1e3a8a` · Điểm nhấn `#e0f2fe` · Aura ngoài `#0ea5e9` · Lõi Aura `#f0f9ff` · Sét Haki `#7dd3fc`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Kỷ Băng Hà Độ Không Tuyệt Đối
- **Bộ chiêu thức đặc trưng:** EX: *Partisan Ice Javelin Volley EX* · Super 1: *Ice Glove Haki Smash* · Super 2: *Pheasant Beak Glacial Charge* · Ultimate: **Ice Age: Frozen Grand Ocean**

  - **Bậc 0 · Aokiji (Kuzan) (Chuẩn)** (`aokiji_frost_base`)
    - *Ngoại hình 3D:* Cựu Đô Đốc Gà Lôi Xanh vest xanh đen kẻ sọc, băng ngủ xanh lá trên trán, áo choàng tối và Đao Băng.
  - **Bậc 1 · Kỷ Băng Hà Độ Không Tuyệt Đối** (`aokiji_frost_awakened`) — Thẻ thức tỉnh: `formcard_aokiji_frost_awakened` (Hạng **SSS** · Đóng Băng Đại Dương & Găng Băng Haki Hắc Lôi)
    - *Ngoại hình 3D:* Trạng thái **Băng Hà Kỷ Nguyên (Ice Age)**: bùng phát hào quang hàn băng xanh lam – trắng tuyết (`#38bdf8` / `#f0f9ff`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `aokiji_frost_base` (*Kuzan Aokiji · Hie Hie Ice*, cao mục tiêu `3.4m`, viền `#38bdf8`): `/models/heroes/aokiji_frost.glb` — **Có sẵn**
  - Slot `aokiji_frost_awakened` (*Kuzan Aokiji · Ice Age Zero*, cao mục tiêu `3.46m`, viền `#7dd3fc`): `/models/heroes/aokiji_frost.glb` — **Có sẵn**

---

<a id="fujitora-gravity"></a>
### 32. Đô Đốc Fujitora (Issho) (`fujitora_gravity`)

- **Danh hiệu:** Đô Đốc Hổ Tím · Trọng Lực Đao Zushi & Thiên Thạch Tengai Shinsei
- **Hạng (Tier):** `SSS` · **Truy nã:** 3.000.000.000 Berry · **Lối chơi:** Khống Chế Trọng Trường · Triệu Hồi Vẫn Thạch Vũ Trụ
- **Thông số nền:** HP `1240` · Công `132` · Thủ `26%` · Tốc chạy `1.04` · Chí mạng `24%` (×`1.92`) · Nội tại: *Áp Lực Trọng Trường Vạn Cân*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.06` · `heightScale: 1.05` · `shoulderScale: 1.06` · `limbRadiusScale: 1.04` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Đô Đốc cao lớn chững chạc (`bodyType: male`, `bodyScale: 1.06`, `heightScale: 1.05`, `shoulderScale: 1.06`, `limbRadiusScale: 1.04`). Da rám nắng (`#d69e78`), tóc đen cắt ngắn (`#0f172a`, kiểu `akainu_crop`), đôi mắt băng che/mù không mi (`skipLashes`, mặt proxy `loki_elbaf`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `loki_elbaf`, kiểu tóc `akainu_magma` (phối màu tóc `#0f172a`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo **Yukata & quần rộng Hakama màu tím hoàng gia** (`#581c87`) mở rộng (`open_wide`), phối trắng (`#f8fafc`) và đai thắt tím nhạt (`#c084fc`), khoác ngoài **Áo choàng Công Lý Hải Quân trắng viền ánh tím** (`#f8fafc` / `#c084fc`). Tay phải cầm **Trượng Đao Trọng Lực Yakuza Kasen** bọc hào quang tím trọng trường.
- **Vũ khí & Đạo cụ chính (`propStyle: cane_sword_ice`):** Kiếm trượng / Đao mảnh (katana tạo hình theo tông màu điểm nhấn) bọc hiệu ứng lửa/băng/trọng lực phát sáng trên lưỡi kiếm.
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `kimono_hakama`.
- **Bảng màu mặc định:** Da `#d69e78` · Tóc `#0f172a` · Trang phục chính `#581c87` · Trang phục phụ `#f8fafc` · Điểm nhấn `#c084fc` · Aura ngoài `#7e22ce` · Lõi Aura `#e9d5ff` · Sét Haki `#a855f7`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Mưa Vẫn Thạch -> Thiên Thạch Vũ Trụ Tengai Shinsei
- **Bộ chiêu thức đặc trưng:** EX: *Gravito: Vòng Trọng Trường EX* · Super 1: *Juryokuto: Moko (Mãnh Hổ Trọng Lực)* · Super 2: *Mưa Vẫn Thạch Dressrosa* · Ultimate: **Thiên Thạch Vũ Trụ: Tengai Shinsei!**

  - **Bậc 0 · Đô Đốc Hổ Tím · Trọng Lực Đao Zushi** (`fujitora_gravity_base`)
    - *Ngoại hình 3D:* Đô Đốc Hổ Tím mặc Yukata tím, áo choàng Công Lý trắng và cầm Trượng Đao Trọng Lực.
  - **Bậc 1 · Mưa Vẫn Thạch · Trọng Trường Địa Ngục** (`fujitora_gravity_meteor`) — Thẻ thức tỉnh: `formcard_fujitora_gravity_meteor` (Hạng **SSS** · Kéo Hàng Loạt Vẫn Thạch Cháy Rực Giáng Xuống & Đè Nén Vạn Cân)
    - *Ngoại hình 3D:* Trạng thái **Mưa Vẫn Thạch Trọng Trường**: tỏa trường hào quang tím thẫm – tím oải hương (`#7e22ce` / `#e9d5ff`).
  - **Bậc 2 · Thiên Thạch Vũ Trụ · Tengai Shinsei** (`fujitora_gravity_cosmic`) — Thẻ thức tỉnh: `formcard_fujitora_gravity_cosmic` (Hạng **SSS+** · Nhấc Bổng Toàn Bộ Đá Vụn Đảo Dressrosa & Giáng Thiên Thạch Hủy Diệt)
    - *Ngoại hình 3D:* Trạng thái **Thiên Thạch Vũ Trụ Tengai Shinsei**: bùng phát hào quang trọng lực tím rực (`#a855f7`) cường độ cực đại.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Đại Đô Đốc Áo Choàng Tinh Vân Vũ Trụ** (`skin_fujitora_nebula_admiral` · **MYTHIC** · *Thánh Địa Mary Geoise*): Dùng bộ 3D Kit `conqueror_cape` · Mảnh trang phục: Áo Choàng Công Lý Thêu Tinh Vân, Trượng Đao Hắc Kim Yakuza, Vòng Vẫn Thạch Bay Quanh Thân · Bảng màu: Chính `#3b0764`, Phụ `#f8fafc`, Nhấn `#facc15`, Aura `#9333ea`/`#f3e8ff` · Giá/Nguồn: 1.820 Kim Cương · Model: `/models/outfits/fujitora_nebula_admiral.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `conqueror_cape`)*.
  - **Kiếm Khách Mù Lãng Tử Dressrosa** (`skin_fujitora_dressrosa_yukata` · **EPIC** · *Arc Dressrosa*): Dùng bộ 3D Kit `wano_kimono` · Mảnh trang phục: Yukata Tím Trầm Lãng Khách, Băng Cổ Tay Quấn Vải Trắng, Guốc Gỗ Geta Truyền Thống · Bảng màu: Chính `#6b21a8`, Phụ `#1e1b4b`, Nhấn `#e9d5ff`, Aura `#7e22ce`/`#f5d0fe` · Giá/Nguồn: 25.000 Vàng / 780 Kim Cương · Model: `/models/outfits/fujitora_dressrosa_yukata.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `wano_kimono`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `fujitora_gravity_base` (*Đô Đốc Fujitora · Trọng Lực Đao Zushi*, cao mục tiêu `3.55m`, viền `#a855f7`): `/models/heroes/fujitora_gravity.glb` — **Có sẵn**
  - Slot `fujitora_gravity_meteor` (*Đô Đốc Fujitora · Mưa Vẫn Thạch*, cao mục tiêu `3.55m`, viền `#a855f7`): `/models/heroes/fujitora_gravity.glb` — **Có sẵn**
  - Slot `fujitora_gravity_cosmic` (*Đô Đốc Fujitora · Tengai Shinsei*, cao mục tiêu `3.55m`, viền `#a855f7`): `/models/heroes/fujitora_gravity.glb` — **Có sẵn**

---

<a id="sengoku-buddha"></a>
### 33. Thủy Sư Đô Đốc Sengoku (`sengoku_buddha`)

- **Danh hiệu:** Phật Tổ Hải Quân · Đại Phật Hoàng Kim Daibutsu Sóng Xung Kích
- **Hạng (Tier):** `SSS+` · **Truy nã:** 3.800.000.000 Berry · **Lối chơi:** Zoan Thần Thoại Hoàng Kim · Chưởng Xung Kích Diện Rộng
- **Thông số nền:** HP `1330` · Công `139` · Thủ `29%` · Tốc chạy `1.04` · Chí mạng `24%` (×`2`) · Nội tại: *Như Lai Hoàng Kim Xung Kích*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1.05` · `heightScale: 1.04` · `shoulderScale: 1.08` · `limbRadiusScale: 1.06` · `legRatio: 0.98`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Nguyên Soái vạm vỡ uy nghiêm (`bodyType: giant`, `bodyScale: 1.05`, `heightScale: 1.04`, `shoulderScale: 1.08`, `limbRadiusScale: 1.06`, `legRatio: 0.98`). Da rám nắng (`#d9a17c`), tóc xoăn xù đen (`#111827`, kiểu `brook_afro`), khuôn mặt uy nghi râu cằm (proxy `garp_fist`).
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `garp_fist`, kiểu tóc `brook_soul` (phối màu tóc `#111827`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Quân phục Thủy Sư Đô Đốc màu **trắng tinh** (`#f8fafc`) mở rộng (`open_wide`), quần đen (`#1e293b`), đai vàng (`#f59e0b`). Vai đính **cầu vai vàng kim 3D**, lưng khoác **Áo choàng Công Lý trắng** kèm **Vòng Hào Quang Phật Pháp (Dharma Halo) bằng vàng ròng** sau lưng, hai tay đeo găng thiết giáp Haki viền vàng (`galaxy_iron_fist`).
- **Vũ khí & Đạo cụ chính (`propStyle: galaxy_iron_fist`):** Song quyền thiết giáp Haki đen kim loại (`#1e293b`) viền vòng cổ tay vàng (`#facc15`).
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none`.
- **Bảng màu mặc định:** Da `#d9a17c` · Tóc `#111827` · Trang phục chính `#f8fafc` · Trang phục phụ `#1e293b` · Điểm nhấn `#f59e0b` · Aura ngoài `#fbbf24` · Lõi Aura `#fef9c3` · Sét Haki `#facc15`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Nguyên Soái -> Đại Phật Hoàng Kim Daibutsu
- **Bộ chiêu thức đặc trưng:** EX: *Golden Palm Shockwave EX* · Super 1: *Daibutsu: Như Lai Thần Chưởng* · Super 2: *Twin Buddha Heaven-Split Wave* · Ultimate: **Đại Phật Hoàng Kim: Daibutsu Sóng Xung Kích!**

  - **Bậc 0 · Nguyên Soái Hải Quân · Chiến Lược Gia Tối Cao** (`sengoku_buddha_base`)
    - *Ngoại hình 3D:* Nguyên Soái Hải Quân quân phục trắng, cầu vai vàng, áo choàng trắng và vòng hào quang vàng sau lưng.
  - **Bậc 1 · Đại Phật Hoàng Kim · Daibutsu Sóng Xung Kích** (`sengoku_buddha_daibutsu`) — Thẻ thức tỉnh: `formcard_sengoku_buddha_daibutsu` (Hạng **SSS+** · Kim Thân Khổng Lồ Haki Bá Vương & Như Lai Thần Chưởng Xung Kích)
    - *Ngoại hình 3D:* **Đại Phật Hoàng Kim Daibutsu** (`formTier >= 1`, có file 3D riêng `sengoku_buddha.glb` chiều cao mục tiêu 3.9m): toàn bộ làn da và thân thể chuyển thành **vàng ròng 24K sáng loáng** (`#facc15`, bóng `#b45309`, phát sáng emissive `#d97706` cường độ 0.34), áo chuyển vàng nhạt (`#fef08a`), tỏa hào quang Kim Thân rực rỡ (`#fbbf24` / `#fef9c3`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Phật Tổ Niết Bàn Giáp Hoàng Kim** (`skin_sengoku_golden_nirvana` · **MYTHIC** · *Tổng Bộ Marineford*): Dùng bộ 3D Kit `emperor_gold_suit` · Mảnh trang phục: Vòng Hào Quang Chín Mặt Trời, Áo Choàng Thủy Sư Đô Đốc Dát Vàng, Chuỗi Tràng Hạt Hoàng Kim · Bảng màu: Chính `#f59e0b`, Phụ `#f8fafc`, Nhấn `#fef08a`, Aura `#fbbf24`/`#ffffff` · Giá/Nguồn: 1.980 Kim Cương · Model: `/models/outfits/sengoku_golden_nirvana.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `emperor_gold_suit`)*.
  - **Đô Đốc Sengoku Thời Hoàng Kim Edd War** (`skin_sengoku_prime_admiral` · **LEGENDARY** · *Kỷ Nguyên Roger & Garp*): Dùng bộ 3D Kit `marineford_war` · Mảnh trang phục: Lễ Phục Đen Đô Đốc Thời Trẻ, Mũ Hải Quân Chim Hải Âu, Găng Tay Chiến Lược Haki Đen · Bảng màu: Chính `#0f172a`, Phụ `#f8fafc`, Nhấn `#fbbf24`, Aura `#d97706`/`#fef3c7` · Giá/Nguồn: 36.000 Vàng / 1.160 Kim Cương · Model: `/models/outfits/sengoku_prime_admiral.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `marineford_war`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `sengoku_buddha_base` (*Sengoku · Nguyên Soái Hải Quân*, cao mục tiêu `3.45m`, viền `#fbbf24`): `/models/heroes/sengoku_base.glb` — **Có sẵn**
  - Slot `sengoku_buddha_daibutsu` (*Sengoku · Đại Phật Hoàng Kim Daibutsu*, cao mục tiêu `5.8m`, viền `#facc15`): `/models/heroes/sengoku_buddha.glb` — **Có sẵn**

---

<a id="garp-fist"></a>
### 34. Monkey D. Garp (`garp_fist`)

- **Danh hiệu:** Anh Hùng Hải Quân · Thiết Quyền Ngân Hà
- **Hạng (Tier):** `SSS+` · **Truy nã:** 3.000.000.000 Berry · **Lối chơi:** Nắm Đấm Haki Hủy Diệt · Phá Khiên Tuyệt Đối
- **Thông số nền:** HP `1240` · Công `139` · Thủ `26%` · Tốc chạy `1.12` · Chí mạng `26%` (×`2`) · Nội tại: *Thiết Quyền Nghiền Nát*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 0.96` · `heightScale: 1.03` · `shoulderScale: 1.08` · `limbRadiusScale: 1.04` · `legRatio: 0.98`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Anh Hùng Hải Quân cơ bắp vạm vỡ (`bodyType: male`, `bodyScale: 0.96`, `heightScale: 1.03`, `shoulderScale: 1.08`, `limbRadiusScale: 1.04`, `legRatio: 0.98`). Da rám nắng sương gió (`#d49673`), tóc **xám bạc dựng gai ngắn** (`garp_grey_spikes`, `#d1d5db`). Mắt sắc tối màu, chân mày rậm, **vết sẹo dọc qua mắt trái** (`garp_left_eye`), bộ râu cằm trắng xám (`garp_goatee`) và nụ cười hào sảng.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `garp_grey_spikes` (Tóc xám bạc cắt ngắn dựng gai) · Dáng mắt `sharp` (tròng `#1e293b`) · Chân mày `bushy` · Miệng `grin_teeth` · Đặc điểm thêm: sẹo `garp_left_eye`, râu `garp_goatee`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Bộ **vest Hải Quân 2 hàng cúc trắng tinh** (`marine_hero_suit`, `#f8fafc`), áo sơ mi đỏ thẫm (`#b91c1c`), cà vạt đen, 4 cúc vàng và quần tối (`#1e293b`). Hai vai gắn **cầu vai vàng 3D**, lưng khoác **Áo choàng Công Lý trắng viền vàng** (`#f8fafc` / `#fbbf24`). Hai tay bọc **Thiết Quyền Haki đen kim loại** viền cổ tay vàng (`galaxy_iron_fist`).
- **Vũ khí & Đạo cụ chính (`propStyle: galaxy_iron_fist`):** Song quyền thiết giáp Haki đen kim loại (`#1e293b`) viền vòng cổ tay vàng (`#facc15`).
- **Thông số quần áo 3D:** Họa tiết thân `marine_hero_suit` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `marine_justice_cape, gold_epaulets`.
- **Bảng màu mặc định:** Da `#d49673` · Tóc `#d1d5db` · Trang phục chính `#f8fafc` · Trang phục phụ `#1e293b` · Điểm nhấn `#fbbf24` · Aura ngoài `#9333ea` · Lõi Aura `#fbbf24` · Sét Haki `#c084fc`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hào Quang Anh Hùng Hải Quân
- **Bộ chiêu thức đặc trưng:** EX: *Blue Hole Abyssal Grab Slam EX* · Super 1: *Galaxy Divide Island Splitter* · Super 2: *Fist of Love Meteor Rush* · Ultimate: **Galaxy Impact (Ngân Hà Xung Kích)**

  - **Bậc 0 · Monkey D. Garp (Chuẩn)** (`garp_fist_base`)
    - *Ngoại hình 3D:* Anh Hùng Hải Quân mặc vest trắng, sơ mi đỏ, cầu vai vàng, áo choàng Công Lý và Thiết Quyền Haki.
  - **Bậc 1 · Hào Quang Anh Hùng Hải Quân** (`garp_fist_awakened`) — Thẻ thức tỉnh: `formcard_garp_fist_awakened` (Hạng **SSS+** · Nắm Đấm Haki Bá Vương Chia Đôi Hòn Đảo · Galaxy Impact)
    - *Ngoại hình 3D:* Trạng thái **Hào Quang Anh Hùng · Galaxy Impact**: bùng phát hào quang Haki Bá Vương vàng kim – trắng chói (`#fbbf24` / `#fef9c3`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `garp_fist_base` (*Monkey D. Garp · Hero of the Marines*, cao mục tiêu `3.38m`, viền `#fbbf24`): `/models/heroes/garp_fist.glb` — **Có sẵn**
  - Slot `garp_fist_awakened` (*Monkey D. Garp · Galaxy Impact*, cao mục tiêu `3.48m`, viền `#f43f5e`): `/models/heroes/garp_fist.glb` — **Có sẵn**

---

## Nhóm 5 · Tứ Hoàng, Người Khổng Lồ Elbaf & Huyền Thoại Kỷ Nguyên Cũ (8 nhân vật)

<a id="kaido"></a>
### 35. Kaido Bách Thú (`kaido`)

- **Danh hiệu:** Sinh Vật Mạnh Nhất Thế Giới · Thanh Long & Hỏa Long
- **Hạng (Tier):** `SSS` · **Truy nã:** 4.611.100.000 Berry · **Lối chơi:** Hóa Rồng 3D Toàn Thân · Haki Bá Vương Tím-Đen
- **Thông số nền:** HP `1280` · Công `134` · Thủ `28%` · Tốc chạy `1.02` · Chí mạng `23%` (×`1.94`) · Nội tại: *Lôi Minh Bá Vương Tím-Đen*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1` · `heightScale: 1.0` · `shoulderScale: 1.0` · `limbRadiusScale: 1.0` · `legRatio: 1.0`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình quỷ khổng lồ (Oni) cao lớn đồ sộ nhất trong nhóm cơ bản (`rigArchetype: kaido`, `baseBodyScale: 1.08`, `baseTorsoH: 1.56`, `baseShoulderW: 0.73`). Da nâu đồng rắn chắc (`#b87352`), mái tóc **bờm quỷ đen tuyền** xù dài 28 lọn phủ lưng (`#090b10`), cặp **ria rồng Fu-Manchu đen dài chạm ngực** cùng râu cằm nhọn 3 chóp. Trên đầu mọc **cặp sừng Oni cong lớn màu xương tối** (`#7c6f60`) bọc vòng kim loại vàng ở gốc sừng. Mắt hổ phách-đỏ con ngươi dọc sắc lẹm, nụ cười nhe nanh quỷ.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Ngực trần khổng lồ mang **vết sẹo chữ X khổng lồ do Oden (Togen Totsuka)** để lại bên phải ngực/bụng; vai và cánh tay trái phủ **hình xăm vảy rồng đỏ thẫm viền vàng** kết thúc bằng **hình đầu lâu trắng trên cẳng tay** (`createKaidoDragonArmTexture`). Đeo **vòng cổ hạt sắt & răng nanh Oni** (15 chi tiết), **vòng cổ tay sắt đen nạm 5 đinh vàng** ở hai tay. Eo quấn **tạp dề chiến binh tím sẫm** (`#6d28d9`), **dây thừng bện Shimenawa tím hoàng gia** (`#7e22ce`) kèm khóa vòng đồng vàng phía trước; quần đen (`#141624`), bốt chiến binh tối màu; lưng khoác **áo choàng lông vũ Tứ Hoàng màu tím chàm** (`#4c1d95` / `#6d28d9`, 3 tầng lông vũ). Tay phải vác **chùy sắt gai Hassaikai Kanabo**.
- **Vũ khí & Đạo cụ chính (`propStyle: kanabo`):** Chùy sắt gai Hassaikai (Kanabo) khổng lồ tay phải (tỏa hào quang Haki tím-đen ở dạng Lai).
- **Bảng màu mặc định:** Da `#b87352` · Tóc `#090b10` · Trang phục chính `#4c1d95` · Trang phục phụ `#141624` · Điểm nhấn `#6d28d9` · Aura ngoài `#9333ea` · Lõi Aura `#e879f9` · Sét Haki `#9333ea`.

#### 3. Các Hình dạng & Biến hình (4 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Thanh Long 3D -> Dạng Lai Nhân Thú -> Hỏa Long
- **Bộ chiêu thức đặc trưng:** EX: *Raimei Hakke (Lôi Minh Bát Quái) EX* · Super 1: *Kosanze Ragnaraku Sky Slam* · Super 2: *Bolo Breath / Tatsumaki Kaifu* · Ultimate: **Shoryu: Kaen Hakke (Hỏa Long Đại Cự)**

  - **Bậc 0 · Kaido — Sinh Vật Mạnh Nhất** (`kaido_base`)
    - *Ngoại hình 3D:* Dạng Người Oni chuẩn Wano: da nâu đồng, hình xăm vảy rồng đỏ tay trái, sẹo chữ X Oden, áo choàng lông tím, dây Shimenawa tím và chùy Hassaikai.
  - **Bậc 1 · Uo Uo no Mi — Thanh Long Khổng Lồ** (`kaido_dragon`) — Thẻ thức tỉnh: `formcard_kaido_dragon` (Hạng **SSS** · Hóa Rồng Khổng Lồ · Bolo Breath & Cuồng Phong Kaifu)
    - *Ngoại hình 3D:* **Uo Uo no Mi — Thanh Long Khổng Lồ (`KaidoDragonRig`):** Ẩn toàn bộ cơ thể người, biến thành **Rồng Phương Đông 3D dài 32 đốt** uốn lượn theo đường cong spline 3D! Phủ **vảy rồng xanh lam ngọc ánh kim** (`#0284c7` / `#38bdf8`), vảy bụng chia đốt vàng nhạt (`#facc15`), bờm lưng đỏ rực cháy (`#dc2626`), 4 chân vuốt rồng, cặp sừng Oni tím đen + cặp gạc hươu rồng vàng đồng, ria rồng bay, hàm dưới mở rộng phát lõi nhiệt Bolo Breath, kèm các đám **mây lửa Homuragumo đỏ cam** nâng đỡ quanh thân.
  - **Bậc 2 · Uo Uo no Mi — Dạng Lai Nhân Thú Bá Vương** (`kaido_hybrid`) — Thẻ thức tỉnh: `formcard_kaido_hybrid` (Hạng **SSS+** · Dạng Chiến Đấu Mạnh Hơn Dạng Rồng · Sát Thần Lôi Minh Bát Quái Tím-Đen)
    - *Ngoại hình 3D:* **Dạng Lai Nhân Thú Bá Vương (`kaido_hybrid`):** Cơ thể người lai rồng cao lớn với toàn bộ da, mặt và hai tay biến thành **vảy rồng xanh lam sapphire** (`#0284c7`, phát sáng `#0369a1`), mặt trước ngực hiện **tấm vảy bụng rồng vàng nâu chia 7 đốt** vẫn giữ nguyên sẹo chữ X Oden, hàm răng hóa **toàn bộ răng nanh rồng sắc nhọn**. Cặp sừng Oni phóng to (`1.28×`) và mọc thêm **cặp gạc rồng phân nhánh màu vàng đồng** (tổng cộng **4 sừng** chuẩn phim Wano!), mọc **đuôi rồng xanh lam dài 9 đốt** chóp lông đỏ sẫm uốn lượn, 14 cụm **mây lửa Homuragumo đỏ viền vàng cam** cuộn quanh vai, và chùy Hassaikai bọc **hào quang Haki Bá Vương tím-đen**.
  - **Bậc 3 · Kaen Daiko — Hỏa Long Đại Cự** (`kaido_flamedragon`) — Thẻ thức tỉnh: `formcard_kaido_flamedragon` (Hạng **SSS+** · Rồng Dung Nham Thiêu Cháy Onigashima · Shoryu Kaen Hakke)
    - *Ngoại hình 3D:* **Kaen Daiko — Hỏa Long Đại Cự (`kaido_flamedragon`):** Kích hoạt chế độ dung nham trên `KaidoDragonRig` (`setMagmaMode(true)`): toàn bộ Rồng 32 đốt bao phủ bởi **lớp vỏ Dung Nham Phun Trào đỏ thẫm – cam nóng – vàng chảy** (`createFlowingMagmaShellMaterial`), tỏa hào quang núi lửa đỏ cam cường độ tối đa (`3.0`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `kaido_base` (*Kaido · Emperor Base*, cao mục tiêu `4.25m`, viền `#9333ea`): `/models/heroes/kaido_base.glb` — **Có sẵn**
  - Slot `kaido_hybrid` (*Kaido · Azure Dragon Hybrid*, cao mục tiêu `4.45m`, viền `#a855f7`): `/models/heroes/kaido_hybrid.glb` — **Có sẵn**
  - Slot `kaido_dragon` (*Kaido · Full 3D Azure Dragon*, cao mục tiêu `6.4m`, viền `#38bdf8`): `/models/heroes/kaido_dragon.glb` — **Có sẵn**
  - Slot `kaido_flamedragon` (*Kaido · Flame Dragon Torch*, cao mục tiêu `7.1m`, viền `#f97316`): `/models/heroes/kaido_flamedragon.glb` — **Có sẵn**

---

<a id="bigmom-soul"></a>
### 36. Big Mom (Linlin) (`bigmom_soul`)

- **Danh hiệu:** Tứ Hoàng Linh Hồn · Soru Soru no Mi
- **Hạng (Tier):** `SSS` · **Truy nã:** 4.388.000.000 Berry · **Lối chơi:** Triệu Hồi Prometheus & Hera · Trảm Kiếm Napoleon
- **Thông số nền:** HP `1260` · Công `131` · Thủ `27%` · Tốc chạy `0.96` · Chí mạng `20%` (×`1.88`) · Nội tại: *Thu Hoạch Linh Hồn*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1.06` · `heightScale: 1.08` · `shoulderScale: 1.14` · `limbRadiusScale: 1.12` · `legRatio: 0.9`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Tứ Hoàng khổng lồ đồ sộ (`bodyType: giant`, `bodyScale: 1.18`, `heightScale: 1.08`, `shoulderScale: 1.14`, `limbRadiusScale: 1.12`, `legRatio: 0.90`). Da hồng nhạt (`#f4c2b8`), mái tóc **hồng rực xoăn bồng bềnh** (`bigmom_pink_curls`, `#f472b6`). Khuôn mặt dữ dội mắt mở trừng đỏ rực (`manic`, `#dc2626`), lông mày sắc, tô son đỏ và nụ cười há rộng điên cuồng (`lipstick_grin`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `bigmom_pink_curls` (Tóc hồng xoăn lọn lớn bồng bềnh) · Dáng mắt `manic` (tròng `#dc2626`) · Chân mày `fierce` · Miệng `lipstick_grin` · Đặc điểm thêm: son môi đậm.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Chiếc **đầm dài xòe khổng lồ chấm bi hồng đậm – hồng nhạt** (`polka_dot_dress` + `giant_polka_dress`, `#db2777` chấm bi `#fbcfe8`), khăn cổ màu vàng (`#facc15`) và đai lưng hồng mận (`#831843`), để trần hai cánh tay. Trên đầu đội **mũ hải tặc ba góc Napoleon màu hồng cánh sen viền vàng** có **gương mặt mắt-mũi trắng sống động** phía trước mũ. Hai bên vai sau có **2 Homies cầu năng lượng bay lơ lửng**: **Prometheus (cầu lửa cam đỏ `#f97316`)** bên phải và **Hera (cầu mây sét xanh lam `#38bdf8`)** bên trái. Tay phải cầm **Đại Kiếm Napoleon**.
- **Vũ khí & Đạo cụ chính (`propStyle: napoleon_homies`):** Đại kiếm Napoleon kích thước lớn (tỷ lệ 1.22×1.32×1.22) tay phải.
- **Thông số quần áo 3D:** Họa tiết thân `polka_dot_dress` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `giant_polka_dress` · Phụ kiện 3D: `napoleon_tricorn, prometheus_hera_homies`.
- **Bảng màu mặc định:** Da `#f4c2b8` · Tóc `#f472b6` · Trang phục chính `#db2777` · Trang phục phụ `#831843` · Điểm nhấn `#facc15` · Aura ngoài `#ec4899` · Lõi Aura `#fef08a` · Sét Haki `#db2777`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hợp Thể 3 Homies Tối Thượng
- **Bộ chiêu thức đặc trưng:** EX: *Ikoku Sovereignty Shockwave EX* · Super 1: *Stolen Fire: Prometheus Nova* · Super 2: *Tenjin Hera Lightning Storm* · Ultimate: **Maser Cannon: Misery Tam Hợp**

  - **Bậc 0 · Big Mom (Linlin) (Chuẩn)** (`bigmom_soul_base`)
    - *Ngoại hình 3D:* Tứ Hoàng Big Mom đầm hồng chấm bi, mũ ba góc Napoleon, 2 Homies Prometheus & Hera sau vai và kiếm Napoleon.
  - **Bậc 1 · Hợp Thể 3 Homies Tối Thượng** (`bigmom_soul_awakened`) — Thẻ thức tỉnh: `formcard_bigmom_soul_awakened` (Hạng **SSS+** · Hợp Thể Napoleon, Prometheus & Hera · Maser Cannon)
    - *Ngoại hình 3D:* Trạng thái **Hợp Thể 3 Homies Tối Thượng**: bùng phát hào quang linh hồn hồng rực – vàng kim (`#ec4899` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `bigmom_soul_base` (*Charlotte Linlin · Big Mom*, cao mục tiêu `4.05m`, viền `#ec4899`): `/models/heroes/bigmom_soul.glb` — **Có sẵn**
  - Slot `bigmom_soul_awakened` (*Big Mom · Misery Sovereign*, cao mục tiêu `4.22m`, viền `#f43f5e`): `/models/heroes/bigmom_soul.glb` — **Có sẵn**

---

<a id="loki-elbaf"></a>
### 37. Loki Elbaf (`loki_elbaf`)

- **Danh hiệu:** Hoàng Tử Bị Nguyền Elbaf · Rồng Thần Thoại Nidhoggr
- **Hạng (Tier):** `SSS+` · **Truy nã:** 2.600.000.000 Berry · **Lối chơi:** Người Khổng Lồ Cổ Đại · Trái Ác Quỷ Thần Thoại Nidhoggr & Búa Sóc Ratatoskr
- **Thông số nền:** HP `1340` · Công `142` · Thủ `27%` · Tốc chạy `1.06` · Chí mạng `26%` (×`2`) · Nội tại: *Sét Nguyền Ragnir · Hủy Diệt Nidhoggr*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1.14` · `heightScale: 1.1` · `shoulderScale: 1.12` · `limbRadiusScale: 1.08` · `legRatio: 1.02`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình **Người Khổng Lồ Cổ Đại Elbaf** đồ sộ uy mãnh (`bodyType: giant`, `bodyScale: 1.14`, `heightScale: 1.10`, `shoulderScale: 1.12`, `limbRadiusScale: 1.08`, `legRatio: 1.02`). Da sáng ấm (`#dcb094`), mái tóc **tím cánh sen tết bím hoang dã** (`loki_wild_braids`, `#c026d3`). Khuôn mặt dữ tợn với **dải băng tối bịt kín cả hai mắt** lóe tia sáng Bá Vương màu tím (`#a855f7`) xuyên khe băng, hoa văn chiến binh tím trên má (`loki_markings`), miệng gầm lộ răng nanh (`fanged_snarl`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `loki_wild_braids` (Tóc tím cánh sen tết bím hoang dã dài) · Dáng mắt `blindfold` (tròng `#a855f7`) · Chân mày `fierce` · Miệng `fanged_snarl` · Đặc điểm thêm: sẹo `loki_markings`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Ngực trần cơ bắp đeo **dây đai da chữ X chiến binh Elbaf màu tím đen** (`elbaf_harness`, `#311042`) gắn khóa đồng vàng khắc Rune Bắc Âu ở giữa ngực, cánh tay trần, quần tối (`#0f172a`). Đầu đội **mũ trụ chiến binh Viking bằng sắt có cặp sừng vàng cong khổng lồ** (`elbaf_viking_helm`), lưng khoác **áo choàng lông thú Elbaf tím đậm viền tím sáng** (`#311042` / `#c084fc`). Tay phải cầm **Chiến Búa Sấm Sét Ragnir** dài 2.55m khắc chữ Rune phát sáng và xích Hải Lâu Thạch rủ dưới chuôi.
- **Vũ khí & Đạo cụ chính (`propStyle: ragnir_thunder_hammer`):** Chiến búa khổng lồ Ragnir dài 2.55m đầu búa vuông thép nặng, viền chữ Rune Bắc Âu vàng/phát sáng, đỉnh gai nhọn, xích Hải Lâu Thạch rủ dưới chuôi & cuộn sét tím-vàng bao quanh.
- **Thông số quần áo 3D:** Họa tiết thân `elbaf_harness` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `elbaf_viking_helm, elbaf_fur_cloak`.
- **Bảng màu mặc định:** Da `#dcb094` · Tóc `#c026d3` · Trang phục chính `#311042` · Trang phục phụ `#0f172a` · Điểm nhấn `#f59e0b` · Aura ngoài `#7e22ce` · Lõi Aura `#38bdf8` · Sét Haki `#a855f7`.

#### 3. Các Hình dạng & Biến hình (4 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Giải Ấn Xiềng Xích · Rồng Thần Thoại
- **Bộ chiêu thức đặc trưng:** EX: *Ragnir: Liên Hoàn Búa Sấm* · Super 1: *Ratatoskr: Sóc Thần Phóng Lôi* · Super 2: *Nidhoggr: Hơi Thở Rồng Diệt Thế* · Ultimate: **Ragnarok: Nidhoggr Nuốt Chửng Hoàng Hôn**

  - **Bậc 0 · Loki · Búa Ragnir** (`loki_elbaf_base`)
    - *Ngoại hình 3D:* Hoàng Tử Bị Nguyền Elbaf ngực trần đeo đai chữ X tím đen, mũ sắt Viking sừng vàng, áo choàng lông tím, bịt mắt và vác búa Ragnir.
  - **Bậc 1 · Giải Ấn Xiềng Xích · Ragnir Thức Tỉnh** (`loki_ragnir_unchained`) — Thẻ thức tỉnh: `formcard_loki_ragnir_unchained` (Hạng **SSS+** · Phá Xích Hải Lâu Thạch · Sóc Thần Búa Sấm Ratatoskr)
    - *Ngoại hình 3D:* **Giải Ấn Xiềng Xích · Ragnir Thức Tỉnh (`formTier = 1`):** Triệu hồi **chú Sóc Sấm Sét Ratatoskr 3D** màu tím (`#7e22ce`, đuôi & tai tím phát sáng, mắt vàng rực) đậu nhảy nhót trên vai trái Loki, bùng phát hào quang sấm tím – vàng.
  - **Bậc 2 · Dạng Lai Rồng Nidhoggr** (`loki_nidhoggr_hybrid`) — Thẻ thức tỉnh: `formcard_loki_nidhoggr_hybrid` (Hạng **SSS+** · Dạng Lai Rồng Hắc Ám Elbaf · Long Trảo Xé Trời)
    - *Ngoại hình 3D:* **Dạng Lai Rồng Nidhoggr (`formTier = 2`):** Da chuyển sang **tím hắc diện thạch** (`#4c1d95`), giữ sóc Ratatoskr trên vai trái, mọc thêm **đôi cánh màng rồng tím đen rộng lớn** (`lokiHybridGroup`, đập theo nhịp), **đuôi rồng nhọn**, **cặp sừng rồng trắng bạc** trên đầu và **bộ 3 móng vuốt sắc mỗi tay** (`lokiHybridClawL/R`).
  - **Bậc 3 · Rồng Thần Thoại Nidhoggr** (`loki_nidhoggr_dragon`) — Thẻ thức tỉnh: `formcard_loki_nidhoggr_dragon` (Hạng **SSS+** · Thần Thoại Bắc Âu Diệt Thế · Ragnarok Nuốt Chửng Hoàng Hôn)
    - *Ngoại hình 3D:* **Rồng Thần Thoại Nidhoggr (`LokiNidhoggRig`, `formTier = 3`):** Ẩn thân người, hóa thân toàn phần thành **Rồng Phương Tây 3D có cánh khổng lồ**: thân bọc **giáp vảy hắc diện thạch ánh tím** (`#1e1035` / `#a855f7`), tấm bụng tím sẫm (`#3b0764`), **6 gai sống lưng & đường gân sét Bá Vương phát sáng tím**, cổ dài, đầu rồng có sừng trắng bạc, đôi mắt vàng rực (`#facc15`), hàm dưới mở rộng phát lõi Ragnarok tím, đôi cánh dơi khổng lồ vỗ nhịp, 4 chân có vuốt và đuôi roi có gai.

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `loki_elbaf_base` (*Loki · Accursed Prince of Elbaf*, cao mục tiêu `4.35m`, viền `#a855f7`): `/models/heroes/loki_base.glb` — **Có sẵn**
  - Slot `loki_ragnir_unchained` (*Loki · Ragnir Thunder Unchained*, cao mục tiêu `4.48m`, viền `#c084fc`): `/models/heroes/loki_ragnir.glb` — **Có sẵn**
  - Slot `loki_nidhoggr_hybrid` (*Loki · Mythical Nidhogg Hybrid*, cao mục tiêu `4.75m`, viền `#9333ea`): `/models/heroes/loki_hybrid.glb` — **Có sẵn**
  - Slot `loki_nidhoggr_dragon` (*Loki · World Serpent Nidhogg Dragon*, cao mục tiêu `6.6m`, viền `#e879f9`): `/models/heroes/loki_dragon.glb` — **Có sẵn**

---

<a id="shanks-crimson"></a>
### 38. Shanks Tóc Đỏ (`shanks_crimson`)

- **Danh hiệu:** Tứ Hoàng Tóc Đỏ · Thần Tị Kamusari
- **Hạng (Tier):** `SSS+` · **Truy nã:** 4.048.900.000 Berry · **Lối chơi:** Bá Vương Sát Quan Sát · Tỷ Lệ Chí Mạng Đỉnh Cao
- **Thông số nền:** HP `1180` · Công `138` · Thủ `21%` · Tốc chạy `1.22` · Chí mạng `33%` (×`2.02`) · Nội tại: *Sát Quan Sát Bá Vương*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.02` · `heightScale: 1.01` · `shoulderScale: 1` · `limbRadiusScale: 0.98` · `legRatio: 1.02`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Tứ Hoàng cân đối lịch lãm, **chỉ còn duy nhất cánh tay phải** (`hideLeftForearm: true`, tay trái cụt đúng nguyên tác!). Da sáng ấm (`#e2a884`), tóc **đỏ thẫm rẽ mái buông lơi** (`shanks_parted_bangs`, `#b91c1c`). Mắt nâu hổ phách sắc bén (`#78350f`), **3 vết sẹo cào đỏ thẫm vắt chéo qua mắt trái** (`shanks_triple_left`), râu lún phún nam tính (`shanks_stubble`) và nụ cười điềm tĩnh.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `shanks_parted_bangs` (Tóc đỏ thẫm rẽ mái buông lơi tự nhiên) · Dáng mắt `sharp` (tròng `#78350f`) · Chân mày `fierce` · Miệng `smirk` · Đặc điểm thêm: sẹo `shanks_triple_left`, râu `shanks_stubble`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo **sơ mi hải tặc trắng mở cổ** (`open_pirate_shirt`, `#f1f5f9`) xắn tay lộ cẳng tay phải (`forearmSkin`), đai vải đỏ thẫm (`#b91c1c`), quần xám tối (`#334155`). Khoác ngoài **Áo choàng đen dài Tứ Hoàng viền đỏ** (`#0f172a` / `#dc2626`) phấp phới sau lưng. Tay phải cầm **thanh kiếm phương Tây Gryphon** (`gryphon_red_saber`).
- **Vũ khí & Đạo cụ chính (`propStyle: gryphon_red_saber`):** Kiếm phương Tây / Đao Gryphon (hoặc kiếm Haki sắc bén) tay phải.
- **Thông số quần áo 3D:** Họa tiết thân `open_pirate_shirt` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `shanks_black_cape`.
- **Bảng màu mặc định:** Da `#e2a884` · Tóc `#b91c1c` · Trang phục chính `#11131c` · Trang phục phụ `#334155` · Điểm nhấn `#b91c1c` · Aura ngoài `#dc2626` · Lõi Aura `#090212` · Sét Haki `#dc2626`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Bá Vương Tuyệt Đỉnh Sát Quan Sát
- **Bộ chiêu thức đặc trưng:** EX: *Wi-Fi Conqueror Haki Stun Wave EX* · Super 1: *Observation Killer: Future Erase* · Super 2: *Gryphon Crimson Crescent* · Ultimate: **Kamusari (Thần Tị): Red Sovereign Slash**

  - **Bậc 0 · Shanks Tóc Đỏ (Chuẩn)** (`shanks_crimson_base`)
    - *Ngoại hình 3D:* Tứ Hoàng Tóc Đỏ cụt tay trái, 3 vết sẹo mắt trái, sơ mi trắng, áo choàng đen viền đỏ và thanh kiếm Gryphon.
  - **Bậc 1 · Bá Vương Tuyệt Đỉnh Sát Quan Sát** (`shanks_crimson_awakened`) — Thẻ thức tỉnh: `formcard_shanks_crimson_awakened` (Hạng **SSS+** · Xóa Bỏ Tương Lai Đối Thủ · Hồng Trảm Thần Tị Kamusari)
    - *Ngoại hình 3D:* Trạng thái **Bá Vương Tuyệt Đỉnh Sát Quan Sát (Kamusari)**: bùng nổ hào quang Haki Bá Vương đỏ rực – đen tím (`#dc2626` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `shanks_crimson_base` (*Shanks · Red-Haired Emperor*, cao mục tiêu `3.24m`, viền `#ef4444`): `/models/heroes/shanks_crimson.glb` — **Có sẵn**
  - Slot `shanks_crimson_awakened` (*Shanks · Kamusari Haki Overlord*, cao mục tiêu `3.32m`, viền `#dc2626`): `/models/heroes/shanks_crimson.glb` — **Có sẵn**

---

<a id="whitebeard-quake"></a>
### 39. Edward Newgate (Râu Trắng) (`whitebeard_quake`)

- **Danh hiệu:** Người Đàn Ông Mạnh Nhất Thế Giới · Trái Chấn Động Gura Gura
- **Hạng (Tier):** `SSS+` · **Truy nã:** 5.046.000.000 Berry · **Lối chơi:** Chấn Động Nứt Không Gian · Đại Đao Bisento
- **Thông số nền:** HP `1320` · Công `140` · Thủ `29%` · Tốc chạy `0.98` · Chí mạng `22%` (×`2.02`) · Nội tại: *Chấn Động Nứt Không Gian*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1.1` · `heightScale: 1.1` · `shoulderScale: 1.12` · `limbRadiusScale: 1.08` · `legRatio: 0.96`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình **Người Đàn Ông Mạnh Nhất Thế Giới** cao lớn đồ sộ (`bodyType: giant`, `bodyScale: 1.1`, `heightScale: 1.10`, `shoulderScale: 1.12`, `limbRadiusScale: 1.08`, `legRatio: 0.96`). Da rám nắng (`#dba078`), đầu quấn **khăn bandana đen** để lộ chỏm tóc trắng sau gáy (`whitebeard_bandana_tufts`, `#f8fafc`). Ánh mắt vàng hổ phách uy nghiêm (`#f59e0b`), biểu cảm oai phong (`scowl`) cùng **bộ ria mép trắng hình Trăng Khuyết 3D khổng lồ** cong vút hai bên má.
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `whitebeard_bandana_tufts` (Đầu quấn khăn Bandana lộ chỏm tóc sau gáy) · Dáng mắt `sharp` (tròng `#f59e0b`) · Chân mày `fierce` · Miệng `scowl`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Ngực trần và hai cánh tay cơ bắp khổng lồ mang **3 vết sẹo chéo dài ngang ngực** (`open_scarred_chest`), quần tối màu (`#1e293b`), đai vàng (`#facc15`). Lưng khoác **Áo choàng Thuyền Trưởng trắng tinh** viền ánh xanh chấn động. Tay phải cầm **Đại Đao Murakumogiri (Bisento)** dài 2.7m, tay trái bao bọc bởi **Quả Cầu Chấn Động Gura Gura** trong suốt kèm 2 vòng hào quang nứt không gian.
- **Vũ khí & Đạo cụ chính (`propStyle: bisento_quake`):** Đại đao Bisento Murakumogiri cán kim loại dài 2.7m, lưỡi thép có vầng sáng chấn động tay phải + Quả cầu Chấn Động Gura Gura 2 vòng hào quang ở tay trái + Áo choàng Thuyền Trưởng trắng phủ lưng.
- **Thông số quần áo 3D:** Họa tiết thân `open_scarred_chest` · Kiểu áo khoác `none` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `whitebeard_mustache, whitebeard_bandana`.
- **Bảng màu mặc định:** Da `#dba078` · Tóc `#f8fafc` · Trang phục chính `#f8fafc` · Trang phục phụ `#1e293b` · Điểm nhấn `#facc15` · Aura ngoài `#e2e8f0` · Lõi Aura `#38bdf8` · Sét Haki `#ffffff`.

#### 3. Các Hình dạng & Biến hình (3 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Gura Gura Chấn Động -> Đỉnh Cao Marineford
- **Bộ chiêu thức đặc trưng:** EX: *Kaishin (Hải Chấn Nứt Không Gian) EX* · Super 1: *Bisento Murakumogiri Quake Cleave* · Super 2: *Kabutowari (Cú Đấm Nghiền Sọ Chấn Động)* · Ultimate: **Shima Yurashi: Đại Địa Chấn Marineford**

  - **Bậc 0 · Bố Già Râu Trắng · Đại Đao Bisento** (`whitebeard_quake_base`)
    - *Ngoại hình 3D:* Bố Già Râu Trắng ria trăng khuyết trắng, bandana đen, ngực trần đầy sẹo, áo choàng trắng, đại đao Bisento và cầu Gura Gura tay trái.
  - **Bậc 1 · Hải Chấn Đôi · Song Cầu Gura Gura** (`whitebeard_quake_gura`) — Thẻ thức tỉnh: `formcard_whitebeard_quake_gura` (Hạng **SSS+** · Hai Quả Cầu Chấn Động · Sóng Thần Marineford)
    - *Ngoại hình 3D:* Trạng thái **Hải Chấn Đôi Song Cầu Gura Gura**: bùng phát hào quang sóng chấn động trắng xanh – vàng kim (`#38bdf8` / `#ffffff`).
  - **Bậc 2 · Thời Hoàng Kim · Bá Vương Nứt Biển** (`whitebeard_quake_prime`) — Thẻ thức tỉnh: `formcard_whitebeard_quake_prime` (Hạng **SSS+** · Đỉnh Cao Bá Vương & Gura Gura · Đại Địa Chấn Nghiêng Đảo)
    - *Ngoại hình 3D:* Trạng thái **Thời Hoàng Kim Bá Vương Nứt Biển**: toàn thân tỏa hào quang Haki Bá Vương trắng-vàng-xanh cường độ cực đại (`2.9`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `whitebeard_quake_base` (*Whitebeard · Strongest Man*, cao mục tiêu `3.95m`, viền `#38bdf8`): `/models/heroes/whitebeard_quake.glb` — **Có sẵn**
  - Slot `whitebeard_quake_gura` (*Whitebeard · Gura Sea Quake*, cao mục tiêu `4.05m`, viền `#7dd3fc`): `/models/heroes/whitebeard_quake.glb` — **Có sẵn**
  - Slot `whitebeard_quake_prime` (*Whitebeard · Prime Conqueror*, cao mục tiêu `4.12m`, viền `#facc15`): `/models/heroes/whitebeard_quake.glb` — **Có sẵn**

---

<a id="blackbeard-dark"></a>
### 40. Tứ Hoàng Râu Đen (Teach) (`blackbeard_dark`)

- **Danh hiệu:** Bá Chúa Hachinosu · Hố Đen Kurouzu & Song Quả Bóng Tối Chấn Động
- **Hạng (Tier):** `SSS+` · **Truy nã:** 3.996.000.000 Berry · **Lối chơi:** Song Quả Ác Quỷ Độc Nhất · Hút Hố Đen & Đấm Vỡ Không Gian
- **Thông số nền:** HP `1360` · Công `143` · Thủ `28%` · Tốc chạy `1` · Chí mạng `25%` (×`2.05`) · Nội tại: *Hố Đen Kurouzu Phế Năng Lực*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: kaido` · Kiểu thân: Khổng lồ / Tứ Hoàng / Đô Đốc vạm vỡ · `bodyScale: 1.08` · `heightScale: 1.06` · `shoulderScale: 1.12` · `limbRadiusScale: 1.08` · `legRatio: 0.94`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Tứ Hoàng to bè vạm vỡ, chân tương đối ngắn (`bodyType: giant`, `bodyScale: 1.08`, `heightScale: 1.06`, `shoulderScale: 1.12`, `limbRadiusScale: 1.08`, `legRatio: 0.94`). Da ngăm đậm (`#b97a56`), mái tóc đen xù dài (`#090b10`, proxy `roger_king`), khuôn mặt râu ria dữ tợn và nụ cười lớn.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `roger_king`, kiểu tóc `roger_king` (phối màu tóc `#090b10`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Áo khoác dài cướp biển mở rộng (`open_wide`) màu **đen tuyền** (`#18181b`) phối quần/đai tím thẫm (`#581c87`) và phụ kiện vàng (`#facc15`). Đầu đội **mũ hải tặc ba góc đen viền dải vàng**, lưng khoác **Áo choàng Thuyền Trưởng đen viền ánh tím** (`#18181b` / `#a855f7`). Đặc biệt: **tay trái** bọc **Quả Cầu Hố Đen Yami Yami màu tím đen** (`#3b0764` / `#9333ea`) và **tay phải** bọc **Quả Cầu Chấn Động Gura Gura trắng xanh** (`#e2e8f0` / `#38bdf8`) cùng lúc!
- **Vũ khí & Đạo cụ chính (`propStyle: galaxy_iron_fist`):** Song quyền thiết giáp Haki đen kim loại (`#1e293b`) viền vòng cổ tay vàng (`#facc15`).
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none`.
- **Bảng màu mặc định:** Da `#b97a56` · Tóc `#090b10` · Trang phục chính `#18181b` · Trang phục phụ `#581c87` · Điểm nhấn `#facc15` · Aura ngoài `#581c87` · Lõi Aura `#38bdf8` · Sét Haki `#9333ea`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Hố Đen Yami -> Song Quả Yami & Gura Tứ Hoàng
- **Bộ chiêu thức đặc trưng:** EX: *Kurouzu Dark Matter Pull EX* · Super 1: *Black Hole & Liberation* · Super 2: *Song Quyền: Tay Trái Yami · Tay Phải Gura* · Ultimate: **Song Quả Bóng Tối & Chấn Động Hủy Diệt!**

  - **Bậc 0 · Yami Yami no Mi · Hố Đen Kurouzu** (`blackbeard_dark_base`)
    - *Ngoại hình 3D:* Tứ Hoàng Râu Đen đội mũ ba góc đen viền vàng, áo choàng đen và song cầu Yami (trái) – Gura (phải).
  - **Bậc 1 · Song Quả Tứ Hoàng · Bóng Tối Yami & Chấn Động Gura** (`blackbeard_dual_emperor`) — Thẻ thức tỉnh: `formcard_blackbeard_dual_emperor` (Hạng **SSS+** · Tay Trái Hố Đen Hút Vạn Vật · Tay Phải Chấn Động Đập Vỡ Thế Giới)
    - *Ngoại hình 3D:* Trạng thái **Song Quả Tứ Hoàng (Bóng Tối Yami & Chấn Động Gura)**: bùng nổ hào quang xoáy đen-tím pha tia chấn động xanh sáng (`#581c87` / `#38bdf8`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - **Bá Chúa Đảo Hải Tặc Hachinosu** (`skin_blackbeard_hachinosu_king` · **MYTHIC** · *Đảo Hải Tặc Hachinosu*): Dùng bộ 3D Kit `emperor_gold_suit` · Mảnh trang phục: Mũ Ba Góc Đính Lông Vũ Tứ Hoàng, Áo Khoác Lông Thú Đen Viền Vàng, Mười Chiếc Nhẫn Bảo Ngọc Cướp Biển · Bảng màu: Chính `#1e1035`, Phụ `#b91c1c`, Nhấn `#facc15`, Aura `#7e22ce`/`#38bdf8` · Giá/Nguồn: 2.180 Kim Cương · Model: `/models/outfits/blackbeard_hachinosu_king.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `emperor_gold_suit`)*.
  - **Thuyền Trưởng Áo Choàng Đen Marineford** (`skin_blackbeard_marineford_coat` · **LEGENDARY** · *Đỉnh Chiến Marineford*): Dùng bộ 3D Kit `marineford_war` · Mảnh trang phục: Áo Choàng Thuyền Trưởng Đen Tuyền, Ba Khẩu Súng Ngắn Giắt Đai Đỏ, Quả Cầu Chấn Động & Khói Đen Yami · Bảng màu: Chính `#090b10`, Phụ `#991b1b`, Nhấn `#fbbf24`, Aura `#581c87`/`#e0f2fe` · Giá/Nguồn: 38.000 Vàng / 1.220 Kim Cương · Model: `/models/outfits/blackbeard_marineford_coat.glb` *(chưa có file `.glb` trên đĩa — dùng màu + 3D Outfit Kit `marineford_war`)*.

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `blackbeard_dark_base` (*Marshall D. Teach · Yami Yami Kurouzu*, cao mục tiêu `3.85m`, viền `#7e22ce`): `/models/heroes/blackbeard_dark.glb` — **Có sẵn**
  - Slot `blackbeard_dual_emperor` (*Marshall D. Teach · Song Quả Tứ Hoàng Yami & Gura*, cao mục tiêu `3.85m`, viền `#7e22ce`): `/models/heroes/blackbeard_dark.glb` — **Có sẵn**

---

<a id="rayleigh-dark"></a>
### 41. Vua Bóng Tối Silvers Rayleigh (`rayleigh_dark`)

- **Danh hiệu:** Phó Thuyền Trưởng Băng Vua Hải Tặc · Tam Sắc Haki Cực Đại & Lưu Anh Phá Hủy Nội Tại
- **Hạng (Tier):** `SSS+` · **Truy nã:** 3.880.000.000 Berry · **Lối chơi:** Kiếm Thánh Phản Xạ Quang Tốc · Haki Vũ Trang Phá Hủy Nội Tại & Bá Vương
- **Thông số nền:** HP `1230` · Công `141` · Thủ `24%` · Tốc chạy `1.24` · Chí mạng `34%` (×`2.06`) · Nội tại: *Haki Lưu Anh Cấp Cao · Phá Hủy Nội Tại*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.03` · `heightScale: 1.01` · `shoulderScale: 1.02` · `limbRadiusScale: 1.0` · `legRatio: 1.02`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình kiếm khách lão luyện rắn chắc (`bodyType: male`, `bodyScale: 1.03`, `heightScale: 1.01`, `shoulderScale: 1.02`, `legRatio: 1.02`). Da rám nắng (`#dca47e`), tóc **dài chải ngược màu bạc trắng** (`#e2e8f0`, kiểu `roger_swept_long`), khuôn mặt râu cằm và vết sẹo dọc qua mắt (proxy `garp_fist`), đeo **kính mắt tròn gọng thép bạc 3D**.
- **Chi tiết Rig mở rộng (`FALLBACK_HERO_RIG_SPECS`):** Kế thừa khuôn mặt `garp_fist`, kiểu tóc `roger_king` (phối màu tóc `#e2e8f0`), kết hợp phụ kiện độc quyền từ `buildSignatureHeroExtras`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Trang phục Sabaody phóng khoáng: áo khoác mở rộng (`open_wide`) màu **xanh đen đá** (`#1e293b`), quần xám đá (`#334155`), đai vàng (`#fbbf24`), **để trần bắp chân** (`bareLegs`), khoác **áo choàng xám đen viền ánh vàng** sau lưng. Tay phải cầm **thanh kiếm Haki sắc bén** (`gryphon_red_saber`).
- **Vũ khí & Đạo cụ chính (`propStyle: gryphon_red_saber`):** Kiếm phương Tây / Đao Gryphon (hoặc kiếm Haki sắc bén) tay phải.
- **Thông số quần áo 3D:** Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none` · Độ lộ da: chân trần.
- **Bảng màu mặc định:** Da `#dba27c` · Tóc `#e2e8f0` · Trang phục chính `#1e293b` · Trang phục phụ `#334155` · Điểm nhấn `#fbbf24` · Aura ngoài `#94a3b8` · Lõi Aura `#dc2626` · Sét Haki `#ef4444`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Kiếm Sĩ Ẩn Danh Sabaody -> Vua Bóng Tối Bá Vương Toàn Thịnh
- **Bộ chiêu thức đặc trưng:** EX: *Light-Speed Saber Intercept EX* · Super 1: *Internal Destruction Ryuo Palm* · Super 2: *Sabaody Sea-King Abyss Slash* · Ultimate: **Dark King Conqueror Nova: Mei-O Awakening!**

  - **Bậc 0 · Vua Bóng Tối Sabaody · Kiếm Thuật & Lưu Anh** (`rayleigh_dark_base`)
    - *Ngoại hình 3D:* Vua Bóng Tối Sabaody tóc bạc, kính tròn gọng thép, áo choàng xám đen và thanh kiếm sắc.
  - **Bậc 1 · Vua Bóng Tối Toàn Thịnh · Tam Sắc Bá Vương Cực Đại** (`rayleigh_dark_conqueror`) — Thẻ thức tỉnh: `formcard_rayleigh_dark_conqueror` (Hạng **SSS+** · Lưu Anh Phá Hủy Nội Tại & Bão Sét Haki Bá Vương Cánh Tay Phải Roger)
    - *Ngoại hình 3D:* Trạng thái **Vua Bóng Tối Toàn Thịnh · Tam Sắc Bá Vương** (có file 3D riêng `rayleigh_haki.glb`): bùng nổ hào quang Haki Bá Vương đỏ thẫm – vàng chói (`#dc2626` / `#fef08a`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `rayleigh_dark_base` (*Silvers Rayleigh · Vua Bóng Tối Sabaody*, cao mục tiêu `3.25m`, viền `#94a3b8`): `/models/heroes/rayleigh_dark.glb` — **Có sẵn**
  - Slot `rayleigh_dark_conqueror` (*Silvers Rayleigh · Đỉnh Cao Haki Bá Vương*, cao mục tiêu `3.32m`, viền `#dc2626`): `/models/heroes/rayleigh_haki.glb` — **Có sẵn**
  - Slot `rayleigh_dark_awakened` (*Silvers Rayleigh · Đỉnh Cao Haki Bá Vương*, cao mục tiêu `3.32m`, viền `#dc2626`): `/models/heroes/rayleigh_haki.glb` — **Có sẵn**

---

<a id="roger-king"></a>
### 42. Gol D. Roger (`roger_king`)

- **Danh hiệu:** Vua Hải Tặc Tối Thượng · Đại Kiếm Ace
- **Hạng (Tier):** `SSS+` · **Truy nã:** 5.564.800.000 Berry · **Lối chơi:** Kiếm Bá Vương Khai Mở Kỷ Nguyên · Toàn Diện Đỉnh Cao
- **Thông số nền:** HP `1220` · Công `142` · Thủ `24%` · Tốc chạy `1.18` · Chí mạng `34%` (×`2.08`) · Nội tại: *Bá Khí Vua Hải Tặc*
- **Cấu trúc Rig & Tỷ lệ cơ thể:** `rigArchetype: zoro` · Kiểu thân: Nam cân đối / cơ bắp anime · `bodyScale: 1.05` · `heightScale: 1.04` · `shoulderScale: 1.05` · `limbRadiusScale: 1.02` · `legRatio: 1`

#### 1. Hình dạng, Khuôn mặt & Kiểu tóc
- Thân hình Vua Hải Tặc oai phong chuẩn mực (`bodyType: male`, `bodyScale: 1.05`, `heightScale: 1.04`, `shoulderScale: 1.05`, `limbRadiusScale: 1.02`). Da rám nắng (`#d8966e`), mái tóc **đen dày vuốt dài ra sau** (`roger_swept_long`, `#090b10`). Mắt sắc tối màu (`#1e293b`), chân mày rậm, nụ cười nhe răng sảng khoái cùng **bộ ria mép đen cong đậm 3D** (`roger_mustache_3d`).
- **Chi tiết Profile (`HeroAppearance.ts`):** Kiểu tóc `roger_swept_long` (Tóc dày vuốt dài ra sau uy phong) · Dáng mắt `sharp` (tròng `#1e293b`) · Chân mày `bushy` · Miệng `grin_teeth` · Đặc điểm thêm: râu `roger_mustache`.

#### 2. Trang phục mặc định, Bảng màu & Vũ khí / Phụ kiện 3D
- Chiếc **Áo Choàng Thuyền Trưởng Vua Hải Tặc màu đỏ thẫm** (`pirate_king_coat`, `#b91c1c`) mở rộng (`open_wide`) thêu 4 hàng **dây tết sĩ quan bằng chỉ vàng** hai bên ngực, áo trong trắng, đai lụa vàng (`#eab308`) và quần xanh tím than (`#1e1b4b`). Đầu đội **mũ hải tặc ba góc đỏ thẫm gắn biểu tượng đầu lâu vàng**, lưng khoác **áo choàng đỏ thẫm viền vàng** (`#991b1b` / `#facc15`). Tay phải cầm **Cực Phẩm Đại Kiếm Ace** (`ace_supreme_cutlass`).
- **Vũ khí & Đạo cụ chính (`propStyle: ace_supreme_cutlass`):** Cực phẩm Đại Kiếm Ace (kiếm cong lưỡi lớn mang Haki Bá Vương) tay phải.
- **Thông số quần áo 3D:** Họa tiết thân `pirate_king_coat` · Kiểu áo khoác `open_wide` · Kiểu váy/quần rộng `none` · Phụ kiện 3D: `roger_captain_hat, roger_mustache_3d, roger_king_cape`.
- **Bảng màu mặc định:** Da `#d8966e` · Tóc `#090b10` · Trang phục chính `#b91c1c` · Trang phục phụ `#1e1b4b` · Điểm nhấn `#facc15` · Aura ngoài `#dc2626` · Lõi Aura `#facc15` · Sét Haki `#fbbf24`.

#### 3. Các Hình dạng & Biến hình (2 dạng chiến đấu)
- **Lộ trình Thức Tỉnh:** Bá Vương Vua Hải Tặc Tối Thượng
- **Bộ chiêu thức đặc trưng:** EX: *Ace Supreme Clash Shockwave EX* · Super 1: *Laugh Tale Conqueror Burst* · Super 2: *God Valley Blitz* · Ultimate: **Supreme Kamusari: Dawn of the Grand Sea**

  - **Bậc 0 · Gol D. Roger (Chuẩn)** (`roger_king_base`)
    - *Ngoại hình 3D:* Vua Hải Tặc Gol D. Roger mặc chiến bào đỏ thẫm dây vàng, mũ ba góc đỏ đầu lâu vàng, ria mép đen đậm và Đại Kiếm Ace.
  - **Bậc 1 · Bá Vương Vua Hải Tặc Tối Thượng** (`roger_king_awakened`) — Thẻ thức tỉnh: `formcard_roger_king_awakened` (Hạng **SSS+** · Thanh Đại Đao Ace Rực Sét Đỏ-Đen · Supreme Kamusari)
    - *Ngoại hình 3D:* Trạng thái **Bá Vương Vua Hải Tặc Tối Thượng (Kamusari)**: bùng phát hào quang Haki Bá Vương vàng kim – đỏ rực (`#dc2626` / `#fde047`).

#### 4. Trang phục / Skin chuyên biệt & Tương thích
  - Chưa có skin độc quyền riêng; nhân vật tương thích đầy đủ với **11 trang phục dùng chung (`ALL`)** (Nguyên Bản + 10 bộ Arc/Seasonal 3D Outfit Kits ở Phần 2).

#### 5. Tệp Mô Hình 3D (`public/models/` & `model_manifest.json`)
  - Slot `roger_king_base` (*Gol D. Roger · Pirate King*, cao mục tiêu `3.35m`, viền `#fbbf24`): `/models/heroes/roger_king.glb` — **Có sẵn**
  - Slot `roger_king_awakened` (*Gol D. Roger · Sovereign of the Seas*, cao mục tiêu `3.44m`, viền `#ef4444`): `/models/heroes/roger_king.glb` — **Có sẵn**

---

<a id="phần-2--hệ-thống-10-bộ-3d-outfit-kits--danh-mục-43-trang-phục-skins"></a>
# PHẦN 2 · HỆ THỐNG 10 BỘ 3D OUTFIT KITS & DANH MỤC 43 TRANG PHỤC (SKINS)

## 2.1. Chi tiết cấu tạo 3D của 10 Bộ Modular Outfit Kits (`src/game/OutfitKits.ts`)

Khi người chơi trang bị một Skin có khai báo `outfitKit`, hệ thống sẽ đổi màu vật liệu áo/quần/điểm nhấn/hào quang theo `visualOverride` và gắn trực tiếp các mảnh phụ kiện 3D sau lên Rig nhân vật:

### Bộ Kit `wano_kimono` — Wano Kimono / Haori Samurai
- **Ẩn mũ mặc định (`hideHeadwear`):** Không
- **Phần đầu (Head):** Giữ nguyên mũ/tóc mặc định của nhân vật.
- **Phần thân (Torso):** 2 vạt ve áo Haori hoa văn sóng Seigaiha đỏ thẫm viền vàng (`#991b1b` / `#facc15`), 2 cầu vai giáp Samurai màu phụ, và dây thừng đai eo **Shimenawa** bện dày phát sáng nhẹ theo màu điểm nhấn.
- **Phần lưng (Back):** Cặp đuôi nơ thừng Shimenawa rủ chéo phía sau eo.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `egghead_future` — Egghead Future / Công Nghệ Vegapunk
- **Ẩn mũ mặc định (`hideHeadwear`):** Không
- **Phần đầu (Head):** **Kính chắn Holo bán trong suốt xanh cyan** (`#22d3ee`, phát sáng `#06b6d4`) ôm ngang mắt + 2 tai nghe liên lạc tròn gắn hai bên thái dương.
- **Phần thân (Torso):** Cổ áo công nghệ cao ôm cổ + **Lõi lò phản ứng DOM hình bát diện** phát sáng xanh cyan ngay giữa ngực.
- **Phần lưng (Back):** Cặp **ống đẩy phản lực kép (Jet Thrusters)** màu chủ đạo có 2 chùm lửa photon xanh cyan phía sau lưng.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `summer_beach` — Summer Beach / Mùa Hè Nhiệt Đới
- **Ẩn mũ mặc định (`hideHeadwear`):** Không
- **Phần đầu (Head):** **Kính râm mùa hè** tròng đen ánh xanh (`#0f172a` / `#38bdf8`) gọng đỏ san hô (`#f43f5e`) đặt ngang mắt.
- **Phần thân (Torso):** 2 vạt **Áo sơ mi hoa nhiệt đới Hawaii** nền xanh dương (`#0ea5e9`) in hoa vàng-hồng-trắng-cam mở ngực + **Vòng hoa Lei 10 bông** nhiều màu (đỏ, vàng, trắng, xanh ngọc) đeo quanh cổ.
- **Phần lưng (Back):** **Phao bơi tròn màu hồng san hô kẻ sọc vàng** (`#fb7185` / `#fef08a`) đeo sau lưng.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `film_red_coat` — Film Red Concert / Sân Khấu Ca Nhạc
- **Ẩn mũ mặc định (`hideHeadwear`):** Không
- **Phần đầu (Head):** **Micro tai nghe sân khấu (Stage Headset Mic)** vòng màu điểm nhấn kèm đầu micro cạnh khóe miệng.
- **Phần thân (Torso):** Khăn choàng sân khấu dày quấn quanh cổ (màu chủ đạo) + **Đai lưng bản lớn** phát sáng màu điểm nhấn.
- **Phần lưng (Back):** **Áo khoác đuôi dài sân khấu** phủ nửa thân sau + dải đuôi khăn choàng thả chéo phía sau vai trái.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `dressrosa_gladiator` — Dressrosa Gladiator / Đấu Sĩ Giác Đấu Lucy
- **Ẩn mũ mặc định (`hideHeadwear`):** **Có** (tự động ẩn mũ mặc định như Mũ Rơm, mũ Law, mũ Hải Quân...)
- **Phần đầu (Head):** **Mũ trụ Giác Đấu Sĩ bằng đồng** (`#d97706`) gắn **chùm lông mào đỏ rực** (`#dc2626`) chạy dọc đỉnh mũ *(ẩn mũ mặc định)*.
- **Phần thân (Torso):** Dây đai chéo ngực bằng đồng + **Giáp vai cầu tròn bằng đồng** ở bên vai phải.
- **Phần lưng (Back):** **Áo choàng ngắn Đấu Trường Corrida** màu đỏ rực (`#dc2626`).
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `whole_cake_tux` — Whole Cake Tuxedo / Tiệc Trà Hoàng Gia
- **Ẩn mũ mặc định (`hideHeadwear`):** **Có** (tự động ẩn mũ mặc định như Mũ Rơm, mũ Law, mũ Hải Quân...)
- **Phần đầu (Head):** **Mũ phớt lụa chóp cao (Top Hat)** màu phụ quấn dải ruy-băng màu điểm nhấn *(ẩn mũ mặc định)*.
- **Phần thân (Torso):** **Nơ bướm nhung cỡ lớn** 3D màu điểm nhấn thắt trước cổ áo.
- **Phần lưng (Back):** **Cặp đuôi áo Vest đuôi tôm xẻ đôi** lịch lãm rủ sau lưng (màu chủ đạo).
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `winter_drum` — Winter Drum Island / Mùa Đông Tuyết Phủ
- **Ẩn mũ mặc định (`hideHeadwear`):** **Có** (tự động ẩn mũ mặc định như Mũ Rơm, mũ Law, mũ Hải Quân...)
- **Phần đầu (Head):** **Mũ trùm đầu áo khoác tuyết** màu chủ đạo viền **vành lông cừu trắng xù** (`#f8fafc`) quanh mặt *(ẩn mũ mặc định)*.
- **Phần thân (Torso):** **Khăn len dày quàng cổ** màu điểm nhấn thả một vạt dài trước ngực phải.
- **Phần lưng (Back):** Không gắn phụ kiện lưng.
- **Phần tay (Hands):** **Đôi găng tay bọc lông trắng tròn giữ ấm** (`#f8fafc`) bao trọn cả hai bàn tay.

### Bộ Kit `marineford_war` — Marineford War / Chiến Trường Đỉnh Chiến
- **Ẩn mũ mặc định (`hideHeadwear`):** Không
- **Phần đầu (Head):** **Băng gạc trắng quấn ngang trán** (`#e2e8f0`) kiểu chiến binh bị thương.
- **Phần thân (Torso):** **3 vòng băng gạc y tế trắng quấn chéo quanh ngực và bụng**.
- **Phần lưng (Back):** **Áo choàng chiến trường rách 3 dải** (màu phụ) phấp phới sau lưng.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `conqueror_cape` — Conqueror Cape / Bá Vương Tím-Đen
- **Ẩn mũ mặc định (`hideHeadwear`):** **Có** (tự động ẩn mũ mặc định như Mũ Rơm, mũ Law, mũ Hải Quân...)
- **Phần đầu (Head):** **Vương Miện 5 chóp nhọn màu tím phát sáng** (`#a855f7`, emissive `#9333ea`) *(ẩn mũ mặc định)*.
- **Phần thân (Torso):** **Cặp cầu vai giáp tròn Đế Vương** màu tím phát sáng ở cả hai vai.
- **Phần lưng (Back):** **Áo choàng Bá Vương bản lớn** màu chủ đạo + **Vòng Hào Quang Haki tròn phát sáng tím** sau lưng.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

### Bộ Kit `emperor_gold_suit` — Emperor Gold Suit / Hoàng Kim Đế Vương
- **Ẩn mũ mặc định (`hideHeadwear`):** **Có** (tự động ẩn mũ mặc định như Mũ Rơm, mũ Law, mũ Hải Quân...)
- **Phần đầu (Head):** **Vương Miện Hoàng Kim 5 chóp phát sáng vàng ròng** (`#facc15`, emissive `#f59e0b`) *(ẩn mũ mặc định)*.
- **Phần thân (Torso):** **Cặp cầu vai giáp tròn Hoàng Kim** phát sáng ở cả hai vai.
- **Phần lưng (Back):** **Áo choàng Đế Vương bản lớn** màu chủ đạo + **Vòng Hào Quang Hoàng Kim** tỏa sáng sau lưng.
- **Phần tay (Hands):** Không gắn phụ kiện tay.

## 2.2. Danh sách 11 Trang Phục Dùng Chung Cho Toàn Bộ 42 Nhân Vật (`targetFighter: ALL`)

| STT | ID Skin | Tên trang phục | Độ hiếm | Arc | Bộ 3D Kit | Các mảnh trang phục (`kitPieces`) | Bảng màu (Chính / Phụ / Nhấn / Aura) | Giá / Nguồn mở khóa |
|---:|---|---|---|---|---|---|---|---|
| 1 | `skin_default` | **Nguyên Bản Đại Hải Trình** | `DEFAULT` | Nguyên Bản | `none` | Nguyên bản nhân vật | Giữ nguyên gốc | Mặc định / Miễn phí |
| 2 | `skin_wano_crimson` | **Chiến Bào Onigashima Đỏ Thẫm** | `EPIC` | Arc Wano | `wano_kimono` | Áo Haori Sóng Biển, Đai Lưng Shimenawa, Thước Giáp Samurai | `#991b1b` / `#111827` / `#facc15` / `#dc2626` | 4.500 Vàng / 180 Kim Cương |
| 3 | `skin_azure_cyber` | **Hải Tặc Lửa Xanh Cyber (Egghead)** | `LEGENDARY` | Arc Egghead | `egghead_future` | Kính Holo Tương Lai, Áo Giáp Photon, Giày Đẩy Đệm Khí | `#0f172a` / `#0284c7` / `#22d3ee` / `#06b6d4` | 9.500 Vàng / 380 Kim Cương / Mốc mời bạn 3 |
| 4 | `skin_summer_beach` | **Mùa Hè Bãi Biển Sabaody** | `EPIC` | Mùa Hè | `summer_beach` | Áo Sơ Mi Hoa Nhiệt Đới, Kính Râm Mùa Hè, Vòng Hoa & Phao Bơi | `#0ea5e9` / `#fde047` / `#f43f5e` / `#38bdf8` | 4.800 Vàng / 190 Kim Cương |
| 5 | `skin_film_red` | **Film Red Concert** | `LEGENDARY` | Film Red | `film_red_coat` | Áo Khoác Đuôi Dài Đỏ Đen, Khăn Choàng Sân Khấu, Đai Vàng Ca Sĩ | `#881337` / `#0f172a` / `#fbbf24` / `#e11d48` | 8.800 Vàng / 350 Kim Cương |
| 6 | `skin_dressrosa_lucy` | **Đấu Sĩ Lucy Dressrosa** | `EPIC` | Dressrosa | `dressrosa_gladiator` | Mũ Đấu Sĩ Chùm Lông, Giáp Vai Đồng, Áo Choàng Đấu Trường | `#b45309` / `#1e293b` / `#fbbf24` / `#d97706` | 5.200 Vàng / 210 Kim Cương |
| 7 | `skin_whole_cake_tux` | **Tiệc Trà Whole Cake** | `EPIC` | Whole Cake | `whole_cake_tux` | Mũ Phớt Chóp Cao, Nơ Bướm Lụa, Đuôi Áo Vest Hoàng Gia | `#4c0519` / `#090d16` / `#f472b6` / `#db2777` | 5.400 Vàng / 220 Kim Cương |
| 8 | `skin_winter_drum` | **Mùa Đông Drum Island** | `EPIC` | Mùa Đông | `winter_drum` | Mũ Lông Cừu Tuyết, Khăn Len Quàng Cổ, Găng Tay Giữ Ấm | `#1d4ed8` / `#f1f5f9` / `#38bdf8` / `#60a5fa` | 4.600 Vàng / 185 Kim Cương |
| 9 | `skin_marineford_war` | **Chiến Tranh Marineford** | `LEGENDARY` | Marineford | `marineford_war` | Băng Gạc Ngực Chiến Trường, Áo Choàng Rách Khói Lửa, Sẹo Chiến Tích | `#7c2d12` / `#1c1917` / `#fb923c` / `#ea580c` | 7.800 Vàng / 310 Kim Cương |
| 10 | `skin_void_conqueror` | **Hư Không Bá Vương Tím-Đen (Mythic VFX)** | `MYTHIC` | Hư Không | `conqueror_cape` | Vương Miện Sừng Hư Không, Áo Choàng Bá Vương, Vòng Hào Quang Haki | `#1e1035` / `#090212` / `#e879f9` / `#9333ea` | 680 Kim Cương |
| 11 | `skin_golden_sovereign` | **Hoàng Kim Đế Vương (Mythic Pass Tier 30)** | `MYTHIC` | Đế Vương | `emperor_gold_suit` | Vương Miện Hoàng Kim, Áo Choàng Lông Tứ Hoàng, Giáp Vai Đế Vương | `#f59e0b` / `#1c1917` / `#fef08a` / `#fbbf24` | 780 Kim Cương / Bounty Pass bậc 30 |

## 2.3. Danh sách 32 Trang Phục Chuyên Biệt Theo Nhân Vật

| STT | ID Skin | Nhân vật áp dụng | Tên trang phục | Độ hiếm | Arc | Bộ 3D Kit | Các mảnh trang phục (`kitPieces`) | Tệp `.glb` & Trạng thái |
|---:|---|---|---|---|---|---|---|---|
| 1 | `skin_nami_bikini_summer` | `nami_storm` | **Nami Chiến Đấu Bikini Đảo Người Cá & Mùa Hè** | `MYTHIC` | Đảo Người Cá & Mùa Hè | `summer_beach` | Bikini Xanh Ngọc Đảo Người Cá, Quần Jeans Cạp Thấp Log Pose, Gậy Clima-Tact Sét Vàng | `/models/outfits/nami_bikini_summer.glb` (Có sẵn) |
| 2 | `skin_nami_kunoichi_wano` | `nami_storm` | **Nami Kunoichi Onigashima** | `LEGENDARY` | Onigashima | `wano_kimono` | Y Phục Kunoichi Xanh Biển, Đai Lưng Lụa Đỏ Obi, Trâm Cài Tóc Hoa Anh Đào | `/models/outfits/nami_onigashima_kunoichi.glb` (Có sẵn) |
| 3 | `skin_robin_summer_resort` | `robin_bloom` | **Robin Bikini & Kính Râm Mùa Hè Dressrosa** | `MYTHIC` | Mùa Hè Dressrosa | `summer_beach` | Bikini Tím Hoa Hồng Nhiệt Đới, Khăn Sarong Biển Dressrosa, Kính Râm Thời Thượng | `/models/outfits/robin_summer_resort.glb` (Có sẵn) |
| 4 | `skin_robin_wano_geisha` | `robin_bloom` | **O-Robi Geisha Đảo Quỷ Wano** | `LEGENDARY` | Arc Wano | `wano_kimono` | Kimono Trắng Hoa Trà Đỏ, Quạt Giấy Nghệ Nhân, Trâm Cài Oiran Vàng | `/models/outfits/robin_wano_geisha.glb` *(chưa có file — dùng 3D Kit)* |
| 5 | `skin_boa_summer_empress` | `boa_empress` | **Nữ Hoàng Boa Bikini Hoàng Kim Đảo Nữ Nhi** | `MYTHIC` | Amazon Lily Mùa Hè | `summer_beach` | Bikini Lụa Đỏ Viền Hoàng Kim, Khăn Choàng Voan Nữ Đế, Khuyên Tai Xà Vương Vàng | `/models/outfits/boa_summer_empress.glb` (Có sẵn) |
| 6 | `skin_boa_stampede_gown` | `boa_empress` | **Nữ Đế Boa Lễ Phục Tím Stampede** | `LEGENDARY` | Stampede | `emperor_gold_suit` | Sườn Xám Xẻ Tà Tím Thẫm, Áo Choàng Lông Trắng Kuja, Vương Miện Xà Hoàng | `/models/outfits/boa_stampede_gown.glb` *(chưa có file — dùng 3D Kit)* |
| 7 | `skin_luffy_onigashima_coat` | `luffy`, `luffy_post_ts` | **Áo Choàng Tứ Hoàng Đỉnh Onigashima** | `MYTHIC` | Đỉnh Onigashima | `conqueror_cape` | Áo Choàng Đen Khoác Vai Tứ Hoàng, Áo Cardigan Đỏ Mở Ngực, Đai Lưng Lụa Tím-Vàng | `/models/outfits/luffy_onigashima_cape.glb` (Có sẵn) |
| 8 | `skin_luffy_egghead_astro` | `luffy`, `luffy_post_ts` | **Chiến Y Tương Lai Đảo Egghead** | `LEGENDARY` | Đảo Egghead | `egghead_future` | Áo Hoodie Tương Lai Vegapunk, Tai Nghe Liên Lạc Holo, Ủng Phản Lực DOM Shoes | `/models/outfits/luffy_egghead_astro.glb` (Có sẵn) |
| 9 | `skin_luffy_lucy_dressrosa` | `luffy`, `luffy_post_ts` | **Đấu Sĩ Giác Đấu Lucy Dressrosa** | `EPIC` | Đấu Trường Corrida | `dressrosa_gladiator` | Mũ Sắt Giác Đấu Sĩ Vàng, Râu Giả Cải Trang Lucy, Áo Sơ Mi Hoa Hướng Dương & Áo Choàng Đỏ | `/models/outfits/luffy_lucy_gladiator.glb` (Có sẵn) |
| 10 | `skin_luffy_enies_captain` | `luffy`, `luffy_post_ts` | **Thuyền Trưởng Lịch Lãm Strong World** | `LEGENDARY` | Strong World | `emperor_gold_suit` | Áo Vest Đen Mafia Hải Tặc, Cà Vạt Đỏ Thẫm, Áo Choàng Vai Đại Đội Trưởng | `/models/outfits/luffy_strong_world_suit.glb` *(chưa có file — dùng 3D Kit)* |
| 11 | `skin_zoro_onigashima_coat` | `zoro`, `zoro_pre_ts` | **Hắc Y Kiếm Hào Onigashima** | `MYTHIC` | Đột Kích Onigashima | `wano_kimono` | Hắc Y Choàng Dài Kiếm Hào, Đai Bụng Đỏ Thẫm Thắt Nơ, Tam Đao Enma Tỏa Hắc Hỏa | `/models/outfits/zoro_onigashima_coat.glb` (Có sẵn) |
| 12 | `skin_zoro_pre_ts_skypiea` | `zoro_pre_ts`, `zoro` | **Kiếm Sĩ Kính Bay Đảo Trời Skypiea** | `EPIC` | Arc Skypiea | `summer_beach` | Áo Ba Lỗ Xanh Navy Thợ Săn, Kính Phi Công Đảo Trời, Băng Tay Đen Chiến Đấu | `/models/outfits/zoro_skypiea_goggles.glb` *(chưa có file — dùng 3D Kit)* |
| 13 | `skin_sanji_stealth_black` | `sanji`, `sanji_pre_ts` | **Chiến Giáp Tàng Hình Germa 66 Stealth Black** | `MYTHIC` | Raid Suit Số 3 | `egghead_future` | Áo Choàng Chắn Đạn Số 3, Mặt Nạ & Kính Tàng Hình Germa, Ủng Phản Lực Nổi Trên Không | `/models/outfits/sanji_stealth_black.glb` (Có sẵn) |
| 14 | `skin_sanji_pre_ts_mr_prince` | `sanji_pre_ts`, `sanji` | **Mr. Prince Điệp Viên Cát Alabasta** | `EPIC` | Arc Alabasta | `whole_cake_tux` | Kính Tròn Xanh Mr. Prince, Áo Choàng Sa Mạc Rainbase, Vest Đen Lịch Lãm Đông Hải | `/models/outfits/sanji_mr_prince.glb` *(chưa có file — dùng 3D Kit)* |
| 15 | `skin_law_onigashima_cloak` | `law_surgeon` | **Áo Choàng Lông Vũ Wano Law** | `LEGENDARY` | Liên Minh Onigashima | `conqueror_cape` | Áo Choàng Lông Đen Vàng Corazon, Mũ Lông Đốm Tuyết Bắc Hải, Thanh Đại Đao Kikoku Bọc ROOM | `/models/outfits/law_onigashima_cloak.glb` (Có sẵn) |
| 16 | `skin_law_punk_hazard_coat` | `law_surgeon` | **Áo Choàng Thất Vũ Hải Punk Hazard Law** | `MYTHIC` | Punk Hazard | `winter_drum` | Áo Dài Đen Huy Hiệu Trái Tim, Mũ Lông Trắng Tuyết Lạnh, Hào Quang Phẫu Thuật Tím Xanh | `/models/outfits/law_punk_hazard_coat.glb` *(chưa có file — dùng 3D Kit)* |
| 17 | `skin_enel_moon_emperor` | `enel_god` | **Lôi Đế Vương Quốc Mặt Trăng Fairy Vearth** | `MYTHIC` | Fairy Vearth | `emperor_gold_suit` | Vòng Trống Lôi Thần Bạch Kim, Áo Choàng Đế Vương Mặt Trăng, Trượng Hoàng Kim Nonosama | `/models/outfits/enel_moon_emperor.glb` *(chưa có file — dùng 3D Kit)* |
| 18 | `skin_enel_skypiea_gold` | `enel_god` | **Chúa Trời Hoàng Kim Đền Thượng Skypiea** | `EPIC` | Đảo Trời Skypiea | `conqueror_cape` | Khăn Trùm Đầu Trắng Chúa Trời, Quần Thụng Cam Hoa Văn Shandora, Vòng Vàng Cổ Tay Đúc Nóng | `/models/outfits/enel_skypiea_gold.glb` *(chưa có file — dùng 3D Kit)* |
| 19 | `skin_katakuri_crimson_biker` | `katakuri_mochi` | **Chiến Thần Da Thuộc Gai Tím Bá Vương** | `MYTHIC` | Thế Giới Gương | `conqueror_cape` | Giáp Vai Đinh Nhọn Hắc Kim, Hình Xăm Cánh Dơi Đỏ Lộ Ngực, Đinh Ba Mogura Quấn Haki Đỏ-Đen | `/models/outfits/katakuri_crimson_biker.glb` *(chưa có file — dùng 3D Kit)* |
| 20 | `skin_katakuri_tea_party` | `katakuri_mochi` | **Tư Lệnh Tiệc Trà Khăn Lông Trắng** | `EPIC` | Whole Cake Island | `whole_cake_tux` | Khăn Choàng Lông Trắng Che Miệng, Găng Tay Da Tư Lệnh Ngọt, Ủng Chiến Binh Cựa Sắt | `/models/outfits/katakuri_tea_party.glb` *(chưa có file — dùng 3D Kit)* |
| 21 | `skin_chopper_samurai_armor` | `chopper_monster` | **Chiến Giáp Võ Sĩ Chopperemon Wano** | `MYTHIC` | Arc Wano | `wano_kimono` | Mũ Giáp Sừng Vàng Kabuto, Giáp Lụa Xanh Lá Ninja Chopperemon, Hào Quang Hoa Anh Đào Drum | `/models/outfits/chopper_samurai_armor.glb` *(chưa có file — dùng 3D Kit)* |
| 22 | `skin_chopper_egghead_astro` | `chopper_monster` | **Bác Sĩ Tương Lai Phi Hành Gia Egghead** | `EPIC` | Đảo Egghead | `egghead_future` | Mũ Bảo Hộ Sừng Holo Hồng, Áo Khoác Phòng Thí Nghiệm Vegapunk, Ba Lô Y Tế Phản Lực | `/models/outfits/chopper_egghead_astro.glb` *(chưa có file — dùng 3D Kit)* |
| 23 | `skin_fujitora_nebula_admiral` | `fujitora_gravity` | **Đại Đô Đốc Áo Choàng Tinh Vân Vũ Trụ** | `MYTHIC` | Thánh Địa Mary Geoise | `conqueror_cape` | Áo Choàng Công Lý Thêu Tinh Vân, Trượng Đao Hắc Kim Yakuza, Vòng Vẫn Thạch Bay Quanh Thân | `/models/outfits/fujitora_nebula_admiral.glb` *(chưa có file — dùng 3D Kit)* |
| 24 | `skin_fujitora_dressrosa_yukata` | `fujitora_gravity` | **Kiếm Khách Mù Lãng Tử Dressrosa** | `EPIC` | Arc Dressrosa | `wano_kimono` | Yukata Tím Trầm Lãng Khách, Băng Cổ Tay Quấn Vải Trắng, Guốc Gỗ Geta Truyền Thống | `/models/outfits/fujitora_dressrosa_yukata.glb` *(chưa có file — dùng 3D Kit)* |
| 25 | `skin_magellan_crimson_warden` | `magellan_venom` | **Diêm Vương Độc Long Kinjite Đỏ Thẫm** | `MYTHIC` | Tầng 6 Vĩnh Ngục | `conqueror_cape` | Đôi Cánh Quỷ Đỏ Rực Kinjite, Sừng Ác Ma Bọc Kịch Độc, Quân Phục Ngục Trưởng Đen Viền Vàng | `/models/outfits/magellan_crimson_warden.glb` *(chưa có file — dùng 3D Kit)* |
| 26 | `skin_magellan_iron_warden` | `magellan_venom` | **Thiết Giáp Ngục Trưởng Impel Down** | `EPIC` | Đại Ngục Impel Down | `marineford_war` | Cầu Vai Đầu Lâu Hải Quân Ngục Tối, Áo Khoác Da Chống Axit, Xiềng Xích Hải Lâu Thạch | `/models/outfits/magellan_iron_warden.glb` *(chưa có file — dùng 3D Kit)* |
| 27 | `skin_sengoku_golden_nirvana` | `sengoku_buddha` | **Phật Tổ Niết Bàn Giáp Hoàng Kim** | `MYTHIC` | Tổng Bộ Marineford | `emperor_gold_suit` | Vòng Hào Quang Chín Mặt Trời, Áo Choàng Thủy Sư Đô Đốc Dát Vàng, Chuỗi Tràng Hạt Hoàng Kim | `/models/outfits/sengoku_golden_nirvana.glb` *(chưa có file — dùng 3D Kit)* |
| 28 | `skin_sengoku_prime_admiral` | `sengoku_buddha` | **Đô Đốc Sengoku Thời Hoàng Kim Edd War** | `LEGENDARY` | Kỷ Nguyên Roger & Garp | `marineford_war` | Lễ Phục Đen Đô Đốc Thời Trẻ, Mũ Hải Quân Chim Hải Âu, Găng Tay Chiến Lược Haki Đen | `/models/outfits/sengoku_prime_admiral.glb` *(chưa có file — dùng 3D Kit)* |
| 29 | `skin_ace_wano_ronin` | `ace_flame` | **Hỏa Quyền Du Hiệp Nón Trúc Wano** | `MYTHIC` | Ký Ức Làng Amigasa | `wano_kimono` | Nón Trúc Đan Tay Kasa Đỏ, Áo Haori Lửa Xoáy Hiken, Vòng Cổ Hạt Đỏ & Dao Găm Hải Tặc | `/models/outfits/ace_wano_ronin.glb` *(chưa có file — dùng 3D Kit)* |
| 30 | `skin_ace_alabasta_cloak` | `ace_flame` | **Lữ Khách Sa Mạc Áo Choàng Alabasta** | `EPIC` | Arc Alabasta | `dressrosa_gladiator` | Áo Choàng Trắng Chắn Bão Cát, Mũ Cao Bồi Cam Biểu Tượng Cười-Buồn, Đai Lưng Chữ A Bạc | `/models/outfits/ace_alabasta_cloak.glb` *(chưa có file — dùng 3D Kit)* |
| 31 | `skin_blackbeard_hachinosu_king` | `blackbeard_dark` | **Bá Chúa Đảo Hải Tặc Hachinosu** | `MYTHIC` | Đảo Hải Tặc Hachinosu | `emperor_gold_suit` | Mũ Ba Góc Đính Lông Vũ Tứ Hoàng, Áo Khoác Lông Thú Đen Viền Vàng, Mười Chiếc Nhẫn Bảo Ngọc Cướp Biển | `/models/outfits/blackbeard_hachinosu_king.glb` *(chưa có file — dùng 3D Kit)* |
| 32 | `skin_blackbeard_marineford_coat` | `blackbeard_dark` | **Thuyền Trưởng Áo Choàng Đen Marineford** | `LEGENDARY` | Đỉnh Chiến Marineford | `marineford_war` | Áo Choàng Thuyền Trưởng Đen Tuyền, Ba Khẩu Súng Ngắn Giắt Đai Đỏ, Quả Cầu Chấn Động & Khói Đen Yami | `/models/outfits/blackbeard_marineford_coat.glb` *(chưa có file — dùng 3D Kit)* |

---

# PHẦN 3 · DANH MỤC 10 THÚ CƯNG ĐỒNG HÀNH (COMPANION PETS)

Nguồn: `shared/petsCatalog.ts` (`PETS_CATALOG`) và `public/models/pets/*.glb`.

| STT | ID Pet | Tên & Danh hiệu | Độ hiếm | Hình dạng & Mô tả chi tiết | Màu sắc & Chuyển động 3D | Món ăn yêu thích | Tệp 3D `.glb` |
|---:|---|---|---|---|---|---|---|
| 1 | `pet_karoo` | **Vịt Siêu Tốc Karoo (Alabasta)**<br>*Vương Quốc Cát Alabasta* | `RARE` | Đội trưởng Đội Vịt Siêu Tốc trung thành bậc nhất của Công chúa Vivi, đội mũ len đốm và đeo bình nước băng qua bão cát để tiếp sức cho chủ nhân. *(Buff: +4% Tốc Độ Di Chuyển & +6% Vàng Trận)* | Chính `#facc15`, Phụ `#38bdf8`, Aura `#fde047` · Kiểu đi `GROUND_HOP` · Tỷ lệ `0.58` · Cao bay `0` | 🌾 Nước Mát Oasis & Hạt Ngũ Cốc | `/models/pets/pet_karoo_duck.glb` (Có sẵn) |
| 2 | `pet_kungfu_dugong` | **Hải Cẩu Võ Sư Kung-Fu Dugong**<br>*Bờ Biển Võ Đường Alabasta* | `EPIC` | Đệ tử ruột bái Luffy làm sư phụ! Mang mai rùa lục bảo sau lưng và đai trán võ đạo, tung quyền cước Haki cực kỳ nhiệt huyết bên cạnh chủ nhân. *(Buff: +6% Công Kích & +8% Phá Giáp)* | Chính `#10b981`, Phụ `#ef4444`, Aura `#34d399` · Kiểu đi `GROUND_MARTIAL` · Tỷ lệ `0.54` · Cao bay `0` | 🍖 Thịt Hải Vương Nướng Đậm Đà | `/models/pets/pet_kungfu_dugong.glb` (Có sẵn) |
| 3 | `pet_laboon` | **Cá Voi Đảo Đôi Laboon**<br>*Mũi Sinh Đôi Reverse Mountain* | `EPIC` | Chú cá voi khổng lồ mang biểu tượng Mũ Rơm khắc trên trán, giữ trọn lời hứa 50 năm cùng nhạc công Brook và che chắn sóng dữ cho đồng đội. *(Buff: +140 Máu Tối Đa & +5% Giáp)* | Chính `#38bdf8`, Phụ `#818cf8`, Aura `#7dd3fc` · Kiểu đi `FLOAT_SPIRIT` · Tỷ lệ `0.64` · Cao bay `0.25` | 🎵 Mực Khổng Lồ & Giai Điệu Binks Sake | `/models/pets/pet_laboon_whale.glb` (Có sẵn) |
| 4 | `pet_bepo` | **Gấu Võ Thuật Bepo (Băng Heart)**<br>*Hoa Tiêu Băng Hải Tặc Heart · Zou* | `LEGENDARY` | Tộc Mink gấu trắng mặc đồ bay màu cam của Trafalgar Law — vừa đáng yêu hay xin lỗi vừa bùng nổ cước pháp Sulong chí mạng khi chủ nhân lâm nguy! *(Buff: +8% Tỷ Lệ Chí Mạng & +12% ST Chí Mạng)* | Chính `#f97316`, Phụ `#f8fafc`, Aura `#fb923c` · Kiểu đi `GROUND_MARTIAL` · Tỷ lệ `0.58` · Cao bay `0` | 🍧 Kem Đá Tuyết Bắc Cực & Cá Hồi | `/models/pets/pet_bepo_bear.glb` (Có sẵn) |
| 5 | `pet_denden_gold` | **Ốc Sên Truyền Tin Hoàng Kim**<br>*Báu Vật Tổng Bộ & Kho Báu Đại Hải Trình* | `LEGENDARY` | Ốc sên truyền tin đúc bằng vàng ròng nguyên khối phát sóng Haki tài lộc Purupuru — nhân bội chiến lợi phẩm Beri và khuếch đại tốc tích Nộ toàn trận! *(Buff: +20% Vàng Trận & +12% Tốc Tích Nộ)* | Chính `#eab308`, Phụ `#fef08a`, Aura `#facc15` · Kiểu đi `GROUND_HOP` · Tỷ lệ `0.5` · Cao bay `0` | 🥬 Lá Bắp Cải Ngọc Lục Bảo | `/models/pets/pet_denden_gold.glb` (Có sẵn) |
| 6 | `pet_chopper_chibi` | **Bác Sĩ Tuần Lộc Chopper Kẹo Bông**<br>*Vương Quốc Hoa Anh Đào Drum · Băng Mũ Rơm* | `LEGENDARY` | Thần y tuần Lộc mũi xanh đội mũ hồng chữ X huyền thoại! Đi theo rải phấn hoa anh đào Sakura và túi thuốc Rumble hồi phục sinh lực liên tục trong giao tranh. *(Buff: Hồi +18 HP mỗi 3 giây trong trận & +180 Máu Tối Đa!)* | Chính `#f472b6`, Phụ `#38bdf8`, Aura `#f9a8d4` · Kiểu đi `GROUND_HOP` · Tỷ lệ `0.56` · Cao bay `0` | 🍭 Kẹo Bông Gòn Ngọt Lịm | `/models/pets/pet_chopper_chibi.glb` (Có sẵn) |
| 7 | `pet_zeus` | **Mây Thần Sấm Zeus**<br>*Đảo Bánh Whole Cake · Bạn Đồng Hành Clima-Tact* | `MYTHIC` | Đám mây linh hồn đội mũ lưỡi trai tinh nghịch mang dòng điện sấm sét vạn vôn! Bay lượn quanh vai chủ nhân, phóng hồ quang lôi điện cường hóa sát thương kỹ năng. *(Buff: +12% Sát Thương Kỹ Năng & Giật Sét Hỗ Trợ!)* | Chính `#38bdf8`, Phụ `#facc15`, Aura `#67e8f9` · Kiểu đi `FLOAT_CLOUD` · Tỷ lệ `0.62` · Cao bay `0.55` | ⚡ Trứng Mây Sấm Sét Nami | `/models/pets/pet_zeus_cloud.glb` (Có sẵn) |
| 8 | `pet_prometheus` | **Mặt Trời Lửa Prometheus**<br>*Lãnh Địa Tứ Hoàng Totto Land · Onigashima* | `MYTHIC` | Mặt trời rực lửa mang linh hồn Tứ Hoàng với nụ cười rực cháy bất diệt! Tỏa hào quang thái dương thiêu đốt xung quanh đấu sĩ và bứt phá mạnh mẽ Công Kích. *(Buff: +15% Công Kích & Đòn Đánh Gây Thiêu Đốt!)* | Chính `#f97316`, Phụ `#ef4444`, Aura `#fb923c` · Kiểu đi `FLOAT_SPIRIT` · Tỷ lệ `0.64` · Cao bay `0.62` | 🔥 Ngọn Lửa Thái Dương Nguyên Bản | `/models/pets/pet_prometheus_sun.glb` (Có sẵn) |
| 9 | `pet_ragnir_squirrel` | **Sóc Sét Thần Thoại Ratatoskr (Elbaf)**<br>*Thánh Địa Chiến Binh Khổng Lồ Elbaf · Cây Thế Giới Yggdrasil* | `MYTHIC` | Thần thú sóc tím-hoàng kim phóng tia chớp Haki Ragnir trên tán cây Yggdrasil xứ Elbaf! Linh vật độc quyền Sự Kiện Nạp Tích Lũy ban phát tốc hồi Nộ và sát thương chí mạng sấm rền. *(Buff: +18% ST Chí Mạng, +15% Tốc Hồi Nộ & +250 HP!)* | Chính `#a855f7`, Phụ `#facc15`, Aura `#c084fc` · Kiểu đi `FLOAT_SPIRIT` · Tỷ lệ `0.56` · Cao bay `0.38` | 🌰 Hạt Dẻ Sấm Sét Yggdrasil | `/models/pets/pet_ragnir_squirrel.glb` (Có sẵn) |
| 10 | `pet_sunny_spirit` | **Linh Hồn Sư Tử Tàu Thousand Sunny**<br>*Chiến Hạm Vua Hải Tặc Tương Lai · Tân Thế Giới* | `MYTHIC` | Tinh linh Klabautermann hóa thân từ đầu sư tử vàng rực của chiến hạm Thousand Sunny! Tỏa hào quang Gaon Cannon hoàng kim hộ mệnh chủ nhân ở cả Sảnh Chờ lẫn Đấu Trường 3D. *(Buff: +350 Máu Tối Đa, +16% Toàn Bộ Sát Thương & +30% Truy Nã!)* | Chính `#fbbf24`, Phụ `#ef4444`, Aura `#fde047` · Kiểu đi `FLOAT_SPIRIT` · Tỷ lệ `0.68` · Cao bay `0.5` | 👑 Cola Siêu Năng Lượng Franky & Thịt Đại Tiệc | `/models/pets/pet_sunny_spirit.glb` (Có sẵn) |

---

# PHẦN 4 · KIỂM KÊ TÀI NGUYÊN MÔ HÌNH 3D HIỆN CÓ (`public/models/`)

- **Hero GLB (`public/models/heroes/`):** **64** tệp
  - `ace_flame.glb`, `akainu_magma.glb`, `aokiji_frost.glb`, `bigmom_soul.glb`, `blackbeard_dark.glb`, `boa_empress.glb`, `brook_pre_ts.glb`, `brook_soul.glb`, `chopper_base.glb`, `chopper_monster.glb`, `chopper_pre_ts.glb`, `doflamingo_string.glb`, `enel_amaru.glb`, `enel_god.glb`, `franky_cyborg.glb`, `franky_pre_ts.glb`, `fujitora_gravity.glb`, `garp_fist.glb`, `jinbe_tide.glb`, `kaido_base.glb`, `kaido_dragon.glb`, `kaido_flamedragon.glb`, `kaido_hybrid.glb`, `katakuri_mochi.glb`, `kizaru_light.glb`, `law_surgeon.glb`, `loki_base.glb`, `loki_dragon.glb`, `loki_hybrid.glb`, `loki_ragnir.glb`, `luffy_gear2.glb`, `luffy_gear3.glb`, `luffy_gear4_boundman.glb`, `luffy_gear4_snakeman.glb`, `luffy_post_ts.glb`, `luffy_pre_ts.glb`, `magellan_demon.glb`, `magellan_venom.glb`, `marco_phoenix.glb`, `nami_pre_ts.glb`, `nami_storm.glb`, `rayleigh_dark.glb`, `rayleigh_haki.glb`, `robin_bloom.glb`, `robin_pre_ts.glb`, `roger_king.glb`, `sanji_base.glb`, `sanji_diable.glb`, `sanji_ifrit.glb`, `sanji_pre_ts.glb`, `sanji_pre_ts_classic.glb`, `sengoku_base.glb`, `sengoku_buddha.glb`, `shanks_crimson.glb`, `smoker_logia.glb`, `smoker_white.glb`, `usopp_snipe.glb`, `usopp_sogeking.glb`, `whitebeard_quake.glb`, `zoro_asura.glb`, `zoro_base.glb`, `zoro_koh.glb`, `zoro_pre_ts.glb`, `zoro_pre_ts_classic.glb`
- **Outfit GLB (`public/models/outfits/`):** **10** tệp có sẵn trên đĩa
  - `boa_summer_empress.glb`, `law_onigashima_cloak.glb`, `luffy_egghead_astro.glb`, `luffy_lucy_gladiator.glb`, `luffy_onigashima_cape.glb`, `nami_bikini_summer.glb`, `nami_onigashima_kunoichi.glb`, `robin_summer_resort.glb`, `sanji_stealth_black.glb`, `zoro_onigashima_coat.glb`
  - *Lưu ý kỹ thuật:* Hiện có **22** skin chuyên biệt đã khai báo đường dẫn `modelPath` trong `SKIN_CATALOG` nhưng chưa có tệp `.glb` vật lý trong `public/models/outfits/` (hiện game hiển thị bằng màu `visualOverride` + bộ 3D `OutfitKits.ts`): `robin_wano_geisha.glb`, `boa_stampede_gown.glb`, `luffy_strong_world_suit.glb`, `zoro_skypiea_goggles.glb`, `sanji_mr_prince.glb`, `law_punk_hazard_coat.glb`, `enel_moon_emperor.glb`, `enel_skypiea_gold.glb`, `katakuri_crimson_biker.glb`, `katakuri_tea_party.glb`, `chopper_samurai_armor.glb`, `chopper_egghead_astro.glb`, `fujitora_nebula_admiral.glb`, `fujitora_dressrosa_yukata.glb`, `magellan_crimson_warden.glb`, `magellan_iron_warden.glb`, `sengoku_golden_nirvana.glb`, `sengoku_prime_admiral.glb`, `ace_wano_ronin.glb`, `ace_alabasta_cloak.glb`, `blackbeard_hachinosu_king.glb`, `blackbeard_marineford_coat.glb`.
- **Pet GLB (`public/models/pets/`):** **10** tệp
  - `pet_bepo_bear.glb`, `pet_chopper_chibi.glb`, `pet_denden_gold.glb`, `pet_karoo_duck.glb`, `pet_kungfu_dugong.glb`, `pet_laboon_whale.glb`, `pet_prometheus_sun.glb`, `pet_ragnir_squirrel.glb`, `pet_sunny_spirit.glb`, `pet_zeus_cloud.glb`
- **Bộ Luffy Pre-TS FBX (`public/models/luffy/`):** **11** tệp (9 file animation `.fbx` + 2 texture `.png`)
- **Bộ Luffy Gear 5 GLB (`public/models/luffy-gear5/`):** **3** tệp (`luffy-gear5.glb`, `luffy-gear5-fast.glb`, `luffy-gear5-rigged.glb`)
