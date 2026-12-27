import { precisionRatio, supportArea, SUPPORT_RADIUS } from '../../shared/ultimateTechniques';
import * as THREE from 'three';
import { channelDuration, aimUltimate, coneHalf, tailOf, type AimPoint, type UltimateCast, type UltimateSpec } from '../../shared/ultimateTargeting';
import { chargePower, chargedSpec, heldTarget } from '../../shared/ultimateSteps';

// Local coordinates are in metres. The same finite strip, wedge and annulus as
// ultimateHits are drawn on the floor, including the safe centre of an annulus.
const fragmentShader = /* glsl */ `
varying vec2 point;
uniform vec3 hue;
uniform vec2 source;
uniform float limit;
uniform float bonus, ratio, mouth;
uniform float kind, radius, span, clockTime, progress, strength;
void main() {
  float r = length(point);
  float dist = r-radius;
  if (kind==4.) {
    vec2 world=point+source;
    float border=limit>0.?length(world)-limit:max(abs(world.x),abs(world.y))+limit;
    dist=max(dist,border);
  }
  float phase = atan(point.y,point.x);
  float along = (point.y + span*.5)/max(.001,span);
  if (kind == 1. || kind == 2.) {
    float w = kind == 1. ? radius : mix(mouth,radius,along);
    dist = max(abs(point.x)-w,abs(point.y)-span*.5);
    phase = point.y*.72;
  } else if (kind == 3.) dist = max(dist,radius*.44-r);
  float aa = max(fwidth(dist),.03);
  float band = max(aa, min(.19,radius*.026));
  if (dist > band*4.) discard;
  float edge = 1.-smoothstep(band*.42,band*1.65,abs(dist));
  float inner = 1.-smoothstep(.0,band,abs(dist+band*3.3));
  float ticks = smoothstep(.59,.72,cos(phase*32.+clockTime*2.));
  float inside = 1.-smoothstep(-aa,aa,dist);
  float glow = exp(-abs(dist)/(band*3.));
  float highlight = pow(max(0.,cos(phase*4.-clockTime*3.)),12.);
  float fill = .12+.05*sin(clockTime*5.);
  if (kind == 4.) {
    fill=.014;
    edge *= .42+.58*ticks;
  } else {
    float p=kind==1.||kind==2. ? along : r/radius;
    if (kind == 3.) p=(p-.44)/.56;
    float sweep = progress<0. ? fract(clockTime*.74) : progress;
    fill += .31*(1.-smoothstep(.0,.075,abs(p-sweep)));
    if (progress>0. && p<progress) fill += .16;
    if (kind==1. || kind==2.) {
      float chevron = abs(mod(point.y+abs(point.x)*.76-clockTime*3.,3.)-1.5);
      if (abs(point.x)<min(1.4,radius*.52)) fill+=.63*(1.-smoothstep(.04,.15,chevron));
    } else if (kind==0. && r<radius*.17) {
      fill+=.74*(1.-smoothstep(.04,.13,min(abs(point.x),abs(point.y))));
    }
    if (progress>0.) {
      // Countdown: the area beats faster and the rim thickens as the impact nears.
      float urgency=smoothstep(.62,1.,progress);
      float beat=.5+.5*sin(clockTime*(14.+22.*urgency));
      fill*=1.+urgency*(.35+.65*beat);
      edge=max(edge,urgency*(1.-smoothstep(band*.5,band*3.2,abs(dist)))*(.55+.45*beat));
    }
  }
  vec3 col=mix(hue,vec3(1.),edge*(.4+.58*highlight));
  float alpha=max(inside*fill,max(edge*.95,inner*ticks*.77)+glow*.27);
  if (bonus>0.) {
    float sd=r-radius*ratio;
    if (bonus==2.) sd=-sd;
    if (bonus==3.) sd=abs(point.x)-ratio*(kind==2.?mix(mouth,radius,along):radius);
    if (bonus==4.) sd=(ratio-along)*span;
    if (bonus==5.) sd=(along-ratio)*span;
    float width=max(.06,fwidth(sd));
    float line=1.-smoothstep(width*.4,width*1.6,abs(sd));
    float gold=inside*(1.-smoothstep(-width,width,sd));
    col=mix(col,vec3(1.,.57,.045),.86*gold);
    col=mix(col,vec3(1.,.91,.45),inside*line);
    alpha=max(alpha,max(.35*gold,.93*line*inside));
  }
  gl_FragColor=vec4(col,min(1.,alpha)*strength);
  #include <colorspace_fragment>
}`;

