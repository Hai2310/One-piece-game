import { fillKeys, getSettings, isTouchScreen, type GameSettings } from './GameSettings';

/** Every way to chain plain hits, guard and dash: keys, Vietnamese, English. */
const COMBO_GUIDE: ReadonlyArray<{ keys: [string, string]; name: [string, string]; effect: [string, string] }> = [
  {
    keys: ['{light} ×4', '{light} ×4'],
    name: ['Liên hoàn 4 đòn', 'Four-Hit Rush'],
    effect: ['Bốn đòn nhanh, đòn cuối hất văng đối thủ.', 'Four quick hits; the last one knocks the enemy away.'],
  },
  {
    keys: ['{light} ×2 → {heavy}', '{light} ×2 → {heavy}'],
    name: ['Hất tung', 'Sky Launcher'],
    effect: ['Hất đối thủ lên trời để đánh tiếp trên không.', 'Launches the enemy so you can keep hitting in the air.'],
  },
  {
    keys: ['{light} → {heavy} → {light}', '{light} → {heavy} → {light}'],
    name: ['Phá thế thủ', 'Guard Crusher'],
    effect: ['Bào rất mạnh thế đỡ của đối thủ.', 'Wears an enemy guard down fast.'],
  },
  {
    keys: ['{heavy} ×2', '{heavy} ×2'],
    name: ['Trọng kích', 'Heavy Smash'],
    effect: ['Không bị ngắt khi ra đòn, đẩy lùi rất xa.', 'Cannot be interrupted, knocks the enemy far back.'],
  },
  {
    keys: ['{up} + {heavy}', '{up} + {heavy}'],
    name: ['Xông phá', 'Advancing Breaker'],
    effect: ['Lao tới và phá thế đỡ.', 'Rushes in and breaks through a guard.'],
  },
  {
    keys: ['{down} + {heavy}', '{down} + {heavy}'],
    name: ['Quét móc', 'Rising Sweep'],
    effect: ['Quét vòng quanh rồi hất đối thủ lên cao.', 'Sweeps around you and throws the enemy up.'],
  },
  {
    keys: ['Giữ {light} rồi thả', 'Hold {light}, release'],
    name: ['Haki phá giáp', 'Haki Charged Strike'],
    effect: ['Giữ tới khi đầy lực: đòn này không thể đỡ.', 'Hold until it is full: this hit cannot be guarded.'],
  },
  {
    keys: ['{jump}, {light} ×2 → {heavy}', '{jump}, {light} ×2 → {heavy}'],
    name: ['Sao băng giáng thế', 'Aerial Meteor Slam'],
    effect: ['Đang trên không: nện đối thủ xuống đất.', 'In the air: slams the enemy into the ground.'],
  },
  {
    keys: ['{dash} → {light}', '{dash} → {light}'],
    name: ['Lướt chém Soru', 'Soru Dash Strike'],
    effect: ['Lướt áp sát và ra đòn ngay.', 'Closes the gap and strikes at once.'],
  },
  {
    keys: ['{guard} đúng lúc', '{guard} just in time'],
    name: ['Đỡ hoàn hảo', 'Perfect Guard'],
    effect: [
      'Đỡ ngay trước khi trúng đòn: không mất máu, địch choáng, bạn hồi Nộ và mạnh thêm 20% trong 2,5 giây.',
      'Guard right before the hit: no damage, the attacker is stunned, you gain Rage and hit 20% harder for 2.5 s.',
    ],
  },
  {
    keys: ['Giữ {guard} + {light}', 'Hold {guard} + {light}'],
    name: ['Phản đòn Haki', 'Haki Counter'],
    effect: ['Tốn 20 thể lực, chặn đà tấn công của đối thủ.', 'Costs 20 stamina and stops an incoming rush.'],
  },
  {
    keys: ['{skill1} + {skill2} cùng lúc', '{skill1} + {skill2} together'],
    name: ['Bộc phá Bá Vương', "Conqueror's Burst"],
    effect: ['Thoát khỏi thế bị dồn và hất văng đối thủ gần bạn.', 'Breaks you out of pressure and blows a close enemy away.'],
  },
  {
    keys: ['{transform_next} · Shift + {transform_next}', '{transform_next} · Shift + {transform_next}'],
    name: ['Đổi dạng', 'Change Form'],
    effect: ['Lên dạng kế tiếp · về dạng gốc.', 'Next form · back to the base form.'],
  },
];

/** The guide in one language with the player's own keys (keyboard names even on a phone when `touch` is false). */
export function comboGuide(en: boolean, b: GameSettings['bindings'] = getSettings().bindings, touch = isTouchScreen()) {
  const i = en ? 1 : 0;
  return COMBO_GUIDE.map((c) => ({ keys: fillKeys(c.keys[i], en, b, touch), name: c.name[i], effect: c.effect[i] }));
}
