import { MatchPlan } from './types';

function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 0.5): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buf = ctx.createBuffer(1, length, sampleRate);
  const data = buf.getChannelData(0);
  // Deterministic PRNG noise so offline MP4 export is 100% reproducible
  let s = 1337421;
  for (let i = 0; i < length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    data[i] = (s / 4294967296) * 2 - 1;
  }
  return buf;
}

function playTone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  freq: number,
  duration: number,
  options?: {
    type?: OscillatorType;
    gain?: number;
    endFreq?: number;
    attack?: number;
    pan?: number;
  }
) {
  const type = options?.type ?? 'triangle';
  const peak = options?.gain ?? 0.14;
  const attack = options?.attack ?? 0.008;
  const endFreq = options?.endFreq;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), when + duration);
  }

  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(peak, when + Math.min(attack, duration * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, when + duration);

  osc.connect(env);
  if (typeof ctx.createStereoPanner === 'function' && options?.pan) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(options.pan, when);
    env.connect(panner);
    panner.connect(dest);
  } else {
    env.connect(dest);
  }

  osc.start(when);
  osc.stop(when + duration + 0.02);
}

function playMarimba(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  freq: number,
  duration = 0.24,
  gain = 0.11,
  pan = 0
) {
  playTone(ctx, dest, when, freq, duration, {
    type: 'sine',
    gain,
    attack: 0.004,
    pan,
  });
  playTone(ctx, dest, when, freq * 2, duration * 0.45, {
    type: 'triangle',
    gain: gain * 0.28,
    attack: 0.003,
    pan,
  });
}

function playWhoosh(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  when: number,
  duration = 0.28,
  gain = 0.08,
  startHz = 420,
  endHz = 1800
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.8, when);
  filter.frequency.setValueAtTime(startHz, when);
  filter.frequency.exponentialRampToValueAtTime(endHz, when + duration);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(gain, when + duration * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, when + duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(when);
  src.stop(when + duration + 0.03);
}

function playFireworkPop(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  when: number,
  pan = 0
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(900, when);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(0.11, when + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, when + 0.32);

  src.connect(filter);
  filter.connect(env);
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(pan, when);
    env.connect(p);
    p.connect(dest);
  } else {
    env.connect(dest);
  }
  src.start(when);
  src.stop(when + 0.35);

  playTone(ctx, dest, when, 180, 0.14, {
    type: 'sine',
    endFreq: 55,
    gain: 0.13,
    pan,
  });
}

function playIntroJingle(ctx: BaseAudioContext, dest: AudioNode, startAt: number) {
  const notes = [
    [0.0, 523.25], // C5
    [0.14, 659.25], // E5
    [0.28, 783.99], // G5
    [0.44, 1046.5], // C6
    [0.62, 783.99], // G5
    [0.78, 1046.5], // C6
  ];
  for (const [dt, f] of notes) {
    playMarimba(ctx, dest, startAt + dt, f, 0.35, 0.14);
  }
  playTone(ctx, dest, startAt + 0.78, 523.25, 0.65, { type: 'triangle', gain: 0.08 });
  playTone(ctx, dest, startAt + 0.78, 659.25, 0.65, { type: 'triangle', gain: 0.07 });
}

function playVictoryFanfare(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  startAt: number,
  duration: number
) {
  const melody: [number, number, number][] = [
    [0.0, 523.25, 0.16],
    [0.16, 659.25, 0.16],
    [0.32, 783.99, 0.16],
    [0.5, 1046.5, 0.42],
    [0.88, 880.0, 0.16],
    [1.06, 987.77, 0.16],
    [1.24, 1046.5, 0.55],
    [1.92, 783.99, 0.18],
    [2.12, 1046.5, 0.18],
    [2.32, 1318.51, 0.65],
  ];
  for (const [dt, f, d] of melody) {
    if (dt >= duration) break;
    playMarimba(ctx, dest, startAt + dt, f, d + 0.18, 0.15);
    playTone(ctx, dest, startAt + dt, f * 0.5, d + 0.12, {
      type: 'triangle',
      gain: 0.08,
    });
  }

  // Cheerful firework crackle pops synchronized with burst timings
  const popTimes: [number, number][] = [
    [0.25, -0.5],
    [0.65, 0.5],
    [1.15, 0],
    [1.75, -0.4],
    [2.35, 0.4],
    [3.05, -0.2],
    [3.75, 0.3],
    [4.45, 0],
  ];
  for (const [pt, pan] of popTimes) {
    if (pt < duration - 0.35) {
      playFireworkPop(ctx, dest, noiseBuf, startAt + pt, pan);
    }
  }
}

