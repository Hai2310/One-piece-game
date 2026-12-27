/**
 * Shared Web Audio core. SoundManager (combat SFX, voices, battle music) and MobaAudio (rift
 * score, stingers) used to open one AudioContext each; the OS summed the two mixes with no
 * headroom, so loud team fights clipped. Now both connect to one context and one final limiter.
 *
 * The builders take any BaseAudioContext and never touch window/document, so they import under
 * node and render the same chain in an OfflineAudioContext for measurement.
 */

const BUTTERWORTH_Q_DB = -3.01; // lowpass/highpass Q is in dB in Web Audio; -3.01 dB = 1/sqrt(2)

// Soft-clip curve over [-CLIP_RANGE, CLIP_RANGE]: exact unity up to -1 dBFS, then a tanh knee
// that never reaches full scale.
const CLIP_RANGE = 1.6;
const CLIP_KNEE = 0.89;
const CLIP_CEILING = 0.995;
let clipCurve: Float32Array<ArrayBuffer> | null = null;
function softClipCurve(): Float32Array<ArrayBuffer> {
  if (clipCurve) return clipCurve;
  const n = 4097;
  const curve = new Float32Array(n);
  const room = CLIP_CEILING - CLIP_KNEE;
  for (let i = 0; i < n; i++) {
    const x = CLIP_RANGE * ((2 * i) / (n - 1) - 1);
    const a = Math.abs(x);
    curve[i] = a <= CLIP_KNEE ? x : Math.sign(x) * (CLIP_KNEE + room * Math.tanh((a - CLIP_KNEE) / room));
  }
  return (clipCurve = curve);
}

/**
 * Final output stage: input -> 25 Hz high-pass -> brick-wall-ish limiter -> makeup trim ->
 * soft clipper -> destination. Returns the node every module connects to instead of
 * ctx.destination.
 * - The high-pass strips sub-sonic energy of the synth sub drops so it cannot drive the
 *   limiter (gain riding on 30 Hz waves is audible as distortion) or duck the voices.
 * - DynamicsCompressor adds automatic makeup gain (+0.85 dB here) and overshoots on instant
 *   attacks (+1.4 dBFS on a +12 dB noise burst in Chrome). The trim takes the makeup back out
 *   (unity below the threshold) and the clipper, transparent under -1 dBFS, keeps any
 *   remaining overshoot under full scale instead of letting the DAC hard-clip it.
 */
export function buildFinalLimiter(ctx: BaseAudioContext, destination: AudioNode): GainNode {
  const input = ctx.createGain();
  const rumble = ctx.createBiquadFilter();
  rumble.type = 'highpass';
  rumble.frequency.value = 25;
  rumble.Q.value = BUTTERWORTH_Q_DB;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  // -0.85 dB makeup back out, and scale into the clipper's curve domain.
  const trim = ctx.createGain();
  trim.gain.value = Math.pow(10, -0.85 / 20) / CLIP_RANGE;
  const clipper = ctx.createWaveShaper();
  clipper.curve = softClipCurve();
  clipper.oversample = 'none';
  input.connect(rumble).connect(limiter).connect(trim).connect(clipper).connect(destination);
  return input;
}

export interface VoiceBus {
  /** Voice sources connect here (one per-source fade gain each). */
  input: GainNode;
  /** Listener volume after the compressor: voice x master, 0 when muted. Default 1. */
  output: GainNode;
  compressor: DynamicsCompressorNode;
  /** Every node of the bus, for disconnecting it from a shared context. */
  nodes: AudioNode[];
}

/**
 * Bus level after the voice compressor. Web Audio's compressor adds automatic makeup gain
 * ((1 / gain at 0 dBFS) ^ 0.6, about +7.4 dB for these settings), so the trim takes that
 * back out and sets the call peak. Gain math in BattleScore.ts.
 */
export const VOICE_TRIM = 1.6;

