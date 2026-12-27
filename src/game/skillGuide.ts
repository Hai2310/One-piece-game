import { SKY_RAIN, skyRainRadius } from '../../shared/skyRain';
import { breathShape, DRAGON_BREATH } from '../../shared/dragonBreath';
import {dropGuide} from '../../shared/ultimateDrops';
import type { SkillSpec, SkillSlot } from './types';
import { formatCcLabel, resolveSkillCrowdControl, type CrowdControlSpec } from '../../shared/crowdControl';
import { type UltimateSpec, channelDuration } from '../../shared/ultimateTargeting';
import { supportArea, SUPPORT_RADIUS, ultimateHint } from '../../shared/ultimateTechniques';

function controlLabel(cc:CrowdControlSpec,en:boolean):string {
  const primary=[formatCcLabel(cc.kind,en?'en':'vi').replace(/!$/,''),cc.durationMs/1000+'s',
    cc.distanceM?cc.distanceM+' m':'',cc.slowPct?Math.round(cc.slowPct*100)+'%':''].filter(Boolean).join(' ');
  return cc.secondary?primary+' + '+controlLabel(cc.secondary,en):primary;
}

export function ultimateGuide(s:UltimateSpec,en:boolean){
  const shape=({
    circle:['Tròn','Circle'],ring:['Vành khuyên','Ring'],cone:['Hình quạt','Cone'],line:['Đường thẳng','Line'],
  })[s.shape][en?1:0];
  const motion=s.self?(en?'Rise untargetable · Crash around self':'Bay lên không bị chọn · Giáng quanh thân'):s.phantom?(en?'Twin dash · Five spectral slashes':'Lướt hai nhịp · 5 nhát chém hồn'):s.motion==='flight'?(en?'Dive':'Bay đáp'):s.motion==='dash'?(en?'Dash':'Lướt'):'';
  const size=s.shape==='line'||s.shape==='cone'?
    (s.shape==='line'?(en?'Width ':'Rộng '):(en?'Max width ':'Rộng tối đa '))+s.radius*2+' m':
    (en?'Radius ':'Bán kính ')+(s.shape==='ring'?Number((s.radius*.44).toFixed(2))+'–':'')+s.radius+' m';
  const approach=s.travel?({
    spin:['Xoay chùy hai vòng, hất văng khỏi tâm đáp','Spin twice and launch foes away from the landing point'],
    skyStep:['Bật hai nhịp','Double step'],pounce:['Chồm rồi vồ','Pounce'],draw:['Ghìm kiếm rồi lướt','Delayed draw'],
    dive:['Lấy độ cao rồi giáng xuống','Rise then slam'],flash:['Lướt sớm','Early blink'],soar:['Hóa ánh sáng lướt tới, lơ lửng trên không rồi lao xuống ở đòn cuối','Crosses as light, hovers over the mark, then dives with the last hit'],thunder:['Tăng tốc khi lao tới','Accelerating charge'],
  })[s.travel][en?1:0]:'';
  const geometry=[motion,s.self?'':approach,shape,s.self?'':(en?'Range ':'Tầm ')+s.range+' m',size].filter(Boolean).join(' · ');
  const access = [
    (en?'Cooldown ':'Hồi chiêu ')+s.cooldownSec+'s',
    (en?'Rage ':'Nộ ')+(s.rageCost??0),
    s.requiredPassiveStacks ? (en?'Requires ':'Cần ')+s.requiredPassiveStacks+(en?' passive stacks':' tầng nội tại') : '',
  ].filter(Boolean);
  const timing=[...access,(en?'Windup ':'Vận chiêu ')+s.windup+'s',s.channel?
    s.channel.pulses+(en?' hits in ':' đòn trong ')+Number(channelDuration(s).toFixed(2))+'s':'',controlLabel(s.cc,en)].filter(Boolean).join(' · ');
  const effect=ultimateHint(s,en)+(supportArea(s)?(en?' · Ally radius ':' · Bán kính hỗ trợ ')+SUPPORT_RADIUS+' m':'');
  const target=s.self?(en?'No aim: press R and every enemy around you is hit.':'Không cần chọn điểm: bấm R là đánh mọi kẻ địch quanh mình.'):({
    circle:en?'Choose the impact center; every enemy inside the radius is hit.':'Chọn tâm nổ; kẻ địch bên trong bán kính sẽ trúng chiêu.',
    ring:en?'Choose the ring center; the middle is a safe gap and only the outer ring hits.':'Chọn tâm vòng; vùng giữa an toàn, vành ngoài mới gây sát thương.',
    cone:en?'Aim the cone toward the endpoint; its width opens across the selected distance.':'Hướng hình quạt tới điểm cuối; vùng đánh mở rộng theo tầm đã chọn.',
    line:en?'Aim the endpoint; the strike travels along that line and stops there.':'Chọn điểm cuối; đòn đánh chạy theo đường thẳng và dừng tại đó.',
  })[s.shape];
  return {geometry,timing,effect,target};
}

