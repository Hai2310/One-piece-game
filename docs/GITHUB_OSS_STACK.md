# GRAND BATTLE GROUNDS — GitHub Open-Source Architecture & 3D Asset Pipeline Guide

> **Tài liệu tham khảo kiến trúc Mã nguồn mở (Vietnamese + English Reference)**  
> Toàn bộ thư viện dưới đây được đối chiếu trực tiếp với [`package.json`](../package.json), mã nguồn [`src/`](../src/), backend [`server.ts`](../server.ts) và công cụ tối ưu hóa 3D [`scripts/blender_anime_pipeline.py`](../scripts/blender_anime_pipeline.py).

---

## 1. Tổng quan Kiến trúc / Architecture Overview

```mermaid
flowchart LR
    subgraph AI_BLENDER["External AI 3D & Blender 4.2+ Pipeline"]
        A1["TRELLIS.2 / Pixal3D / Hunyuan3D-2.1 / Step1X-3D"] --> A2["UniRig / Rokoko Retarget"]
        A2 --> A3["Blender 4.2+ (MCP · VRM · TexTools · Wiggle 2)"]
        A3 --> A4["scripts/blender_anime_pipeline.py"]
        A4 --> A5["public/models/*.glb (10k-25k tris · Draco/Meshopt)"]
    end

    subgraph CLIENT["WebGL2 60 FPS Client (Three.js + React 19)"]
        A5 --> C1["UniversalAnimeModelLoader (GLTFLoader + Draco + Meshopt + VRM)"]
        C1 --> C2["GameEngine (postprocessing · stats-gl · GSAP · CameraControls)"]
        C2 --> C3["Combat VFX (three.quarks · meshline · maath · simplex-noise · troika)"]
        C2 --> C4["Physics & AI (Rapier3D WASM · three-mesh-bvh · Yuka · ez-tree)"]
        C2 --> C5["UI & Juice (Lenis · Sonner · canvas-confetti · motion · html-to-image · Lucide)"]
    end

    subgraph SERVER["Express Production Server (server.ts)"]
        S1["Helmet Headers"] --> S2["Compression (gzip/br incl. .glb)"]
        S2 --> S3["express-rate-limit (IP / Cloudflare safe)"]
        S3 --> S4["Zod v4 Validation (src/server/validationSchemas.ts)"]
    end

    CLIENT <--> SERVER
```

---

## 2. 3D WebGL2 Engine & Optimization

