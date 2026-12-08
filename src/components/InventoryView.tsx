import { useEffect, useRef } from 'react';
import { RotateCcw, Shuffle } from 'lucide-react';
import { drawProductArtwork } from '../engine/drawProducts';
import { MachineSide, MatchConfig, MatchPlan, ProductItem } from '../engine/types';

interface InventoryViewProps {
  plan: MatchPlan;
  config: MatchConfig;
  onUpdatePrice: (side: MachineSide | 'both', key: string, price: number) => void;
  onResetPrices: () => void;
  onRandomizePrices: () => void;
  onBackToStage: () => void;
}

function ProductThumb({ item }: { item: ProductItem }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    drawProductArtwork(ctx, item, c.width / 2, c.height / 2 + 2, 72, {
      shadow: true,
    });
  }, [item]);
  return (
    <canvas
      ref={ref}
      width={92}
      height={92}
      className="w-11 h-11 shrink-0 rounded-lg bg-[#E2E8F0]"
    />
  );
}

export function InventoryView({
  plan,
  config,
  onUpdatePrice,
  onResetPrices,
  onRandomizePrices,
  onBackToStage,
}: InventoryViewProps) {
  const blueTotal = plan.initialBlue.reduce(
    (acc, i) => acc + i.price * i.initialQuantity,
    0
  );
  const yellowTotal = plan.initialYellow.reduce(
    (acc, i) => acc + i.price * i.initialQuantity,
    0
  );
  const totalUnits = config.productCount * config.unitsPerSlot;

  return (
    <div className="max-w-[1280px] mx-auto w-full px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">
            Estoque e preços das máquinas
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Personalize os preços de R$ 1 a R$ 10 de forma independente para criar
            combinações diferentes em cada rodada.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRandomizePrices}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#191F2B] border border-white/[0.1] text-slate-200 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Preços aleatórios
          </button>
          <button
            type="button"
            onClick={onResetPrices}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#191F2B] border border-white/[0.1] text-slate-200 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar padrão
          </button>
          <button
            type="button"
            onClick={onBackToStage}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Voltar ao palco
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <MachineStockTable
          side="blue"
          title="Máquina Azul"
          subtitle={`${totalUnits} itens (${config.productCount}×${config.unitsPerSlot}) · Total R$ ${blueTotal}`}
          items={plan.initialBlue}
          accentClass="text-sky-400"
          onUpdatePrice={(key, price) => onUpdatePrice('blue', key, price)}
        />
        <MachineStockTable
          side="yellow"
          title="Máquina Amarela"
          subtitle={`${totalUnits} itens (${config.productCount}×${config.unitsPerSlot}) · Total R$ ${yellowTotal}`}
          items={plan.initialYellow}
          accentClass="text-amber-400"
          onUpdatePrice={(key, price) => onUpdatePrice('yellow', key, price)}
        />
      </div>
    </div>
  );
}

function MachineStockTable({
  side,
  title,
  subtitle,
  items,
  accentClass,
  onUpdatePrice,
}: {
  side: MachineSide;
  title: string;
  subtitle: string;
  items: ProductItem[];
  accentClass: string;
  onUpdatePrice: (key: string, price: number) => void;
}) {
  return (
    <section className="bg-[#131720] border border-white/[0.08] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-baseline justify-between gap-4">
        <h2 className={`font-display text-base font-semibold ${accentClass}`}>
          {title}
        </h2>
        <span className="text-xs font-mono tabular-nums text-slate-400">
          {subtitle}
        </span>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {items.map((item) => (
          <div
            key={item.id}
            className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <ProductThumb item={item} />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-100 truncate">
                  {item.name}
                </div>
                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  Prateleira {item.slotCode} · {item.initialQuantity}{' '}
                  {item.initialQuantity === 1 ? 'camada' : 'camadas'} (R${' '}
                  {item.price * item.initialQuantity} total)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdatePrice(item.key, Math.max(1, item.price - 1))
                }
                disabled={item.price <= 1}
                aria-label={`Diminuir preço de ${item.name} na máquina ${side}`}
                className="w-8 h-8 rounded-md bg-[#191F2B] border border-white/[0.08] text-slate-200 hover:bg-[#232B3A] disabled:opacity-35 font-mono cursor-pointer"
              >
                -
              </button>
              <span className="w-14 text-center font-mono tabular-nums text-sm font-semibold text-white">
                R$ {item.price}
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrice(item.key, Math.min(10, item.price + 1))
                }
                disabled={item.price >= 10}
                aria-label={`Aumentar preço de ${item.name} na máquina ${side}`}
                className="w-8 h-8 rounded-md bg-[#191F2B] border border-white/[0.08] text-slate-200 hover:bg-[#232B3A] disabled:opacity-35 font-mono cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
