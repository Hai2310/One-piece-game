import * as THREE from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import type { UltimateCast } from '../../shared/ultimateTargeting';
import type { VFXManager } from './VFXManager';
import type { FormSyncProfile } from './FormSyncProfiles';
import { supportArea } from '../../shared/ultimateTechniques';
import { signatures } from '../../shared/heroSignatures';
import { Shape } from './StrikeShapes';
import { strikeColor } from './StrikeEffects';

const {sin,cos,PI}=Math;
const TAU=2*PI;
const point=new THREE.Vector3();
const sky=new THREE.Vector3();

/** What rises around a nova. Everybody else raises jagged Haki lightning in their own colour. */
const crowns:Partial<Record<FighterId,Shape>>={luffy_post_ts:Shape.Star,usopp_sogeking:Shape.Star,ace_flame:Shape.Flame,
  bigmom_soul:Shape.Flame,sengoku_buddha:Shape.Petal,marco_phoenix:Shape.Feather};

/** Seconds a pillar, dome, wide flare or full-size blast needs to fade before the same cast may light another. */
const GLARE_GAP=.35;
const glareAt=new WeakMap<UltimateCast,number>();
/** The first pulse always glares; later ones only after the gap, so quick pulses never stack into a white sheet. */
export function glareFree(cast:UltimateCast,progress:number):boolean {
  const now=progress*cast.spec.windup;
  if(progress>0 && now-(glareAt.get(cast)??-1)<GLARE_GAP)return false;
  glareAt.set(cast,now);
  return true;
}

