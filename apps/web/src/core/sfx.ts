// Spell and table sounds, synthesised in layers: no audio files and no licences to track.
// Each is rendered once, with a little room reverb, and replayed from memory. Spells follow the
// animation: something gathers and flies until HIT, then it lands and dies away.

const RATE = 44100;
/** Seconds until the hit, as in the animations. */
export const HIT = .35;

/** The same noise every time, so a spell always sounds like itself. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

type Kit = {
  /** A gliding note; `vibrato` is [times per second, depth in hertz]. */
  tone(wave: OscillatorType, from: number, to: number, at: number, seconds: number, level: number, attack?: number, vibrato?: readonly [number, number]): void;
  /** Filtered noise sweeping from one frequency to another. */
  hiss(type: BiquadFilterType, from: number, to: number, at: number, seconds: number, level: number, attack?: number, q?: number): void;
  /** A scatter of tiny clicks: embers, sparks, bubbles. */
  crackle(at: number, seconds: number, count: number, low: number, high: number, level: number): void;
  next(): number;
};

function kit(c: BaseAudioContext, out: AudioNode): Kit {
  const next = random(977);
  const shape = (at: number, seconds: number, level: number, attack: number) => {
    const g = c.createGain();
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + Math.min(attack, seconds * .8));
    g.gain.exponentialRampToValueAtTime(.0001, at + seconds);
    g.connect(out);
    return g;
  };
  const noise = c.createBuffer(1, RATE * 6, RATE), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = next() * 2 - 1;
  const hiss: Kit["hiss"] = (type, from, to, at, seconds, level, attack = .008, q = 1) => {
    const source = c.createBufferSource(), filter = c.createBiquadFilter();
    source.buffer = noise;
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    source.connect(filter); filter.connect(shape(at, seconds, level, attack));
    source.start(at, next() * Math.max(0, 6 - seconds)); source.stop(at + seconds);
  };
  return {
    next, hiss,
    tone(wave, from, to, at, seconds, level, attack = .008, vibrato) {
      const o = c.createOscillator();
      o.type = wave;
      o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + seconds);
      if (vibrato) {
        const wobble = c.createOscillator(), depth = c.createGain();
        wobble.frequency.value = vibrato[0]; depth.gain.value = vibrato[1];
        wobble.connect(depth); depth.connect(o.frequency); wobble.start(at); wobble.stop(at + seconds);
      }
      o.connect(shape(at, seconds, level, attack)); o.start(at); o.stop(at + seconds);
    },
    crackle(at, seconds, count, low, high, level) {
      for (let i = 0; i < count; i++) {
        const when = next(), length = .006 + next() * .03;
        // Denser at the start, thinning out as it dies.
        hiss("bandpass", low + next() * (high - low), low, at + when * when * seconds, length, level * (1 - when * .6), .002, 4);
      }
    },
  };
}

/** [seconds, how much room, the layers] */
type Recipe = readonly [number, number, (k: Kit) => void];
const chime = (k: Kit, notes: readonly number[], at: number, gap: number, seconds: number, level: number) =>
  notes.forEach((f, i) => {
    k.tone("sine", f, f, at + i * gap, seconds, level, .02);
    // A slightly detuned partner and an octave make it ring rather than beep.
    k.tone("sine", f * 1.004, f * 1.004, at + i * gap, seconds, level * .6, .02);
    k.tone("sine", f * 2.01, f * 2.01, at + i * gap, seconds * .5, level * .25, .01);
  });

/** A heartbeat: two soft, low knocks. */
const beat = (k: Kit, at: number, level: number) => {
  for (const [when, size] of [[0, 1], [.17, .7]] as const) {
    k.tone("sine", 78, 42, at + when, .16, level * size, .006);
    k.hiss("lowpass", 240, 90, at + when, .1, level * size * .5, .004);
  }
};
/** A held chord of slightly detuned voices, like strings or a choir. */
const pad = (k: Kit, notes: readonly number[], at: number, seconds: number, level: number, wave: OscillatorType = "triangle") =>
  notes.forEach(f => {
    for (const detune of [.996, 1.004]) k.tone(wave, f * detune, f * detune, at, seconds, level, seconds * .25, [4.5, f * .004]);
  });

