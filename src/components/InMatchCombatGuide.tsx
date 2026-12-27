import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Minimize2,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import {
  markMapCombatGuideSeen,
  type CombatGuideKind,
} from '../utils/onboardingProgress';
import { fillKeys, formatKeyCode, type GameSettings } from '../game/GameSettings';

interface CombatStepItem {
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  tipVi: string;
  tipEn: string;
}

/** `{action}` marks become the keys the player really uses, `{move}` the four movement keys. */
const MAP_COMBAT_DECKS: Record<CombatGuideKind, readonly CombatStepItem[]> = {
  '1v1': [
    {
      titleVi: '1/4 · Di Chuyển [{move}] & Đánh [{light}]',
      titleEn: '1/4 · Move [{move}] & Attack [{light}]',
      bodyVi:
        'Dùng [{move}] để áp sát hoặc giữ khoảng cách. [{light}] đánh thường, [{heavy}] đòn nặng, [{guard}] đỡ đòn, [{dash}] lướt né.',
      bodyEn:
        'Use [{move}] to close in or keep your distance. [{light}] is the light attack, [{heavy}] the heavy attack, [{guard}] guards and [{dash}] dashes.',
      tipVi: 'Mẹo: Bấm thử các phím ở hàng trên, phím nào đúng sẽ sáng xanh ✓',
      tipEn: 'Tip: Try the keys in the row above. Each one turns green ✓',
    },
    {
      titleVi: '2/4 · Chiêu [{skill1}] / [{skill2}] & Combo Chuột',
      titleEn: '2/4 · Skills [{skill1}] / [{skill2}] & Mouse Combos',
      bodyVi:
        'Mỗi tổ hợp là một chiêu riêng: {skill1}, {up}+{skill1}, {down}+{skill1} và {skill2}, {up}+{skill2}, {down}+{skill2}. Trận 5v5: bấm lại chính phím {skill1} hoặc {skill2} vừa dùng để ra đòn nối (nút chiêu hiện đòn kế tiếp); một số chiêu khác cường hóa cú chuột ngay sau đó. Bấm {skill1} + {skill2} cùng lúc để bộc phá Haki, thoát thế bị dồn. Combo chuột đã mở: 1–6 trái rồi 1–6 phải.',
      bodyEn:
        'Each combination is its own move: {skill1}, {up}+{skill1}, {down}+{skill1} and {skill2}, {up}+{skill2}, {down}+{skill2}. In 5v5, press the {skill1} or {skill2} you just used once more for its next strike (the button shows which one); some other skills empower the click right after them. Press {skill1} + {skill2} together for a Haki burst that breaks you out of pressure. Unlocked mouse chains: 1–6 left then 1–6 right clicks.',
      tipVi: 'Mẹo: Canh lúc địch vừa tung đòn xong rồi phản công bằng [{skill1}] hoặc [{skill2}]!',
      tipEn: 'Tip: Wait for the enemy to finish an attack, then answer with [{skill1}] or [{skill2}]!',
    },
    {
      titleVi: '3/4 · Đỡ [{guard}], Phá Đỡ [{heavy}] & Biến Hình [{awaken}]',
      titleEn: '3/4 · Guard [{guard}], Guard Break [{heavy}] & Transform [{awaken}]',
      bodyVi:
        'Giữ [{guard}] để giảm sát thương, đỡ đúng lúc trúng đòn thì địch bị choáng. Địch cứ đỡ mãi? Giữ [{heavy}] rồi thả ra để phá thế đỡ. [{awaken}] biến hình, [{awakened_super}] siêu chiêu thức tỉnh, [{desperation}] chiêu đường cùng.',
      bodyEn:
        'Hold [{guard}] to take less damage. Guard right as the hit lands and the attacker is stunned. Enemy keeps guarding? Hold [{heavy}] and release it to break the guard. [{awaken}] transforms, [{awakened_super}] is the awakened super, [{desperation}] the desperation move.',
      tipVi: 'Mẹo: Bấm [TAB] bất kỳ lúc nào để xem bảng chiêu thức của tướng!',
      tipEn: 'Tip: Press [TAB] at any time to see the move list of your hero!',
    },
    {
      titleVi: '4/4 · Chiêu Cuối [{ult}], Đại Bác [H] & Đổi Tướng [{tag}] / [{tag_alt}]',
      titleEn: '4/4 · Ultimate [{ult}], Ship Cannon [H] & Hero Swap [{tag}] / [{tag_alt}]',
      bodyVi:
        'Nộ đầy 300: bấm [{ult}] tung chiêu cuối. Đại bác chiến hạm tự bắn khi đầy 100%, bấm [H] để bắn sớm từ 80%. Trận 3 tướng: [{tag}] hoặc [{tag_alt}] gọi tướng dự bị vào sân.',
      bodyEn:
        'At 300 Rage press [{ult}] for your ultimate. The ship cannon fires by itself at 100%, press [H] to fire early from 80%. In three-hero matches [{tag}] or [{tag_alt}] brings in a reserve hero.',
      tipVi: 'Đánh xong một trận với Bot là mở khóa toàn bộ đấu online: 1vs1, 2vs2 và 5vs5!',
      tipEn: 'Finish one match against a Bot to unlock all online modes: 1v1, 2v2 and 5v5!',
    },
  ],
  '2v2': [
    {
      titleVi: '1/4 · Song Đấu 2vs2: Phá Pháo Đài Địch Để Thắng!',
      titleEn: '1/4 · 2v2: Destroy the Enemy Fortress to Win!',
      bodyVi:
        'Bạn và 1 đồng đội đấu với 2 đối thủ. Hạ địch rồi cùng đánh sập pháo đài của chúng. [{move}] di chuyển, [{light}] đánh thường, [{skill1}] / [{skill2}] tung chiêu.',
      bodyEn:
        'You and one ally fight two enemies. Beat them, then bring down their fortress together. [{move}] moves, [{light}] attacks, [{skill1}] / [{skill2}] cast skills.',
      tipVi: 'Mẹo: Đi cùng đồng đội. Khi cả hai đầy 300 Nộ, bấm [{transform_next}] để tung Hợp Kích!',
      tipEn: 'Tip: Stay with your ally. When you both have 300 Rage, press [{transform_next}] for the team ultimate!',
    },
    {
      titleVi: '2/4 · Chiếm 3 Đài A · B · C Để Mạnh Hơn',
      titleEn: '2/4 · Capture Points A · B · C to Grow Stronger',
      bodyVi:
        'Đứng trong vòng sáng khi không có địch để chiếm đài. Đài A: +35% Nộ. Đài B: +15% sát thương. Đài C: +45% sát thương lên pháo đài.',
      bodyEn:
        'Stand in a glowing circle with no enemy inside to capture it. Point A: +35% Rage. Point B: +15% damage. Point C: +45% damage to the fortress.',
      tipVi: 'Mẹo: Giữ cả 3 đài thì pháo sẽ nã vào pháo đài địch mỗi 5 giây!',
      tipEn: 'Tip: Hold all 3 points and cannons hit the enemy fortress every 5 seconds!',
    },
    {
      titleVi: '3/4 · Đỡ [{guard}], Phá Đỡ [{heavy}] & Biến Hình [{awaken}]',
      titleEn: '3/4 · Guard [{guard}], Guard Break [{heavy}] & Transform [{awaken}]',
      bodyVi:
        'Bị 2 địch dồn đánh: giữ [{guard}] để đỡ, [{dash}] để lướt ra hoặc [{awaken}] biến hình lật ngược thế trận. Địch cứ đỡ mãi thì giữ [{heavy}] rồi thả ra để phá thế đỡ.',
      bodyEn:
        'Two enemies on you? Hold [{guard}] to guard, [{dash}] to dash out or [{awaken}] to transform. If an enemy keeps guarding, hold [{heavy}] and release it to break the guard.',
      tipVi: 'Mẹo: Chiêu đẩy lùi hất được địch ra khỏi vòng để bạn chiếm đài!',
      tipEn: 'Tip: Knock enemies out of the circle so that you can capture it!',
    },
    {
      titleVi: '4/4 · Chiêu Cuối [{ult}] & Công Pháo Đài',
      titleEn: '4/4 · Ultimate [{ult}] & the Fortress',
      bodyVi:
        'Nộ đầy 300: bấm [{ult}] để thắng giao tranh quanh đài, rồi đánh thẳng vào pháo đài khi địch đang chờ hồi sinh.',
      bodyEn:
        'At 300 Rage press [{ult}] to win the fight around a point, then hit the fortress while the enemies wait to respawn.',
      tipVi: 'Mẹo: Hạ gục cả hai địch cùng lúc thì bạn có nhiều thời gian phá pháo đài nhất!',
      tipEn: 'Tip: Take down both enemies together and you get the most time on their fortress!',
    },
  ],
  '3v3': [
    {
      titleVi: '1/4 · 3 Đường, Mỗi Đường 3 Trụ: Phá Nhà Chính Địch!',
      titleEn: '1/4 · 3 Lanes, 3 Turrets in Each: Destroy the Enemy Nexus!',
      bodyVi:
        'Đi cùng lính trên 3 đường (trên, giữa, dưới), phá lần lượt trụ ngoài, trụ trong, trụ nhà, cuối cùng đánh sập Nhà Chính của địch để thắng.',
      bodyEn:
        'Walk with your minions on 3 lanes (top, mid, bot). Destroy the outer turret, then the inner one, then the base turret, and last the enemy Nexus to win.',
      tipVi: 'QUAN TRỌNG: Trụ chỉ mất máu khi có lính của bạn trong tầm trụ. Vào trước lính thì trụ bắn rất đau!',
      tipEn: 'IMPORTANT: A turret only takes damage while your minions are in its range. Go in before them and it hits very hard!',
    },
    {
      titleVi: '2/4 · Chiêu [{skill1}] [{skill2}] [{ult}], Bụi Rậm & Bảng Điểm [TAB]',
      titleEn: '2/4 · Skills [{skill1}] [{skill2}] [{ult}], Bushes & Scoreboard [TAB]',
      bodyVi:
        '[{light}] đánh thường, [{heavy}] đòn nặng, giữ [{guard}] để đỡ. Chiêu cuối mở ở cấp 4: đủ Nộ thì bấm [{ult}], ngắm rồi bấm chuột. Đứng trong bụi rậm thì địch ở ngoài không thấy bạn, ra đòn là lộ.',
      bodyEn:
        '[{light}] attacks, [{heavy}] is the heavy attack, hold [{guard}] to guard. Your ultimate opens at level 4: with enough Rage press [{ult}], aim, then click. Enemies outside a bush cannot see you in it until you attack.',
      tipVi: 'Mẹo: Giữ [TAB] để xem tổng vàng, điểm và trang bị của 2 đội!',
      tipEn: 'Tip: Hold [TAB] to see the gold, score and items of both teams!',
    },
    {
      titleVi: '3/4 · Cửa Hàng [P], Biến Về [B] & Boss Biển',
      titleEn: '3/4 · Shop [P], Recall [B] & Sea Bosses',
      bodyVi:
        'Hạ lính và quái rừng để có vàng và lên cấp. Tướng cấp cao (S đến SSS+) mạnh đầu trận, nhất là đi rừng; về sau ai farm và hạ gục nhiều hơn thì mạnh hơn. Cấp 3, 6, 10, 15 mở dạng mới, bấm [{awaken}] để biến hình. [P] mở cửa hàng, [B] biến về nhà hồi máu.',
      bodyEn:
        'Kill minions and jungle monsters for gold and levels. High-rank heroes (S to SSS+) are strong early, above all in the jungle; later, whoever farms and kills more is stronger. Levels 3, 6, 10 and 15 open new forms, press [{awaken}] to transform. [P] opens the shop, [B] recalls you home to heal.',
      tipVi: 'Mẹo: Hạ Kraken thì cả đội mạnh hơn và có quái lớn đẩy đường. Phút 16 chỉ còn Kraken Hải Hoàng: hạ được là lính của bạn cũng hóa Kraken!',
      tipEn: 'Tip: Slay the Kraken: your team grows stronger and a big beast pushes the lane. From 16:00 only the Emperor Kraken is left: beat it and your minions turn into Krakens too!',
    },
    {
      titleVi: '4/4 · Camera: [Cuộn Chuột] & Khóa Theo Tướng [Y]',
      titleEn: '4/4 · Camera: [Mouse Wheel] & Hero Lock [Y]',
      bodyVi:
        'Cuộn chuột hoặc kéo thanh Zoom để nhìn xa hay gần, giữ chuột phải rồi kéo để xoay góc nhìn. [Y] khóa hoặc mở camera theo tướng, [HOME] về góc nhìn gốc.',
      bodyEn:
        'Scroll or drag the Zoom slider to look from near or far, hold the right mouse button and drag to turn the view. [Y] locks or frees the camera, [HOME] resets it.',
      tipVi: 'Mẹo: Máu thấp thì lùi về sau trụ của mình, bấm [B] và đứng yên cho đến khi về nhà!',
      tipEn: 'Tip: Low on health? Step back behind your turret, press [B] and stand still until you are home!',
    },
  ],
  // Three heroes per team on the tower map: allies are called and swapped, there is no shop and no recall.
  arena3v3: [
    {
      titleVi: '1/4 · 3 Đường, Mỗi Đội 6 Trụ: Phá Nhà Chính Địch!',
      titleEn: '1/4 · 3 Lanes, 6 Turrets Each: Destroy the Enemy Nexus!',
      bodyVi:
        'Đi cùng lính trên 3 đường, phá trụ của địch rồi đánh sập Nhà Chính để thắng. [{move}] di chuyển, [{light}] đánh thường, [{skill1}] / [{skill2}] tung chiêu, giữ [{guard}] để đỡ.',
      bodyEn:
        'Follow your minions down 3 lanes: break the turrets, then the Nexus. [{move}] moves, [{light}] attacks, [{skill1}] / [{skill2}] cast skills, [{guard}] guards.',
      tipVi: 'QUAN TRỌNG: Vào tầm trụ sau lính của bạn. Vào một mình thì trụ bắn rất đau!',
      tipEn: 'IMPORTANT: Step into turret range behind your minions. Alone, the turret hits you very hard!',
    },
    {
      titleVi: '2/4 · Đội 3 Tướng: Trợ Đánh [{assist}], Đổi Tướng [{tag}] / [{tag_alt}]',
      titleEn: '2/4 · Team of 3: Assist [{assist}], Swap Hero [{tag}] / [{tag_alt}]',
      bodyVi:
        'Hai đồng đội tự đánh cùng bạn. [{assist}] gọi một người ra đòn trợ giúp, [{tag}] hoặc [{tag_alt}] để đổi sang điều khiển người đó.',
      bodyEn:
        'Your two allies fight on their own. [{assist}] calls one in for a helping attack, [{tag}] or [{tag_alt}] lets you play that ally instead.',
      tipVi: 'Mẹo: Khi thanh Hợp Kích đầy 100%, bấm [{transform_next}] để cả đội cùng ra chiêu!',
      tipEn: 'Tip: When the team ultimate bar is at 100%, press [{transform_next}] and the whole team strikes!',
    },
    {
      titleVi: '3/4 · Chiếm Đài A · B · C & Săn Quái Rừng',
      titleEn: '3/4 · Capture A · B · C & Hunt in the Jungle',
      bodyVi:
        'Đứng trong vòng sáng khi không có địch để chiếm đài. A: +35% Nộ. B: +15% sát thương. C: +45% phá Nhà Chính. Bùa Đỏ tăng sát thương, Bùa Xanh giảm hồi chiêu.',
      bodyEn:
        'Hold a glowing circle with no enemy inside to capture it. A: +35% Rage. B: +15% damage. C: +45% Nexus damage. Red Buff: more damage. Blue Buff: faster skills.',
      tipVi: 'Mẹo: Hạ Ma Nhân Oars thì cả đội +25% sát thương và có Oars đi đẩy trụ!',
      tipEn: 'Tip: Beat Oars: your whole team deals +25% damage and an Oars marches on the turrets!',
    },
    {
      titleVi: '4/4 · Chiêu Cuối [{ult}], Biến Hình [{awaken}] & Hồi Máu',
      titleEn: '4/4 · Ultimate [{ult}], Transform [{awaken}] & Healing',
      bodyVi:
        'Nộ đầy 300: bấm [{ult}] tung chiêu cuối. [{awaken}] biến hình mạnh hơn. Máu thấp thì lùi về cạnh Nhà Chính của mình, vài giây không bị đánh là máu tự hồi.',
      bodyEn:
        'At 300 Rage press [{ult}] for your ultimate. [{awaken}] transforms you. Low on health? Go back to your own Nexus: a few seconds without being hit and you heal.',
      tipVi: 'Mẹo: Đánh xong một trận với Bot là mở khóa toàn bộ đấu online: 1vs1, 2vs2 và 5vs5!',
      tipEn: 'Tip: Finish one match against a Bot to unlock all online modes: 1v1, 2v2 and 5v5!',
    },
  ],
};

