# PROMPT: Làm lại toàn bộ trang phục (skin) sát anime One Piece cho mọi tướng

> Dán toàn bộ file này cho AI agent làm việc trong repo `One piece game`.
> Mẫu chuẩn đã làm xong: 2 skin của Luffy (mục 1). Mọi skin khác phải đạt chất lượng ngang hoặc hơn mẫu này.

---

> **Cập nhật 2026-12-08, cách làm đã đổi:** người dùng chê bản ghép model Tripo. Cách đúng là làm như các bộ Luffy của Anti: **giữ nguyên model anime của tướng** (lưới, bộ xương, 8 animation), **vẽ lại texture theo vùng màu** và **tự dựng phụ kiện gắn vào xương** (mũ, sừng, áo choàng, vũ khí). Model Tripo dùng làm mẫu thiết kế; khi phải khớp sát mẫu thì cắt riêng các phụ kiện cứng (mũ, áo choàng, vũ khí, đai, ủng) từ model Tripo rồi gắn lên model anime (xem nhánh `elbaf_viking`), không lấy mặt và thân của Tripo. Mẫu chuẩn: `scripts/luffy_outfit_builder.py`, đã tạo `luffy_white_fur_jacket_v2.glb` và `luffy_elbaf_viking_v4.glb`. Với mỗi tướng, viết một bộ hàm tương tự (bảng màu theo vùng texture + phụ kiện). Chỉ dùng `outfit_pipeline.py` (mục 2–3) khi tướng chưa có model gốc đủ đẹp.

## 0. Mục tiêu và tiêu chuẩn chất lượng

**Mục tiêu:** mỗi skin trong `SKIN_CATALOG` (`shared/economyCatalog.ts`) có một model 3D riêng nhìn giống anime. Đúng trang phục theo arc, đúng màu, đúng phụ kiện. Model phải cử động mượt với đủ 8 animation của game: `idle`, `run`, `attack`, `skill`, `ultimate`, `dash`, `jump`, `hit`.

**Không chấp nhận:**
- Model dựng từ khối hộp, trụ, cầu ghép lại (kiểu `OutfitKits.ts` hay các GLB "⚠️ thô" dưới 8.000 đỉnh).
- Mất tay, bàn tay lơ lửng, lưới rách khi cử động, tóc hoặc áo choàng bị kéo dài như tấm ván.
- Còn đế tượng, giá đỡ, khối đá trang trí, chữ, logo.
- Sai nhân vật, sai trang phục so với tên skin, hoặc màu lệch hẳn so với anime.

**Thông số kỹ thuật của mỗi file GLB đầu ra:**
| Hạng mục | Yêu cầu |
|---|---|
| Đa giác | 15.000–40.000 mặt (tướng khổng lồ như Kaido, Big Mom, Loki tối đa 60.000) |
| Ảnh texture | 1 ảnh màu 2048×2048 JPEG, chất lượng ~88 |
| Dung lượng | ≤ 5 MB |
| Bộ xương | Đúng bộ xương của model tướng gốc, giữ nguyên tên xương |
| Animation | Đủ 8 animation của tướng gốc |
| Kích thước | Cao bằng tướng gốc, chân chạm mặt đất (z = 0), mặt nhìn cùng hướng tướng gốc |

---

## 1. Mẫu chuẩn đã làm (học theo đúng cách này)

| Skin | File | Nguồn | Ghi chú |
|---|---|---|---|
| `skin_luffy_elbaf_viking` | `public/models/outfits/luffy_elbaf_viking_v4.glb` | Tượng Tripo "Luffy warrior of Elbaf" | Thân và mặt anime gốc; mũ sừng, áo choàng lông, chùy, đai khố, ủng cắt từ Tripo (`luffy_outfit_builder.py --outfit elbaf_viking --ref`) |
| `skin_luffy_white_fur_jacket` (skin mới) | `public/models/outfits/luffy_white_fur_jacket_v2.glb` | Tripo "Luffy white jacket red shorts" | Model đứng tay buông, không cần tách |

Skin mới đã được thêm vào `SKIN_CATALOG`, `BUILTIN_SKIN_MODEL_PATHS` và `VERIFIED_OUTFIT_GLB_PATHS` trong `src/game/UniversalAnimeModelLoader.ts`, kèm ảnh `public/assets/portraits/outfits/skin_luffy_white_fur_jacket.jpg`. File GLB cũ `luffy_elbaf_viking.glb` (bộ mất tay) vẫn giữ nguyên, không còn được dùng.

