import * as THREE from 'three';

// All shapes use the same 24 by 8 grid. The GPU bends it into a closed surface
// and animates its silhouette. Even a six-player clash costs one draw call.
export enum Shape { Crescent, Flame, Shard, Shell, Ring, Petal, Heart, Bolt, Star, Feather, Vortex }
const CAPACITY = 288;
const STRIDE = 20;
const vertexShader = /* glsl */ `
  uniform float clockSec, uAway;
  attribute vec4 centerYaw;
  attribute vec4 offsetTilt;
  attribute vec4 sizeKind;
  attribute vec4 hueStart;
  attribute vec4 motionLife;
  varying vec3 vHue;
  varying vec3 vPoint;
  varying vec4 vPaint;
  varying vec2 vTip;
  void main() {
    float age = (clockSec - hueStart.w) / max(0.001, motionLife.w);
    if (age < 0. || age >= 1.) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
    float u = uv.x;
    float angle = uv.y*6.2831853;
    float wave = sin(3.14159265*u);
    float a = u*6.2831853;
    vec2 disc = vec2(cos(angle),sin(angle));
    vec2 radial = vec2(cos(a),sin(a));
    float t = 2.*u-1.;
    float k = sizeKind.w;
    float open = 1. - pow(1.-age, 4.);
    float fade = 1.-smoothstep(.48,1.,age);
    float width = .35+.65*fade;
    vec3 p;
    float shell = 0.;
    float heat = .14;
    if (k == ${Shape.Crescent}.) {
      // Convex cutting edge and a recessed spine
      // Razor taper: needle tips, a white-hot cutting edge and a recessed spine
      float blade = pow(wave, 1.35);
      p = vec3(t,disc.x*blade*width, .92-1.68*t*t+disc.y*.14*blade);
      heat = pow(smoothstep(-.25,1.,disc.x),1.6);
    } else if (k == ${Shape.Flame}.) {
      float radius = pow(max(wave,0.),.56)*(1.48-1.18*u);
      p = vec3(disc.x*radius + u*(.4*sin(8.*u-age*9.)+.22*sin(16.*u-age*12.)),
               u, disc.y*radius+.44*u*u);
      heat = (1.-u)*.95;
    } else if (k == ${Shape.Shard}.) {
      float radius = min(u*5., (1.-u)*1.25);
      p = vec3(disc.x*radius,u,disc.y*radius);
      heat = u*.68;
    } else if (k == ${Shape.Shell}.) {
      p = vec3(disc.x*wave,cos(a*.5),disc.y*wave);
      shell = 1.;
    } else if (k == ${Shape.Ring}.) {
      p = vec3(radial*(1.+disc.x*.075*width),disc.y*width);
      heat = .5+.4*cos(a*3.-age*10.);
    } else if (k == ${Shape.Petal}. || k == ${Shape.Feather}.) {
      float leaf = wave*(.45+u);
      if (k == ${Shape.Feather}.) leaf *= .82+.18*cos(31.*u);
      p = vec3(disc.x*leaf+.46*u*u,u,disc.y*wave+1.8*wave);
      heat = .15+.48*wave;
    } else if (k == ${Shape.Heart}.) {
      p = vec3(radial.y*radial.y*radial.y, .81*cos(a)-.31*cos(2.*a)-.125*cos(3.*a)-.06*cos(4.*a),0.);
      p += vec3(disc.x*radial.y,disc.x*radial.x,disc.y)*.135;
      heat = .52;
    } else if (k == ${Shape.Bolt}.) {
      float edge = floor(u*24.+.5);
      float branch = sin(edge*1.72+offsetTilt.w)*.48+cos(edge*4.2)*.38;
      p = vec3(disc.x*.21*(1.-u)+branch*wave, u, disc.y*(1.-u));
      heat = .04;
    } else if (k == ${Shape.Star}.) {
      float r = .7+.3*cos(5.*a);
      p = vec3(radial*r*(1.+.15*disc.x), disc.y);
      heat = .69;
    } else {
      float b = a*1.36+age*2.6;
      p = vec3(vec2(cos(b),sin(b))*(.16+u+.14*disc.x*wave),disc.y*wave);
      heat = .3*u;
    }
    p *= sizeKind.xyz;
    float c = cos(offsetTilt.w), s = sin(offsetTilt.w);
    p.xy = mat2(c,s,-s,c)*p.xy;
    p = (p+offsetTilt.xyz)*(.46+.54*open+.19*age)+motionLife.xyz*age;
    c = cos(centerYaw.w);
    s = sin(centerYaw.w);
    p.xz = mat2(c,-s,s,c)*p.xz;
    vec4 mv = modelViewMatrix*vec4(centerYaw.xyz+p,1.);
    vPoint = mv.xyz;
    // Nothing stands between the camera and the fighters: what is well in front of them fades.
    float clear = uAway > 0. ? smoothstep(.36*uAway,.68*uAway,-mv.z) : 1.;
    vPaint = vec4(heat, fade*smoothstep(0.,.07,age)*clear, shell, k);
    vHue = hueStart.rgb;
    vTip = vec2(k == ${Shape.Crescent}. ? abs(t) : 0., age);
    gl_Position = projectionMatrix*mv;
  }
`;
const fragmentShader = /* glsl */ `
  uniform float uHot;
  varying vec3 vHue;
  varying vec3 vPoint;
  varying vec4 vPaint;
  varying vec2 vTip;
  void main() {
    vec3 n = normalize(cross(dFdx(vPoint), dFdy(vPoint)));
    float rim = 1.-abs(dot(n,normalize(-vPoint)));
    float light = dot(n,vec3(.35,.72,.55));
    float shine = smoothstep(.56,.75,rim);
    vec3 tone = vHue*(.66+.5*step(.24,light));
    float heat = vPaint.x;
    float hot = clamp(heat*heat+.32*shine,0.,1.);
    vec3 col = mix(tone,vec3(1.),hot);
    if (abs(vPaint.w-${Shape.Flame}.)<.5) {
      vec3 fire = vHue.r > vHue.b ? vec3(1.,.47,.005) : vec3(.05,.96,1.);
      col = mix(tone,fire,smoothstep(.35,.65,heat)*.76);
      hot = smoothstep(.59,.87,heat)+shine*.19;
      col = mix(col,vec3(1.),clamp(hot,0.,1.));
    }
    // HDR white core: blooms in the duel composer, saturates to white without it.
    col *= 1.+uHot*hot*hot;
    float outline = smoothstep(.81,.96,rim);
    // Crescent cuts dissolve from their tips toward the middle.
    float keep = 1.-smoothstep(1.08-vTip.y*1.05,1.2-vTip.y*1.05,vTip.x);
    float opacity = mix(.94,.08+.8*rim*rim,vPaint.z)*vPaint.y*keep;
    float occl;
    if (dot(vHue,vec3(.2126,.7152,.0722)) < .035) {
      // Dark matter: an opaque black body whose rim glows in the hue's own direction.
      vec3 glowHue = vHue/max(max(vHue.r,max(vHue.g,vHue.b)),.001);
      col = mix(vHue*.4,glowHue*1.5,clamp(outline+.4*shine,0.,1.));
      occl = .92;
    } else {
      col = mix(col,vHue*.3,outline*.85);
      occl = max(mix(.58,.12,clamp(hot,0.,1.)),outline*.8);
    }
    // Premultiplied: rgb adds light, alpha only darkens what is behind.
    gl_FragColor = vec4(col*opacity,occl*opacity);
    #include <colorspace_fragment>
  }
`;

