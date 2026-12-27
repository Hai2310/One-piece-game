import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Crown,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  EXCITEMENT_TIER_ORDER,
  FIGHTER_CATALOG,
  getVipTierMeta,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  AVATAR_FRAMES_CATALOG,
  PROFILE_BANNER_THEMES,
  getMaxAvatarUploadResolution,
  getMaxProfileBioLength,
  isAvatarFrameUnlocked,
  isProfileBannerUnlocked,
  resolveAvatarFrameDefinition,
  resolveProfileBannerTheme,
  sanitizeProfileBio,
} from '../../shared/profileCustomization';
import { useI18n } from '../i18n';
import {
  getLocalizedFighterArchetype,
  getLocalizedFighterEpithet,
  getLocalizedFighterName,
} from '../i18n/catalogLocalization';
import { liveOpsClient, sanitizeClientCustomAvatarUrl } from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';
import { UserAvatarImage, resolveSafeFighterId, type UserAvatarImageProps } from './UserAvatarImage';
import { VipAvatarFrame } from './VipAvatarFrame';

export { UserAvatarImage, type UserAvatarImageProps };

export interface AvatarPickerModalProps {
  open: boolean;
  currentFighterId: FighterId;
  currentCustomAvatarUrl?: string | null;
  currentAvatarFrameId?: string | null;
  currentBannerThemeId?: string | null;
  currentBio?: string | null;
  vipLevel?: number;
  vipActive?: boolean;
  onOpenVipShop?: () => void;
  onClose: () => void;
  onSaved?: (result: {
    showcaseFighterId: FighterId;
    customAvatarUrl: string | null;
    avatarFrameId?: string;
    profileBannerTheme?: string;
    profileBio?: string;
  }) => void;
}

const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB pre-compression safety cap
const ACCEPTED_MIME_REGEX = /^image\/(png|jpeg|jpg|webp)$/i;
const ACCEPTED_EXT_REGEX = /\.(png|jpe?g|webp)$/i;

const TIER_BADGE_STYLES: Record<ExcitementTier, string> = {
  'SSS+':
    'bg-gradient-to-r from-rose-600 via-amber-500 to-yellow-300 text-slate-950 border-yellow-200',
  SSS: 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-300/80',
  SS: 'bg-gradient-to-r from-fuchsia-600 to-purple-500 text-white border-fuchsia-300/70',
  S: 'bg-gradient-to-r from-amber-500/95 to-yellow-500/95 text-slate-950 border-amber-200/80',
  A: 'bg-sky-500/30 text-sky-200 border-sky-400/60',
  B: 'bg-emerald-500/30 text-emerald-200 border-emerald-400/60',
  C: 'bg-slate-700/70 text-slate-200 border-slate-400/50',
};

const TIER_FILTERS_DESC: readonly ExcitementTier[] = [...EXCITEMENT_TIER_ORDER].reverse();

function normalizeSearchToken(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function estimateDataUrlKb(dataUrl: string | null): number | null {
  if (!dataUrl) return null;
  const commaIdx = dataUrl.indexOf(',');
  const base64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  const approxBytes = Math.round((base64Len * 3) / 4);
  return Math.max(1, Math.round(approxBytes / 1024));
}

function loadHtmlImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('FILE_READ_ERROR'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('FILE_READ_ERROR'));
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('IMAGE_DECODE_ERROR'));
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

