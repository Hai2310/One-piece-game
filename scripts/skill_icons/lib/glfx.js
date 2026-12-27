// Painted effects made with shaders. Every effect returns a W×W canvas with alpha.
(() => {
  const I = window.__ic, T = I.T; const W = (I.W = 384);
  const LIB = `precision highp float; varying vec2 vUv; uniform vec2 uC,uD; uniform float uS,uSeed,uA; uniform vec4 uK,uK2; uniform vec3 c0,c1,c2,c3; uniform sampler2D uMask;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n+3.17)); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=rot(.6)*p*2.03+7.1; a*=.5; } return s/.9375; }
  float fbm3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=rot(.6)*p*2.03+7.1; a*=.5; } return s/.875; }
  vec3 vor(vec2 p){ vec2 n=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),o=h22(n+g); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;id=h21(n+g+.5);} else if(d<d2)d2=d; } return vec3(d1,d2,id); }
  vec3 ramp(float t){ t=clamp(t,0.,1.); return t<.34? mix(c0,c1,t/.34) : t<.68? mix(c1,c2,(t-.34)/.34) : mix(c2,c3,(t-.68)/.32); }
  float band(float t,float n,float k){ float x=t*n; float f=fract(x); return (floor(x)+smoothstep(.5-k,.5+k,f))/n; }
  vec4 over(vec4 b, vec4 t){ return t+b*(1.-t.a); }
  #define OUT(col,al) { float _a=clamp(al,0.,1.)*uA; gl_FragColor=vec4((col)*_a,_a); }
  `;
  const FX = {
    // Background: light behind the focus, painted clouds and streaks, dark corners. uK.x: 0 zoom lines, 1 slanted rush, 2 swirl, 3 calm, 4 rays
    bg: `void main(){ vec2 p=vUv*2.-1.; vec2 q=p-uC; float r=length(q), an=atan(q.y,q.x); float m=uK.x; float s=0.;
      float cl=fbm(p*1.7+uSeed+vec2(fbm(p*2.+uSeed),0.));
      if(m<.5){ vec2 cs=vec2(cos(an),sin(an)); float k=vn(cs*7.+vec2(uSeed*3.,r*.5)); float k2=vn(cs*19.+vec2(r*.7,uSeed+4.)); s=pow(k,1.7)*.75+pow(k2,3.)*.7; s*=smoothstep(.05,.55,r); }
      else if(m<1.5){ vec2 u=vec2(dot(q,uD),dot(q,vec2(-uD.y,uD.x))); float k=vn(vec2(u.x*.8+uSeed,u.y*9.)); float k2=vn(vec2(u.x*1.3,u.y*26.+uSeed)); s=pow(k,1.6)*.8+pow(k2,3.)*.8; }
      else if(m<2.5){ float a=an+log(r+.12)*2.6; s=pow(fbm(vec2(cos(a),sin(a))*2.2+r*1.2+uSeed),1.5)*1.5; }
      else if(m<3.5){ s=cl*.55; }
      else { float k=vn(vec2(cos(an),sin(an))*4.2+uSeed*2.); s=smoothstep(.42,.9,k)*1.1*smoothstep(1.9,.1,r); }
      float g=exp(-r*r*uK.y); vec3 col=mix(c0,c1,clamp(cl*.75+.12,0.,1.)); col=mix(col,c1*1.12,s*.65); col=mix(col,c2,g*.82); col+=c2*s*g*.55; col=mix(col,c3,exp(-r*r*uK.y*5.)*uK.z);
      float vg=smoothstep(1.75,.45,length(p*vec2(1.,1.02))); col*=mix(.22,1.,vg); OUT(col,1.) }`,
    // Fire (or any energy) that grows out of a mask along uD; uS length, uK.x turbulence, uK.y sharpness, uK.z core amount
    ignite: `void main(){ vec2 p=vUv; vec2 d=normalize(uD); vec2 sd=vec2(-d.y,d.x); float m=0.,core=0.; vec2 np=vec2(dot(p,sd),dot(p,d)); 
      for(int i=0;i<18;i++){ float k=float(i)/17.; float n1=fbm3(vec2(np.x*7.,np.y*4.2-k*1.4)+uSeed)-.5; float n2=vn(vec2(np.x*19.,np.y*9.-k*2.)+uSeed*2.)-.5; vec2 o=-d*k*uS+sd*(n1*uK.x+n2*uK.x*.35)*k; float a=texture2D(uMask,p+o).a; float lick=.55+.9*fbm3(vec2(np.x*11.,np.y*5.)+uSeed); m=max(m,a*(1.-k/lick)); if(i<6) core=max(core,a*(1.-k*2.6)); }
      float t=smoothstep(0.,1.,m); float b=mix(t,band(t,5.,.3),uK.y); vec3 col=ramp(.12+b*(.62+uK.z)); col=mix(col,c3,core*uK.z); OUT(col,smoothstep(.02,.30,t)) }`,
    // Soft glow around a mask
    glow: `void main(){ float s=0.,w=0.; for(int j=0;j<20;j++){ float a=float(j)*2.399963; float r=sqrt((float(j)+.5)/20.); vec2 o=vec2(cos(a),sin(a))*r*uS; float g=exp(-r*r*1.6); s+=texture2D(uMask,vUv+o).a*g; w+=g; } s/=w; OUT(mix(c1,c2,s),s*uK.x) }`,
    // Stream of fire from uC along uD
    jet: `void main(){ vec2 p=vUv*2.-1.; vec2 q=(p-uC)/uS; float u=dot(q,uD), v=dot(q,vec2(-uD.y,uD.x)); float n=fbm(vec2(u*1.9-uSeed*3.,v*2.6+uSeed)); float n2=fbm3(vec2(u*4.6-uSeed,v*6.)); float ww=uK.x*(1.+u*uK.y); float vv=v+(n-.5)*.55*smoothstep(0.,.8,u); float t=1.-abs(vv)/max(.05,ww); if(u<0.) t=1.-length(vec2(u*1.15,v)/uK.x); t-= (n2-.5)*.75*smoothstep(-.1,.9,u); t-=smoothstep(uK.z*.55,uK.z,u)*.95; float a=smoothstep(.02,.16,t); float b=mix(t,band(t,5.,.28),uK.w); OUT(ramp(b*1.12+.08),a) }`,
    // Slash: uC centre, uS radius, uK.x angle, uK.y half span, uK.z thickness, uK.w squash
    slash: `void main(){ vec2 p=vUv*2.-1.; vec2 q=rot(uK.x)*(p-uC); q.y/=uK.w; float r=length(q)/uS, a=atan(q.y,q.x)-uK2.z; a=mod(a+3.14159,6.28318)-3.14159; float s=clamp(1.-abs(a)/uK.y,0.,1.); float lead=clamp((a/uK.y+1.)*.5,0.,1.); float th=uK.z*pow(s,.62)*(0.65+.7*lead); float d=(1.-r)/max(th,.0001); float st=vn(vec2(r*46.+uSeed,a*1.6)); float st2=vn(vec2(r*16.+uSeed*2.,a*2.6)); float body=smoothstep(-.05,.02,d)*smoothstep(1.05,.05,d+st*.35*(1.-uK2.x)); float core=smoothstep(-.03,.04,d)*smoothstep(.58,.16,d+(st2-.5)*.2); float gl=exp(-abs(1.-r)*uK2.y)*pow(s,.8); vec3 col=ramp(.36+.42*(1.-d)+st*.16); col=mix(col,c3,core*.92); float al=max(body*(.86+.14*st2),core); al*=smoothstep(0.,.07,s); col=mix(c1,col,clamp(al*1.4,0.,1.)); OUT(col,max(al,gl*.62)) }`,
    // Beam from uC along uD: uS width, uK.x length, uK.y widening, uK.z ripple
    beam: `void main(){ vec2 p=vUv*2.-1.; vec2 q=p-uC; float u=dot(q,uD), v=dot(q,vec2(-uD.y,uD.x)); float w=uS*(1.+uK.y*max(u,0.)); float n=fbm(vec2(u*3.4-uSeed*4.,v*7./uS*.12+uSeed)); float n2=vn(vec2(u*9.-uSeed*5.,v*4.)); float e=w*(1.+(n-.5)*uK.z); float t=1.-abs(v)/e; float hd=smoothstep(-uS*.95,uS*.25,u); float cap=1.-length(vec2(min(u,0.)*1.0,v))/(uS*1.12); if(u<0.) t=min(t,cap); float tail=1.-smoothstep(uK.x*.75,uK.x,u); float a=smoothstep(0.,.22,t)*tail; float g=exp(-pow(max(abs(v)-e*.7,0.)/uS*1.7,1.2))*.62*tail*smoothstep(-uS*2.,0.,u); vec3 col=ramp(t*1.25+(n2-.5)*.22+.10); col=mix(col,c3,smoothstep(.45,.75,t)); OUT(mix(c1,col,clamp(a*1.3,0.,1.)),max(a,g)) }`,
    // Funnel standing on uC; uS height, uK.x top half-width, uK.y foot half-width, uK.z lean
    tornado: `void main(){ vec2 p=vUv*2.-1.; vec2 q=(p-uC)/uS; float y=q.y; float cx=uK.z*y+sin(y*5.+uSeed)*.05*y; float w=mix(uK.y,uK.x,pow(clamp(y,0.,1.4),1.25)); float x=(q.x-cx)/w; float bend=sqrt(max(0.,1.-x*x)); float yy=y+bend*.16*w/uK.x; float tw=asin(clamp(x,-1.,1.)); float n=fbm(vec2(tw*1.25+yy*5.5+uSeed*3.,yy*8.5)); float n2=vn(vec2(tw*2.2+yy*9.,yy*28.+uSeed)); float edge=1.-abs(x)+(n-.5)*.42; float a=smoothstep(.0,.20,edge)*smoothstep(-.03,.05,y)*smoothstep(1.35,1.02,y+(n-.5)*.2); float sh=.5+.5*tw/1.57; float t=n*.8+n2*.32+.18*(1.-abs(sh-.35)*2.); OUT(ramp(band(t,6.,.35)),a*(.74+.26*n)) }`,
    // Whirl seen from above; uS radius, uK.x arms twist, uK.y black heart size, uK.z squash, uK.w angle
    vortex: `void main(){ vec2 p=vUv*2.-1.; vec2 q=rot(uK.w)*(p-uC); q.y/=uK.z; float r=length(q)/uS, a=atan(q.y,q.x); float tw=a+uK.x*log(r+.06); vec2 cc=vec2(cos(tw),sin(tw)); float n=fbm(cc*1.6+vec2(r*2.4+uSeed,uSeed)); float n2=vn(vec2(cos(tw*2.),sin(tw*2.))*2.4+vec2(r*9.,uSeed)); float t=n*.95+n2*.35-.12; t+=smoothstep(.5,.12,abs(r-uK.y*1.25))*.42; float hole=smoothstep(uK.y*1.05,uK.y*.72,r); float a2=smoothstep(1.02,.55,r+(n-.5)*.5); vec3 col=ramp(t); col=mix(col,vec3(.008,.004,.02),hole); OUT(col,max(a2*(.35+t*.95),hole)) }`,
    // Ball of energy; uS radius, uK.x 0 plasma 1 sun 2 rock, uK.y corona size
    orb: `void main(){ vec2 p=vUv*2.-1.; vec2 q=(p-uC)/uS; float r=length(q), an=atan(q.y,q.x); float z=sqrt(max(0.,1.-r*r)); vec2 s=q/(1.+z*.9); float n=fbm(s*3.2+uSeed), n2=fbm(s*6.5-uSeed+n*1.4); vec3 col; float a=0.; 
      if(uK.x<1.5){ float t=.36+.52*n2+.42*pow(1.-z,1.6)*(uK.x<.5?1.:-.35)+.22*z; col=ramp(t); float vein=smoothstep(.10,.0,abs(n2-.5)); col=mix(col,c3,vein*(uK.x<.5?.85:.4)); }
      else { vec3 v=vor(s*3.4+uSeed); float cr=smoothstep(.16,.02,v.y-v.x); float lit=clamp(dot(vec3(q,z),normalize(vec3(-.45,.6,.65))),0.,1.); col=mix(c0*.6,c1,lit*.9+.12*v.z)*(.65+.5*n2); col=mix(col,mix(c2,c3,n),cr*uK2.x); col+=c2*pow(1.-z,2.4)*uK2.x*.8; }
      a=smoothstep(1.015,.985,r); vec2 cs=vec2(cos(an),sin(an)); float fl=fbm(cs*(2.4+r*.5)+vec2(uSeed,-uSeed*2.)); float fl2=fbm3(cs*(6.5+r)+uSeed); float cor=1.-(r-1.)/max(.001,uK.y*(.45+fl*.9+fl2*.35)); cor=clamp(cor,0.,1.)*step(.98,r); vec3 cc=ramp(cor*.92); vec4 o=vec4(cc,1.)*smoothstep(0.,.42,cor); o=over(o,vec4(col,1.)*a); gl_FragColor=o*uA; }`,
    // Glass bubble; uS radius, uK.x fill, uK.y rings
    dome: `void main(){ vec2 p=vUv*2.-1.; vec2 q=(p-uC)/uS; float r=length(q); float z=sqrt(max(0.,1.-r*r)); float in1=smoothstep(1.,.985,r); float fr=pow(1.-z,2.2); float n=fbm(q*2.4+uSeed); float hl=smoothstep(.28,.0,length(q-vec2(-.42,.5))*vec2(1.).x)*.5; float ring=0.; if(uK.y>0.){ float la=asin(clamp(q.y/max(.05,1.),-1.,1.)); ring=smoothstep(.06,.0,abs(fract(la*uK.y/1.57*1.0+z*.35)-.5))*.35; } float t=fr*.9+uK.x*(.35+n*.5)+hl+ring; float ed=smoothstep(.045,.0,abs(r-.985)); float g=exp(-max(r-1.,0.)*7.)*step(1.,r)*.55; vec3 col=mix(ramp(.25+t*.7),c3,ed*.85+hl); OUT(col,max(in1*clamp(t,0.,1.),max(ed,g))) }`,
    // Puffy cartoon clouds: 14 balls from uC along uD; uS size, uK.x spread, uK.y length, uK.z light from below
    puffs: `void main(){ vec2 p=vUv*2.-1.; float best=-1.; vec3 nn=vec3(0.,0.,1.); float lay=0.; for(int i=0;i<18;i++){ float k=float(i)/17.; vec2 h=h22(vec2(float(i)*1.7+uSeed,uSeed*3.1)); vec2 c=uC+uD*(k*uK.y)+(h-.5)*2.*uK.x*(.35+k*.8); float r=uS*(.55+.75*h21(vec2(float(i),uSeed)))*(.62+.55*sin(3.14*min(1.,k*.85+.15))); vec2 q=(p-c)/r; q+=(vec2(vn(p*9.+uSeed),vn(p*9.+uSeed+5.))-.5)*.22; float d=dot(q,q); if(d<1.){ float z=sqrt(1.-d); float hh=z*r+float(i)*.012; if(hh>best){ best=hh; nn=vec3(q,z); lay=h.y; } } } if(best<0.){ gl_FragColor=vec4(0.); return; } vec3 L=normalize(vec3(-.5,.75*(1.-2.*uK.z),.55)); float l=dot(nn,L)*.5+.5; float n=fbm3(p*7.+uSeed)-.5; float t=l*.95+n*.22+(lay-.5)*.14; float e=smoothstep(.0,.22,nn.z); vec3 col=ramp(band(t,5.,.18)); OUT(mix(c0,col,e*.85+.15),1.) }`,
    // Two big light shafts / rays from uC
    rays: `void main(){ vec2 p=vUv*2.-1.; vec2 q=p-uC; float r=length(q), an=atan(q.y,q.x); vec2 cs=vec2(cos(an),sin(an)); float k=vn(cs*uK.x+uSeed*7.); float k2=vn(cs*uK.x*2.7+uSeed); float s=smoothstep(uK.y,1.,k*.72+k2*.42)*smoothstep(uS,0.,r)*smoothstep(0.,uK.z+.001,r); OUT(mix(c2,c3,s),s) }`,
    // Night sky with stars and a milky band
    galaxy: `void main(){ vec2 p=vUv*2.-1.; vec2 q=p-uC; float r=length(q), a=atan(q.y,q.x)+log(r+.15)*2.2; float n=fbm(vec2(cos(a),sin(a))*1.8+uSeed+r); float n2=fbm(p*3.+uSeed); vec3 col=mix(c0,c1,n*1.1); col=mix(col,c2,pow(n*n2,1.1)*2.4*smoothstep(1.7,.1,r)); vec2 g=floor(vUv*46.),f=fract(vUv*46.)-.5; vec2 h=h22(g+uSeed)-.5; float st=smoothstep(.16*h21(g+9.),.0,length(f-h*.7))*step(.62,h21(g+3.)); col+=vec3(1.)*st*(.4+.9*n); col=mix(col,c3,exp(-r*r*9.)*.85); OUT(col*mix(.3,1.,smoothstep(1.8,.5,length(p))),1.) }`,
    // Smooth painting filter (Kuwahara) over uMask; uS radius in pixels
    paint: `void main(){ vec2 px=vec2(1./${W}.); vec3 m[4]; vec3 s2[4]; float al=0.; vec4 c=texture2D(uMask,vUv); for(int k=0;k<4;k++){ m[k]=vec3(0.); s2[k]=vec3(0.); } for(int j=0;j<=4;j++)for(int i=0;i<=4;i++){ vec2 o=vec2(float(i),float(j))*uS*.25; vec3 a=texture2D(uMask,vUv+vec2(-o.x,-o.y)*px).rgb,b=texture2D(uMask,vUv+vec2(o.x,-o.y)*px).rgb,e=texture2D(uMask,vUv+vec2(o.x,o.y)*px).rgb,f=texture2D(uMask,vUv+vec2(-o.x,o.y)*px).rgb; m[0]+=a;s2[0]+=a*a;m[1]+=b;s2[1]+=b*b;m[2]+=e;s2[2]+=e*e;m[3]+=f;s2[3]+=f*f; } float mn=1e9; vec3 col=c.rgb; for(int k=0;k<4;k++){ m[k]/=25.; vec3 v=abs(s2[k]/25.-m[k]*m[k]); float t=v.r+v.g+v.b; if(t<mn){mn=t;col=m[k];} } gl_FragColor=vec4(mix(c.rgb,col,uK.x),c.a); }`,
    // Last touch: sharpen, contrast, colour and dark corners. uK: sharpen, contrast, saturation, vignette
    post: `void main(){ vec2 px=vec2(1./${W}.); vec3 c=texture2D(uMask,vUv).rgb; vec3 b=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++) b+=texture2D(uMask,vUv+vec2(float(i),float(j))*px*2.2).rgb; b/=9.; vec3 k=c+(c-b)*uK.x; k=clamp(k,0.,1.); k=mix(k,k*k*(3.-2.*k),uK.y); float l=dot(k,vec3(.3,.55,.15)); k=mix(vec3(l),k,uK.z); vec2 p=vUv*2.-1.; k*=mix(1.-uK.w,1.,smoothstep(1.62,.72,length(p))); gl_FragColor=vec4(clamp(k,0.,1.),1.); }`,
  };
  I.fxAdd = (o) => { Object.assign(FX, o); for (const k of Object.keys(o)) delete I.mats[k]; };
  I.mats = {};
  const hex = (h) => new T.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
  const blank = document.createElement('canvas'); blank.width = blank.height = 4; const blankTex = new T.CanvasTexture(blank);
  if (!I.maskTex) { I.maskTex = new T.CanvasTexture(document.createElement('canvas')); }
  I.gl = (name, o = {}) => {
    let m = I.mats[name]; if (!m) { m = I.mats[name] = new T.ShaderMaterial({ uniforms: { uC: { value: new T.Vector2() }, uD: { value: new T.Vector2(0, 1) }, uS: { value: 1 }, uSeed: { value: 0 }, uA: { value: 1 }, uK: { value: new T.Vector4() }, uK2: { value: new T.Vector4() }, c0: { value: null }, c1: { value: null }, c2: { value: null }, c3: { value: null }, uMask: { value: blankTex } }, vertexShader: I.VS, fragmentShader: LIB + FX[name], blending: T.NoBlending, depthTest: false, depthWrite: false }); }
    const u = m.uniforms, p = o.pal; u.uC.value.set(...(o.c || [0, 0])); const d = o.d || [0, 1], l = Math.hypot(...d) || 1; u.uD.value.set(d[0] / l, d[1] / l); u.uS.value = o.s ?? 1; u.uSeed.value = o.seed ?? 1; u.uA.value = o.a ?? 1; u.uK.value.set(...(o.k || [0, 0, 0, 0]), ...[0, 0, 0, 0].slice((o.k || [0, 0, 0, 0]).length)); u.uK2.value.set(...(o.k2 || [0, 0, 0, 0]), ...[0, 0, 0, 0].slice((o.k2 || [0, 0, 0, 0]).length)); if (p) { u.c0.value = hex(p[0]); u.c1.value = hex(p[1]); u.c2.value = hex(p[2]); u.c3.value = hex(p[3]); } else { u.c0.value = u.c1.value = u.c2.value = u.c3.value = hex(0xffffff); }
    if (o.mask) { const t = new T.CanvasTexture(o.mask); t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; u.uMask.value = t; }
    const out = I.o8(W); I.pass(m, out); if (o.mask) { u.uMask.value.dispose(); u.uMask.value = blankTex; }
    return I.readPre(out);
  };
  // premultiplied pixels -> canvas
  I.readPre = (out) => { const R = I.E.renderer, buf = new Uint8Array(W * W * 4); window.__nodraw = false; R.readRenderTargetPixels(out, 0, 0, W, W, buf); window.__nodraw = true; const c = I.cv(), x = c.getContext('2d'), d = x.createImageData(W, W), D = d.data; for (let y = 0; y < W; y++) { let s = (W - 1 - y) * W * 4, t = y * W * 4; for (let i = 0; i < W; i++, s += 4, t += 4) { const a = buf[s + 3]; if (a) { const k = 255 / a; D[t] = buf[s] * k; D[t + 1] = buf[s + 1] * k; D[t + 2] = buf[s + 2] * k; D[t + 3] = a; } } } x.putImageData(d, 0, 0); return c; };
  I.cv = (w = W, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  return Object.keys(FX).join(' ');
})()
