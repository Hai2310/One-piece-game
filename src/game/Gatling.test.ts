import assert from 'node:assert/strict';
import test from 'node:test';
import {InstancedMesh, Matrix4, Vector3} from 'three';
import {GatlingStormPool} from './ElasticLimbRenderer';
import {AnimeFx} from './vfx/anime/AnimeFx';
import {Cast} from './vfx/anime/cast';
import {moveOf} from './vfx/anime/heroMoves';
import {Line} from './vfx/anime/bolts';

test('forward volleys cover both edges and the centre without dropping into the floor',()=>{
  for(const [tier,mode] of (['base','gear2','gear3','boundman','gear5'] as const).entries()){
    const pool=new GatlingStormPool();
    try{
      const fists=pool.group.children.find(o=>o instanceof InstancedMesh && o.instanceMatrix.count===24) as InstancedMesh;
      assert.ok(fists);
      const m=new Matrix4(), pos=new Vector3();
      for(const fps of [30,60]){
        pool.startStorm({formTier:tier,formMode:mode,reach:12,targetDistance:12,far:16,
          fan:.95,durationSec:1,aimedStorm:true,isAwakened:false});
        let left=false,right=false,centre=false,peak=0;
        for(let frame=0;frame<fps;frame++){
          pool.update(1/fps,frame/fps);
          let live=0;
          for(let i=0;i<fists.count;i++){
            fists.getMatrixAt(i,m);
            pos.setFromMatrixPosition(m);
            if(pos.z<.5)continue;
            live++;
            assert.ok(pos.y>.55 && pos.y<2.8,mode);
            assert.ok(Math.hypot(pos.x,pos.z)<16.1,mode);
            left ||= pos.x < -10;
            right ||= pos.x > 10;
            centre ||= Math.abs(pos.x)<.4 && pos.z>=11.7;
          }
          peak=Math.max(peak,live);
        }
        assert.ok(left && right && centre && peak>=9,JSON.stringify({mode,fps,left,right,centre,peak}));
      }
    }finally{pool.dispose();}
  }
});

test('Gear 5 W+E sends a bolt from the hand and strikes the original ground target from overhead',()=>{
  const fx=new AnimeFx();
  const to={x:12,y:0,z:-4};
  const c=new Cast(fx,{id:'luffy_post_ts',form:4,slot:'WE',tier:3,wide:true,
    at:{x:0,y:0,z:0},height:2.6,to,startup:.46,active:.28,hand:()=>({x:1,y:6,z:0})});
  const bolts:number[][]=[];
  const line=fx.line.bind(fx);
  fx.line=(...args)=>{
    if(args[0]===Line.Bolt)bolts.push(args.slice(2,8) as number[]);
    line(...args);
  };
  try{
    moveOf('luffy_post_ts',4,'WE')!(c);
    to.x=40;
    for(let i=0;i<90;i++)c.step(1/60);
    const landed=bolts.filter(b=>b[3]===12 && b[5]===-4);
    assert.ok(landed.some(b=>b[0]===1 && b[1]===6));
    assert.ok(landed.some(b=>b[1]>15 && b[4]<.5));
  }finally{fx.dispose();}
});

test('Gear 5 uses dark armour and pooled wrist arcs only while striking',async()=>{
  const {brushOf}=await import('./vfx/anime/brushes');
  const {rampRow}=await import('./vfx/anime/ramps');
  const pool=new GatlingStormPool();
  try{
    const arcs=pool.group.getObjectByName('Royal wrist arcs') as InstancedMesh;
    const fists=pool.group.children.find(o=>o instanceof InstancedMesh && o.instanceMatrix.count===24) as InstancedMesh;
    const row=()=>Array.isArray(fists.material)?null:fists.material.userData.ink.row.value;
    assert.equal(brushOf('luffy_post_ts',4).skin,'royalArmour');
    pool.startStorm({formTier:4,formMode:'gear5',reach:10,aimedStorm:true,durationSec:1,isAwakened:false,hakiCoated:false});
    for(let i=1;i<=10;i++)pool.update(1/60,i/60);
    assert.equal(row(),rampRow('royalArmour'));
    assert.ok(arcs.visible && arcs.count>0 && arcs.count<=5);
    const a=new Matrix4(), f=new Matrix4();
    for(let i=0;i<arcs.count;i++){
      arcs.getMatrixAt(i,a);
      assert.ok(Array.from({length:fists.count},(_,k)=>k).some(k=>{fists.getMatrixAt(k,f);return a.equals(f)}));
    }
    pool.clearAll();
    assert.equal(arcs.visible,false);
    pool.startStorm({formTier:0,formMode:'base',reach:10,durationSec:1,isAwakened:false,hakiCoated:false});
    pool.update(.08,.08);
    assert.equal(arcs.visible,false);
    assert.equal(row(),rampRow('skin'));
  }finally{pool.dispose();}
});