**Mẫu thứ 3 bị hỏng:** `/mnt/e/model_glb/tripo_monkey-d-luffy-wearing-a-red-ssg-jumpsuit-...glb` chỉ nặng 1,2 KB và là một mặt phẳng 4 đỉnh, tức bản tải về từ Tripo bị lỗi. Phải tải lại từ Tripo rồi chạy quy trình ở mục 3 để làm skin `skin_luffy_egghead_astro`.

---

## 2. Công cụ có sẵn trong repo

### `scripts/outfit_pipeline.py`
Chạy bằng Blender 4.2 (`blender` có sẵn trong WSL). Biến một model tĩnh, chưa có xương, thành trang phục chơi được.

Script làm các bước sau:
1. Xoay, thu phóng và căn model mới khớp với tướng gốc.
2. Tự dò tư thế tay chân của model mới, bằng cách xoay xương của tướng gốc cho khớp.
3. Chép trọng số xương theo vùng (đầu, thân, tay trên, cẳng tay, bàn tay, đùi, bắp chân, bàn chân), nên tóc không bị vai kéo và tay không bị thân kéo.
4. Làm mượt trọng số, gộp đỉnh trùng ở đường may UV để lưới không rách.
5. Đưa model về tư thế chữ T của bộ xương, giữ nguyên 8 animation.
6. Giảm đa giác, nén ảnh, xuất GLB, rồi chụp 4 ảnh kiểm tra (`idle`, `run`, `attack`, `skill`) có mặt sàn.

```bash
blender -b --python scripts/outfit_pipeline.py -- \
  --base public/models/heroes/<model_tuong_goc>.glb \
  --outfit <model_tripo>.glb \
  --rotz -90 \
  --out public/models/outfits/<ten_skin>.glb \
  --preview /tmp/preview_<ten_skin>
# thêm --cape nếu có áo choàng / váy / áo dài chạm gần đất
```

`--rotz` là góc xoay để model nhìn về hướng của tướng gốc. Model Tripo thường nhìn về +X, nên dùng `-90`. Nếu ảnh kiểm tra thấy lưng hoặc mặt nghiêng thì thử `90`, `0` hoặc `180`.

### `scripts/outfit_crop_figure.py`
Dùng cho model Tripo dạng tượng có đế, khối trang trí hoặc vật dựng bên cạnh. Script cắt bỏ phần dưới `zmin` và phần có `x < xmin`, chỉ giữ khối liền lớn nhất, giảm còn khoảng 60.000 mặt, rồi xuất 3 ảnh trước, cạnh, sau.

```bash
blender -b --python scripts/outfit_crop_figure.py -- <tuong.glb> <da_tach.glb> /tmp/crop <zmin> <xmin>
```

Cách tìm `zmin` và `xmin`: đọc mảng `POSITION` trong GLB rồi lập biểu đồ theo chiều cao. Đế là các lớp rộng nhất ở đáy. Khối trang trí là phần lệch hẳn khỏi bóng nhân vật. Đây đúng là cách đã làm với tượng Elbaf (`zmin=-0.36`, `xmin=-0.075`). Luôn xem 3 ảnh xuất ra trước khi chạy pipeline.

### MCP đã nối cho project
- **`tripo`**: tạo model 3D từ chữ hoặc ảnh. Lần đầu phải đăng nhập qua `/mcp`. Skill hướng dẫn: `.claude/skills/tripo-studio-mcp`.
- **`blender-mcp`, `blender-mcp-ultra`**: điều khiển Blender đang mở, dùng để sửa tay (xoá mảnh thừa, tô lại trọng số).

---

## 3. Quy trình cho từng skin

### Bước 1: Viết prompt Tripo theo đúng anime
Dùng mẫu sau, thay phần trong `<>` bằng mô tả trong `SKIN_CATALOG` (`name`, `description`, `kitPieces`, `arcLabel`) và trang phục canon trong anime:

```
<Tên nhân vật> from One Piece anime, <arc> arc outfit: <mô tả trang phục từng món, màu chính xác>,
<kiểu tóc, màu tóc, sẹo/đặc điểm nhận dạng>, full body, standing in A-pose with arms slightly away
from the body, legs slightly apart, facing camera, neutral expression, anime cel-shaded style,
official One Piece character design, clean separated fingers, no base, no stand, no pedestal,
no props on the ground, no background, single character, game-ready
```

