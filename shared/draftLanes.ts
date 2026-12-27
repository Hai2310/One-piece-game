import type { MobaSummonerSpellId } from './protocol.ts';

/** Where a player of the 5v5 goes. Everybody says so as soon as the room opens; bots take what is left. */
export type DraftLane = 'top' | 'jungle' | 'mid' | 'bot' | 'roam';

export interface DraftLaneSpec {
  id: DraftLane;
  vi: string;
  en: string;
  shortVi: string;
  shortEn: string;
  jobVi: string;
  jobEn: string;
  accent: string;
  /** The spell that goes with the lane, and the one bots bring. */
  spell: MobaSummonerSpellId;
}

export const DRAFT_LANES: readonly DraftLaneSpec[] = [
  { id: 'top', vi: 'Đường trên', en: 'Top lane', shortVi: 'Trên', shortEn: 'Top', jobVi: 'Đấu sĩ, đỡ đòn: giữ đường một mình', jobEn: 'Fighters and tanks: hold the lane alone', accent: '#fb923c', spell: 'execute' },
  { id: 'jungle', vi: 'Đi rừng', en: 'Jungle', shortVi: 'Rừng', shortEn: 'Jungle', jobVi: 'Sát thủ: ăn quái, đi đánh úp các đường', jobEn: 'Assassins: farm camps and ambush the lanes', accent: '#4ade80', spell: 'smite' },
  { id: 'mid', vi: 'Đường giữa', en: 'Mid lane', shortVi: 'Giữa', shortEn: 'Mid', jobVi: 'Pháp sư: đẩy nhanh, hỗ trợ hai bên', jobEn: 'Mages: clear fast and help both sides', accent: '#a78bfa', spell: 'flash' },
  { id: 'bot', vi: 'Đường dưới', en: 'Bottom lane', shortVi: 'Dưới', shortEn: 'Bot', jobVi: 'Xạ thủ: farm vàng, gánh cuối trận', jobEn: 'Marksmen: farm gold and carry late', accent: '#facc15', spell: 'barrier' },
  { id: 'roam', vi: 'Trợ thủ', en: 'Support', shortVi: 'Trợ thủ', shortEn: 'Support', jobVi: 'Hỗ trợ, đỡ đòn: bảo vệ đồng đội', jobEn: 'Supports and tanks: protect the team', accent: '#38bdf8', spell: 'heal' },
];

export const DRAFT_LANE_MAP = Object.fromEntries(DRAFT_LANES.map((l) => [l.id, l])) as Record<DraftLane, DraftLaneSpec>;

export function isDraftLane(raw: unknown): raw is DraftLane {
  return typeof raw === 'string' && Object.hasOwn(DRAFT_LANE_MAP, raw);
}
