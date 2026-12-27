import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {getCharactersData} from './specsLoader.ts';
import {MIXED_SKILLS,MOUSE_SKILLS,chainBeat} from '../../shared/mouseCombos.ts';
import {comboPath} from './comboPath.ts';

test('all 252 input chains have distinct final trajectories and reach contact for every stance',()=>{
  const start=new Vector3(0,1,0), end=new Vector3(0,1.5,6), out=new Vector3();
  for(const h of getCharactersData().characters){
    for(const [form,spec] of h.forms.entries()){
      for(const snake of spec.subModes?.includes('snakeman')?[true,false]:[false]){
        const shapes=new Set<string>();
        for(const {route,hits} of [...MOUSE_SKILLS,...MIXED_SKILLS]){
          const {side}=chainBeat(h.id,form,route,hits-1,true,snake);
          const path=comboPath(h.id,form,snake,route,side,hits-1,true,0);
          const points=[];
          for(let lane=0;lane<path.count;lane++){
            for(const t of [0,.19,.41,.63,.86,1]){
              path.sample(t,lane,start,end,out);
              if(t===0||t===1)assert.ok(out.distanceTo(t===0?start:end)<1e-6);
              points.push(Math.round(out.x*20),Math.round(out.y*20));
            }
          }
          shapes.add(points.join(','));
        }
        assert.equal(shapes.size,252,spec.id);
      }
    }
  }
});
