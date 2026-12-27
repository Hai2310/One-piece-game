# Prompt cải thiện toàn diện: Grand Line Duel 3D

> Dán nguyên file này cho agent (Claude Code hoặc Anti). Làm lần lượt theo thứ tự P0 → P3. Mỗi mục có: vấn đề đã kiểm chứng, việc cần làm, và cách nghiệm thu. Đừng chuyển sang mục sau khi mục trước chưa đạt tiêu chí nghiệm thu.

Kết quả rà soát ngày 2026-12-08 (code tại nhánh `main`, commit `19c4ceb` cộng 216 file chưa commit).

---

## Vai trò và bối cảnh

Bạn là kỹ sư trưởng của **Grand Line Duel 3D**, game đối kháng anime 3D One Piece chạy trên trình duyệt.

- **Công nghệ:** React 19, Vite 8, Three.js 0.187, Rapier 0.21, Express 4 cùng `ws` 8. Server chạy `tsx server.ts` trên Node 26.
- **Thư mục chính:** `src/game/` (engine), `src/components/` (giao diện), `src/server/` (phòng đấu, cửa hàng, admin), `shared/` (luật, danh mục, giao thức).
- **Chế độ chơi:** 1v1, 2v2/3v3 đổi tướng (Q/V), Xếp hạng 3v3 kiểu MOBA (`RANKED_3V3`, `src/server/mobaSimulation.ts`), Boss Raid và Treasure Rush.
- **Triển khai:** systemd user service `grandline-duel-server` (cổng 3007, phục vụ `dist`) và `grandline-duel-tunnel` (Cloudflare). Bản demo local chạy cổng 3917, có bot 3v3.

### Quy tắc bắt buộc

1. **Anti đang sửa cùng repo.** Trước khi sửa file nào, xem thời gian sửa (`ls -l`). Nếu file vừa đổi trong vài phút gần đây, đọc lại rồi mới sửa. Không ghi đè thay đổi của người khác.
2. Không in, không commit giá trị bí mật trong `.env`. Mọi mật khẩu và khoá lấy từ biến môi trường.
3. Không khởi động lại hoặc triển khai bản production khi chủ dự án chưa đồng ý. Sao lưu `.data/` trước mỗi lần triển khai.
4. **Không đổi** `public/models/outfits/luffy_white_fur_jacket_v2.glb`, vì chủ dự án đã duyệt bản này.
5. Sau mỗi mục, chạy: `npx tsc --noEmit`, `npx tsx --test src/**/*.test.ts` và `npx vite build`. Cả ba phải qua.
6. Thay đổi nhỏ, mỗi mục một commit, message tiếng Anh, nêu rõ mục nào (ví dụ `P0-1: server decides match winner`).

---

## P0: Lỗi nghiêm trọng (gian lận xếp hạng, bảo mật, dữ liệu)

### P0-1. Client tự quyết người thắng trận

**Vấn đề:** trong `src/server/rooms.ts`, nhánh `msg.type === 'match_report_complete'` (khoảng dòng 7475), server đọc `msg.winnerSlot` do client gửi rồi gọi thẳng `concludeRoomMatch(room, winningTeam)`. Chỉ cần gửi một gói tin là thắng ngay một trận 1v1 hoặc 2v2 xếp hạng, nhận sao, Berry và tiền thưởng. `p1Damage` cũng do client tự khai (tối đa 50 000).

**Việc cần làm:**
- Server chỉ kết thúc trận khi máu (`actor.hp`) **trên server** của cả đội đối phương về 0, hoặc khi hết giờ trận (đội nào còn tổng % máu cao hơn thì thắng).
- Coi `match_report_complete` là gợi ý: nếu trạng thái server không khớp, bỏ qua và ghi log `suspicious_report` kèm uid.
- `damageDealt` chỉ lấy từ số sát thương server đã áp dụng, không dùng `p1Damage` của client.

**Nghiệm thu:** viết test `src/server/rooms.matchEnd.test.ts`. Mở phòng 1v1 giả, gửi `match_report_complete` với `winnerSlot: 1` khi cả hai còn đầy máu: trận phải chưa kết thúc. Sau khi giảm máu một bên về 0 trên server: trận kết thúc đúng đội thắng.

