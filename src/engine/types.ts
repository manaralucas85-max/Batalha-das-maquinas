export type MachineSide = 'blue' | 'yellow';

export type ProductPresetMode =
  | 'classico'
  | 'doces'
  | 'bebidas'
  | 'lanchinhos'
  | 'surpresa';

export type BanknoteValue = 1 | 2 | 5 | 10 | 20;

export const ALL_BANKNOTE_VALUES: BanknoteValue[] = [1, 2, 5, 10, 20];

export type ProductArtwork =
  | 'pirulito'
  | 'chocolate'
  | 'suco'
  | 'biscoito'
  | 'refrigerante'
  | 'sorvete'
  | 'bolinho'
  | 'salgadinho'
  | 'leite'
  | 'bala'
  | 'caixa_doces'
  | 'kit_guloseimas'
  | 'donut'
  | 'algodao_doce'
  | 'marshmallow'
  | 'chiclete'
  | 'vitamina'
  | 'achocolatado'
  | 'agua_coco'
  | 'limonada'
  | 'pipoca'
  | 'pretzel'
  | 'sanduiche'
  | 'muffin'
  | 'ovo_surpresa'
  | 'cubo_magico'
  | 'mini_robo'
  | 'pelucia';

export interface ProductTemplate {
  key: string;
  name: string;
  shortName: string;
  defaultPrice: number;
  artwork: ProductArtwork;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  code: string;
}

export interface ProductItem {
  id: string;
  key: string;
  name: string;
  shortName: string;
  price: number;
  quantity: number;
  initialQuantity: number;
  soldCount: number;
  artwork: ProductArtwork;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  slotIndex: number;
  slotCode: string;
  sold: boolean;
  soldInRound: number | null;
}

export interface MachineProgress {
  sold: number;
  total: number;
  ratio: number;
  soldValue: number;
  remainingValue: number;
}

export interface MatchConfig {
  presetMode: ProductPresetMode;
  productCount: number; // 6..12 slots per machine
  unitsPerSlot: number; // 1..5 stacked layers per slot
  noteCount: number; // 8..120 banknotes in deck
  enabledNotes: Record<BanknoteValue, boolean>;
  noteWeights: Record<BanknoteValue, number>; // 1..5 relative frequency
  roundSpeed: number; // 0.5..2.0 multiplier
  saleDuration: number; // 1.5..5.0 seconds
  introDuration: number; // 2.0..6.0 seconds
  celebrationDuration: number; // 3.0..8.0 seconds
  sfxEnabled: boolean;
  musicEnabled: boolean;
  narrationEnabled: boolean;
  subtitlesEnabled: boolean;
  seed: string;
  independentShuffle: boolean;
  smartDeckAssist: boolean; // Keeps match exciting so it finishes without endless stalls
  customPricesBlue: Record<string, number>;
  customPricesYellow: Record<string, number>;
}

export interface MachineRoundResult {
  side: MachineSide;
  success: boolean;
  selectedIds: string[];
  selectedProducts: ProductItem[];
  totalPrice: number;
  equationText: string;
  progressAfter: MachineProgress;
  remainingCountAfter: number;
  inventoryAfter: ProductItem[];
}

export type RoundSubPhase =
  | 'draw'
  | 'slide'
  | 'scan'
  | 'dispense'
  | 'interval';

export interface RoundPlan {
  roundNumber: number; // 1-indexed
  noteValue: BanknoteValue;
  noteSerial: string;
  remainingNotesAfter: number;
  blue: MachineRoundResult;
  yellow: MachineRoundResult;
  startTime: number;
  drawEnd: number;
  slideEnd: number;
  scanEnd: number;
  dispenseEnd: number;
  endTime: number;
  subtitleDraw: string;
  subtitleResult: string;
  narrationDraw: string;
  narrationResult: string;
}

export type VictoryOutcome =
  | 'blue_cleared'
  | 'yellow_cleared'
  | 'tie_cleared'
  | 'blue_points'
  | 'yellow_points'
  | 'tie_points';

export interface VictoryInfo {
  winner: MachineSide | 'tie';
  outcome: VictoryOutcome;
  headline: string;
  subheadline: string;
  reason: 'sold_out' | 'out_of_notes' | 'no_more_combos';
  blueProgress: MachineProgress;
  yellowProgress: MachineProgress;
  startTime: number;
  endTime: number;
  narrationText: string;
}

export interface MatchPlan {
  seed: string;
  config: MatchConfig;
  initialBlue: ProductItem[];
  initialYellow: ProductItem[];
  deck: BanknoteValue[];
  rounds: RoundPlan[];
  victory: VictoryInfo;
  introStart: number;
  introEnd: number;
  totalDuration: number;
}

export type ActivePhaseKind = 'intro' | 'round' | 'victory';

export interface ActiveTimelineSnapshot {
  kind: ActivePhaseKind;
  time: number;
  normalizedProgress: number; // 0..1 across full match
  roundIndex: number; // -1 if not in round
  round: RoundPlan | null;
  subPhase: RoundSubPhase | null;
  subPhaseT: number; // 0..1 inside subphase
  blueInventory: ProductItem[];
  yellowInventory: ProductItem[];
  blueProgress: MachineProgress;
  yellowProgress: MachineProgress;
  subtitle: string;
}

export type ExportFps = 30 | 60;
export type ExportQuality = 'standard' | 'high' | 'ultra';

export interface ExportSettings {
  fps: ExportFps;
  quality: ExportQuality;
  includeAudio: boolean;
  filename: string;
}

export type ExportStatus =
  | 'idle'
  | 'preparing'
  | 'audio'
  | 'encoding'
  | 'muxing'
  | 'done'
  | 'cancelled'
  | 'error';

export interface ExportProgress {
  status: ExportStatus;
  currentFrame: number;
  totalFrames: number;
  percent: number;
  elapsedSec: number;
  etaSec: number;
  message: string;
  method?: 'webcodecs-mp4' | 'mediarecorder-mp4' | 'mediarecorder-webm';
  blobUrl?: string;
  fileSizeBytes?: number;
  finalFilename?: string;
  error?: string;
}
