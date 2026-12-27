import type { Vector3 } from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import { HERO_STROKES, type MouseRoute } from '../../shared/mouseCombos';

const {sin,cos,PI}=Math;
const planes=[0,.72,-.45,1.16,-.94,.32,-1.26];
const lanes=[1,2,3,2,3,2];
const reach=[1.1,1.55,1.22,1.35,1.32,1.52];

// One curve drives both the moving strike and its wake. Snapshot only scalar
// parameters here; the caller owns the start/end vectors and the output buffer.
export function comboPath(hero:FighterId, form:number, snake:boolean, route:MouseRoute,
  side:number, beat:number, final:boolean, yaw:number){
  const {left,right,family}=route;
  const bank=(family??-1)+1;
  const lean=HERO_STROKES[hero][2];
  const roll=planes[bank]+lean*.53+form*.43+(snake?1.77:0)+beat*.29;
  const radius=reach[left-1]*(final?1:.54);
  const dx=sin(yaw),dz=cos(yaw),a=cos(roll),b=sin(roll);
  const count=lanes[left-1];
  return {count,roll,sample(t:number,lane:number,start:Vector3,end:Vector3,out:Vector3){
    const w=PI*t, envelope=sin(w)*radius, phase=lane*2*PI/count;
    let x=0,y=0;
    switch(left){
      case 1: x=cos(2*w); y=sin(2*w); break;
      case 2: x=1.63*cos(w+phase); y=.65*cos(phase); break;
      case 3: x=1.24*cos(phase); y=1.12*sin(phase)+.44; break;
      case 4: x=sin(2*w+phase); y=1.58+.57*cos(2*w+phase); break;
      case 5: x=cos(4*w+phase); y=sin(4*w+phase); break;
      case 6: x=1.46*cos(3*w+phase); y=1.3+sin(3*w+phase); break;
    }
    const across=x*a-y*b, up=x*b+y*a;
    x=across; y=up;
    switch(right){
      case 1: x*=1.35-t; y*=1.35-t; break;
      case 2: x+=1.6; y*=.46; break;
      case 3: y=y*.53-.8*cos(w); x+=.55; break;
      case 4: x+=.71*sin(5*w); y+=.55*cos(5*w); break;
      case 5: y=1.94+.65*y; x*=.66; break;
      case 6: x+=cos(2*w)*1.13; y+=1.35*sin(w); break;
    }
    if(snake)x+=.78*sin(7*w);
    if(family===5)y+=1.38;
    if(family===4)x+=cos(w);
    out.lerpVectors(start,end,t);
    out.x+=side*dz*x*envelope;
    out.z-=side*dx*x*envelope;
    out.y=Math.max(Math.min(start.y,end.y)-1.1,out.y+y*envelope);
    return out;
  }};
}