const SOUNDS = {
  // Death saves. A success: the heart answers, and two bells rise.
  deathSave: [2.4, .45, k => {
    beat(k, 0, .8);
    chime(k, [587.33, 880], .45, .22, 1.3, .22);
    pad(k, [293.66, 440], .45, 1.6, .06);
  }],
  // A failure: a weaker beat and a sinking, sour interval.
  deathFail: [2.6, .45, k => {
    beat(k, 0, .9);
    k.tone("sawtooth", 196, 185, .4, 1.5, .13, .08, [5, 3]);
    k.tone("sawtooth", 138.59, 130.81, .4, 1.5, .13, .08, [4, 3]);
    k.tone("sine", 65, 41, .4, 1.6, .5, .05);
    k.hiss("lowpass", 700, 120, .4, 1.4, .25, .2);
  }],
  // A critical failure: a hard blow, a clashing cluster that falls, and two frantic beats.
  deathCritFail: [3.4, .5, k => {
    k.hiss("highpass", 2500, 1200, 0, .12, .8, .001);
    k.tone("sine", 140, 30, 0, 1.1, 1, .002);
    for (const f of [220, 233.08, 311.13, 329.63]) k.tone("sawtooth", f, f * .5, .03, 1.8, .09, .02, [6, 5]);
    k.hiss("bandpass", 1800, 200, .1, 1.5, .35, .1, 6);
    beat(k, 1.2, .8);
    beat(k, 1.9, .6);
  }],
  // Natural 20: a breath in, a strike of light and a rising fanfare over a major chord.
  deathRevive: [4.2, .6, k => {
    beat(k, 0, .7);
    k.hiss("bandpass", 300, 6000, 0, .75, .5, .7, 1.5);
    k.tone("sine", 110, 880, 0, .75, .15, .7);
    k.tone("sine", 160, 40, .75, .6, .9, .003);
    k.hiss("highpass", 5000, 8000, .75, 1, .25, .01);
    chime(k, [523.25, 659.25, 783.99, 1046.5, 1318.51], .75, .11, 1.8, .17);
    pad(k, [261.63, 329.63, 392, 523.25], .75, 3.1, .07);
    for (let i = 0; i < 20; i++) { const f = 2000 + k.next() * 3500; k.tone("sine", f, f, 1.2 + k.next() * 2, .25, .035, .01); }
  }],
  // Stable: the heart slows and steadies under a quiet resolving chord.
  stable: [4, .55, k => {
    beat(k, 0, .8);
    beat(k, .75, .65);
    beat(k, 1.75, .5);
    k.hiss("bandpass", 500, 900, .2, 1.4, .2, .7, 1.5);
    pad(k, [196, 246.94, 293.66], .3, 2, .07);
    pad(k, [261.63, 329.63, 392], 1.7, 2.1, .08);
    chime(k, [783.99], 1.9, 0, 1.6, .1);
  }],
  // Dead: the last beats fade out, then a great bell tolls over a dark chord.
  dead: [5.6, .65, k => {
    beat(k, 0, .8);
    beat(k, .8, .45);
    beat(k, 1.9, .2);
    for (const [at, level] of [[2.5, .5], [3.9, .35]] as const) {
      for (const [ratio, size] of [[1, 1], [2, .6], [2.4, .45], [3, .3], [4.2, .2]] as const)
        k.tone("sine", 110 * ratio, 110 * ratio * .997, at, 1.6 / Math.sqrt(ratio), level * size * .6, .004);
      k.hiss("bandpass", 900, 500, at, .08, level * .6, .001, 2);
    }
    pad(k, [55, 65.41, 82.41], 2.3, 3.2, .09, "sawtooth");
  }],

  // A rushing whoosh, a deep boom and burning embers.
  fire: [2, .22, k => {
    k.hiss("bandpass", 300, 1800, 0, HIT + .05, .5, .3, .8);
    k.hiss("lowpass", 3000, 90, HIT, 1.1, 1, .01);
    k.tone("sine", 120, 34, HIT, .9, 1, .005);
    k.tone("sawtooth", 80, 40, HIT, .35, .25);
    k.hiss("lowpass", 700, 250, HIT + .15, 1.2, .35, .15);
    k.crackle(HIT + .05, 1.2, 70, 900, 5000, .6);
  }],
  // A cold wind, then ice breaking into glassy shards.
  cold: [2, .35, k => {
    k.hiss("bandpass", 1500, 5000, 0, HIT + .3, .35, .25, 3);
    k.hiss("highpass", 5000, 3000, HIT, .25, .6);
    k.tone("sine", 160, 70, HIT, .3, .4);
    for (let i = 0; i < 18; i++) {
      const f = 1800 + k.next() * 3800, at = HIT + k.next() * .55;
      k.tone("sine", f, f * .98, at, .12 + k.next() * .4, .1 + k.next() * .1, .002);
    }
    k.hiss("bandpass", 2500, 900, HIT + .2, 1, .2, .2, 2);
  }],
  // A short charge, a sharp crack and rolling thunder.
  lightning: [2.2, .3, k => {
    k.tone("sawtooth", 90, 900, .05, HIT - .05, .15, .25, [55, 60]);
    k.crackle(0, HIT, 25, 3000, 9000, .5);
    k.hiss("highpass", 1500, 2500, HIT, .09, 1, .001);
    k.hiss("highpass", 2000, 3000, HIT + .07, .12, .7, .001);
    k.tone("sawtooth", 2000, 60, HIT, .18, .45, .001);
    k.hiss("lowpass", 900, 60, HIT + .05, 1.5, .9, .03);
    k.hiss("lowpass", 300, 50, HIT + .45, 1.1, .55, .2);
    k.tone("sine", 70, 38, HIT, 1, .6);
  }],
  // A rising swell into a bright choir-like chord.
  radiant: [2.2, .55, k => {
    k.hiss("bandpass", 800, 6000, 0, HIT, .2, .3, 2);
    chime(k, [523.25, 659.25, 783.99, 1046.5], HIT, .035, 1.4, .18);
    for (const f of [261.6, 392]) k.tone("triangle", f, f, HIT, 1.3, .14, .15, [5, 3]);
    k.hiss("highpass", 7000, 9000, HIT, .8, .08, .05);
  }],
  // A sinking, uneasy drone with a breath drawn out of it.
  necrotic: [2.2, .45, k => {
    k.hiss("bandpass", 200, 900, 0, HIT + .1, .4, .35, 5);
    k.tone("sawtooth", 110, 41, HIT, 1.3, .22, .06, [6, 5]);
    k.tone("sawtooth", 116, 44, HIT, 1.3, .22, .06, [5, 4]);
    k.tone("sine", 55, 30, HIT, 1.4, .6, .02);
    k.hiss("bandpass", 1200, 250, HIT + .1, 1.2, .35, .4, 8);
  }],
  // A wet splash and then fizzing, bubbling corrosion.
  acid: [1.8, .18, k => {
    k.hiss("bandpass", 600, 1400, 0, HIT, .25, .25, 2);
    k.hiss("lowpass", 2500, 300, HIT, .3, .8, .004);
    k.hiss("highpass", 4000, 6000, HIT + .05, 1, .18, .08);
    for (let i = 0; i < 40; i++) {
      const when = k.next(), at = HIT + .05 + when * when * 1.1, f = 250 + k.next() * 700;
      k.tone("sine", f, f * 2.2, at, .03 + k.next() * .05, .22 * (1 - when * .6), .004);
    }
  }],
  // Three quick darts, each landing with a glassy thump.
  force: [1.5, .3, k => {
    for (let i = 0; i < 3; i++) {
      const at = i * .09;
      k.tone("triangle", 420 + i * 90, 1500 + i * 120, at, HIT, .16, .05);
      k.tone("sine", 900 + i * 110, 180, HIT + at, .25, .35, .003);
      k.tone("square", 1760 + i * 220, 880, HIT + at, .09, .07, .002);
      k.hiss("bandpass", 3000, 1200, HIT + at, .12, .3, .002, 2);
    }
  }],
  // Air gathering, then a slam of pressure that shakes the room: no spark, all weight.
  thunder: [2.2, .4, k => {
    k.hiss("lowpass", 150, 900, 0, HIT, .35, .33);
    k.tone("sine", 95, 28, HIT, 1.2, 1, .004);
    k.tone("triangle", 140, 42, HIT, .5, .6, .003);
    k.hiss("lowpass", 1400, 70, HIT, .5, 1, .002);
    for (const [at, level] of [[.22, .5], [.48, .32], [.8, .18]] as const) {
      k.tone("sine", 70, 34, HIT + at, .35, level, .01);
      k.hiss("lowpass", 500, 80, HIT + at, .4, level, .02);
    }
  }],
  // Gas escaping and a sick, gurgling churn.
  poison: [2, .22, k => {
    k.hiss("highpass", 2500, 4500, 0, HIT + .5, .3, .3);
    k.hiss("bandpass", 1300, 500, HIT, 1.2, .55, .12, 2);
    k.tone("sawtooth", 98, 62, HIT, 1.1, .12, .1, [9, 14]);
    for (let i = 0; i < 30; i++) {
      const at = HIT + k.next() * 1.1, f = 90 + k.next() * 220;
      k.tone("sine", f, f * 1.7, at, .05 + k.next() * .08, .28, .01);
    }
  }],
  // A swell played backwards and a warbling ring inside the head.
  psychic: [2.2, .5, k => {
    k.tone("sine", 300, 900, 0, HIT, .25, HIT, [14, 40]);
    k.hiss("bandpass", 600, 4000, 0, HIT, .25, HIT * .8, 6);
    k.tone("sine", 880, 830, HIT, 1.2, .3, .01, [7, 90]);
    k.tone("sine", 933, 990, HIT, 1.2, .24, .01, [11, 70]);
    k.tone("triangle", 220, 207, HIT, 1.3, .22, .05, [5, 12]);
    k.tone("sine", 60, 45, HIT, .5, .5, .005);
  }],
  // Soft notes climbing, with a shimmer.
  heal: [2.2, .55, k => {
    chime(k, [440, 554.37, 659.25, 880], .08, .14, 1.1, .2);
    k.tone("triangle", 220, 220, .05, 1.5, .12, .4);
    for (let i = 0; i < 12; i++) { const f = 2200 + k.next() * 2600; k.tone("sine", f, f, HIT + k.next() * .8, .18, .04, .02); }
  }],
  // Spells with no element keep the sound of their shape.
  projectile: [1.4, .2, k => {
    k.hiss("bandpass", 500, 2600, 0, HIT + .03, .6, .25, 1.5);
    k.tone("sine", 190, 55, HIT, .35, .7, .003);
    k.hiss("lowpass", 1800, 200, HIT, .35, .5, .003);
  }],
  beam: [1.5, .25, k => {
    k.tone("sawtooth", 220, 660, 0, .9, .12, .12, [28, 18]);
    k.tone("sine", 440, 1320, 0, .9, .2, .12, [28, 30]);
    k.hiss("bandpass", 1500, 3500, 0, .9, .18, .15, 4);
    k.tone("sine", 150, 60, HIT, .3, .4, .003);
  }],
  circle: [2, .55, k => {
    chime(k, [329.63, 493.88, 659.25], 0, .12, 1.2, .18);
    k.hiss("bandpass", 400, 2000, 0, 1.1, .2, .5, 3);
  }],
  burst: [1.8, .25, k => {
    k.hiss("bandpass", 300, 1500, 0, HIT, .35, .3, 1);
    k.hiss("lowpass", 2500, 100, HIT, .9, .9, .005);
    k.tone("sine", 110, 35, HIT, .8, .9, .005);
    k.crackle(HIT + .05, .7, 25, 600, 3000, .35);
  }],
  none: [1.2, .45, k => { chime(k, [523.25, 783.99], 0, .1, .7, .22); }],
  // Slashing: the blade swishes, then bites and slides.
  slashing: [.8, .14, k => {
    k.hiss("bandpass", 900, 4200, 0, .14, .5, .1, 2);
    k.hiss("highpass", 3500, 1600, .12, .22, .8, .002);
    k.hiss("bandpass", 1400, 500, .13, .16, .6, .002, 1.5);
    k.tone("sine", 190, 70, .12, .14, .5, .002);
    for (const f of [3140, 4720]) k.tone("sine", f, f * .99, .12, .4, .05, .001);
  }],
  // Piercing: a short jab that sinks in.
  piercing: [.6, .1, k => {
    k.hiss("bandpass", 1500, 3000, 0, .09, .3, .07, 3);
    k.hiss("highpass", 5000, 3000, .09, .035, .7, .001);
    k.hiss("lowpass", 900, 150, .1, .14, 1, .004);
    k.tone("sine", 230, 60, .095, .13, .8, .002);
  }],
  // Bludgeoning: a heavy swing and a crunching thud.
  bludgeoning: [.9, .18, k => {
    k.hiss("bandpass", 250, 700, 0, .17, .4, .13, 1.5);
    k.tone("sine", 130, 38, .16, .4, 1, .003);
    k.tone("triangle", 85, 45, .16, .25, .6, .002);
    k.hiss("lowpass", 1600, 120, .16, .22, .9, .002);
    k.crackle(.17, .16, 14, 500, 2200, .5);
  }],
  // The string snaps, the arrow hisses past and thuds into its mark.
  arrow: [.9, .14, k => {
    k.tone("triangle", 196, 165, 0, .22, .6, .002, [48, 25]);
    k.hiss("highpass", 2500, 2500, 0, .025, .6, .001);
    k.hiss("bandpass", 4200, 2200, .03, .3, .35, .06, 5);
    k.tone("sine", 210, 70, HIT, .14, .9, .002);
    k.hiss("lowpass", 2200, 250, HIT, .09, .8, .001);
    k.tone("sine", 620, 540, HIT + .01, .2, .08, .002, [35, 40]);
  }],
  // The same shot that finds only air.
  arrowMiss: [.9, .18, k => {
    k.tone("triangle", 196, 165, 0, .22, .6, .002, [48, 25]);
    k.hiss("highpass", 2500, 2500, 0, .025, .6, .001);
    k.hiss("bandpass", 4600, 1200, .03, .55, .5, .2, 5);
  }],
  // Air cut and nothing met.
  miss: [.5, .12, k => { k.hiss("bandpass", 500, 2800, 0, .26, .8, .13, 3); }],
  // One footfall on stone: heel, then the scuff of the sole.
  step: [.3, .16, k => {
    k.tone("sine", 120, 55, 0, .09, .8, .002);
    k.hiss("lowpass", 900, 250, 0, .09, .8, .002);
    k.hiss("bandpass", 2600, 1400, .035, .09, .25, .02, 1.5);
  }],
  door: [1.2, .3, k => {
    // A creak, then the thud of wood.
    k.tone("sawtooth", 130, 190, 0, .45, .12, .15, [31, 40]);
    k.hiss("bandpass", 700, 1100, 0, .45, .25, .15, 9);
    k.tone("sine", 110, 55, .5, .25, .8, .003);
    k.hiss("lowpass", 900, 150, .5, .18, .7, .002);
  }],
  turn: [1, .4, k => { chime(k, [659.25, 987.77], 0, .11, .6, .25); }],
} satisfies Record<string, Recipe>;
export type SoundName = keyof typeof SOUNDS;
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];

