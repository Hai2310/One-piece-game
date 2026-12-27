import { useMemo, useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw, Star } from 'lucide-react';
import { setAdminFeedbackStatus, type AdminFeedbackItem, type AdminFeedbackStatus } from './adminClient';

const TOPIC: Record<string, string> = {
  match: 'Trận đấu', hero: 'Tướng', effects: 'Hiệu ứng', interface: 'Giao diện', lag: 'Giật, lag', shop: 'Cửa hàng', other: 'Khác',
};
const VIEWS: { id: AdminFeedbackStatus | 'all'; label: string }[] = [
  { id: 'new', label: 'Chưa duyệt' }, { id: 'shown', label: 'Đang hiện trên web' }, { id: 'hidden', label: 'Đã ẩn' }, { id: 'all', label: 'Tất cả' },
];
const when = (iso: string) => new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${n} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`w-3.5 h-3.5 ${i <= n ? 'fill-[#f59e0b] text-[#f59e0b]' : 'text-[#334155]'}`} />)}
    </span>
  );
}

interface FeedbackPanelProps {
  items: AdminFeedbackItem[] | null;
  onReload: () => Promise<void>;
  notify: (tone: 'success' | 'error', message: string) => void;
}

export function FeedbackPanel({ items, onReload, notify }: FeedbackPanelProps) {
  const [view, setView] = useState<AdminFeedbackStatus | 'all'>('new');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState('');
  const list = useMemo(() => items ?? [], [items]);
  const shown = list.filter((f) => (view === 'all' || f.status === view) && (!topic || f.topic === topic));
  const topics = Object.keys(TOPIC)
    .map((id) => {
      const of = list.filter((f) => f.topic === id);
      return { id, count: of.length, low: of.filter((f) => f.stars <= 3).length, mean: of.reduce((n, f) => n + f.stars, 0) / (of.length || 1) };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.low - a.low || b.count - a.count);
  const average = list.length ? (list.reduce((n, f) => n + f.stars, 0) / list.length).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : '—';

  const move = async (f: AdminFeedbackItem, status: AdminFeedbackStatus) => {
    setBusy(f.id);
    try {
      await setAdminFeedbackStatus(f.id, status);
      await onReload();
      notify('success', status === 'shown' ? 'Góp ý đã hiện trên trang chủ.' : 'Góp ý đã ẩn.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Chưa đổi được trạng thái.');
    }
    setBusy('');
  };
  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(shown.map((f) => `${f.stars}/5 · ${TOPIC[f.topic] ?? f.topic} · ${when(f.at)}\n${f.text}`).join('\n\n'));
      notify('success', `Đã chép ${shown.length} góp ý.`);
    } catch {
      notify('error', 'Trình duyệt không cho chép.');
    }
  };

  const button = 'min-h-[34px] px-3 rounded-md border text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50';
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start" data-testid="feedback-panel">
      <section className="xl:col-span-8 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
              className={`${button} ${view === v.id ? 'bg-[#f8fafc] border-[#f8fafc] text-[#090d16]' : 'border-[#1e293b] text-[#cbd5e1] hover:bg-[#162032]'}`}
            >
              {v.label}
              <span className="tabular-nums opacity-70">{v.id === 'all' ? list.length : list.filter((f) => f.status === v.id).length}</span>
            </button>
          ))}
          <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Lọc theo chủ đề" className="min-h-[34px] px-2 rounded-md bg-[#090d16] border border-[#1e293b] text-[12px] text-[#cbd5e1]">
            <option value="">Mọi chủ đề</option>
            {Object.entries(TOPIC).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <span className="ml-auto flex gap-2">
            <button type="button" onClick={() => void copyAll()} disabled={!shown.length} className={`${button} border-[#1e293b] text-[#cbd5e1] hover:bg-[#162032]`}><Copy className="w-3.5 h-3.5" />Chép danh sách</button>
            <button type="button" onClick={() => void onReload()} className={`${button} border-[#1e293b] text-[#cbd5e1] hover:bg-[#162032]`}><RefreshCw className="w-3.5 h-3.5" />Tải lại</button>
          </span>
        </div>

        {items === null ? (
          <p className="py-10 text-center text-[13px] text-[#94a3b8]">Đang tải góp ý…</p>
        ) : shown.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#94a3b8]">
            {list.length === 0 ? 'Chưa có góp ý nào. Mẫu gửi nằm ở cuối trang chủ, mục “Chơi rồi, bạn thấy sao?”.' : 'Không có góp ý nào trong mục này.'}
          </p>
        ) : (
          <ul className="divide-y divide-[#162032]">
            {shown.map((f) => (
              <li key={f.id} className="py-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#94a3b8]">
                  <Stars n={f.stars} />
                  <span className="text-[#cbd5e1] font-medium">{TOPIC[f.topic] ?? f.topic}</span>
                  <span className="tabular-nums">{when(f.at)}</span>
                  <span>{f.lang === 'en' ? 'Trang tiếng Anh' : 'Trang tiếng Việt'}</span>
                  <span>{f.uid ? 'Có tài khoản' : 'Khách'}</span>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#f8fafc] whitespace-pre-line break-words">{f.text}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#94a3b8]">
                  <span className="mr-auto break-all">
                    {f.name ? `Tên hiện ra: ${f.name}` : 'Không để tên'}
                    {f.contact && <> · Liên hệ: <span className="text-[#cbd5e1] select-all">{f.contact}</span></>}
                  </span>
                  {f.status !== 'shown' && (
                    <button type="button" disabled={busy === f.id} onClick={() => void move(f, 'shown')} className={`${button} border-[#166534] text-[#86efac] hover:bg-[#052e16]`}><Eye className="w-3.5 h-3.5" />Hiện lên web</button>
                  )}
                  {f.status !== 'hidden' && (
                    <button type="button" disabled={busy === f.id} onClick={() => void move(f, 'hidden')} className={`${button} border-[#1e293b] text-[#cbd5e1] hover:bg-[#162032]`}><EyeOff className="w-3.5 h-3.5" />Ẩn</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="xl:col-span-4 space-y-4">
        <section className="bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
          <h2 className="text-[15px] font-semibold text-[#f8fafc]">Điểm người chơi chấm</h2>
          <p className="mt-1 text-[13px] text-[#94a3b8]"><b className="text-[26px] font-semibold text-[#f8fafc] tabular-nums">{average}</b> trên 5, từ {list.length} lượt</p>
          <ul className="mt-3 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = list.filter((f) => f.stars === n).length;
              return (
                <li key={n} className="grid grid-cols-[44px_1fr_32px] items-center gap-2 text-[12px] text-[#94a3b8] tabular-nums">
                  <span>{n} sao</span>
                  <span className="h-2 rounded bg-[#162032] overflow-hidden"><i className="block h-full bg-[#f59e0b]" style={{ width: `${list.length ? (count / list.length) * 100 : 0}%` }} /></span>
                  <span className="text-right">{count}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[12px] leading-relaxed text-[#94a3b8]">Trang chủ chỉ hiện điểm trung bình khi có từ 10 lượt chấm, tính trên mọi lượt, kể cả lượt đã ẩn.</p>
        </section>
        <section className="bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
          <h2 className="text-[15px] font-semibold text-[#f8fafc]">Nên sửa gì trước</h2>
          {topics.length === 0 ? (
            <p className="mt-2 text-[13px] text-[#94a3b8]">Có góp ý thì chủ đề bị chê nhiều nhất sẽ nằm trên cùng.</p>
          ) : (
            <table className="mt-2 w-full text-[13px]">
              <thead><tr className="text-[12px] text-[#94a3b8]"><th className="py-1.5 text-left font-normal">Chủ đề</th><th className="text-right font-normal">3 sao trở xuống</th><th className="text-right font-normal">Tất cả</th><th className="text-right font-normal">Điểm</th></tr></thead>
              <tbody className="divide-y divide-[#162032]">
                {topics.map((r) => (
                  <tr key={r.id} className="tabular-nums text-[#cbd5e1]"><td className="py-1.5">{TOPIC[r.id]}</td><td className="text-right">{r.low}</td><td className="text-right">{r.count}</td><td className="text-right">{r.mean.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </aside>
    </div>
  );
}
