import * as THREE from 'three';

// Billboard in view space, with a minimum screen size for the high 3v3 camera.
// All three stars and their trails share one quad. No per-frame canvas uploads.
export class StunCrown {
  private readonly uniforms={clock:{value:0},fade:{value:1},size:{value:2}};
  readonly mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:this.uniforms,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:`
      uniform float size;
      varying vec2 v;
      void main(){
        v=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        float w=max(size*.5,-center.z*.049/projectionMatrix[1][1]);
        center.xy+=vec2(v.x,v.y*.76+.45)*w;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float clock,fade;
      float star(vec2 p){
        float a=atan(p.y,p.x)-1.5707963;
        a=mod(a+.62831853,1.25663706)-.62831853;
        return length(p)*(cos(a)+2.12*sin(abs(a)));
      }
      void main(){
        vec2 p=v*vec2(1.,.76);
        float t=clock*5.6;
        vec2 q=vec2(p.x,(p.y-p.x*.12)*2.18);
        float arc=fract((atan(q.y,q.x)-t)*.47746483);
        float r=abs(length(q)-.686);
        float band=1.-smoothstep(.018,.055,r);
        float dark=1.-smoothstep(.06,.093,r);
        float glow=exp(-r*12.)*.44;
        float alpha=max(dark*.9,glow);
        vec3 gold=vec3(1.,.48,.013);
        vec3 col=mix(vec3(.105,.032,.008),gold,min(1.,band+glow*.16));
        col=mix(col,vec3(1.,.98,.56),band*arc);
        for(int i=0;i<3;i++){
          float a=t+float(i)*2.094395;
          vec2 c=.686*vec2(cos(a),sin(a)/2.18+.12*cos(a));
          float k=.22-.026*sin(a);
          vec2 d=(p-c)/k;
          float rot=clock*3.+float(i);
          float s=star(mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*d);
          float aa=clamp(fwidth(s),.05,.31);
          float border=1.-smoothstep(1.25-aa,1.25+aa,s);
          float fill=1.-smoothstep(.93-aa,.93+aa,s);
          vec3 ink=mix(vec3(.14,.041,.003),mix(gold,vec3(1.,1.,.57),clamp(.7+d.y*.65,0.,1.)),fill);
          col=mix(col,ink,border);
          alpha=max(alpha,border);
        }
        gl_FragColor=vec4(col,alpha*fade);
        #include <colorspace_fragment>
      }`,
  }));
  constructor(){
    this.mesh.name='Stun orbit';
    this.mesh.visible=false;
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=115;
  }
  update(dt:number,remaining:number,height:number,head?:THREE.Object3D|null){
    this.mesh.visible=remaining>0;
    if(!this.mesh.visible)return;
    const pos=this.mesh.position;
    const scale=Math.min(1.8,Math.max(.86,height/3.2));
    if(head && this.mesh.parent){
      head.getWorldPosition(pos);
      this.mesh.parent.worldToLocal(pos);
      pos.y=THREE.MathUtils.clamp(pos.y+.52*scale,height*.86,height+.18);
    }else pos.set(0,height+.16,0);
    this.uniforms.clock.value+=dt;
    this.uniforms.fade.value=Math.min(1,remaining*14);
    this.uniforms.size.value=2.55*scale;
  }
  dispose(){
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
