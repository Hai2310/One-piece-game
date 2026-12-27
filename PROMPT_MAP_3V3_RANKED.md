# PROMPT: Chế độ Xếp Hạng 3v3 thật (6 người) + Bản đồ MOBA 3 đường "Grand Line Rift"

> Dán toàn bộ nội dung dưới đây cho AI coding agent làm việc trong repo `One piece game`.

---

## 0. Bối cảnh và việc phải làm trước

Bạn đang làm việc trong game đối kháng anime 3D **Grand Line Duel 3D** (React 19 + Vite + Three.js 0.187 + Express/WebSocket `ws`, chạy bằng `tsx server.ts`). Trước khi sửa, đọc kỹ các file sau:

- `src/server/rooms.ts`: matchmaking, phòng squad, draft, vòng lặp tick, các room combat.
- `shared/protocol.ts`: kiểu gói tin mạng và `OnlineQueueMode`.
- `shared/combatConstants.ts`: `RANKED_FAIR_PLAY_CAPS` (`botBackfillSeconds: 8`), `MATCH_ROUND_DURATION_BY_MODE`.
- `shared/rankedLadder.ts`: điểm và sao xếp hạng cho `RANKED_TAG_3V3`.
- `src/game/GameEngine.ts`: `teamFormat`, `onlineMode`, phím `KeyQ`/`KeyV` gọi `tryTagSwitch`.
- `src/game/Arena.ts`, `src/game/CameraRig.ts`, `src/game/AIController.ts`, `src/game/YukaFighterAI.ts`, `src/game/ProjectileManager.ts`, `src/game/VFXManager.ts`, `src/game/GameSettings.ts`, `src/game/PhysicsAndBVH.ts`.
- `src/components/OnlineDraftOverlay.tsx`, `src/components/CombatHUD.tsx`, `src/components/TacticalItemShopOverlay.tsx`, `src/App.tsx`, `src/network/MultiplayerClient.ts`, `src/i18n/index.ts`.

Giữ nguyên các chế độ khác (1v1, 2v2 Treasure Rush, Co-op Boss Raid). Mọi chuỗi giao diện mới phải có cả bản EN và VN trong `src/i18n`.

---

## 1. Sửa lỗi "3v3 nhưng đội kia chỉ có 1 người"

### Nguyên nhân hiện tại (đã xác minh trong code)
1. `getModeSlotBlueprint('RANKED_TAG_3V3')` trong `src/server/rooms.ts` chỉ khai báo **4 ghế**: ghế 1, 2, 3 thuộc đội 1 và **chỉ ghế 4** thuộc đội 2.
2. Khi ghép trận, server lấy **2 người thật**: người 1 vào ghế 1, người 2 vào ghế 4 (đội 2). Sau đó nó thêm **2 bot vào đội 1** (ghế 2, 3). Kết quả là 3 đánh 1.
3. Khi chờ quá 8 giây (`botBackfillSeconds`), server tự bù bot và mở trận dù chưa đủ người.
4. Chế độ này đang được thiết kế kiểu **"Tag"**: người ở ghế 4 cầm 3 tướng và đổi tướng bằng phím **Q / V** (`tryTagSwitch`). `syncTeamTagSquadLineup` còn tự nhét tướng dự phòng (`luffy`, `zoro`, `sanji`, `law_surgeon`).

### Yêu cầu sửa
- Tạo chế độ mới **`RANKED_3V3`** (hoặc đổi hẳn `RANKED_TAG_3V3` thành `RANKED_3V3` và migrate mọi chỗ dùng, gồm cả dữ liệu ladder đã lưu trong `rankedLadder.ts`).
- Blueprint phải có **6 ghế**: ghế 1-3 thuộc đội 1, ghế 4-6 thuộc đội 2. Mở rộng kiểu `slot` trong `shared/protocol.ts` từ `1|2|3|4` thành `1|2|3|4|5|6`.
- **Mỗi người chơi điều khiển đúng 1 tướng của riêng mình.** Trong chế độ này:
  - Tắt hoàn toàn `tryTagSwitch`, phím Q/V đổi tướng và `tryCallAssist` kiểu gọi đồng đội ảo.
  - Xóa hoặc vô hiệu hóa `syncTeamTagSquadLineup` và danh sách tướng dự phòng.
  - Phím Q/V được trả lại cho bộ skill bình thường của tướng.
