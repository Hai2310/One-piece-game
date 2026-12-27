import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharactersData } from '../src/game/specsLoader.ts';
import { MOUSE_SKILLS, MIXED_SKILLS, chainBeat, chainTiming } from './mouseCombos.ts';
import { ultimateSpec, ultimateHits } from './ultimateTargeting.ts';
import { techniques, ultimateDamage, ultimateHint, precisionHit } from './ultimateTechniques.ts';

test('every form has a reachable precision zone or a trait, with localized hints',()=>{
  for(const h of getCharactersData().characters){
    assert.equal(h.forms.length,techniques[h.id].length);
    for(const [i,form] of h.forms.entries()){
      for(const snake of form.subModes?.includes('snakeman')?[true,false]:[false]){
        const spec=ultimateSpec(h.id,i,snake);
        assert.ok(ultimateHint(spec,false) && ultimateHint(spec,true));
        const zone=spec.technique?.zone;
        if(!zone)continue;
        const cast={origin:{x:0,z:0},target:{x:spec.range,z:0},spec};
        const d=spec.radius;
        const point=zone==='edge'||zone==='belt'?{x:spec.range,z:.9*d}:
          zone==='near'?{x:spec.range*.2,z:0}:cast.target;
        const outside=zone==='axis'?{x:spec.range,z:d*.6}:
          ['core','edge','belt'].includes(zone)?{x:spec.range,z:d*.6}:{x:spec.range*.45,z:0};
        const healthy={hp:1000,maxHp:1000};
        assert.ok(ultimateHits(cast,point) && precisionHit(cast,point),form.id);
        assert.ok(ultimateHits(cast,outside) && !precisionHit(cast,outside),form.id);
        assert.equal(ultimateDamage(cast,point,healthy,healthy,100),100+(spec.technique?.precisionBonusPct??22));
        assert.equal(ultimateDamage(cast,outside,healthy,healthy,100),100);
      }
    }
  }
});

test('all mouse routes cycle stances, alternate sides and end within the active window',()=>{
  for(const h of getCharactersData().characters){
    for(const [i,form] of h.forms.entries()){
      for(const {route,hits} of [...MOUSE_SKILLS,...MIXED_SKILLS]){
        const timing=chainTiming(h.id,route,hits);
        assert.ok(timing.interval*(hits-1)<timing.active);
        const variants=new Set<number>();
        let side=0;
        for(let n=0;n<hits;n++){
          const b=chainBeat(h.id,i,route,n,n===hits-1);
          assert.ok(b.variant>=0 && b.variant<6 && b.side!==side,form.id);
          side=b.side;
          variants.add(b.variant);
        }
        assert.equal(variants.size,Math.min(6,hits),form.id);
        if(route.left===6 && route.right===6)assert.equal(variants.size,6);
      }
    }
  }
});
