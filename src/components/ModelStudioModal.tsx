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
  label: string;
}

const FORM_SLOTS: FormSlotOption[] = [
  { key: 'char:luffy', characterId: 'luffy', label: 'Luffy · Mặc định mọi dạng' },
  { key: 'luffy_base', characterId: 'luffy', label: 'Luffy · Base (Dạng Thường)' },
  { key: 'luffy_gear2', characterId: 'luffy', label: 'Luffy · Gear 2' },
  { key: 'luffy_gear3', characterId: 'luffy', label: 'Luffy · Gear 3' },
  { key: 'luffy_gear4_boundman', characterId: 'luffy', label: 'Luffy · Gear 4 Boundman' },
  { key: 'luffy_gear4_snakeman', characterId: 'luffy', label: 'Luffy · Gear 4 Snakeman' },
  { key: 'luffy_gear5', characterId: 'luffy', label: 'Luffy · Gear 5 Sun God Nika' },
  { key: 'char:zoro', characterId: 'zoro', label: 'Zoro · Mặc định mọi dạng' },
  { key: 'zoro_base', characterId: 'zoro', label: 'Zoro · Santoryu Base' },
  { key: 'zoro_asura', characterId: 'zoro', label: 'Zoro · Kyutoryu Asura' },
  { key: 'zoro_koh', characterId: 'zoro', label: 'Zoro · King of Hell' },
  { key: 'char:sanji', characterId: 'sanji', label: 'Sanji · Mặc định mọi dạng' },
  { key: 'sanji_base', characterId: 'sanji', label: 'Sanji · Black Leg Base' },
  { key: 'sanji_diable', characterId: 'sanji', label: 'Sanji · Diable Jambe' },
  { key: 'sanji_ifrit', characterId: 'sanji', label: 'Sanji · Ifrit Jambe' },
  { key: 'char:kaido', characterId: 'kaido', label: 'Kaido · Mặc định mọi dạng' },
  { key: 'kaido_base', characterId: 'kaido', label: 'Kaido · Emperor Base' },
  { key: 'kaido_hybrid', characterId: 'kaido', label: 'Kaido · Azure Dragon Hybrid' },
  { key: 'kaido_dragon', characterId: 'kaido', label: 'Kaido · Full 3D Thanh Long' },
  { key: 'kaido_flamedragon', characterId: 'kaido', label: 'Kaido · Hỏa Long Kaen Daiko' },
  { key: 'char:whitebeard_quake', characterId: 'whitebeard_quake', label: 'Râu Trắng · Mặc định mọi dạng' },
  { key: 'whitebeard_base', characterId: 'whitebeard_quake', label: 'Râu Trắng · Gura Gura Base' },
  { key: 'char:marco_phoenix', characterId: 'marco_phoenix', label: 'Marco · Mặc định mọi dạng' },
  { key: 'marco_base', characterId: 'marco_phoenix', label: 'Marco · Phượng Hoàng Bất Tử' },
  { key: 'char:doflamingo_string', characterId: 'doflamingo_string', label: 'Doflamingo · Mặc định mọi dạng' },
  { key: 'doflamingo_base', characterId: 'doflamingo_string', label: 'Doflamingo · Thiên Dạ Xoa' },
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
            `Đã tìm thấy model Sketchfab "${single.name}" (${single.faceCount.toLocaleString()} faces).`
          );
        } else {
          setStatusMsg('Không tìm thấy UID Sketchfab này, đang tìm theo từ khóa...');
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
    setStatusMsg(`Đang kiểm tra tải tự động "${model.name}"...`);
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
        `Đã tải & gắn trực tiếp "${model.name}" (.glb) vào [${selectedTarget}]!`
      );
    } else {
      setPreviewEmbedUid(model.uid);
      setStatusMsg(
        `Sketchfab yêu cầu đăng nhập khi tải file gốc: bấm "Mở trang tải .glb" bên dưới, chọn Autoconverted format (glTF -> .glb) rồi kéo thả file .glb vào khung Nạp File bên phải!`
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
        'Định dạng chưa hỗ trợ. Hãy chọn file .vrm, .glb, .gltf, .fbx (Model 3D) hoặc .mp4, .webm (Video Ultimate).'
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
        ? `Đã lưu Video Ultimate "${file.name}" cho [${selectedTarget}] vào bộ nhớ trình duyệt!`
        : `Đã nạp Model 3D "${file.name}" (.${ext.toUpperCase()}) cho [${selectedTarget}]!`
    );
  };

  const handleDelete = async (key: string) => {
    await deleteStudioAsset(key);
    await refreshSaved();
    onAssetsUpdated();
    setStatusMsg(`Đã gỡ "${key}" và khôi phục Procedural Anime Rig mặc định.`);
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
              Hỗ trợ .VRM · .GLB (Sketchfab) · .FBX (Mixamo) · Video Ultimate .MP4/.WEBM theo từng cấp biến hình
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label="Đóng"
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
              Gán cho Nhân vật / Trạng thái:
            </label>
            <select
              id="studio-target-select"
              value={selectedTarget}
              onChange={(e) => setSelectedTarget(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-amber-300 focus:border-amber-400 focus:outline-none"
            >
              {FORM_SLOTS.map((slot) => (
                <option key={slot.key} value={slot.key}>
                  {slot.label}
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
              Nạp File (.VRM / .GLB / .FBX)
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
              Video Ultimate (.MP4 / .WEBM)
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
                    placeholder="Dán link Sketchfab hoặc tìm: luffy gear 5, zoro, kaido..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                  >
                    <Search className="h-3.5 w-3.5" />
                    {searching ? 'Đang tìm...' : 'Tìm Sketchfab'}
                  </button>
                </form>

                {/* Quick Preset Queries */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Gợi ý nhanh:</span>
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
                          Model đề xuất từ link của bạn · {featuredLuffy.licenseLabel}
                        </div>
                        <h3 className="truncate text-sm font-bold text-white mt-0.5">
                          {featuredLuffy.name} — {featuredLuffy.author}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400 tabular-nums">
                          {featuredLuffy.faceCount.toLocaleString()} faces ·{' '}
                          {featuredLuffy.animationCount} animation · Hỗ trợ glTF (.glb)
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleImportSketchfab(featuredLuffy)}
                            className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Nạp vào [{selectedTarget}]
                          </button>
                          <a
                            href={`${featuredLuffy.viewerUrl}#download`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Mở trang tải .glb
                          </a>
                          <button
                            type="button"
                            onClick={() => setPreviewEmbedUid(featuredLuffy.uid)}
                            className="rounded-md border border-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white whitespace-nowrap"
                          >
                            Xem 3D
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
                          Xem 3D
                        </button>
                        <a
                          href={`${item.viewerUrl}#download`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-slate-700 whitespace-nowrap"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Tải .GLB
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
                    Kéo thả file .GLB / .VRM / .FBX vừa tải vào đây
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    Tự động gắn Anime Cel-Shader, viền sáng Haki & khớp xương chiến đấu cho [{selectedTarget}]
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
                  Chọn hoặc kéo thả Model 3D (.VRM · .GLB · .GLTF · .FBX)
                </span>
                <span className="mt-1.5 max-w-md text-xs text-slate-400">
                  Mỗi dạng biến hình (Base, Gear 2, Gear 4, Gear 5, Thanh Long, Hỏa Long...) có thể gắn 1 model 3D riêng và được lưu vĩnh viễn trong IndexedDB.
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
                  Danh sách Tài nguyên Đã Lưu ({savedItems.length})
                </h3>
                {savedItems.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-400">
                    Chưa có file tùy chỉnh nào. Game đang sử dụng High-Detail Procedural Anime Rig & 3D Serpentine Kaido Dragon mặc định.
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
                          aria-label="Xóa tài nguyên"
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
                  Gắn Video Cut-In Ultimate (.MP4 / .WEBM) cho [{selectedTarget}]
                </span>
                <span className="mt-1.5 max-w-md text-xs text-slate-400">
                  Khi bấm [O] Ultimate ở đúng trạng thái biến hình này, game sẽ phát đoạn phim anime .mp4/.webm của bạn rồi chớp trắng chuyển thẳng sang vụ nổ 3D trên sàn đấu!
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
                  Cơ chế Cắt Cảnh Kép (3D GSAP + Video Cut-In)
                </h3>
                <p>
                  1. Mặc định không cần file ngoài: mỗi trạng thái biến hình trong 16 dạng đều có kịch bản 4 góc máy 3D thời gian thực (GSAP Camera Director) + hoạt cảnh Sakuga 60 FPS riêng biệt.
                </p>
                <p>
                  2. Khi bạn nạp video `.mp4` hoặc `.webm` cho bất kỳ trạng thái nào (ví dụ `luffy_gear5` dùng clip Bajrang Gun, `zoro_koh` dùng clip 103 Mercies), video sẽ tự động phát mượt mà kèm hiệu ứng chuyển cảnh chớp sáng vào đòn kết liễu 3D!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
