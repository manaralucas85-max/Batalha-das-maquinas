import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { renderMatchAudioOffline, scheduleFullMatchAudio } from './audioEngine';
import {
  renderMatchFrame,
  SceneAssets,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from './sceneRenderer';
import {
  ExportProgress,
  ExportQuality,
  ExportSettings,
  MatchPlan,
} from './types';

function getVideoBitrate(quality: ExportQuality, fps: number): number {
  const base =
    quality === 'ultra'
      ? 14_000_000
      : quality === 'high'
        ? 9_000_000
        : 5_500_000;
  return fps === 60 ? Math.round(base * 1.35) : base;
}

const H264_CODEC_CANDIDATES = [
  'avc1.640032', // High Profile Level 5.0 (supports 1080p60)
  'avc1.640028', // High Profile Level 4.0 (1080p30)
  'avc1.4d0032', // Main Profile Level 5.0
  'avc1.4d002a', // Main Profile Level 4.2
  'avc1.42002a', // Baseline Level 4.2
  'avc1.42E028', // Constrained Baseline Level 4.0
  'avc1.42E01F',
];

async function findSupportedVideoConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const accelModes: HardwareAcceleration[] = [
    'no-preference',
    'prefer-hardware',
    'prefer-software',
  ];

  for (const hardwareAcceleration of accelModes) {
    for (const codec of H264_CODEC_CANDIDATES) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration,
        avc: { format: 'avc' },
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) {
          return cfg;
        }
      } catch {
        // Try next candidate
      }
    }
  }
  return null;
}

