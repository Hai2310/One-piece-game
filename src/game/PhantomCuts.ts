import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {UltimateCast} from '../../shared/ultimateTargeting';
import type {VFXManager} from './VFXManager';

// A lightweight sword-bearing spirit in a lunge, facing +Z.
function spiritGeometry(){
  const parts:THREE.BufferGeometry[]=[];
  const add=(g:THREE.BufferGeometry,tint:number)=>{
    const rgb=new THREE.Color(tint);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(g);
  };
  const ice=0xa9fff5,blue=0x258acc,sea=0x32e8df;
  const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  function link(a:THREE.Vector3,b:THREE.Vector3,r:number,end:number,color:number){
    const dir=b.clone().sub(a);
    const geo=new THREE.CylinderGeometry(end,r,dir.length(),8);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize()));
    add(geo.translate(...a.lerp(b,.5).toArray()),color);
  }
  add(new THREE.SphereGeometry(.52,14,10).scale(1,.93,1).translate(0,2.7,.51),blue);
  add(new THREE.SphereGeometry(.31,12,8).scale(.88,1.2,1).translate(0,2.51,.85),ice);
  link(v(0,1.18,0),v(0,2.26,.55),.16,.34,sea);
  for(const s of [-1,1]){
    add(new THREE.SphereGeometry(.078,8,6).translate(.113*s,2.55,1.115),0x042e67);
    link(v(.12*s,1.3,0),v(.3*s,.72,s*.84),.12,.08,blue);
    link(v(.3*s,.72,s*.84),v(.32*s,.09,s*.9-.58),.09,.12,sea);
    link(v(.13*s,1.46,0),v(.35*s,.92,-1.7),.2,.015,blue);
    link(v(.28*s,2.15,.51),v(.52*s,1.79,.48+s*.56),.12,.08,blue);
    link(v(.52*s,1.79,.48+s*.56),v(.51*s,1.87,.4+s*1.21),.08,.065,ice);
  }
  link(v(.51,1.87,1.61),v(.54,1.86,1.74),.18,.18,0xffdf77);
  link(v(.54,1.86,1.74),v(1.28,1.4,4.28),.065,.004,0xffffff);
  return mergeGeometries(parts);
}

export class PhantomCuts {
  private readonly geometry=spiritGeometry();
  private readonly ghosts=Array.from({length:3},()=>{
    const mesh=new THREE.Mesh(this.geometry,new THREE.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,
    }));
    mesh.visible=false;
    return {mesh,age:1,center:new THREE.Vector3(),axis:new THREE.Vector3()};
  });

  emit(fx:VFXManager,cast:UltimateCast,i:number,y:number){
    const ghost=this.ghosts[i%3],{mesh,center,axis}=ghost;
    const dx=cast.target.x-cast.origin.x,dz=cast.target.z-cast.origin.z;
    const yaw=Math.atan2(dx,dz);
    const side=i%2?1:-1;
    const angle=yaw+side*[1.13,1.82,.93,1.47,0][i];
    const f=[.19,.73,.37,.84,.5][i];
    center.set(cast.origin.x+dx*f,y,cast.origin.z+dz*f);
    axis.set(Math.sin(angle),0,Math.cos(angle));
    ghost.age=0;
    if(!mesh.parent)fx.group.add(mesh);
    mesh.visible=true;
    mesh.rotation.set(0,angle,side*.21,'YXZ');
    mesh.scale.setScalar(i===4?1.25:1);
    const span=i===4?Math.hypot(dx,dz)*.5:cast.spec.radius;
    for(let j=0;j<2;j++){
      fx.combos.ribbons.emit(j?0x4795ff:0x15ffcf,0xe0ffff,j?.09:.38,.32,j*.035,(t,out)=>{
        const u=2*t-1,arc=(1-u*u)*side*(1.25+j*.38);
        out.copy(center).addScaledVector(axis,u*span);
        out.x+=axis.z*arc;out.y+=1.65+side*u*1.36+j*.16;out.z-=axis.x*arc;
      },1,1);
    }
  }
  update(dt:number,visible:boolean){
    for(const g of this.ghosts){
      if(!g.mesh.visible)continue;
      const t=(g.age+=dt)/.41;
      if(!visible || t>=1){g.mesh.visible=false;continue;}
      g.mesh.position.copy(g.center).addScaledVector(g.axis,2.5-6*(1-t)**3);
      g.mesh.position.y+=.46*Math.sin(Math.PI*t);
      g.mesh.material.opacity=.88*(1-t*t);
    }
  }
  dispose(){
    for(const {mesh} of this.ghosts){mesh.removeFromParent();mesh.material.dispose();}
    this.geometry.dispose();
  }
}