Quy tắc bắt buộc:
- **Tư thế chữ A**, tay cách thân. Không dùng tư thế động: ngồi, nhảy, khoanh tay, tay cầm vũ khí giơ cao.
- **Không có đế hoặc giá đỡ.** Nếu Tripo vẫn tạo đế thì dùng `outfit_crop_figure.py`.
- **Vũ khí đeo sát người** (kiếm đeo hông, chùy đeo lưng) thì được giữ. Vũ khí cầm tay để riêng, game có hệ thống vũ khí khác.
- **Ưu tiên tạo từ ảnh:** nếu có ảnh anime chính thức của trang phục, dùng tính năng ảnh sang 3D của Tripo. Kết quả sát anime hơn tạo từ chữ.
- **Chất lượng Tripo:** chọn texture HD, tối đa khoảng 50.000 mặt nếu có tùy chọn.

### Bước 2: Tải GLB về, kiểm tra file
- File phải lớn hơn 100 KB. Bản 1–2 KB là tải lỗi, như mẫu SSG.
- Phải có texture. Mở thử bằng Blender, hoặc đọc phần JSON của GLB.
- Lưu vào `/mnt/e/model_glb/` với tên `<skin_id>.glb`.

### Bước 3: Tách đế nếu cần, rồi chạy pipeline
Chọn `--base` theo cột "Model gốc" trong bảng ở mục 6, tức model của tướng mà skin này thuộc về.

### Bước 4: Duyệt ảnh kiểm tra (bắt buộc, xem bằng mắt)
Mở 4 ảnh `idle`, `run`, `attack`, `skill`. Chỉ đạt khi **cả 4 ảnh** đều:
- [ ] Mặt nhìn về phía trước, đúng nhân vật, đúng trang phục.
- [ ] Đủ hai tay, hai bàn tay nằm đúng chỗ, không kéo dài, không lơ lửng.
- [ ] Không có gai nhọn, sợi mảnh, lỗ rách trên quần áo, tóc hay giày.
- [ ] Tóc và mũ đi theo đầu. Áo choàng không loe ngang khi ngồi thấp.
- [ ] Chân chạm sàn, không lún sâu, không bay.

Nếu lỗi thì chỉnh theo bảng sau, rồi chạy lại:
| Lỗi | Cách sửa |
|---|---|
| Model quay lưng hoặc nằm nghiêng | Đổi `--rotz` |
| Tay kéo dài như tấm ván | Model gốc không ở tư thế chữ A. Tạo lại Tripo với tư thế chữ A |
| Áo choàng, váy rách hoặc loe theo chân | Thêm `--cape` |
| Quần short bị kéo theo ngực | Bỏ `--cape` |
| Vài sợi mảnh ở vạt áo, khố | Xoá mảnh đó bằng blender-mcp, hoặc chấp nhận nếu nhỏ |
| Tóc, mũ bị vai kéo | Kiểm tra xương cổ có tên `Head_Neck` không (xem mục 4) |

### Bước 5: Đăng ký vào game
Với mỗi skin:
1. `src/game/UniversalAnimeModelLoader.ts`:
   - Thêm đường dẫn vào `VERIFIED_OUTFIT_GLB_PATHS`.
   - Thêm hoặc sửa dòng của skin trong `BUILTIN_SKIN_MODEL_PATHS`.
2. `shared/economyCatalog.ts`: đặt `modelPath` của skin trỏ tới file mới. Skin mới thì thêm một khối đầy đủ trường như `skin_luffy_white_fur_jacket`.
3. **Không ghi đè** file GLB cũ. Đặt tên mới (ví dụ thêm `_v2`) rồi trỏ catalog sang tên mới, để quay lại bản cũ được khi cần.
4. Ảnh xem trước `public/assets/portraits/outfits/<skin_id>.jpg`, cỡ 896×1200: render tư thế `skill` bằng Eevee với 3 đèn (key, rim, fill) trên nền gradient màu chủ đạo của skin, giống ảnh của `skin_luffy_white_fur_jacket`.
5. Chạy `npm run lint` (tsc) phải không lỗi. Chạy `npm run build` để file mới vào `dist`.

---

## 4. Tướng có bộ xương đặt tên khác (phải làm trước)

