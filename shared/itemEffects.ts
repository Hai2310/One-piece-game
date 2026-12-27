import type { MobaItemSpec } from './combatConstants';

// Describe the applied combat formulas alongside the raw stats on the item card.
export function itemEffects(item:MobaItemSpec,en:boolean):string[] {
  const s=item.stats;
  const lines:string[]=[];
  const add=(vi:string,english:string)=>lines.push(en?english:vi);
  if(s.armor){
    const reduction=Math.round(100*s.armor/(100+s.armor));
    add(`Riêng ${s.armor} giáp giảm khoảng ${reduction}% sát thương chịu giáp khi địch chưa có xuyên giáp. Sát thương chuẩn bỏ qua giáp.`,
      `Alone, ${s.armor} armor reduces armor-sensitive damage by about ${reduction}% before penetration. True damage ignores armor.`);
  }
  if(s.armorPenPct)add(`Đánh mục tiêu có 100 giáp như còn ${100-s.armorPenPct} giáp. Xuyên giáp trang bị cộng dồn tối đa 65%.`,
    `Treats 100 armor as ${100-s.armorPenPct}. Item penetration stacks up to 65%.`);
  if(s.cdrPct)add(`Giảm hồi chiêu khi tung kỹ năng. Trang bị và bùa xanh cộng tối đa 45% cho R.`,
    'Reduces cooldown at cast time. Items and blue buff give up to 45% reduction for R.');
  if(s.antiHealPct)add(`Đánh trúng tướng giảm hồi máu và hút máu trong 4 giây. Mỗi 100 máu hồi còn ${100-s.antiHealPct}. Chỉ áp dụng mức mạnh nhất.`,
    `Hits reduce enemy healing and lifesteal for 4s. Each 100 HP restored becomes ${100-s.antiHealPct}. Only the strongest effect applies.`);
  if(s.lifestealPct)add(`Hồi ${s.lifestealPct} máu mỗi 100 sát thương gây lên tướng, trước hiệu ứng giảm hồi máu.`,
    `Heals ${s.lifestealPct} HP per 100 damage dealt to heroes before healing reduction.`);
  if(s.critPct)add('Đòn chí mạng nhân 1,45 lần sát thương trước giáp.','Critical strikes multiply damage by 1.45 before armor.');
  if(s.thornsPct)add('Phản sát thương lên tướng trong 10,5 m, tối đa 40%. Phản đòn để lại ít nhất 1 máu.',
    'Reflects up to 40% against heroes within 10.5 m and leaves at least 1 HP.');
  if(s.revivePassive)add('Khi nhận đòn chí tử, hồi 48% máu tối đa và tạo khiên 20% trong 3 giây. Các món hồi sinh dùng chung 150 giây hồi.',
    'Lethal hits restore 48% max HP and grant a 20% shield for 3s. Revive items share a 150s cooldown.');
  if(s.lifelineShield)add('Khi còn dưới 30% máu sau đòn đánh, tạo khiên bằng 25% máu tối đa trong 4 giây. Hồi 45 giây.',
    'Survive a hit below 30% HP to gain a 25% max HP shield for 4s. Cooldown 45s.');
  if(s.deathImmunityPassive)add('Đòn chí tử đưa máu về 8%, giữ tối thiểu 1 máu trong 1,25 giây và tăng tốc 1,5 giây. Hồi 90 giây.',
    'Lethal damage sets HP to 8%, preserves 1 HP for 1.25s and grants speed for 1.5s. Cooldown 90s.');
  if(s.attackSpeedPct)add('Rút ngắn khoảng nghỉ giữa các đòn đánh thường. Tổng tốc đánh cộng thêm tối đa 100%.',
    'Shortens the time between basic attacks. Bonus attack speed caps at 100%.');
  if(s.speedPct)add('Tăng tốc chạy để đổi đường và né vùng nguy hiểm.','Increases movement speed to rotate and dodge area attacks.');
  if(s.skillPowerPct)add(`Sức mạnh phép: tăng ${s.skillPowerPct}% sát thương của Q, E và R.`,`Skill power: Q, E and R deal ${s.skillPowerPct}% more damage.`);
  if(s.monsterDmgPct)add(`Đồ đi rừng: gây thêm ${s.monsterDmgPct}% sát thương lên quái rừng và nhận thêm ${s.jungleGoldPct??0}% vàng khi hạ quái. Chỉ mang được 1 món đi rừng.`,
    `Jungle tool: +${s.monsterDmgPct}% damage to monsters and +${s.jungleGoldPct??0}% gold from monster kills. Only one jungle item can be carried.`);
  if(s.tenacityPct)add(`Kháng khống chế: choáng, trói, câm lặng, khiêu khích và làm chậm ngắn hơn ${s.tenacityPct}%. Cộng với phần giáp cho, tối đa 50%.`,
    `Tenacity: stuns, roots, silences, taunts and slows are ${s.tenacityPct}% shorter. Adds to what armor gives, up to 50%.`);
  if(s.burnAura)add(`Mỗi giây thiêu đốt tướng và lính địch trong 5 m: ${s.burnAura} + 0,6% máu tối đa của bạn, có tính giáp.`,
    `Every second burns enemy heroes and minions within 5 m for ${s.burnAura} + 0.6% of your max HP, reduced by armor.`);
  if(s.rallyShieldPct)add(`Khi chiêu của bạn khống chế trúng tướng địch, bạn và đồng đội trong 9 m nhận khiên bằng ${s.rallyShieldPct}% máu tối đa của bạn trong 2,5 giây. Hồi 12 giây.`,
    `When your skill controls an enemy hero, you and allies within 9 m gain a shield of ${s.rallyShieldPct}% of your max HP for 2.5s. Cooldown 12s.`);
  if(s.chillPct)add(`Tướng địch đánh trúng bạn trong 7 m bị chậm ${s.chillPct}% trong 0,9 giây.`,
    `Enemy heroes who hit you from within 7 m are slowed by ${s.chillPct}% for 0.9s.`);
  if(s.regenPct)add(`Sau 5 giây không giao tranh với tướng, hồi ${s.regenPct}% máu tối đa mỗi giây.`,
    `After 5s without a hero fight, heals ${s.regenPct}% of max HP every second.`);
  if(s.atk)add('Cộng sức đánh vào sát thương trước khi tính chí mạng và giáp.','Adds attack damage before critical strikes and armor.');
  if(s.hp)add('Tăng máu tối đa, giúp tăng lượng hồi và khiên tính theo phần trăm máu.','Raises max HP, improving heals and shields that scale with max HP.');
  return lines;
}
