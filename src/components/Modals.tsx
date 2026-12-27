import { useState } from 'react';
import { X, Play, RotateCcw, Home, BookOpen, Settings, Flame } from 'lucide-react';
import {
  STAGE_ORDER,
  getActiveFormSkills,
  getSkillRageCost,
  withSkillScrolls,
} from '../game/combatRules';
import { shopSkillArt, skillArt, specialArt } from '../game/skillArt';
import { comboGuide } from '../game/comboGuide';
import { formatKeyCode, useGameSettings } from '../game/GameSettings';
import { getCharacterSpec } from '../game/specsLoader';
import { CharacterPortrait } from './FighterEmblem';
import { SkillTile } from './SkillIcon';
import { getLocalizedFighterName, getLocalizedFormName, getLocalizedSkillName, useI18n } from '../i18n';
import type { CharacterId, Gear4SubMode, GraphicsQuality, SkillSlot, StageId, WeatherId } from '../game/types';

export function MoveListModal({
  charId,
  formIndex,
  subMode,
  scrollIds,
  onClose,
}: {
  charId: CharacterId;
  formIndex: number;
  subMode: Gear4SubMode;
  scrollIds?: Partial<Record<SkillSlot, string>>;
  onClose: () => void;
}) {
  const { lang, isEn } = useI18n();
  const spec = getCharacterSpec(charId);
  const settings = useGameSettings();
  const b = settings.bindings;
  const k = formatKeyCode;
  const [previewTier, setPreviewTier] = useState(formIndex);
  const [previewSub, setPreviewSub] = useState<Gear4SubMode>(subMode);

  const form = spec.forms[previewTier] ?? spec.forms[0];
  const { skills: activeSkills, ids: scrollBySlot } = withSkillScrolls(getActiveFormSkills(form, previewSub), charId, previewTier, scrollIds);
  const condSkills = form.conditionalSkills;
  const heroDisplayName = getLocalizedFighterName(charId, lang);
  const formDisplayName = getLocalizedFormName(form.id, form.name, lang);

  const skillRows: Array<{ key: string; slot: SkillSlot }> = [
    { key: `${k(b.p1_up)} + ${k(b.p1_skill1)} (${isEn ? 'Normal Skill' : 'Chiêu thường'})`, slot: 'W_U' },
    { key: `${k(b.p1_down)} + ${k(b.p1_skill1)} (${isEn ? 'Normal Skill' : 'Chiêu thường'})`, slot: 'S_U' },
    { key: `${k(b.p1_down)} + ${k(b.p1_skill2)} (${isEn ? 'Normal Skill' : 'Chiêu thường'})`, slot: 'S_I' },
    { key: `${k(b.p1_skill1)} (${isEn ? 'EX · 1 Rage Bar' : 'EX · 1 Nấc Nộ'})`, slot: 'U_neutral' },
    { key: `${k(b.p1_skill2)} (${isEn ? 'Super · 2 Rage Bars' : 'Siêu chiêu · 2 Nấc'})`, slot: 'I_neutral' },
    { key: `${k(b.p1_up)} + ${k(b.p1_skill2)} (${isEn ? 'Super · 2 Rage Bars' : 'Siêu chiêu · 2 Nấc'})`, slot: 'W_I' },
    { key: `${k(b.p1_ult)} (${isEn ? 'Ultimate · 3 Rage Bars' : 'Ultimate · 3 Nấc Nộ'})`, slot: 'O_ult' },
  ];

  return (
    <div
      className="fixed inset-0 z-[96] flex items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Move List and Combos' : 'Bảng Chiêu Thức & Combo'}
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto overflow-x-hidden bg-[#0f1422] border-2 border-amber-400/90 rounded-2xl p-4 sm:p-6 shadow-[0_10px_0_#07090f,0_24px_60px_rgba(0,0,0,0.85)]">
        <div className="flex items-start sm:items-center justify-between gap-3 border-b border-stone-800 pb-4 mb-4 min-w-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <CharacterPortrait
              id={charId}
              formId={
                form.id === 'luffy_gear4'
                  ? `luffy_gear4_${previewSub}`
                  : form.id
              }
              isGear5={form.id === 'luffy_gear5'}
              alt={`${heroDisplayName} portrait`}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg border-2 border-amber-400 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-black text-amber-300 leading-tight break-words">
                {heroDisplayName} — {isEn ? 'Moveset & 3-Bar Rage System' : 'Hệ Thống Chiêu Thức & 3 Nấc Nộ'}
              </h2>
              <p className="text-xs text-stone-300 mt-1">
                {isEn ? 'Current Form:' : 'Dạng hiện tại:'}{' '}
                <span className="text-white font-semibold">{formDisplayName}</span>
                {form.id === 'luffy_gear4' ? ` (${previewSub.toUpperCase()})` : ''}
                {isEn
                  ? ' · Rage 0–300 · Awakening (≤35% HP) · Desperation (≤15% HP)'
                  : ' · Thanh Nộ 0–300 · Thức Tỉnh (≤35% HP) · Đường Cùng (≤15% HP)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close Move List' : 'Đóng Bảng Chiêu'}
            className="shrink-0 p-2 bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Preview Tabs inside Modal */}
        <div className="flex flex-wrap items-center gap-1.5 mb-5">
          {spec.forms.map((fm) => (
            <button
              key={fm.id}
              type="button"
              onClick={() => setPreviewTier(fm.tier)}
              className={`px-3 py-1.5 rounded-lg text-xs font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                previewTier === fm.tier
                  ? 'bg-amber-400 text-stone-950 font-bold'
                  : 'bg-[#171e31] text-stone-300 hover:text-white border border-stone-700'
              }`}
            >
              [{fm.hotkey}] {getLocalizedFormName(fm.id, fm.name, lang)}
            </button>
          ))}
          {form.id === 'luffy_gear4' && (
            <div className="flex items-center gap-1 ml-2">
              {(['boundman', 'snakeman'] as const).map((sm) => (
                <button
                  key={sm}
                  type="button"
                  onClick={() => setPreviewSub(sm)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                    previewSub === sm
                      ? 'bg-rose-600 text-white font-bold border border-rose-300'
                      : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-700'
                  }`}
                >
                  [{k(b.p1_gear4_toggle)}] {sm}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Active Form 7 Signature Skills + Conditional Arts */}
          <div>
            <h3 className="font-impact text-sm uppercase tracking-widest text-amber-400 mb-3">
              {isEn ? '01. Rage-Tiered Moveset' : '01. Bộ Chiêu Phân Cấp Nộ'} — {formDisplayName}
            </h3>
            <div className="flex flex-col gap-2">
              {skillRows.map(({ key, slot }) => {
                const sk = activeSkills[slot];
                const rageCost = getSkillRageCost(slot, sk);
                return (
                  <div
                    key={slot}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 bg-[#171e31] border border-stone-700/80 rounded-lg px-3 py-2 min-w-0"
                  >
                    <SkillTile art={scrollBySlot[slot] ? shopSkillArt(scrollBySlot[slot]!) : skillArt(charId, previewTier, slot, form.id, previewSub)} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white leading-tight line-clamp-2">
                        {getLocalizedSkillName(scrollBySlot[slot] ?? '', sk.name, lang)}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        DMG {sk.damage} ·{' '}
                        {rageCost === 0
                          ? isEn
                            ? `0 Rage · CD ${sk.cd ?? 4}s`
                            : `0 Nộ · Hồi chiêu ${sk.cd ?? 4}s`
                          : isEn
                            ? `${Math.round(rageCost / 100)} Rage Bar(s) (${rageCost})`
                            : `${Math.round(rageCost / 100)} Nấc Nộ (${rageCost})`}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-950/75 border border-amber-400/30 font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                      {key}
                    </span>
                  </div>
                );
              })}

              {condSkills && (
                <>
                  <div className="flex items-center justify-between gap-3 bg-amber-950/45 border border-amber-500/60 rounded-lg px-3 py-2 mt-1">
                    <SkillTile art={specialArt(charId, 'Y_awakened')} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-amber-200 leading-tight line-clamp-2">
                        {getLocalizedSkillName('', condSkills.Y_awakened.name, lang)}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        DMG {condSkills.Y_awakened.damage} ·{' '}
                        {isEn
                          ? 'Unlocked in Awakening (HP ≤ 35%) · 1 Rage Bar'
                          : 'Mở khi Thức Tỉnh (HP ≤ 35%) · 1 Nấc Nộ'}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                      {k(b.p1_awakened_super)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-red-950/50 border border-red-500/70 rounded-lg px-3 py-2">
                    <SkillTile art={specialArt(charId, 'P_desperation')} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-red-200 leading-tight line-clamp-2">
                        {getLocalizedSkillName('', condSkills.P_desperation.name, lang)}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        DMG {condSkills.P_desperation.damage} ·{' '}
                        {isEn
                          ? 'Desperation (HP ≤ 15%) · 0 Rage · 1x/Match'
                          : 'Đường Cùng (HP ≤ 15%) · 0 Nộ · 1 lần/trận'}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-red-300 shrink-0">
                      {k(b.p1_desperation)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-yellow-950/40 border border-yellow-400/60 rounded-lg px-3 py-2">
                    <SkillTile art={specialArt(charId, 'F_finisher')} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-yellow-200 leading-tight line-clamp-2">
                        {getLocalizedSkillName('', condSkills.F_finisher.name, lang)}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        DMG {condSkills.F_finisher.damage} ·{' '}
                        {isEn
                          ? 'Combo Finisher at ≥ 20 Hits · 0 Rage'
                          : 'Kết liễu khi Combo ≥ 20 đòn · 0 Nộ'}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-yellow-300 shrink-0">
                      {k(b.p1_finisher)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Universal Combo Tree & Jump Force Rules */}
          <div>
            <h3 className="font-impact text-sm uppercase tracking-widest text-amber-400 mb-3">
              {isEn
                ? '02. Jump Force, 3-Hero Tag & Combo Chain System'
                : '02. Hệ Thống Jump Force, Đội 3 Tướng & Chuỗi Đòn Đánh'}
            </h3>
            <div className="bg-[#131a2c] border border-stone-700/80 rounded-lg px-3 py-2.5 mb-3 text-xs text-stone-200 space-y-1.5">
              <div className="font-bold text-amber-300">
                [{k(b.p1_awaken)}]{' '}
                {isEn
                  ? 'Jump Force Awakening & 3-Bar Rage Gauge (0 – 300):'
                  : 'Thức Tỉnh Jump Force & Thanh Nộ 3 Nấc (0 – 300):'}
              </div>
              <div>
                {isEn ? (
                  <>
                    At 50% Rage press <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> to transform · At 100% Rage press <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> to enter Ultimate Form directly (Gear 5 / King of Hell / Ifrit / Flame Dragon). Hold <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> 0.6s to revert to Base keeping Rage (P2: {k(b.p2_awaken)}).
                  </>
                ) : (
                  <>
                    Đủ 50% Nộ nhấn <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> để lên cấp biến hình · Đầy 100% Nộ nhấn <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> lên thẳng Dạng Tối Thượng (Gear 5 / Vua Địa Ngục / Ifrit / Hỏa Long). Giữ <span className="text-amber-300 font-bold">[{k(b.p1_awaken)}]</span> 0.6s để hạ về Base giữ nguyên Nộ (P2: {k(b.p2_awaken)}).
                  </>
                )}
              </div>
              <div>
                {isEn ? (
                  <>
                    <span className="text-cyan-300 font-bold">3-Hero Team Battle:</span> Shared HP & Rage bar; each ally remembers their own Transformation Form. Press <span className="text-amber-300 font-bold">[{k(b.p1_assist)}]</span> for Assist · Press <span className="text-cyan-300 font-bold">[{k(b.p1_tag)}] / [{k(b.p1_tag_alt)}]</span> to quick-tag mid-combo!
                  </>
                ) : (
                  <>
                    <span className="text-cyan-300 font-bold">Đấu Đội 3 Tướng:</span> Chung thanh Máu &amp; Nộ, mỗi đồng đội nhớ riêng Dạng Biến Hình. Nhấn <span className="text-amber-300 font-bold">[{k(b.p1_assist)}]</span> gọi Assist · Nhấn <span className="text-cyan-300 font-bold">[{k(b.p1_tag)}] / [{k(b.p1_tag_alt)}]</span> đổi người nối combo tốc biến!
                  </>
                )}
              </div>
              <div>
                {isEn ? (
                  <>
                    <span className="text-sky-300 font-bold">High-Speed Chase &amp; Area Change:</span> Press <span className="text-sky-300 font-bold">[{k(b.p1_chase)}] / [{k(b.p1_dash)}]</span> to dash mid-air after launched foes. When an opponent ≤ 50% HP takes a heavy/Ultimate hit near the arena wall, they crash through to a new Arena!
                  </>
                ) : (
                  <>
                    <span className="text-sky-300 font-bold">Truy Kích &amp; Area Change:</span> Nhấn <span className="text-sky-300 font-bold">[{k(b.p1_chase)}] / [{k(b.p1_dash)}]</span> lướt không trung truy kích khi đối thủ bị hất tung. Khi đối thủ ≤ 50% HP trúng đòn mạnh / Ultimate sát rìa sàn sẽ phá vỡ tường bay sang Map mới!
                  </>
                )}
              </div>
              <div className="text-stone-400">
                {isEn
                  ? `On Hit: +6 Rage · Hit Taken: +9 Rage · Guard: +3 Rage · Perfect Guard: +33 Rage · HP ≤ 35%: +15% DMG, 1.5x Rage · Pause: ${k(b.sys_pause)} · Move List: Tab`
                  : `Đánh trúng: +6 Nộ · Bị trúng: +9 Nộ · Đỡ: +3 Nộ · Perfect Guard: +33 Nộ · HP ≤ 35%: +15% DMG, hồi Nộ ×1.5 · Tạm dừng: ${k(b.sys_pause)} · Bảng chiêu: Tab`}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {comboGuide(isEn, b).map((c) => (
                <div
                  key={c.name}
                  className="bg-[#171e31] border border-stone-800 rounded-lg px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0">
                    <span className="text-xs font-bold text-white min-w-0">{c.name}</span>
                    <span className="font-mono-num text-[11px] font-bold text-sky-300">
                      {c.keys}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{c.effect}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** One row of the pause menu: a label and the choices beside it. */
function PauseChoice<T extends string>({ label, value, options, tone, onPick }: {
  label: string;
  value: string;
  options: readonly { id: T; label: string }[];
  tone: string;
  onPick: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-w-0">
      <span className="text-[13px] font-impact uppercase tracking-wider text-stone-200">{label}</span>
      <div className="flex flex-wrap items-center gap-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onPick(o.id)}
            aria-pressed={value === o.id}
            className={`px-2.5 py-1 rounded-md text-xs font-impact uppercase tracking-wider whitespace-nowrap cursor-pointer ${
              value === o.id ? `${tone} text-stone-950 font-bold` : 'bg-stone-800 text-stone-200 hover:bg-stone-700 hover:text-white'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PauseModal({
  stage,
  weather,
  graphicsQuality,
  place = 'duel',
  online = false,
  onSetStage,
  onSetWeather,
  onSetGraphicsQuality,
  onResume,
  onRestart,
  onMoveList,
  onOpenSettings,
  onTitle,
}: {
  stage: StageId;
  weather: WeatherId;
  graphicsQuality: GraphicsQuality;
  /** The 5v5 has its own map, so there is no arena and no weather to choose. */
  place?: 'duel' | 'rift';
  /** An online match runs on for the others: nothing of the world can be changed or restarted. */
  online?: boolean;
  onSetStage: (stage: StageId) => void;
  onSetWeather: (weather: WeatherId) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onResume: () => void;
  onRestart: () => void;
  onMoveList: () => void;
  onOpenSettings?: () => void;
  onTitle: () => void;
}) {
  const { isEn, stageLabel, t } = useI18n();
  const side = 'flex items-center justify-center gap-2 min-h-[42px] py-2 px-3 bg-stone-800 hover:bg-stone-700 text-white font-impact text-sm uppercase tracking-wide rounded-lg cursor-pointer text-center leading-tight';
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Game Paused' : 'Tạm Dừng'}
    >
      <div className="relative w-full max-w-lg max-h-[94vh] overflow-y-auto overflow-x-hidden bg-[#0f1422] border-2 border-amber-400/90 rounded-2xl p-5 shadow-[0_18px_60px_rgba(0,0,0,0.85)] flex flex-col gap-3">
        <button
          type="button"
          onClick={onResume}
          aria-label={isEn ? 'Close Pause Menu' : 'Đóng Menu Tạm Dừng'}
          className="absolute right-3.5 top-3.5 rounded-lg border border-stone-700 bg-stone-900/90 p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="text-center pb-2 border-b border-stone-800 px-8">
          <h2 className="font-display text-2xl sm:text-3xl font-black text-amber-300 tracking-wider">
            {online ? (isEn ? 'MENU' : 'BẢNG CHỌN') : isEn ? 'PAUSED' : 'TẠM DỪNG'}
          </h2>
          <p className="text-[13px] text-stone-300 mt-0.5">
            {online
              ? isEn ? 'An online match does not stop: the battle goes on.' : 'Trận trực tuyến không dừng lại, giao tranh vẫn tiếp diễn.'
              : place === 'rift' ? (isEn ? '5v5 against bots' : 'Trận 5v5 với bot') : stageLabel(stage)}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pb-3 border-b border-stone-800 min-w-0">
          {place === 'duel' && !online && (
            <>
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className="text-[13px] font-impact uppercase tracking-wider text-stone-200">
                  {isEn ? `3D Arena (${STAGE_ORDER.length} Worlds)` : `Sàn Đấu 3D (${STAGE_ORDER.length} Thế Giới)`}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {STAGE_ORDER.map((stId) => (
                    <button
                      key={stId}
                      type="button"
                      onClick={() => onSetStage(stId)}
                      aria-pressed={stage === stId}
                      className={`px-2 py-1 rounded-md text-[11px] font-impact uppercase tracking-wide cursor-pointer whitespace-nowrap ${
                        stage === stId ? 'bg-amber-400 text-stone-950 font-bold' : 'bg-stone-800 text-stone-200 hover:bg-stone-700 hover:text-white'
                      }`}
                    >
                      {stageLabel(stId)}
                    </button>
                  ))}
                </div>
              </div>
              <PauseChoice
                label={isEn ? 'Weather' : 'Thời Tiết'}
                value={weather}
                tone="bg-sky-400"
                onPick={onSetWeather}
                options={[
                  { id: 'sunset', label: t('modes.weatherSunset') },
                  { id: 'storm', label: t('modes.weatherStorm') },
                  { id: 'moonlight', label: t('modes.weatherMoon') },
                ]}
              />
            </>
          )}
          <PauseChoice
            label={isEn ? 'Graphics' : 'Đồ Họa'}
            value={graphicsQuality as string}
            tone="bg-emerald-400"
            onPick={(q) => onSetGraphicsQuality(q as GraphicsQuality)}
            options={[
              { id: 'low', label: t('settings.qualLow') },
              { id: 'medium', label: t('settings.qualMed') },
              { id: 'high', label: t('settings.qualHigh') },
              { id: 'ultra', label: t('settings.qualUltra') },
            ]}
          />
        </div>

        <button
          type="button"
          onClick={onResume}
          className="flex items-center justify-center gap-2 py-3 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-impact text-base font-bold uppercase tracking-wider rounded-lg cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>{isEn ? 'Resume Battle' : 'Tiếp Tục Trận Đấu'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onMoveList} className={side}>
            <BookOpen className="w-4 h-4 shrink-0 text-amber-300" />
            <span>{isEn ? 'Moves & Combos' : 'Chiêu & Combo'}</span>
          </button>
          {onOpenSettings && (
            <button type="button" onClick={onOpenSettings} className={side}>
              <Settings className="w-4 h-4 shrink-0 text-cyan-300" />
              <span>{isEn ? 'Settings & Keys' : 'Cài Đặt & Phím'}</span>
            </button>
          )}
          {!online && (
            <button type="button" onClick={onRestart} className={side}>
              <RotateCcw className="w-4 h-4 shrink-0 text-sky-300" />
              <span>{isEn ? 'Restart Match' : 'Đấu Lại'}</span>
            </button>
          )}
          <button type="button" onClick={onTitle} data-testid="pause-leave" className={`${side} ${online ? 'col-span-2 !bg-rose-950/80 hover:!bg-rose-900 !text-rose-100 border border-rose-500/60' : ''}`}>
            <Home className="w-4 h-4 shrink-0" />
            <span>{online ? (isEn ? 'Leave to the lobby' : 'Rời Trận Về Sảnh') : isEn ? 'Back to Lobby' : 'Về Sảnh'}</span>
          </button>
        </div>
        {online && (
          <p className="-mt-1 text-center text-[12.5px] leading-snug text-stone-300">
            {place === 'rift'
              ? isEn ? 'A bot plays for you while you are away. You can come back until the match ends.' : 'Bot đánh thay khi bạn vắng mặt. Bạn vào lại được cho tới khi trận kết thúc.'
              : isEn ? 'Away for more than 15 seconds can cost you the match.' : 'Vắng mặt quá 15 giây có thể bị xử thua.'}
          </p>
        )}
      </div>
    </div>
  );
}