- **Không dùng bot, không bù bot.** Chỉ mở trận khi có **đủ 6 người thật đang online**, đội nào cũng đủ 3 người.
  - Bỏ qua `botBackfillSeconds` cho `RANKED_3V3`.
  - Trong khi chờ, gửi `queue_status` với số người đã tìm được (ví dụ "Đã tìm thấy 4/6"). Không gửi `estimatedBotBackfillSec`.
  - Người chơi có thể hủy hàng chờ bất kỳ lúc nào.
- **Ghép theo nhóm (party):** phòng squad tối đa 3 người vào hàng chờ cùng nhau và luôn chung một đội. Mỗi đội được ghép từ các tổ hợp 3, 2+1 hoặc 1+1+1. Cân bằng hai đội theo tổng `bountyElo` (chênh lệch trung bình tối đa ±150, nới dần +50 mỗi 20 giây chờ, trần ±400).
- **Bước xác nhận trận:** khi tìm đủ 6 người, mỗi người có 10 giây để bấm "Sẵn sàng". Nếu có người không bấm, người đó bị đưa khỏi hàng chờ (khóa hàng chờ 2 phút). 5 người còn lại quay về hàng chờ và giữ nguyên thứ tự ưu tiên.
- **Draft:** mỗi người tự chọn tướng của mình, theo lượt kiểu cấm/chọn 1-2-2-1. Hai người cùng đội không được chọn trùng tướng. Hai đội được phép trùng tướng với nhau. Hết giờ mà chưa chọn thì tự chọn ngẫu nhiên một tướng người đó sở hữu. Cập nhật `OnlineDraftOverlay.tsx` để hiển thị 6 ghế (3 trái, 3 phải).
- **Mất kết nối giữa trận:** giữ chỗ 90 giây để vào lại. Tướng của người mất kết nối tự lui về bệ hồi sinh và đứng yên (không giao cho bot). Hết 90 giây vẫn chưa vào lại thì tính là bỏ trận: trừ điểm xếp hạng của người đó, còn 3 đồng đội được giảm 50% số điểm bị trừ nếu thua.
- **Bảng điểm xếp hạng:** người thắng được +sao, người thua bị -sao như cấu hình `RANKED_TAG_3V3` hiện tại. Thêm điểm "MVP" dựa trên KDA, sát thương lên trụ và vàng kiếm được.

---

## 2. Bản đồ "Grand Line Rift": MOBA 3 đường kiểu Liên Quân Mobile

### 2.1 Bố cục tổng thể
- Bản đồ hình vuông, khoảng **240 × 240 đơn vị thế giới** (1 đơn vị = 1 mét, chiều cao tướng khoảng 1,8). Bản đồ này phải rộng hơn hẳn đấu trường tròn hiện tại (`ARENA_RADIUS`, `WIDE_ARENA_SCALE`). Làm thành một class riêng **`MobaArena`** trong `src/game/MobaArena.ts`, đừng nhồi vào `Arena.ts`.
- **Nhà chính đội Xanh (Mũ Rơm)** ở góc dưới-trái. **Nhà chính đội Đỏ (Hải Quân / Tứ Hoàng)** ở góc trên-phải. Hai nhà đối xứng tâm qua giữa bản đồ để công bằng tuyệt đối.
- **3 đường (lane):**
  - **Đường Trên (Top):** đi dọc mép trái lên rồi rẽ sang mép trên.
  - **Đường Giữa (Mid):** đường chéo thẳng nối hai nhà chính.
  - **Đường Dưới (Bot):** đi dọc mép dưới rồi rẽ lên mép phải.
  - Mỗi đường rộng khoảng 10 đơn vị, lát đá có viền, nhìn từ xa phải thấy rõ đường đi.
- **Sông (River)** chạy theo đường chéo còn lại (từ trên-trái xuống dưới-phải), cắt ngang đường giữa ở tâm bản đồ. Nước nông đi bộ được, nhưng đi trong nước bị chậm 10%. Nước có sóng, bọt và phản chiếu.
- **Rừng (Jungle):** 4 khu rừng nằm giữa các đường, mỗi bên sông 2 khu. Có lối mòn, vách đá, cây và tảng đá chắn đường làm thành mê cung nhỏ.

### 2.2 Trụ (mỗi đội)
- **Mỗi đường có 2 trụ**, tổng cộng 6 trụ mỗi đội:
  - **Trụ ngoài (Outer Tower):** đặt ở khoảng 1/3 đường tính từ sông. HP 6000, giáp 40%.
  - **Trụ trong (Inner Tower):** đặt sát cửa nhà chính. HP 7500, giáp 50%. Chỉ bị đánh khi trụ ngoài cùng đường đã vỡ.