export class StrikeShapes {
  private readonly buffer = new THREE.InstancedInterleavedBuffer(
    new Float32Array(CAPACITY * STRIDE), STRIDE
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { clockSec: { value: 0 }, uAway: { value: 0 }, uHot: { value: 1.4 } }, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private readonly color = new THREE.Color();
  private cursor = 0;
  private end = 0;
  private clock = 0;
  private shapesActive = false;

  constructor() {
    const grid = new THREE.PlaneGeometry(1, 1, 24, 8);
    this.geometry.setIndex(grid.index);
    this.geometry.setAttribute('position', grid.attributes.position);
    this.geometry.setAttribute('uv', grid.attributes.uv);
    ['centerYaw','offsetTilt','sizeKind','hueStart','motionLife'].forEach((name,i) => {
      this.geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(this.buffer,4,i*4));
    });
    this.geometry.instanceCount = 0;
    this.material.forceSinglePass = true;
    this.mesh.name = 'Strike silhouettes';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
  }

  emit(center: THREE.Vector3, yaw: number, scale: number, kind: Shape, hue: number,
       x: number, y: number, z: number, tilt: number, sx: number, sy: number, sz: number,
       vx: number, vy: number, vz: number, delay: number, life: number, gain = 1) {
    const i = (this.cursor++ % CAPACITY)*STRIDE;
    const a = this.buffer.array;
    center.toArray(a,i);
    a[i+3] = yaw;
    a[i+4] = x*scale;
    a[i+5] = y*scale;
    a[i+6] = z*scale;
    a[i+7] = tilt;
    a[i+8] = sx*scale;
    a[i+9] = sy*scale;
    a[i+10] = sz*scale;
    a[i+11] = kind;
    this.color.setHex(hue).multiplyScalar(gain).toArray(a,i+12);
    a[i+15] = this.clock+delay;
    a[i+16] = vx*scale;
    a[i+17] = vy*scale;
    a[i+18] = vz*scale;
    a[i+19] = life;
    const ranges = this.buffer.updateRanges, last = ranges[ranges.length-1];
    if (last && last.start+last.count === i) last.count += STRIDE;
    else this.buffer.addUpdateRange(i,STRIDE);
    this.buffer.needsUpdate = true;
    this.geometry.instanceCount = Math.min(CAPACITY,this.cursor);
    this.mesh.visible = this.shapesActive = true;
    this.end = Math.max(this.end,this.clock+delay+life);
  }

  /** How far the camera stands from the fighters in a duel; 0 = seen from high above or in the studio, nothing fades. */
  set away(metres: number) { this.material.uniforms.uAway.value = metres; }

  /** Children (sparks) render through this mesh, so it stays visible while they live. */
  protected childrenActive() { return false; }

  update(dt: number) {
    if (this.shapesActive) {
      this.clock += dt;
      if (this.clock >= this.end) {
        this.shapesActive = false;
        this.clock = this.end = this.cursor = this.geometry.instanceCount = 0;
        this.buffer.clearUpdateRanges();
      }
      this.material.uniforms.clockSec.value = this.clock;
    }
    this.mesh.visible = this.shapesActive || this.childrenActive();
  }

  dispose() {
    this.mesh.removeFromParent();
    this.material.dispose();
    this.geometry.dispose();
  }
}