function playBackgroundGroove(
  ctx: BaseAudioContext,
  dest: AudioNode,
  fromSec: number,
  toSec: number
) {
  // Bright, gentle kids toy-shop xylophone arpeggio loop (C - G - Am - F)
  const chordSeq = [
    [261.63, 329.63, 392.0, 523.25], // C
    [196.0, 246.94, 293.66, 392.0], // G
    [220.0, 261.63, 329.63, 440.0], // Am
    [174.61, 220.0, 261.63, 349.23], // F
  ];
  const step = 0.3; // 100 BPM eighth notes
  const startStep = Math.max(0, Math.floor(fromSec / step));
  const endStep = Math.floor(toSec / step);

  for (let i = startStep; i < endStep; i++) {
    const t = i * step;
    const chord = chordSeq[Math.floor(i / 8) % chordSeq.length];
    const note = chord[i % 4];
    playTone(ctx, dest, t, note * 1.0, 0.22, {
      type: 'sine',
      gain: i % 4 === 0 ? 0.032 : 0.019,
      attack: 0.008,
      pan: ((i % 4) - 1.5) * 0.15,
    });
    if (i % 4 === 0) {
      // Soft bouncy toy bass
      playTone(ctx, dest, t, chord[0] * 0.5, 0.26, {
        type: 'triangle',
        gain: 0.028,
        attack: 0.01,
      });
    }
  }
}

/**
 * Schedules the ENTIRE match soundtrack (SFX + optional gentle toy-shop music)
 * onto any BaseAudioContext — ideal for OfflineAudioContext (MP4 export!).
 */