### P0-2. Sát thương do client khai, không kiểm tra hợp lệ

**Vấn đề:** nhánh `combat_input` (`rawType === 'combat_input'`, khoảng dòng 7698, xử lý quanh dòng 6178) nhận `msg.attackEvent.damage`, chỉ kẹp trong khoảng 0–680 rồi trừ máu đối thủ. Không có kiểm tra tầm đánh, thời gian hồi chiêu, tần suất gói tin hay tốc độ di chuyển. Tool gửi 20 gói/giây có thể hạ đối thủ trong chưa đầy 1 giây.

**Việc cần làm:**
- Client gửi **tên chiêu** (`moveName`/`skillId`) và hướng đánh, không gửi số sát thương. Server tra sát thương từ bảng chiêu của tướng (`shared/combatConstants.ts`, `src/game/combatRules.ts`; chuyển bảng này sang `shared/` nếu đang chỉ có ở client).
- Server kiểm tra, ghi lại mỗi lần đánh trúng hoặc bị từ chối:
  - thời gian hồi chiêu theo từng chiêu (lưu `lastCastAtMs[skillId]` cho mỗi actor),
  - tầm đánh: khoảng cách giữa vị trí server đã xác nhận của hai bên ≤ tầm chiêu + 0,75 m dung sai,
  - tốc độ di chuyển: làm giống `validateHeroMove` của chế độ MOBA, từ chối và kéo về nếu vượt tốc độ tối đa × 1,25,
  - tần suất: tối đa 30 gói `combat_input` mỗi giây cho mỗi client; vượt quá thì bỏ gói và đếm vi phạm.
- Đếm vi phạm theo trận. Quá 20 vi phạm thì trận không tính xếp hạng và tài khoản bị gắn cờ trên trang admin (đã có route `/anti-cheat`).

**Nghiệm thu:** test gửi 50 gói đánh trong 1 giây: chỉ những đòn hợp lệ theo thời gian hồi chiêu được tính. Test đánh từ cách 30 m: sát thương bằng 0. Đánh thử thủ công trên localhost: cảm giác đánh không chậm đi (chạy client trước, server xác nhận sau, như hiện tại).

### P0-3. Production chạy backend cũ có mật khẩu admin viết cứng

**Vấn đề:** `grandline-duel-server` vẫn chạy code trước khi mật khẩu được chuyển ra `.env` (`ADMIN_PASSWORD`, `ADMIN_SECRET`). `dist` đã build lại nên frontend mới đang chạy với backend cũ.

**Việc cần làm (chỉ khi chủ dự án đồng ý):** sao lưu `.data/` sang `~/grandline-backups/<ngày-giờ>/`, rồi `npx vite build` và `systemctl --user restart grandline-duel-server`. Kiểm tra trang chủ, `/api/health` và đăng nhập admin bằng mật khẩu mới. Đổi mật khẩu cũ nếu nó từng nằm trong lịch sử git (`git log -p -S` tìm chuỗi cũ). Nếu có, coi như đã lộ.

### P0-4. Lưu dữ liệu đồng bộ, chặn event loop

**Vấn đề:** `src/server/store.ts` dùng `fs.writeFileSync(JSON.stringify(this.data))` (dòng ~1413) để ghi **toàn bộ** dữ liệu vào một file JSON. Khi dữ liệu lớn dần, mỗi lần ghi làm đứng mọi trận đấu đang chạy (tick 20 Hz). `server/prisma/schema.prisma` có 8 model nhưng chưa được dùng ở đâu.

**Việc cần làm (chọn một):**
- **Nhanh:** gom các lần ghi lại, ghi bất đồng bộ (`fs.promises.writeFile` vào file tạm rồi `rename`), tối đa một lần mỗi 2 giây, và ghi ngay khi tắt server (`SIGTERM`/`SIGINT`).
- **Bền (nên làm):** chuyển sang SQLite (`better-sqlite3` hoặc Prisma với SQLite theo schema có sẵn). Mỗi người chơi một dòng, giao dịch mua bán dùng transaction. Viết script chuyển dữ liệu từ `liveops_db.json` và giữ file JSON làm bản sao lưu.
- Thêm sao lưu tự động hằng ngày (giữ 14 bản) bằng systemd timer.