- **1 Trụ Chính lớn (Main Tower / Nexus)** nằm giữa nhà chính. Cao gấp 3 trụ thường, HP 12000. Chỉ bị đánh khi ít nhất **một trụ trong** đã vỡ. **Phá được Trụ Chính của đối phương là thắng.** Trụ Chính tự bắn cực mạnh lên tướng địch đứng trong tầm.
- **Luật bắn của trụ:**
  - Tầm bắn 14 đơn vị, có vòng tròn đỏ hiện dưới đất khi tướng địch vào tầm.
  - Ưu tiên bắn lính trước. Chuyển sang bắn tướng địch ngay khi tướng đó đánh tướng phe mình trong tầm trụ.
  - Mỗi phát bắn liên tiếp vào cùng một tướng tăng 25% sát thương, tối đa 4 lần cộng dồn.
  - **Giáp đầu trận:** trong 4 phút đầu, trụ ngoài giảm 60% sát thương nhận vào.
  - Trụ vỡ sẽ để lại đống đổ nát kèm khói và tia lửa, và cộng vàng cho cả đội phá được.
- **Hình thức trụ theo chủ đề One Piece:**
  - Đội Xanh: tháp hải đăng gỗ có cờ Mũ Rơm và đạn pháo lửa xanh.
  - Đội Đỏ: tháp thép Hải Quân có súng Pacifista và đạn laser đỏ.
  - Trụ Chính là một con tàu lớn gắn trên bệ đá phát sáng (Thousand Sunny cho đội Xanh, chiến hạm Hải Quân cho đội Đỏ) với lõi năng lượng xoay quanh.

### 2.3 Nhà chính (Base)
- Bệ hồi sinh (Spawn Fountain): ở đây hồi đầy HP/năng lượng mỗi giây, và bắn chết ngay tướng địch nào lao vào.
- Có cửa hàng ở nhà chính, mở bằng `TacticalItemShopOverlay.tsx`, chỉ mua được khi đứng trong nhà chính.
- Có 3 cổng lính, mỗi đường một cổng.

### 2.4 Lính (Minions)
- **Một đợt lính mỗi 30 giây**, đợt đầu ra lúc 0:45, ở cả 3 đường.
- Mỗi đợt gồm 3 lính cận chiến, 2 lính đánh xa, và cứ 3 đợt thì có thêm 1 lính pháo.
- Từ phút 10 có thêm "siêu lính" ở đường nào đã mất trụ trong.
- Lính tự đi theo đường (waypoint), đánh mục tiêu gần nhất theo thứ tự ưu tiên: lính → trụ → tướng (đánh tướng nếu tướng đó vừa đánh tướng phe mình).
- Kiểu dáng: lính đội Xanh là thủy thủ hải tặc, lính đội Đỏ là lính Hải Quân. Dùng InstancedMesh hoặc LOD để chạy mượt khi có hơn 60 lính cùng lúc.
- Lính chết cho vàng và kinh nghiệm. Người kết liễu (last hit) được thêm vàng. Tướng đứng trong bán kính 12 đơn vị được chia kinh nghiệm.

### 2.5 Quái rừng (Jungle Monsters)
Mỗi bên sông, đối xứng nhau:
- **Bùa Đỏ: Gấu Nham Thạch (Lava Bear).** Hồi sinh sau 90 giây. Diệt được sẽ có bùa 70 giây: đòn đánh gây thêm sát thương thiêu đốt và làm chậm.
- **Bùa Xanh: Cá Voi Băng (Frost Whale).** Hồi sinh sau 90 giây. Bùa 70 giây: giảm 20% hồi chiêu và hồi năng lượng nhanh.
- **4 trại quái nhỏ** mỗi bên, hồi sinh sau 60 giây: Bầy Sói Rừng, Cua Khổng Lồ, Khỉ Đầu Chó Kiếm Sĩ, Chim Đà Điểu Biển.
- **2 quái lớn ở sông**, mỗi bên sông một con:
  - **Thủy Quái Sea King** (ở cửa Đường Dưới): xuất hiện lúc phút 2, hồi sinh sau 3 phút. Diệt được thì cả đội được vàng và kinh nghiệm.
  - **Kraken Tà Thần** (ở cửa Đường Trên): xuất hiện lúc phút 8, hồi sinh sau 4 phút. Diệt được thì đội đó có bùa 90 giây: lính đội mình to hơn và trâu hơn, đồng thời một con Kraken nhỏ theo đường giữa tấn công trụ.
