import { StrikeSurface } from './StrikeSurface';
import * as THREE from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import { clubSpinYaw, ultimateTravel, channelDuration, ultimateBeat, type UltimateCast } from '../../shared/ultimateTargeting';
import type { FollowUpSpec } from '../../shared/followUps';
import type { FormSyncProfile } from './FormSyncProfiles';
import { strikeColor } from './StrikeEffects';
import type { VFXManager } from './VFXManager';
import { Simmer } from './vfx/anime/heroMoves';
import { UltFx, resetUltState, type UltCastState } from './vfx/ultThemes';

const {sin,cos,PI,sqrt,max,min}=Math;
const tau=2*PI;
const unit=(v:number)=>max(0,min(1,v));
class Surface extends StrikeSurface implements UltCastState {
  ultCast?:UltimateCast;
  ultLast=0;
  ultAcc=0;
  ultAcc2=0;
  ultBeat=-1;
  draw(cast:UltimateCast,id:FighterId,form:number,profile:FormSyncProfile,
    ground:number,time:number,source:THREE.Vector3,low:boolean,tip?:THREE.Object3D){
    this.idle=this.n=this.k=0;
    const {origin:o,target:q,spec:s}=cast;
    const length=Math.hypot(q.x-o.x,q.z-o.z),yaw=Math.atan2(q.x-o.x,q.z-o.z);
    this.mesh.matrixAutoUpdate=true;
    this.mesh.position.set(o.x,ground,o.z);
    this.mesh.rotation.y=yaw;
    const x0=cos(yaw)*(source.x-o.x)-sin(yaw)*(source.z-o.z);
    const z0=sin(yaw)*(source.x-o.x)+cos(yaw)*(source.z-o.z),y0=source.y-ground;
    const p=unit(time/s.windup),tail=max(0,time-s.windup-channelDuration(s));
    const t=THREE.MathUtils.smoothstep(p,.28,1),front=length*t;
    const r=max(1.2,s.radius*(s.shape==='cone'?length/s.range:1));
    const color=strikeColor(id,profile),gold=0xffb01e,white=0xfffdeb;
    const steps=low?16:32;
    const ball=(x:number,y:number,z:number,radius:number,c:number,rim:number,stretch=1)=>{
      this.grid(low?12:26,12,(u,v)=>{
        const a=tau*u,b=PI*v;
        const flicker=id==='kaido'||id==='ace_flame'?1+.092*sin(7*a+time*19+5*b)+.05*cos(b*13+time*14):1;
        const rad=radius*sin(b)*flicker;
        this.vertex(x+cos(a)*rad,y+cos(b)*radius,z+sin(a)*rad*stretch,v<.3?rim:c,.95);
      });
    };
    // Curved blade with a dark trailing edge, saturated body and hot cutting edge.
    const cut=(a:number,w:number,y:number,z:number,c:number,depth:number,offset=0)=>{
      this.grid(steps,5,(u,v,j)=>{
        const x=2*u-1,arc=1-x*x,h=w*.17*arc*(v-.5);
        const bend=depth*.43*(1-v)*arc;
        this.vertex(cos(a)*x*w-sin(a)*h+offset,y+sin(a)*x*w+cos(a)*h,
          z-depth*x*x-bend,j===0?0x190c36:j>=4?white:c,
          min(1,arc*7)*(j===0?0:j===5?.52:j===1?.48:.97));
      });
    };
    const band=(x:number,y:number,z:number,size:number,a:number,c:number,tilt=0)=>{
      this.grid(steps,2,(u,v,j)=>{
        const b=u*tau+a,rr=size*(.86+.14*v+.045*sin(3*b+a));
        this.vertex(x+cos(b)*rr,y+sin(b)*rr*cos(tilt),z+sin(b)*rr*sin(tilt),
          j===1?white:c,j===1?.93:.26);
      });
    };
    const breath=s.theme==='beam' && (s.shape==='line'||s.shape==='cone');
    const dragon=id==='kaido';
    const storm=id==='loki_elbaf' && form===3;
    // A stepped, travelling fracture with a white filament and coloured falloff.
    const arc=(seed:number,shade:number,width:number,path:(u:number,jitter:number,v:number,c:number,alpha:number)=>void)=>{
      this.grid(low?18:36,4,(u,v,j)=>{
        const phase=seed*36+Math.floor(time*16)*4.73;
        const noise=(.56*sin(u*331+phase)+.44*sin(u*96+phase*3)+.32*sin(u*37-phase))*sin(PI*u);
        path(u,noise,(v-.5)*width,j===2?white:shade,j===0||j===4?0:1);
      });
    };
    if(breath){
      const hot=storm?0x5111bb:dragon?0xff4508:id==='bigmom_soul'?0xff408d:color;
      const glow=dragon?gold:id==='loki_elbaf'?0xba76ff:0xffee82;
      const size=storm||dragon?r*.95:min(4,r*.94);
      const charge=min(3,size)*(.2+.47*unit(p*3))*(1+.06*sin(44*time));
      const streams=id==='franky_cyborg' && form===1?2:1;
      for(let k=0;k<streams;k++){
        const start=streams===2?(k?1:-1)*1.35:x0;
        ball(start,y0,z0,charge*.74/streams,glow,white);
        band(start,y0,z0,charge*1.35/streams,time*7,hot,.48);
        if(!t)continue;
        const radius=(u:number)=>size*(.21+.55*(dragon||storm?THREE.MathUtils.smoothstep(u,0,.24):u)+.055*sin(u*34-time*35))/streams;
        const end=length+(z0-length)*(1-t);
        // Tapered plume, rippling along both its length and circumference.
        for(let layer=0;layer<3;layer++)this.grid(steps*2,low?10:18,(u,v)=>{
          const a=tau*v,b=a*5+20*u-time*24;
          const rr=radius(u)*(.58+layer*.32)*(1+.13*sin(b)+.09*sin(3*a-u*34+time*39));
          this.vertex(start*(1-u*t*(streams===2?.05:.96))+cos(a)*rr,y0+(1.55-y0)*u*t+sin(a)*rr,
            z0+(end-z0)*u,layer===0?white:layer===1?glow:hot,
            layer===0?1:layer===1?.56:.25+.19*sin(b));
        });
        for(let i=0;i<(low?4:9);i++)this.grid(steps,2,(u,v,j)=>{
          const a=i*2.4+u*(5+i%4)-time*9+v*.66;
          const rr=radius(u)*(1.22+.23*sin(15*u+i+time*17));
          this.vertex(start*(1-u*t*(streams===2?.05:.96))+cos(a)*rr,y0+(1.55-y0)*u*t+sin(a)*rr,z0+(end-z0)*u,
            i%3?hot:glow,j===1?.92:0);
        });
        if (s.channel) for(let i=0;i<3;i++){
          const u=((time/s.channel.interval+i)%3)/3;
          band(start*(1-u*t),y0+(1.55-y0)*u*t,z0+(end-z0)*u,radius(u)*1.24,time*8+i,glow,.55);
        }
        if(storm){
          for(let i=0;i<(low?4:9);i++)arc(i,i%3===0?0x8ddfff:0xffb41c,i%3===0?.94:.62,(u,j,v,c,alpha)=>{
            const a=i*2.4+u*5-time*3.4;
            const rr=radius(u)*(1.32+.16*sin(19*u+i))+j*1.58+v;
            this.vertex(start*(1-u*t)+cos(a)*rr,y0+(1.55-y0)*u*t+sin(a)*rr,z0+(end-z0)*u+v*.6,c,alpha);
          });
        }
        if(dragon)for(let i=0;i<(low?10:form===3?20:26);i++)this.grid(10,2,(u,v,j)=>{
          const a=i*2.4+v*.32+u*.43;
          const d=(i*.618+time*1.45)%1;
          const rr=radius(d)*(1.02+u*(.49+.32*sin(i))+v*.22);
          this.vertex(start*(1-d*t)+rr*cos(a),y0+(1.55-y0)*d*t+rr*sin(a)+u*u,
            z0+(end-z0)*d-u*(2+sin(i)),j===1?gold:hot,(1-u)*(j===1?1:.28));
        });
        if(storm){
          const y=y0+(1.55-y0)*t;
          for(let k=0;k<3;k++)band(start*(1-t),y,end,size*t*(.76+.11*k),time*6+k,k===1?gold:0xb498ff,.24*k);
          ball(start*(1-t),y,end,size*t*.63,0xffe58f,white,.48);
        }else ball(start*(1-t*(streams===2?.05:.96)),y0+(1.55-y0)*t,end,size*(.36+.47*t)/streams,glow,white,1.08);
        if(dragon && form===3){
          // Draw after the translucent plume. Lightning follows its widening silhouette.
          const pulse=.5+.5*cos(time*tau/(s.channel?.interval??.3));
          const tick=time*12,frame=Math.floor(tick);
          const shift=THREE.MathUtils.smoothstep(tick-frame,.64,1);
          const noise=(u:number,i:number,f:number)=>.57*sin(u*117+i+f*3)+.39*cos(u*58-i*11+f*7);
          const count=low?2:4;
          for(let i=0;i<count;i++){
            const side=i%2?1:-1;
            const angle=(u:number)=>.25+.16*sin(9*u-time*4+i)+(i>=2?.58+.16*sin(time*3+u*8):0);
            const reach=(u:number)=>radius(u)*(1.43+.11*sin(17*u-time*8+i))+
              size*.12*THREE.MathUtils.lerp(noise(u,i,frame),noise(u,i,frame+1),shift);
            const write=(u:number,offset:number,j:number,width:number)=>{
              const a=angle(u),rad=reach(u)+offset,spread=(j-3)*width;
              const c=j===3?0xffebff:j===2||j===4?0xb248ff:j===1||j===5?0x400478:0x790aff;
              this.vertex(start*(1-u*t)+side*(cos(a)*rad+spread),y0+(1.55-y0)*u*t+sin(a)*rad+spread*.32,
                z0+(end-z0)*u,c,j===0||j===6?0:j===1||j===5?-.82:-1);
            };
            this.grid(low?22:36,6,(u,v,j)=>write(u,0,j,size*(.022+.012*pulse)*(.35+.65*sin(PI*u))));
            if(!low){
              const root=(9+5*i)/36;
              this.grid(9,6,(u,v,j)=>write(root+u*.18,size*u*(.26+.08*sin(19*u+i)),j,size*.021*(1-u)));
            }
          }
          // Broken lightning crown at the leading edge.
          this.grid(low?18:34,6,(u,v,j)=>{
            const a=u*tau,rad=size*(.98+.07*sin(a*9+time*8)+.05*cos(a*14-time*10)+.018*(j-3))*t;
            this.vertex(start*(1-t)+cos(a)*rad,y0+(1.55-y0)*t+sin(a)*rad,end+size*(.16*sin(a*3+time*5)+.09*cos(a*13-time*8)+.015*(j-3)),
              j===3?0xffedff:j===2||j===4?0xc156ff:0x460581,j===0||j===6?0:-.94);
          });
        }
      }
    }else if(id==='loki_elbaf' && form===0){
      // Tree of thunder: roots converge on an illuminated central trunk.
      band(0,.16,length,r*p,time*3,gold,PI*.5);
      for(let i=0;i<7;i++)arc(i,i===0?gold:0x905aff,i===0?1.54:.77,(u,j,v,c,alpha)=>{
        const a=i*2.4,branch=i===0?0:r*THREE.MathUtils.smoothstep(u,.3,1);
        this.vertex(cos(a)*branch+j*.78+v,14*(1-u*t),length+sin(a)*branch+j*1.15+v*1.55,c,alpha);
      });
      for(let i=0;i<2;i++)band(0,14*(1-t)+.85,length,(1.1+i*.48)*p,time*5,gold,i*1.3);
      ball(0,14*(1-t)+.85,length,.24+.76*p,white,gold);
    }else if(id==='loki_elbaf' && form===1){
      const travel=THREE.MathUtils.smoothstep(p,.42,1);
      for(const side of [-1,1]){
        cut(side*.34,r,1.8,length*travel,0xe31736,3.4);
        for(let i=0;i<3;i++)arc(i,0xff5216,.92,(u,j,v,c,alpha)=>{
          this.vertex(side*(.6+r*(i+.5)/3+j*.88+v),.36+v*.67,length*u*travel,c,alpha);
        });
      }
    }else if(id==='loki_elbaf' && form===2){
      // Twin sets of claw blades close into a vortex at the target.
      for(const side of [-1,1])for(let i=0;i<3;i++)this.grid(steps,4,(u,v,j)=>{
        const reach=.1+.9*u, curl=sin(PI*u), spread=r*reach;
        const pos=spread*(1-.65*t+.24*curl-i*.15);
        this.vertex(side*(pos+curl*(v-.5)*2.4),.35+i*1.6+curl*(2.6+4*(1-t))+v*.72,
          length*reach*t-2.4*curl*v,j===2?white:j===1?gold:0x6714c2,j===0||j===4?0:.98);
      });
      band(0,2,length*t,r*.29,time*8,gold);
      ball(0,2,length*t,r*.18*p,0x260a4b,0xfcaa15);
    }else if(id==='luffy_post_ts' && form===0){
      // Use the hand frame during wind-up, release and recoil, including wrist roll.
      if(tip){
        tip.updateWorldMatrix(true,false);
        this.mesh.matrixAutoUpdate=false;
        this.mesh.matrix.copy(tip.matrixWorld);
        this.mesh.matrixWorldNeedsUpdate=true;
        const ignite=THREE.MathUtils.smoothstep(p,.26,.78);
        for(let i=0;i<(low?8:18);i++)this.grid(22,4,(u,v,j)=>{
          const phase=time*13+i*2.4;
          const a=i*2.4+time*4+u*2.3+.18*sin(phase+u*9)+(v-.5)*(.8-.65*u);
          const rr=.206+.035*sin(phase+u*7)+.058*sin(PI*u)+.027*v;
          const z=.123-u*(.46+.22*ignite+.14*sin(phase))+.035*sin(phase+u*8);
          this.vertex(cos(a)*rr,sin(a)*rr*.86+u*u*.09,z,
            j===2?0xffed67:j===1?gold:0xff1400,ignite*(1-u*u)*(j===0||j===4?0:j===2?.98:.69));
        });
        for(let i=0;i<(low?10:32);i++)this.grid(2,2,(u,v,j)=>{
          const d=(i*.618+time*(1.6+i%4*.23))%1,a=i*2.4+d;
          const rr=.205+.18*d+.015*v;
          this.vertex(cos(a)*rr,sin(a)*rr+.13*d*d,.12-d*.83-u*.09,
            white,ignite*(1-d)*(j===1?1:0));
        });
      }
    }else if(id==='roger_king'){
      const sweep=THREE.MathUtils.smoothstep(p,.1,1);
      const a=(form?.58:-.39)+(1-sweep)*1.52;
      const w=r*(.15+.85*sweep),z=length*sweep;
      // Black spine, blood-red body, a thin incandescent edge and red corona.
      const palette=[0x720014,0x160006,0x080005,0x7b000d,0xbb0016,0xea001d,0xff303b,0xff001a,0xb00018];
      this.grid(steps*2,8,(u,v,j)=>{
        const x=u*2-1,bow=1-x*x,h=w*.29*bow*(v-.5);
        this.vertex(cos(a)*x*w-sin(a)*h,1.9+sin(a)*x*w+cos(a)*h,
          z-w*(x*x+.55*bow*(1-v)),palette[j],min(1,bow*9)*(j===0||j===8?0:j===7?.38:1));
      });
      for(let i=0;i<(low?3:7);i++){
        const x=(i%2?1:-1)*(.2+.11*i);
        const side=i%2?1:-1;
        this.grid(low?7:12,4,(u,v,j)=>{
          const noise=sin(64*u+9*i+Math.floor(time*12))*sin(PI*u);
          const along=x*(1+.38*u)*w;
          const h=side*w*(.42*u+.085*noise);
          const width=(v-.5)*w*.069*(1-u);
          this.vertex(cos(a)*along-sin(a)*h,1.9+sin(a)*along+cos(a)*h,
            z-w*(.18+.73*x*x+.35*u+.128*noise)+width,
            j===2?0xff132e:0x170004,j===0||j===4?0:1-u*u);
        });
      }
    }else if(id==='lucci_cp0'){
      if(form===0){
        for(let i=-1;i<=1;i++){
          const d=unit(t-.07*Math.abs(i));
          cut(i*.19,r*d*.48,1.4+i*.42,length*d,0x76deff,r*d*.27,i*r*d*.52);
        }
      }else if(form===1){
        for(const side of [-1,1])for(let j=0;j<3;j++){
          const d=unit(z0/max(.4,length)-j*.045);
          cut(side*(.83-.46*d),r*.68,1.8+j*.35,length*d,0xffad28,2.2,side*r*(.65-.41*d));
        }
      }else{
        const beat=unit((time-s.windup)/.6);
        for(let i=0;i<4;i++){
          const d=unit((time-s.windup-i*.2+.08)/.26);
          if(d>0&&d<1)band(0,.32,0,r*d,time*5+i,i===3?white:0xb342ff,PI/2);
        }
        for(let i=0;i<7;i++){
          const a=i*tau/7+time*3,w=r*(.28+.49*sin(p*PI)+.24*beat);
          cut(a,1.8,1+y0*.65+sin(a),sin(a)*w,i%2?0xdf1667:0x57149f,1.6,cos(a)*w);
        }
      }
    }else if(id.startsWith('zoro')||id.startsWith('brook')||s.theme==='blade' && id!=='doflamingo_string'){
      const asura=id==='zoro'&&form===1||id==='zoro_pre_ts'&&form===2;
      const count=asura?9:id.startsWith('zoro')?3:id.startsWith('brook')?2:1;
      for(let i=0;i<count;i++){
        const group=Math.floor(i/3),side=i%3-1;
        const phase=THREE.MathUtils.smoothstep(p,.14+group*.16,.84+group*.08);
        const w=(.12+.88*phase)*r*(asura?.76:1.14);
        const a=asura?group*PI/3-.94+side*.095+(1-phase)*1.6:
          count===1?-.47+(1-phase)*1.9:side*.94+form*.25+(1-phase)*1.32;
        const c=asura?[0xbf48ff,0x41ffd2,0x9922ff][group]:id==='zoro'&&form===2?0x48ff86:color;
        cut(a,w,1.8+(asura?side*.7:0),length*phase+side*.62-group*.4,c,w*1.12,asura?side*.45:0);
      }
    }else if(id==='blackbeard_dark'||id==='smoker_white'||id==='jinbe_tide' && form===0||id==='nami_pre_ts'&&!form){
      const dark=id==='blackbeard_dark';
      if(dark)ball(0,1.3,length,r*.4*p,0x080315,0x300c57);
      for(let i=0;i<5;i++)this.grid(steps*2,3,(u,v,j)=>{
        const a=i*tau/5+u*7+time*(dark?-6:6),rr=r*(.24+p*.76)*(1-u*(s.shape==='ring'?.35:.84)+.11*v);
        const d=s.shape==='cone'?1-u:1;
        this.vertex(cos(a)*rr*d,.15+(dark?2*u:7*u*u)+v*1.4,s.shape==='cone'?length*d:length+sin(a)*rr,
          j===3?white:dark?0x5f16bf:color,j===0?0:.8);
      });
    }else if(id==='doflamingo_string'||id==='magellan_venom'||id.startsWith('robin')){
      const cage=s.shape==='ring',hydra=id==='magellan_venom',hands=id.startsWith('robin');
      const count=hydra?3:hands?6:form===0?5:16;
      for(let i=0;i<count;i++){
        const a=tau*i/count,side=2*i/(count-1)-1;
        const palm=(u:number)=>r*(1-.72*u*u)*p;
        this.grid(steps,hydra||hands?8:3,(u,v)=>{
          const b=v*tau,rr=hydra?.72:hands?.52:.105;
          const x=cage||hands?cos(a)*palm(u):side*r*u*t+sin(u*7+a)*2*sin(PI*u);
          const y=cage||hands?sin(u*1.48)*r*p:1.2+(hydra?4:2)*sin(u*PI)+u*sin(a);
          this.vertex(x+rr*cos(b),y+rr*sin(b),cage||hands?length+sin(a)*palm(u)+rr*sin(b):front*u,
            v<.3?white:color,.86);
        });
        if(hydra)ball(side*r*t,1.2+sin(a),front,1.1,color,0xe7a6ff,1.6);
        if(hands)for(let j=-2;j<=2;j++){
          const x=cos(a)*palm(1),z=length+sin(a)*palm(1);
          ball(x+j*.22*sin(a),r*p+.1,z-j*.22*cos(a),.16,color,white,2.7);
        }
      }
    }else if(id==='marco_phoenix'||id==='usopp_sogeking'){
      const flight=id==='marco_phoenix';
      const y=flight?y0:2+sin(PI*p)*4,z=flight?z0:front;
      for(const side of [-1,1])for(let i=0;i<9;i++)this.grid(16,3,(u,v,j)=>{
        const span=r*(.4+i*.078)*p;
        this.vertex(side*span*u,y+span*u*(sin(9*time)*.42+u*.53)+sin(PI*u)*v,
          z-u*(9-i)*.73+sin(PI*u)*v*1.4,j===2?white:flight?0x08dafa:0xff690d,j===0?0:.86);
      });
    }else if(id==='boa_empress'){
      for(let i=-2;i<=2;i++)this.grid(48,2,(u,v,j)=>{
        const a=u*tau,rr=r*(.18+.035*v)*p;
        this.vertex(front*i*r*.36/max(1,length)+rr*sin(a)**3,
          2+rr*(13*cos(a)-5*cos(a*2)-2*cos(a*3)-cos(a*4))/16,front-Math.abs(i)*.52,
          j===1?white:0xff2688,j===1?1:.5);
      });
    }else if(id==='aokiji_frost'){
      for(let i=0;i<28;i++)this.grid(6,2,(u,v)=>{
        const a=i*2.4,d=(i+1)/28,h=(3+3*sin(i*8)**2)*unit((p-d*.72)*4);
        const cone=s.shape==='cone',rr=v===1?0:.85;
        this.vertex(r*d*cos(a)+rr*cos(u*tau),h*v,(cone?length*d:length+r*d*sin(a))+rr*sin(u*tau)+v*1.3,
          v===1?white:u<.5?0x14afff:0x8dfcff,.86);
      });
    }else if(s.theme==='bolt'){
      const cx=s.shape==='line'?front:length;
      const height=6.5+r*.28;
      for(let i=0;i<9;i++){
        const a=i*tau/9;
        ball(cos(a)*r*.55,height+sin(i*7)*.63,cx+sin(a)*r*.44,
          (.2+.8*p)*r*.38,0x27304d,color,1.25);
      }
      for(let i=0;i<5;i++)this.grid(14,2,(u,v,j)=>{
        const a=i*2.4+Math.floor(time*14);
        const bend=sin(a+u*40)*.44+sin(a*2+u*29)*.3;
        this.vertex(cos(a)*r*.68*u+bend+(v-.5)*.38,height*(1-u),cx+sin(a)*r*.68*u-bend,
          j===1?white:color,j===1?1:.18);
      });
    }else if(id==='law_surgeon'){
      // Surgical dome and a long pointed blade descending into the selected spot.
      for(let i=0;i<6;i++)band(0,.1,length,r*p,time+i,color,i*PI/6);
      const h=11*(1-t);
      this.grid(4,3,(u,v)=>{
        const w=v===0?0:v===1?.15:.65;
        this.vertex(cos(tau*u)*w,h+v*12,length+sin(tau*u)*w,u<.5?white:color,.92);
      });
      cut(.08,2.3,h+10,length,color,.44);
    }else if(id==='kizaru_light'||id==='akainu_magma'){
      const magma=id==='akainu_magma',soar=s.travel==='soar';
      if(soar){
        // The road of light behind the flash: it thins out from the start once he is there.
        const road=min(1,p*5)*(1-THREE.MathUtils.smoothstep(time,s.windup*.8,s.windup+.34));
        if(road>0)for(let k=0;k<(low?1:5);k++)this.grid(steps,2,(u,v,j)=>{
          const a=k*2.4+u*5-time*7,off=k?.62*sin(PI*u):0;
          this.vertex(x0*u+cos(a)*off+(v-.5)*(k?.16:1.5)*(.2+.8*u),1.2+(y0-1.2)*u+sin(a)*off,z0*u,
            j===1?white:gold,road*u*(j===1?1:k?.2:.34));
        });
        // While he hangs in the air a disc of light turns behind him, one blade per ray still to come.
        const up=THREE.MathUtils.smoothstep(p,.5,.95)*(1-THREE.MathUtils.smoothstep(time,s.windup+channelDuration(s)*.82,s.windup+channelDuration(s)));
        if(up>0){
          band(x0,y0+.5,z0-.7,1.9*up,time*2.4,gold);
          band(x0,y0+.5,z0-.7,1.35*up,-time*3.6,gold);
          const blades=low?6:12;
          for(let i=0;i<blades;i++)this.grid(6,2,(u,v,j)=>{
            const a=i*tau/blades+time*.9,w=(v-.5)*.34*(1-u),rr=(1.75+u*(i%2?1.2:2.1))*up;
            this.vertex(x0+cos(a)*rr-sin(a)*w,y0+.5+sin(a)*rr+cos(a)*w,z0-.7,j===1?white:gold,(j===1?.95:.3)*(1-u*.8));
          });
        }
      }
      for(let i=0;i<(magma?9:16);i++){
        const cycle=(time-s.windup)/(s.channel?.interval??.3)-i*.14;
        const wave=max(0,Math.ceil(cycle/2));
        const a=i*2.4+wave*1.6;
        const h=14*unit(wave ? wave-cycle*.5 : soar ? (1-p)*4.4+i*.03 : 1-p*1.45+i*.03);
        const depth=s.shape==='cone'?.24+.76*i/16:1;
        const x=r*.85*cos(a)*sqrt(i/16)*depth+h*.22,z=s.shape==='cone'?length*depth:length+r*.82*sin(a);
        if(magma)ball(x,h,z,1.2,0x611807,0xff6304);
        else if(soar){
          if(h>=14)continue;
          // Every ray leaves his hands and falls on its own mark, with a short tail.
          const k=1-h/14,gx=r*.85*cos(a)*sqrt(i/16);
          this.grid(8,2,(u,v,j)=>{
            const d=max(0,k-u*.34),w=(v-.5)*(.5+.3*k)*(1-u);
            this.vertex(x0+(gx-x0)*d+w,y0+(.2-y0)*d,z0+(z-z0)*d+w*.4,j===1?white:gold,(j===1?1:.42)*(1-u));
          });
          cut(0,.7,y0+(.2-y0)*k,z0+(z-z0)*k,gold,.3,x0+(gx-x0)*k);
          cut(PI/2,1.1,y0+(.2-y0)*k,z0+(z-z0)*k,gold,.3,x0+(gx-x0)*k);
        }else{
          cut(0,.87,h,z,gold,.32,x);
          cut(PI/2,1.48,h,z,gold,.32,x);
        }
      }
    }else if(id==='whitebeard_quake' && s.theme==='quake'){
      for(let i=0;i<13;i++)this.grid(12,2,(u,v,j)=>{
        const a=i*tau/13+.09*sin(i*3+u*17);
        this.vertex(cos(a)*r*u*p+(v-.5)*.27,2+sin(a)*r*u*p+(v-.5)*.18,
          (s.shape==='cone'?front:length)-u*u*2,j===1?white:0x7cdcff,1-u*.65);
      });
    }else if(dragon && s.motion==='flight'){
      if(s.travel==='spin'){
        // Anchor the head of each crescent to the actual club tip in cast space.
        const body=ultimateTravel(cast,p);
        const centerZ=Math.hypot(body.x-o.x,body.z-o.z);
        const tipAngle=Math.atan2(x0,z0-centerZ);
        const reach=max(.5,Math.hypot(x0,z0-centerZ));
        const span=min(clubSpinYaw(p),PI*1.48);
        for(let i=0;i<(low?1:3);i++)this.grid(steps,5,(u,v,j)=>{
          const a=tipAngle-span*u;
          const w=reach*(1-.13*i-.27*u)+(.5-v)*(.35+sin(PI*u))*(i?.44:1);
          this.vertex(sin(a)*w,y0+u*(.75+i*.65)+.35*sin(PI*u*2),centerZ+cos(a)*w,
            j===2?white:j===1?0x29082c:i===1?0xff2545:0xaf4bff,
            j===0||j===5?0:(1-u)*min(1,span)*.91);
        });
        if(p>=1){
          const wave=unit(tail/.29);
          for(let i=0;i<(low?1:3);i++)arc(i, i===1?0xff2146:0x9826ff,.65,(u,j,v,c,alpha)=>{
            const a=u*tau+i*2.1+wave*1.8;
            const d=r*(.52+.45*wave-.1*i)+j*.64+v;
            this.vertex(cos(a)*d,.46+i*.53+j*.38,length+sin(a)*d,c,alpha);
          });
        }
      }
      const sweep=THREE.MathUtils.smoothstep(p,.54,1);
      for(let i=0;i<(low?2:5);i++){
        arc(i,i%2?0x6732f0:0xe52858,.26,(u,j,v,c,alpha)=>{
          const a=i*2.4+u*6+time*9;
          const d=.36+j*.44+v;
          this.vertex(x0+cos(a)*d, y0+u*(1.8+2.6*sweep)+sin(a)*d,
            z0-u*(1.5+2*sweep)+v,c,alpha*(1-u));
        });
      }
    }else if(id==='garp_fist'||id==='sengoku_buddha'){
      const x=s.motion==='cast'?0:x0,y=s.motion==='cast'?2:y0,z=s.motion==='cast'?front:z0;
      const size=min(3.4,r*.43)*p;
      for(let i=0;i<7;i++)band(x,y,z,size*(1+.15*sin(time*18+i)),i+time*4,color,i*.44+time*2);
      if(id==='garp_fist')for(let i=0;i<16;i++){
        const a=i*2.4+p*6,d=size*(1+i/14);
        ball(x+d*cos(a),y+sin(a)*d*.47,z+d*sin(a),.13,white,color);
      }
    }else if(s.theme==='tide'){
      for(let i=0;i<3;i++)this.grid(steps,12,(u,v)=>{
        const x=u*2-1,b=v*PI*1.27,h=(2.5+i*1.35+sin(14*u+time*8))*t;
        this.vertex(x*r*t,h*(1-cos(b))*.52,front-i*1.7-sin(b)*1.48-x*x*1.2,
          v>.84?white:i===0?color:profile.trailPrimaryHex,.74);
      });
    }else if(id==='ace_flame'&&form!==0||id==='enel_god'&&form>0||id==='fujitora_gravity'){
      const sun=id==='ace_flame',rock=id==='fujitora_gravity'&&form>0;
      const h=1.8+(1-t)*10;
      if(s.shape!=='ring')ball(0,h,length,r*.52*sqrt(p),sun?0xff5808:rock?0x401623:0x101d46,sun?gold:color);
      for(let i=0;i<6;i++)band(0,s.shape==='ring'?1:h,length,r*(s.shape==='ring'?.83:.59)*sqrt(p),
        time*4+i,rock?0xff5c0b:color,s.shape==='ring'?PI/2:i*.53+time*2);
    }else if(id.startsWith('sanji')||id==='katakuri_mochi'||id.startsWith('chopper')){
      for(let i=0;i<6;i++){
        const a=time*6+i*tau/6,w=r*(.23+.46*t);
        const z=s.motion==='cast'&&s.shape==='circle'?length:front;
        if(id==='katakuri_mochi')band(cos(a)*w,2+sin(a)*w,z,w*.51,a,color,.32);
        else cut(a,w,1.65+sin(a)*w*.64,z-i*.24,color,w*.89,cos(a)*w*.64);
      }
    }else if(s.shape==='cone'||s.shape==='line'){
      for(let i=0;i<5;i++){
        const d=max(0,t-.09*i);
        band(0,1.65,length*d,r*(.12+.86*d),time*8+i,color,.15*i);
      }
    }else if(!id.startsWith('luffy')){
      const ring=s.shape==='ring';
      for(let i=0;i<4;i++){
        const size=r*(ring?.83:.27+i*.19)*(.3+.7*p);
        band(0,.38+(1-p)*(i+1)*1.8,length,size,time*4+i,color,PI/2+(ring?0:.26*sin(i+time*6)));
      }
    }
    this.upload();
    const uniforms=this.mesh.material.uniforms;
    uniforms.clock.value=time;
    uniforms.heat.value=id==='luffy_post_ts'?2:dragon && breath || id==='ace_flame'?1:0;
    uniforms.fade.value=1-unit(tail/.34);
  }
}