/** A small stone room: noise that dies away. */
function room(c: BaseAudioContext): AudioBuffer {
  const length = Math.round(RATE * 1.1), buffer = c.createBuffer(1, length, RATE), data = buffer.getChannelData(0), next = random(53);
  for (let i = 0; i < length; i++) data[i] = (next() * 2 - 1) * (1 - i / length) ** 3;
  return buffer;
}

export async function renderSound(name: SoundName): Promise<AudioBuffer> {
  const [seconds, wet, layers]: Recipe = SOUNDS[name];
  const c = new OfflineAudioContext(1, Math.round(RATE * seconds), RATE);
  const bus = c.createGain(), reverb = c.createConvolver(), send = c.createGain();
  reverb.buffer = room(c); send.gain.value = wet;
  bus.connect(c.destination); bus.connect(send); send.connect(reverb); reverb.connect(c.destination);
  layers(kit(c, bus));
  const buffer = await c.startRendering(), data = buffer.getChannelData(0);
  // Every sound peaks at the same height, so none startles and none clips; the end fades out.
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const gain = .8 / (peak || 1), fade = Math.round(RATE * .08);
  for (let i = 0; i < data.length; i++) data[i] = data[i]! * gain * Math.min(1, (data.length - i) / fade);
  return buffer;
}