**Nghiệm thu:** tạo dữ liệu giả 20 000 người chơi, đo thời gian một tick khi đang lưu: dưới 5 ms. Kill server (`kill -9`) giữa lúc ghi: khởi động lại không mất hoặc hỏng dữ liệu.

### P0-5. Thanh toán và header bảo mật

- `server.ts` dòng 168 đang tắt CSP (`contentSecurityPolicy: false`). Bật CSP cho phép `self`, PayPal, VietQR/SePay, Cloudflare và `blob:`/`data:` cho texture. Kiểm tra trên trình duyệt xem không có lỗi CSP trong console.
- Webhook thanh toán: xác minh chữ ký PayPal qua API `verify-webhook-signature` và SePay qua `PAYMENT_WEBHOOK_SECRET`. Không cộng kim cương khi chỉ có callback từ client. Mỗi mã giao dịch chỉ cộng một lần (idempotent).
- Kiểm tra `PAYPAL_ENV=live` trong `.env`: chỉ dùng live trên production, local luôn dùng sandbox.

---

## P1: Hiệu năng và tải trang

Số đo hiện tại: tổng JS trong `dist` 16,4 MB; `public/models` 388 MB; `dist` 457 MB.

### P1-1. Bỏ model thừa khỏi bản build
`public/models/luffy-gear5/luffy-gear5-rigged.glb` (57 MB) và `luffy-gear5.glb` (51 MB) không được code nào tham chiếu (game chỉ dùng `luffy-gear5-fast.glb`, 1,3 MB). Chuyển hai file đó ra ngoài `public/` (ví dụ `assets-src/`) để Vite không chép vào `dist`. Rà toàn bộ `public/models` bằng script: liệt kê file không có trong code, `public/specs/model_manifest.json` hay `shared/economyCatalog.ts`, rồi chuyển chúng ra ngoài.

### P1-2. Nén toàn bộ model
- 9 trên 40 GLB tướng đầu tiên chưa nén. Toàn bộ 182 GLB cần qua `gltf-transform`: `optimize --compress meshopt --texture-compress webp --texture-size 1024` (nhân vật chính có thể dùng 2048). Loader đã hỗ trợ Draco/Meshopt (`UniversalAnimeModelLoader.ts`); thêm `KTX2Loader` nếu dùng KTX2.
- Mục tiêu: model tướng ≤ 4 MB, trang phục ≤ 3 MB, tổng `public/models` ≤ 150 MB.
- Viết `scripts/optimize_models.sh` chạy lại được, giữ file gốc trong `assets-src/`.
- Nghiệm thu: mở từng tướng trong Model Studio, so ảnh chụp trước và sau: không vỡ lưới, không mất animation.

### P1-3. Chia nhỏ JS
- `vendor-rapier` 4,1 MB và `vendor-eztree` 3,8 MB: chỉ tải khi vào trận (`import()` động), không tải ở màn hình chính. Cân nhắc nướng cây ez-tree thành GLB sẵn để bỏ hẳn thư viện khỏi client.
- Code chưa dùng `React.lazy` lần nào. Các modal lớn (`LiveOpsModals`, `HeroShowcaseModal`, `ModelStudioModal`, `AdminDashboardPage`, `UltimateSakugaCinema`) phải tải lười.
- Mục tiêu: JS tải lần đầu ở màn hình chính ≤ 1,5 MB (gzip ≤ 500 KB). Lighthouse trên máy tầm trung: LCP < 2,5 s.

