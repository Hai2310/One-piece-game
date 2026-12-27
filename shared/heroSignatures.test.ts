import test from 'node:test';
import assert from 'node:assert/strict';
import {getCharactersData} from '../src/game/specsLoader.ts';
import {aimUltimate,channelDuration,ultimateSpec,ultimateHits,ultimateTravel} from './ultimateTargeting.ts';
import {signatureHit,signatureBonus,signatureDefense,signatureView,signatures,newSignature,signatureGuide} from './heroSignatures.ts';
import {precisionHit,ultimateDifficulty} from './ultimateTechniques.ts';

const origin={x:0,z:0};
const actor={hp:300,maxHp:1000};
const enemy={hp:310,maxHp:1000,x:8,z:0};
test('every signature is reachable on every form, including the two Gear 4 moves',()=>{
  let count=0;
  for(const hero of getCharactersData().characters){
    const id=hero.id;
    const {route,condition}=signatures[id];
    for(const [i,form] of hero.forms.entries())for(const mode of form.subModes??['boundman']){
      const spec=ultimateSpec(id,i,mode==='snakeman');
      const cast=aimUltimate(spec,origin,{x:condition==='close'?10:spec.range,z:0},120,true)!;
      const target={...enemy,hp:condition==='kill'?0:310};
      let found=false;
      for(let j=0;j<=500;j++){
        target.x=j*.25;
        if(!ultimateHits(cast,target))continue;
        if((condition==='gold' || condition==='deep')&&!precisionHit(cast,target))continue;
        if(condition==='close' && target.x>12)continue;
        if((condition==='long'||condition==='deep') && target.x<spec.range*.75)continue;
        found=true;break;
      }
      assert.ok(found,id);
      assert.ok(ultimateDifficulty(spec,false));
      assert.ok(signatureGuide(id,true)&&signatureGuide(id,false));
      const state=newSignature();
      let now=100;
      for(const k of route){
        now+=800;
        signatureHit(id,state,now,actor,target,800,k==='Q'?'link_W_U':k==='E'?'I_neutral':'basic',
          k==='R'?cast:undefined,(spec.channel?.pulses??1)-1);
      }
      assert.equal(state.triggered,now,id+' '+i);
      // a soaring hero stays up while the rays fall and is back on the ground with the last one
      const end=ultimateTravel(cast,spec.travel==='soar'?1+channelDuration(spec)/spec.windup:1);
      if(spec.motion!=='cast')assert.ok(Math.abs(end.x-cast.target.x)<.001 && end.y===0);
      count++;
    }
  }
  assert.equal(count,109);
});
test('a missed step, a blocked hit and a repeated R cannot grant a second bonus',()=>{
  const s=newSignature(),enemy={hp:310,maxHp:1000,x:18,z:0},cast=aimUltimate(ultimateSpec('zoro',0),origin,enemy,65,false)!;
  signatureHit('zoro',s,100,actor,enemy,500,'U_neutral');
  signatureHit('zoro',s,200,actor,enemy,310,'basic');
  assert.equal(s.step,1);
  signatureHit('zoro',s,4800,actor,enemy,500,'basic');
  assert.equal(s.step,0);
  signatureHit('zoro',s,5000,actor,enemy,500,'S_U');
  signatureHit('zoro',s,5100,actor,enemy,500,'basic');
  signatureHit('zoro',s,5200,actor,enemy,500,'O_ult',cast);
  assert.equal(signatureBonus(s,5300,enemy),40);
  signatureHit('zoro',s,5300,actor,enemy,500,'basic');
  signatureHit('zoro',s,5400,actor,enemy,500,'O_ult',cast);
  assert.equal(signatureBonus(s,5400,enemy),0);
  assert.equal(signatureView(s,7200),undefined);
});
test('counter, shield and final pulse rewards are bounded',()=>{
  const s=newSignature(),enemy={hp:310,maxHp:1000,x:18,z:0},cast=aimUltimate(ultimateSpec('shanks_crimson',0),origin,enemy,65,false)!;
  signatureHit('shanks_crimson',s,500,actor,enemy,510,'basic');
  signatureHit('shanks_crimson',s,1000,actor,enemy,510,'O_ult',cast);
  assert.equal(signatureDefense(s,1500,200,500),0);
  assert.equal(signatureDefense(s,1600,200,500),200);
  assert.equal(signatureBonus(s,1700,enemy),40);
  assert.equal(signatureBonus(s,4600,enemy),0);
  const dragon=aimUltimate(ultimateSpec('kaido',1),origin,enemy,65,false)!;
  const d=newSignature();
  for(let i=0;i<6;i++)signatureHit('kaido',d,5000+i*350,actor,enemy,510,'O_ult',dragon,i);
  assert.equal(d.triggered,0);
  signatureHit('kaido',d,7100,actor,enemy,510,'O_ult',dragon,6);
  assert.equal(signatureDefense(d,7200,80,400),10);
  signatureHit('kaido',d,7200,actor,enemy,510,'O_ult',dragon,6);
  assert.equal(signatureDefense(d,7300,80,400),80);
});
