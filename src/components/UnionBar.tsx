import type { FighterId } from '../../shared/economyCatalog';
import { UNION } from '../../shared/unions';
import type { MobaRiftHudSnapshot } from '../game/types';
import { CharacterPortrait } from './FighterEmblem';

type Union = MobaRiftHudSnapshot['allyUnion'];

/** Shown only when there is something to agree to: enough rage around, an open vote, or the ground to be chosen. */
export const unionShown = (u: Union): boolean => !!u.pact || u.ready || u.voted || (!u.coolSec && u.nearbyAllies.some((a) => a.voted));

/** The joint ultimate: three places, one vote each, then the one who was drawn chooses the ground. */
export function UnionBar({ union, me, en, keyLabel, onPress }: { union: Union; me: FighterId; en: boolean; keyLabel: string; onPress?: () => void }) {
  const { pact, voted, ready } = union;
  const seats = [{ uid: 'me', fighterId: me, name: en ? 'You' : 'Bạn', voted: voted || !!pact, full: union.currentRage >= union.requiredRage, close: true, rage: union.currentRage },
    ...union.nearbyAllies.map((a) => ({ uid: a.uid, fighterId: a.fighterId, name: a.username, voted: a.voted, full: a.ready, close: a.close, rage: a.rage }))];
  const votes = pact ? UNION.size : seats.filter((s) => s.voted).length, apart = !pact && seats.some((s) => s.full && !s.close);
  const text = pact ? pact.mine ? (en ? 'You were drawn: click the ground to strike!' : 'Bạn được chọn: bấm chuột chọn mục tiêu!') : `${pact.chooser} ${en ? 'is choosing the target' : 'đang chọn mục tiêu'}`
    : voted ? (apart ? (en ? 'Agreed. Stand side by side!' : 'Đã đồng ý. Đứng sát nhau lại!') : en ? 'Agreed. Waiting for the others' : 'Đã đồng ý. Chờ đồng đội')
      : ready ? (en ? 'Agree to the joint ultimate' : 'Đồng ý hợp kích') : en ? 'A teammate wants a joint ultimate' : 'Đồng đội muốn hợp kích';
  return (
    <div data-testid="moba-ally-union-bar" className={`union-bar ${pact?.mine ? 'union-bar-mine' : ''}`}>
      <div className="flex items-center gap-1.5">
        {seats.map((s) => (
          <div key={s.uid} title={s.name} className={`union-seat ${s.voted ? 'union-seat-yes' : s.full ? 'union-seat-full' : ''}`}>
            <CharacterPortrait id={s.fighterId} alt={s.name} className="h-full w-full" imgClassName="h-full w-full object-cover object-[50%_15%]" />
            {!s.voted && !s.full && <i style={{ height: `${100 - Math.min(100, (s.rage / union.requiredRage) * 100)}%` }} />}
            {s.voted && <b>✓</b>}
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="union-bar-text">{text}</span>
        <span className="union-bar-sub">{pact ? `${(pact.ms / 1000).toFixed(1)}s` : `${en ? 'Votes' : 'Phiếu'} ${votes}/${UNION.size}`}{union.art && ` · ${en ? union.art.en : union.art.vi} · ${en ? union.art.wayEn : union.art.wayVi}`}</span>
      </div>
      {!pact && !voted && ready && (
        <button type="button" tabIndex={-1} data-testid="moba-ally-union-trigger-btn" className="union-bar-key" onClick={(e) => { e.currentTarget.blur(); onPress?.(); }}>{keyLabel}</button>
      )}
    </div>
  );
}
