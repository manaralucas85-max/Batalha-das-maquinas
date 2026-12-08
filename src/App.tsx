import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Download,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ExportView } from './components/ExportView';
import { InventoryView } from './components/InventoryView';
import { SettingsSidebar } from './components/SettingsSidebar';
import { TimelineScriptView } from './components/TimelineScriptView';
import { LiveAudioController } from './engine/audioEngine';
import { createDefaultConfig, PRESET_CATALOGS } from './engine/catalog';
import { buildMatchPlan, getTimelineSnapshot } from './engine/gameLogic';
import { generateRandomSeed } from './engine/rng';
import {
  renderMatchFrame,
  SceneAssets,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from './engine/sceneRenderer';
import {
  exportMatchToMp4,
  LiveSceneRecorder,
  triggerBlobDownload,
} from './engine/videoExporter';
import {
  ExportProgress,
  ExportSettings,
  MachineSide,
  MatchConfig,
} from './engine/types';

type StudioTab = 'palco' | 'estoque' | 'roteiro' | 'exportar';
type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'finished';

const BACKDROP_ASSET_URL =
  '/src/assets/images/candy_studio_backdrop_1796648898420.jpg';

function fmtTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
  const d = Math.floor((clamped % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('palco');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [config, setConfig] = useState<MatchConfig>(() =>
    createDefaultConfig('FESTA-2026')
  );

  // Deterministic full match plan recomputed cleanly when config changes
  const plan = useMemo(() => buildMatchPlan(config), [config]);

  const [playback, setPlayback] = useState<PlaybackStatus>('idle');
  const [currentTime, setCurrentTime] = useState(1.1); // Crisp opening hero frame with title & full stock visible!
  const [isRecordingLive, setIsRecordingLive] = useState(false);
  const [liveRecordingToast, setLiveRecordingToast] = useState<{
    message: string;
    url?: string;
    filename?: string;
  } | null>(null);

  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    fps: 30,
    quality: 'high',
    includeAudio: true,
    filename: 'batalha-maquinas-festa-2026',
  });
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    status: 'idle',
    currentFrame: 0,
    totalFrames: 0,
    percent: 0,
    elapsedSec: 0,
    etaSec: 0,
    message: '',
  });

  // Mutable refs for zero-overhead 60fps canvas loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<SceneAssets>({ backdropImage: null });
  const timeRef = useRef<number>(1.1);
  const playbackRef = useRef<PlaybackStatus>('idle');
  const lastRafRef = useRef<number | null>(null);
  const audioRef = useRef<LiveAudioController | null>(null);
  const liveRecorderRef = useRef<LiveSceneRecorder | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  if (!audioRef.current) {
    audioRef.current = new LiveAudioController();
  }
  if (!liveRecorderRef.current) {
    liveRecorderRef.current = new LiveSceneRecorder();
  }

  playbackRef.current = playback;

  // Keep export filename synchronized softly when seed changes
  useEffect(() => {
    setExportSettings((prev) => ({
      ...prev,
      filename: `batalha-maquinas-${config.seed.toLowerCase() || 'episodio'}`,
    }));
  }, [config.seed]);

  // Paint helper
  const drawFrameAt = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;
      renderMatchFrame(ctx, plan, t, assetsRef.current);
    },
    [plan]
  );

  // Load studio backdrop image & webfont, then redraw crisp initial frame
  useEffect(() => {
    const img = new Image();
    img.decoding = 'async';
    img.src = BACKDROP_ASSET_URL;
    img.onload = () => {
      assetsRef.current.backdropImage = img;
      drawFrameAt(timeRef.current);
    };
    img.onerror = () => {
      assetsRef.current.backdropImage = null;
      drawFrameAt(timeRef.current);
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        drawFrameAt(timeRef.current);
      });
    }
  }, [drawFrameAt]);

  // When returning to Palco tab or changing plan, clamp time & redraw immediately
  useEffect(() => {
    if (timeRef.current > plan.totalDuration) {
      timeRef.current = 0;
      setCurrentTime(0);
    }
    if (activeTab === 'palco') {
      drawFrameAt(timeRef.current);
    }
  }, [plan, activeTab, drawFrameAt]);

  // Frame-rate independent animation loop (never auto-restarts after victory!)
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (playbackRef.current === 'playing') {
        const dt =
          lastRafRef.current === null
            ? 0
            : Math.min(0.08, (now - lastRafRef.current) / 1000);
        lastRafRef.current = now;

        const nextT = timeRef.current + dt;
        if (nextT >= plan.totalDuration) {
          timeRef.current = plan.totalDuration;
          drawFrameAt(plan.totalDuration);
          setCurrentTime(plan.totalDuration);
          setPlayback('finished');
          playbackRef.current = 'finished';

          // Stop live recording automatically at the end of victory celebration
          if (liveRecorderRef.current?.active) {
            liveRecorderRef.current.stop(plan.seed).then((res) => {
              setIsRecordingLive(false);
              if (res) {
                triggerBlobDownload(res.url, res.filename);
                setLiveRecordingToast({
                  message: `Gravação concluída: ${res.filename}`,
                  url: res.url,
                  filename: res.filename,
                });
              }
            });
          }
          return;
        }

        timeRef.current = nextT;
        drawFrameAt(nextT);
        audioRef.current?.sync(plan, nextT);

        // Throttle React HUD state updates to ~15Hz for ultra-smooth 60fps canvas
        if (now - lastUiSyncRef.current >= 66) {
          lastUiSyncRef.current = now;
          setCurrentTime(nextT);
        }
        rafId = requestAnimationFrame(tick);
      } else {
        lastRafRef.current = null;
      }
    };

    if (playback === 'playing' && activeTab === 'palco') {
      lastRafRef.current = null;
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playback, plan, activeTab, drawFrameAt]);

  // Studio transport handlers
  const handleStartMatch = useCallback(() => {
    setActiveTab('palco');
    audioRef.current?.ensureContext();
    audioRef.current?.resetTriggers();
    timeRef.current = 0;
    setCurrentTime(0);
    setPlayback('playing');
  }, []);

  const handlePause = useCallback(() => {
    setPlayback('paused');
    audioRef.current?.stopNarration();
    setCurrentTime(timeRef.current);
  }, []);

  const handleResume = useCallback(() => {
    setActiveTab('palco');
    audioRef.current?.ensureContext();
    if (timeRef.current >= plan.totalDuration - 0.05) {
      timeRef.current = 0;
      audioRef.current?.resetTriggers();
      setCurrentTime(0);
    }
    setPlayback('playing');
  }, [plan.totalDuration]);

  const handleRestart = useCallback(() => {
    audioRef.current?.resetTriggers();
    timeRef.current = 0;
    setCurrentTime(0);
    setPlayback('idle');
    drawFrameAt(0);
  }, [drawFrameAt]);

  const handleNewMatch = useCallback(() => {
    audioRef.current?.resetTriggers();
    const nextSeed = generateRandomSeed();
    setConfig((prev) => ({ ...prev, seed: nextSeed }));
    timeRef.current = 0;
    setCurrentTime(0);
    setPlayback('playing');
    setActiveTab('palco');
  }, []);

  const handleSeek = useCallback(
    (nextSec: number) => {
      const clamped = Math.max(0, Math.min(plan.totalDuration, nextSec));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      drawFrameAt(clamped);
      if (clamped < plan.totalDuration && playbackRef.current === 'finished') {
        setPlayback('paused');
      }
    },
    [plan.totalDuration, drawFrameAt]
  );

  const handleToggleLiveRecord = useCallback(async () => {
    const rec = liveRecorderRef.current;
    if (!rec) return;

    if (rec.active) {
      const res = await rec.stop(plan.seed);
      setIsRecordingLive(false);
      setPlayback('paused');
      if (res) {
        triggerBlobDownload(res.url, res.filename);
        setLiveRecordingToast({
          message: `Gravação salva: ${res.filename}`,
          url: res.url,
          filename: res.filename,
        });
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      setLiveRecordingToast(null);
      audioRef.current?.ensureContext();
      audioRef.current?.resetTriggers();
      const audioStream = audioRef.current?.getAudioStream() ?? null;
      timeRef.current = 0;
      setCurrentTime(0);
      drawFrameAt(0);
      rec.start(canvas, audioStream, 30);
      setIsRecordingLive(true);
      setPlayback('playing');
    } catch (err) {
      setLiveRecordingToast({
        message:
          err instanceof Error
            ? err.message
            : 'Não foi possível iniciar a gravação ao vivo.',
      });
    }
  }, [plan.seed, drawFrameAt]);

  const isExportBusy =
    exportProgress.status === 'preparing' ||
    exportProgress.status === 'audio' ||
    exportProgress.status === 'encoding' ||
    exportProgress.status === 'muxing';

  const handleStartMp4Export = useCallback(async () => {
    if (isExportBusy) return;
    // Pause live playback so full CPU/GPU goes to MP4 encoding
    setPlayback('paused');
    audioRef.current?.stopNarration();

    if (exportProgress.blobUrl) {
      URL.revokeObjectURL(exportProgress.blobUrl);
    }

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const result = await exportMatchToMp4(
        plan,
        exportSettings,
        assetsRef.current,
        (prog) => setExportProgress(prog),
        controller.signal
      );
      triggerBlobDownload(result.url, result.filename);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportProgress((prev) => ({
          ...prev,
          status: 'cancelled',
          message: 'Exportação cancelada.',
        }));
      } else {
        setExportProgress((prev) => ({
          ...prev,
          status: 'error',
          error:
            err instanceof Error
              ? err.message
              : 'Erro inesperado durante a exportação MP4.',
        }));
      }
    } finally {
      exportAbortRef.current = null;
    }
  }, [isExportBusy, exportProgress.blobUrl, plan, exportSettings]);

  const handleCancelMp4Export = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  // Keyboard shortcuts while on Palco tab
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeTab !== 'palco') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (playbackRef.current === 'playing') handlePause();
        else if (playbackRef.current === 'idle') handleStartMatch();
        else handleResume();
      } else if (e.key.toLowerCase() === 'r') {
        handleRestart();
      } else if (e.key.toLowerCase() === 'n') {
        handleNewMatch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeTab,
    handlePause,
    handleResume,
    handleStartMatch,
    handleRestart,
    handleNewMatch,
  ]);

  // Inventory price handlers
  const handleUpdatePrice = useCallback(
    (side: MachineSide | 'both', key: string, price: number) => {
      const clamped = Math.max(1, Math.min(10, Math.round(price)));
      setConfig((prev) => ({
        ...prev,
        customPricesBlue:
          side === 'blue' || side === 'both'
            ? { ...prev.customPricesBlue, [key]: clamped }
            : prev.customPricesBlue,
        customPricesYellow:
          side === 'yellow' || side === 'both'
            ? { ...prev.customPricesYellow, [key]: clamped }
            : prev.customPricesYellow,
      }));
    },
    []
  );

  const handleRandomizePrices = useCallback(() => {
    const preset = PRESET_CATALOGS[config.presetMode];
    const blue: Record<string, number> = {};
    const yellow: Record<string, number> = {};
    for (const tpl of preset.products) {
      blue[tpl.key] = 1 + Math.floor(Math.random() * 10);
      yellow[tpl.key] = 1 + Math.floor(Math.random() * 10);
    }
    setConfig((prev) => ({
      ...prev,
      customPricesBlue: blue,
      customPricesYellow: yellow,
    }));
  }, [config.presetMode]);

  const snapshot = useMemo(
    () => getTimelineSnapshot(plan, currentTime),
    [plan, currentTime]
  );

  const muted = !config.sfxEnabled && !config.musicEnabled;

  const phaseLabel =
    snapshot.kind === 'intro'
      ? 'Introdução'
      : snapshot.kind === 'victory'
        ? plan.victory.winner === 'blue'
          ? 'Vitória da Máquina Azul'
          : plan.victory.winner === 'yellow'
            ? 'Vitória da Máquina Amarela'
            : 'Empate final'
        : `Rodada ${snapshot.round?.roundNumber ?? 1} de ${plan.rounds.length} · Nota R$ ${snapshot.round?.noteValue ?? 0}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#0D1016] text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="h-14 px-6 border-b border-white/[0.08] bg-[#11151D] flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('palco')}
          className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          IncrívelMente Studio
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          className="flex items-center gap-6 text-sm font-medium"
          aria-label="Navegação do estúdio"
        >
          {(
            [
              { id: 'palco', label: 'Palco' },
              { id: 'estoque', label: 'Estoque' },
              { id: 'roteiro', label: 'Roteiro' },
              { id: 'exportar', label: 'Exportar' },
            ] as Array<{ id: StudioTab; label: string }>
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-white border-blue-500'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('exportar')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar MP4
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col">
        {activeTab === 'palco' && (
          <div className="flex-1 w-full max-w-[1680px] mx-auto px-4 lg:px-6 py-4 flex flex-col xl:flex-row gap-5 items-start">
            {/* Stage + Controls Column */}
            <div className="flex-1 min-w-0 w-full flex flex-col gap-3.5">
              {/* Clean unboxed match info line above stage */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-display font-semibold text-sm text-slate-100">
                    Batalha das Máquinas Automáticas
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{phaseLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-sky-400">
                    Azul {snapshot.blueProgress.sold}/{snapshot.blueProgress.total}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    Amarela {snapshot.yellowProgress.sold}/
                    {snapshot.yellowProgress.total}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
                  <span className="font-mono tabular-nums">
                    1920×1080 · {config.seed}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {sidebarOpen ? 'Ocultar painel' : 'Configurações'}
                  </button>
                </div>
              </div>

              {/* === DEDICATED 16:9 1920x1080 RECORDING CANVAS === */}
              <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-[#0A0D12] border border-white/[0.1] shadow-2xl">
                <canvas
                  ref={canvasRef}
                  width={STAGE_WIDTH}
                  height={STAGE_HEIGHT}
                  className="w-full h-full block object-contain select-none"
                />
              </div>

              {/* === TIMELINE SCRUBBER (outside recording area) === */}
              <div className="bg-[#131720] border border-white/[0.08] rounded-xl px-4 py-3 space-y-3">
                <div className="space-y-1.5">
                  <div className="relative flex items-center">
                    <input
                      type="range"
                      min={0}
                      max={plan.totalDuration}
                      step={0.05}
                      value={currentTime}
                      disabled={isRecordingLive}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      aria-label="Linha do tempo da partida"
                      className="studio-slider w-full disabled:opacity-40"
                    />
                  </div>

                  {/* Subtle phase tick bar showing Intro, each Round, and Victory */}
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span>{fmtTimecode(currentTime)}</span>
                    <div className="hidden sm:flex items-center gap-1 flex-1 mx-4 h-1.5">
                      <button
                        type="button"
                        title="Introdução"
                        onClick={() => handleSeek(0.2)}
                        style={{
                          width: `${(plan.introEnd / plan.totalDuration) * 100}%`,
                        }}
                        className="h-full rounded-sm bg-indigo-500/60 hover:bg-indigo-400 transition-colors cursor-pointer"
                      />
                      {plan.rounds.map((r) => {
                        const both = r.blue.success && r.yellow.success;
                        const color = both
                          ? 'bg-emerald-500/75 hover:bg-emerald-400'
                          : r.blue.success
                            ? 'bg-sky-500/75 hover:bg-sky-400'
                            : r.yellow.success
                              ? 'bg-amber-400/80 hover:bg-amber-300'
                              : 'bg-slate-600/70 hover:bg-slate-400';
                        return (
                          <button
                            key={r.roundNumber}
                            type="button"
                            title={`Rodada ${r.roundNumber}: R$ ${r.noteValue}`}
                            onClick={() => handleSeek(r.startTime + 0.05)}
                            style={{
                              width: `${((r.endTime - r.startTime) / plan.totalDuration) * 100}%`,
                            }}
                            className={`h-full rounded-sm transition-colors cursor-pointer ${color}`}
                          />
                        );
                      })}
                      <button
                        type="button"
                        title="Comemoração de vitória"
                        onClick={() =>
                          handleSeek(plan.victory.startTime + 0.35)
                        }
                        style={{
                          width: `${((plan.victory.endTime - plan.victory.startTime) / plan.totalDuration) * 100}%`,
                        }}
                        className="h-full rounded-sm bg-yellow-400/85 hover:bg-yellow-300 transition-colors cursor-pointer"
                      />
                    </div>
                    <span>{fmtTimecode(plan.totalDuration)}</span>
                  </div>
                </div>

                {/* === STUDIO TRANSPORT CONTROLS (outside recording area) === */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-white/[0.06]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartMatch}
                      disabled={isRecordingLive}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Iniciar Partida
                    </button>

                    {playback === 'playing' ? (
                      <button
                        type="button"
                        onClick={handlePause}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#1E2533] hover:bg-[#273042] text-slate-100 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        Pausar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResume}
                        disabled={playback === 'idle'}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#1E2533] hover:bg-[#273042] text-slate-100 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Continuar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleRestart}
                      disabled={isRecordingLive}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#191F2B] hover:bg-[#232B3A] text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reiniciar
                    </button>

                    <button
                      type="button"
                      onClick={handleNewMatch}
                      disabled={isRecordingLive}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#191F2B] hover:bg-[#232B3A] text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Nova Partida
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          sfxEnabled: muted,
                          musicEnabled: muted,
                        }))
                      }
                      title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
                      className="p-2 rounded-lg bg-[#191F2B] hover:bg-[#232B3A] text-slate-300 hover:text-white border border-white/[0.08] transition-colors cursor-pointer shrink-0"
                    >
                      {muted ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleLiveRecord}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isRecordingLive
                          ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white'
                          : 'bg-[#191F2B] hover:bg-[#232B3A] border-white/[0.1] text-rose-300 hover:text-rose-200'
                      }`}
                    >
                      {isRecordingLive ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          Parar Gravação
                        </>
                      ) : (
                        <>
                          <Circle className="w-3 h-3 fill-current" />
                          Gravar Vídeo
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('exportar')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar MP4
                    </button>
                  </div>
                </div>

                {liveRecordingToast && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06] text-xs text-slate-300">
                    <span>{liveRecordingToast.message}</span>
                    {liveRecordingToast.url && liveRecordingToast.filename && (
                      <button
                        type="button"
                        onClick={() =>
                          triggerBlobDownload(
                            liveRecordingToast.url!,
                            liveRecordingToast.filename!
                          )
                        }
                        className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Baixar arquivo
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Collapsible Settings Inspector (outside recording area) */}
            {sidebarOpen && (
              <SettingsSidebar
                config={config}
                disabled={isRecordingLive || isExportBusy}
                onChange={(updater) => {
                  setConfig(updater);
                  audioRef.current?.resetTriggers();
                }}
                onResetDefaults={() => {
                  audioRef.current?.resetTriggers();
                  setConfig(createDefaultConfig('FESTA-2026'));
                  timeRef.current = 1.1;
                  setCurrentTime(1.1);
                  setPlayback('idle');
                }}
                onOpenInventory={() => setActiveTab('estoque')}
              />
            )}
          </div>
        )}

        {activeTab === 'estoque' && (
          <InventoryView
            plan={plan}
            config={config}
            onUpdatePrice={handleUpdatePrice}
            onResetPrices={() =>
              setConfig((prev) => ({
                ...prev,
                customPricesBlue: {},
                customPricesYellow: {},
              }))
            }
            onRandomizePrices={handleRandomizePrices}
            onBackToStage={() => setActiveTab('palco')}
          />
        )}

        {activeTab === 'roteiro' && (
          <TimelineScriptView
            plan={plan}
            currentTime={currentTime}
            onJumpToTime={(sec) => {
              timeRef.current = sec;
              setCurrentTime(sec);
              setPlayback('paused');
              setActiveTab('palco');
            }}
          />
        )}

        {activeTab === 'exportar' && (
          <ExportView
            plan={plan}
            settings={exportSettings}
            progress={exportProgress}
            onChangeSettings={setExportSettings}
            onStartExport={handleStartMp4Export}
            onCancelExport={handleCancelMp4Export}
          />
        )}
      </main>
    </div>
  );
}