interface KeyPracticeTarget {
  id: string;
  label: string;
  hint: string;
  /** Key or mouse codes that count as done. */
  codes: readonly string[];
}

type Bindings = GameSettings['bindings'];

/** `{up}{left}{down}{right}` in one word, "WASD" by default. */
function moveKeys(b: Bindings): string {
  return [b.p1_up, b.p1_left, b.p1_down, b.p1_right].map(formatKeyCode).join('');
}

function getKeyPracticeTargets(bucket: CombatGuideKind, b: Bindings, en: boolean): readonly KeyPracticeTarget[] {
  const one = (action: string, code: string, vi: string, enHint: string): KeyPracticeTarget => ({
    id: action, label: fillKeys(`{${action}}`, en, b, false), hint: en ? enHint : vi, codes: [code],
  });
  const list = [
    { id: 'move', label: moveKeys(b), hint: en ? 'Move' : 'Di chuyển', codes: [b.p1_up, b.p1_left, b.p1_down, b.p1_right] },
    one('light', b.p1_light, 'Đánh', 'Attack'),
    one('heavy', b.p1_heavy, 'Đòn nặng', 'Heavy'),
    one('skill1', b.p1_skill1, 'Chiêu 1', 'Skill 1'),
    one('skill2', b.p1_skill2, 'Chiêu 2', 'Skill 2'),
    one('ult', b.p1_ult, 'Chiêu cuối', 'Ultimate'),
    one('guard', b.p1_guard, 'Đỡ đòn', 'Guard'),
    one('awaken', b.p1_awaken, 'Biến hình', 'Transform'),
  ];
  if (bucket === 'arena3v3') {
    return [...list, one('assist', b.p1_assist, 'Trợ đánh', 'Assist'), one('tag', b.p1_tag, 'Đổi tướng', 'Swap')];
  }
  if (bucket !== '3v3') return list;
  return [
    ...list,
    { id: 'shop', label: 'P', hint: en ? 'Shop' : 'Cửa hàng', codes: ['KeyP'] },
    { id: 'recall', label: 'B', hint: en ? 'Recall' : 'Biến về', codes: ['KeyB'] },
  ];
}