`outfit_pipeline.py` hiện tìm xương theo tên của bộ xương Luffy hậu time-skip: `Body_Pelvis`, `Body_Belly`, `Body_Chest`, `Head_Neck`, `Head_Face`, `LArm_Clavicle/Upper/Fore`, `LHand_Palm`, `LLeg_Thigh/Calf`, `LFoot_Heel/Toe` và bản `R...` tương ứng. **51 model tướng đã dùng đúng cách đặt tên này.** Các model sau dùng tên khác, cần thêm bảng đổi tên xương vào script (biến `MAJOR_PREFIXES`, `ARM_CHAINS`, `LEG_BONES`; nên tách thành từng bộ, tự nhận diện theo tên xương có trong file):

| Kiểu đặt tên | Model |
|---|---|
| Blender/Rigify (`upperarm.L`, `forearm.L`, `thigh.L`, ...) | `boa_empress`, `brook_soul`, `franky_cyborg`, `franky_pre_ts`, `jinbe_tide` |
| 3ds Max Biped (`Bip001 L UpperArm`, `Bip001 L Forearm`, ...) | `brook_pre_ts`, `chopper_monster`, `chopper_pre_ts`, `roger_king`, `usopp_sogeking` |
| Unity Humanoid (`UpperArm_L`, `LowerArm_L`, ...) | `franky_general_shogun`, `loki_base`, `loki_hybrid`, `loki_ragnir` |
| Luffy tiền time-skip (`l_arm_spall_joint`, ...) | `luffy_pre_ts`, `luffy_gear2_pre_ts`, `luffy_gear3_pre_ts` |
| Riêng lẻ | `robin_pre_ts` (`BN_Arm_L`), `loki_dragon` (dạng rồng, cánh `WingArm_L`, bỏ qua) |
| Bộ xương thiếu animation (5–6 thay vì 8) | `chopper_base`, `doflamingo_string`, `kaido_dragon`, `kaido_flamedragon` |

Cách làm: in tên toàn bộ xương của từng model, ghép từng xương với vai trò tương ứng (hông, ngực, cổ, đầu, tay trên, cẳng tay, bàn tay, đùi, bắp chân, bàn chân), rồi chạy thử một skin của tướng đó và duyệt ảnh như bước 4. Dạng không phải người như rồng hay quái thú thì bỏ qua, không làm skin trang phục.

---

## 5. Thứ tự ưu tiên

1. **Skin "⚠️ thô"** (28 skin, dưới 8.000 đỉnh). Đây là các skin nhìn như hộp, người chơi thấy rõ nhất.
2. **Skin "chưa có GLB"** (25 skin). Hiện game tự ghép khối từ `OutfitKits.ts`.
3. **Skin "cần duyệt"** (21 skin, trên 8.000 đỉnh). Mở ảnh kiểm tra; skin nào bị mất tay hoặc rách như bản Elbaf cũ thì làm lại.
4. Tướng chính trước (Luffy, Zoro, Sanji, Nami, Law, Ace, Shanks, Kaido), sau đó tới các tướng khác.

Làm theo từng đợt 5 skin. Hết mỗi đợt thì ghép 4 ảnh kiểm tra của cả 5 skin vào một ảnh, gửi người dùng duyệt trước khi làm đợt tiếp theo.

---

## 6. Danh sách toàn bộ 76 skin (lập ngày 2026-12-08)

"Hiện trạng" tính theo số đỉnh của file GLB đang dùng. "⚠️ xương khác tên" nghĩa là phải làm mục 4 trước.

