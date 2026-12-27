import { test } from 'node:test';
import assert from 'node:assert/strict';

/** Audio context that accepts any call and counts the nodes made. */
function fakeAudio() {
  let nodes = 0;
  const param = () => new Proxy({ value: 0 }, { get: (t, k) => (k === 'value' ? t.value : () => {}) });
  const node = (): unknown => {
    nodes++;
    const params = new Map<PropertyKey, unknown>();
    const self: unknown = new Proxy({} as Record<PropertyKey, unknown>, {
      get(t, k) {
        if (k in t) return t[k];
        if (k === 'connect') return (n: unknown) => n;
        if (['start', 'stop', 'disconnect', 'addEventListener', 'setPeriodicWave'].includes(String(k))) return () => {};
        if (!params.has(k)) params.set(k, param());
        return params.get(k);
      },
    });
    return self;
  };
  const buffer = (_ch: number, len: number) => ({ getChannelData: () => new Float32Array(Math.ceil(len)), duration: 1 });
  const ctx = new Proxy({ currentTime: 0, sampleRate: 800, state: 'running', destination: {} } as Record<PropertyKey, unknown>, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createBuffer') return buffer;
      if (['resume', 'suspend', 'close'].includes(String(k))) return () => Promise.resolve();
      return node;
    },
  });
  return { ctx, count: () => nodes };
}

test('3D emitters: silent updates make no audio nodes, and sounds reuse theirs', async () => {
  const { ctx, count } = fakeAudio();
  const g = globalThis as unknown as Record<string, unknown>;
  const before = { window: g.window, AudioContext: g.AudioContext };
  g.AudioContext = function AudioContext() { return ctx; };
  g.window = globalThis;
  try {
    const { SoundManager } = await import('./SoundManager');
    const sound = new SoundManager();
    sound.setListener(0, 0);
    sound.unlock();
    sound.playBossWave(1, 1);
    const ready = count();

    // Nine heroes updated for a second without a sound.
    for (let frame = 0; frame < 60; frame++) for (let h = 0; h < 9; h++) sound.withEmitter(h, 4, () => {});
    assert.equal(count(), ready);

    // The same sound again and again: only its own nodes are new, not the seven of a fresh 3D path.
    const costs: number[] = [];
    for (let i = 0; i < 4; i++) {
      (ctx as { currentTime: number }).currentTime += 5;
      const from = count();
      sound.playBossWave(1, 1);
      costs.push(count() - from);
    }
    const first = ready;
    assert.ok(costs[0] > 0 && costs.every((c) => c === costs[0]), String(costs));
    assert.ok(first > costs[0]);

    // Far sounds are dropped only while many others are really playing.
    let heard = 0;
    (ctx as { currentTime: number }).currentTime += 5;
    for (let i = 0; i < 30; i++) {
      const from = count();
      sound.withEmitter(20, 0, () => sound.playBossWave(20, 0));
      if (count() > from) heard++;
    }
    assert.ok(heard >= 14 && heard < 30, String(heard));
  } finally {
    Object.assign(g, before);
  }
});