/** Height of the camera over half the ground it has to show from top to bottom. */
const VIEW_HEIGHT=1.9;

/** One area on the ground, in the shape and size that will hit. */
export class Mark {
  private readonly mat = new THREE.ShaderMaterial({
    vertexShader:`
      varying vec2 point;
      uniform vec2 extent;
      void main() {
        point=position.xy*extent;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point.x,0.,point.y,1.);
      }`,
    fragmentShader,
    uniforms:{source:{value:new THREE.Vector2()},limit:{value:0},extent:{value:new THREE.Vector2()}, hue:{value:new THREE.Color()},
      bonus:{value:0},ratio:{value:0},kind:{value:0},mouth:{value:0},radius:{value:1},span:{value:1},clockTime:{value:0},progress:{value:-1},strength:{value:1}},
    depthTest:false, depthWrite:false, transparent:true, side:THREE.DoubleSide, toneMapped:false,
  });
  readonly mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1),this.mat);
  constructor() {
    this.mesh.visible=false;
    this.mesh.frustumCulled=false;
    this.mat.forceSinglePass=true;
    this.mesh.renderOrder=4;
  }

  set(spec:UltimateSpec, origin:AimPoint, target:AimPoint, y:number, color:number, range=false, limit=0) {
    const u=this.mat.uniforms;
    const dx=target.x-origin.x, dz=target.z-origin.z;
    const line=!range && (spec.shape==='line'||spec.shape==='cone');
    const aimed=Math.hypot(dx,dz), len=line?aimed+tailOf(spec):aimed, mid=line?len/2/Math.max(.001,aimed):1;
    const r=range ? spec.range : spec.shape==='cone'? coneHalf(spec,len):spec.radius;
    u.mouth.value=spec.mouth??0;
    u.kind.value=range?4:spec.shape==='circle'?0:spec.shape==='line'?1:spec.shape==='cone'?2:3;
    const zone=range || color===0xff505a?undefined:spec.technique?.zone;
    u.bonus.value=zone?({core:1,edge:2,belt:2,axis:3,tip:4,near:5})[zone]:0;
    u.ratio.value=zone?precisionRatio(spec)*(zone==='tip'||zone==='near'?aimed/Math.max(.001,len):1):0;
    u.source.value.set(origin.x,origin.z);
    u.limit.value=limit;
    u.radius.value=Math.max(.01,r);
    u.span.value=len;
    u.hue.value.setHex(color);
    u.extent.value.set(r*2+2,line?len+2:r*2+2);
    this.mesh.position.set(line?origin.x+dx*mid:target.x,y+.16,line?origin.z+dz*mid:target.z);
    this.mesh.rotation.y=line?Math.atan2(dx,dz):0;
    this.mesh.visible=true;
  }
  /** 0..1, for areas that only point something out. */
  set strength(v:number){this.mat.uniforms.strength.value=v;}
  tick(time:number,progress=-1) {
    this.mat.uniforms.clockTime.value=time;
    this.mat.uniforms.progress.value=progress;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

export class UltimateWarnings {
  readonly group=new THREE.Group();
  private readonly marks=Array.from({length:14},()=>({mark:new Mark(),cast:undefined as UltimateCast|undefined,color:0,age:0,duration:0,ground:0,
    /** An R held back: its area grows until it is let go. */ held:false,alive:0}));
  private cursor=0;
  constructor(){ for (const m of this.marks) this.group.add(m.mark.mesh); }
  show(cast:UltimateCast, color:number, elapsed=0, ground=0) {
    this.put(cast,cast.target,color,elapsed,ground);
    // Every place the same press goes off at.
    if(!cast.spec.shape.startsWith('l') && cast.spec.shape!=='cone')
      for(const at of (cast.also??[]).slice(0,4))this.put(cast,at,color,elapsed,ground);
  }
  private put(cast:UltimateCast, target:AimPoint, color:number, elapsed:number, ground:number) {
    const m=this.marks[this.cursor++ % this.marks.length];
    m.mark.mesh.material.depthTest=true;
    m.mark.set(cast.spec,cast.origin,target,ground,color);
    m.color=color;
    m.cast=cast;
    m.age=elapsed;
    m.ground=ground;
    m.held=false;
    m.duration=cast.spec.windup+channelDuration(cast.spec);
    m.mark.tick(elapsed,elapsed/m.duration);
    return m;
  }
  hold(cast:UltimateCast,color:number,ground:number) {
    const m=this.put(cast,cast.target,color,0,ground);
    m.held=true;
    m.alive=.2;
  }
  /** Every frame while it is held; without this the mark goes away. */
  grow(cast:UltimateCast,heldMs:number,ground:number) {
    const m=this.marks.find(m=>m.cast===cast && m.held && m.mark.mesh.visible);
    if(!m)return;
    const power=chargePower(heldMs),spec=chargedSpec(cast.spec,power);
    m.alive=.2;
    m.mark.set(spec,cast.origin,heldTarget(cast.origin,cast.target,spec)??cast.target,ground,m.color);
    m.mark.tick(heldMs/1000,.04+.9*power);
  }
  move(cast:UltimateCast,ground:number) {
    const m=this.marks.find(m=>m.cast===cast && m.mark.mesh.visible);
    if(m)m.mark.set(cast.spec,cast.origin,cast.target,ground,m.color);
  }
  update(dt:number) {
    for (const m of this.marks) if (m.mark.mesh.visible) {
      if (m.held) {
        if((m.alive-=dt)<=0)m.mark.mesh.visible=false;
        continue;
      }
      m.age+=dt;
      m.mark.tick(m.age,m.age/m.duration);
      if (m.age>=m.duration) m.mark.mesh.visible=false;
    }
  }
  clear(){ for(const m of this.marks) m.mark.mesh.visible=false; }
  dispose(){ for(const m of this.marks) m.mark.dispose(); this.group.removeFromParent(); }
}

export class UltimateView {
  private readonly range=new Mark();
  private readonly area=new Mark();
  private readonly support=new Mark();
  private readonly ray=new THREE.Raycaster();
  private readonly ground=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  private readonly cursor=new THREE.Vector2();
  private readonly point=new THREE.Vector3();
  private readonly aimCamera=new THREE.PerspectiveCamera(48,1,.1,900);
  private time=0;
  private previousCursor='';
  private pos?:{x:number; y:number};
  /** Aimed by dragging the R button: a spot on the ground instead of a pointer on the screen. */
  private spot?:AimPoint;
  private spec?:UltimateSpec;
  private square=false;
  private bounds=0;
  private activeCamera?:THREE.Camera;
  private yaw=0;
  private tracking?:UltimateCast;
  private trackTime=0;
  private readonly eye=new THREE.Vector3();
  private readonly goal=new THREE.Vector3();
  /** An R that is drawn back: the tactical picture stays, closer to the hero and the side it was aimed at. */
  private held?:{at:AimPoint; mouse?:{x:number;y:number}; target:AimPoint; spec:UltimateSpec; time:number};
  private readonly shot={x:0,z:0,h:0};
  /** Where the held picture looked: the strike goes on from there. */
  private readonly gaze={x:0,z:0};
  /** The place to look at and the height from which all the ground a line or a cone strikes is seen, heads and bars included. */
  private frameStrike(o:AimPoint,q:AimPoint,s:UltimateSpec,aspect:number) {
    const dx=q.x-o.x,dz=q.z-o.z,d=Math.hypot(dx,dz)||1,long=s.shape==='line'||s.shape==='cone';
    // Of a long one the first part is enough: from any higher up nobody could be told apart.
    const len=long?Math.min(s.full?Math.max(31,this.pointed+5):1e3,d+tailOf(s)):d+s.radius,wide=s.shape==='cone'?coneHalf(s,len):s.radius;
    const over=Math.abs(dx*Math.sin(this.yaw)+dz*Math.cos(this.yaw))/d,across=Math.abs(dx*Math.cos(this.yaw)-dz*Math.sin(this.yaw))/d;
    const half=len/2,up=over*half+across*wide+2.5,side=(across*half+over*wide+2.5)*1.1/Math.max(.4,aspect);
    const h=this.shot.h=Math.max(22,Math.max(up,side)*VIEW_HEIGHT);
    // Leaning over, the camera sees less of the near side: the middle of the strike lies above the middle of the picture.
    const mid=s.full?half*.9:half;
    this.shot.x=o.x+dx/d*mid+h*.1*Math.sin(this.yaw);
    this.shot.z=o.z+dz/d*mid+h*.1*Math.cos(this.yaw);
    return this.shot;
  }
  get holding() { return !!this.held; }
  get following() { return !!this.tracking || !!this.held; }
  private framedAt=-1e9;
  /** The way to the right in the picture that is shown now: the movement keys mean this, not the camera behind it. */
  get right():[number,number,number] { return [Math.cos(this.yaw),0,-Math.sin(this.yaw)]; }
  /** An R without an aim step starts from the fight camera, not from wherever the last aim looked. */
  private take(camera?:THREE.PerspectiveCamera) {
    if(!camera || this.held || this.tracking || performance.now()-this.framedAt<150) return;
    const back=camera.getWorldDirection(this.point),view=this.aimCamera;
    this.yaw=Math.atan2(-back.x,-back.z);
    view.aspect=camera.aspect;
    view.layers.mask=camera.layers.mask;
    view.position.copy(camera.position);
    view.quaternion.copy(camera.quaternion);
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
  }
  hold(cast:UltimateCast,camera?:THREE.PerspectiveCamera) {
    this.take(camera);
    const {target:q,spec}=cast;
    this.tracking=undefined;
    this.held={at:{x:q.x,z:q.z},mouse:this.pos && {...this.pos},target:{x:q.x-cast.origin.x,z:q.z-cast.origin.z},spec,time:0};
    this.eye.copy(this.aimCamera.position);
  }
  holdFrame(camera:THREE.PerspectiveCamera,origin:AimPoint,dt:number) {
    const k=this.held;
    if(!k)return camera;
    const p=Math.min(1,(k.time+=dt)/.45),t=p*p*(3-2*p),view=this.aimCamera;
    // Down to the hero who gathers the blow, then slowly back with the ground it will reach.
    // The place does not depend on the pointer, or the two would chase each other.
    const spec=chargedSpec(k.spec,chargePower(k.time*1000)),q={x:origin.x+k.target.x,z:origin.z+k.target.z};
    const shot=this.frameStrike(origin,heldTarget(origin,q,spec)??q,spec,view.aspect),{h}=shot;
    const x=origin.x+(shot.x-origin.x)*t,z=origin.z+(shot.z-origin.z)*t;
    this.goal.set(x+h*.42*Math.sin(this.yaw),h,z+h*.42*Math.cos(this.yaw));
    view.position.lerpVectors(this.eye,this.goal,t);
    view.lookAt(this.gaze.x=x,0,this.gaze.z=z);
    view.updateMatrixWorld();
    return view;
  }
  follow(cast:UltimateCast,camera?:THREE.PerspectiveCamera) {
    this.take(camera);
    // Short casts stay in the fight camera, unless the picture has to come back from above.
    if (!this.held && Math.hypot(cast.target.x-cast.origin.x,cast.target.z-cast.origin.z)<17) return;
    if(!this.held){this.gaze.x=cast.origin.x;this.gaze.z=cast.origin.z;}
    this.held=undefined;
    this.tracking=cast;
    this.trackTime=0;
    this.eye.copy(this.aimCamera.position);
  }
  stopFollowing() {this.tracking=this.held=undefined;}
  /** The picture follows a beam that is being turned. */
  steer(target:AimPoint) {
    if(!this.tracking)return;
    this.tracking.target.x=target.x;
    this.tracking.target.z=target.z;
  }
  /** Ground under the pointer, as seen through the camera that draws right now. */
  underPointer(camera:THREE.PerspectiveCamera,height:number,out:AimPoint):boolean {
    if(!this.pos)return false;
    const k=this.held;
    if(k?.mouse){
      // The picture moves, the hand has not: it still means the same place.
      if(Math.hypot(this.pos.x-k.mouse.x,this.pos.y-k.mouse.y)<6){out.x=k.at.x;out.z=k.at.z;return true;}
      k.mouse=undefined;
    }
    const rect=this.canvas.getBoundingClientRect();
    this.cursor.set((this.pos.x-rect.left)*2/rect.width-1,1-(this.pos.y-rect.top)*2/rect.height);
    this.ray.setFromCamera(this.cursor,this.following?this.aimCamera:camera);
    this.ground.constant=-height;
    if(!this.ray.ray.intersectPlane(this.ground,this.point))return false;
    out.x=this.point.x;
    out.z=this.point.z;
    return true;
  }
  followFrame(camera:THREE.PerspectiveCamera,dt:number) {
    const cast=this.tracking;
    if (!cast) return camera;
    this.trackTime+=dt;
    const view=this.aimCamera;
    const p=Math.min(1,this.trackTime/(cast.spec.windup*.82));
    const t=p*p*(3-2*p);
    const {origin:o,target:q,spec:s}=cast;
    const long=s.shape==='line'||s.shape==='cone',shot=this.frameStrike(o,q,s,view.aspect);
    const x=long?shot.x:q.x, z=long?shot.z:q.z;
    const h=long?shot.h:Math.max(22,s.radius*2.7/Math.min(1,view.aspect));
    this.goal.set(x+h*.55*Math.sin(this.yaw),h,z+h*.55*Math.cos(this.yaw));
    view.position.lerpVectors(this.eye,this.goal,t);
    view.lookAt(this.gaze.x+(x-this.gaze.x)*t,0,this.gaze.z+(z-this.gaze.z)*t);
    // Long enough to see the blow go off where it struck.
    const back=Math.min(1,Math.max(0,(this.trackTime-s.windup-channelDuration(s)-.34)/.4));
    view.position.lerp(camera.position,back*back*(3-2*back));
    view.quaternion.slerp(camera.quaternion,back*back*(3-2*back));
    if(back===1) this.stopFollowing();
    return view;
  }
  private heightAt:(x:number,z:number)=>number=()=>0;
  get active(){return !!this.spec;}

  constructor(private readonly canvas:HTMLCanvasElement, scene:THREE.Scene) {
    scene.add(this.area.mesh,this.range.mesh,this.support.mesh);

  }

  start(spec:UltimateSpec, square:boolean, bounds:number,
        heightAt:(x:number,z:number)=>number) {
    this.stopFollowing();
    this.activeCamera=undefined;
    this.spec=spec;
    this.square=square;
    this.bounds=bounds;
    this.heightAt=heightAt;
    this.time=0;
    this.spot=undefined;
    this.previousCursor=this.canvas.style.cursor;
    this.canvas.style.cursor='crosshair';

  }

  aimAt(x:number,z:number){
    this.spot={x,z};
  }

  move(x:number,y:number){
    if (!this.pos) this.pos={x,y};
    else {this.pos.x=x;this.pos.y=y;}
  }

  /** How far away the place was that the last R was pointed at; it may run on much further. */
  private pointed=0;
  pick(origin:AimPoint): UltimateCast|null {
    const cast=this.pointAt(origin),at=this.spot??this.point;
    if(cast)this.pointed=Math.min(cast.spec.range,Math.hypot(at.x-origin.x,at.z-origin.z));
    return cast;
  }
  private pointAt(origin:AimPoint): UltimateCast|null {
    const spec=this.spec;
    if (spec && this.spot) return aimUltimate(spec,origin,this.spot,this.bounds,this.square);
    if (!spec || !this.activeCamera || !this.pos) return null;
    const rect=this.canvas.getBoundingClientRect();
    this.cursor.set((this.pos.x-rect.left)*2/rect.width-1,1-(this.pos.y-rect.top)*2/rect.height);
    this.ray.setFromCamera(this.cursor,this.activeCamera);
    this.ground.constant=0;
    if(!this.ray.ray.intersectPlane(this.ground,this.point)) return null;
    this.ground.constant=-this.heightAt(this.point.x,this.point.z);
    if(!this.ray.ray.intersectPlane(this.ground,this.point)) return null;
    return aimUltimate(spec,origin,this.point,this.bounds,this.square);
  }

  frame(camera:THREE.PerspectiveCamera, origin:AimPoint, dt:number) {
    if(!this.spec) return camera;
    this.framedAt=performance.now();
    this.time+=dt;
    const spec=this.spec;
    // Separate tactical camera: never modify the combat camera's zoom or follow state.
    const view=this.aimCamera;
    view.aspect=camera.aspect;
    view.layers.mask=camera.layers.mask;
    const dist=Math.min(spec.range+spec.radius*.42,this.square?166:this.bounds+Math.hypot(origin.x,origin.z)+1.5);
    const height=Math.max(22,dist*2.5/Math.min(1,view.aspect));
    const back=camera.getWorldDirection(this.point);
    if (!this.activeCamera) this.yaw=Math.atan2(-back.x,-back.z);
    const yaw=this.yaw;
    view.position.set(origin.x+height*.27*Math.sin(yaw),height,origin.z+height*.27*Math.cos(yaw));
    view.lookAt(origin.x,0,origin.z);
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
    this.activeCamera=view;
    const h=this.heightAt(origin.x,origin.z);
    this.range.set(spec,origin,origin,h,0x57e9ff,true,this.square?-this.bounds:this.bounds);
    this.range.tick(this.time);
    this.support.mesh.visible=false;
    const cast=this.pick(origin);
    if(cast){
      const {x,z}=cast.target;
      this.area.set(spec,origin,cast.target,this.heightAt(x,z),0x23f3e1);
      this.area.tick(this.time);
      if(this.square && supportArea(spec)) {
        this.support.set({...spec,range:SUPPORT_RADIUS},cast.target,cast.target,this.heightAt(x,z),0x48ff9d,true,-this.bounds);
        this.support.tick(this.time);
      }
    } else if (this.spot || this.pos) {
      const {x,z}=this.spot ?? this.point;
      this.area.set(spec,origin,{x,z},this.heightAt(x,z),0xff505a);
      this.area.tick(this.time);
    } else this.area.mesh.visible=false;
    return view;
  }
  cancel(){
    if(!this.active)return;
    this.spec=undefined;
    this.canvas.style.cursor=this.previousCursor;
    this.support.mesh.visible=this.area.mesh.visible=this.range.mesh.visible=false;
  }
  dispose(){this.cancel();this.support.dispose();this.area.dispose();this.range.dispose();}
}