### P1-4. Hiệu năng khi đang đánh
- Đo bằng `renderer.info` và Chrome Performance trên trận 3v3 MOBA: số draw call, số tam giác, bộ nhớ GPU.
- Giới hạn `setPixelRatio` theo mức đồ hoạ (low 1, medium 1,25, high 1,5, ultra = devicePixelRatio). Thêm độ phân giải động: nếu FPS < 50 trong 3 giây thì giảm 10%.
- Gộp instance cho lính, quái, cỏ và đá (`InstancedMesh`). Bóng đổ chỉ cho tướng, độ phân giải bóng theo mức đồ hoạ.
- Kiểm tra rò rỉ: vào và thoát trận 10 lần liên tiếp. Bộ nhớ JS heap và `renderer.info.memory` phải về gần mức ban đầu (đối chiếu số `dispose()` trong `Fighter.ts`, hiện chỉ có 5 chỗ).
- Mục tiêu: 60 FPS ở mức high trên GPU tầm trung, ≥ 30 FPS ở mức low trên laptop đồ hoạ tích hợp.

### P1-5. Cache
Đặt `Cache-Control: public, max-age=31536000, immutable` cho file có hash hoặc `?v=MODEL_ASSET_REV`, và `no-cache` cho `index.html`. Bật nén brotli cho JS/JSON.

---

## P1: Chất lượng code và kiểm thử

### P1-6. Tách các file quá lớn
Có 10 file trên 7 800 dòng. Tách theo trách nhiệm, không đổi hành vi:

| File | Dòng | Hướng tách |
|---|---|---|
| `src/game/GameEngine.ts` | 18 261 | vòng lặp, input, camera, luật trận, mạng, VFX trận |
| `src/game/VFXManager.ts` | 10 822 | mỗi họ hiệu ứng một module, pool hạt dùng chung |
| `src/components/UltimateSakugaCinema.tsx` | 10 236 | dữ liệu cảnh tách khỏi component |
| `src/game/Fighter.ts` | 10 117 | trạng thái, animation, hitbox, form/gear |
| `src/game/Arena.ts` | 9 860 | mỗi map một file |
| `src/components/LiveOpsModals.tsx` | 9 718 | mỗi modal một file |
| `src/game/UniversalAnimeModelLoader.ts` | 9 195 | bảng đường dẫn, sửa rig, vật liệu toon |
| `src/components/CombatHUD.tsx` | 8 637 | thanh máu, combo, skill bar, điều khiển cảm ứng |
| `shared/economyCatalog.ts` | 8 446 | dữ liệu sang JSON theo nhóm (skin, vật phẩm, gói nạp) |
| `src/server/rooms.ts` | 7 882 | hàng chờ, draft, trận 1v1/đổi tướng, MOBA, voice, kết thúc trận |

Làm từng file, mỗi lần tách xong chạy lại cả ba lệnh kiểm tra và chơi thử một trận.

### P1-7. Bật TypeScript strict
`tsconfig.json` chưa bật `strict`. Bật `strict: true` theo từng thư mục (bắt đầu với `shared/` và `src/server/`), sửa lỗi phát sinh, không dùng `any` hay `@ts-ignore` để lách (hiện cả hai đều đang bằng 0, giữ nguyên như vậy).

### P1-8. Kiểm thử
Hiện chỉ có `src/game/combatRules.test.ts`. Thêm test cho:
- kết thúc trận và kiểm tra hợp lệ của sát thương (P0-1, P0-2),
- `shared/rankedLadder.ts`: cộng/trừ sao, lên/xuống bậc, trận có bot không tính sao,
- mua bán trong cửa hàng: không đủ tiền, mua trùng, cộng tiền từ webhook đúng một lần,
- draft 3v3: thứ tự cấm/chọn, hết giờ tự chọn, không chọn trùng tướng,
- `MobaMatchSimulation`: trụ, lính, quái rừng, hồi sinh và điều kiện thắng,
- test đầu-cuối bằng WebSocket: 6 client (hoặc 1 client và 5 bot) đi từ hàng chờ đến hết trận.

Thêm script `"test": "tsx --test 'src/**/*.test.ts' 'shared/**/*.test.ts'"` vào `package.json`.

### P1-9. CI
Tạo `.github/workflows/ci.yml`: cài đặt, `npm run lint`, `npm test`, `npx vite build` cho mỗi push và PR. Nếu dùng Git LFS cho model, bỏ qua bước tải model trong CI.

