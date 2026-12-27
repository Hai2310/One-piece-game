import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CharacterId } from '../game/types';
import { useI18n } from '../i18n';
import {
  deleteStudioAsset,
  extractSketchfabUid,
  fetchSketchfabModelInfo,
  listStudioAssetsMetadata,
  saveStudioAsset,
  searchSketchfabModels,
  tryAutoDownloadSketchfabGlb,
  type SketchfabModelSummary,
} from '../game/UniversalAnimeModelLoader';

const FEATURED_LUFFY_SKETCHFAB_UID = '338ea5a381a34210b13d89cfe049c410';
const FEATURED_LUFFY_URL =
  'https://sketchfab.com/3d-models/luffy-338ea5a381a34210b13d89cfe049c410';

interface FormSlotOption {
  key: string;
  characterId: CharacterId;
  labelVi: string;
  labelEn: string;
}

const FORM_SLOTS: FormSlotOption[] = [
  { key: 'char:luffy', characterId: 'luffy', labelVi: 'Luffy · Mặc định mọi dạng', labelEn: 'Luffy · Default (All Forms)' },
  { key: 'luffy_base', characterId: 'luffy', labelVi: 'Luffy · Base (Dạng Thường)', labelEn: 'Luffy · Base Form' },
  { key: 'luffy_gear2', characterId: 'luffy', labelVi: 'Luffy · Gear 2', labelEn: 'Luffy · Gear 2' },
  { key: 'luffy_gear3', characterId: 'luffy', labelVi: 'Luffy · Gear 3', labelEn: 'Luffy · Gear 3' },
  { key: 'luffy_gear4_boundman', characterId: 'luffy', labelVi: 'Luffy · Gear 4 Boundman', labelEn: 'Luffy · Gear 4 Boundman' },
  { key: 'luffy_gear4_snakeman', characterId: 'luffy', labelVi: 'Luffy · Gear 4 Snakeman', labelEn: 'Luffy · Gear 4 Snakeman' },
  { key: 'luffy_gear5', characterId: 'luffy', labelVi: 'Luffy · Gear 5 Sun God Nika', labelEn: 'Luffy · Gear 5 Sun God Nika' },
  { key: 'char:zoro', characterId: 'zoro', labelVi: 'Zoro · Mặc định mọi dạng', labelEn: 'Zoro · Default (All Forms)' },
  { key: 'zoro_base', characterId: 'zoro', labelVi: 'Zoro · Santoryu Base', labelEn: 'Zoro · Santoryu Base' },
  { key: 'zoro_asura', characterId: 'zoro', labelVi: 'Zoro · Kyutoryu Asura', labelEn: 'Zoro · Kyutoryu Asura' },
  { key: 'zoro_koh', characterId: 'zoro', labelVi: 'Zoro · King of Hell', labelEn: 'Zoro · King of Hell' },
  { key: 'char:sanji', characterId: 'sanji', labelVi: 'Sanji · Mặc định mọi dạng', labelEn: 'Sanji · Default (All Forms)' },
  { key: 'sanji_base', characterId: 'sanji', labelVi: 'Sanji · Black Leg Base', labelEn: 'Sanji · Black Leg Base' },
  { key: 'sanji_diable', characterId: 'sanji', labelVi: 'Sanji · Diable Jambe', labelEn: 'Sanji · Diable Jambe' },
  { key: 'sanji_ifrit', characterId: 'sanji', labelVi: 'Sanji · Ifrit Jambe', labelEn: 'Sanji · Ifrit Jambe' },
  { key: 'char:kaido', characterId: 'kaido', labelVi: 'Kaido · Mặc định mọi dạng', labelEn: 'Kaido · Default (All Forms)' },
  { key: 'kaido_base', characterId: 'kaido', labelVi: 'Kaido · Emperor Base', labelEn: 'Kaido · Emperor Base' },
  { key: 'kaido_hybrid', characterId: 'kaido', labelVi: 'Kaido · Azure Dragon Hybrid', labelEn: 'Kaido · Azure Dragon Hybrid' },
  { key: 'kaido_dragon', characterId: 'kaido', labelVi: 'Kaido · Full 3D Thanh Long', labelEn: 'Kaido · Full 3D Azure Dragon' },
  { key: 'kaido_flamedragon', characterId: 'kaido', labelVi: 'Kaido · Hỏa Long Kaen Daiko', labelEn: 'Kaido · Flame Dragon Kaen Daiko' },
  { key: 'char:whitebeard_quake', characterId: 'whitebeard_quake', labelVi: 'Râu Trắng · Mặc định mọi dạng', labelEn: 'Whitebeard · Default (All Forms)' },
  { key: 'whitebeard_base', characterId: 'whitebeard_quake', labelVi: 'Râu Trắng · Gura Gura Base', labelEn: 'Whitebeard · Gura Gura Base' },
  { key: 'char:marco_phoenix', characterId: 'marco_phoenix', labelVi: 'Marco · Mặc định mọi dạng', labelEn: 'Marco · Default (All Forms)' },
  { key: 'marco_base', characterId: 'marco_phoenix', labelVi: 'Marco · Phượng Hoàng Bất Tử', labelEn: 'Marco · Immortal Phoenix' },
  { key: 'char:doflamingo_string', characterId: 'doflamingo_string', labelVi: 'Doflamingo · Mặc định mọi dạng', labelEn: 'Doflamingo · Default (All Forms)' },
  { key: 'doflamingo_base', characterId: 'doflamingo_string', labelVi: 'Doflamingo · Thiên Dạ Xoa', labelEn: 'Doflamingo · Heavenly Yaksha' },
];

