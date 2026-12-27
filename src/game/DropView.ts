import * as THREE from 'three';
import { canCollect, dropStyles, type DropField } from '../../shared/ultimateDrops';
import type { VFXManager } from './VFXManager';

// One camera-facing emblem and one ground timer per pickup, reused across casts.
export class DropView {
  private readonly plane = new THREE.PlaneGeometry(2,2);
  private readonly markers = [0,1,2].map(() => {
    const uniforms = {
      tint:{value:new THREE.Color()}, clock:{value:0}, kind:{value:0},
      left:{value:1}, litState:{value:1},
    };
    const emblem = new THREE.Mesh(this.plane,new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`
        varying vec2 p;
        uniform float clock;
        void main(){
          p=position.xy;
          vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
          v.y+=1.1+.13*sin(clock*4.);
          v.xy+=p*max(.86,-v.z*.032/projectionMatrix[1][1]);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        varying vec2 p;
        uniform vec3 tint;
        uniform float kind,litState,clock;
        void main(){
          float r=length(p), a=atan(p.y,p.x);
          float d;
          if(kind<.5){            d=r-.50-.22*cos(6.*a+clock*1.6);
          }else{
            vec2 q=vec2(p.x-.26*p.y,p.y);
            d=abs(q.x)*2.7+abs(q.y)-.8;
            d=min(d,max(abs(q.x)-.44,abs(q.y+.27)-.077));
          }
          float body=1.-smoothstep(-.035,.02,d);
          float core=1.-smoothstep(-.38,-.13,d);
          float aura=.43*exp(-6.*abs(d));
          vec3 col=mix(tint,vec3(1.),core);
          col=mix(vec3(.03,.05,.12),col,body);
          col+=tint*aura;
          gl_FragColor=vec4(col,(max(aura,1.-smoothstep(.04,.095,d)))*(.28+.72*litState));
          #include <colorspace_fragment>
        }`,
    }));
    const ring = new THREE.Mesh(this.plane,new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
      vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 p;uniform vec3 tint;uniform float litState,left,clock;
        void main(){
          float r=length(p),a=atan(p.x,p.y);
          float lit=step(fract(a/6.2831853+1.),left);
          float arc=1.-smoothstep(.026,.065,abs(r-.87));
          float sparks=pow(max(0.,cos(3.*a-clock*4.)),12.)*arc;
          gl_FragColor=vec4(tint+vec3(sparks),(.22+.78*litState)*(.16*(1.-r)+arc*(.24+.75*lit)));
          #include <colorspace_fragment>
        }`,
    }));
    ring.rotation.x=-Math.PI/2;
    ring.scale.setScalar(1.65);
    const group=new THREE.Group();
    group.add(ring,emblem);
    group.visible=false;
    return {group,emblem,ring,uniforms};
  });
  private previous?:DropField;
  private mask=0;
  update(field:DropField|undefined,fx:VFXManager,elapsed:number,ground:number,heightAt?:(x:number,z:number)=>number){
    const prev=this.previous;
    const picked=field && prev && field.remaining<=prev.remaining ? field.taken & ~this.mask : 0;
    for(const [i,m] of this.markers.entries()){
      if((picked & (1<<i)) || (!field && prev && prev.remaining>.2 && m.group.visible && prev.points.length===3 && [3,5,6].includes(this.mask))){
        fx.spawnShockwave(m.group.position,0x77ffba,.2,2.4,.34);
        fx.spawnDirectionalSparks(m.group.position,8,0xc5ffde,1.15);
      }
      m.group.visible=!!field && !!field.points[i] && field.remaining>0 && !(field.taken & (1<<i));
      if(!field || !m.group.visible)continue;
      if(!m.group.parent)fx.group.add(m.group);
      const point=field.points[i];
      m.group.position.set(point.x,(heightAt?.(point.x,point.z)??ground)+.15,point.z);
      m.uniforms.clock.value=elapsed+i*.6;
      m.uniforms.kind.value=field.style==='bloom'?0:1;
      m.uniforms.tint.value.setHex(dropStyles[field.style].color);
      m.uniforms.left.value=field.remaining/5;
      m.uniforms.litState.value=canCollect(field,i)?1:0;
    }
    this.previous=field;
    this.mask=field?.taken??0;
  }
  dispose(){
    for(const m of this.markers){
      m.group.removeFromParent();
      m.emblem.material.dispose();
      m.ring.material.dispose();
    }
    this.plane.dispose();
  }
}