export function scheduleFullMatchAudio(
  ctx: BaseAudioContext,
  dest: AudioNode,
  plan: MatchPlan
) {
  const noiseBuf = createNoiseBuffer(ctx, 0.5);
  const sfx = plan.config.sfxEnabled;
  const music = plan.config.musicEnabled;

  if (!sfx && !music) return;

  // Master soft compressor/limiter to prevent clipping when both machines score together
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.85, 0);
  master.connect(dest);

  if (music) {
    playBackgroundGroove(ctx, master, 0, Math.max(0, plan.victory.startTime));
  }

  if (!sfx) return;

  // Intro jingle + twinkle sweep
  playIntroJingle(ctx, master, 0.12);
  for (let k = 0; k < 5; k++) {
    const tw = 0.9 + k * 0.18;
    if (tw < plan.introEnd - 0.2) {
      playTone(ctx, master, tw, 880 + k * 140, 0.16, {
        type: 'sine',
        gain: 0.045,
        pan: (k - 2) * 0.35,
      });
    }
  }

  // Every round's frame-synced SFX
  const penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  for (const r of plan.rounds) {
    // 1) Draw: card flip whoosh + bright reveal pop
    playWhoosh(ctx, master, noiseBuf, r.startTime + 0.02, 0.26, 0.09, 360, 1900);
    const drawDur = r.drawEnd - r.startTime;
    playMarimba(
      ctx,
      master,
      r.startTime + drawDur * 0.45,
      r.noteValue >= 10 ? 880 : r.noteValue >= 5 ? 783.99 : 659.25,
      0.28,
      0.13
    );

    // 2) Slide: swoosh + motorized bill acceptor sip
    const slideDur = r.slideEnd - r.drawEnd;
    playWhoosh(ctx, master, noiseBuf, r.drawEnd + 0.04, slideDur * 0.65, 0.06, 800, 500);
    const sipAt = r.drawEnd + slideDur * 0.72;
    playTone(ctx, master, sipAt, 240, 0.2, {
      type: 'sawtooth',
      endFreq: 420,
      gain: 0.025,
    });

    // 3) Scan: playful musical keypad beeps
    const scanDur = r.scanEnd - r.slideEnd;
    const beepCount = 5;
    for (let b = 0; b < beepCount; b++) {
      const bt = r.slideEnd + (scanDur * b) / beepCount;
      playTone(ctx, master, bt, penta[(r.roundNumber + b) % penta.length], 0.09, {
        type: 'triangle',
        gain: 0.055,
        pan: b % 2 === 0 ? -0.35 : 0.35,
      });
    }

    // 4) Dispense results for Blue (left pan -0.45) & Yellow (right pan +0.45)
    const dispDur = r.dispenseEnd - r.scanEnd;
    const sides = [
      { res: r.blue, pan: -0.45 },
      { res: r.yellow, pan: 0.45 },
    ];

    let playedMiss = false;
    for (const { res, pan } of sides) {
      if (res.success) {
        // Exact match chime!
        playMarimba(ctx, master, r.scanEnd + 0.02, 783.99, 0.2, 0.11, pan);
        playMarimba(ctx, master, r.scanEnd + 0.11, 1046.5, 0.26, 0.12, pan);

        const count = res.selectedProducts.length;
        const staggerSpan = count > 1 ? Math.min(0.42, 0.22 + count * 0.03) : 0;
        for (let i = 0; i < count; i++) {
          const startT = count > 1 ? (i / (count - 1)) * staggerSpan : 0;
          const localDur = dispDur * (1 - staggerSpan);
          const itemStart = r.scanEnd + startT * dispDur;

          // Spiral coil gentle whir
          playTone(ctx, master, itemStart + 0.02, 160, localDur * 0.3, {
            type: 'triangle',
            endFreq: 210,
            gain: 0.035,
            pan,
          });

          // Product drops & lands with rubbery double bounce plop!
          const firstHit = itemStart + localDur * (0.34 + 0.46 * 0.36);
          const secondHit = itemStart + localDur * (0.34 + 0.46 * 0.72);
          playTone(ctx, master, firstHit, 320 + i * 35, 0.12, {
            type: 'sine',
            endFreq: 190,
            gain: 0.12,
            pan,
          });
          playTone(ctx, master, secondHit, 380 + i * 35, 0.08, {
            type: 'sine',
            endFreq: 250,
            gain: 0.07,
            pan,
          });
        }

        // Cash register celebratory ding when counter ticks up!
        const dingAt = r.scanEnd + dispDur * 0.68;
        playTone(ctx, master, dingAt, 1567.98, 0.38, {
          type: 'sine',
          gain: 0.085,
          pan,
        });
        playTone(ctx, master, dingAt + 0.04, 2093.0, 0.42, {
          type: 'sine',
          gain: 0.065,
          pan,
        });
      } else if (!playedMiss || (!r.blue.success && !r.yellow.success)) {
        // Friendly comical descending "ops!" boing
        playedMiss = true;
        playTone(ctx, master, r.scanEnd + 0.08, 392, 0.19, {
          type: 'triangle',
          endFreq: 311,
          gain: 0.09,
          pan,
        });
        playTone(ctx, master, r.scanEnd + 0.27, 293, 0.28, {
          type: 'triangle',
          endFreq: 196,
          gain: 0.085,
          pan,
        });
      }
    }
  }

  // Victory fanfare + fireworks!
  playVictoryFanfare(
    ctx,
    master,
    noiseBuf,
    plan.victory.startTime,
    plan.victory.endTime - plan.victory.startTime
  );
}

/**
 * Renders the full stereo audio track offline into an AudioBuffer for MP4 export.
 */
export async function renderMatchAudioOffline(
  plan: MatchPlan,
  sampleRate = 48000
): Promise<AudioBuffer> {
  const duration = Math.max(0.5, plan.totalDuration + 0.1);
  const totalSamples = Math.ceil(duration * sampleRate);
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  scheduleFullMatchAudio(offline, offline.destination, plan);
  return await offline.startRendering();
}

/**
 * Real-time playback audio & Portuguese (pt-BR) narration manager.
 * Exposes a MediaStreamAudioDestinationNode for live `Gravar Vídeo` recording.
 */
