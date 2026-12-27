import { SEA_TASKS, SEA_TRACK, type SeaGain, type ShellPart } from '../../../shared/seaEvents';
import { useI18n } from '../../i18n';
import { ShellMark, useRewardLines } from '../events/seaUi';

const PARTS: Record<Exclude<ShellPart, 'task'>, [vi: string, en: string]> = {
  match: ['Trận đấu', 'Match'],
  theme: ['Đúng chủ đề tuần, gấp đôi', 'Fits the theme of the week, doubled'],
  golden: ['Giờ Vàng', 'Golden hours'],
  wind: ['Gió Thuận, gấp đôi', 'Fair Wind, doubled'],
  firstMatch: ['Trận đầu trong ngày', 'First match of the day'],
  firstWin: ['Thắng trực tuyến đầu ngày', 'First online win of the day'],
  cap: ['Đã chạm mức tối đa hôm nay', 'Limit of the day reached'],
};

/** What this match brought for the event of the week, and how far the next gift is. */
export function SeaGains({ gain }: { gain: SeaGain }) {
  const { lang } = useI18n();
  const t = (vi: string, en: string) => (lang === 'en' ? en : vi);
  const rewardLines = useRewardLines();
  const before = gain.earned - gain.total;
  const reached = SEA_TRACK.filter((s) => s.at > before && s.at <= gain.earned);
  const next = SEA_TRACK.find((s) => s.at > gain.earned);
  const last = [...SEA_TRACK].reverse().find((s) => s.at <= gain.earned)?.at ?? 0;
  const line = next && rewardLines(next)[0];
  const num = (n: number) => n.toLocaleString('en-US');
  return (
    <div className="mr-bounty mr-sea" data-testid="post-match-shells">
      <h3><span>{t('Vỏ Sao của trận này', 'Star Shells of this match')}</span><em><ShellMark />+{num(gain.total)}</em></h3>
      <ul>
        {gain.parts.map((p) => (
          <li key={p.id}>
            <span>
              {p.id === 'task'
                ? t('Xong nhiệm vụ tuần', 'Weekly task done') + (gain.tasks.length === 1 ? `: ${t(SEA_TASKS.find((k) => k.id === gain.tasks[0])!.vi, SEA_TASKS.find((k) => k.id === gain.tasks[0])!.en)}` : '')
                : t(...PARTS[p.id])}
            </span>
            <b data-minus={p.n < 0 || undefined}>{p.n > 0 ? '+' : ''}{num(p.n)}</b>
          </li>
        ))}
      </ul>
      {reached.length > 0 && (
        <p className="mr-sea-hit">{t(`Đã tới ${reached.length} mốc quà, vào Sự Kiện để nhận.`, `${reached.length} gift ${reached.length > 1 ? 'steps' : 'step'} reached: collect in Events.`)}</p>
      )}
      {next && line ? (
        <>
          <div className="mr-meter"><i style={{ '--w': (gain.earned - last) / (next.at - last) } as React.CSSProperties} /><b>{num(gain.earned)}/{num(next.at)}</b></div>
          <p>{t('Quà kế tiếp', 'Next gift')}<b>{line.amount} {line.label}</b></p>
        </>
      ) : (
        <p>{t('Đã đi hết hải trình tuần này', 'The voyage of this week is complete')}<b>{num(gain.earned)}</b></p>
      )}
    </div>
  );
}
