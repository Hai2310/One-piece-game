import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharactersData } from '../src/game/specsLoader.ts';
import { ultimateSpec } from './ultimateTargeting.ts';
import { activatePassive, answerBlow, chargePassive, createPassive, passiveDamage,
  passives, passiveView, phased, rewardPassive, settlePassive } from './ultimatePassives.ts';

test('every hero can prime, activate and respect the cooldown on every form',()=>{
  for(const hero of getCharactersData().characters)for(const [i,form] of hero.forms.entries()){
    const id=hero.id;
    for(const sub of form.subModes??['boundman']){
      const s=ultimateSpec(id,i,sub==='snakeman');
      const p=createPassive();
      const n=passives[id][1];
      for(let j=0;j<n;j++){
        chargePassive(id,p,j*500);
        chargePassive(id,p,j*500+20);
      }
      assert.equal(p.stacks,n);
      assert.ok(activatePassive(id,p,3000,s));
      assert.equal(p.stacks,0);
      rewardPassive(id,p,3000+Math.ceil(s.windup*1000),false);
      for(let j=0;j<n;j++)chargePassive(id,p,9000+j*500);
      assert.equal(activatePassive(id,p,14999,s),false);
      assert.equal(activatePassive(id,p,15000,s),true);
    }
  }
});

test('rapid ticks and expired stacks do not count',()=>{
  const p=createPassive();
  for(let j=0;j<9;j++)chargePassive('sanji',p,j*40);
  assert.equal(p.stacks,1);
  assert.ok(!activatePassive('sanji',p,500,ultimateSpec('sanji',0)));
  chargePassive('sanji',p,600);chargePassive('sanji',p,1200);
  assert.equal(passiveView('sanji',p,7200),null);
  assert.ok(!activatePassive('sanji',p,7200,ultimateSpec('sanji',0)));
});

test('refraction leaves a vulnerable gap and only reopens once on a real hit',()=>{
  const p=createPassive();p.stacks=4;p.expires=7000;
  activatePassive('kizaru_light',p,1000,ultimateSpec('kizaru_light',0));
  assert.ok(phased('kizaru_light',p,1719));
  assert.ok(!phased('kizaru_light',p,1720));
  rewardPassive('kizaru_light',p,1910,false);
  rewardPassive('kizaru_light',p,2150,false);
  assert.ok(phased('kizaru_light',p,2609));
  assert.ok(!phased('kizaru_light',p,2610));
});

test('debt settles once with full, half, or zero payment and clears between casts',()=>{
  for(const hit of [undefined,false,true]){
    const p=createPassive();p.stacks=4;p.expires=8000;
    activatePassive('zoro',p,1000,ultimateSpec('zoro',0));
    assert.equal(passiveDamage('zoro',p,1001,60,140,'b'),0);
    if(hit!==undefined)rewardPassive('zoro',p,1600,hit);
    assert.equal(settlePassive(p,p.until-1),undefined);
    assert.equal(settlePassive(p,p.until)?.damage,hit===undefined?140:hit?0:70);
    assert.equal(settlePassive(p,p.until+1),undefined);
  }
});

test('survival, armor and guard have bounded uses',()=>{
  const p=createPassive();p.until=900;
  assert.equal(passiveDamage('kaido',p,899,100,200,null),99);
  assert.equal(passiveDamage('kaido',p,900,100,200,null),200);
  assert.equal(passiveDamage('jinbe_tide',p,500,100,100,null),55);
  assert.equal(passiveDamage('luffy',p,500,100,100,null),0);
  assert.equal(passiveDamage('luffy',p,501,100,100,null),100);
});

test('a stance answers one blow, remembers who struck and shows how long it stands',()=>{
  const p=createPassive();p.parryUntil=1800;
  assert.equal(passiveView('kaido',p,1000)?.parry,.8);
  assert.equal(answerBlow(p,1800,'b'),false);
  assert.ok(answerBlow(p,1799,'b'));
  assert.equal(p.parriedBy,'b');
  assert.equal(answerBlow(p,1799,'c'),false);
  assert.equal(p.parriedBy,'b');
});

test('the seven gated forms accept their specific charge events and spend once',()=>{
  const hit={kind:'hero_hit'} as const;
  const taken={kind:'damage_taken'} as const;
  const q={...hit,slot:'U_neutral'},e={...hit,slot:'W_I'};
  for(const [id,form,wrong,sequence] of [
    ['brook_soul',1,taken,[hit,hit,hit,hit]],
    ['luffy_post_ts',4,{...hit,slot:'basic'},[q,e,q]],
    ['zoro',2,hit,[q,e,q,e]],
    ['katakuri_mochi',2,{...hit,distanceM:13},Array(3).fill({...hit,distanceM:12})],
    ['enel_god',2,{...hit,distanceM:13},Array(3).fill({...hit,distanceM:14})],
    ['lucci_cp0',2,q,[{...hit,slot:'W_U'},{...hit,slot:'S_U'}]],
    ['kaido',3,hit,[taken,taken,taken,taken,taken]],
  ] as const){
    const p=createPassive(),spec=ultimateSpec(id,form);
    assert.equal(ultimateSpec(id,0).requiredPassiveStacks,undefined);
    assert.equal(spec.requiredPassiveStacks,sequence.length);
    chargePassive(id,p,0,wrong);
    assert.equal(p.stacks,0);
    sequence.forEach((event,i)=>{
      assert.equal(activatePassive(id,p,500*i,spec),false);
      chargePassive(id,p,500*i,event);
      assert.equal(p.stacks,i+1,id);
    });
    assert.ok(activatePassive(id,p,3000,spec),id);
    assert.equal(p.stacks,0);
  }
});

test('alternation resets after expiry and never counts a repeated Q',()=>{
  const p=createPassive(),hit={kind:'hero_hit',slot:'W_U'} as const;
  for(const time of [0,500,6000])chargePassive('zoro',p,time,hit);
  assert.equal(p.stacks,1);
  assert.equal(p.expires,12000);
});