| # | Skin ID | Tướng | Tên skin | Hiện trạng | Model gốc (bộ xương) |
|---:|---|---|---|---|---|
| 1 | `skin_default` | `ALL` | Nguyên Bản Đại Hải Trình | chưa có GLB | — |
| 2 | `skin_wano_crimson` | `usopp_snipe` | Chiến Bào Onigashima Đỏ Thẫm (Wano Quốc) | chưa có GLB | `/models/heroes/usopp_fishman.glb` |
| 3 | `skin_azure_cyber` | `franky_cyborg` | Chiến Phục Tương Lai SSG (Egghead) | chưa có GLB | `/models/heroes/franky_cyborg.glb` ⚠️ xương khác tên |
| 4 | `skin_summer_beach` | `nami_pre_ts` | Sơ Mi Nhiệt Đới Sabaody & East Blue | chưa có GLB | `/models/heroes/nami_pre_ts.glb` |
| 5 | `skin_film_red` | `brook_soul` | Film Red Concert · Băng Mũ Rơm | chưa có GLB | `/models/heroes/brook_soul.glb` ⚠️ xương khác tên |
| 6 | `skin_dressrosa_lucy` | `luffy_post_ts` | Đấu Sĩ Lucy Đấu Trường Corrida (Dressrosa) | chưa có GLB | `/models/heroes/luffy_post_ts.glb` |
| 7 | `skin_whole_cake_tux` | `brook_soul` | Lễ Phục Tiệc Trà Whole Cake | chưa có GLB | `/models/heroes/brook_soul.glb` ⚠️ xương khác tên |
| 8 | `skin_winter_drum` | `luffy` | Áo Khoác Tuyết Vương Quốc Drum | chưa có GLB | `/models/heroes/luffy_pre_ts.glb` ⚠️ xương khác tên |
| 9 | `skin_marineford_war` | `luffy` | Chiến Y Đột Kích Tổng Bộ Marineford | chưa có GLB | `/models/heroes/luffy_pre_ts.glb` ⚠️ xương khác tên |
| 10 | `skin_void_conqueror` | `rayleigh_dark` | Minh Vương Hắc Áo Bá Khí (Sabaody) | chưa có GLB | `/models/heroes/rayleigh_dark.glb` |
| 11 | `skin_golden_sovereign` | `roger_king` | Vua Hải Tặc Roger · Đại Bào Hoàng Kim (Pass Tier 30) | chưa có GLB | `/models/heroes/roger_king.glb` ⚠️ xương khác tên |
| 12 | `skin_luffy_sabaody_return` | `luffy_post_ts` | Luffy · Tái Hợp Sabaody & Đảo Người Cá | cần duyệt · 8353 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 13 | `skin_luffy_punk_hazard` | `luffy_post_ts` | Luffy · Áo Choàng Tuyết Punk Hazard | ⚠️ thô · 3111 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 14 | `skin_luffy_lucy_dressrosa` | `luffy_post_ts` | Luffy · Đấu Sĩ Lucy Hoa Hướng Dương (Dressrosa) | cần duyệt · 41693 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 15 | `skin_luffy_whole_cake_suit` | `luffy_post_ts` | Luffy · Bố Già Mafia Totto Land (Whole Cake) | ⚠️ thô · 4875 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 16 | `skin_luffy_luffytaro_yukata` | `luffy_post_ts` | Luffy · Kiếm Sĩ Luffytaro Wano Quốc | ⚠️ thô · 2877 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 17 | `skin_luffy_onigashima_coat` | `luffy_post_ts` | Luffy · Áo Choàng Đen Tứ Hoàng Onigashima | ⚠️ thô · 3716 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 18 | `skin_luffy_egghead_astro` | `luffy_post_ts` | Luffy · Chiến Giáp Tương Lai SSG Egghead | ⚠️ thô · 5755 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 19 | `skin_luffy_elbaf_viking` | `luffy_post_ts` | Luffy · Chiến Binh Hải Tặc Viking Elbaf | Thân và mặt anime gốc; mũ sừng, áo choàng lông, chùy, đai khố, ủng cắt từ Tripo (`luffy_outfit_builder.py --outfit elbaf_viking --ref`) | `/models/heroes/luffy_post_ts.glb` |
| 20 | `skin_luffy_white_fur_jacket` | `luffy_post_ts` | Luffy · Áo Khoác Lông Trắng | ✅ mẫu mới · 23720 đỉnh | `/models/heroes/luffy_post_ts.glb` |
| 21 | `skin_luffy_enies_captain` | `luffy` | Thuyền Trưởng Lịch Lãm Strong World | ⚠️ thô · 3736 đỉnh | `/models/heroes/luffy_pre_ts.glb` ⚠️ xương khác tên |
| 22 | `skin_zoro_onigashima_coat` | `zoro` | Zoro · Hắc Y Kiếm Hào Đột Kích Onigashima | ⚠️ thô · 3999 đỉnh | `/models/heroes/zoro_fishman.glb` |
| 23 | `skin_zoro_egghead_ssg` | `zoro` | Zoro · Chiến Giáp Hắc Vũ SSG Egghead | cần duyệt · 23025 đỉnh | `/models/heroes/zoro_fishman.glb` |
| 24 | `skin_zoro_elbaf_viking` | `zoro` | Zoro · Kiếm Thánh Bắc Âu Elbaf | cần duyệt · 24177 đỉnh | `/models/heroes/zoro_fishman.glb` |
| 25 | `skin_zoro_pre_ts_skypiea` | `zoro_pre_ts` | Kiếm Sĩ Kính Bay Đảo Trời Skypiea | cần duyệt · 13472 đỉnh | `/models/heroes/zoro_pre_ts.glb` |
| 26 | `skin_sanji_stealth_black` | `sanji` | Sanji · Chiến Giáp Tàng Hình Germa 66 Stealth Black | cần duyệt · 9469 đỉnh | `/models/heroes/sanji_fishman.glb` |
| 27 | `skin_sanji_whole_cake_suit` | `sanji` | Sanji · Âu Phục Hoàng Gia Đảo Bánh Whole Cake | ⚠️ thô · 3534 đỉnh | `/models/heroes/sanji_fishman.glb` |
| 28 | `skin_sanji_onigashima_suit` | `sanji` | Sanji · Hồng Rượu Hoàng Gia Onigashima | ⚠️ thô · 5632 đỉnh | `/models/heroes/sanji_fishman.glb` |
| 29 | `skin_sanji_elbaf_viking` | `sanji` | Sanji · Kỵ Sĩ Bắc Âu Elbaf | cần duyệt · 22127 đỉnh | `/models/heroes/sanji_fishman.glb` |
| 30 | `skin_sanji_pre_ts_mr_prince` | `sanji_pre_ts` | Mr. Prince Điệp Viên Cát Alabasta | ⚠️ thô · 3716 đỉnh | `/models/heroes/sanji_pre_ts.glb` |
| 31 | `skin_nami_bikini_summer` | `nami_storm` | Nami · Chiến Đấu Bikini Đảo Người Cá & Mùa Hè | cần duyệt · 11017 đỉnh | `/models/heroes/nami_storm.glb` |
| 32 | `skin_nami_kunoichi_wano` | `nami_storm` | Nami · Kunoichi Onigashima Wano Quốc | cần duyệt · 16841 đỉnh | `/models/heroes/nami_storm.glb` |
| 33 | `skin_nami_elbaf_valkyrie` | `nami_storm` | Nami · Nữ Chiến Thần Valkyrie Elbaf | cần duyệt · 32651 đỉnh | `/models/heroes/nami_storm.glb` |
| 34 | `skin_robin_summer_resort` | `robin_bloom` | Robin · Bikini & Kính Râm Mùa Hè Dressrosa | cần duyệt · 10879 đỉnh | `/models/heroes/robin_fishman.glb` |
| 35 | `skin_robin_wano_geisha` | `robin_bloom` | Robin · O-Robi Geisha Đảo Quỷ Wano | cần duyệt · 26778 đỉnh | `/models/heroes/robin_fishman.glb` |
| 36 | `skin_robin_elbaf_scholar` | `robin_bloom` | Robin · Học Giả Cổ Ngữ Elbaf | cần duyệt · 24796 đỉnh | `/models/heroes/robin_fishman.glb` |
| 37 | `skin_law_onigashima_cloak` | `law_surgeon` | Law · Áo Choàng Lông Vũ Liên Minh Onigashima | ⚠️ thô · 3790 đỉnh | `/models/heroes/law_surgeon.glb` |
| 38 | `skin_law_punk_hazard_coat` | `law_surgeon` | Law · Áo Choàng Thất Vũ Hải Punk Hazard | cần duyệt · 24994 đỉnh | `/models/heroes/law_surgeon.glb` |
| 39 | `skin_boa_summer_empress` | `boa_empress` | Boa Hancock · Nữ Đế Bikini Hoàng Kim Amazon Lily | cần duyệt · 12100 đỉnh | `/models/heroes/boa_empress.glb` ⚠️ xương khác tên |
| 40 | `skin_boa_amazon_purple` | `boa_empress` | Boa Hancock · Sườn Xám Tím Amazon Lily & Salome | cần duyệt · 12871 đỉnh | `/models/heroes/boa_empress.glb` ⚠️ xương khác tên |
| 41 | `skin_boa_stampede_gown` | `boa_empress` | Nữ Đế Boa Lễ Phục Tím Stampede | cần duyệt · 12397 đỉnh | `/models/heroes/boa_empress.glb` ⚠️ xương khác tên |
| 42 | `skin_shanks_elbaf_cape` | `shanks_crimson` | Shanks · Hoàng Đế Tóc Đỏ Bến Cảng Elbaf | cần duyệt · 12645 đỉnh | `/models/heroes/shanks_crimson.glb` |
| 43 | `skin_loki_golden_jotun` | `loki_elbaf` | Loki Elbaf · Hoàng Kim Cổ Tộc Chiến Vương | cần duyệt · 36659 đỉnh | `/models/heroes/loki_base.glb` ⚠️ xương khác tên |
| 44 | `skin_enel_moon_emperor` | `enel_god` | Lôi Đế Vương Quốc Mặt Trăng Fairy Vearth | ⚠️ thô · 3922 đỉnh | `/models/heroes/enel_god.glb` |
| 45 | `skin_enel_skypiea_gold` | `enel_god` | Chúa Trời Hoàng Kim Đền Thượng Skypiea | ⚠️ thô · 2970 đỉnh | `/models/heroes/enel_god.glb` |
| 46 | `skin_katakuri_crimson_biker` | `katakuri_mochi` | Chiến Thần Da Thuộc Gai Tím Bá Vương | ⚠️ thô · 6010 đỉnh | `/models/heroes/katakuri_mochi.glb` |
| 47 | `skin_katakuri_tea_party` | `katakuri_mochi` | Tư Lệnh Tiệc Trà Khăn Lông Trắng | ⚠️ thô · 6522 đỉnh | `/models/heroes/katakuri_mochi.glb` |
| 48 | `skin_chopper_samurai_armor` | `chopper_monster` | Chiến Giáp Võ Sĩ Chopperemon Wano | ⚠️ thô · 2672 đỉnh | `/models/heroes/chopper_base.glb` |
| 49 | `skin_chopper_egghead_astro` | `chopper_monster` | Bác Sĩ Tương Lai Phi Hành Gia Egghead | ⚠️ thô · 2722 đỉnh | `/models/heroes/chopper_base.glb` |
| 50 | `skin_fujitora_nebula_admiral` | `fujitora_gravity` | Đại Đô Đốc Áo Choàng Tinh Vân Vũ Trụ | ⚠️ thô · 5599 đỉnh | `/models/heroes/fujitora_gravity.glb` |
| 51 | `skin_fujitora_dressrosa_yukata` | `fujitora_gravity` | Kiếm Khách Mù Lãng Tử Dressrosa | ⚠️ thô · 5279 đỉnh | `/models/heroes/fujitora_gravity.glb` |
| 52 | `skin_magellan_crimson_warden` | `magellan_venom` | Diêm Vương Độc Long Kinjite Đỏ Thẫm | ⚠️ thô · 3704 đỉnh | `/models/heroes/magellan_venom.glb` |
| 53 | `skin_magellan_iron_warden` | `magellan_venom` | Thiết Giáp Ngục Trưởng Impel Down | ⚠️ thô · 4064 đỉnh | `/models/heroes/magellan_venom.glb` |
| 54 | `skin_sengoku_golden_nirvana` | `sengoku_buddha` | Phật Tổ Niết Bàn Giáp Hoàng Kim | ⚠️ thô · 5290 đỉnh | `/models/heroes/sengoku_base.glb` |
| 55 | `skin_sengoku_prime_admiral` | `sengoku_buddha` | Đô Đốc Sengoku Thời Hoàng Kim Edd War | ⚠️ thô · 4986 đỉnh | `/models/heroes/sengoku_base.glb` |
| 56 | `skin_ace_wano_ronin` | `ace_flame` | Hỏa Quyền Du Hiệp Nón Trúc Wano | ⚠️ thô · 4113 đỉnh | `/models/heroes/ace_flame.glb` |
| 57 | `skin_ace_alabasta_cloak` | `ace_flame` | Lữ Khách Sa Mạc Áo Choàng Alabasta | ⚠️ thô · 3977 đỉnh | `/models/heroes/ace_flame.glb` |
| 58 | `skin_blackbeard_hachinosu_king` | `blackbeard_dark` | Bá Chúa Đảo Hải Tặc Hachinosu | cần duyệt · 8306 đỉnh | `/models/heroes/blackbeard_yonko.glb` |
| 59 | `skin_blackbeard_marineford_coat` | `blackbeard_dark` | Thuyền Trưởng Áo Choàng Đen Marineford | ⚠️ thô · 4363 đỉnh | `/models/heroes/blackbeard_yonko.glb` |
| 60 | `skin_blackbeard_pre_ts_marineford` | `blackbeard_dark` | Râu Đen · Áo Đỏ Jaya & Đỉnh Chiến Marineford (Trước TS) | ⚠️ thô · 4363 đỉnh | `/models/heroes/blackbeard_yonko.glb` |
| 61 | `skin_sengoku_post_ts_inspector` | `sengoku_buddha` | Sengoku · Tổng Thanh Tra Hải Quân (Tóc Bạc · Áo Hoa) | chưa có GLB | `/models/heroes/sengoku_base.glb` |
| 62 | `skin_usopp_egghead_ssg` | `usopp_snipe` | Usopp · Chiến Giáp Xạ Thủ SSG Egghead | cần duyệt · 8294 đỉnh | `/models/heroes/usopp_fishman.glb` |
| 63 | `skin_robin_holiday_violet` | `robin_bloom` | Nico Robin · Kỳ Nghỉ Tím Hoàng Gia Sabaody | ⚠️ thô · 3344 đỉnh | `/models/heroes/robin_fishman.glb` |
| 64 | `skin_akainu_fleet_admiral_white` | `akainu_magma` | Thủy Sư Đô Đốc Sakazuki · Âu Phục Trắng New Marineford | chưa có GLB | `/models/heroes/akainu_magma.glb` |
| 65 | `skin_aokiji_post_ts_wanderer` | `aokiji_frost` | Kuzan · Lãng Khách Áo Choàng Băng (Băng Râu Đen) | chưa có GLB | `/models/heroes/aokiji_frost.glb` |
| 66 | `skin_kizaru_egghead_admiral` | `kizaru_light` | Borsalino · Đô Đốc Áo Choàng Hải Quân Egghead | chưa có GLB | `/models/heroes/kizaru_light.glb` |
| 67 | `skin_whitebeard_prime_rocks` | `whitebeard_quake` | Edward Newgate · Thời Hoàng Kim Tóc Vàng (Wano & Rocks) | chưa có GLB | `/models/heroes/whitebeard_quake.glb` |
| 68 | `skin_whitebeard_marineford_cape` | `whitebeard_quake` | Râu Trắng · Bố Già Đỉnh Chiến Marineford | chưa có GLB | `/models/heroes/whitebeard_quake.glb` |
| 69 | `skin_garp_hachinosu_hero` | `garp_fist` | Anh Hùng Hải Quân Garp · Vest Đen Hachinosu | chưa có GLB | `/models/heroes/garp_fist.glb` |
| 70 | `skin_garp_prime_god_valley` | `garp_fist` | Garp Thời Trẻ · Áo Sơ Mi Trắng Thung Lũng Thần | chưa có GLB | `/models/heroes/garp_fist.glb` |
| 71 | `skin_bigmom_onigashima_kimono` | `bigmom_soul` | Tứ Hoàng Big Mom · Kimono Đỏ Đột Kích Onigashima | chưa có GLB | `/models/heroes/bigmom_soul.glb` |
| 72 | `skin_bigmom_whole_cake_gown` | `bigmom_soul` | Nữ Hoàng Charlotte Linlin · Lễ Phục Hồng Tiệc Trà | chưa có GLB | `/models/heroes/bigmom_soul.glb` |
| 73 | `skin_kaido_onigashima_king` | `kaido` | Kaido Bách Thú · Áo Choàng Lông Tím Đỉnh Onigashima | chưa có GLB | `/models/heroes/kaido_base.glb` |
| 74 | `skin_kaido_rocks_pirates` | `kaido` | Kaido Thời Trẻ · Tân Binh Băng Hải Tặc Rocks | chưa có GLB | `/models/heroes/kaido_base.glb` |
| 75 | `skin_shanks_marineford_ceasefire` | `shanks_crimson` | Tứ Hoàng Shanks · Áo Choàng Đen Đình Chiến Marineford | chưa có GLB | `/models/heroes/shanks_crimson.glb` |
| 76 | `skin_roger_oro_jackson_coat` | `roger_king` | Gol D. Roger · Áo Khoác Đỏ Đại Thuyền Trưởng Oro Jackson | chưa có GLB | `/models/heroes/roger_king.glb` ⚠️ xương khác tên |

---

## 7. Tiêu chí nghiệm thu chung

1. Mọi skin trong bảng đều có GLB riêng, đạt cả 5 tiêu chí ở bước 4 với cả 4 ảnh kiểm tra.
2. Không còn skin nào dùng model dưới 8.000 đỉnh hoặc khối ghép từ `OutfitKits.ts`.
3. Mỗi file ≤ 5 MB. Tổng dung lượng `public/models/outfits/` tăng không quá 400 MB.
4. Trong game: mặc thử từng skin ở màn Hero Showcase và trong một trận. Đổi qua lại các dạng biến hình (Gear 2–5…) không lỗi, không nhân vật nào bị T-pose.
5. `npm run lint` và `npm run build` đều qua.