interface ModelStudioModalProps {
  open: boolean;
  onClose: () => void;
  onAssetsUpdated: () => void;
}

export const ModelStudioModal: React.FC<ModelStudioModalProps> = ({
  open,
  onClose,
  onAssetsUpdated,
}) => {
  const { isEn } = useI18n();
  const tr = (vi: string, en: string) => (isEn ? en : vi);
  const [activeTab, setActiveTab] = useState<'sketchfab' | 'upload' | 'videos'>(
    'sketchfab'
  );
  const [selectedTarget, setSelectedTarget] = useState<string>('char:luffy');
  const [searchQuery, setSearchQuery] = useState<string>(FEATURED_LUFFY_URL);
  const [featuredLuffy, setFeaturedLuffy] = useState<SketchfabModelSummary | null>(
    null
  );
  const [searchResults, setSearchResults] = useState<SketchfabModelSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<
    Array<{
      key: string;
      kind: 'model' | 'anim' | 'video';
      fileName: string;
      ext: string;
      byteLength: number;
    }>
  >([]);
  const [previewEmbedUid, setPreviewEmbedUid] = useState<string | null>(
    FEATURED_LUFFY_SKETCHFAB_UID
  );

  const refreshSaved = useCallback(async () => {
    const rows = await listStudioAssetsMetadata();
    setSavedItems(
      rows.map((r) => ({
        key: r.key,
        kind: r.kind,
        fileName: r.fileName,
        ext: r.ext,
        byteLength: r.byteLength,
      }))
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    refreshSaved();
    fetchSketchfabModelInfo(FEATURED_LUFFY_SKETCHFAB_UID).then((info) => {
      if (info) setFeaturedLuffy(info);
    });
    searchSketchfabModels('one piece luffy anime').then((res) => {
      setSearchResults(res);
    });
  }, [open, refreshSaved]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setStatusMsg(null);
    try {
      const uid = extractSketchfabUid(searchQuery);
      if (uid) {
        const single = await fetchSketchfabModelInfo(uid);
        if (single) {
          setFeaturedLuffy(single);
          setPreviewEmbedUid(single.uid);
          setStatusMsg(
            tr(
              `Đã tìm thấy model Sketchfab "${single.name}" (${single.faceCount.toLocaleString()} faces).`,
              `Found Sketchfab model "${single.name}" (${single.faceCount.toLocaleString()} faces).`
            )
          );
        } else {
          setStatusMsg(
            tr(
              'Không tìm thấy UID Sketchfab này, đang tìm theo từ khóa...',
              'Sketchfab UID not found, searching by keywords...'
            )
          );
        }
      } else {
        const list = await searchSketchfabModels(searchQuery);
        setSearchResults(list);
        if (list[0]) setPreviewEmbedUid(list[0].uid);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleImportSketchfab = async (model: SketchfabModelSummary) => {
    setStatusMsg(
      tr(
        `Đang kiểm tra tải tự động "${model.name}"...`,
        `Checking auto-download for "${model.name}"...`
      )
    );
    const result = await tryAutoDownloadSketchfabGlb(model.uid);
    if (result.status === 'downloaded') {
      await saveStudioAsset({
        key: `model:${selectedTarget}`,
        kind: 'model',
        fileName: result.fileName,
        ext: 'glb',
        mimeType: 'model/gltf-binary',
        buffer: result.buffer,
        updatedAt: Date.now(),
      });
      await refreshSaved();
      onAssetsUpdated();
      setStatusMsg(
        tr(
          `Đã tải & gắn trực tiếp "${model.name}" (.glb) vào [${selectedTarget}]!`,
          `Downloaded & bound "${model.name}" (.glb) to [${selectedTarget}]!`
        )
      );
    } else {
      setPreviewEmbedUid(model.uid);
      setStatusMsg(
        tr(
          `Sketchfab yêu cầu đăng nhập khi tải file gốc: bấm "Mở trang tải .glb" bên dưới, chọn Autoconverted format (glTF -> .glb) rồi kéo thả file .glb vào khung Nạp File bên phải!`,
          `Sketchfab requires login for original downloads: click "Open .glb Download Page" below, choose Autoconverted format (glTF -> .glb), then drag & drop the .glb file into the Upload box on the right!`
        )
      );
    }
  };

  const handleFileUpload = async (
    files: FileList | null,
    forcedKind?: 'model' | 'video'
  ) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const lower = file.name.toLowerCase();
    const isVideo =
      forcedKind === 'video' || lower.endsWith('.mp4') || lower.endsWith('.webm');
    const isModel =
      lower.endsWith('.vrm') ||
      lower.endsWith('.glb') ||
      lower.endsWith('.gltf') ||
      lower.endsWith('.fbx');

    if (!isVideo && !isModel) {
      setStatusMsg(
        tr(
          'Định dạng chưa hỗ trợ. Hãy chọn file .vrm, .glb, .gltf, .fbx (Model 3D) hoặc .mp4, .webm (Video Ultimate).',
          'Unsupported format. Choose a .vrm, .glb, .gltf, .fbx (3D Model) or .mp4, .webm (Ultimate Video) file.'
        )
      );
      return;
    }

    const buffer = await file.arrayBuffer();
    const ext = lower.split('.').pop() ?? 'glb';
    const storageKey = isVideo
      ? `video:${selectedTarget}`
      : `model:${selectedTarget}`;

    await saveStudioAsset({
      key: storageKey,
      kind: isVideo ? 'video' : 'model',
      fileName: file.name,
      ext,
      mimeType:
        file.type ||
        (isVideo ? 'video/webm' : 'application/octet-stream'),
      buffer,
      updatedAt: Date.now(),
    });

    await refreshSaved();
    onAssetsUpdated();
    setStatusMsg(
      isVideo
        ? tr(
            `Đã lưu Video Ultimate "${file.name}" cho [${selectedTarget}] vào bộ nhớ trình duyệt!`,
            `Saved Ultimate Video "${file.name}" for [${selectedTarget}] to browser storage!`
          )
        : tr(
            `Đã nạp Model 3D "${file.name}" (.${ext.toUpperCase()}) cho [${selectedTarget}]!`,
            `Loaded 3D Model "${file.name}" (.${ext.toUpperCase()}) for [${selectedTarget}]!`
          )
    );
  };

  const handleDelete = async (key: string) => {
    await deleteStudioAsset(key);
    await refreshSaved();
    onAssetsUpdated();
    setStatusMsg(
      tr(
        `Đã gỡ "${key}" và khôi phục Procedural Anime Rig mặc định.`,
        `Removed "${key}" and restored the default Procedural Anime Rig.`
      )
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Universal 3D Anime Model & Cut-In Studio
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {tr(
                'Hỗ trợ .VRM · .GLB (Sketchfab) · .FBX (Mixamo) · Video Ultimate .MP4/.WEBM theo từng cấp biến hình',
                'Supports .VRM · .GLB (Sketchfab) · .FBX (Mixamo) · Ultimate Videos .MP4/.WEBM per transformation form'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label={tr('Đóng', 'Close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Target Selector & Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/70 px-6 py-3">
          <div className="flex items-center gap-3">
            <label
              htmlFor="studio-target-select"
              className="text-xs font-semibold text-slate-300 whitespace-nowrap"
            >
              {tr('Gán cho Nhân vật / Trạng thái:', 'Assign to Fighter / Form:')}
            </label>
            <select
              id="studio-target-select"
              value={selectedTarget}
              onChange={(e) => setSelectedTarget(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-amber-300 focus:border-amber-400 focus:outline-none"
            >
              {FORM_SLOTS.map((slot) => (
                <option key={slot.key} value={slot.key}>
                  {isEn ? slot.labelEn : slot.labelVi}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('sketchfab')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'sketchfab'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sketchfab & VRM Search
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'upload'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tr('Nạp File (.VRM / .GLB / .FBX)', 'Upload File (.VRM / .GLB / .FBX)')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('videos')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'videos'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tr('Video Ultimate (.MP4 / .WEBM)', 'Ultimate Video (.MP4 / .WEBM)')}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="border-b border-amber-500/30 bg-amber-950/40 px-6 py-2.5 text-xs text-amber-200">
            {statusMsg}
          </div>
        )}

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {activeTab === 'sketchfab' && (
            <>
              <div className="space-y-4 lg:col-span-7">
                <form onSubmit={handleSearch} className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={tr(
                      'Dán link Sketchfab hoặc tìm: luffy gear 5, zoro, kaido...',
                      'Paste Sketchfab link or search: luffy gear 5, zoro, kaido...'
                    )}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                  >
                    <Search className="h-3.5 w-3.5" />
                    {searching ? tr('Đang tìm...', 'Searching...') : tr('Tìm Sketchfab', 'Search Sketchfab')}
                  </button>
                </form>

                {/* Quick Preset Queries */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>{tr('Gợi ý nhanh:', 'Quick Presets:')}</span>
                  {[
                    { label: 'Luffy (338ea5a3)', q: FEATURED_LUFFY_URL },
                    { label: 'Luffy Gear 5', q: 'luffy gear 5' },
                    { label: 'Roronoa Zoro', q: 'roronoa zoro' },
                    { label: 'Vinsmoke Sanji', q: 'vinsmoke sanji' },
                    { label: 'Kaido Dragon', q: 'kaido one piece' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSearchQuery(preset.q);
                        const uid = extractSketchfabUid(preset.q);
                        if (uid) {
                          fetchSketchfabModelInfo(uid).then((m) => {
                            if (m) {
                              setFeaturedLuffy(m);
                              setPreviewEmbedUid(m.uid);
                            }
                          });
                        } else {
                          setSearching(true);
                          searchSketchfabModels(preset.q)
                            .then((r) => {
                              setSearchResults(r);
                              if (r[0]) setPreviewEmbedUid(r[0].uid);
                            })
                            .finally(() => setSearching(false));
                        }
                      }}
                      className="rounded border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Featured Requested Luffy Sketchfab Card */}
                {featuredLuffy && (
                  <div className="rounded-lg border border-amber-500/40 bg-slate-900/90 p-4">
                    <div className="flex items-start gap-4">
                      {featuredLuffy.thumbnailUrl ? (
                        <img
                          src={featuredLuffy.thumbnailUrl}
                          alt={featuredLuffy.name}
                          referrerPolicy="no-referrer"
                          className="h-20 w-28 rounded object-cover border border-slate-800 shrink-0"
                        />
                      ) : (
                        <div className="flex h-20 w-28 items-center justify-center rounded bg-slate-800 text-xs text-slate-400 shrink-0">
                          3D GLB
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-amber-300">
                          {tr('Model đề xuất từ link của bạn', 'Suggested model from your link')} · {featuredLuffy.licenseLabel}
                        </div>
                        <h3 className="truncate text-sm font-bold text-white mt-0.5">
                          {featuredLuffy.name} — {featuredLuffy.author}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400 tabular-nums">
                          {featuredLuffy.faceCount.toLocaleString()} faces ·{' '}
                          {featuredLuffy.animationCount} animation · {tr('Hỗ trợ glTF (.glb)', 'Supports glTF (.glb)')}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleImportSketchfab(featuredLuffy)}
                            className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {tr(`Nạp vào [${selectedTarget}]`, `Load into [${selectedTarget}]`)}
                          </button>
                          <a
                            href={`${featuredLuffy.viewerUrl}#download`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {tr('Mở trang tải .glb', 'Open .glb Download Page')}
                          </a>
                          <button
                            type="button"
                            onClick={() => setPreviewEmbedUid(featuredLuffy.uid)}
                            className="rounded-md border border-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white whitespace-nowrap"
                          >
                            {tr('Xem 3D', '3D Preview')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Search Results List */}
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {searchResults.map((item) => (
                    <div
                      key={item.uid}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 hover:border-slate-700"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="h-12 w-16 rounded object-cover shrink-0 bg-slate-800"
                          />
                        ) : (
                          <div className="h-12 w-16 rounded bg-slate-800 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">
                            {item.name}
                          </div>
                          <div className="truncate text-[11px] text-slate-400 tabular-nums">
                            {item.author} · {item.faceCount.toLocaleString()} faces ·{' '}
                            {item.animationCount} anim
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewEmbedUid(item.uid)}
                          className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white whitespace-nowrap"
                        >
                          {tr('Xem 3D', '3D Preview')}
                        </button>
                        <a
                          href={`${item.viewerUrl}#download`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-slate-700 whitespace-nowrap"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {tr('Tải .GLB', 'Get .GLB')}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Live 3D Sketchfab Preview + Instant Dropzone */}
              <div className="flex flex-col gap-4 lg:col-span-5">
                {previewEmbedUid && (
                  <div className="overflow-hidden rounded-lg border border-slate-800 bg-black">
                    <iframe
                      title="Sketchfab 3D Model Preview"
                      src={`https://sketchfab.com/models/${previewEmbedUid}/embed?autostart=0&ui_infos=0&ui_watermark=0`}
                      className="h-52 w-full border-0"
                      allow="autoplay; fullscreen; xr-spatial-tracking"
                    />
                  </div>
                )}

                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files, 'model');
                  }}
                  className="flex flex-1 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-amber-500/50 bg-slate-900/70 p-5 text-center transition-colors hover:border-amber-400 hover:bg-slate-900"
                >
                  <Upload className="h-7 w-7 text-amber-400" />
                  <span className="mt-2 text-xs font-bold text-white">
                    {tr(
                      'Kéo thả file .GLB / .VRM / .FBX vừa tải vào đây',
                      'Drag & drop downloaded .GLB / .VRM / .FBX file here'
                    )}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    {tr(
                      `Tự động gắn Anime Cel-Shader, viền sáng Haki & khớp xương chiến đấu cho [${selectedTarget}]`,
                      `Automatically applies Anime Cel-Shader, Haki rim glow & combat bone rig for [${selectedTarget}]`
                    )}
                  </span>
                  <input
                    type="file"
                    accept=".vrm,.glb,.gltf,.fbx"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files, 'model')}
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'upload' && (
            <div className="col-span-12 grid grid-cols-1 gap-6 md:grid-cols-2">
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileUpload(e.dataTransfer.files, 'model');
                }}
                className="flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/70 p-8 text-center hover:border-amber-400"
              >
                <FolderOpen className="h-9 w-9 text-amber-400" />
                <span className="mt-3 text-sm font-bold text-white">
                  {tr(
                    'Chọn hoặc kéo thả Model 3D (.VRM · .GLB · .GLTF · .FBX)',
                    'Choose or drag & drop 3D Model (.VRM · .GLB · .GLTF · .FBX)'
                  )}
                </span>
                <span className="mt-1.5 max-w-md text-xs text-slate-400">
                  {tr(
                    'Mỗi dạng biến hình (Base, Gear 2, Gear 4, Gear 5, Thanh Long, Hỏa Long...) có thể gắn 1 model 3D riêng và được lưu vĩnh viễn trong IndexedDB.',
                    'Each transformation form (Base, Gear 2, Gear 4, Gear 5, Azure Dragon, Flame Dragon...) can bind its own 3D model and is saved persistently in IndexedDB.'
                  )}
                </span>
                <input
                  type="file"
                  accept=".vrm,.glb,.gltf,.fbx"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files, 'model')}
                />
              </label>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h3 className="text-sm font-bold text-white">
                  {tr(`Danh sách Tài nguyên Đã Lưu (${savedItems.length})`, `Saved Custom Assets (${savedItems.length})`)}
                </h3>
                {savedItems.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-400">
                    {tr(
                      'Chưa có file tùy chỉnh nào. Game đang sử dụng High-Detail Procedural Anime Rig & 3D Serpentine Kaido Dragon mặc định.',
                      'No custom files yet. The game is using the default High-Detail Procedural Anime Rig & 3D Serpentine Kaido Dragon.'
                    )}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 max-h-60 overflow-y-auto">
                    {savedItems.map((it) => (
                      <div
                        key={it.key}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-amber-300">
                            {it.key}
                          </div>
                          <div className="truncate text-[11px] text-slate-400 tabular-nums">
                            {it.fileName} · {(it.byteLength / (1024 * 1024)).toFixed(2)} MB
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(it.key)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-950/60 hover:text-red-300"
                          aria-label={tr('Xóa tài nguyên', 'Delete asset')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'videos' && (
            <div className="col-span-12 grid grid-cols-1 gap-6 md:grid-cols-2">
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileUpload(e.dataTransfer.files, 'video');
                }}
                className="flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/70 p-8 text-center hover:border-amber-400"
              >
                <Film className="h-9 w-9 text-rose-400" />
                <span className="mt-3 text-sm font-bold text-white">
                  {tr(
                    `Gắn Video Cut-In Ultimate (.MP4 / .WEBM) cho [${selectedTarget}]`,
                    `Attach Ultimate Cut-In Video (.MP4 / .WEBM) for [${selectedTarget}]`
                  )}
                </span>
                <span className="mt-1.5 max-w-md text-xs text-slate-400">
                  {tr(
                    'Khi bấm [R] Ultimate ở đúng trạng thái biến hình này, game sẽ phát đoạn phim anime .mp4/.webm của bạn rồi chớp trắng chuyển thẳng sang vụ nổ 3D trên sàn đấu!',
                    'When pressing [R] Ultimate in this transformation state, the game plays your .mp4/.webm anime clip and flashes straight into the 3D arena explosion!'
                  )}
                </span>
                <input
                  type="file"
                  accept=".mp4,.webm"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files, 'video')}
                />
              </label>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-300 space-y-2.5">
                <h3 className="text-sm font-bold text-white">
                  {tr('Cơ chế Cắt Cảnh Kép (3D GSAP + Video Cut-In)', 'Dual Cutscene Pipeline (3D GSAP + Video Cut-In)')}
                </h3>
                <p>
                  {tr(
                    '1. Mặc định không cần file ngoài: mỗi trạng thái biến hình trong 16 dạng đều có kịch bản 4 góc máy 3D thời gian thực (GSAP Camera Director) + hoạt cảnh Sakuga 60 FPS riêng biệt.',
                    '1. Default without external files: every transformation form features a 4-angle real-time 3D GSAP Camera Director script + custom 60 FPS Sakuga animation.'
                  )}
                </p>
                <p>
                  {tr(
                    '2. Khi bạn nạp video `.mp4` hoặc `.webm` cho bất kỳ trạng thái nào (ví dụ `luffy_gear5` dùng clip Bajrang Gun, `zoro_koh` dùng clip 103 Mercies), video sẽ tự động phát mượt mà kèm hiệu ứng chuyển cảnh chớp sáng vào đòn kết liễu 3D!',
                    '2. When you upload an `.mp4` or `.webm` video for any form (e.g., `luffy_gear5` with a Bajrang Gun clip, `zoro_koh` with 103 Mercies), the video plays smoothly with a flash transition into the 3D finisher!'
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