export class UltimateArt {
  readonly group=new THREE.Group();
  /** Wind-up / release / aftermath cinematic layer and the after-R stance visuals. */
  readonly ult=new UltFx();
  private fx?:VFXManager;
  private active=new Map<UltimateCast,Surface>();
  private pool:Surface[]=[];
  private readonly simmers=new Map<object,Simmer>();
  constructor(){ this.group.add(this.ult.group); }
  /** Lets the cinematic layer borrow the shared lightning renderer. */
  bindFx(fx:VFXManager){ this.fx=fx; }
  sync(cast:UltimateCast,id:FighterId,form:number,profile:FormSyncProfile,
    ground:number,time:number,source:THREE.Vector3,low:boolean,tip?:THREE.Object3D){
    if(time>cast.spec.windup+channelDuration(cast.spec)+.34 || id.startsWith('luffy') && form!==0)return;
    let surface=this.active.get(cast);
    if(!surface){
      surface=this.pool.pop()??new Surface();
      this.active.set(cast,surface);
      this.group.add(surface.mesh);
    }
    surface.draw(cast,id,form,profile,ground,time,source,low,tip);
    this.cinematic(surface,cast,id,form,profile,ground,time,source,low);
  }
  private cinematic(st:Surface,cast:UltimateCast,id:FighterId,form:number,profile:FormSyncProfile,
    ground:number,time:number,source:THREE.Vector3,low:boolean){
    const s=cast.spec,ult=this.ult,fx=this.fx;
    ult.setLoad(this.active.size,low);
    if(st.ultCast!==cast){
      resetUltState(st,cast,time);
      if(time<s.windup-.08)ult.chargeStart(fx,cast,id,form,profile,ground,s.windup-time,source);
    }
    const dt=Math.max(0,Math.min(.05,time-st.ultLast));
    st.ultLast=time;
    if(time<s.windup){
      ult.chargeTick(fx,cast,id,form,profile,ground,time,dt,source,st);
      return;
    }
    if(!s.channel)return;
    // Channelled R: release on the first pulse, an accent per pulse; the finale
    // arrives from ultimatePulse on the last one.
    const beat=ultimateBeat(s,time);
    if(beat<=st.ultBeat)return;
    const first=st.ultBeat<0;
    st.ultBeat=beat;
    if(beat>=s.channel.pulses-1)return;
    if(first && beat===0)ult.release(fx,cast,id,form,profile,ground,false);
    else ult.beat(fx,cast,id,form,profile,ground,beat);
  }
  /** Full release + aftermath (called on impact, or on the last pulse of a channel as its finale). */
  release(fx:VFXManager,cast:UltimateCast,id:FighterId,form:number,profile:FormSyncProfile,ground:number){
    this.fx=fx;
    this.ult.setLoad(Math.max(1,this.active.size),fx.reducedStrikeFx);
    this.ult.release(fx,cast,id,form,profile,ground,!!cast.spec.channel);
  }
  /**
   * After-R stance: call every frame for a hero (key = the Fighter). Pass the armed
   * R follow-up spec and its charges, or null to fade the stance ring out.
   */
  stance(key:object,id:FighterId,form:number,spec:FollowUpSpec|null,charges:number,
    pos:THREE.Vector3,ground:number,height:number,dt:number){
    this.ult.stanceTick(key,id,form,spec,charges,pos.x,ground,pos.z,height,dt);
    if(!spec||charges<=0){ this.simmers.delete(key); return; }
    const {fx}=this;
    if(!fx)return;
    let it=this.simmers.get(key);
    if(!it)this.simmers.set(key,it=new Simmer(fx.moves));
    it.tick({id,form,at:{x:pos.x,y:ground+pos.y,z:pos.z},yaw:0,floor:fx.floorAt},height,null,0,dt);
  }
  update(dt:number){
    for(const [cast,surface] of this.active){
      if((surface.idle+=dt)<.15)continue;
      this.group.remove(surface.mesh);
      this.active.delete(cast);
      surface.ultCast=undefined;
      this.pool.push(surface);
    }
    this.ult.update(dt);
  }
  /** Match reset: frees the per-cast surfaces and kills live effects (GPU programs stay warm). */
  clear(){
    for(const surface of [...this.pool,...this.active.values()]){
      surface.mesh.removeFromParent();
      surface.geo.dispose();
      surface.mesh.material.dispose();
    }
    this.pool.length=0;
    this.active.clear();
    this.ult.reset();
  }
  dispose(){
    this.clear();
    this.ult.dispose();
    this.group.clear();
  }
}