async function processAvatarFileToDataUrl(
  file: File,
  isEn: boolean,
  targetCanvasSize = 256
): Promise<{ dataUrl: string; sizeKb: number }> {
  const mimeOk = file.type ? ACCEPTED_MIME_REGEX.test(file.type) : ACCEPTED_EXT_REGEX.test(file.name);
  if (!mimeOk) {
    throw new Error(
      isEn
        ? 'Unsupported file format. Please choose a PNG, JPG, or WebP image.'
        : 'Định dạng ảnh chưa hỗ trợ. Vui lòng chọn tệp PNG, JPG hoặc WebP.'
    );
  }

  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error(
      isEn
        ? 'Selected file is too large (max 15MB before resize).'
        : 'Tệp ảnh quá lớn (tối đa 15MB trước khi tối ưu).'
    );
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetCanvasSize;
  canvas.height = targetCanvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(
      isEn
        ? 'Browser canvas is unavailable for image processing.'
        : 'Trình duyệt không hỗ trợ xử lý ảnh Canvas.'
    );
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, targetCanvasSize, targetCanvasSize);

  let bitmap: ImageBitmap | null = null;
  try {
    if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
      try {
        bitmap = await window.createImageBitmap(file);
      } catch {
        bitmap = null;
      }
    }

    if (bitmap) {
      const srcW = bitmap.width;
      const srcH = bitmap.height;
      if (srcW <= 0 || srcH <= 0) throw new Error('IMAGE_DECODE_ERROR');
      const side = Math.min(srcW, srcH);
      const sx = Math.floor((srcW - side) / 2);
      const sy = Math.floor((srcH - side) / 2);
      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, targetCanvasSize, targetCanvasSize);
    } else {
      const img = await loadHtmlImageFromFile(file);
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (srcW <= 0 || srcH <= 0) throw new Error('IMAGE_DECODE_ERROR');
      const side = Math.min(srcW, srcH);
      const sx = Math.floor((srcW - side) / 2);
      const sy = Math.floor((srcH - side) / 2);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, targetCanvasSize, targetCanvasSize);
    }
  } catch {
    throw new Error(
      isEn
        ? 'Could not decode this image file. Please try another PNG, JPG, or WebP photo.'
        : 'Không thể đọc tệp ảnh này. Vui lòng thử ảnh PNG, JPG hoặc WebP khác.'
    );
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
  }

  let encoded = canvas.toDataURL('image/webp', 0.87);
  if (!encoded.startsWith('data:image/webp;base64,') || encoded.length > 260_000) {
    encoded = canvas.toDataURL('image/jpeg', 0.86);
  }
  if (encoded.length > 400_000) {
    encoded = canvas.toDataURL('image/jpeg', 0.72);
  }

  const sanitized = sanitizeClientCustomAvatarUrl(encoded);
  if (!sanitized) {
    throw new Error(
      isEn
        ? 'Processed image exceeded size limit (~400KB). Please choose a simpler photo.'
        : 'Ảnh sau khi nén vẫn vượt giới hạn (~400KB). Vui lòng chọn ảnh nhẹ hơn.'
    );
  }

  return {
    dataUrl: sanitized,
    sizeKb: estimateDataUrlKb(sanitized) ?? 20,
  };
}

