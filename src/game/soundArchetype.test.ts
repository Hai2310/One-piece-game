import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveHeroAudioArchetype } from './SoundManager.ts';

describe('resolveHeroAudioArchetype', () => {
  it('routes skill types cleanly to elemental/weapon audio archetypes', () => {
    assert.equal(resolveHeroAudioArchetype('luffy', 'fire_fist'), 'fire_magma');
    assert.equal(resolveHeroAudioArchetype('luffy', 'diable_jambe'), 'fire_magma');
    assert.equal(resolveHeroAudioArchetype('nami', 'thunder_bolt'), 'lightning');
    assert.equal(resolveHeroAudioArchetype('kuzan', 'ice_age'), 'ice');
    assert.equal(resolveHeroAudioArchetype('whitebeard', 'quake_slam'), 'quake');
    assert.equal(resolveHeroAudioArchetype('zoro', 'iaijutsu_slash'), 'sword');
    assert.equal(resolveHeroAudioArchetype('shanks', 'conqueror_haki'), 'haki_king');
  });

  it('falls back to fighter signature archetype or martial_kick', () => {
    assert.equal(resolveHeroAudioArchetype('zoro'), 'sword');
    assert.equal(resolveHeroAudioArchetype('sanji'), 'martial_kick');
    assert.equal(resolveHeroAudioArchetype('akainu'), 'fire_magma');
    assert.equal(resolveHeroAudioArchetype('enel'), 'lightning');
    assert.equal(resolveHeroAudioArchetype('unknown_pirate'), 'martial_kick');
  });
});

it('routes live roster IDs and distinguishes slicing from freezing', () => {
  assert.equal(resolveHeroAudioArchetype('roger_king'), 'haki_king');
  assert.equal(resolveHeroAudioArchetype('luffy_post_ts'), 'rubber');
  assert.equal(resolveHeroAudioArchetype('aokiji_frost'), 'ice');
  assert.equal(resolveHeroAudioArchetype('brook_soul', 'quick_slice'), 'sword');
  assert.equal(resolveHeroAudioArchetype('brook_soul', 'ice_slash'), 'ice');
  assert.equal(resolveHeroAudioArchetype('whitebeard_quake'), 'quake');
  assert.equal(resolveHeroAudioArchetype('enel_god'), 'lightning');
});
