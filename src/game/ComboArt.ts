import { comboPath } from './comboPath';
import * as THREE from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import { chainBeat, type MouseRoute } from '../../shared/mouseCombos';
import { StrikeSurface } from './StrikeSurface';
import type { FormSyncProfile } from './FormSyncProfiles';
import { strikeColor } from './StrikeEffects';

const {sin,cos,PI}=Math, tau=PI*2, white=0xfff9ed, gold=0xffba20;
const clamp=THREE.MathUtils.clamp;

// One mesh for the entire silhouette. Build once per beat, then animate its
// transform from the sampled weapon socket to the projected contact point.
class Stroke extends StrikeSurface {
  readonly from=new THREE.Vector3();
  readonly to=new THREE.Vector3();
  age=0;
  duration=0;
  turn=0;
  yaw=0;
  path!:ReturnType<typeof comboPath>;
  climb=0;
  size=1;
  finish=false;
  start(hero:FighterId,form:number,profile:FormSyncProfile,route:MouseRoute,beat:number,
    final:boolean,source:THREE.Vector3,target:THREE.Vector3,yaw:number,low:boolean){
    this.n=this.k=this.age=0;
    this.finish=final;
    this.from.copy(source);
    this.to.copy(target);
    this.yaw=yaw;
    const {left,family}=route;
    const {variant,side}=chainBeat(hero,form,route,beat,final,profile.luffyFormMode==='snakeman');
    const right=variant+1;
    const phase=beat*1.35+left*.42+form*.32;
    const tilt=side*([.32,.06,1.2,.86,-1.16,.65][right-1]+.14*sin(phase));
    const hue=strikeColor(hero,profile);
    const heavy=family===2||family===3||family===5;
    this.duration=final?.46+right*.023:low?.16:.22;
    this.size=(final?1.02:.58)*(1+left*.045)*(heavy?1.13:1);
    this.turn=side*(family===1?2.1:family===3?.45:1.2)+.16*sin(phase);
    this.path=comboPath(hero,form,profile.luffyFormMode==='snakeman',route,side,beat,final,yaw);
    this.turn+=this.path.roll*.32;
    this.climb=route.right===3?1.12:route.right===5?-.84:0;
    const steps=low?14:26;
    const ink=0x160c26;
    const blade=(angle:number,width:number,offset=0,c=hue,inner=ink,depth=1.35)=>{
      this.grid(steps,6,(u,v,j)=>{
        const x=u*2-1,h=1-x*x,y=offset+h*(v-.5)*width*.25;
        this.vertex(x*width*cos(angle)-y*sin(angle),x*width*sin(angle)+y*cos(angle),
          depth*(h*(.42+.58*v)-.6),j===5?white:j<3?inner:c,
          Math.min(1,h*9)*(j===0||j===6?0:j===1?.35:.98));
      });
    };
    const orb=(x:number,y:number,z:number,rx:number,ry:number,rz:number,c:number,shine=white)=>{
      this.grid(low?9:14,8,(u,v)=>{
        const a=u*tau,b=v*PI;
        this.vertex(x+rx*sin(b)*cos(a),y+ry*cos(b),z+rz*sin(b)*sin(a),v<.25?shine:c,.97);
      });
    };
    const hoop=(r:number,angle:number,c=hue,y=0,z=0,thickness=.22)=>{
      this.grid(steps,6,(u,v)=>{
        const a=u*tau,b=v*tau,k=r+thickness*cos(b);
        this.vertex(k*cos(a),y+k*sin(a)*cos(angle)-sin(angle)*thickness*sin(b),
          z+k*sin(a)*sin(angle)+cos(angle)*thickness*sin(b),v<.3?white:c,.8);
      });
    };
    const fan=(n:number,draw:(a:number,i:number)=>void)=>{
      for(let i=0;i<n;i++)draw(i*tau/n+phase,i);
    };
    const fist=(c:number)=>{
      orb(0,0,0,.98,.8,.78,c,hue);
      for(let i=0;i<4;i++)orb((i-1.5)*.49,.1,.54,.27,.56,.51,c,hue);
      orb(-.66,-.43,.52,.48,.31,.48,c,hue);
    };
    const plume=(c:number,blue=false)=>{
      fan(low?6:13,(a,i)=>this.grid(14,4,(u,v,j)=>{
        const b=a+u*side*1.9+(v-.5)*(.84-.6*u);
        const r=.49+.43*sin(u*PI)+.18*sin(u*9+i);
        this.vertex(r*cos(b),r*sin(b)+.48*u*u,.61-u*(2.56+.74*sin(i)),
          j===2?white:j===1?blue?0x48ffff:gold:c,j===0||j===4?0:1-u*u);
      }));
    };
    const lightning=(n:number)=>fan(n,(a,i)=>this.grid(13,2,(u,v,j)=>{
      const b=a+.23*sin(u*27+i),r=.36+u*1.8;
      this.vertex(cos(b)*r+(v-.5)*.28,sin(b)*r+(v-.5)*.16,.53*sin(14*u+i),j===1?white:hue,j===1?1:.34);
    }));
    const wings=(c:number)=>{
      for(const sign of [-1,1])for(let i=0;i<7;i++)this.grid(13,4,(u,v,j)=>{
        const w=sin(PI*u);
        this.vertex(sign*u*(2.6-i*.19),u*(1.62-i*.33)-.58*w+w*v*.56,
          .54-u*u*1.5-w*v*.62,j===1?white:j===2?c:hue,j===0||j===4?0:.98);
      });
    };
    const bloom=(count:number,c:number)=>fan(count,(a,i)=>this.grid(14,6,(u,v)=>{
      const b=a+cos(v*tau)*sin(PI*u)*.36+u*.4;
      this.vertex(u*1.86*cos(b),u*1.86*sin(b),sin(PI*u)*(.56+.26*sin(v*tau))-.45*u,
        v<.25?white:i%2?c:hue,.9);
    }));
    let heat=0;
    switch(hero){
      case 'zoro': case 'zoro_pre_ts': {
        const asura=hero==='zoro'?form===1:form===2;
        for(let i=-1;i<=1;i++){
          blade(tilt+i*.16,2.16-i*.18,i*.49,asura&&i===0?0xbf58ff:hue);
          if(final && asura)for(const s of [-1,1])blade(tilt+s*1.08,1.76,i*.37,s>0?0xab4bff:0x50ffaf);
        }
        if(final && hero==='zoro' && form===2)plume(0x22fc93,true);
        break;
      }
      case 'shanks_crimson': case 'roger_king': case 'rayleigh_dark':
        blade(tilt,2.55,0,hue,0x08010b,2.1);
        blade(tilt+.12,2.18,-.26,hero==='roger_king'?0x8e001b:hero==='shanks_crimson'?0xff1537:gold);
        if(final)lightning(6);
        break;
      case 'brook_soul': case 'brook_pre_ts':
        blade(tilt,2.12,0,hue,0x235baf);
        for(const s of [-1,1]){
          orb(s*1.14,-.31,.2,.34,.21,.24,hue);
          this.grid(12,2,(u,v)=>this.vertex(s*1.14+.23+.46*THREE.MathUtils.smoothstep(u,.78,1),
            -.31+1.34*u,.2+v*.13,v===.5?white:hue,.98));
        }
        break;
      case 'sanji':case 'sanji_pre_ts':
        blade(tilt+side*.4,1.95,0,hue,hero==='sanji'?0x1533a2:0xbd2405);
        if(profile.vfxTheme!=='sanji_wind'){
          const blue=profile.vfxTheme==='sanji_ifrit_plasma';
          plume(hue,blue);heat=blue?0:1;
        }
        this.turn=side*2.45;
        break;
      case 'ace_flame':case 'akainu_magma':
        fist(hero==='ace_flame'?0xff6908:0x381019);plume(0xff2700);heat=hero==='ace_flame'?1:.32;
        if(hero==='akainu_magma')lightning(6);
        break;
      case 'kaido':case 'loki_elbaf':
        if(hero==='kaido' && (form===1||form===3)){
          orb(0,0,0,.88,.88,1.26,gold);plume(0xff4700);heat=1;
        }else{
          blade(tilt,2.2,0,hue,ink,1.8);lightning(7);
          if(hero==='loki_elbaf'&&form>=2)wings(0x7014ad);
          else for(let i=-2;i<=2;i++)orb(i*.48,0,.3,.23,.36,.42,ink,hue);
        }
        break;
      case 'marco_phoenix': case 'usopp_sogeking':
        wings(hero==='marco_phoenix'?0x13ceff:gold);plume(hue,hero==='marco_phoenix');
        this.turn*=.34;break;
      case 'usopp_snipe':bloom(7,0x7acd24);orb(0,0,0,.48,.48,.6,0xf78831);break;
      case 'robin_bloom':case 'robin_pre_ts':
        bloom(hero==='robin_bloom'?12:8,hero==='robin_bloom'?0x851576:0xffc4e3);
        for(let i=-2;i<=2;i++)orb(i*.19,.32,.42,.12,.65-.055*i*i,.15,hue);
        orb(0,-.24,.4,.52,.55,.24,hue);break;
      case 'boa_empress':
        this.grid(44,8,(u,v)=>{
          const a=u*tau,b=v*tau,r=1.4+.19*cos(b);
          this.vertex(r*sin(a)**3,r*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16,
            .22*sin(b),v<.25?white:0xff247d,.96);
        });this.turn*=.35;break;
      case 'aokiji_frost':
        fan(final?12:6,(a,i)=>this.grid(5,3,(u,v)=>{
          const w=(1-v)*.45,r=v*(1.5+.74*sin(i*8));
          this.vertex(r*cos(a)+w*cos(tau*u),r*sin(a)+w*sin(tau*u),v*(i%2?1.1:-.76),
            v===1?white:u<.5?0x199ceb:0x96ffff,.92);
        }));break;
      case 'jinbe_tide':
        for(let i=0;i<3;i++)this.grid(steps,10,(u,v)=>{
          const b=v*PI*1.44;
          this.vertex(4*u-2,(1-cos(b))*(.73+.14*sin(16*u+i))-.7,.7-sin(b)*.78-i*.62,
            v>.73?white:i%2?0x1784ef:hue,.85);
        });this.turn*=.25;break;
      case 'nami_storm':case 'nami_pre_ts':case 'enel_god':
        if(hero==='enel_god')orb(0,0,0,.86,.86,.86,form?0x172153:hue);
        else fan(6,a=>orb(.81*cos(a),.76+.26*sin(a),.64*sin(a),.68,.48,.62,form?0x394166:0x8692ae,hue));
        lightning(hero==='enel_god'?10:5);this.turn*=.18;break;
      case 'bigmom_soul':blade(tilt,2.28);plume(0xff306a);lightning(5);break;
      case 'blackbeard_dark':case 'smoker_white':case 'fujitora_gravity':
        if(hero!=='smoker_white')orb(0,0,0,.86,.86,.86,hero==='blackbeard_dark'?0x070315:0x552746,hue);
        fan(5,a=>this.grid(steps,4,(u,v,j)=>{
          const b=a+u*5,r=(.41+1.53*u)*(1+.28*v);
          this.vertex(cos(b)*r,sin(b)*r,1-2*u+.38*v,j===2?hue:hero==='blackbeard_dark'?ink:white,j===0||j===4?0:.94);
        }));this.turn*=2.2;break;
      case 'doflamingo_string':
        fan(final?16:7,a=>this.grid(14,2,(u,v,j)=>{
          const r=1.75*sin(PI*u)+v*.1;
          this.vertex(r*cos(a),r*sin(a),u*3-1.5,j===1?white:hue,.82);
        }));break;
      case 'magellan_venom':
        for(const s of [-1,0,1]){
          this.grid(16,8,(u,v)=>{
            const a=tau*v,r=.25+u*.12;
            this.vertex(s*u*1.28+r*cos(a),sin(PI*u)*.86+r*sin(a),u*2-1,v<.2?0xe691ff:hue,.9);
          });
          orb(s*1.28,0,1,.42,.38,.55,hue);orb(s*1.28,.1,1.5,.18,.055,.04,gold);
        }break;
      case 'chopper_pre_ts':case 'chopper_monster':
        bloom(5,0xff9db4);orb(0,0,.34,.66,.55,.28,hue);
        for(let i=-1;i<=1;i++)orb(.55*i,.76-.17*i*i,.44,.26,.36,.2,hue);break;
      case 'kizaru_light':
        orb(0,0,0,.52,.52,.82,gold);fan(8,(a,i)=>this.grid(8,2,(u,v,j)=>{
          const r=u*(i%2?1.05:2.2),w=(v-.5)*(1-u)*.72;
          this.vertex(r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),0,j===1?white:gold,1-u*.58);
        }));break;
      case 'franky_cyborg':case 'franky_pre_ts':
        for(let i=0;i<3;i++)hoop(.73+i*.22,0,hue,0,.5-i*.68,.12);
        if(hero==='franky_cyborg')plume(hue,true);else fist(0x365679);break;
      case 'law_surgeon':
        blade(tilt,2.12);for(let i=0;i<4;i++)hoop(1.47,i*PI/4,hue,0,0,.052);break;
      case 'lucci_cp0':for(let i=-1;i<=1;i++)blade(tilt+.63,1.56,i*.39,hue,ink,.9);break;
      case 'katakuri_mochi':hoop(1.05,.3,0xffe5bb,0,-.66,.42);fist(0x260e27);break;
      case 'garp_fist':fist(ink);lightning(7);hoop(1.6,.74,hue,0,0,.08);break;
      case 'sengoku_buddha':fist(gold);hoop(1.53,0,gold);bloom(12,gold);break;
      case 'whitebeard_quake':orb(0,0,0,.58,.58,.58,0x9cefff);lightning(13);break;
      case 'luffy':case 'luffy_post_ts':
        // The elastic rig already supplies the moving fist. Keep its face clear.
        hoop(1.22,.25,hue,0,-.36,.095);
        if(hero==='luffy_post_ts'&&profile.luffyFormMode==='base'){plume(0xff450a);heat=1;}
        else if(form===4){lightning(6);hoop(1.42,-.45,0xff0926,0,-.57,.065);}
        else if(form===1)fan(5,a=>orb(cos(a),sin(a),-.55,.26,.24,.43,white));
        else if(form>=2)lightning(4);
        break;
      default:{const missing:never=hero;throw Error(String(missing));}
    }
    this.upload();
    this.mesh.material.uniforms.heat.value=heat;
    this.animate(0);
  }
  animate(dt:number){
    this.age+=dt;
    const t=clamp(this.age/this.duration,0,1);
    this.mesh.visible=t<1;
    if(t>=1)return;
    const travel=THREE.MathUtils.smoothstep(this.age,0,this.finish?.067:.052);
    this.path.sample(travel,0,this.from,this.to,this.mesh.position);
    this.mesh.position.y+=this.climb*THREE.MathUtils.smoothstep(t,.38,.84);
    this.mesh.rotation.set(0,this.yaw,(travel-1)*this.turn+.19*t*this.turn+.4*this.path.roll,'YXZ');
    const fade=1-THREE.MathUtils.smoothstep(t,.51,1);
    this.mesh.scale.setScalar(this.size*(.31+.69*travel)*(.8+.2*fade));
    this.mesh.material.uniforms.fade.value=fade;
    this.mesh.material.uniforms.clock.value=this.age;
  }
}

export class ComboArt {
  readonly group=new THREE.Group();
  private pool:Stroke[]=[];
  play(...args:Parameters<Stroke['start']>){
    let slot=this.pool.find(s=>!s.mesh.visible);
    if(!slot && this.pool.length<24){
      slot=new Stroke();this.pool.push(slot);this.group.add(slot.mesh);
    }
    if(!slot)slot=this.pool.reduce((a,b)=>
      (a.finish?1:0)-a.age/a.duration<(b.finish?1:0)-b.age/b.duration?a:b);
    slot.start(...args);
  }
  update(dt:number){for(const s of this.pool)if(s.mesh.visible)s.animate(dt);}
  clear(){for(const s of this.pool)s.mesh.visible=false;}
  dispose(){
    for(const s of this.pool){s.geo.dispose();s.mesh.material.dispose();}
    this.group.clear();this.pool.length=0;
  }
}