async function findSupportedAudioConfig(): Promise<{
  config: AudioEncoderConfig;
  muxerCodec: 'aac' | 'opus';
} | null> {
  if (typeof AudioEncoder === 'undefined') return null;

  const candidates: Array<{
    config: AudioEncoderConfig;
    muxerCodec: 'aac' | 'opus';
  }> = [
    {
      config: {
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: 48000,
        bitrate: 192_000,
      },
      muxerCodec: 'aac',
    },
    {
      config: {
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: 44100,
        bitrate: 160_000,
      },
      muxerCodec: 'aac',
    },
    {
      config: {
        codec: 'opus',
        numberOfChannels: 2,
        sampleRate: 48000,
        bitrate: 160_000,
      },
      muxerCodec: 'opus',
    },
  ];

  for (const c of candidates) {
    try {
      const res = await AudioEncoder.isConfigSupported(c.config);
      if (res.supported) return c;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function triggerBlobDownload(blobUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Checks whether native hardware/software WebCodecs H.264 MP4 export is supported.
 */
export async function checkMp4ExportCapabilities(): Promise<{
  webCodecsMp4: boolean;
  audioEncoding: boolean;
  mediaRecorderMp4: boolean;
}> {
  const v = await findSupportedVideoConfig(STAGE_WIDTH, STAGE_HEIGHT, 30, 8_000_000);
  const a = await findSupportedAudioConfig();
  const mrMp4 =
    typeof MediaRecorder !== 'undefined' &&
    (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E,mp4a.40.2') ||
      MediaRecorder.isTypeSupported('video/mp4'));
  return {
    webCodecsMp4: Boolean(v),
    audioEncoding: Boolean(a),
    mediaRecorderMp4: mrMp4,
  };
}

function nextTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function ensureMp4Extension(name: string, ext: 'mp4' | 'webm'): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9_\-À-ÿ ]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/\.(mp4|webm)$/i, '');
  return `${cleaned || 'batalha-maquinas-automaticas'}.${ext}`;
}

/**
 * Encodes an entire deterministic 1920x1080 16:9 match video + synchronized audio
 * into a genuine playable MP4 file using WebCodecs + mp4-muxer (with graceful
 * MediaRecorder fallback for browsers without WebCodecs H.264 support).
 * Captures strictly the clean scene canvas: zero UI controls, zero mouse cursor.
 */
export async function exportMatchToMp4(
  plan: MatchPlan,
  settings: ExportSettings,
  assets: SceneAssets,
  onProgress: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; url: string; filename: string; method: ExportProgress['method'] }> {
  const startedAt = performance.now();
  const fps = settings.fps;
  const totalFrames = Math.max(1, Math.ceil(plan.totalDuration * fps));
  const bitrate = getVideoBitrate(settings.quality, fps);

  onProgress({
    status: 'preparing',
    currentFrame: 0,
    totalFrames,
    percent: 1,
    elapsedSec: 0,
    etaSec: 0,
    message: 'Verificando encoder H.264 1920×1080...',
  });

  // Make sure Google Fonts (Fredoka) are fully loaded before rasterizing frame 0
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const videoConfig = await findSupportedVideoConfig(
    STAGE_WIDTH,
    STAGE_HEIGHT,
    fps,
    bitrate
  );

  if (videoConfig) {
    return await exportViaWebCodecs(
      plan,
      settings,
      assets,
      videoConfig,
      totalFrames,
      startedAt,
      onProgress,
      signal
    );
  }

  // Fallback for browsers without WebCodecs H.264
  return await exportViaMediaRecorderFallback(
    plan,
    settings,
    assets,
    totalFrames,
    startedAt,
    onProgress,
    signal
  );
}

async function exportViaWebCodecs(
  plan: MatchPlan,
  settings: ExportSettings,
  assets: SceneAssets,
  videoConfig: VideoEncoderConfig,
  totalFrames: number,
  startedAt: number,
  onProgress: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; url: string; filename: string; method: 'webcodecs-mp4' }> {
  const fps = settings.fps;
  const wantAudio =
    settings.includeAudio &&
    (plan.config.sfxEnabled || plan.config.musicEnabled);

  const audioSupport = wantAudio ? await findSupportedAudioConfig() : null;
  let audioBuffer: AudioBuffer | null = null;

  if (wantAudio && audioSupport) {
    onProgress({
      status: 'audio',
      currentFrame: 0,
      totalFrames,
      percent: 4,
      elapsedSec: (performance.now() - startedAt) / 1000,
      etaSec: 0,
      message: 'Sintetizando trilha sonora e efeitos sincronizados...',
      method: 'webcodecs-mp4',
    });
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    audioBuffer = await renderMatchAudioOffline(
      plan,
      audioSupport.config.sampleRate
    );
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
    },
    audio:
      audioBuffer && audioSupport
        ? {
            codec: audioSupport.muxerCodec,
            numberOfChannels: audioSupport.config.numberOfChannels,
            sampleRate: audioSupport.config.sampleRate,
          }
        : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoConfig);

  let audioEncoder: AudioEncoder | null = null;
  if (audioBuffer && audioSupport) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        muxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure(audioSupport.config);

    // Encode stereo f32-planar chunks deterministically
    const sr = audioBuffer.sampleRate;
    const channels = Math.min(2, audioBuffer.numberOfChannels);
    const left = audioBuffer.getChannelData(0);
    const right = channels > 1 ? audioBuffer.getChannelData(1) : left;
    const chunkFrames = 1024;
    const totalAudioFrames = audioBuffer.length;

    for (let offset = 0; offset < totalAudioFrames; offset += chunkFrames) {
      if (signal?.aborted) {
        try {
          audioEncoder.close();
          videoEncoder.close();
        } catch {
          // ignore
        }
        throw new DOMException('Cancelled', 'AbortError');
      }
      if (encodeError) throw encodeError;

      const count = Math.min(chunkFrames, totalAudioFrames - offset);
      const planar = new Float32Array(count * 2);
      planar.set(left.subarray(offset, offset + count), 0);
      planar.set(right.subarray(offset, offset + count), count);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: sr,
        numberOfFrames: count,
        numberOfChannels: 2,
        timestamp: Math.round((offset / sr) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();

      while (audioEncoder.encodeQueueSize > 32) {
        await nextTick();
      }
    }
  }

  // Dedicated offscreen 1920x1080 canvas (zero UI chrome, zero cursor)
  const canvas = document.createElement('canvas');
  canvas.width = STAGE_WIDTH;
  canvas.height = STAGE_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Falha ao criar contexto Canvas 2D 1920×1080.');

  const frameDurationUs = Math.round(1_000_000 / fps);
  const keyFrameInterval = fps * 2; // keyframe every 2 seconds for crisp YouTube seeking
  const encodeStartMs = performance.now();

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (signal?.aborted) {
      try {
        videoEncoder.close();
        audioEncoder?.close();
      } catch {
        // ignore
      }
      throw new DOMException('Cancelled', 'AbortError');
    }
    if (encodeError) throw encodeError;

    const timeSec = Math.min(plan.totalDuration, frameIdx / fps);
    renderMatchFrame(ctx, plan, timeSec, assets);

    const timestampUs = Math.round((frameIdx / fps) * 1_000_000);
    const frame = new VideoFrame(canvas, {
      timestamp: timestampUs,
      duration: frameDurationUs,
    });

    videoEncoder.encode(frame, {
      keyFrame: frameIdx === 0 || frameIdx % keyFrameInterval === 0,
    });
    frame.close();

    // Yield and enforce queue backpressure to keep browser smooth & memory tight
    if (videoEncoder.encodeQueueSize > 8) {
      while (videoEncoder.encodeQueueSize > 4) {
        if (signal?.aborted) break;
        await nextTick();
      }
    } else if (frameIdx % 4 === 0) {
      await nextTick();
    }

    if (frameIdx % 4 === 0 || frameIdx === totalFrames - 1) {
      const now = performance.now();
      const elapsedSec = (now - startedAt) / 1000;
      const encElapsed = (now - encodeStartMs) / 1000;
      const fpsRate = frameIdx > 0 ? frameIdx / Math.max(0.05, encElapsed) : fps;
      const etaSec = Math.max(0, (totalFrames - frameIdx) / Math.max(0.1, fpsRate));
      const pct = 8 + Math.round(((frameIdx + 1) / totalFrames) * 86);

      onProgress({
        status: 'encoding',
        currentFrame: frameIdx + 1,
        totalFrames,
        percent: pct,
        elapsedSec,
        etaSec,
        message: `Renderizando quadro ${frameIdx + 1} de ${totalFrames} (${STAGE_WIDTH}×${STAGE_HEIGHT} · ${fps} FPS)...`,
        method: 'webcodecs-mp4',
      });
    }
  }

  onProgress({
    status: 'muxing',
    currentFrame: totalFrames,
    totalFrames,
    percent: 96,
    elapsedSec: (performance.now() - startedAt) / 1000,
    etaSec: 0.5,
    message: 'Finalizando empacotamento MP4 (H.264 + áudio)...',
    method: 'webcodecs-mp4',
  });

  await videoEncoder.flush();
  videoEncoder.close();

  if (audioEncoder) {
    await audioEncoder.flush();
    audioEncoder.close();
  }

  if (encodeError) throw encodeError;

  muxer.finalize();

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  const url = URL.createObjectURL(blob);
  const filename = ensureMp4Extension(settings.filename, 'mp4');

  onProgress({
    status: 'done',
    currentFrame: totalFrames,
    totalFrames,
    percent: 100,
    elapsedSec: (performance.now() - startedAt) / 1000,
    etaSec: 0,
    message: 'Vídeo MP4 1920×1080 pronto!',
    method: 'webcodecs-mp4',
    blobUrl: url,
    fileSizeBytes: blob.size,
    finalFilename: filename,
  });

  return { blob, url, filename, method: 'webcodecs-mp4' };
}

