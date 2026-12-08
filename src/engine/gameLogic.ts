import { PRESET_CATALOGS } from './catalog';
import { createRng, SeededRng } from './rng';
import {
  ActiveTimelineSnapshot,
  ALL_BANKNOTE_VALUES,
  BanknoteValue,
  MachineProgress,
  MachineRoundResult,
  MachineSide,
  MatchConfig,
  MatchPlan,
  ProductItem,
  RoundPlan,
  VictoryInfo,
} from './types';

function slotCodeForIndex(index: number, cols: number): string {
  const row = Math.floor(index / cols);
  const col = (index % cols) + 1;
  const letter = String.fromCharCode(65 + row);
  return `${letter}${col}`;
}

export function getGridDimensions(productCount: number): {
  cols: number;
  rows: number;
} {
  if (productCount <= 6) return { cols: 3, rows: 2 };
  if (productCount <= 8) return { cols: 4, rows: 2 };
  if (productCount <= 9) return { cols: 3, rows: 3 };
  if (productCount <= 10) return { cols: 3, rows: 4 }; // 3+3+2+2 or 3+3+3+1 centered cleanly
  return { cols: 3, rows: 4 }; // 11 or 12
}

/**
 * Builds an independent vending machine inventory for Blue or Yellow side.
 */
export function createMachineInventory(
  side: MachineSide,
  config: MatchConfig,
  rng: SeededRng
): ProductItem[] {
  const preset = PRESET_CATALOGS[config.presetMode] ?? PRESET_CATALOGS.classico;
  const count = Math.max(6, Math.min(12, Math.round(config.productCount)));
  const layers = Math.max(1, Math.min(5, Math.round(config.unitsPerSlot ?? 1)));
  const baseTemplates = preset.products.slice(0, count);

  const customPrices =
    side === 'blue' ? config.customPricesBlue : config.customPricesYellow;

  const ordered = config.independentShuffle
    ? rng.shuffle(baseTemplates)
    : baseTemplates;

  const { cols } = getGridDimensions(count);

  return ordered.map((tpl, idx) => {
    const rawPrice = customPrices[tpl.key] ?? tpl.defaultPrice;
    const price = Math.max(1, Math.min(10, Math.round(rawPrice)));
    return {
      id: `${side}-${tpl.key}-${idx}`,
      key: tpl.key,
      name: tpl.name,
      shortName: tpl.shortName,
      price,
      quantity: layers,
      initialQuantity: layers,
      soldCount: 0,
      artwork: tpl.artwork,
      primaryColor: tpl.primaryColor,
      secondaryColor: tpl.secondaryColor,
      accentColor: tpl.accentColor,
      slotIndex: idx,
      slotCode: slotCodeForIndex(idx, cols),
      sold: false,
      soldInRound: null,
    };
  });
}

/**
 * Returns active banknote denominations (guarantees at least one).
 */
export function getActiveDenominations(config: MatchConfig): BanknoteValue[] {
  const active = ALL_BANKNOTE_VALUES.filter((v) => config.enabledNotes[v]);
  return active.length > 0 ? active : [1, 2, 5, 10];
}

/**
 * Generates an unshuffled pool of banknotes according to user weights & count.
 */
export function generateNotes(
  config: MatchConfig,
  rng: SeededRng
): BanknoteValue[] {
  const active = getActiveDenominations(config);
  const count = Math.max(4, Math.min(120, Math.round(config.noteCount)));

  const weightedBag: BanknoteValue[] = [];
  for (const denom of active) {
    const w = Math.max(1, Math.min(5, Math.round(config.noteWeights[denom] ?? 2)));
    for (let i = 0; i < w; i++) {
      weightedBag.push(denom);
    }
  }

  const notes: BanknoteValue[] = [];
  // Guarantee every enabled denomination appears at least once if noteCount allows
  for (const denom of active) {
    if (notes.length < count) {
      notes.push(denom);
    }
  }
  while (notes.length < count) {
    notes.push(rng.pick(weightedBag));
  }
  return notes;
}