export class LiveAudioController {
  private ctx: AudioContext | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private triggeredKeys = new Set<string>();
  private lastGrooveStep = -1;
  private lastTime = -1;

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.noiseBuf = createNoiseBuffer(this.ctx, 0.5);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.streamDest?.stream ?? null;
  }

  public resetTriggers() {
    this.triggeredKeys.clear();
    this.lastGrooveStep = -1;
    this.lastTime = -1;
    this.stopNarration();
  }

  public stopNarration() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore sandbox speech errors
      }
    }
  }

  private speakPtBr(text: string, enabled: boolean) {
    if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'pt-BR';
      utter.rate = 1.12;
      utter.pitch = 1.15;
      utter.volume = 0.9;
      const voices = window.speechSynthesis.getVoices();
      const ptVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('pt-br')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (ptVoice) utter.voice = ptVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Non-fatal in headless or restricted browsers
    }
  }

  private getOutputTargets(): AudioNode[] {
    if (!this.ctx) return [];
    const targets: AudioNode[] = [this.ctx.destination];
    if (this.streamDest) targets.push(this.streamDest);
    return targets;
  }

  private emitToOutputs(fn: (ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, now: number) => void) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, now);
    for (const target of this.getOutputTargets()) {
      master.connect(target);
    }
    fn(ctx, master, this.noiseBuf, now);
  }

  private fireOnce(key: string, fn: () => void) {
    if (this.triggeredKeys.has(key)) return;
    this.triggeredKeys.add(key);
    fn();
  }

  /**
   * Called once per animation frame while playing to trigger live SFX & narration.
   */
  public sync(plan: MatchPlan, timeSec: number) {
    // Detect backward seek / jump > 0.6s and rebuild trigger suppression
    if (this.lastTime < 0 || timeSec < this.lastTime - 0.05 || timeSec - this.lastTime > 0.8) {
      this.triggeredKeys.clear();
      this.lastGrooveStep = Math.floor(timeSec / 0.3);
      // Mark past events so scrubbing forward doesn't burst old sounds
      if (timeSec > 0.25) this.triggeredKeys.add('intro');
      for (const r of plan.rounds) {
        if (timeSec > r.startTime + 0.2) this.triggeredKeys.add(`r${r.roundNumber}-draw`);
        if (timeSec > r.drawEnd + 0.2) this.triggeredKeys.add(`r${r.roundNumber}-slide`);
        if (timeSec > r.slideEnd + 0.2) this.triggeredKeys.add(`r${r.roundNumber}-scan`);
        if (timeSec > r.scanEnd + 0.2) this.triggeredKeys.add(`r${r.roundNumber}-dispense`);
        const dingAt = r.scanEnd + (r.dispenseEnd - r.scanEnd) * 0.68;
        if (timeSec > dingAt + 0.2) this.triggeredKeys.add(`r${r.roundNumber}-ding`);
      }
      if (timeSec > plan.victory.startTime + 0.2) this.triggeredKeys.add('victory');
    }
    this.lastTime = timeSec;

    const sfx = plan.config.sfxEnabled;
    const music = plan.config.musicEnabled;
    const narr = plan.config.narrationEnabled;

    // Gentle live background xylophone step
    if (music && timeSec < plan.victory.startTime) {
      const step = Math.floor(timeSec / 0.3);
      if (step !== this.lastGrooveStep) {
        this.lastGrooveStep = step;
        const chordSeq = [
          [261.63, 329.63, 392.0, 523.25],
          [196.0, 246.94, 293.66, 392.0],
          [220.0, 261.63, 329.63, 440.0],
          [174.61, 220.0, 261.63, 349.23],
        ];
        const chord = chordSeq[Math.floor(step / 8) % chordSeq.length];
        const note = chord[step % 4];
        this.emitToOutputs((ctx, dest, _n, now) => {
          playTone(ctx, dest, now, note, 0.22, {
            type: 'sine',
            gain: step % 4 === 0 ? 0.032 : 0.019,
            pan: ((step % 4) - 1.5) * 0.15,
          });
          if (step % 4 === 0) {
            playTone(ctx, dest, now, chord[0] * 0.5, 0.25, {
              type: 'triangle',
              gain: 0.026,
            });
          }
        });
      }
    }

    // Intro
    if (timeSec >= 0.05 && timeSec < plan.introEnd) {
      this.fireOnce('intro', () => {
        if (sfx) {
          this.emitToOutputs((ctx, dest, _n, now) => playIntroJingle(ctx, dest, now));
        }
        this.speakPtBr('Batalha das máquinas automáticas! Que comece a competição!', narr);
      });
    }

    // Rounds
    for (const r of plan.rounds) {
      if (timeSec < r.startTime || timeSec >= r.endTime) continue;

      this.fireOnce(`r${r.roundNumber}-draw`, () => {
        if (sfx) {
          this.emitToOutputs((ctx, dest, noise, now) => {
            playWhoosh(ctx, dest, noise, now, 0.25, 0.09, 360, 1900);
            playMarimba(
              ctx,
              dest,
              now + 0.3,
              r.noteValue >= 10 ? 880 : r.noteValue >= 5 ? 783.99 : 659.25,
              0.28,
              0.13
            );
          });
        }
        this.speakPtBr(r.narrationDraw, narr);
      });

      if (timeSec >= r.drawEnd) {
        this.fireOnce(`r${r.roundNumber}-slide`, () => {
          if (sfx) {
            const slideDur = r.slideEnd - r.drawEnd;
            this.emitToOutputs((ctx, dest, noise, now) => {
              playWhoosh(ctx, dest, noise, now, slideDur * 0.6, 0.06, 800, 500);
              playTone(ctx, dest, now + slideDur * 0.7, 240, 0.18, {
                type: 'sawtooth',
                endFreq: 420,
                gain: 0.025,
              });
            });
          }
        });
      }

      if (timeSec >= r.slideEnd) {
        this.fireOnce(`r${r.roundNumber}-scan`, () => {
          if (sfx) {
            const scanDur = r.scanEnd - r.slideEnd;
            const penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
            this.emitToOutputs((ctx, dest, _n, now) => {
              for (let b = 0; b < 5; b++) {
                playTone(
                  ctx,
                  dest,
                  now + (scanDur * b) / 5,
                  penta[(r.roundNumber + b) % penta.length],
                  0.09,
                  { type: 'triangle', gain: 0.055, pan: b % 2 === 0 ? -0.35 : 0.35 }
                );
              }
            });
          }
        });
      }

      if (timeSec >= r.scanEnd) {
        this.fireOnce(`r${r.roundNumber}-dispense`, () => {
          const dispDur = r.dispenseEnd - r.scanEnd;
          if (sfx) {
            this.emitToOutputs((ctx, dest, _n, now) => {
              for (const { res, pan } of [
                { res: r.blue, pan: -0.45 },
                { res: r.yellow, pan: 0.45 },
              ]) {
                if (res.success) {
                  playMarimba(ctx, dest, now, 783.99, 0.2, 0.11, pan);
                  playMarimba(ctx, dest, now + 0.1, 1046.5, 0.25, 0.12, pan);
                  const count = res.selectedProducts.length;
                  const staggerSpan = count > 1 ? Math.min(0.42, 0.22 + count * 0.03) : 0;
                  for (let i = 0; i < count; i++) {
                    const startT = count > 1 ? (i / (count - 1)) * staggerSpan : 0;
                    const localDur = dispDur * (1 - staggerSpan);
                    const off = startT * dispDur;
                    playTone(ctx, dest, now + off + 0.02, 160, localDur * 0.28, {
                      type: 'triangle',
                      endFreq: 210,
                      gain: 0.035,
                      pan,
                    });
                    playTone(
                      ctx,
                      dest,
                      now + off + localDur * (0.34 + 0.46 * 0.36),
                      320 + i * 35,
                      0.12,
                      { type: 'sine', endFreq: 190, gain: 0.12, pan }
                    );
                    playTone(
                      ctx,
                      dest,
                      now + off + localDur * (0.34 + 0.46 * 0.72),
                      380 + i * 35,
                      0.08,
                      { type: 'sine', endFreq: 250, gain: 0.07, pan }
                    );
                  }
                } else {
                  playTone(ctx, dest, now + 0.08, 392, 0.18, {
                    type: 'triangle',
                    endFreq: 311,
                    gain: 0.085,
                    pan,
                  });
                  playTone(ctx, dest, now + 0.26, 293, 0.26, {
                    type: 'triangle',
                    endFreq: 196,
                    gain: 0.08,
                    pan,
                  });
                }
              }
            });
          }
          this.speakPtBr(r.narrationResult, narr);
        });
      }

      const dingAt = r.scanEnd + (r.dispenseEnd - r.scanEnd) * 0.68;
      if (timeSec >= dingAt && (r.blue.success || r.yellow.success)) {
        this.fireOnce(`r${r.roundNumber}-ding`, () => {
          if (sfx) {
            this.emitToOutputs((ctx, dest, _n, now) => {
              playTone(ctx, dest, now, 1567.98, 0.36, { type: 'sine', gain: 0.085 });
              playTone(ctx, dest, now + 0.04, 2093.0, 0.4, { type: 'sine', gain: 0.065 });
            });
          }
        });
      }
    }

    // Victory
    if (timeSec >= plan.victory.startTime) {
      this.fireOnce('victory', () => {
        if (sfx) {
          this.emitToOutputs((ctx, dest, noise, now) => {
            playVictoryFanfare(
              ctx,
              dest,
              noise,
              now,
              plan.victory.endTime - plan.victory.startTime
            );
          });
        }
        this.speakPtBr(plan.victory.narrationText, narr);
      });
    }
  }
}
