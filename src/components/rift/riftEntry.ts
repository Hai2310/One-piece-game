import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { ServerWsPacket } from '../../../shared/protocol';

export type RiftEntryPlayer = Extract<ServerWsPacket, { type: 'match_start' }>['players'][number];

/** Both teams of a 5v5 that is about to start; the engine hands it to the page while the map loads. */
export interface RiftEntry {
  players: RiftEntryPlayer[];
  localUid: string;
  mapTheme: MobaMapThemeId;
  botMatch: boolean;
  ranked: boolean;
}

/** The screen stays at least this long, then until every hero is in, but never longer than the cap. */
export const RIFT_ENTRY_MS = { min: 5400, skip: 1200, cap: 11_000, leave: 720 };

const TIPS: ReadonlyArray<readonly [string, string]> = [
  ['Phá Nhà Chính của địch là thắng trận.', 'Destroy the enemy Nexus to win the match.'],
  ['Trụ chỉ mất máu khi có lính của bạn trong tầm trụ. Đi sau lính, đừng đi trước.', 'A tower only takes damage while your minions are in its range. Walk behind them, not ahead.'],
  ['Chiêu R nào cũng có phần hai: ô R sáng lên thì nhấn thêm lần nữa.', 'Every ultimate has a second part: when the R button lights up, press it again.'],
  ['R phải gồng thì chờ tới lúc ô R lóe vàng rồi hãy thả: xa nhất, rộng nhất, đau nhất.', 'If your ultimate is held back, let go when the R button flashes gold: longest, widest, strongest.'],
  ['Đang xả tia R thì di chuột sang bên để quét tia theo địch.', 'While a beam ultimate runs, move the mouse to sweep it after your target.'],
  ['R có đẩy lùi mạnh hơn khi địch đứng gần tường hoặc trụ: va vào là choáng thêm.', 'A pushing ultimate is best near walls and towers: whoever hits them is stunned longer.'],
  ['Sát thủ hạ được tướng ngay sau khi R trúng thì R hồi nhanh hơn.', 'An assassin who takes a hero down right after the ultimate lands gets it back sooner.'],
  ['Đứng trong bụi cỏ thì địch ở ngoài không thấy bạn.', 'Enemies outside a bush cannot see you while you stand in it.'],
  ['Núp yên trong bụi một lúc thì bạn nhìn xa hơn, và đòn đầu tiên đẩy địch lùi xa hơn.', 'Lie in wait in a bush for a moment: you see farther, and your first blow pushes the enemy farther back.'],
  ['Trụ không bắn được người nó không thấy: trong bụi thì an toàn, cho tới khi bạn ra đòn.', 'A tower cannot shoot what it does not see: a bush is safe until you strike.'],
  ['Hai bụi trên quảng trường giữa bản đồ nạp thức tỉnh rất nhanh, nên ai cũng muốn giành.', 'The two beds on the middle plaza charge your awakening fast, so everybody wants them.'],
  ['Soạn sẵn bộ đồ trong kho trang bị, vào trận chỉ cần bấm mua món kế tiếp.', 'Compose your item set beforehand; in the match you just buy the next piece.'],
  ['Càng chơi nhiều trận với một tướng, huy hiệu thông thạo càng lộng lẫy.', 'The more you play a hero, the grander its mastery crest becomes.'],
  ['Kết liễu lính bằng đòn cuối để nhận trọn vàng.', 'Land the last hit on a minion to get its full gold.'],
];

export const riftTip = (seed: number, en: boolean) => TIPS[Math.abs(seed) % TIPS.length][en ? 1 : 0];