### P1-10. Theo dõi lỗi khi chạy thật
- Gửi lỗi client (`ErrorBoundary` đã có trong `App.tsx`, `window.onerror`, `unhandledrejection`, `webglcontextlost`) về `/api/client-errors`, có giới hạn tần suất.
- Server ghi log JSON (pino), có `/api/health` trả phiên bản, uptime, số phòng và số kết nối.
- `package.json` `"start": "node server.ts"` chỉ chạy được nhờ Node 26 tự bỏ kiểu. Ghi rõ yêu cầu `"engines": { "node": ">=24" }`.

---

## P2: Trang phục và đồ hoạ nhân vật

Tiêu chuẩn chủ dự án đã chốt: **trang phục phải giống mẫu thiết kế (Tripo hoặc artwork), nhưng mặt, thân, bộ xương và animation dùng model anime của game.** Ghép nguyên model Tripo đã bị chê "quá tệ"; tự dựng phỏng đoán đã bị chê "lệch hoàn toàn".

### P2-1. Hoàn thiện bộ Elbaf (`luffy_elbaf_viking_v4.glb`)
- Khi chạy, chân sau xuyên qua áo choàng. Thêm 3–4 xương áo choàng (chuỗi từ `Body_Chest` xuống) có lắc lò xo ở client (spring bone đơn giản trong `Fighter.ts`), hoặc đẩy mép dưới áo choàng ra sau 8–10 cm và đặt trọng số theo đùi.
- Ảnh shop `public/assets/portraits/outfits/skin_luffy_elbaf_viking.jpg` đang là tranh vẽ khác hẳn (mũ đen, váy kẻ, rìu). Render ảnh mới từ model v4 (dùng cách chụp như `skin_luffy_white_fur_jacket.jpg`), giữ bản cũ thành `skin_luffy_elbaf_viking_art.jpg`.
- Kiểm tra trong game thật: phòng chờ, Model Studio, cả 8 animation (`idle`, `run`, `attack`, `skill`, `ultimate`, `dash`, `jump`, `hit`).

### P2-2. 24 skin chưa có model
`SKIN_CATALOG` có 76 skin nhưng chỉ 52 skin có `modelPath`. Với mỗi skin còn thiếu, làm theo `scripts/luffy_outfit_builder.py`:
1. tô lại texture theo vùng màu của model gốc (chừa vùng UV mặt và tóc bằng `uv_mask`, để mắt và răng không bị đổi màu),
2. thêm phụ kiện cứng (mũ, áo choàng, vũ khí), gắn vào xương,
3. nếu có mẫu Tripo, cắt phụ kiện từ mẫu rồi đặt lên model gốc (nhánh `elbaf_viking`),
4. chụp cận mặt, thân, chân và 4 animation; chỉ đưa vào game khi không có lỗi xuyên lưới và mặt giữ nguyên.

Ưu tiên các tướng bán chạy nhất trên shop. Đăng ký skin mới ở cả `SKIN_CATALOG`, `BUILTIN_SKIN_MODEL_PATHS` và `VERIFIED_OUTFIT_GLB_PATHS`. Mỗi bản sửa dùng tên file mới (`_v2`, `_v3`) để tránh cache cũ.

### P2-3. Chuẩn hoá bộ xương
Lần rà trước thấy nhiều GLB tướng thuộc 6 kiểu đặt tên xương khác nhau. Viết bảng ánh xạ tên xương về một chuẩn chung (`Body_Pelvis`, `Body_Chest`, `Head_Neck`, `Head_Face`, `LArm_Upper`…) trong loader, để builder trang phục và hiệu ứng gắn vào xương dùng được cho mọi tướng.

### P2-4. Phong cách anime đồng nhất
- Một vật liệu toon dùng chung: 2–3 bậc sáng, viền ngoài (inverted hull hoặc hậu kỳ), rim light theo màu đội.
- Phụ kiện lấy từ Tripo phải dùng cùng vật liệu toon này để không lệch tông với thân anime.
- Mẫu Tripo thứ ba (`...red-ssg-jumpsuit...glb`, 1,2 KB) bị hỏng, chỉ là một mặt phẳng 4 đỉnh. Cần tải lại từ Tripo (xem `TRIPO_MODEL_LINKS.md`); MCP Tripo cần đăng nhập qua `/mcp`.