- Quái có hành vi bám mục tiêu (leash). Nếu bị kéo xa quá 18 đơn vị khỏi trại, quái quay về và hồi đầy máu. Dùng `YukaFighterAI.ts` / Yuka để làm AI cho quái.

### 2.6 Bụi cỏ (Bushes) và tầm nhìn
- Có 18-24 bụi cỏ đặt đối xứng: 2 bụi ở mỗi bên đường gần sông, nhiều bụi trong rừng, và 2 bụi ở cửa mỗi trại quái lớn.
- **Đứng trong bụi thì địch không thấy**, trừ khi địch cũng đứng trong bụi đó, hoặc mình vừa ra đòn. Đồng đội vẫn thấy mình (hiển thị mờ 50%).
- **Sương mù chiến tranh (Fog of War):** mỗi tướng, lính và trụ có bán kính nhìn riêng (tướng 16, lính 10, trụ 18). Vùng không ai trong đội nhìn thấy sẽ bị phủ tối. Server chỉ gửi vị trí của đối tượng địch khi đội nhận đang nhìn thấy nó, để chống hack nhìn xuyên.
- Cỏ đung đưa bằng shader, khi tướng đi qua thì cỏ rẽ ra.

### 2.7 Kinh tế và tiến trình trong trận
- Cấp 1-15. Mỗi cấp mở hoặc nâng chiêu theo bộ skill hiện có của tướng (`customSkillsCatalog.ts`). Không thêm chiêu đổi tướng.
- Vàng: tự tăng 3 vàng mỗi giây, cộng vàng từ lính, quái, hạ gục, hỗ trợ và phá trụ. Dùng vàng mua đồ trong trận, kiểu 6 ô trang bị.
- **Hồi sinh:** thời gian chờ = 6 giây + 2 giây × cấp (tối đa 45 giây).
- **Về nhà (Recall):** phím `B`, vận 6 giây, bị ngắt nếu nhận sát thương.
- Trận kéo dài khoảng 12-20 phút. Không giới hạn thời gian. Riêng chế độ này bỏ `MATCH_ROUND_DURATION_BY_MODE` dạng hiệp đấu.
- Đầu hàng: được bỏ phiếu từ phút 8, cần cả 3/3 đồng ý.

### 2.8 Camera và điều khiển
- Thêm chế độ camera MOBA trong `CameraRig.ts`: góc nhìn chéo khoảng 55° từ trên xuống, bám theo tướng của mình, cuộn bánh xe chuột để zoom trong giới hạn, giữ `Space` để khóa camera về tướng.
- Trên máy tính: WASD để di chuyển, các phím skill hiện có để ra chiêu.
- Trên điện thoại: joystick ảo bên trái, nút skill bên phải, giống Liên Quân.
- **Bản đồ nhỏ (minimap)** ở góc trên-trái HUD:
  - Hiện trụ, quái, đồng đội, và địch đang nằm trong tầm nhìn.
  - Bấm lên minimap để xem nhanh khu vực đó.
  - Có hệ thống ra tín hiệu: "Tấn công", "Rút lui", "Tập hợp", "Cẩn thận".
- HUD trong `CombatHUD.tsx` hiển thị:
  - Tỉ số hạ gục của 2 đội và thời gian trận.
  - Vàng, KDA và cấp của mình.
  - Thanh máu nổi trên đầu mọi đơn vị (xanh lá cho mình, xanh dương cho đồng đội, đỏ cho địch).
  - Bảng điểm đầy đủ khi giữ `Tab`.

### 2.9 Hình ảnh: "đẹp nhất"
- **Chủ đề:** một hòn đảo nhiệt đới giữa Grand Line, phía đội Xanh là bãi cát vàng và cọ dừa, phía đội Đỏ là pháo đài đá Hải Quân. Ở tâm bản đồ là tàn tích cổ có Poneglyph phát sáng nằm cạnh sông.
- **Ánh sáng:** hoàng hôn vàng cam, đổ bóng mềm (CSM shadow), sương nhẹ ở rừng. Hiệu ứng hậu kỳ qua `postprocessing`: bloom nhẹ cho lửa và phép, chỉnh màu kiểu anime, khử răng cưa SMAA.
- **Vật liệu:** toon/cel-shading đồng bộ với tướng hiện có. Đá có viền đen nét mảnh kiểu anime.
- **Chi tiết môi trường:**
  - Cây dùng `@dgreenheck/ez-tree`.
  - Cỏ instanced có gió.
  - Thác nước nhỏ đổ vào sông.
  - Cá nhảy, chim hải âu bay ngang, đom đóm trong rừng về đêm.
  - Cờ vẫy trên trụ.
  - Biển bao quanh đảo có sóng và tàu neo xa xa để làm phông nền.
