import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SharedAudio, sharedAudio } from './audioCore';
import { voiceMayCut, type VoiceSlot } from './BattleScore';

const slot = (kind: VoiceSlot['kind'], local: boolean): VoiceSlot => ({ kind, local });
const localCall = slot('call', true), localUlt = slot('ult', true), localGrunt = slot('grunt', true);
const remoteCall = slot('call', false), remoteUlt = slot('ult', false), remoteGrunt = slot('grunt', false);

test('voice priority: remote heroes never cut the local player', () => {
  for (const next of [remoteCall, remoteUlt, remoteGrunt]) {
    assert.equal(voiceMayCut(localCall, next), false);
    assert.equal(voiceMayCut(localUlt, next), false);
  }
});

test('voice priority: a remote ult cuts remote calls and grunts, not another ult', () => {
  assert.equal(voiceMayCut(remoteCall, remoteUlt), true);
  assert.equal(voiceMayCut(localGrunt, remoteUlt), true);
  assert.equal(voiceMayCut(remoteGrunt, remoteUlt), true);
  assert.equal(voiceMayCut(remoteUlt, remoteUlt), false);
});

test('voice priority: a local ult cuts anything', () => {
  for (const playing of [localCall, localUlt, localGrunt, remoteCall, remoteUlt, remoteGrunt]) {
    assert.equal(voiceMayCut(playing, localUlt), true);
  }
});

test('voice priority: grunts never cut a voice, calls always cut grunts, idle takes anything', () => {
  for (const playing of [localCall, remoteCall, remoteUlt, localGrunt, remoteGrunt]) {
    assert.equal(voiceMayCut(playing, localGrunt), false);
  }
  assert.equal(voiceMayCut(localGrunt, remoteCall), true);
  assert.equal(voiceMayCut(remoteCall, localCall), true);
  assert.equal(voiceMayCut(remoteUlt, localCall), false);
  assert.equal(voiceMayCut(remoteCall, remoteCall), false);
  assert.equal(voiceMayCut(localCall, localCall), false);
  for (const next of [localCall, remoteGrunt, remoteUlt]) assert.equal(voiceMayCut(null, next), true);
});

function fakeContext() {
  const calls: string[] = [];
  const node = (): Record<string, unknown> => ({
    gain: { value: 1 }, frequency: { value: 0 }, Q: { value: 0 }, threshold: { value: 0 }, knee: { value: 0 },
    ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, curve: null, oversample: 'none',
    connect: (n: unknown) => n, disconnect: () => {},
  });
  const ctx = {
    state: 'running' as AudioContextState,
    destination: node(),
    createGain: node, createBiquadFilter: node, createDynamicsCompressor: node, createWaveShaper: node,
    resume() { calls.push('resume'); this.state = 'running'; return Promise.resolve(); },
    suspend() { calls.push('suspend'); this.state = 'suspended'; return Promise.resolve(); },
    close() { calls.push('close'); return Promise.resolve(); },
  };
  return { ctx, calls };
}

test('shared audio: one context for every user, suspended (never closed) at zero users', async () => {
  const { ctx, calls } = fakeContext();
  let made = 0;
  const shared = new SharedAudio(() => { made++; return ctx as unknown as AudioContext; }, 0);
  const a = shared.acquire();
  const b = shared.acquire();
  assert.ok(a && b);
  assert.equal(a, b);
  assert.equal(made, 1);
  shared.release();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(calls, []);
  shared.release();
  shared.release(); // extra release is ignored
  assert.equal(shared.users, 0);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(calls, ['suspend']);
  assert.equal(shared.acquire(), a); // reused and resumed
  assert.deepEqual(calls, ['suspend', 'resume']);
  assert.equal(made, 1);
});

test('shared audio: a quick release + acquire does not suspend', async () => {
  const { ctx, calls } = fakeContext();
  const shared = new SharedAudio(() => ctx as unknown as AudioContext, 0);
  shared.acquire();
  shared.release();
  shared.acquire();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(calls, []);
});

test('shared audio: no Web Audio under node', () => {
  assert.equal(sharedAudio.acquire(), null);
  assert.equal(sharedAudio.users, 0);
});