/**
 * Dedicated voice chain. VOICEVOX synthesises at 24 kHz, so the calls carry their energy
 * below 1 kHz and little 2-5 kHz presence: in a loud mix they sound small and muffled.
 * EQ lifts the consonant band instead of turning the whole voice up, then a gentle compressor
 * evens out the peaky (12 dB crest) shouts. The bus bypasses the SFX/music glue compressor,
 * so explosions no longer pump the voice down.
 */
export function buildVoiceBus(ctx: BaseAudioContext, out: AudioNode): VoiceBus {
  const input = ctx.createGain();
  const rumble = ctx.createBiquadFilter();
  rumble.type = 'highpass'; // plosive thumps and handling rumble only trigger the compressor
  rumble.frequency.value = 90;
  rumble.Q.value = BUTTERWORTH_Q_DB;
  const box = ctx.createBiquadFilter();
  box.type = 'peaking'; // boxy low-mids mask the SFX body and add nothing to intelligibility
  box.frequency.value = 250;
  box.Q.value = 1;
  box.gain.value = -2;
  const presence = ctx.createBiquadFilter();
  presence.type = 'peaking'; // consonants: what makes a call readable over explosions
  presence.frequency.value = 3000;
  presence.Q.value = 0.9;
  presence.gain.value = 3.5;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf'; // content stops near 11.5 kHz; a little air keeps it from sounding dull
  air.frequency.value = 7000;
  air.gain.value = 2;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 6;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.12;
  const trim = ctx.createGain();
  trim.gain.value = VOICE_TRIM;
  const output = ctx.createGain();
  input.connect(rumble).connect(box).connect(presence).connect(air).connect(compressor)
    .connect(trim).connect(output).connect(out);
  return { input, output, compressor, nodes: [input, rumble, box, presence, air, compressor, trim, output] };
}

/** Disconnects nodes, ignoring ones already gone. */
export function disconnectAll(nodes: Iterable<AudioNode | null | undefined>): void {
  for (const n of nodes) {
    try {
      n?.disconnect();
    } catch {
      // already disconnected
    }
  }
}

export interface AudioCore {
  readonly ctx: AudioContext;
  /** Sum point of the whole game mix; connect module outputs here, never to ctx.destination. */
  readonly input: GainNode;
}

function browserContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor({ latencyHint: 'balanced' });
  } catch {
    try {
      return new Ctor();
    } catch {
      return null;
    }
  }
}

/**
 * Ref-counted owner of the one game AudioContext. At zero users the context is suspended,
 * never closed: reopening contexts is slow and browsers cap how many a page may create.
 */
export class SharedAudio {
  private core: AudioCore | null = null;
  private refs = 0;
  private idle: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly make: () => AudioContext | null = browserContext,
    /** Grace period before suspending, so a teardown + restart does not bounce the device. */
    private readonly idleMs = 1500
  ) {}

  /** The shared core, created on first use; null without Web Audio (SSR, node tests). */
  acquire(): AudioCore | null {
    if (!this.core) {
      const ctx = this.make();
      if (!ctx) return null;
      this.core = { ctx, input: buildFinalLimiter(ctx, ctx.destination) };
    }
    this.refs++;
    this.cancelIdle();
    // Resumes after an idle suspend; before the first user gesture each module's own unlock does it.
    if (this.core.ctx.state === 'suspended') this.core.ctx.resume().catch(() => {});
    return this.core;
  }

  /** Call once per acquire, after disconnecting your nodes from `input`. */
  release(): void {
    if (this.refs <= 0) return;
    this.refs--;
    if (this.refs > 0 || !this.core) return;
    this.cancelIdle();
    this.idle = setTimeout(() => {
      this.idle = null;
      const ctx = this.core?.ctx;
      if (!this.refs && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    }, this.idleMs);
  }

  get users(): number {
    return this.refs;
  }

  private cancelIdle(): void {
    if (this.idle !== null) {
      clearTimeout(this.idle);
      this.idle = null;
    }
  }
}

export const sharedAudio = new SharedAudio();