- **Hiệu ứng (`VFXManager.ts`):** đạn trụ, trụ vỡ (mảnh vụn và khói), quái hồi sinh (vòng sáng), nhận bùa (hào quang đỏ hoặc xanh quanh tướng), sóng nước khi đi qua sông, lá rơi khi đi vào bụi.
- Dùng các ảnh `public/assets/maps/*.jpg` hiện có làm ảnh nền màn hình chờ, hoặc tạo ảnh mới cho "Grand Line Rift".

### 2.10 Hiệu năng
- Mục tiêu: **60 FPS trên máy tính tầm trung, 30 FPS trên điện thoại**, với 6 tướng, hơn 60 lính, 20 quái và VFX cùng lúc.
- Kỹ thuật cần dùng:
  - InstancedMesh cho lính, cỏ, cây và đá.
  - LOD 3 mức và frustum culling.
  - Chỉ dựng chi tiết rừng trong bán kính quanh camera.
  - Gộp geometry tĩnh và dùng texture atlas.
  - Nén model bằng Draco (đã có `public/draco`).
  - Dùng `three-mesh-bvh` để kiểm tra va chạm với địa hình.
- Thêm mức chất lượng "Thấp / Trung / Cao / Cực" trong `GameSettings.ts`. Mức Thấp tắt đổ bóng, bloom, cỏ động và giảm độ phân giải.

---

## 3. Mạng (netcode)

- **Server nắm quyền quyết định** (authoritative) đối với lính, trụ, quái, vàng, kinh nghiệm, máu của công trình, hồi sinh, bùa và điều kiện thắng.
  - Server mô phỏng ở **20 Hz** trong `src/server/rooms.ts`, hoặc tách sang file mới `src/server/mobaSimulation.ts`.
  - Gửi snapshot dạng delta (chỉ những gì thay đổi) và đã lọc theo sương mù chiến tranh của từng đội.
- **Tướng:** client tự dự đoán chuyển động (prediction), server kiểm tra tốc độ và vị trí rồi sửa lại nếu sai. Client nội suy (interpolation) các đơn vị khác với độ trễ 100 ms.
- Thêm vào `shared/protocol.ts` các gói: `moba_snapshot`, `moba_event` (trụ vỡ, quái chết, hạ gục, bùa), `moba_ping`, `moba_recall`, `moba_shop_buy`, `moba_surrender_vote`, `match_ready_check`.
- Server phải kiểm tra mọi lệnh mua đồ, ra chiêu và hồi chiêu để chống gian lận.

---

## 4. Danh sách file cần tạo hoặc sửa

| File | Việc |
|---|---|
| `shared/protocol.ts` | Thêm `RANKED_3V3`, slot 1-6, các gói `moba_*`, `match_ready_check` |
| `shared/combatConstants.ts` | Thêm `MOBA_MAP_CONFIG`: chỉ số trụ, lính, quái, thời gian hồi sinh, vàng, tầm nhìn |
| `shared/rankedLadder.ts` | Chuyển cấu hình xếp hạng từ `RANKED_TAG_3V3` sang `RANKED_3V3` |
| `src/server/rooms.ts` | Blueprint 6 ghế, ghép 6 người thật theo nhóm, bước xác nhận, bỏ bù bot, vào lại sau mất kết nối |
| `src/server/mobaSimulation.ts` (mới) | Mô phỏng lính, trụ, quái, kinh tế, sương mù chiến tranh |
| `src/game/MobaArena.ts` (mới) | Dựng bản đồ 3 đường, sông, rừng, bụi, nhà chính, phông nền |
| `src/game/MobaStructures.ts` (mới) | Trụ ngoài, trụ trong, Trụ Chính, bệ hồi sinh |
| `src/game/MobaUnits.ts` (mới) | Lính, quái rừng, quái sông (dùng instancing) |
| `src/game/FogOfWar.ts` (mới) | Tính tầm nhìn và lớp phủ tối |
| `src/game/GameEngine.ts` | Nhánh cho chế độ `RANKED_3V3`, tắt đổi tướng Q/V, camera MOBA, phím Recall `B` |
| `src/game/CameraRig.ts` | Chế độ camera chéo từ trên xuống |
| `src/components/OnlineDraftOverlay.tsx` | Draft 6 ghế, cấm/chọn theo lượt |
| `src/components/CombatHUD.tsx` | Minimap, tỉ số, vàng/KDA, tín hiệu, bảng `Tab` |
| `src/components/MatchReadyCheck.tsx` (mới) | Màn xác nhận "Sẵn sàng" 10 giây |
| `src/App.tsx`, `src/components/RankedArenaScreen.tsx` | Nút vào hàng chờ "Xếp Hạng 3v3", hiển thị "Đã tìm thấy X/6" |
| `src/i18n/index.ts` | Toàn bộ chuỗi giao diện mới, EN + VN |

