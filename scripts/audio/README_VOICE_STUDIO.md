# Voice Studio Đa Engine (4 GitHub TTS) — Grand Line Battle

Hệ thống tích hợp thống nhất cả **4 công cụ TTS mã nguồn mở** đã clone vào `tools/tts/` (được `.gitignore` để không làm nặng repo game):

| Engine | Vai trò | Repo đã clone | API Endpoint | Trạng thái trên máy này |
|---|---|---|---|---|
| **AivisSpeech** | Giọng **Style-Bert-VITS2 (JP-Extra ONNX)** siêu biểu cảm, có style **`Shout` / `Heavy` / `close-shout` / `far-shout` / `Anger` / `Calm`**, nhẹ RAM chạy CPU mượt | `tools/tts/AivisSpeech` (`8291506`) + **AivisSpeech Engine 1.3.1** | `http://127.0.0.1:10101` | Cài sẵn, chạy trực tiếp bằng CPU |
| **VOICEVOX** | 27+ giọng nhân vật tiếng Nhật ổn định, điều khiển cao độ/mora mượt cho từng chiêu | `tools/tts/voicevox` (`533ba50`) + `setup_tts_engines.sh voicevox-engine` | `http://127.0.0.1:50121` | Hỗ trợ cài Engine 0.26.2 CPU |
| **Style-Bert-VITS2** | Chỉnh cường độ cảm xúc (`style_weight`), `assist_text`, và tự **train giọng riêng** | `tools/tts/Style-Bert-VITS2` (`66de777`) | `http://127.0.0.1:5000/voice` | Đã nối adapter + sẵn `colab.ipynb` để train GPU |
| **GPT-SoVITS** | Tạo giọng riêng từ file thu âm mẫu (`3–10 giây WAV` có bản quyền/tự thu) | `tools/tts/GPT-SoVITS` (`6d51ffc`) | `http://127.0.0.1:9880/tts` | Đã nối adapter + lệnh `--prep-ref` + sẵn `Colab-WebUI.ipynb` |

> **Lưu ý phần cứng & RAM:** Máy local có `7.8 GiB RAM` (`~2.6 GiB` trống) và `GTX 1050 Ti 4 GB VRAM`. Do đó chỉ chạy **1 engine tại 1 thời điểm** (script `studio.py` tự gom nhóm tướng theo model để tránh nạp lại liên tục). Việc **train model** (`Style-Bert-VITS2` / `GPT-SoVITS`) nên chạy trên Colab GPU bằng notebook có sẵn trong repo clone.

> **Bản quyền:** Toàn bộ 24 model AivisHub trong `hero_voice_profiles.json` đều đã lọc chỉ giữ giấy phép thương mại (`ACML 1.0` hoặc `CC0`, loại bỏ `ACML-NC 1.0`), và speaker VOICEVOX dùng đúng danh sách thương mại có credit (`VOICEVOX:<tên>`, loại trừ No.7 và もち子さん). Không dùng file lồng tiếng anime gốc.

## 1. Cấu trúc mã nguồn
- `scripts/audio/voice_studio/hero_voice_profiles.json` — Hồ sơ giọng cho toàn bộ **43 tướng**, phân chia rõ theo tính cách/độ tuổi/độ vang (`hot`, `cool`, `proud`, `brute`, `bounce`, `lady`, `soft`, `elder`, `wild`), tránh dùng lặp một speaker cho nhiều tướng hoàn toàn khác nhau.
- `scripts/audio/voice_studio/engines.py` — 4 HTTP adapter thống nhất (`AivisSpeechAdapter`, `VoicevoxAdapter`, `StyleBertVits2Adapter`, `GptSovitsAdapter`), hỗ trợ map style động theo tên/UUID và nạp mẫu `ref.wav` người dùng.
- `scripts/audio/voice_studio/mastering.py` — Chuỗi DSP anime combat mastering (48 kHz mono):
  - Lọc nhiễu mềm (cho model có room hiss nhẹ như `澤原 玄二郎`)
  - Định màu vocal-tract (`formant_scale`) nhẹ cho tướng khổng lồ / trẻ / lão
  - EQ 3 dải riêng cho từng tướng (độ dày ngực, cắt đục 300 Hz, nhấn phụ âm 2.6–3.5 kHz xuyên SFX, air shelf)
  - Tube harmonic excitement (`tanh` song song không méo gắt)
  - Tầng sub-octave ngực cực nhẹ cho boss khổng lồ (`kaido`, `whitebeard_quake`, `loki_elbaf`, `bigmom_soul`, `akainu_magma`, `magellan_venom`)
  - De-esser FFT `5.2 kHz`, reverb đấu trường cho chiêu cuối (`r`, `u0`, `u1`), chuẩn hóa RMS `-15 dBFS` khớp `BattleScore.voiceTrim`, limiter lookahead, mã hóa MP3 1 lần (`128k`).
- `scripts/audio/voice_studio/studio.py` — CLI điều phối chung.
- `scripts/audio/setup_tts_engines.sh` & `scripts/audio/start_engine.sh` — Tải model, cài đặt, khởi chạy từng engine.

## 2. Lệnh dùng nhanh

```bash
# Kiểm tra cả 4 engine + model + file thu âm mẫu
tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --status

# Cài toàn bộ 24 model AivisHub (ACML 1.0 / CC0) và liên kết vào AivisSpeech Engine
bash scripts/audio/setup_tts_engines.sh aivis-models-all
bash scripts/audio/setup_tts_engines.sh install-aivis-models

# Mở AivisSpeech Engine (cổng 10101) ở terminal riêng
bash scripts/audio/start_engine.sh aivisspeech

# Sinh lại giọng cho 1 vài tướng (ví dụ Kaido & Luffy) ra thư mục mới
tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py \
  --engine aivisspeech --hero kaido luffy --out public/assets/audio/act_v2/ja --overwrite

# Sinh toàn bộ 43 tướng (tự động ưu tiên GPT-SoVITS nếu có mẫu -> engine chính -> fallback)
tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py \
  --engine auto --out public/assets/audio/act_v2/ja

# Dùng giọng thu âm mẫu riêng cho GPT-SoVITS (3-10s sạch, tự thu / được cấp phép)
tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py \
  --prep-ref zoro /duong/dan/zoro_sample.wav "斬る！おそい！"
bash scripts/audio/start_engine.sh gpt_sovits
tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py \
  --engine gpt_sovits --hero zoro --out public/assets/audio/act_v2/ja --overwrite

# Xuất chuỗi credit cập nhật cho SettingsModal.tsx
tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --export-credits
```

## 3. Quy tắc cache & kiểm thử game
- Trình duyệt cache file âm thanh 7 ngày theo tên file. Luôn xuất bản mới vào thư mục mới (ví dụ `public/assets/audio/act_v2/ja`) và đổi đường dẫn trong `src/game/BattleScore.ts` khi toàn bộ bank đã hoàn tất.
- Kiểm thử trước khi build/deploy:
  ```bash
  node_modules/.bin/tsx --test src/game/BattleScore.test.ts src/game/heroVoice.test.ts src/game/soundArchetype.test.ts
  ```