/**
 * Fallback real-time exporter using offscreen Canvas captureStream + MediaRecorder
 * for browsers where WebCodecs VideoEncoder H.264 is unavailable.
 */
async function exportViaMediaRecorderFallback(
  plan: MatchPlan,
  settings: ExportSettings,
  assets: SceneAssets,
  totalFrames: number,
  startedAt: number,
  onProgress: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<{
  blob: Blob;
  url: string;
  filename: string;
  method: 'mediarecorder-mp4' | 'mediarecorder-webm';
}> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error(
      'Este navegador não suporta WebCodecs nem MediaRecorder. Utilize Chrome ou Edge atualizado para exportar MP4.'
    );
  }

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const isMp4 = chosenMime.includes('mp4');
  const method = isMp4 ? 'mediarecorder-mp4' : 'mediarecorder-webm';

  const canvas = document.createElement('canvas');
  canvas.width = STAGE_WIDTH;
  canvas.height = STAGE_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Falha ao criar canvas de exportação.');

  const videoStream = canvas.captureStream(settings.fps);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  if (
    settings.includeAudio &&
    (plan.config.sfxEnabled || plan.config.musicEnabled)
  ) {
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    scheduleFullMatchAudio(audioCtx, dest, plan);
    tracks.push(...dest.stream.getAudioTracks());
  }

  const combined = new MediaStream(tracks);
  const recorder = new MediaRecorder(combined, {
    mimeType: chosenMime || undefined,
    videoBitsPerSecond: getVideoBitrate(settings.quality, settings.fps),
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }));
    };
    recorder.onerror = () => reject(new Error('Erro no MediaRecorder.'));
  });

  recorder.start(250);
  const playStart = performance.now();

  await new Promise<void>((resolve, reject) => {
    const step = () => {
      if (signal?.aborted) {
        recorder.stop();
        audioCtx?.close().catch(() => {});
        reject(new DOMException('Cancelled', 'AbortError'));
        return;
      }
      const elapsed = (performance.now() - playStart) / 1000;
      const clamped = Math.min(plan.totalDuration, elapsed);
      renderMatchFrame(ctx, plan, clamped, assets);

      const frameIdx = Math.min(totalFrames, Math.floor(clamped * settings.fps));
      onProgress({
        status: 'encoding',
        currentFrame: frameIdx,
        totalFrames,
        percent: Math.min(95, Math.round((clamped / plan.totalDuration) * 95)),
        elapsedSec: (performance.now() - startedAt) / 1000,
        etaSec: Math.max(0, plan.totalDuration - clamped),
        message: `Gravando em tempo real ${Math.round((clamped / plan.totalDuration) * 100)}%...`,
        method,
      });

      if (elapsed >= plan.totalDuration) {
        resolve();
      } else {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  });

  recorder.stop();
  await audioCtx?.close().catch(() => {});
  const blob = await donePromise;
  const url = URL.createObjectURL(blob);
  const filename = ensureMp4Extension(settings.filename, isMp4 ? 'mp4' : 'webm');

  onProgress({
    status: 'done',
    currentFrame: totalFrames,
    totalFrames,
    percent: 100,
    elapsedSec: (performance.now() - startedAt) / 1000,
    etaSec: 0,
    message: isMp4 ? 'Vídeo MP4 pronto!' : 'Vídeo WebM pronto (fallback do navegador).',
    method,
    blobUrl: url,
    fileSizeBytes: blob.size,
    finalFilename: filename,
  });

  return { blob, url, filename, method };
}

/**
 * Live scene recorder for the "GRAVAR VÍDEO" studio transport button.
 * Captures strictly the clean 1920x1080 animation canvas + live Web Audio stream.
 */
export class LiveSceneRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private isMp4 = false;

  public get active(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  public start(canvas: HTMLCanvasElement, audioStream: MediaStream | null, fps = 30) {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Gravação ao vivo não suportada neste navegador.');
    }

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const chosenMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    this.isMp4 = chosenMime.includes('mp4');

    const stream = canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...stream.getVideoTracks()];
    if (audioStream) {
      tracks.push(...audioStream.getAudioTracks());
    }

    this.chunks = [];
    this.recorder = new MediaRecorder(new MediaStream(tracks), {
      mimeType: chosenMime || undefined,
      videoBitsPerSecond: 10_000_000,
    });

    this.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data);
      }
    };

    this.recorder.start(200);
  }

  public async stop(
    seed: string
  ): Promise<{ blob: Blob; url: string; filename: string } | null> {
    if (!this.recorder || this.recorder.state === 'inactive') return null;

    const rec = this.recorder;
    const isMp4 = this.isMp4;

    const blob = await new Promise<Blob>((resolve) => {
      rec.onstop = () => {
        resolve(new Blob(this.chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }));
      };
      rec.stop();
    });

    this.recorder = null;
    this.chunks = [];
    const url = URL.createObjectURL(blob);
    const filename = ensureMp4Extension(
      `gravacao-batalha-${seed.toLowerCase()}`,
      isMp4 ? 'mp4' : 'webm'
    );
    return { blob, url, filename };
  }
}