export interface InMatchCombatGuideProps {
  open: boolean;
  bucket: CombatGuideKind;
  isBotMatch: boolean;
  bindings: Bindings;
  /** Distance from the top (and from the left, if not at the edge), and the room to leave free at the bottom, in px. */
  place: { top: number; below: number; left?: number };
  onClose: () => void;
}

export const InMatchCombatGuide: React.FC<InMatchCombatGuideProps> = ({
  open,
  bucket,
  isBotMatch,
  bindings,
  place,
  onClose,
}) => {
  const { isEn } = useI18n();
  const [stepIdx, setStepIdx] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [practicedKeys, setPracticedKeys] = useState<Record<string, boolean>>({});

  const deck = MAP_COMBAT_DECKS[bucket];
  const step = deck[stepIdx] ?? deck[0];
  const keyTargets = useMemo(() => getKeyPracticeTargets(bucket, bindings, isEn), [bucket, bindings, isEn]);
  // The panel is only shown to players with a keyboard, so never the names of touch buttons.
  const say = (text: string) => fillKeys(text.replace('{move}', moveKeys(bindings)), isEn, bindings, false);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setMinimized(false);
  }, [open, bucket]);

  useEffect(() => {
    if (!open) return;
    const press = (code: string) => {
      const hit = keyTargets.find((t) => t.codes.includes(code));
      if (hit) setPracticedKeys((prev) => (prev[hit.id] ? prev : { ...prev, [hit.id]: true }));
    };
    const onKeyDown = (ev: KeyboardEvent) => press(ev.code);
    const onPointerDown = (ev: PointerEvent) => {
      // A click on the panel itself is no attack.
      if (ev.target instanceof Element && ev.target.closest('[data-testid="in-match-combat-guide"]')) return;
      press(['MouseLeft', 'MouseMiddle', 'MouseRight'][ev.button] ?? '');
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open, keyTargets]);

  if (!open) return null;

  const donePracticeCount = keyTargets.filter((t) => practicedKeys[t.id]).length;
  const isLast = stepIdx === deck.length - 1;

  const dismissGuide = () => {
    markMapCombatGuideSeen(bucket);
    onClose();
  };

  // The id '3v3' is the five-a-side map.
  const mode = bucket === '3v3' ? '5V5' : bucket === 'arena3v3' ? '3V3' : bucket.toUpperCase();
  const side = bucket === '3v3' || bucket === 'arena3v3' ? 'left-3' : 'right-3';

  const wrapPortal = (node: React.ReactElement) =>
    typeof document !== 'undefined' ? createPortal(node, document.body) : node;

  if (minimized) {
    return wrapPortal(
      <button
        type="button"
        tabIndex={-1}
        data-testid="combat-guide-expand-pill"
        style={{ top: place.top, left: place.left }}
        onClick={(e) => {
          e.currentTarget.blur();
          setMinimized(false);
        }}
        className={`pointer-events-auto fixed ${side} z-[95] inline-flex items-center gap-2 rounded-full border-2 border-amber-400/80 bg-[#081024]/95 px-3.5 py-1.5 text-xs font-black text-amber-200 shadow-[0_8px_24px_rgba(0,0,0,0.75)] hover:brightness-110 cursor-pointer`}
      >
        <BookOpen className="w-3.5 h-3.5 text-amber-300" />
        <span>
          {isEn
            ? `Combat Guide (${donePracticeCount}/${keyTargets.length} Keys)`
            : `Hướng Dẫn ${mode} (${donePracticeCount}/${keyTargets.length} Phím ✓)`}
        </span>
      </button>
    );
  }

  return wrapPortal(
    <aside
      data-testid="in-match-combat-guide"
      style={{ top: place.top, left: place.left, maxHeight: `calc(100vh - ${place.top + place.below}px)` }}
      className={`pointer-events-auto fixed ${side} z-[95] w-[min(365px,calc(100vw-24px))] overflow-y-auto rounded-2xl border-2 border-amber-400/75 bg-[#070e1f]/95 backdrop-blur-md p-3.5 text-slate-100 shadow-[0_20px_54px_rgba(0,0,0,0.9)]`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-400/20 border border-amber-400/60 text-amber-300">
            <Swords className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 truncate">
              {isBotMatch
                ? isEn
                  ? `🎓 ${mode} BOT TRAINING GUIDE`
                  : `🎓 TẬP HUẤN BOT ${mode}`
                : isEn
                  ? `📖 ${mode} COMBAT GUIDE`
                  : `📖 HƯỚNG DẪN MAP ${mode}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setMinimized(true);
            }}
            title={isEn ? 'Minimize' : 'Thu Gọn'}
            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="combat-guide-skip-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              dismissGuide();
            }}
            title={isEn ? 'Skip Guide' : 'Bỏ Qua Hướng Dẫn'}
            className="inline-flex items-center gap-0.5 rounded-lg bg-slate-800 hover:bg-rose-600 px-2 py-1 text-[10px] font-bold text-slate-200 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>{isEn ? 'Skip' : 'Bỏ Qua'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Live Key Practice Strip */}
      <div className="mt-2.5">
        <div className="flex items-center justify-between text-[10px] font-bold text-cyan-200 mb-1">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-300" />
            {isEn ? 'Try your keys right now:' : 'Bấm thử các phím ngay trong trận:'}
          </span>
          <span className="font-mono-num text-emerald-300">
            {donePracticeCount}/{keyTargets.length} ✓
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {keyTargets.map((kt) => {
            const ok = Boolean(practicedKeys[kt.id]);
            return (
              <div
                key={kt.id}
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                  ok
                    ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/90 text-slate-300'
                }`}
              >
                <span className="font-mono-num font-black text-amber-300">[{kt.label}]</span>
                <span>{kt.hint}</span>
                {ok && <Check className="w-3 h-3 text-emerald-400 stroke-[3]" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="mt-2.5 rounded-xl border border-amber-400/30 bg-slate-950/75 p-2.5 space-y-1.5">
        <div className="text-xs font-black text-amber-200">
          {say(isEn ? step.titleEn : step.titleVi)}
        </div>
        <p className="text-[11px] text-slate-200 leading-relaxed">
          {say(isEn ? step.bodyEn : step.bodyVi)}
        </p>
        <div className="rounded-lg bg-emerald-950/50 border border-emerald-400/35 px-2 py-1 text-[10.5px] font-bold text-emerald-200 leading-snug">
          💡 {say(isEn ? step.tipEn : step.tipVi)}
        </div>
      </div>

      {/* Navigation: stays in sight when the page is longer than a low screen */}
      <div className="sticky -bottom-3.5 -mx-3.5 -mb-3.5 mt-1 flex items-center justify-between gap-2 bg-[#070e1f] px-3.5 pb-3 pt-2">
        <div className="flex items-center gap-1">
          {deck.map((_, idx) => (
            <button
              key={idx}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setStepIdx(idx);
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIdx ? 'w-4 bg-amber-400' : 'w-1.5 bg-slate-600'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {stepIdx > 0 && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setStepIdx((p) => Math.max(0, p - 1));
              }}
              className="inline-flex items-center gap-0.5 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-3 h-3" />
              <span>{isEn ? 'Prev' : 'Lùi'}</span>
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            data-testid="combat-guide-next-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (isLast) dismissGuide();
              else setStepIdx((p) => p + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-110 px-3 py-1 text-[11px] font-black text-slate-950 cursor-pointer"
          >
            <span>
              {isLast
                ? isEn
                  ? 'Got it!'
                  : 'Đã Hiểu · Chiến!'
                : isEn
                  ? `Next (${stepIdx + 1}/${deck.length})`
                  : `Tiếp (${stepIdx + 1}/${deck.length})`}
            </span>
            {!isLast && <ChevronRight className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default InMatchCombatGuide;