function actionSummary(type:string,en:boolean):string {
  const t=type.toLowerCase();
  if(/counter|parry|reflect/.test(t))return en
    ? 'Counter or deflect the incoming attack, then punish at close range.'
    : 'Canh phản đòn hoặc gạt đòn tới, rồi phản công ở cự ly gần.';
  if(/gatling|flurry|barrage|storm|multi_arm|fire_kick_rain|plasma_flurry|combo/.test(t))return en
    ? 'A multi-beat attack sequence; each listed hit is part of the same cast.'
    : 'Chuỗi đòn nhiều nhịp; số đòn ghi bên dưới thuộc cùng một lần tung chiêu.';
  if(/dash|blink|teleport|soru|gap_closer|pounce|swoop|charge/.test(t))return en
    ? 'Rushes or blinks into the attack, closing distance before impact.'
    : 'Lao tới hoặc biến tốc vào đòn, rút ngắn khoảng cách trước khi trúng.';
  if(/beam|breath|cannon|throw_lightning|bolt|projectile|blast/.test(t))return en
    ? 'Fires a directed beam or projectile toward the chosen opponent.'
    : 'Phóng luồng năng lượng hoặc đạn theo hướng mục tiêu.';
  if(/wave|crescent|wind_blades|scythe|arc|thrust/.test(t))return en
    ? 'Sends a ranged cutting or pressure wave along the attack line.'
    : 'Phóng sóng chém hoặc áp lực tầm xa dọc theo đường đánh.';
  if(/tornado|vortex|spin|sweep|whirl|cyclone|handstand|aoe/.test(t))return en
    ? 'Sweeps around the fighter, covering nearby space.'
    : 'Quét xoay quanh tướng, đánh các mục tiêu ở khu vực gần.';
  if(/slam|stomp|quake|tremor|eruption|inferno|meteor|ground|shockwave|crush/.test(t))return en
    ? 'Strikes the ground and sends an impact through the nearby area.'
    : 'Nện xuống mặt đất, tạo chấn động trúng khu vực lân cận.';
  if(/heavy|breaker/.test(t))return en
    ? 'A heavy close-range strike designed to challenge an enemy guard.'
    : 'Đòn nặng cự ly gần, tạo áp lực lên thế đỡ của đối thủ.';
  if(/kick|punch|slash|cleave|blade|palm|fist|strike|launcher|anti_air|stretch/.test(t))return en
    ? 'A direct close-range strike aimed at the opponent in front.'
    : 'Đòn đánh trực diện ở cự ly gần, hướng vào đối thủ phía trước.';
  return en
    ? 'Signature attack. Check its range and effect tags below before committing.'
    : 'Đòn đặc trưng của tướng. Xem tầm đánh và các hiệu ứng bên dưới trước khi tung.';
}

export function skillGuide(id:string,slot:SkillSlot,sk:SkillSpec,en:boolean){
  if (sk.type === 'black_mamba_sky_rain') {
    const { range, radius, waves, arms, duration, control } = SKY_RAIN;
    return [
      en ? 'Aim Q at the ground in 5v5. The circle stays in place as the fists fall.'
         : 'Trong 5v5, đưa trỏ chuột đến điểm muốn đánh rồi nhấn Q. Mưa đấm giáng xuống một vùng cố định.',
      en ? `${waves * arms} fists in ${waves} waves over ${duration}s. Each wave hits once per target.`
         : `${waves * arms} nắm đấm, ${waves} đợt trong ${duration} giây. Mỗi đợt trúng một lần trên mỗi mục tiêu.`,
      (en ? 'Reach ' : 'Tầm ') + range + ' m · ' + (en ? 'Radius ' : 'Bán kính ') + radius + ' m',
      '5v5 · ' + (en ? 'Radius ' : 'Bán kính ') + skyRainRadius(true) + ' m · ' + controlLabel(control, en),
    ].join('\n');
  }
  const cc=resolveSkillCrowdControl({fighterId:id,skillSlot:slot,moveName:sk.name});
  if (id === 'loki_elbaf' && (slot === 'U_neutral' || slot === 'I_neutral') && sk.range === DRAGON_BREATH[slot].range) {
    const b = breathShape(slot, true);
    return [
      slot === 'U_neutral'
        ? (en ? 'Point the widening stream through enemies for repeated hits.' : 'Hướng luồng hắc diễm qua nhiều địch để gây sát thương liên tục.')
        : (en ? 'Each enemy takes one hit, including enemies entering the flames late.' : 'Mỗi địch trúng một lần, kể cả khi bước vào vùng lửa sau lúc tung chiêu.'),
      (en ? 'Reach ' : 'Tầm ') + b.range + ' m · 5v5 ' + b.length + ' m · ' + b.seconds + 's',
      (en ? 'Width ' : 'Bề rộng ') + b.baseWidth * 2 + ' → ' + b.endWidth * 2 + ' m',
      cc ? '5v5 · ' + controlLabel(cc, en) : '',
    ].filter(Boolean).join('\n');
  }
  const shape=sk.aoeRadius
    ? (en?'Area radius ':'Bán kính vùng ')+sk.aoeRadius+' m'
    : sk.range
      ? (en?'Reach ':'Tầm ')+sk.range+' m'
      : (en?'Close range':'Cự ly gần');
  const hits=(sk.hits??1)>1?(en?`${sk.hits} hits`:`${sk.hits} đòn`):'';
  const effects=[
    sk.burn?(en?'Burns over time':'Thiêu đốt theo thời gian'):'',
    sk.lightning?(en?'Lightning':'Sét'):'',
    sk.hakiLightning?(en?'Haki lightning':'Sét Haki'):'',
    sk.guardBreak?(en?'Breaks guard':'Phá đỡ'):'',
    sk.homing?(en?'Tracks target':'Bám mục tiêu'):'',
    sk.reflectsProjectiles?(en?'Reflects projectiles':'Phản đạn'):'',
    sk.knockback?(en?'Knockback':'Đẩy lùi'):'',
    cc?'5v5 · '+controlLabel(cc,en):'',
  ].filter(Boolean).join(' · ');
  return [
    actionSummary(sk.type,en),
    [shape,hits].filter(Boolean).join(' · '),
    effects,
    id==='robin_bloom' && slot==='U_neutral'?dropGuide(id,en):'',
  ].filter(Boolean).join('\n');
}