---

## P2: Trải nghiệm chơi

- **Âm thanh:** `public/` không có file âm thanh nào; `src/game/SoundManager.ts` tự tổng hợp tiếng. Thêm SFX thật cho đấm, trúng đòn, đỡ, chiêu cuối, và nhạc nền cho mỗi map. Dùng nguồn có giấy phép thương mại (ghi nguồn vào `CREDITS.md`).
- **Cảm giác đánh:** hit-stop 50–80 ms khi trúng đòn mạnh, rung camera theo lực đòn, số sát thương bay lên, và hiệu ứng khác nhau cho đòn trúng, đòn đỡ và đòn né.
- **Mạng:** client dự đoán chuyển động và nội suy vị trí đối thủ (đệm 100 ms). Server bù độ trễ khi xét trúng đòn: lùi vị trí về thời điểm client bấm, tối đa 150 ms. Hiển thị ping trong trận. Mất kết nối dưới 30 giây thì vào lại đúng trận.
- **Bot:** giữ nhãn `[BOT]` công khai. Thêm 3 mức khó, và bot MOBA biết về trụ khi máu thấp và theo đường của đồng đội.
- **Di động:** kiểm tra điều khiển cảm ứng trong `CombatHUD.tsx` trên màn hình 6 inch dọc và ngang. Nút tối thiểu 48 px, joystick cố định bên trái, đồ hoạ mặc định mức low trên di động.
- **Người mới:** một trận hướng dẫn 2 phút dạy di chuyển, combo, đỡ, chiêu cuối và đổi tướng.
- **Song ngữ:** rà toàn bộ chuỗi giao diện qua `src/i18n/index.ts`, không để chữ Anh và Việt lẫn lộn trong cùng một màn hình.

---

## P3: Vận hành và rủi ro

- **Bản quyền:** game dùng tên, hình và nhân vật One Piece (Eiichiro Oda / Shueisha / Toei) và đang bật thanh toán thật (PayPal live, VietQR). Bán vật phẩm trên tài sản trí tuệ của người khác có rủi ro bị gỡ trang, khoá tài khoản thanh toán hoặc bị kiện. Nên hỏi ý kiến pháp lý trước khi mở bán công khai, hoặc chuyển sang nhân vật và tên tự sáng tác.
- **README:** hiện chỉ 542 byte. Viết lại: cách cài, chạy local, chạy demo bot, biến môi trường (dẫn tới `.env.example`), build, triển khai, sao lưu và khôi phục.
- **Git:** 216 file chưa commit. Commit theo nhóm có ý nghĩa. Đưa model lớn vào Git LFS. Đảm bảo `.env`, `.data/` và `dist/` nằm trong `.gitignore`.
- **Giám sát:** cảnh báo khi `/api/health` lỗi quá 2 phút, RAM server trên 80% hoặc đĩa trên 85%.

---

## Bảng nghiệm thu cuối

| Hạng mục | Tiêu chí |
|---|---|
| Gian lận | Không thể thắng trận hoặc gây sát thương bằng gói tin giả (có test chứng minh) |
| Dữ liệu | Không mất dữ liệu khi `kill -9`; sao lưu tự động mỗi ngày |
| Tải trang | JS lần đầu ≤ 1,5 MB, `public/models` ≤ 150 MB, LCP < 2,5 s |
| Khung hình | 60 FPS (high, GPU tầm trung), ≥ 30 FPS (low, đồ hoạ tích hợp), không rò rỉ sau 10 trận |
| Code | `strict` bật cho `shared/` và `src/server/`; không file nào trên 3 000 dòng ở các file đã tách; CI xanh |
| Trang phục | 76/76 skin có model; mặt anime giữ nguyên; không xuyên lưới ở 8 animation; ảnh shop khớp model |
| Vận hành | README đầy đủ; production chạy đúng commit mới nhất; mật khẩu admin chỉ nằm trong `.env` |

Khi xong mỗi mức (P0, P1, P2, P3), báo lại: đã làm gì, số đo trước và sau, test nào đã thêm, việc gì còn lại và vì sao.
