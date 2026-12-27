import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog';
import { getFormSyncProfile } from './FormSyncProfiles';
import { StrikeEffects, strikeColor } from './StrikeEffects';
import { ComboEffects } from './ComboEffects';
import type { VFXManager } from './VFXManager';

const origin = new THREE.Vector3(7, 1, -2);
const source = new THREE.Vector3(7.8, 2.5, -1.1);

test('all fighters emit finite geometry for both quality tiers, clean up and can restart', () => {
  const fx = new StrikeEffects();
  const geo = fx.mesh.geometry;
  const data = (geo.attributes.centerYaw as THREE.InterleavedBufferAttribute).data;
  for (const hero of ALL_FIGHTER_IDS) {
    for (const low of [false,true]) for (let form = 0; form <= 4; form++) {
      const profile = getFormSyncProfile(hero, form);
      for (const phase of ['swing', 'finish', 'hit'] as const) {
        fx.burst(hero, profile, source, 1.2, -1, 3, low, phase);
        assert.ok(fx.mesh.visible && geo.instanceCount > 0, hero);
        assert.ok(data.array.slice(0, data.stride * geo.instanceCount).every(Number.isFinite), hero);
        assert.equal(geo.attributes.centerYaw.getY(0), source.y);
        fx.update(.16);
        assert.ok(fx.mesh.visible);
        fx.update(.6);
        assert.equal(geo.instanceCount, 0);
        assert.equal(fx.mesh.visible, false);
      }
    }
  }
  fx.dispose();
});

test('simultaneous strikes stay inside the preallocated GPU buffer', () => {
  const fx = new StrikeEffects();
  const geo = fx.mesh.geometry;
  const profile = getFormSyncProfile('zoro', 1);
  for (let i=0; i<60; i++) fx.burst('zoro',profile,origin,i,1,4,false,'finish');
  assert.equal(geo.instanceCount,geo.attributes.sizeKind.count);
  fx.dispose();
});

test('form changes switch heat and sword palette and Gear 4 submode geometry', () => {
  for (const hero of ['sanji','zoro'] as const) {
    const colors = [0,1,2].map(i => strikeColor(hero,getFormSyncProfile(hero,i)));
    assert.equal(new Set(colors).size,3);
  }
  const fx = new StrikeEffects();
  const shapes = ['boundman','snakeman'].map(mode => {
    const profile = getFormSyncProfile('luffy_post_ts',3,'luffy_gear4_'+mode);
    fx.burst('luffy_post_ts',profile,origin,0,1,3,false,'swing');
    const kind = fx.mesh.geometry.attributes.sizeKind.getW(0);
    fx.update(1);
    return kind;
  });
  assert.notEqual(shapes[0],shapes[1]);
  fx.dispose();
});

test('mouse combo starts at the sampled animated limb even at a rotated yaw', () => {
  const combos = new ComboEffects({ reducedStrikeFx: true } as VFXManager);
  combos.beat('sanji',origin,1.23,0x6666ff,{ left: 6, right: 6, key: 'test' },
    0,false,4,1.6,getFormSyncProfile('sanji',2),source);
  assert.ok(combos.art.group.children[0].position.distanceTo(source)<.00001);
  combos.art.dispose();
  combos.ribbons.dispose();
});

test('combo silhouettes stay finite, have depth and recycle across all hero forms',()=>{
  const art=new ComboEffects({} as VFXManager).art;
  for(const hero of ALL_FIGHTER_IDS)for(const low of [false,true])for(let form=0;form<=4;form++){
    const profile=getFormSyncProfile(hero,form);
    for(let right=1;right<=6;right++){
      art.play(hero,form,profile,{left:3,right,key:'test',family:right%4},right,right%2===0,source,origin,.87,low);
      const mesh=art.group.children[0] as THREE.Mesh;
      const pos=mesh.geometry.getAttribute('position');
      const n=mesh.geometry.drawRange.count;
      assert.ok(n>0 && n<=mesh.geometry.index!.count,hero);
      let lo=Infinity,hi=-Infinity;
      const last=mesh.geometry.index!.getX(n-2);
      for(let i=0;i<=last;i++){
        assert.ok(Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)),hero);
        lo=Math.min(lo,pos.getZ(i));hi=Math.max(hi,pos.getZ(i));
      }
      assert.ok(hi-lo>.05,hero);
      art.update(.09);
      assert.ok(mesh.visible && Number.isFinite(mesh.position.length()+mesh.rotation.z),hero);
      art.update(1);
      assert.equal(mesh.visible,false);
    }
  }
  assert.equal(art.group.children.length,1);
  art.dispose();
  assert.equal(art.group.children.length,0);
});

test('empowered follow-ups and layered hit sparks stay finite and expire for every hero and kind', () => {
  const fx = new StrikeEffects();
  const sparks = (fx.sparks.mesh.geometry.attributes.iPos as THREE.InterleavedBufferAttribute).data;
  const kinds = ['reach','cleave','wave','pierce','nova','spin','burst','slam','shadow','chain','dash','return','field','boomerang','hook','ricochet','echo','swap','guard'];
  for (const hero of ALL_FIGHTER_IDS) {
    for (const kind of kinds) fx.empowered(hero, getFormSyncProfile(hero, 1), kind, origin, .7, 9, 2, 0x22c55e, 1, kind === 'wave');
    fx.burst(hero, getFormSyncProfile(hero, 2), source, .3, 1, 4, false, 'hit');
    assert.ok(fx.mesh.visible && fx.sparks.mesh.visible, hero);
    assert.ok(sparks.array.every(Number.isFinite), hero);
    fx.update(.8);
    assert.equal(fx.mesh.visible, false, hero);
    assert.equal(fx.sparks.mesh.visible, false, hero);
  }
  fx.dispose();
});

test('combo beats count up per striker and reset after a pause', () => {
  const fx = new StrikeEffects();
  const beats = [0,1,2,3].map(() => { const b = fx.comboBeat('zoro', origin, 'hit'); fx.update(.3); return b; });
  assert.deepEqual(beats, [1,2,3,4]);
  assert.equal(fx.comboBeat('sanji', origin, 'hit'), 1);
  fx.update(1.5);
  assert.equal(fx.comboBeat('zoro', origin, 'hit'), 1);
  fx.dispose();
});

test('swing trails draw for every hero, with afterimages on heavy swings', () => {
  const strikes = new StrikeEffects();
  const combos = new ComboEffects({ strikes, reducedStrikeFx: false } as unknown as VFXManager);
  for (const hero of ALL_FIGHTER_IDS) {
    combos.trace(hero, origin, source, .4, -1, strikeColor(hero, getFormSyncProfile(hero, 1)), 2, getFormSyncProfile(hero, 1));
    assert.ok(combos.ribbons.mesh.visible, hero);
    combos.ribbons.update(1);
    assert.equal(combos.ribbons.mesh.visible, false, hero);
  }
  combos.ribbons.dispose();
  strikes.dispose();
});