/**
 * Shuffles a banknote deck using Fisher-Yates with the seeded PRNG.
 */
export function shuffleNotes(
  notes: readonly BanknoteValue[],
  rng: SeededRng
): BanknoteValue[] {
  return rng.shuffle(notes);
}

/**
 * Checks via bounded DP whether ANY exact subset of available product layers sums to target.
 */
export function hasExactSubsetSum(
  inventory: readonly ProductItem[],
  target: number
): boolean {
  if (target <= 0) return false;
  const dp = new Uint8Array(target + 1);
  dp[0] = 1;
  for (let i = 0; i < inventory.length; i++) {
    const item = inventory[i];
    if (item.sold || item.quantity <= 0) continue;
    const p = item.price;
    if (p > target) continue;
    const maxCopies = Math.min(item.quantity, Math.floor(target / p));
    for (let c = 0; c < maxCopies; c++) {
      for (let s = target; s >= p; s--) {
        if (dp[s - p]) dp[s] = 1;
      }
      if (dp[target]) return true;
    }
  }
  return dp[target] === 1;
}

/**
 * Exact bounded Subset-Sum solver via backtracking (pruned with suffix sums).
 * Respects remaining stacked layers (`quantity`) per slot. No change, no partial sales.
 * Chooses a fun, varied exact combination deterministically via PRNG:
 * prefers distinct slots, deeper stacks, and non-banknote pairings so kids see rich
 * animations while still selling multi-layer same-slot combos cleanly late-game.
 */
