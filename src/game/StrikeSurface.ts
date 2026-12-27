import * as THREE from 'three';
const capacity=8192;

// A single dynamic mesh per active cast. Coordinates are in the cast's frame
// (+Z towards the target), even while the caster dashes or turns.
export class StrikeSurface {
  readonly geo=new THREE.BufferGeometry();
  readonly data=new THREE.InterleavedBuffer(new Float32Array(capacity*7),7).setUsage(THREE.DynamicDrawUsage);
  readonly index=new THREE.BufferAttribute(new Uint16Array(capacity*6),1).setUsage(THREE.DynamicDrawUsage);
  readonly mesh=new THREE.Mesh(this.geo,new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},heat:{value:0},fade:{value:1}},
    vertexShader:`
      varying vec4 tint;
      varying vec3 local;
      void main(){
        tint=color;
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying vec3 local;
      uniform float clock,heat,fade;
      void main(){
        vec3 col=tint.rgb;
        // Negative alpha marks unheated, independently coloured discharge strips.
        float alpha=abs(tint.a)*fade;
        if(heat>0. && tint.a>0.){
          vec3 p=local*vec3(3.,3.,1.7)*(heat>1.?10.:1.);
          p.z-=clock*18.;
          p.y-=clock*4.;
          p+=sin(p.yzx*1.3+clock*4.)*.8;
          float flame=.5+.21*sin(p.x+p.z)+.17*sin(p.y-p.x)+.12*cos(p.z*2.+p.y);
          float f=smoothstep(.22,.84,flame);
          vec3 fire=mix(vec3(1.,.027,.002),vec3(1.,.52,.013),f);
          fire=mix(fire,vec3(1.,.98,.65),smoothstep(.62,.84,flame));
          col=mix(col,fire,heat*.79);
          alpha*=.68+.32*f;
        }
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`,
    transparent:true,vertexColors:true,side:THREE.DoubleSide,depthWrite:false,toneMapped:false,
  }));
  private color=new THREE.Color();
  protected n=0;
  protected k=0;
  idle=0;
  constructor(){
    this.geo.setAttribute('position',new THREE.InterleavedBufferAttribute(this.data,3,0));
    this.geo.setAttribute('color',new THREE.InterleavedBufferAttribute(this.data,4,3));
    this.geo.setIndex(this.index);
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=5;
    this.mesh.material.forceSinglePass=true;
  }
  vertex(x:number,y:number,z:number,color:number,alpha:number){
    const c=this.color.setHex(color);
    const a=this.data.array,j=this.n++*7;
    a[j]=x;a[j+1]=y;a[j+2]=z;a[j+3]=c.r;a[j+4]=c.g;a[j+5]=c.b;a[j+6]=alpha;
  }
  grid(cols:number,rows:number,write:(u:number,v:number,j:number)=>void){
    if(this.n+(cols+1)*(rows+1)>capacity) return;
    const a=this.index.array;
    for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
      const p=this.n;
      write(i/cols,j/rows,j);
      if(i && j){
        a[this.k++]=p-rows-2;a[this.k++]=p-1;a[this.k++]=p;
        a[this.k++]=p;a[this.k++]=p-rows-1;a[this.k++]=p-rows-2;
      }
    }
  }
  upload(){
    this.geo.setDrawRange(0,this.k);
    this.data.clearUpdateRanges();this.data.addUpdateRange(0,this.n*7);this.data.needsUpdate=true;
    this.index.clearUpdateRanges();this.index.addUpdateRange(0,this.k);this.index.needsUpdate=true;
    this.mesh.visible=this.k>0;
  }
}