| GitHub Repository | NPM Package & Version | Vai trò (VI) / Role (EN) | Tích hợp trong dự án / Codebase Integration |
| :--- | :--- | :--- | :--- |
| **[mrdoob/three.js](https://github.com/mrdoob/three.js)** | `three` `^0.187.0`<br>`_@types/three_ `^0.187.0` | **VI:** Lõi đồ họa WebGL2 3D, loader (`GLTFLoader`, `DRACOLoader`, `FBXLoader`), `RoomEnvironment`, `Sky`, `SkeletonUtils`, custom GLSL shaders.<br>**EN:** Core WebGL2 3D renderer, scene graph, skinning, procedural lighting, and asset loaders. | `src/game/GameEngine.ts`, `src/game/UniversalAnimeModelLoader.ts`, `src/game/Arena.ts`, `src/game/Fighter.ts`, `src/game/CharacterRigBuilder.ts`, `src/components/ShipDockModal.tsx` |
| **[pixiv/three-vrm](https://github.com/pixiv/three-vrm)** | `@pixiv/three-vrm` `^3.6.1`<br>`@pixiv/three-vrm-materials-mtoon` `^3.6.1` | **VI:** Nạp nhân vật anime chuẩn `.vrm` 0.0/1.0, vật liệu cel-shading MToon, xương humanoid chuẩn hóa, và mô phỏng vật lý tóc/áo choàng (`SpringBone`) theo từng khung hình (`vrm.update(dt)`).<br>**EN:** VRM 0.0/1.0 anime avatar loading, MToon cel-shading, Mixamo-to-VRM humanoid retargeting, and real-time SpringBone hair/cloth physics. | `src/game/VRMCharacterLoader.ts`, `src/game/UniversalAnimeModelLoader.ts`, `src/game/AnimeCharacterEngine.ts` |
| **[gkjohnson/three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)** | `three-mesh-bvh` `^0.10.0` | **VI:** Vá prototype `BufferGeometry` & `Mesh.raycast` với cây BVH giúp tăng tốc raycast xuống $O(\log N)$ cho kiểm tra độ cao mặt sàn đấu trường và điểm va chạm tia beam ở 60 FPS.<br>**EN:** BVH-accelerated raycasting (`acceleratedRaycast`, `computeBoundsTree`) for $O(\log N)$ ground height sampling and beam/projectile surface hits. | `src/game/PhysicsAndBVH.ts` (`ensureBVHPrototypesPatched`, `ArenaBVHHelper`) |
| **[zeux/meshoptimizer](https://github.com/zeux/meshoptimizer)** | `meshoptimizer` `^1.3.0` | **VI:** Giải mã `EXT_meshopt_compression` (`MeshoptDecoder`) trực tiếp trong `GLTFLoader` cùng với `DRACOLoader` (`/draco/`), giảm mạnh dung lượng `.glb` và tốc độ giải nén WASM.<br>**EN:** High-speed WASM `MeshoptDecoder` wired into shared `GLTFLoader` alongside Draco (`/draco/`) for fast compressed `.glb` streaming. | `src/game/UniversalAnimeModelLoader.ts` (`ensureMeshoptDecoderReady`, `getSharedGltfLoader`) |
| **[RenaudRohlinger/stats-gl](https://github.com/RenaudRohlinger/stats-gl)** | `stats-gl` `^4.2.3` | **VI:** Biểu đồ theo dõi FPS, CPU frame time và GPU WebGL2 timing trực tiếp trong trận đấu (bật/tắt trong Settings, có guard an toàn cho fallback WebGL).<br>**EN:** Live WebGL2 FPS/CPU/GPU performance overlay with graceful fallback guards. | `src/game/GameEngine.ts` (`statsGl` lifecycle: `begin()`, `end()`, `update()`, `dispose()`) |
| **[dimforge/rapier](https://github.com/dimforge/rapier)** | `@dimforge/rapier3d-compat` `^0.21.0` | **VI:** Engine vật lý thân cứng 3D WebAssembly mô phỏng mảnh vỡ đá/băng/nhựa đường nảy và xoay chân thực khi phá cột đấu trường, tung Gear 3/5 đập đất hoặc đổi khu vực.<br>**EN:** WebAssembly 3D rigid-body destruction physics (`RapierDestructionWorld`) simulating pooled tumbling stone/ice/asphalt debris shards and shockwave impulses. | `src/game/PhysicsAndBVH.ts` (`initRapierWasm`, `RapierDestructionWorld`), `src/game/GameEngine.ts` |
| **[yomotsu/camera-controls](https://github.com/yomotsu/camera-controls)** | `camera-controls` `^3.1.2` | **VI:** Camera xoay tự do mượt mà có quán tính cho chế độ Training Mode, Photo Inspect và xem trước nhân vật 3D.<br>**EN:** Smooth damped free-orbit inspection camera for Training Mode and Hero Photo Inspect. | `src/game/CameraRig.ts` (`CameraControls.install({ THREE })`) |
| **[Mugen87/yuka](https://github.com/Mugen87/yuka)** | `yuka` `^0.7.8` | **VI:** Trí tuệ nhân tạo hành vi theo State Machine & Steering (`EntityManager`, `Vehicle`, `StateMachine`) cho 3 cấp độ Bot (Rookie, Warlord, Yonko) và chế độ Training Dummy.<br>**EN:** Autonomous game AI steering and finite state machines across Rookie, Warlord, Yonko, and Training Lab dummy behaviors. | `src/game/YukaFighterAI.ts`, `src/types/yuka.d.ts` |
| **[dgreenheck/ez-tree](https://github.com/dgreenheck/ez-tree)** | `@dgreenheck/ez-tree` `^1.1.0` | **VI:** Tạo cây 3D procedural nhẹ polygon (`branch.levels <= 2`, `leaves.count <= 12`) xung quanh đấu trường kết hợp cỏ `InstancedMesh` đung đưa theo gió trên GPU.<br>**EN:** Procedural low-poly 3D trees framing arena vistas alongside GPU vertex-swaying instanced grass. | `src/game/Arena.ts` (`buildCoastalFoliageAndTrees`) |
| **[stevinz/three-subdivide](https://github.com/stevinz/three-subdivide)** *(extra)* | `three-subdivide` `^1.1.5` | **VI:** Chia lưới Loop Subdivision kiểu Blender cho áo choàng/yukata procedural mượt mà.<br>**EN:** Blender-style Loop Subdivision Surface smoothing for procedural anime robes and draped coats. | `src/game/AnimeCharacterEngine.ts` (`LoopSubdivision`) |

---

## 3. Anime Combat VFX, Trails, Motion & 3D Text

| GitHub Repository | NPM Package & Version | Vai trò (VI) / Role (EN) | Tích hợp trong dự án / Codebase Integration |
| :--- | :--- | :--- | :--- |
| **[Alchemist0823/three.quarks](https://github.com/Alchemist0823/three.quarks)** | `three.quarks` `^0.18.0` | **VI:** Hệ thống hạt VFX tăng tốc GPU (`BatchedRenderer`, `ParticleSystem`, `ConeEmitter`, `SphereEmitter`) tạo tia lửa va chạm tốc độ cao, đường chém kiếm và điện Haki.<br>**EN:** GPU-batched VFX particle engine powering pooled high-velocity hit sparks, slash bursts, and Haki lightning discharges. | `src/game/VFXManager.ts` (`quarksRenderer`, `quarksSparkPool`, `quarksSlashPool`, `quarksLightningPool`) |
| **[pmndrs/meshline](https://github.com/pmndrs/meshline)** | `meshline` `^3.3.1` | **VI:** Dải ruy-băng 3D mượt bằng shader (`MeshLineGeometry`, `MeshLineMaterial`) cho vệt kiếm anime, vệt đấm co giãn theo tốc độ và tia sét/Haki cuộn trong không gian 3D.<br>**EN:** GPU ribbon & slash-trail renderer for tracked limb/weapon trails, sweeping anime crescent slashes, and glowing energy filaments. | `src/game/CombatTrailEngine.ts` (`CombatTrailEngine`), `src/game/VFXManager.ts` (`this.trails`) |
| **[pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)** | `postprocessing` `^6.39.6` | **VI:** Pipeline hậu kỳ Half-Float (`EffectComposer`, `BloomEffect`, `SMAAEffect`, `VignetteEffect`, `ToneMappingEffect` ACES Filmic, `ChromaticAberrationEffect` tách pass để tránh xung đột convolution).<br>**EN:** High-efficiency Half-Float post-processing pipeline with mipmap Bloom, SMAA, Vignette, ACES Filmic tone mapping, and separate-pass impact Chromatic Aberration. | `src/game/GameEngine.ts`, verified by unit test in `src/game/combatRules.test.ts` |
| **[pmndrs/maath](https://github.com/pmndrs/maath)** | `maath` `^0.10.8` | **VI:** Tiện ích damping bậc cao độc lập tốc độ khung hình (`maath/easing`: `damp`, `damp3`) cho camera bám đuổi mượt mà ở mọi tần số quét (60/120/144 Hz) và mô phỏng lò xo tóc/áo choàng thứ cấp.<br>**EN:** Frame-rate-independent critically-damped springs (`maath/easing`: `damp`, `damp3`) powering smooth arena camera tracking and secondary cloth/hair motion. | `src/game/CameraRig.ts` (`damp`, `damp3`), `src/game/SecondaryMotionRig.ts` (`damp`) |
| **[jwagner/simplex-noise.js](https://github.com/jwagner/simplex-noise.js)** | `simplex-noise` `^4.0.3` | **VI:** Thuật toán nhiễu 2D/3D (`createNoise2D`, `createNoise3D`) tạo rung chấn camera 6-DOF tự nhiên không lặp chu kỳ, tia sét/Haki Bá Vương 3D hữu cơ và luồng gió Grand Line thổi áo choàng.<br>**EN:** Coherent 2D/3D Simplex noise driving 6-DOF trauma camera shake, organic 3D Conqueror's Haki/lightning plasma arcs, and dynamic Grand Line wind gusts on secondary cloth rigs. | `src/game/CameraRig.ts` (`createNoise2D`), `src/game/VFXManager.ts` (`createNoise3D`), `src/game/SecondaryMotionRig.ts` (`createNoise2D`), `src/game/CombatTrailEngine.ts` |
| **[protectwise/troika](https://github.com/protectwise/troika)** | `troika-three-text` `^0.54.0` | **VI:** Render chữ 3D MSDF/SDF tăng tốc GPU (bể 24 mesh tái sử dụng) cho số sát thương nổi theo phong cách manga, chữ chiêu thức và callout (`CRITICAL!`, `K.O.!`, `PARRY!`) trực tiếp trong không gian 3D.<br>**EN:** GPU-accelerated 3D Manga Floating Combat Text & Skill Callout Engine with a 24-mesh recycled `Text` pool for crisp SDF world-space damage popups and combat callouts. | `src/game/CombatText3DEngine.ts` (`Text`, `getTextRenderInfo`, `TroikaStyleRange`), `src/types/troika-three-text.d.ts` |
| **[greensock/GSAP](https://github.com/greensock/GSAP)** | `gsap` `^3.15.1` | **VI:** Timeline hoạt ảnh chuẩn điện ảnh cho góc quay Awakening 150° (`[E] Awaken`) và xung kích Chromatic Aberration theo đòn đánh chí mạng.<br>**EN:** Precision timeline sequencing for `[E]` Awakening low-angle orbit cutscenes and impact chromatic-aberration pulses. | `src/game/CameraRig.ts` (`awakenTimeline`), `src/game/GameEngine.ts` (`chromaTween`) |
| **[motiondivision/motion](https://github.com/motiondivision/motion)** | `motion` `^12.23.24` | **VI:** Thư viện hoạt ảnh UI React hiệu năng cao (spring physics, layout transitions, modal/HUD pop-in) cho giao diện chiến đấu và menu.<br>**EN:** Hardware-accelerated React UI spring & layout animations for HUD counters, modal reveals, and landing transitions. | Installed in `package.json` (`motion ^12.23.24`); React UI layer (`src/components/`, `src/landing/`) |

---

## 4. UI, Celebration Juice, Smooth Scroll & HD Export

| GitHub Repository | NPM Package & Version | Vai trò (VI) / Role (EN) | Tích hợp trong dự án / Codebase Integration |
| :--- | :--- | :--- | :--- |
| **[darkroomengineering/lenis](https://github.com/darkroomengineering/lenis)** | `lenis` `^1.3.30` | **VI:** Cuộn trang mượt quán tính kiểu studio cho Official Landing Page và Cổng tài liệu hướng dẫn, hỗ trợ `data-lenis-prevent` cho vùng cuộn lồng nhau.<br>**EN:** Butter-smooth inertia scrolling with `data-lenis-prevent` opt-out guards for nested horizontal tables and scrollable drawers. | `src/landing/useLenisSmoothScroll.ts`, `src/landing/OfficialLandingPage.tsx`, `src/landing/LandingDocsPortal.tsx` |
| **[emilkowalski/sonner](https://github.com/emilkowalski/sonner)** | `sonner` `^2.0.8` | **VI:** Hệ thống thông báo Toast hiện đại, xếp chồng gọn gàng khi mua vật phẩm, nhận quà sự kiện, nâng cấp thông thạo tướng hoặc báo lỗi mạng.<br>**EN:** Sleek stacked toast notifications for LiveOps rewards, shop purchases, mastery upgrades, and auth feedback. | `src/App.tsx` (`<Toaster />`), `src/components/LiveOpsModals.tsx`, `src/components/CharacterMasteryZoneModal.tsx` |
| **[catdad/canvas-confetti](https://github.com/catdad/canvas-confetti)** | `canvas-confetti` `^1.9.4`<br>`_@types/canvas-confetti_ `^1.9.0` | **VI:** Pháo giấy chúc mừng theo chủ đề Hải Tặc (vàng 24K, kim cương xanh, đỏ thẫm) khi chiến thắng, trúng Jackpot Vòng Quay hoặc mở khóa tướng/skin; tự tôn trọng `prefers-reduced-motion`.<br>**EN:** Reduced-motion-safe celebratory confetti cannons (`firePirateCelebration`, `fireJackpotConfetti`, `fireVictoryConfetti`) for wins, gacha jackpots, and unlocks. | `src/utils/celebrationFx.ts`, `src/App.tsx`, `src/components/LiveOpsModals.tsx`, `src/components/CharacterMasteryZoneModal.tsx` |
| **[bubkoo/html-to-image](https://github.com/bubkoo/html-to-image)** | `html-to-image` `^1.11.13` | **VI:** Chụp và xuất ảnh PNG độ phân giải cao trực tiếp từ DOM (`toPng`) cho Thẻ Truy Nã Hải Tặc trang trí sống động trong `WantedPosterModal`, giúp tải xuống và chia sẻ sắc nét.<br>**EN:** High-DPI DOM-to-PNG capture (`toPng`) exporting the live ornate Wanted Poster Card directly from `WantedPosterModal` for crisp download & social sharing. | `src/components/WantedPosterModal.tsx` (`toPng`) |
| **[lucide-icons/lucide](https://github.com/lucide-icons/lucide)** | `lucide-react` `^0.546.0` | **VI:** Bộ icon vector SVG sắc nét, đồng nhất toàn bộ HUD chiến đấu, cửa hàng, hồ sơ, quản trị và landing page.<br>**EN:** Tree-shakeable crisp SVG icon system used across all HUD panels, modals, admin tools, and landing views. | `src/App.tsx`, `src/components/*.tsx`, `src/landing/*.tsx`, `src/admin/AdminDashboardPage.tsx`, `src/auth/AuthPortalPage.tsx` |

---

## 5. Express Production Security, Compression & Validation

| GitHub Repository | NPM Package & Version | Vai trò (VI) / Role (EN) | Tích hợp trong dự án / Codebase Integration |
| :--- | :--- | :--- | :--- |
| **[expressjs/compression](https://github.com/expressjs/compression)** | `compression` `^1.8.2`<br>`_@types/compression_ `^1.8.1` | **VI:** Nén HTTP gzip/deflate (threshold 1 KB, level 6) cho JS/CSS, JSON API và đặc biệt **ép nén cả `model/gltf-binary` (`.glb`)**, đồng thời bỏ qua `/ws` WebSocket & SSE.<br>**EN:** Smart HTTP compression covering bundles, API payloads, and `.glb` 3D binaries while bypassing WebSocket upgrades and `text/event-stream`. | `server.ts` (`shouldCompressResponse`, `app.use(compression(...))`) |
| **[helmetjs/helmet](https://github.com/helmetjs/helmet)** | `helmet` `^8.3.0` | **VI:** Bảo vệ HTTP headers (HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, ẩn `X-Powered-By`, COOP `same-origin-allow-popups`) tương thích WebGL2 WASM (`rapier3d`, `meshoptimizer`), PayPal popup và VietQR.<br>**EN:** Production HTTP security headers tuned specifically so WebGL2 WASM, Three.js shaders, PayPal popups, and VietQR QR assets work cleanly. | `server.ts` (`app.use(helmet({ ... }))`) |
| **[express-rate-limit/express-rate-limit](https://github.com/express-rate-limit/express-rate-limit)** | `express-rate-limit` `^8.7.5` | **VI:** Giới hạn tần suất theo từng nhóm route nhạy cảm kết hợp `trust proxy: 1` (an toàn qua Cloudflare Tunnel): Auth (60 req/15p), Payments (40 req/5p), Avatar upload (30 req/5p).<br>**EN:** Route-scoped anti-abuse rate limiters keyed on real client IP behind reverse proxies / Cloudflare Tunnel. | `server.ts` (`authRateLimiter`, `paymentRateLimiter`, `avatarRateLimiter`) |
| **[colinhacks/zod](https://github.com/colinhacks/zod)** | `zod` `^4.6.7` | **VI:** Kiểm định chặt chẽ JSON body bằng schema Zod v4 với thông báo lỗi tiếng Việt rõ ràng (fail-fast HTTP 400) cho đăng ký, đăng nhập, cập nhật avatar, đơn nạp và mua vật phẩm.<br>**EN:** Type-safe Zod v4 runtime request validation with localized error reporting and zero malformed-payload bleed-through. | `src/server/validationSchemas.ts` (`registerBodySchema`, `loginBodySchema`, `avatarUpdateBodySchema`, `paymentOrderBodySchema`, `purchaseItemBodySchema`, `parseBodyWithZod`), consumed by `server.ts` |

---

## 6. External Blender 4.2+ & AI 3D Asset Pipeline Guide

Quy trình chuẩn từ **ảnh concept 2D → mô hình 3D AI → gắn xương → tối ưu 60 FPS WebGL2** dành cho nhân vật, trang phục, chiến thuyền và pet trong **GRAND BATTLE GROUNDS**.

### 6.1. Ngân sách hiệu năng WebGL2 (Target Performance Budgets)

| Loại tài sản / Asset Type | Tam giác / Triangles | Độ phân giải Texture | Định dạng & Nén / Format | Thư mục đích / Target Directory |
| :--- | :---: | :---: | :--- | :--- |
| **Tướng chính / Hero Character** | `12,000 – 22,000` (mục tiêu `18,000`) | `1024×1024` (tối đa `2048` cho Boss) | `.glb` (Draco hoặc Meshopt + WebP/AUTO) | `public/models/heroes/` |
| **Trang phục / Outfit Skin** | `12,000 – 22,000` | `1024×1024` | `.glb` (max 4 bone weights/vertex) | `public/models/outfits/` |
| **Chiến thuyền / Pirate Ship** | `10,000 – 25,000` | `1024×1024` | `.glb` + Draco (`/draco/`) | `public/models/ships/` |
| **Thú cưng / Awakened Pet** | `5,000 – 12,000` | `512×512` hoặc `1024×1024` | `.glb` | `public/models/pets/` |

### 6.2. Công cụ AI 3D & Add-on Blender Khuyên dùng (GitHub Stack)

| Giai đoạn / Stage | GitHub Project | Công dụng chính / Purpose |
| :--- | :--- | :--- |
| **1. Sinh mesh 3D từ ảnh** | **[microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2)**<br>**[TencentARC/Pixal3D](https://github.com/TencentARC/Pixal3D)**<br>**[Tencent-Hunyuan/Hunyuan3D-2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1)**<br>**[stepfun-ai/Step1X-3D](https://github.com/stepfun-ai/Step1X-3D)** | Biến artwork anime 2D thành mesh 3D có texture PBR độ chi tiết cao (`100k – 500k` tam giác thô). |
| **2. Tự động gắn xương (Auto-Rig)** | **[VAST-AI-Research/UniRig](https://github.com/VAST-AI-Research/UniRig)** | Tự động dự đoán skeleton + skinning weights chuẩn cho nhân vật anime & sinh vật mà không cần weight-paint tay từ đầu. |
| **3. Chỉnh sửa trong Blender 4.2+** | **[ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp)** | Kết nối AI Agent trực tiếp vào Blender viewport để kiểm tra mesh, chỉnh vật liệu và dựng cảnh. |
| **4. Chuẩn Anime VRM / MToon** | **[saturday06/VRM-Addon-for-Blender](https://github.com/saturday06/VRM-Addon-for-Blender)** | Import/Export `.vrm`, thiết lập xương Humanoid chuẩn tương thích 100% với `@pixiv/three-vrm`. |
| **5. Chuyển động & Mocap** | **[Rokoko/rokoko-studio-live-blender](https://github.com/Rokoko/rokoko-studio-live-blender)** | Retarget nhanh animation `.fbx` từ Mixamo/Mocap sang xương nhân vật anime. |
| **6. Vật lý tóc & áo choàng** | **[shteeve3d/blender-wiggle-2](https://github.com/shteeve3d/blender-wiggle-2)** | Tạo chuyển động mềm cho tóc, dải mũ rơm, áo choàng hải tặc rồi bake thành keyframe chuẩn glTF bằng `--bake-wiggle`. |
| **7. UV & Texture Packing** | **[franMarz/TexTools-Blender](https://github.com/franMarz/TexTools-Blender)**<br>**[Grim-es/material-combiner-addon](https://github.com/Grim-es/material-combiner-addon)**<br>**[CGCookie/retopoflow](https://github.com/CGCookie/retopoflow)** | Chuẩn hóa UV/Texel Density, gộp multi-material thành 1 atlas (giảm draw calls) và retopo khuôn mặt hero khi cần. |
| **8. Tự động hóa Headless Export** | **[`scripts/blender_anime_pipeline.py`](../scripts/blender_anime_pipeline.py)** | Chạy không giao diện trong Blender 4.2+: giảm lưới bảo toàn xương & UV, sửa normal, thu nhỏ texture, bake Wiggle 2, xuất `.glb` chuẩn Y-up. |

---

### 6.3. Quy trình Copy-Paste 5 Bước (End-to-End Copy-Paste Workflow)

#### Bước 1 — Kiểm tra các Add-on đã cài trên Blender 4.2+
```bash
blender --background --python scripts/blender_anime_pipeline.py -- --check-addons
```
> Script tự động quét cả thư mục add-on truyền thống lẫn hệ thống **Blender 4.2+ Extensions (`bl_ext.*`)** và in hướng dẫn cài đặt cho các add-on còn thiếu (`blender_mcp`, `VRM_Addon_for_Blender`, `TexTools`, `retopoflow`, `rokoko_studio_live_blender`, `wiggle_2`, `material_combiner`).

#### Bước 2 — Sinh mô hình thô bằng AI 3D & Gắn xương
1. Tạo mô hình `.glb` (T-pose hoặc A-pose, ánh sáng trung tính) bằng **TRELLIS.2**, **Pixal3D**, **Hunyuan3D-2.1**, hoặc **Step1X-3D**.
2. Nếu mô hình chưa có xương, chạy **UniRig** để sinh Armature + skin weights, hoặc retarget animation Mixamo trong Blender bằng **Rokoko Studio Live**.
3. (Tùy chọn) Mở file trong Blender, dùng **TexTools** / **Material Combiner** để gộp atlas và **Wiggle 2** để gắn cờ `Wiggle Tail` lên xương tóc/áo choàng.

#### Bước 3 — Chạy Headless Blender Optimization Pipeline (100k+ tris → 18k tris WebGL2)
**Trường hợp A — Tối ưu chuẩn (giữ tương thích cả Meshopt lẫn Draco):**
```bash
blender --background --python scripts/blender_anime_pipeline.py -- \
  --input raw_assets/luffy_hunyuan_rigged.glb \
  --output public/models/heroes/luffy_new_form.glb \
  --target-tris 18000 \
  --max-tex 1024 \
  --tex-format WEBP \
  --clean-normals \
  --report-json /tmp/luffy_opt_report.json
```

**Trường hợp B — Nén Draco trực tiếp + Bake Wiggle 2 tóc/áo choàng:**
```bash
blender --background --python scripts/blender_anime_pipeline.py -- \
  --input raw_assets/shanks_cape_wiggle.blend \
  --output public/models/outfits/shanks_elbaf_cape.glb \
  --target-tris 18000 \
  --max-tex 1024 \
  --tex-format WEBP \
  --clean-normals \
  --bake-wiggle \
  --draco \
  --draco-level 6
```

**Trường hợp C — Chuẩn hóa chiều cao đứng (ví dụ `3.18m` theo `model_manifest.json`) cho model AI xuất sai tỷ lệ:**
```bash
blender --background --python scripts/blender_anime_pipeline.py -- \
  --input raw_assets/zoro_trellis.fbx \
  --output public/models/heroes/zoro_custom.glb \
  --target-tris 18000 \
  --max-tex 1024 \
  --target-height 3.18 \
  --clean-normals \
  --draco
```

#### Bước 4 — (Tùy chọn) Nén siêu nhẹ với `gltfpack` (`zeux/meshoptimizer`)
Nếu ở Bước 3 bạn **không** bật `--draco`, hãy chạy thêm `gltfpack` để tạo file `.glb` nén `EXT_meshopt_compression` (được giải mã phần cứng WASM ngay lập tức trong `src/game/UniversalAnimeModelLoader.ts` qua `MeshoptDecoder`):
```bash
npx gltfpack \
  -i public/models/heroes/luffy_new_form.glb \
  -o public/models/heroes/luffy_new_form.meshopt.glb \
  -cc -kn -km
```
> **Lưu ý:** Dùng cờ `-kn` (keep named nodes) và `-km` (keep named materials) để giữ nguyên tên xương humanoid và tên material cho hệ thống retarget & MToon trong `UniversalAnimeModelLoader.ts`.

#### Bước 5 — Khai báo Manifest & Kiểm chứng trong Game
1. Thêm hoặc cập nhật đường dẫn `.glb` và `targetHeight` trong [`public/specs/model_manifest.json`](../public/specs/model_manifest.json) (và cập nhật `MODEL_ASSET_REV` trong `src/game/UniversalAnimeModelLoader.ts` khi thay thế file cũ để phá cache CDN/trình duyệt).
2. Khởi chạy game (`npm run dev`), bật **Stats-GL FPS Overlay** trong Settings, kiểm tra trong **Model Studio / Training Mode** (camera `camera-controls`) để xác nhận:
   - Không có mặt tối/lật normal (`--clean-normals`).
   - Xương tay/chân biến dạng mượt ở 4 bone influences/vertex (`--normalize-weights`).
   - Tổng số tam giác nằm trong ngưỡng `10k – 25k` và giữ vững **60 FPS** khi bật `postprocessing` + `three.quarks` + `meshline` VFX.

---

## 7. Danh sách Cờ CLI nhanh / Pipeline CLI Quick Reference

| Flag | Default | Mô tả ngắn / Description |
| :--- | :---: | :--- |
| `--input`, `-i` | — | File đầu vào (`.glb`, `.gltf`, `.fbx`, `.vrm`, `.obj`, `.blend`). |
| `--output`, `-o` | `<stem>_optimized.glb` | File `.glb` đầu ra chuẩn glTF 2.0 Y-up. |
| `--target-tris` | `18000` | Ngân sách tổng tam giác toàn cảnh (`0` = tắt decimate); bảo vệ Armature, UV và shape keys. |
| `--min-mesh-tris` | `300` | Sàn tam giác tối thiểu cho từng sub-mesh nhỏ (mắt, răng, phù hiệu). |
| `--max-tex` | `1024` | Giới hạn chiều rộng/cao tối đa (px) của texture PBR đóng gói (`1024` hoặc `2048`). |
| `--tex-format` | `AUTO` | Định dạng ảnh glTF: `AUTO`, `WEBP` (khuyên dùng cho alpha nhẹ), hoặc `JPEG`. |
| `--tex-quality` | `85` | Chất lượng nén ảnh `1–100`. |
| `--clean-normals` | `False` | Gộp đỉnh trùng (`remove_doubles`), hướng normal ra ngoài, làm mịn bề mặt hữu cơ & giữ cạnh vát sắc (`--crease-angle`). |
| `--check-addons` | `False` | Kiểm tra 7 add-on anime Blender và in hướng dẫn cài đặt/kích hoạt. |
| `--bake-wiggle` | `False` | Bake chuyển động thứ cấp `wiggle_2` thành keyframe xương chuẩn glTF. |
| `--target-height` | `0.0` | Chuẩn hóa chiều cao đứng (mét) và hạ bàn chân chạm mặt đất `Z = 0`. |
| `--normalize-weights` | `True` | Giới hạn tối đa 4 xương/đỉnh và chuẩn hóa trọng số cho GPU skinning WebGL2. |
| `--draco` / `--draco-level` | `False` / `6` | Bật nén lưới Draco tương thích trực tiếp với `public/draco/` trong game. |
| `--report-json` | `None` | Xuất báo cáo JSON trước/sau tối ưu hóa để theo dõi tự động trong CI. |
