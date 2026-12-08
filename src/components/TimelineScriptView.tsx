import { Play } from 'lucide-react';
import { MatchPlan, ProductItem } from '../engine/types';

interface TimelineScriptViewProps {
  plan: MatchPlan;
  currentTime: number;
  onJumpToTime: (sec: number) => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSoldProducts(items: readonly ProductItem[]): string {
  const grouped: Array<{ item: ProductItem; count: number }> = [];
  for (const it of items) {
    const existing = grouped.find((g) => g.item.id === it.id);
    if (existing) existing.count++;
    else grouped.push({ item: it, count: 1 });
  }
  return grouped
    .map((g) =>
      g.count > 1
        ? `${g.count}× ${g.item.shortName} (R$ ${g.item.price})`
        : `${g.item.shortName} (R$ ${g.item.price})`
    )
    .join(' + ');
}

export function TimelineScriptView({
  plan,
  currentTime,
  onJumpToTime,
}: TimelineScriptViewProps) {
  const blueSales = plan.rounds.filter((r) => r.blue.success).length;
  const yellowSales = plan.rounds.filter((r) => r.yellow.success).length;

  return (
    <div className="max-w-[1280px] mx-auto w-full px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">
            Roteiro da partida
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Semente {plan.seed} · {plan.rounds.length} rodadas · Duração total{' '}
            {fmtTime(plan.totalDuration)} · Azul {blueSales} vendas · Amarela{' '}
            {yellowSales} vendas
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-300">
          Resultado: {plan.victory.headline}
        </div>
      </div>

      <div className="bg-[#131720] border border-white/[0.08] rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
              <th className="py-3 px-4 w-24">Tempo</th>
              <th className="py-3 px-4 w-28">Rodada</th>
              <th className="py-3 px-4 w-24">Nota</th>
              <th className="py-3 px-4">Máquina Azul</th>
              <th className="py-3 px-4">Máquina Amarela</th>
              <th className="py-3 px-4 w-24 text-right">Ir para</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-sm">
            {/* Intro Row */}
            <tr
              className={`hover:bg-white/[0.03] transition-colors ${
                currentTime < plan.introEnd ? 'bg-blue-500/[0.08]' : ''
              }`}
            >
              <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400">
                00:00
              </td>
              <td className="py-3 px-4 font-medium text-slate-200">Introdução</td>
              <td className="py-3 px-4 text-slate-500">—</td>
              <td className="py-3 px-4 text-slate-300" colSpan={2}>
                Apresentação das duas máquinas e título principal
              </td>
              <td className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onJumpToTime(0.4)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-400 hover:text-white hover:bg-blue-600/30 rounded-md transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Ver
                </button>
              </td>
            </tr>

            {plan.rounds.map((r) => {
              const isActive =
                currentTime >= r.startTime && currentTime < r.endTime;
              return (
                <tr
                  key={r.roundNumber}
                  className={`hover:bg-white/[0.03] transition-colors ${
                    isActive ? 'bg-blue-500/[0.08]' : ''
                  }`}
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400">
                    {fmtTime(r.startTime)}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-200">
                    Rodada {r.roundNumber}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-white">
                    R$ {r.noteValue}
                  </td>
                  <td className="py-3 px-4">
                    {r.blue.success ? (
                      <div>
                        <div className="text-emerald-400 text-xs font-medium">
                          {formatSoldProducts(r.blue.selectedProducts)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                          Placar {r.blue.progressAfter.sold}/
                          {r.blue.progressAfter.total}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-rose-400">
                        Ops! Sem combinação exata
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {r.yellow.success ? (
                      <div>
                        <div className="text-emerald-400 text-xs font-medium">
                          {formatSoldProducts(r.yellow.selectedProducts)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                          Placar {r.yellow.progressAfter.sold}/
                          {r.yellow.progressAfter.total}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-rose-400">
                        Ops! Sem combinação exata
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onJumpToTime(r.startTime + 0.05)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-400 hover:text-white hover:bg-blue-600/30 rounded-md transition-colors cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Ver
                    </button>
                  </td>
                </tr>
              );
            })}

            {/* Victory Row */}
            <tr
              className={`hover:bg-white/[0.03] transition-colors ${
                currentTime >= plan.victory.startTime ? 'bg-amber-500/[0.08]' : ''
              }`}
            >
              <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400">
                {fmtTime(plan.victory.startTime)}
              </td>
              <td className="py-3 px-4 font-medium text-amber-300">Final</td>
              <td className="py-3 px-4 text-slate-500">—</td>
              <td className="py-3 px-4 text-slate-100 font-medium" colSpan={2}>
                {plan.victory.headline} ({plan.victory.subheadline})
              </td>
              <td className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onJumpToTime(plan.victory.startTime + 0.5)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-300 hover:text-white hover:bg-amber-500/25 rounded-md transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Ver
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
