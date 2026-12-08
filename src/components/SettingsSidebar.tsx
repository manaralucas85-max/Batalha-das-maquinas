import { Dices, RotateCcw } from 'lucide-react';
import { BANKNOTE_THEMES, PRESET_CATALOGS } from '../engine/catalog';
import { generateRandomSeed } from '../engine/rng';
import {
  ALL_BANKNOTE_VALUES,
  BanknoteValue,
  MatchConfig,
  ProductPresetMode,
} from '../engine/types';

interface SettingsSidebarProps {
  config: MatchConfig;
  onChange: (updater: (prev: MatchConfig) => MatchConfig) => void;
  onResetDefaults: () => void;
  onOpenInventory: () => void;
  disabled?: boolean;
}

const PRESET_LIST: ProductPresetMode[] = [
  'classico',
  'doces',
  'bebidas',
  'lanchinhos',
  'surpresa',
];

export function SettingsSidebar({
  config,
  onChange,
  onResetDefaults,
  onOpenInventory,
  disabled = false,
}: SettingsSidebarProps) {
  const toggleNote = (value: BanknoteValue) => {
    onChange((prev) => {
      const enabledCount = ALL_BANKNOTE_VALUES.filter(
        (v) => prev.enabledNotes[v]
      ).length;
      // Keep at least one denomination enabled
      if (prev.enabledNotes[value] && enabledCount <= 1) return prev;
      return {
        ...prev,
        enabledNotes: {
          ...prev.enabledNotes,
          [value]: !prev.enabledNotes[value],
        },
      };
    });
  };

  return (
    <aside
      className="w-full xl:w-[348px] shrink-0 bg-[#131720] border border-white/[0.08] rounded-xl flex flex-col max-h-[calc(100vh-104px)] overflow-hidden"
      aria-label="Configurações da partida"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.07]">
        <h2 className="font-display text-sm font-semibold text-slate-100">
          Configurações
        </h2>
        <button
          type="button"
          onClick={onResetDefaults}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-100 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Padrão
        </button>
      </div>

      <div className="overflow-y-auto px-5 py-4 space-y-6 text-sm">
        {/* Preset Mode */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-300">
              Conjunto de produtos
            </label>
            <button
              type="button"
              onClick={onOpenInventory}
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
            >
              Editar preços
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {PRESET_LIST.map((mode) => {
              const def = PRESET_CATALOGS[mode];
              const active = config.presetMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      presetMode: mode,
                      customPricesBlue: {},
                      customPricesYellow: {},
                    }))
                  }
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-45 ${
                    active
                      ? 'bg-blue-600/18 border-blue-500/60 text-white'
                      : 'bg-[#191F2B] border-white/[0.05] text-slate-300 hover:border-white/[0.14] hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight">
                    {def.label}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                    {def.description}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <hr className="border-white/[0.07]" />

        {/* Stock & Deck Quantities */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-slate-300">
              Estoque e baralho
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {config.productCount * config.unitsPerSlot} itens/máq.
            </span>
          </div>

          <SliderRow
            label="Espaços por máquina"
            valueText={`${config.productCount}`}
            min={6}
            max={12}
            step={1}
            value={config.productCount}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, productCount: Math.round(v) }))
            }
          />

          <SliderRow
            label="Camadas por espaço"
            valueText={`${config.unitsPerSlot}×`}
            min={1}
            max={5}
            step={1}
            value={config.unitsPerSlot}
            disabled={disabled}
            onChange={(v) => {
              const nextLayers = Math.round(v);
              onChange((prev) => {
                // Keep enough banknotes automatically if current deck is too small for the new stack depth
                const recommendedMin = Math.min(
                  120,
                  Math.round(prev.productCount * nextLayers * 1.4)
                );
                return {
                  ...prev,
                  unitsPerSlot: nextLayers,
                  noteCount:
                    nextLayers > prev.unitsPerSlot && prev.noteCount < recommendedMin
                      ? recommendedMin
                      : prev.noteCount,
                };
              });
            }}
          />

          <SliderRow
            label="Quantidade de notas"
            valueText={`${config.noteCount}`}
            min={8}
            max={120}
            step={2}
            value={config.noteCount}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, noteCount: Math.round(v) }))
            }
          />

          {/* Enabled Banknotes & Frequency */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Valores das notas</span>
              <span className="text-[11px] text-slate-500">Frequência</span>
            </div>
            <div className="space-y-2">
              {ALL_BANKNOTE_VALUES.map((val) => {
                const enabled = config.enabledNotes[val];
                const weight = config.noteWeights[val] ?? 2;
                const theme = BANKNOTE_THEMES[val];
                return (
                  <div key={val} className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleNote(val)}
                      className={`w-16 py-1.5 rounded-md text-xs font-mono tabular-nums font-semibold border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        enabled
                          ? 'text-white border-white/20'
                          : 'bg-[#191F2B] text-slate-500 border-white/[0.06] line-through'
                      }`}
                      style={
                        enabled
                          ? { backgroundColor: `${theme.bgEnd}CC` }
                          : undefined
                      }
                    >
                      R$ {val}
                    </button>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      disabled={disabled || !enabled}
                      value={weight}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          noteWeights: {
                            ...prev.noteWeights,
                            [val]: Number(e.target.value),
                          },
                        }))
                      }
                      className="studio-slider flex-1 disabled:opacity-30"
                      aria-label={`Frequência da nota de R$ ${val}`}
                    />
                    <span className="w-6 text-right font-mono tabular-nums text-[11px] text-slate-400">
                      {enabled ? `${weight}×` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <hr className="border-white/[0.07]" />

        {/* Timing & Pace */}
        <section className="space-y-4">
          <h3 className="text-xs font-medium text-slate-300">
            Ritmo e animações
          </h3>

          <SliderRow
            label="Velocidade das rodadas"
            valueText={`${config.roundSpeed.toFixed(1)}×`}
            min={0.5}
            max={2.0}
            step={0.1}
            value={config.roundSpeed}
            disabled={disabled}
            onChange={(v) => onChange((prev) => ({ ...prev, roundSpeed: v }))}
          />

          <SliderRow
            label="Duração da venda"
            valueText={`${config.saleDuration.toFixed(1)}s`}
            min={1.5}
            max={5.0}
            step={0.1}
            value={config.saleDuration}
            disabled={disabled}
            onChange={(v) => onChange((prev) => ({ ...prev, saleDuration: v }))}
          />

          <SliderRow
            label="Duração da introdução"
            valueText={`${config.introDuration.toFixed(1)}s`}
            min={1.5}
            max={6.0}
            step={0.1}
            value={config.introDuration}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, introDuration: v }))
            }
          />

          <SliderRow
            label="Duração da comemoração"
            valueText={`${config.celebrationDuration.toFixed(1)}s`}
            min={3.0}
            max={8.0}
            step={0.5}
            value={config.celebrationDuration}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, celebrationDuration: v }))
            }
          />
        </section>

        <hr className="border-white/[0.07]" />

        {/* Audio & Narration */}
        <section className="space-y-3">
          <h3 className="text-xs font-medium text-slate-300">
            Áudio e narração
          </h3>

          <ToggleRow
            label="Efeitos sonoros"
            checked={config.sfxEnabled}
            disabled={disabled}
            onChange={(v) => onChange((prev) => ({ ...prev, sfxEnabled: v }))}
          />
          <ToggleRow
            label="Trilha musical suave"
            checked={config.musicEnabled}
            disabled={disabled}
            onChange={(v) => onChange((prev) => ({ ...prev, musicEnabled: v }))}
          />
          <ToggleRow
            label="Narração em voz (PT-BR)"
            checked={config.narrationEnabled}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, narrationEnabled: v }))
            }
          />
          <ToggleRow
            label="Legendas na cena"
            checked={config.subtitlesEnabled}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, subtitlesEnabled: v }))
            }
          />
        </section>

        <hr className="border-white/[0.07]" />

        {/* Seed & Rules */}
        <section className="space-y-3 pb-1">
          <h3 className="text-xs font-medium text-slate-300">
            Semente aleatória
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={config.seed}
              disabled={disabled}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  seed: e.target.value.toUpperCase().slice(0, 20),
                }))
              }
              className="flex-1 min-w-0 bg-[#191F2B] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500 disabled:opacity-45"
              placeholder="FESTA-2026"
              aria-label="Semente aleatória da partida"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                onChange((prev) => ({ ...prev, seed: generateRandomSeed() }))
              }
              title="Sortear nova semente"
              className="p-2 bg-[#191F2B] border border-white/[0.1] rounded-lg text-slate-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer disabled:opacity-45 shrink-0"
            >
              <Dices className="w-4 h-4" />
            </button>
          </div>

          <ToggleRow
            label="Embaralhar vitrines"
            checked={config.independentShuffle}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, independentShuffle: v }))
            }
          />
          <ToggleRow
            label="Evitar rodadas travadas"
            checked={config.smartDeckAssist}
            disabled={disabled}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, smartDeckAssist: v }))
            }
          />
        </section>
      </div>
    </aside>
  );
}

function SliderRow({
  label,
  valueText,
  min,
  max,
  step,
  value,
  disabled,
  onChange,
}: {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono tabular-nums font-medium text-slate-100">
          {valueText}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider disabled:opacity-40"
      />
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
      <span className="text-xs text-slate-300">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer disabled:opacity-40 shrink-0 ${
          checked ? 'bg-blue-600' : 'bg-[#272F3D]'
        }`}
      >
        <span
          className={`block w-3.5 h-3.5 rounded-full bg-white shadow transition-transform duration-150 ${
            checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </label>
  );
}