export function findProductCombination(
  inventory: readonly ProductItem[],
  targetAmount: number,
  rng: SeededRng
): ProductItem[] | null {
  if (targetAmount <= 0) return null;

  const available = inventory
    .filter((item) => !item.sold && item.quantity > 0 && item.price <= targetAmount)
    .sort((a, b) => b.price - a.price);

  if (available.length === 0) return null;

  // Quick bounded DP check first
  if (!hasExactSubsetSum(available, targetAmount)) {
    return null;
  }

  // Suffix value sums (accounting for all available stacked layers) for pruning
  const suffixSum = new Array<number>(available.length + 1).fill(0);
  for (let i = available.length - 1; i >= 0; i--) {
    suffixSum[i] = suffixSum[i + 1] + available[i].price * available[i].quantity;
  }

  const solutions: ProductItem[][] = [];
  const current: ProductItem[] = [];
  const MAX_SOLUTIONS = 64;

  // First try preferring at most 1 layer per slot (visually clearest multi-product combos),
  // and also explore multi-copy takes (up to `quantity`) so we never miss a valid solution.
  function backtrack(startIdx: number, remaining: number, allowMultiPerSlot: boolean) {
    if (solutions.length >= MAX_SOLUTIONS) return;
    if (remaining === 0) {
      solutions.push(current.slice());
      return;
    }
    if (startIdx >= available.length || suffixSum[startIdx] < remaining) {
      return;
    }

    const item = available[startIdx];
    const maxTake = allowMultiPerSlot
      ? Math.min(item.quantity, Math.floor(remaining / item.price), 4)
      : item.price <= remaining
        ? 1
        : 0;

    // Cap total dropped items per single round at 6 so tray stays readable and uncluttered
    const roomLeft = Math.max(0, 6 - current.length);
    const limit = Math.min(maxTake, roomLeft);

    for (let take = limit; take >= 1; take--) {
      for (let k = 0; k < take; k++) current.push(item);
      backtrack(startIdx + 1, remaining - take * item.price, allowMultiPerSlot);
      for (let k = 0; k < take; k++) current.pop();
    }

    // Also try skipping this slot
    backtrack(startIdx + 1, remaining, allowMultiPerSlot);
  }

  // Pass 1: distinct-slot solutions
  backtrack(0, targetAmount, false);
  // Pass 2: if few/no distinct-slot solutions, allow taking multiple layers from same slot
  if (solutions.length < 6) {
    backtrack(0, targetAmount, true);
  }
  // Pass 3: absolute safety fallback without the 6-item visual cap (e.g. only R$ 1 items left for R$ 10)
  if (solutions.length === 0) {
    function backtrackUnboundedCount(startIdx: number, remaining: number) {
      if (solutions.length >= 8) return;
      if (remaining === 0) {
        solutions.push(current.slice());
        return;
      }
      if (startIdx >= available.length || suffixSum[startIdx] < remaining) return;
      const item = available[startIdx];
      const maxTake = Math.min(item.quantity, Math.floor(remaining / item.price));
      for (let take = maxTake; take >= 0; take--) {
        for (let k = 0; k < take; k++) current.push(item);
        backtrackUnboundedCount(startIdx + 1, remaining - take * item.price);
        for (let k = 0; k < take; k++) current.pop();
      }
    }
    backtrackUnboundedCount(0, targetAmount);
  }

  if (solutions.length === 0) return null;
  if (solutions.length === 1) {
    return solutions[0].slice().sort((a, b) => a.slotIndex - b.slotIndex);
  }

  // Score solutions: favor distinct slots, deeper remaining stacks (balanced emptying!),
  // exciting 2-4 item combos, and non-banknote price pairings (e.g. 7+3=10, 8+2=10, 3+2=5).
  const banknoteSet = new Set([1, 2, 5, 10, 20]);
  const scored = solutions.map((sol) => {
    const distinctIds = new Set(sol.map((it) => it.id)).size;
    const allDistinct = distinctIds === sol.length;
    const nonNoteCount = sol.filter((it) => !banknoteSet.has(it.price)).length;
    const avgDepth =
      sol.reduce((acc, it) => acc + it.quantity, 0) / Math.max(1, sol.length);
    const comboBonus = sol.length >= 2 && sol.length <= 4 ? 2.4 : 0;
    const distinctBonus = allDistinct ? 2.2 : 0;
    const depthBonus = avgDepth * 0.9;
    const score =
      comboBonus + distinctBonus + depthBonus + nonNoteCount * 1.3 + rng.next() * 2.4;
    return { sol, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const topPool = scored.slice(0, Math.min(4, scored.length));
  const chosen = rng.pick(topPool).sol;

  // Sort nicely by shelf order so animations flow left-to-right, top-to-bottom
  return chosen.slice().sort((a, b) => a.slotIndex - b.slotIndex);
}

/**
 * Strictly validates a proposed sale against current stacked inventory and exact banknote rule.
 */
export function validateSale(
  inventory: readonly ProductItem[],
  selectedProducts: readonly ProductItem[],
  noteValue: BanknoteValue
): boolean {
  if (selectedProducts.length === 0) return false;
  const counts = new Map<string, number>();
  const byId = new Map<string, ProductItem>();
  for (const item of inventory) {
    byId.set(item.id, item);
  }

  let sum = 0;
  for (const sel of selectedProducts) {
    const actual = byId.get(sel.id);
    if (!actual || actual.sold || actual.quantity <= 0) return false;
    const nextCount = (counts.get(sel.id) ?? 0) + 1;
    if (nextCount > actual.quantity) return false;
    counts.set(sel.id, nextCount);
    sum += actual.price;
  }

  return sum === noteValue;
}

/**
 * Returns an updated immutable inventory decrementing quantities for validated sold units.
 */
export function updateInventory(
  inventory: readonly ProductItem[],
  soldIds: readonly string[],
  roundNumber: number
): ProductItem[] {
  if (soldIds.length === 0) return inventory.map((i) => ({ ...i }));
  const counts = new Map<string, number>();
  for (const id of soldIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return inventory.map((item) => {
    const dec = counts.get(item.id) ?? 0;
    if (dec <= 0) return { ...item };
    const nextQty = Math.max(0, item.quantity - dec);
    return {
      ...item,
      quantity: nextQty,
      soldCount: item.soldCount + dec,
      sold: nextQty === 0,
      soldInRound: roundNumber,
    };
  });
}

/**
 * Calculates sold/total progress metrics across all stacked product layers.
 */
export function calculateProgress(
  inventory: readonly ProductItem[]
): MachineProgress {
  let total = 0;
  let sold = 0;
  let soldValue = 0;
  let remainingValue = 0;
  for (const item of inventory) {
    const initQty = item.initialQuantity;
    const remQty = item.quantity;
    const soldQty = initQty - remQty;
    total += initQty;
    sold += soldQty;
    soldValue += soldQty * item.price;
    remainingValue += remQty * item.price;
  }
  return {
    sold,
    total,
    ratio: total > 0 ? sold / total : 0,
    soldValue,
    remainingValue,
  };
}

/**
 * Selects the next banknote from the remaining shuffled deck.
 * If smartDeckAssist is enabled and we hit 2 consecutive double-misses,
 * gently pulls the first playable note from later in the deck (still keeping
 * occasional authentic "OPS!" drama so kids see both machines compete fairly!).
 */
export function selectNote(
  remainingDeck: BanknoteValue[],
  blueInv: readonly ProductItem[],
  yellowInv: readonly ProductItem[],
  consecutiveDoubleMisses: number,
  smartDeckAssist: boolean,
  rng: SeededRng
): { note: BanknoteValue; nextDeck: BanknoteValue[] } | null {
  if (remainingDeck.length === 0) return null;

  const deck = remainingDeck.slice();

  if (smartDeckAssist && consecutiveDoubleMisses >= 1) {
    // Look ahead for a note at least one machine can actually sell
    const playableIndices: number[] = [];
    const asymmetricIndices: number[] = [];
    for (let i = 0; i < deck.length; i++) {
      const val = deck[i];
      const bOk = hasExactSubsetSum(blueInv, val);
      const yOk = hasExactSubsetSum(yellowInv, val);
      if (bOk || yOk) playableIndices.push(i);
      if (bOk !== yOk) asymmetricIndices.push(i);
    }

    if (asymmetricIndices.length > 0 && rng.next() < 0.45) {
      const pickIdx = asymmetricIndices[0];
      const [note] = deck.splice(pickIdx, 1);
      return { note, nextDeck: deck };
    }
    if (playableIndices.length > 0) {
      const pickIdx = playableIndices[0];
      const [note] = deck.splice(pickIdx, 1);
      return { note, nextDeck: deck };
    }
  }

  const note = deck.shift()!;
  return { note, nextDeck: deck };
}

/**
 * Checks if any note left in the deck can trigger at least one valid sale.
 */
function anyPossibleMoveLeft(
  remainingDeck: readonly BanknoteValue[],
  blueInv: readonly ProductItem[],
  yellowInv: readonly ProductItem[]
): boolean {
  const uniqueNotes = new Set(remainingDeck);
  for (const val of uniqueNotes) {
    if (hasExactSubsetSum(blueInv, val) || hasExactSubsetSum(yellowInv, val)) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates victory condition after a round or when the deck ends.
 */
export function checkVictory(
  blueInv: readonly ProductItem[],
  yellowInv: readonly ProductItem[],
  remainingDeck: readonly BanknoteValue[],
  startTime: number,
  celebrationDuration: number
): VictoryInfo | null {
  const blueP = calculateProgress(blueInv);
  const yellowP = calculateProgress(yellowInv);
  const blueCleared = blueP.sold >= blueP.total;
  const yellowCleared = yellowP.sold >= yellowP.total;
  const endTime = startTime + celebrationDuration;

  if (blueCleared && yellowCleared) {
    return {
      winner: 'tie',
      outcome: 'tie_cleared',
      headline: 'EMPATE INCRÍVEL! AS DUAS VENDERAM TUDO!',
      subheadline: `Azul ${blueP.sold}/${blueP.total}  •  Amarela ${yellowP.sold}/${yellowP.total}`,
      reason: 'sold_out',
      blueProgress: blueP,
      yellowProgress: yellowP,
      startTime,
      endTime,
      narrationText: 'Uau! Empate incrível! As duas máquinas venderam todos os produtos!',
    };
  }

  if (blueCleared) {
    return {
      winner: 'blue',
      outcome: 'blue_cleared',
      headline: 'PARABÉNS! MÁQUINA AZUL VENDEU TUDO!',
      subheadline: `Azul ${blueP.sold}/${blueP.total}  •  Amarela ${yellowP.sold}/${yellowP.total}`,
      reason: 'sold_out',
      blueProgress: blueP,
      yellowProgress: yellowP,
      startTime,
      endTime,
      narrationText: `Parabéns! A máquina azul vendeu todos os ${blueP.total} produtos e venceu a batalha!`,
    };
  }

  if (yellowCleared) {
    return {
      winner: 'yellow',
      outcome: 'yellow_cleared',
      headline: 'PARABÉNS! MÁQUINA AMARELA VENDEU TUDO!',
      subheadline: `Amarela ${yellowP.sold}/${yellowP.total}  •  Azul ${blueP.sold}/${blueP.total}`,
      reason: 'sold_out',
      blueProgress: blueP,
      yellowProgress: yellowP,
      startTime,
      endTime,
      narrationText: `Parabéns! A máquina amarela vendeu todos os ${yellowP.total} produtos e venceu a batalha!`,
    };
  }

  const outOfNotes = remainingDeck.length === 0;
  const deadlocked = !outOfNotes && !anyPossibleMoveLeft(remainingDeck, blueInv, yellowInv);

  if (outOfNotes || deadlocked) {
    const reason = outOfNotes ? 'out_of_notes' : 'no_more_combos';
    const reasonLabel = outOfNotes ? 'Fim das notas!' : 'Sem mais combinações!';
    if (blueP.sold > yellowP.sold) {
      return {
        winner: 'blue',
        outcome: 'blue_points',
        headline: 'PARABÉNS! MÁQUINA AZUL VENCEU!',
        subheadline: `${reasonLabel} Azul ${blueP.sold}/${blueP.total}  •  Amarela ${yellowP.sold}/${yellowP.total}`,
        reason,
        blueProgress: blueP,
        yellowProgress: yellowP,
        startTime,
        endTime,
        narrationText: `${reasonLabel} A máquina azul venceu com ${blueP.sold} produtos vendidos!`,
      };
    }
    if (yellowP.sold > blueP.sold) {
      return {
        winner: 'yellow',
        outcome: 'yellow_points',
        headline: 'PARABÉNS! MÁQUINA AMARELA VENCEU!',
        subheadline: `${reasonLabel} Amarela ${yellowP.sold}/${yellowP.total}  •  Azul ${blueP.sold}/${blueP.total}`,
        reason,
        blueProgress: blueP,
        yellowProgress: yellowP,
        startTime,
        endTime,
        narrationText: `${reasonLabel} A máquina amarela venceu com ${yellowP.sold} produtos vendidos!`,
      };
    }
    return {
      winner: 'tie',
      outcome: 'tie_points',
      headline: 'EMPATE! QUE BATALHA EQUILIBRADA!',
      subheadline: `${reasonLabel} Azul ${blueP.sold}/${blueP.total}  •  Amarela ${yellowP.sold}/${yellowP.total}`,
      reason,
      blueProgress: blueP,
      yellowProgress: yellowP,
      startTime,
      endTime,
      narrationText: `${reasonLabel} Temos um empate com ${blueP.sold} produtos vendidos para cada máquina!`,
    };
  }

  return null;
}

function buildEquationText(items: readonly ProductItem[], noteValue: BanknoteValue): string {
  if (items.length === 0) return 'OPS! SEM COMBINAÇÃO';
  if (items.length === 1) return `R$ ${items[0].price} = R$ ${noteValue}`;
  const parts = items.map((i) => `R$ ${i.price}`).join(' + ');
  return `${parts} = R$ ${noteValue}`;
}

function listProductNamesPt(items: readonly ProductItem[]): string {
  const grouped: Array<{ name: string; count: number }> = [];
  for (const it of items) {
    const existing = grouped.find((g) => g.name === it.shortName);
    if (existing) existing.count++;
    else grouped.push({ name: it.shortName, count: 1 });
  }
  const names = grouped.map((g) => (g.count > 1 ? `${g.count}× ${g.name}` : g.name));
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

function noteValueSpokenPt(v: BanknoteValue): string {
  if (v === 1) return 'um real';
  if (v === 2) return 'dois reais';
  if (v === 5) return 'cinco reais';
  if (v === 10) return 'dez reais';
  return 'vinte reais';
}

function executeMachineAttempt(
  side: MachineSide,
  inventory: readonly ProductItem[],
  noteValue: BanknoteValue,
  roundNumber: number,
  rng: SeededRng
): MachineRoundResult {
  const candidate = findProductCombination(inventory, noteValue, rng);
  if (candidate && validateSale(inventory, candidate, noteValue)) {
    const soldIds = candidate.map((c) => c.id);
    const updated = updateInventory(inventory, soldIds, roundNumber);
    const progressAfter = calculateProgress(updated);
    return {
      side,
      success: true,
      selectedIds: soldIds,
      selectedProducts: candidate,
      totalPrice: noteValue,
      equationText: buildEquationText(candidate, noteValue),
      progressAfter,
      remainingCountAfter: progressAfter.total - progressAfter.sold,
      inventoryAfter: updated,
    };
  }

  const unchanged = inventory.map((i) => ({ ...i }));
  const progressAfter = calculateProgress(unchanged);
  return {
    side,
    success: false,
    selectedIds: [],
    selectedProducts: [],
    totalPrice: 0,
    equationText: 'OPS! NÃO TEM COMBINAÇÃO!',
    progressAfter,
    remainingCountAfter: progressAfter.total - progressAfter.sold,
    inventoryAfter: unchanged,
  };
}

/**
 * Pre-computes the entire deterministic match and exact phase timing timeline.
 * Allows instant scrubbing, frame-rate independent playback, and 100% synced MP4 export.
 */
export function buildMatchPlan(config: MatchConfig): MatchPlan {
  const rng = createRng(
    `${config.seed}::${config.presetMode}::${config.productCount}::L${config.unitsPerSlot ?? 1}`
  );

  const initialBlue = createMachineInventory('blue', config, rng);
  const initialYellow = createMachineInventory('yellow', config, rng);

  const rawNotes = generateNotes(config, rng);
  let remainingDeck = shuffleNotes(rawNotes, rng);
  const recordedDeck: BanknoteValue[] = [];

  const speed = Math.max(0.5, Math.min(2.0, config.roundSpeed));
  const introStart = 0;
  const introEnd = Math.max(1.5, Math.min(8, config.introDuration));

  let cursorTime = introEnd;
  let blueInv = initialBlue.map((i) => ({ ...i }));
  let yellowInv = initialYellow.map((i) => ({ ...i }));
  let consecutiveDoubleMisses = 0;
  let roundNumber = 0;

  const rounds: RoundPlan[] = [];
  let victory: VictoryInfo | null = null;

  // Hard safety loop bound supporting long multi-layer battles
  while (remainingDeck.length > 0 && roundNumber < 160) {
    const picked = selectNote(
      remainingDeck,
      blueInv,
      yellowInv,
      consecutiveDoubleMisses,
      config.smartDeckAssist,
      rng
    );
    if (!picked) break;

    roundNumber++;
    const noteValue = picked.note;
    remainingDeck = picked.nextDeck;
    recordedDeck.push(noteValue);

    const blueRes = executeMachineAttempt('blue', blueInv, noteValue, roundNumber, rng);
    const yellowRes = executeMachineAttempt('yellow', yellowInv, noteValue, roundNumber, rng);

    blueInv = blueRes.inventoryAfter;
    yellowInv = yellowRes.inventoryAfter;

    const anySale = blueRes.success || yellowRes.success;
    if (!anySale) {
      consecutiveDoubleMisses++;
    } else {
      consecutiveDoubleMisses = 0;
    }

    // Sub-phase durations scaled smoothly by roundSpeed and saleDuration
    const drawDur = 1.15 / speed;
    const slideDur = 0.85 / speed;
    const scanDur = 0.9 / speed;
    const maxItems = Math.max(
      blueRes.selectedProducts.length,
      yellowRes.selectedProducts.length
    );
    const baseSaleDur = anySale
      ? Math.max(1.4, config.saleDuration + Math.max(0, maxItems - 2) * 0.25) / speed
      : 1.55 / speed;
    const intervalDur = 0.85 / speed;

    const startTime = cursorTime;
    const drawEnd = startTime + drawDur;
    const slideEnd = drawEnd + slideDur;
    const scanEnd = slideEnd + scanDur;
    const dispenseEnd = scanEnd + baseSaleDur;
    const endTime = dispenseEnd + intervalDur;
    cursorTime = endTime;

    const subtitleDraw = `Rodada ${roundNumber}: Saiu uma nota de R$ ${noteValue}!`;
    const narrationDraw = `Rodada ${roundNumber}! Saiu uma nota de ${noteValueSpokenPt(noteValue)}!`;

    let subtitleResult = '';
    let narrationResult = '';
    if (blueRes.success && yellowRes.success) {
      subtitleResult = `Azul vendeu ${listProductNamesPt(blueRes.selectedProducts)} • Amarela vendeu ${listProductNamesPt(yellowRes.selectedProducts)}!`;
      narrationResult = `As duas venderam! Azul: ${listProductNamesPt(blueRes.selectedProducts)}. Amarela: ${listProductNamesPt(yellowRes.selectedProducts)}.`;
    } else if (blueRes.success) {
      subtitleResult = `Máquina Azul vendeu ${listProductNamesPt(blueRes.selectedProducts)}! Amarela: sem combinação!`;
      narrationResult = `A máquina azul vendeu ${listProductNamesPt(blueRes.selectedProducts)}! Ops, a amarela não tinha combinação.`;
    } else if (yellowRes.success) {
      subtitleResult = `Máquina Amarela vendeu ${listProductNamesPt(yellowRes.selectedProducts)}! Azul: sem combinação!`;
      narrationResult = `A máquina amarela vendeu ${listProductNamesPt(yellowRes.selectedProducts)}! Ops, a azul não tinha combinação.`;
    } else {
      subtitleResult = `Ops! Nenhuma máquina tinha combinação para R$ ${noteValue}!`;
      narrationResult = `Ops! Nenhuma máquina tinha combinação para ${noteValueSpokenPt(noteValue)}!`;
    }

    const serialNum = String(100 + ((roundNumber * 37 + rng.int(1, 99)) % 899));
    rounds.push({
      roundNumber,
      noteValue,
      noteSerial: `IM ★ ${serialNum}`,
      remainingNotesAfter: remainingDeck.length,
      blue: blueRes,
      yellow: yellowRes,
      startTime,
      drawEnd,
      slideEnd,
      scanEnd,
      dispenseEnd,
      endTime,
      subtitleDraw,
      subtitleResult,
      narrationDraw,
      narrationResult,
    });

    victory = checkVictory(
      blueInv,
      yellowInv,
      remainingDeck,
      cursorTime,
      config.celebrationDuration
    );
    if (victory) break;
  }

  if (!victory) {
    victory = checkVictory(
      blueInv,
      yellowInv,
      [],
      cursorTime,
      config.celebrationDuration
    )!;
  }

  return {
    seed: config.seed,
    config,
    initialBlue,
    initialYellow,
    deck: recordedDeck,
    rounds,
    victory,
    introStart,
    introEnd,
    totalDuration: victory.endTime,
  };
}

/**
 * Resolves exact timeline snapshot for ANY timestamp `timeSec`.
 */
export function getTimelineSnapshot(
  plan: MatchPlan,
  timeSec: number
): ActiveTimelineSnapshot {
  const t = Math.max(0, Math.min(plan.totalDuration, timeSec));
  const normalizedProgress =
    plan.totalDuration > 0 ? t / plan.totalDuration : 0;

  if (t < plan.introEnd) {
    return {
      kind: 'intro',
      time: t,
      normalizedProgress,
      roundIndex: -1,
      round: null,
      subPhase: null,
      subPhaseT: plan.introEnd > 0 ? t / plan.introEnd : 1,
      blueInventory: plan.initialBlue,
      yellowInventory: plan.initialYellow,
      blueProgress: calculateProgress(plan.initialBlue),
      yellowProgress: calculateProgress(plan.initialYellow),
      subtitle: 'Bem-vindos à Batalha das Máquinas Automáticas!',
    };
  }

  for (let i = 0; i < plan.rounds.length; i++) {
    const r = plan.rounds[i];
    if (t < r.endTime) {
      const prevBlue = i === 0 ? plan.initialBlue : plan.rounds[i - 1].blue.inventoryAfter;
      const prevYellow = i === 0 ? plan.initialYellow : plan.rounds[i - 1].yellow.inventoryAfter;

      let subPhase: ActiveTimelineSnapshot['subPhase'] = 'draw';
      let subPhaseT = 0;
      if (t < r.drawEnd) {
        subPhase = 'draw';
        subPhaseT = (t - r.startTime) / Math.max(0.001, r.drawEnd - r.startTime);
      } else if (t < r.slideEnd) {
        subPhase = 'slide';
        subPhaseT = (t - r.drawEnd) / Math.max(0.001, r.slideEnd - r.drawEnd);
      } else if (t < r.scanEnd) {
        subPhase = 'scan';
        subPhaseT = (t - r.slideEnd) / Math.max(0.001, r.scanEnd - r.slideEnd);
      } else if (t < r.dispenseEnd) {
        subPhase = 'dispense';
        subPhaseT = (t - r.scanEnd) / Math.max(0.001, r.dispenseEnd - r.scanEnd);
      } else {
        subPhase = 'interval';
        subPhaseT = (t - r.dispenseEnd) / Math.max(0.001, r.endTime - r.dispenseEnd);
      }

      // Progress bar ticks up as items finish landing (~62% through dispense)
      const countUpdated =
        subPhase === 'interval' || (subPhase === 'dispense' && subPhaseT >= 0.68);

      return {
        kind: 'round',
        time: t,
        normalizedProgress,
        roundIndex: i,
        round: r,
        subPhase,
        subPhaseT: Math.max(0, Math.min(1, subPhaseT)),
        blueInventory: countUpdated ? r.blue.inventoryAfter : prevBlue,
        yellowInventory: countUpdated ? r.yellow.inventoryAfter : prevYellow,
        blueProgress: countUpdated
          ? r.blue.progressAfter
          : calculateProgress(prevBlue),
        yellowProgress: countUpdated
          ? r.yellow.progressAfter
          : calculateProgress(prevYellow),
        subtitle:
          subPhase === 'draw' || subPhase === 'slide' || subPhase === 'scan'
            ? r.subtitleDraw
            : r.subtitleResult,
      };
    }
  }

  const lastRound = plan.rounds[plan.rounds.length - 1];
  const finalBlue = lastRound ? lastRound.blue.inventoryAfter : plan.initialBlue;
  const finalYellow = lastRound ? lastRound.yellow.inventoryAfter : plan.initialYellow;

  return {
    kind: 'victory',
    time: t,
    normalizedProgress: 1,
    roundIndex: plan.rounds.length - 1,
    round: null,
    subPhase: null,
    subPhaseT: Math.max(
      0,
      Math.min(
        1,
        (t - plan.victory.startTime) /
          Math.max(0.001, plan.victory.endTime - plan.victory.startTime)
      )
    ),
    blueInventory: finalBlue,
    yellowInventory: finalYellow,
    blueProgress: plan.victory.blueProgress,
    yellowProgress: plan.victory.yellowProgress,
    subtitle: plan.victory.headline,
  };
}