type StudioTab = 'PHOTO_HERO' | 'VIP_FRAMES' | 'VIP_PERKS_BIO';

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  open,
  currentFighterId,
  currentCustomAvatarUrl = null,
  currentAvatarFrameId = null,
  currentBannerThemeId = null,
  currentBio = '',
  vipLevel = 0,
  vipActive = false,
  onOpenVipShop,
  onClose,
  onSaved,
}) => {
  const { lang, isEn } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialFighterId = resolveSafeFighterId(currentFighterId);
  const initialCustomUrl = sanitizeClientCustomAvatarUrl(currentCustomAvatarUrl);
  const initialFrameId = resolveAvatarFrameDefinition(currentAvatarFrameId, vipLevel, vipActive).id;
  const initialBannerId = resolveProfileBannerTheme(currentBannerThemeId, vipLevel, vipActive).id;
  const initialBio = sanitizeProfileBio(currentBio ?? '', vipLevel, vipActive);

  const [activeTab, setActiveTab] = useState<StudioTab>('PHOTO_HERO');
  const [selectedFighterId, setSelectedFighterId] = useState<FighterId>(initialFighterId);
  const [draftCustomAvatarUrl, setDraftCustomAvatarUrl] = useState<string | null>(initialCustomUrl);
  const [draftFrameId, setDraftFrameId] = useState<string>(initialFrameId);
  const [draftBannerId, setDraftBannerId] = useState<string>(initialBannerId);
  const [draftBio, setDraftBio] = useState<string>(initialBio);

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | ExcitementTier>('ALL');
  const [processingFile, setProcessingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const targetResolution = getMaxAvatarUploadResolution(vipLevel, vipActive);
  const maxBioLength = getMaxProfileBioLength(vipLevel, vipActive);
  const effectiveVipLevel = Math.max(vipLevel, vipActive ? 3 : 0);
  const currentVipMeta = getVipTierMeta(effectiveVipLevel);

  useEffect(() => {
    if (!open) return;
    setActiveTab('PHOTO_HERO');
    setSelectedFighterId(resolveSafeFighterId(currentFighterId));
    setDraftCustomAvatarUrl(sanitizeClientCustomAvatarUrl(currentCustomAvatarUrl));
    setDraftFrameId(resolveAvatarFrameDefinition(currentAvatarFrameId, vipLevel, vipActive).id);
    setDraftBannerId(resolveProfileBannerTheme(currentBannerThemeId, vipLevel, vipActive).id);
    setDraftBio(sanitizeProfileBio(currentBio ?? '', vipLevel, vipActive));
    setSearchQuery('');
    setTierFilter('ALL');
    setErrorMsg(null);
    setProcessingFile(false);
    setSaving(false);
  }, [
    open,
    currentFighterId,
    currentCustomAvatarUrl,
    currentAvatarFrameId,
    currentBannerThemeId,
    currentBio,
    vipLevel,
    vipActive,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  const filteredFighterIds = useMemo(() => {
    const token = normalizeSearchToken(searchQuery);
    return ALL_FIGHTER_IDS.filter((fId) => {
      const entry = FIGHTER_CATALOG[fId];
      if (!entry) return false;
      if (tierFilter !== 'ALL' && entry.tier !== tierFilter) return false;
      if (!token) return true;
      const haystack = normalizeSearchToken(
        `${getLocalizedFighterName(fId, lang)} ${getLocalizedFighterEpithet(fId, lang)} ${getLocalizedFighterArchetype(fId, lang)} ${entry.commercialName} ${entry.epithet} ${entry.tier} ${entry.archetypeLabel} ${fId}`
      );
      return haystack.includes(token);
    });
  }, [searchQuery, tierFilter, lang]);

  const activeHeroEntry = FIGHTER_CATALOG[selectedFighterId] ?? FIGHTER_CATALOG.luffy;
  const activeFrameDef = resolveAvatarFrameDefinition(draftFrameId, vipLevel, vipActive);
  const activeBannerDef = resolveProfileBannerTheme(draftBannerId, vipLevel, vipActive);
  const customSizeKb = useMemo(
    () => estimateDataUrlKb(draftCustomAvatarUrl),
    [draftCustomAvatarUrl]
  );

  const hasChanges =
    selectedFighterId !== initialFighterId ||
    draftCustomAvatarUrl !== initialCustomUrl ||
    draftFrameId !== initialFrameId ||
    draftBannerId !== initialBannerId ||
    sanitizeProfileBio(draftBio, vipLevel, vipActive) !== initialBio;

  const handleOpenFilePicker = useCallback(() => {
    setErrorMsg(null);
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setProcessingFile(true);
      setErrorMsg(null);
      try {
        const { dataUrl } = await processAvatarFileToDataUrl(file, isEn, targetResolution);
        setDraftCustomAvatarUrl(dataUrl);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Could not process the selected photo.'
              : 'Không thể xử lý ảnh vừa chọn.'
        );
      } finally {
        setProcessingFile(false);
      }
    },
    [isEn, targetResolution]
  );

  const handleSave = useCallback(async () => {
    if (saving || processingFile) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const cleanBio = sanitizeProfileBio(draftBio, vipLevel, vipActive);
      const res = await liveOpsClient.updateAvatar({
        showcaseFighterId: selectedFighterId,
        customAvatarUrl: draftCustomAvatarUrl,
        avatarFrameId: draftFrameId,
        profileBannerTheme: draftBannerId,
        profileBio: cleanBio,
      });
      onSaved?.({
        showcaseFighterId: res.showcaseFighterId,
        customAvatarUrl: res.customAvatarUrl,
        avatarFrameId: res.avatarFrameId ?? draftFrameId,
        profileBannerTheme: res.profileBannerTheme ?? draftBannerId,
        profileBio: res.profileBio ?? cleanBio,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to save profile customization. Please try again.'
            : 'Không thể lưu tuỳ chỉnh hồ sơ. Vui lòng thử lại.'
      );
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    processingFile,
    draftBio,
    vipLevel,
    vipActive,
    selectedFighterId,
    draftCustomAvatarUrl,
    draftFrameId,
    draftBannerId,
    onSaved,
    onClose,
    isEn,
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/92 p-3 sm:p-5"
      onClick={() => {
        if (!saving) onClose();
      }}
      data-testid="avatar-picker-modal-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Profile & VIP Studio' : 'Studio Ảnh Đại Diện & Viền VIP'}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border-2 border-amber-400/65 bg-gradient-to-b from-[#101c36] via-[#0b1326] to-[#070d1a] text-slate-100 shadow-[0_24px_72px_rgba(0,0,0,0.92)]"
        onClick={(e) => e.stopPropagation()}
        data-testid="avatar-picker-modal"
      >
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 pb-3 border-b border-slate-700/80 bg-slate-950/50">
          <div className="min-w-0">
            <h3 className="inline-flex items-center gap-2 font-display font-black text-base sm:text-lg tracking-wide text-amber-200">
              <Camera className="w-5 h-5 text-amber-300 shrink-0" />
              <span className="truncate">
                {isEn
                  ? 'CAPTAIN PROFILE STUDIO · PHOTO & SPARKLING VIP FRAMES'
                  : 'STUDIO HỒ SƠ THUYỀN TRƯỞNG · TẢI ẢNH & VIỀN VIP LẤP LÁNH'}
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {isEn
                ? `Upload your photo (${targetResolution}×${targetResolution} ${effectiveVipLevel > 0 ? 'HD VIP' : 'Standard'}) · Equip sparkling VIP borders, card banners & captain bio.`
                : `Tải ảnh từ máy (${targetResolution}×${targetResolution} ${effectiveVipLevel > 0 ? 'VIP Siêu Nét' : 'Tiêu Chuẩn'}) · Chọn viền Avatar VIP lấp lánh, nền hồ sơ & chữ ký.`}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={isEn ? 'Close studio' : 'Đóng'}
            className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-rose-600 disabled:opacity-50 flex items-center justify-center text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Profile Card Banner + Sparkling Frame Preview */}
        <div
          className="shrink-0 px-4 sm:px-6 py-4 border-b border-slate-700/75 transition-all"
          style={{ background: activeBannerDef.gradientCss }}
        >
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <VipAvatarFrame
              fighterId={selectedFighterId}
              customAvatarUrl={draftCustomAvatarUrl}
              avatarFrameId={draftFrameId}
              vipLevel={vipLevel}
              vipActive={vipActive}
              shape="circle"
              sizeClass="w-24 h-24 sm:w-28 sm:h-28"
              showVipBadge
            />

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                {draftCustomAvatarUrl ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-sky-500/20 text-sky-200 border border-sky-400/55">
                    <Camera className="w-3 h-3" />
                    <span>
                      {isEn ? 'Uploaded Photo' : 'Ảnh Cá Nhân'} ({targetResolution}px)
                    </span>
                    {customSizeKb ? <span className="font-mono-num">· ~{customSizeKb}KB</span> : null}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500/20 text-amber-200 border border-amber-400/55">
                    <Sparkles className="w-3 h-3" />
                    <span>{isEn ? 'Hero Portrait' : 'Chân Dung Tướng'}</span>
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border"
                  style={{
                    borderColor: `${activeFrameDef.accentHex}99`,
                    backgroundColor: `${activeFrameDef.accentHex}22`,
                    color: activeFrameDef.secondaryHex,
                  }}
                >
                  <Crown className="w-3 h-3 shrink-0" />
                  <span>{isEn ? activeFrameDef.nameEn : activeFrameDef.nameVi}</span>
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black border ${TIER_BADGE_STYLES[activeHeroEntry.tier]}`}
                >
                  {activeHeroEntry.tier}
                </span>
              </div>

              <div className="mt-1.5 text-sm sm:text-base font-black text-white truncate">
                {getLocalizedFighterName(selectedFighterId, lang)}
              </div>
              <div className="text-xs text-slate-200/90 italic truncate">
                {draftBio.trim()
                  ? `"${draftBio.trim()}"`
                  : draftCustomAvatarUrl
                    ? isEn
                      ? `Fallback hero: ${getLocalizedFighterName(selectedFighterId, lang)}`
                      : `Tướng đại diện kèm theo: ${getLocalizedFighterName(selectedFighterId, lang)}`
                    : getLocalizedFighterEpithet(selectedFighterId, lang)}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                  data-testid="avatar-file-input"
                />
                <button
                  type="button"
                  disabled={processingFile || saving}
                  onClick={handleOpenFilePicker}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 disabled:opacity-60 text-slate-950 font-black text-xs shadow-[0_6px_20px_rgba(251,191,36,0.3)] transition-all cursor-pointer"
                  data-testid="avatar-upload-btn"
                >
                  {processingFile ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Upload className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {processingFile
                      ? isEn
                        ? 'Processing...'
                        : 'Đang Xử Lý...'
                      : isEn
                        ? 'Upload My Photo'
                        : 'Tải Ảnh Của Bạn Lên'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!draftCustomAvatarUrl || processingFile || saving}
                  onClick={() => {
                    setErrorMsg(null);
                    setDraftCustomAvatarUrl(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                    draftCustomAvatarUrl
                      ? 'bg-slate-800/95 hover:bg-slate-700 border-amber-400/55 text-amber-200 cursor-pointer'
                      : 'bg-slate-900/60 border-slate-700/70 text-slate-500 cursor-not-allowed'
                  }`}
                  data-testid="avatar-reset-hero-btn"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Use Hero Portrait' : 'Về Ảnh Tướng'}</span>
                </button>

                {onOpenVipShop && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenVipShop();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600/80 to-amber-500/80 hover:brightness-110 border border-amber-300/70 text-white text-xs font-black cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{effectiveVipLevel > 0 ? `VIP ${effectiveVipLevel} · ${isEn ? 'Upgrade' : 'Nâng Cấp'}` : isEn ? 'Unlock VIP' : 'Mở Khóa VIP'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Studio Sub-Navigation Tabs */}
        <div className="shrink-0 flex flex-wrap items-center gap-2 px-4 sm:px-6 py-2.5 bg-slate-950/75 border-b border-slate-800">
          <button
            type="button"
            data-testid="studio-tab-photo-hero"
            onClick={() => setActiveTab('PHOTO_HERO')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
              activeTab === 'PHOTO_HERO'
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400/50'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{isEn ? '1. Photo & 43 Heroes' : '1. Ảnh & 43 Tướng'}</span>
          </button>

          <button
            type="button"
            data-testid="studio-tab-vip-frames"
            onClick={() => setActiveTab('VIP_FRAMES')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
              activeTab === 'VIP_FRAMES'
                ? 'bg-gradient-to-r from-fuchsia-500 to-amber-400 text-slate-950 border-amber-200'
                : 'bg-slate-900 text-amber-200 border-amber-400/40 hover:border-amber-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? '2. Sparkling VIP Borders & Banners'
                : '2. Viền VIP Lấp Lánh & Hình Nền'}
            </span>
          </button>

          <button
            type="button"
            data-testid="studio-tab-vip-perks"
            onClick={() => setActiveTab('VIP_PERKS_BIO')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
              activeTab === 'VIP_PERKS_BIO'
                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                : 'bg-slate-900 text-cyan-200 border-cyan-400/35 hover:border-cyan-300'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{isEn ? '3. Bio & Full VIP Rewards' : '3. Chữ Ký & Quà VIP'}</span>
          </button>
        </div>

        {/* Tab Body */}
        {activeTab === 'PHOTO_HERO' && (
          <>
            <div className="shrink-0 px-4 sm:px-6 pt-3 pb-2.5 space-y-2 bg-slate-950/25 border-b border-slate-800/80">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Search 43 One Piece fighters (Luffy, Lucci CP0, Shanks...)'
                        : 'Tìm trong 43 tướng One Piece (Luffy, Lucci CP0, Shanks...)'
                    }
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950/90 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-white placeholder:text-slate-400"
                    data-testid="avatar-hero-search-input"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={isEn ? 'Clear search' : 'Xóa tìm kiếm'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-[11px] font-bold text-slate-300 font-mono-num px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 shrink-0">
                  {filteredFighterIds.length}/{ALL_FIGHTER_IDS.length} {isEn ? 'Heroes' : 'Tướng'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTierFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    tierFilter === 'ALL'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900/80 text-slate-300 border-slate-700/80 hover:border-slate-500'
                  }`}
                >
                  {isEn ? `All (${ALL_FIGHTER_IDS.length})` : `Tất Cả (${ALL_FIGHTER_IDS.length})`}
                </button>
                {TIER_FILTERS_DESC.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      tierFilter === tier
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900/80 text-slate-300 border-slate-700/80 hover:border-slate-500'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-3.5">
              <div
                className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5"
                data-testid="avatar-hero-grid"
              >
                {filteredFighterIds.map((fId) => {
                  const entry = FIGHTER_CATALOG[fId];
                  const isSelectedFighter = selectedFighterId === fId;
                  const isActivePortrait = isSelectedFighter && !draftCustomAvatarUrl;
                  const isFallbackHero = isSelectedFighter && Boolean(draftCustomAvatarUrl);

                  return (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setSelectedFighterId(fId);
                        setDraftCustomAvatarUrl(null);
                      }}
                      title={`${getLocalizedFighterName(fId, lang)} — ${getLocalizedFighterEpithet(fId, lang)}`}
                      className={`group relative flex flex-col rounded-2xl border p-1.5 text-left transition-all cursor-pointer min-w-0 ${
                        isActivePortrait
                          ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-400/80 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                          : isFallbackHero
                            ? 'border-sky-400/70 bg-sky-500/10 ring-1 ring-sky-400/60'
                            : 'border-slate-700/80 bg-slate-900/80 hover:border-amber-400/65 hover:bg-slate-800/90 hover:-translate-y-0.5'
                      }`}
                      data-testid={`avatar-hero-option-${fId}`}
                    >
                      <div className="relative aspect-square w-full rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950">
                        <CharacterPortrait
                          id={fId}
                          className="w-full h-full transition-transform duration-200 group-hover:scale-105"
                        />
                        <span
                          className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md text-[9px] font-black leading-none border shadow-sm ${TIER_BADGE_STYLES[entry.tier]}`}
                        >
                          {entry.tier}
                        </span>
                        {isActivePortrait && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-md">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 px-0.5 text-[11px] font-bold text-slate-100 group-hover:text-amber-200 truncate text-center">
                        {getLocalizedFighterName(fId, lang)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'VIP_FRAMES' && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 mb-2.5 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>
                  {isEn
                    ? 'Sparkling Animated VIP Avatar Borders (8 Tiers)'
                    : '8 Viền Avatar VIP Lấp Lánh Phát Sáng (Tự Động Mở Theo Cấp VIP)'}
                </span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {AVATAR_FRAMES_CATALOG.map((frame) => {
                  const unlocked = isAvatarFrameUnlocked(frame.id, vipLevel, vipActive);
                  const isEquipped = draftFrameId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      disabled={!unlocked}
                      data-testid={`vip-frame-option-${frame.id}`}
                      onClick={() => {
                        setErrorMsg(null);
                        setDraftFrameId(frame.id);
                      }}
                      className={`relative flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all ${
                        isEquipped
                          ? 'border-amber-300 bg-amber-500/15 ring-2 ring-amber-400/75 cursor-pointer'
                          : unlocked
                            ? 'border-slate-700 bg-slate-900/80 hover:border-amber-400/60 cursor-pointer'
                            : 'border-slate-800 bg-slate-950/70 opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <VipAvatarFrame
                        fighterId={selectedFighterId}
                        customAvatarUrl={draftCustomAvatarUrl}
                        avatarFrameId={frame.id}
                        vipLevel={Math.max(vipLevel, frame.minVipLevel)}
                        vipActive
                        shape="circle"
                        sizeClass="w-16 h-16"
                      />
                      <div className="text-xs font-black text-white leading-snug">
                        {isEn ? frame.nameEn : frame.nameVi}
                      </div>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-black border"
                        style={{
                          borderColor: `${frame.accentHex}75`,
                          backgroundColor: `${frame.accentHex}1f`,
                          color: frame.secondaryHex,
                        }}
                      >
                        {isEn ? frame.badgeTextEn : frame.badgeTextVi}
                      </span>
                      <p className="text-[10px] text-slate-300 leading-snug">
                        {isEn ? frame.descEn : frame.descVi}
                      </p>
                      {!unlocked && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-950/90 border border-rose-400/45 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                          <Lock className="w-3 h-3" />
                          <span>VIP {frame.minVipLevel}+</span>
                        </span>
                      )}
                      {isEquipped && (
                        <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-cyan-300 mb-2.5 flex items-center gap-1.5">
                <Palette className="w-4 h-4" />
                <span>
                  {isEn
                    ? 'VIP Glowing Profile Card Banners (6 Themes)'
                    : '6 Hình Nền Thẻ Hồ Sơ VIP Phát Sáng'}
                </span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PROFILE_BANNER_THEMES.map((banner) => {
                  const unlocked = isProfileBannerUnlocked(banner.id, vipLevel, vipActive);
                  const selected = draftBannerId === banner.id;
                  return (
                    <button
                      key={banner.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        setErrorMsg(null);
                        setDraftBannerId(banner.id);
                      }}
                      style={{ background: banner.gradientCss }}
                      className={`relative rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? 'border-amber-300 ring-2 ring-amber-400/75 cursor-pointer'
                          : unlocked
                            ? 'border-slate-700 hover:border-amber-400/60 cursor-pointer'
                            : 'border-slate-800 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-white">
                          {isEn ? banner.nameEn : banner.nameVi}
                        </span>
                        {!unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                        ) : selected ? (
                          <Check className="w-4 h-4 text-amber-300 shrink-0" />
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'VIP_PERKS_BIO' && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
            {/* Bio Editor */}
            <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-black uppercase tracking-wider text-amber-300">
                  {isEn ? 'Captain Profile Bio / Battle Motto' : 'Chữ Ký & Tuyên Ngôn Hải Tặc'}
                </label>
                <span className="text-[11px] font-mono-num text-cyan-300">
                  {draftBio.length}/{maxBioLength} {effectiveVipLevel > 0
                    ? isEn ? '(VIP: up to 140)' : '(VIP Mở Rộng 140)'
                    : isEn ? '(up to 60 · VIP 140)' : '(Tối đa 60 · VIP lên 140)'}
                </span>
              </div>
              <input
                type="text"
                maxLength={maxBioLength}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Future Pirate King · Main Rob Lucci CP0 & Shanks!'
                    : 'VD: Sẽ trở thành Vua Hải Tặc · Main Rob Lucci CP0 & Luffy Gear 5!'
                }
                className="w-full rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            {/* VIP Privilege Bundle Overview */}
            <div className="rounded-2xl border border-amber-400/45 bg-gradient-to-br from-[#161028] via-[#101830] to-[#0a1324] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-300" />
                  <div>
                    <div className="text-sm font-black text-amber-200">
                      {effectiveVipLevel > 0
                        ? `VIP ${effectiveVipLevel} · ${isEn ? currentVipMeta.titleEn : currentVipMeta.titleVi}`
                        : isEn
                          ? 'Unlock VIP to Transform Your Profile & Economy'
                          : 'Quyền Lợi VIP Toàn Diện — Đẹp Lấp Lánh & Cực Nhiều Quà'}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {isEn
                        ? 'VIP automatically unlocks sparkling animated avatar rings, glowing banners, HD uploads & daily currencies!'
                        : 'Đạt VIP bạn nhận ngay viền Profile phát sáng lấp lánh, nền hồ sơ cực ngầu, tải ảnh HD + hàng loạt thưởng mỗi ngày!'}
                    </div>
                  </div>
                </div>
                {onOpenVipShop && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenVipShop();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    {isEn ? 'Open VIP Shop' : 'Vào Cửa Hàng VIP'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {[
                  {
                    vi: '✨ 7 Viền Profile VIP Lấp Lánh (xoay & kim tuyến)',
                    en: '✨ 7 Sparkling Animated VIP Avatar Borders',
                  },
                  {
                    vi: '🖼️ Tải Ảnh Cá Nhân Siêu Nét HD 384×384px',
                    en: '🖼️ Crisp 384×384 HD Custom Photo Uploads',
                  },
                  {
                    vi: '🌌 5 Hình Nền Thẻ Hồ Sơ Phát Sáng + Chữ Ký 140 ký tự',
                    en: '🌌 5 Glowing Profile Card Banners + 140-char Bio',
                  },
                  {
                    vi: '💎 Nhận Vàng & Kim Cương miễn phí MỖI NGÀY (lên tới 28,000 Vàng + 400 KC)',
                    en: '💎 Daily Gold & Diamonds Supply (up to 28K Gold + 400 Dia)',
                  },
                  {
                    vi: '💰 Tăng tới +160% Tiền Truy Nã & +250% Vàng sau trận',
                    en: '💰 Up to +160% Bounty & +250% Match Gold Boost',
                  },
                  {
                    vi: '🛍️ Giảm giá Shop tới -40% & thêm 8 lượt Quay Kho Báu/ngày',
                    en: '🛍️ Up to 40% Shop Discount & +8 Free Treasure Spins/day',
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-amber-400/25 bg-slate-950/65 px-3 py-2 text-amber-100 font-semibold leading-snug"
                  >
                    {isEn ? item.en : item.vi}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Save Bar */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-slate-700/80 bg-slate-950/80 space-y-2">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-400/55 text-xs text-rose-200"
              data-testid="avatar-picker-error"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="flex-1 min-w-0">{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-[11px] text-slate-400">
              {hasChanges
                ? isEn
                  ? 'Ready to save your photo, VIP sparkling border & bio.'
                  : 'Sẵn sàng lưu ảnh đại diện, viền VIP lấp lánh & chữ ký.'
                : isEn
                  ? `PNG / JPG / WebP · ${targetResolution}×${targetResolution} auto crop`
                  : `PNG / JPG / WebP · Tự cắt vuông ${targetResolution}×${targetResolution}`}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-bold text-slate-200 transition-colors cursor-pointer"
                data-testid="avatar-cancel-btn"
              >
                {isEn ? 'Cancel' : 'Hủy'}
              </button>
              <button
                type="button"
                disabled={saving || processingFile}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 disabled:opacity-55 text-xs font-black text-slate-950 shadow-[0_6px_22px_rgba(251,191,36,0.32)] transition-all cursor-pointer"
                data-testid="avatar-save-btn"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Check className="w-4 h-4 stroke-[2.75] shrink-0" />
                )}
                <span>
                  {saving
                    ? isEn
                      ? 'Saving...'
                      : 'Đang Lưu...'
                    : isEn
                      ? 'Save Profile'
                      : 'Lưu Hồ Sơ & Viền VIP'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AvatarPickerModal;
