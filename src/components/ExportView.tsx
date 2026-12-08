import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  XCircle,
} from 'lucide-react';
import {
  checkMp4ExportCapabilities,
  triggerBlobDownload,
} from '../engine/videoExporter';
import {
  ExportFps,
  ExportProgress,
  ExportQuality,
  ExportSettings,
  MatchPlan,
} from '../engine/types';

interface ExportViewProps {
  plan: MatchPlan;
  settings: ExportSettings;
  progress: ExportProgress;
  onChangeSettings: (updater: (prev: ExportSettings) => ExportSettings) => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function fmtSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ExportView({
  plan,
  settings,
  progress,
  onChangeSettings,
  onStartExport,
  onCancelExport,
}: ExportViewProps) {
  const [caps, setCaps] = useState<{
    webCodecsMp4: boolean;
    audioEncoding: boolean;
    mediaRecorderMp4: boolean;
  } | null>(null);

  useEffect(() => {
    checkMp4ExportCapabilities()
      .then(setCaps)
      .catch(() => setCaps(null));
  }, []);

  const isBusy =
    progress.status === 'preparing' ||
    progress.status === 'audio' ||
    progress.status === 'encoding' ||
    progress.status === 'muxing';

  const totalFrames = Math.ceil(plan.totalDuration * settings.fps);
  const estMbps =
    (settings.quality === 'ultra' ? 14 : settings.quality === 'high' ? 9 : 5.5) *
    (settings.fps === 60 ? 1.35 : 1);
  const estSizeMb = Math.max(1, (estMbps * plan.totalDuration) / 8);

  return (
    <div className="max-w-[1100px] mx-auto w-full px-6 py-6 space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-xl font-semibold text-white">
          Exportar vídeo MP4 (Full HD 1920×1080)
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Renderização limpa quadro a quadro da partida completa com áudio
          sincronizado, sem controles da interface e sem cursor do mouse.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Settings */}
        <section className="lg:col-span-5 bg-[#131720] border border-white/[0.08] rounded-xl p-5 space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">
              Nome do arquivo
            </label>
            <input
              type="text"
              disabled={isBusy}
              value={settings.filename}
              onChange={(e) =>
                onChangeSettings((p) => ({ ...p, filename: e.target.value }))
              }
              className="w-full bg-[#191F2B] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-blue-500 disabled:opacity-45"
              placeholder="batalha-maquinas-automaticas"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">
              Taxa de quadros
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([30, 60] as ExportFps[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onChangeSettings((p) => ({ ...p, fps }))}
                  className={`py-2.5 px-3 rounded-lg text-xs font-mono tabular-nums font-semibold border transition-colors cursor-pointer disabled:opacity-45 ${
                    settings.fps === fps
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#191F2B] border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {fps} FPS
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">
              Qualidade de compressão
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'standard', label: 'Padrão' },
                  { id: 'high', label: 'Alta' },
                  { id: 'ultra', label: 'YouTube HQ' },
                ] as Array<{ id: ExportQuality; label: string }>
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onChangeSettings((p) => ({ ...p, quality: q.id }))
                  }
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                    settings.quality === q.id
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-[#191F2B] border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer select-none">
            <div>
              <div className="text-xs font-medium text-slate-200">
                Incluir áudio sincronizado
              </div>
              <div className="text-[11px] text-slate-400">
                Efeitos sonoros e trilha gerados em estéreo 48 kHz
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.includeAudio}
              disabled={isBusy}
              onClick={() =>
                onChangeSettings((p) => ({
                  ...p,
                  includeAudio: !p.includeAudio,
                }))
              }
              className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                settings.includeAudio ? 'bg-blue-600' : 'bg-[#272F3D]'
              }`}
            >
              <span
                className={`block w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
                  settings.includeAudio
                    ? 'translate-x-[19px]'
                    : 'translate-x-[3px]'
                }`}
              />
            </button>
          </label>

          <hr className="border-white/[0.07]" />

          {/* Clean unboxed summary specs */}
          <dl className="grid grid-cols-2 gap-y-2.5 text-xs">
            <dt className="text-slate-400">Resolução</dt>
            <dd className="text-right font-mono tabular-nums text-slate-100">
              1920 × 1080 (16:9)
            </dd>
            <dt className="text-slate-400">Duração total</dt>
            <dd className="text-right font-mono tabular-nums text-slate-100">
              {fmtSec(plan.totalDuration)} ({plan.rounds.length} rodadas)
            </dd>
            <dt className="text-slate-400">Total de quadros</dt>
            <dd className="text-right font-mono tabular-nums text-slate-100">
              {totalFrames.toLocaleString('pt-BR')}
            </dd>
            <dt className="text-slate-400">Tamanho estimado</dt>
            <dd className="text-right font-mono tabular-nums text-slate-100">
              ~{estSizeMb.toFixed(0)} MB
            </dd>
            <dt className="text-slate-400">Motor de exportação</dt>
            <dd className="text-right font-mono text-slate-200">
              {caps === null
                ? 'Verificando...'
                : caps.webCodecsMp4
                  ? 'WebCodecs H.264 MP4'
                  : caps.mediaRecorderMp4
                    ? 'MediaRecorder MP4'
                    : 'MediaRecorder WebM'}
            </dd>
          </dl>

          <div className="pt-1">
            {isBusy ? (
              <button
                type="button"
                onClick={onCancelExport}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-rose-600/20 border border-rose-500/50 text-rose-200 hover:bg-rose-600/30 text-sm font-semibold transition-colors cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                Cancelar renderização
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartExport}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Gerar e baixar MP4
              </button>
            )}
          </div>
        </section>

        {/* Right: Render Status & Finished Video Preview */}
        <section className="lg:col-span-7 bg-[#131720] border border-white/[0.08] rounded-xl p-5 space-y-5">
          {progress.status === 'idle' && (
            <div className="aspect-video rounded-lg bg-[#0D1016] border border-white/[0.06] flex flex-col items-center justify-center p-8 text-center">
              <Film className="w-10 h-10 text-slate-500 mb-3" />
              <p className="text-sm font-medium text-slate-200">
                Pronto para renderizar o episódio completo
              </p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-md leading-relaxed">
                O vídeo incluirá introdução, sorteio e entrada de todas as{' '}
                {plan.rounds.length} notas, rotação das espirais, queda dos
                produtos, atualização do progresso e comemoração de vitória.
              </p>
            </div>
          )}

          {isBusy && (
            <div className="aspect-video rounded-lg bg-[#0D1016] border border-white/[0.08] flex flex-col items-center justify-center p-8 space-y-5">
              <Loader2 className="w-9 h-9 text-blue-400 animate-spin" />
              <div className="text-center space-y-1">
                <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
                  {progress.percent}%
                </div>
                <p className="text-xs text-slate-300">{progress.message}</p>
              </div>
              <div className="w-full max-w-md h-2.5 rounded-full bg-[#1E2533] overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${Math.max(2, progress.percent)}%` }}
                />
              </div>
              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-400">
                <span>
                  Quadro {progress.currentFrame}/{progress.totalFrames}
                </span>
                <span aria-hidden="true">·</span>
                <span>Decorrido {fmtSec(progress.elapsedSec)}</span>
                <span aria-hidden="true">·</span>
                <span>Restante ~{fmtSec(progress.etaSec)}</span>
              </div>
            </div>
          )}

          {progress.status === 'done' && progress.blobUrl && (
            <div className="space-y-4">
              <video
                src={progress.blobUrl}
                controls
                playsInline
                className="w-full aspect-video rounded-lg bg-black border border-white/[0.08]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {progress.finalFilename} ·{' '}
                    {progress.fileSizeBytes
                      ? fmtSize(progress.fileSizeBytes)
                      : ''}{' '}
                    · Renderizado em {fmtSec(progress.elapsedSec)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerBlobDownload(
                      progress.blobUrl!,
                      progress.finalFilename || 'batalha-maquinas.mp4'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar novamente
                </button>
              </div>
            </div>
          )}

          {progress.status === 'cancelled' && (
            <div className="aspect-video rounded-lg bg-[#0D1016] border border-white/[0.06] flex flex-col items-center justify-center p-8 text-center">
              <XCircle className="w-9 h-9 text-slate-400 mb-3" />
              <p className="text-sm font-medium text-slate-200">
                Exportação cancelada
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Você pode ajustar as configurações e iniciar uma nova renderização
                quando quiser.
              </p>
            </div>
          )}

          {progress.status === 'error' && (
            <div className="aspect-video rounded-lg bg-[#0D1016] border border-rose-500/30 flex flex-col items-center justify-center p-8 text-center">
              <AlertCircle className="w-9 h-9 text-rose-400 mb-3" />
              <p className="text-sm font-medium text-rose-200">
                Não foi possível concluir a exportação
              </p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-md">
                {progress.error || 'Tente novamente em 30 FPS ou utilize Chrome/Edge.'}
              </p>
            </div>
          )}

          <div className="text-xs text-slate-400 leading-relaxed pt-1 border-t border-white/[0.06]">
            Dica: a narração de voz sintética do navegador (Web Speech API) toca
            durante a reprodução ao vivo; o arquivo MP4 exportado inclui a trilha
            musical, os efeitos sonoros em estéreo e as legendas da cena
            sincronizadas quadro a quadro.
          </div>
        </section>
      </div>
    </div>
  );
}