export function ultimatePulse(fx:VFXManager,id:FighterId,profile:FormSyncProfile,cast:UltimateCast,
  progress:number, ground:number, impact:boolean, form:number) {
  const {origin:o,target:q,spec:s}=cast;
  const dx=q.x-o.x,dz=q.z-o.z;
  const yaw=Math.atan2(dx,dz);
  const len=Math.hypot(dx,dz);
  const line=s.shape==='line'||s.shape==='cone';
  const radius=s.shape==='cone'?s.radius*len/s.range:s.radius;
  const edge=strikeColor(id,profile);
  const core=profile.trailPrimaryHex;
  const low=fx.reducedStrikeFx;
  const ribbons=fx.combos.ribbons;
  fx.ultimateArt.bindFx(fx);
  const at=(x:number,y:number,z:number)=>point.set(q.x+cos(yaw)*x+sin(yaw)*z,ground+y,q.z-sin(yaw)*x+cos(yaw)*z);
  const bolt=(x:number,z:number,height:number)=>{
    const p=at(x,.3,z);
    sky.copy(p).addScalar(.01);
    sky.y+=height;
    fx.spawnSimplexLightningBolt(sky,p,{colorHex:edge,coreHex:0xffffff,segments:14,
      displacement:1.12,width:.34,duration:.34,branches:low?0:2});
  };
  const rays=(n:number,draw:(a:number,i:number)=>void)=>{
    for(let i=0;i<n;i++) draw(yaw+TAU*i/n,i);
  };
  // Spend the seal at the caster, then echo its pattern at the impact point.
  // Pooled ribbons are sampled immediately, once per phase, never per frame.
  if(!low && s.requiredPassiveStacks && (impact || progress===0)){
    const anchor=impact?q:o;
    const size=impact?Math.min(7,radius*.88):2.2;
    const n=s.requiredPassiveStacks;
    rays(n,(a,i)=>ribbons.emit(signatures[id].color,i%2?core:0xfff3bd,.23+.04*i,
      impact?.54:.32,i*.024,(t,out)=>{
        const u=impact?t:1-t;
        let b=a,radial=size*u,h=.24+sin(PI*u);
        switch(id){
          case 'zoro': // Crossing sword crescents
            b+=u*2.45; radial=size*(.94-.53*sin(PI*u)); h+=i*.36; break;
          case 'enel_god': // Forked descending arcs
            b+=.13*sin(u*33+i); radial=size*(.74+.09*sin(u*23)); h+=6*(1-u); break;
          case 'kaido': // Twisted flame crown
            b+=u*1.65; radial=size*(.36+.52*sin(PI*u)); h+=4*u; break;
          case 'lucci_cp0': // Paired hooked claws
            b+=.7*u; radial=size*(.2+.75*u); h+=2.7*(1-u); break;
          case 'katakuri_mochi':
            b+=TAU*u; radial=size*(1-.64*u); h+=u*1.7; break;
          case 'brook_soul':
            b+=u*3; radial=size*(.62+.21*sin(u*9)); h+=3*u; break;
          default: b+=.18*sin(PI*u); h+=2.3*sin(PI*u);
        }
        out.set(anchor.x+cos(b)*radial,ground+h,anchor.z+sin(b)*radial);
      }));
  }
  if(!impact){
    if(progress===0 && !low && !s.requiredPassiveStacks){
      // Keep the safe centre of ring ultimates clear and frame directional attacks.
      const start=s.shape==='ring'?q:o;
      const span=s.shape==='ring'?radius*.77:Math.min(3,radius*.6);
      for(const side of [-1,1]){
        ribbons.emit(signatures[id].color,core,.22,Math.min(.56,s.windup),0,(u,out)=>{
          const angle=yaw+side*(line?2.7-2.44*u:PI*u);
          const height=line?sin(PI*u):s.cc.kind==='airborne'?u*u*3:sin(PI*u)*.55;
          out.set(start.x+sin(angle)*span,ground+.24+height,start.z+cos(angle)*span);
        });
      }
    }
    // Gear 5 already renders the descending fist during windup.
    if(id==='luffy_post_ts' && form===4)return;
    const h=1-progress;
    if (!low && progress===0) {
      const end=new THREE.Vector3(q.x,ground,q.z);
      if(id==='akainu_magma'||(id==='fujitora_gravity' && !line)) fx.spawnMeteorVolcanoRain(end);
      if(id==='kizaru_light') fx.spawnPhotonLaserRain(end);
    }
    switch(s.theme){
      case 'comet': case 'nova': case 'quake':
        if (!line && id!=='kaido' && id!=="fujitora_gravity" && id!=="ace_flame" && id!=="enel_god") {
          const p=at(0,1+14*h*h,0);
          const r=radius*(.14+.26*progress);
          fx.strikes.emit(p,yaw,1,Shape.Shell,edge,0,0,0,0,r,r,r,0,-2*h,0,0,.22);
          if(glareFree(cast,progress)) fx.spawnCrossFlare(p,edge,r*1.8,.2);
        }
        break;
      case 'vortex': case 'prison': case 'bloom':
        rays(low?2:4,a=>ribbons.emit(edge,core,.32,.32,0,(u,out)=>{
          const b=a+progress*3+u*2.3;
          const r=radius*(1-(s.theme==='vortex'?.78:.17)*u);
          out.set(q.x+cos(b)*r,ground+.25+u*(s.theme==='prison'?5:1.6),q.z+sin(b)*r);
        }));
        break;
      case 'bolt': bolt(radius*.45*cos(progress*TAU),radius*.45*sin(progress*TAU),7); break;
      case 'eruption':
        if(glareFree(cast,progress)) fx.spawnEnergyPillar(at(radius*.6*cos(progress*TAU),0,radius*.6*sin(progress*TAU)),edge,.45,4,.26);
        break;
      case 'beam':
        if (id==='kaido' && form>=3) {
          const beamPt = new THREE.Vector3(
            o.x + dx * progress,
            ground + 1.4,
            o.z + dz * progress
          );
          if(glareFree(cast,progress)) fx.spawnFireExplosion(beamPt, 0xff4500, 1.45);
          else { // The blast's own ring and rubble, without its dome and fire sheet.
            fx.spawnShockwave(beamPt, 0xff4500, 1.74, 16.24, .44);
            fx.spawnRockDebris(beamPt, 10, 0xff4500, 1.45);
          }
          fx.spawn3DLightningArcs(beamPt, low ? 3 : 6, 0xa855f7, 1.55);
          const ang = progress * TAU * 2.0;
          const offR = Math.max(2.6, radius * 0.48);
          const rimA = at(cos(ang) * offR, 1.8, sin(ang) * offR).clone();
          const rimB = at(cos(ang + PI) * offR, 1.8, sin(ang + PI) * offR);
          fx.spawnSimplexLightningBolt(rimA, rimB, {
            colorHex: 0xa855f7,
            coreHex: 0xf3e8ff,
            segments: 12,
            displacement: 1.1,
            width: 0.34,
            duration: 0.28,
            branches: low ? 0 : 2,
          });
        }
        break;
    }
    return;
  }

  const r=Math.max(1.4,radius);
  // Anime climax: flash, god rays, layered shock waves, the hero's motif and the aftermath.
  fx.ultimateArt.release(fx,cast,id,form,profile,ground);
  // On rings the centre stays empty, including the initial hit flash.
  const center=at(s.shape==='ring'?r*.72:0,1.5,0);
  fx.strikes.burst(id,profile,center,yaw,1,4,low,'finish');
  fx.spawnCrossFlare(center,edge,Math.min(6,r),.38);
  if (profile.conquerorLightning) fx.spawnHakiLightningBurst(center,low?3:7,0xf31847);
  // Layer the project's signature effects on the shared ground footprint.
  // Some effects retain their coordinates for the duration of the animation.
  if (!low) {
    const end=new THREE.Vector3(q.x,ground,q.z);
    const start=new THREE.Vector3(o.x,ground,o.z);
    switch(id) {
      case 'marco_phoenix': fx.spawnPhoenixWingNova(end,yaw); break;
      case 'zoro': fx.spawnDragonSlashVortex(end,yaw,edge,core); break;
      case 'zoro_pre_ts': fx.spawnHundredSlashFreeze(end,edge); break;
      case 'sanji': fx.spawnIfritPlasmaHelix(end,end,edge,core); break;
      case 'sanji_pre_ts': fx.spawnSpiralFireTunnel(start,yaw,edge); break;
      case 'whitebeard_quake': fx.spawnQuakeAirShatter(end); break;
      case 'law_surgeon': fx.spawnOpeSurgicalRoom(end,yaw); break;
      case 'aokiji_frost': fx.spawnGlacialIceSpikes(end); break;
      case 'garp_fist': fx.spawnGalaxyImpactDome(end); break;
      case 'jinbe_tide': fx.spawnWaterVortexSurge(start,end); break;
      case 'lucci_cp0':
        if(form===0)fx.spawnAirPopRing(end,new THREE.Vector3(sin(yaw),0,cos(yaw)),0x91efff,1.5);
        else if(form===1)fx.spawnShiganCrimsonBlitz(start,end,yaw);
        else rays(6,a=>bolt(cos(a)*r*.74,sin(a)*r*.74,9));
        break;
      case 'roger_king': fx.spawnConquerorSkySplit(start,end,0xef233c); break;
      case 'shanks_crimson': fx.spawnConquerorSkySplit(start,end,0xe11d48); break;
      case 'loki_elbaf':
        if(form===0) fx.spawnRagnirThunderFall(end,0x9c72ff,0xffdd66);
        else if(form===1) fx.spawnLokiYggdrasilSlam(end,r,0xf42a42,0xffb527,true);
        else if(form===2) fx.spawnLokiThunderVortex(end,r,0x7925df,0xffdc47);
        else fx.spawn3DLightningArcs(end,10,0xffd551,r);
        break;
      case 'doflamingo_string': fx.spawnBirdcageThreadStorm(end); break;
      case 'kaido':
        if(s.travel==='spin'){
          rays(7,(a,i)=>ribbons.emit(i%2?0xf31b45:0x8821ec,0xffeaff,.58,.46,i*.015,(u,out)=>{
            const b=a+1.8*u,reach=r*(.32+.67*u);
            out.set(q.x+cos(b)*reach,ground+.4+u*u*2.2,q.z+sin(b)*reach);
          }));
          fx.spawnShockwave(end,0xcc80ff,.6,2*r,.42);
        }
        if(s.motion==='flight'){
          fx.spawnGroundCrater(end,r*.86,0x775499,1.4);
          fx.spawn3DLightningArcs(end,low?4:10,0xb565ff,1.6);
          fx.spawnDirectionalSparks(end,low?9:22,0xffbd85,1.7);
        }
        if (s.theme==='beam') {
          const isFlame = form >= 3;
          fx.spawnFireExplosion(end, isFlame ? 0xff4500 : 0xff500a, isFlame ? Math.max(3.6, r * 0.28) : 2);
          if (isFlame) {
            fx.spawnPlasmaDome(end, 0xff4500, 0xfef08a, 1.8, Math.min(20, r * 1.3), 0.6);
            fx.spawnPlasmaDome(end, 0x9333ea, 0xff5500, 2.0, Math.min(23, r * 1.48), 0.68);
            fx.spawnEnergyPillar(end, 0xff5500, Math.min(8.0, r * 0.52), 26, 0.7);
            fx.spawnShockwave(end, 0xff4500, 1.8, Math.min(24, r * 1.5), 0.55);
            fx.spawnShockwave(end, 0xa855f7, 2.0, Math.min(27, r * 1.72), 0.62);
            fx.spawnGroundCrater(end, Math.min(13.5, r * 0.92), 0xff4500, 3.0);
            fx.spawn3DLightningArcs(end, 12, 0xa855f7, Math.min(2.4, 1.5 + r * 0.06));
            // Corridor fire + purple lightning bolts leaping along the beam path
            const midSegs = low ? 2 : 4;
            for (let m = 1; m <= midSegs; m++) {
              const u = m / (midSegs + 1);
              const mx = o.x + dx * u;
              const mz = o.z + dz * u;
              const segPos = new THREE.Vector3(mx, ground + 1.6, mz);
              fx.spawnFireExplosion(segPos, u % 0.5 < 0.25 ? 0xff4500 : 0xf97316, 1.85);
              fx.spawn3DLightningArcs(segPos, 5, m % 2 === 0 ? 0xc084fc : 0xa855f7, 1.65);
            }
            // Perimeter ring of vivid purple lightning bolts surrounding the blazing flames
            rays(low ? 4 : 8, (a, i) => {
              const p1 = at(cos(a) * r * 0.76, 0.5, sin(a) * r * 0.76).clone();
              const p2 = at(cos(a + 0.85) * r * 1.05, 11.5 + (i % 2) * 5.0, sin(a + 0.85) * r * 1.05);
              fx.spawnSimplexLightningBolt(p1, p2, {
                colorHex: i % 2 === 0 ? 0xa855f7 : 0xc084fc,
                coreHex: 0xf3e8ff,
                segments: 14,
                displacement: 1.35,
                width: 0.42,
                duration: 0.42,
                branches: low ? 1 : 2,
              });
            });
          }
        }
        break;
      case 'luffy_post_ts': case 'luffy':
        if (id==='luffy_post_ts' && form===0) {
          fx.spawnFireExplosion(end,0xff540b,1.35);
          fx.spawnHakiLightningBurst(end,8,0xeb1428);
        }
        if(s.theme==='barrage') fx.spawnKongOrganShockwaves(start,yaw,edge);
        break;
      case 'ace_flame': if (s.shape!=='ring') fx.spawnFireExplosion(end,edge,1.7); break;
    }
  }
  if (line) {
    if (s.theme==='tide') fx.spawnWaterSplash(at(0,.35,0));
  } else {
    if (s.shape!=='ring') fx.spawnShockwave(at(0,.15,0),edge,.4,r*1.88,.52);
    // The silhouette communicates the effect. Leave the inner safe zone of rings clear.
    const support=supportArea(s);
    const segments=low?2:s.theme==='bolt'?5:support?6:4;
    const lift=Math.min(4,r*.48);
    rays(segments,(a,i)=>{
      const tint=support?0x81ffd3:signatures[id].color;
      const direction=i%2===0?1:-1;
      ribbons.emit(edge,i%2?tint:core,low?.29:.41,.59,.024*i,(t,out)=>{
        const arch=sin(PI*t);
        let b=a+t*.94*TAU/segments,radial=r*.96,y=.18;
        if(support){
          // Petals bloom from the perimeter, folding back towards allies.
          b=a+.25*sin(TAU*t);
          radial=r*(.61+.37*arch);
          y+=lift*arch*(.45+.55*t);
        }else if(s.theme==='vortex'||s.cc.kind==='pull'){
          b=a+2.6*t; radial=r*(1-.45*t); y+=lift*t*t;
        }else if(s.cc.kind==='airborne'){
          b=a+1.6*t; radial=r*(.76+.21*arch); y+=lift*t*1.35;
        }else if(s.cc.kind==='root'||s.theme==='prison'){
          b=a+direction*.64*t; radial=r*(.93-.28*t*t); y+=lift*t;
        }else if(s.cc.kind==='silence'){
          y+=lift*(.12+.14*cos(t*TAU*2));
        }else if(s.theme==='bolt'||s.cc.kind==='stun'){
          radial+=r*.055*sin(39*t+i)*arch;
          y+=lift*arch*(.31+.17*sin(t*27+i));
        }else{
          y+=lift*arch*.55;
        }
        out.set(q.x+cos(b)*radial,ground+y,q.z+sin(b)*radial);
      });
      if(!low && (support || s.cc.kind==='silence')){
        ribbons.emit(tint,0xfff6cc,.19,.68,.065+.018*i,(u,out)=>{
          const b=a-u*.92*TAU/segments;
          const radius=r*(.86+.055*cos(TAU*u));
          out.set(q.x+cos(b)*radius,ground+.26+lift*.18*sin(PI*u),q.z+sin(b)*radius);
        });
      }
    });
  }
  switch (s.theme) {
    case 'comet': case 'quake':
      fx.spawnGroundCrater(at(0,.08,0),r,edge,.94);
      fx.spawnRockDebris(at(0,.18,0),low?5:12,core,1.45);
      rays(low?4:8,(a,i)=>ribbons.emit(edge,core,.38,.54,i*.008,(u,out)=>{
        const b=a+.065*sin(27*u+a);
        out.set(q.x+u*r*cos(b),ground+.19+u*u*1.45,q.z+u*r*sin(b));
      }));
      break;
    case 'bolt': case 'beam':
      if(!line || s.theme==='bolt') rays(low?3:7,(a,i)=>bolt(i?r*.64*cos(a):0,i?r*.64*sin(a):0,17));
      if(!line) fx.spawnEnergyPillar(at(0,0,0),edge,1.6,22,.54);
      break;
    case 'bloom': case 'prison': case 'eruption': case 'nova':
      if (s.theme==='nova') fx.spawnPlasmaDome(at(0,0,0),edge,core,.5,r,.64);
      rays(low?5:10,(a,i)=>{
        const x=cos(a)*r*.78,z=sin(a)*r*.78;
        const p=line?at(x,.12,Math.min(0,z)):at(x,.12,z);
        const shape=s.theme==='bloom'?Shape.Petal:s.theme==='eruption'?Shape.Flame:
          id==='marco_phoenix'?Shape.Feather:id==='law_surgeon'?Shape.Crescent:
          id==='boa_empress'?Shape.Heart:id==='doflamingo_string'||id==='enel_god'?Shape.Bolt:
          s.theme==='nova'?crowns[id]??Shape.Bolt:Shape.Shard;
        const curved=shape===Shape.Crescent,bolt=shape===Shape.Bolt,star=shape===Shape.Star;
        fx.strikes.emit(p,yaw+a,1,shape,i%2?edge:core,0,star?.9:0,0,curved?.95:.28,
          curved?3:bolt?.6:star?.7:.86,curved?.32:bolt?2.6+1.6*(i%2):star?.7:3.6+2.6*(i%2),bolt?.13:star?.14:.61,0,star?2.4:1,0,.021*i,.58);
      });
      break;
    case 'vortex':
      rays(low?3:5,(a,i)=>ribbons.emit(edge,id==='blackbeard_dark'?0x381466:core,.82,.63,.02*i,(u,out)=>{
        const b=a+u*TAU, rr=r*(1-u*(s.shape==='ring'?.54:1));
        out.set(q.x+rr*cos(b),ground+.18+u*u*3,q.z+rr*sin(b));
      }));
      break;
    case 'barrage':
      rays(low?4:8,(a,i)=>fx.strikes.burst(id,profile,at(cos(a)*r*.57,1.6+sin(a),-i*.44),yaw,i%2?1:-1,1,true,'hit'));
      break;
  }
}
