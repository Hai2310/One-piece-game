import * as THREE from 'three';
import { signatures } from '../../shared/heroSignatures';
import { passives, type PassiveView } from '../../shared/ultimatePassives';
import { GUARD_MS } from '../../shared/ultimateSteps';
import type { FighterId } from '../../shared/economyCatalog';

// A single draw on the fighter's own visibility tree. The outer arc drains
// on the same clock as the server's protection, independent of camera cuts.
export class PassiveRing {
  private readonly ice=new THREE.Color(0x84edff);
  private lastStacks = 0;
  private wasReady = false;
  private readonly reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private readonly uniforms={
    flash:{value:0},charge:{value:0},warning:{value:0},
    tint:{value:new THREE.Color()},seconds:{value:0},fraction:{value:1},segments:{value:3},
    armed:{value:0},phase:{value:0},
  };
  readonly mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms:this.uniforms,transparent:true,depthWrite:false,toneMapped:false,
    side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=position.xy*2.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,0.,position.y,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform vec3 tint;
      uniform float seconds, fraction, segments, armed, phase;
      uniform float flash, charge, warning;
      void main(){
        float r=length(v);
        if(r>.99 || r<.42)discard;
        float a=atan(v.y,v.x)/6.2831853+.5;
        float aa=max(fwidth(r),.009);
        float sector=fract(a+seconds*.075)*segments;
        float u=fract(sector)-.5;
        float lit=1.-step(charge, floor(sector));
        float gem=abs(u)*1.55+abs(r-.67);
        float jewel=1.-smoothstep(.089,.089+aa,gem);
        float edge=1.-smoothstep(.012,.012+aa,abs(r-.885));
        float arc=1.-smoothstep(.029,.029+aa,abs(r-.804));
        float cut=1.-smoothstep(fraction,fraction+.012,a);
        float pulse=.5+.5*cos(6.2831853*(a*segments-seconds*1.4));
        float glow=exp(-14.*abs(r-.78))*(.21+.4*pulse);
        float alpha=(edge*(.22+.55*pulse)+arc*(.12+.88*cut)+jewel+glow)*mix(1.,.64,armed);
        // Counter-rotating tapered arcs and gold tips only when fully charged.
        if(armed>.5 && charge>=segments){
          float sweep=fract(3.*a+seconds*.62);
          float tail=abs(r-.49-.105*sweep);
          float curl=(1.-smoothstep(.009,.009+aa,tail))*sweep;
          float spark=exp(-26.*abs(r-.885))*pow(pulse,9.);
          alpha+=curl+spark;
        }
        float filament=abs(r-.56-.055*sin(18.8496*a+seconds*7.));
        alpha+=phase*(1.-smoothstep(.01,.01+aa,filament));
        float flare=1.-smoothstep(.009,.009+aa,abs(r-(.97-.38*flash)));
        float rays=pow(max(0.,cos(6.2831853*u*4.)),12.)*exp(-16.*abs(r-.72));
        float gap=smoothstep(.01,.055,.5-abs(u));
        float band=arc*gap*lit;
        if(armed>.5 && charge<segments) alpha=band*.85+jewel*lit+.12*edge;
        alpha+=flash*(flare+.8*rays)+.28*band;
        if(armed>.5 && charge<segments) alpha*=smoothstep(0.,.52,flash);
        vec3 color=mix(tint,vec3(1.,.16,.05),warning*arc);
        if(armed>.5 && charge>=segments)
          color=mix(color,vec3(1.,.66,.12),max(edge*pulse,1.-smoothstep(.58,.64,r)));
        color=mix(color,vec3(1.),min(1.,.86*jewel+.2*edge+.72*flash*flare));
        gl_FragColor=vec4(color,min(.98,alpha));
        #include <colorspace_fragment>
      }`,
  }));
  constructor(){
    this.mesh.name='R passive timer';
    this.mesh.visible=false;
    this.mesh.position.y=.13;
    this.mesh.renderOrder=3;
    this.mesh.material.forceSinglePass=true;
  }
  update(id:FighterId,v:PassiveView|null,dt:number,height:number){
    const [mode,count,duration]=passives[id];
    const active=!!(v?.active || v?.parry);
    const u=this.uniforms;
    const stacks=v?.stacks??0;
    const ready=count>0 && stacks===count && !v?.cooldown;
    const gained=stacks>this.lastStacks || (ready && !this.wasReady);
    this.lastStacks=stacks;
    this.wasReady=ready;
    u.flash.value=this.reduced || !stacks ? 0 : gained ? 1 :
      Math.max(0,u.flash.value-dt/(ready ? .48 : .28));
    this.mesh.visible=!!v && (active || ready || u.flash.value>0);
    if(!v || !this.mesh.visible)return;
    if(!this.reduced)u.seconds.value+=dt;
    u.charge.value=active?(count || 6):stacks;
    u.warning.value=ready && v.remaining<=1.5?1:0;
    u.segments.value=count || 6;
    u.armed.value=active?0:1;
    u.phase.value=v.phased||v.parry?1:0;
    u.fraction.value=Math.min(1,v.parry?v.parry*1000/GUARD_MS:active?v.active*1000/(mode==='return'?Math.max(duration,700):duration):v.remaining/6);
    u.tint.value.setHex(v.parry?0xffba38:!active?signatures[id].color:v.phased?0x49eeff:mode==='debt'?0xc676ff:mode==='last'?0xff384f:0x68ffa6);
    if(!active && !ready)u.tint.value.lerp(this.ice,.48);
    this.mesh.scale.setScalar(Math.max(2.6,Math.min(7,height))*(active?1.27:ready?1.09:.94));
  }
  dispose(){
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