---

## 5. Tiêu chí nghiệm thu

1. Vào hàng chờ "Xếp Hạng 3v3" một mình rồi chờ 5 phút: **trận không mở**, không có bot, giao diện báo "Đã tìm thấy 1/6".
2. Có 6 tài khoản thật vào hàng chờ: tất cả nhận màn xác nhận, cả 6 bấm "Sẵn sàng" thì vào draft với 3 ghế mỗi bên.
3. Một nhóm 3 người vào hàng chờ cùng nhau thì luôn chung một đội.
4. Trong trận, phím Q và V không đổi tướng. Mỗi người chỉ điều khiển 1 tướng.
5. Bản đồ có đủ 3 đường; mỗi đội có 6 trụ (2 trụ mỗi đường) và 1 Trụ Chính. Lính ra theo đợt ở cả 3 đường. Có 4 bùa (2 bùa mỗi bên), 8 trại quái nhỏ, Sea King và Kraken.
6. Đứng trong bụi thì địch không thấy. Server không gửi vị trí địch nằm ngoài tầm nhìn (kiểm tra bằng cách đọc gói tin trong DevTools).
7. Không đánh được trụ trong khi trụ ngoài cùng đường còn đứng. Không đánh được Trụ Chính khi chưa vỡ trụ trong nào.
8. Phá Trụ Chính thì trận kết thúc và điểm xếp hạng được cộng hoặc trừ đúng cho cả 6 người.
9. Mất kết nối rồi vào lại trong 90 giây thì tiếp tục điều khiển đúng tướng của mình.
10. Đạt 60 FPS ở mức Cao trên máy tầm trung và 30 FPS ở mức Thấp. Lệnh `npm run lint` (tsc) không báo lỗi, test hiện có trong `src/game/combatRules.test.ts` vẫn qua. Viết thêm test cho các phần sau:
    - Thuật toán ghép đội.
    - Luật mở khóa trụ.
    - Công thức tính thời gian hồi sinh và chia vàng.

---

## 6. Thứ tự làm đề xuất

1. Sửa matchmaking và draft 6 ghế, tắt chế độ Tag, bỏ bù bot. Kiểm tra bằng 6 tab trình duyệt dùng tài khoản khách.
2. Dựng `MobaArena` ở dạng khối thô (graybox): đường, sông, nhà chính, trụ đặt đúng vị trí. Thêm camera MOBA.
3. Làm mô phỏng trên server: lính, trụ, điều kiện thắng.
4. Thêm quái rừng, bùa, vàng, kinh nghiệm, cửa hàng, Recall.
5. Thêm bụi cỏ và sương mù chiến tranh, cả hiển thị lẫn lọc gói tin trên server.
6. Làm đẹp: vật liệu, ánh sáng, VFX, phông nền, âm thanh (`SoundManager.ts`).
7. Tối ưu hiệu năng và thêm các mức chất lượng, rồi làm minimap, HUD và bảng điểm.

---

## 7. (Tùy chọn) Prompt tạo ảnh concept / minimap

> Top-down orthographic MOBA map of a tropical Grand Line island in One Piece anime style, square map, blue team base in bottom-left corner with a straw-hat pirate lighthouse fortress and a giant ship-shaped main tower, red team base in top-right corner with a Marine steel fortress and battleship main tower, three stone lanes (top along left and top edges, diagonal middle lane, bottom along bottom and right edges), each lane with two defensive towers per team, a shallow turquoise river crossing diagonally from top-left to bottom-right, ancient ruins with a glowing Poneglyph at the center, dense jungle between lanes with winding paths, tall grass bushes, monster camps (lava bear, frost whale, giant crabs, wolves), Sea King lair and Kraken lair at river ends, golden sunset lighting, cel-shaded, vibrant, highly detailed, game minimap readability, symmetrical layout, no text.
