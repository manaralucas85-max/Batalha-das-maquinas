import {
  BanknoteValue,
  MatchConfig,
  ProductPresetMode,
  ProductTemplate,
} from './types';

export interface PresetDefinition {
  id: ProductPresetMode;
  label: string;
  description: string;
  products: ProductTemplate[];
}

export const PRESET_CATALOGS: Record<ProductPresetMode, PresetDefinition> = {
  classico: {
    id: 'classico',
    label: 'Clássico Completo',
    description: 'Mix equilibrado de doces, bebidas e lanchinhos de R$ 1 a R$ 10.',
    products: [
      { key: 'pirulito', name: 'Pirulito Arco-Íris', shortName: 'Pirulito', defaultPrice: 1, artwork: 'pirulito', primaryColor: '#FF4D8D', secondaryColor: '#FFD93D', accentColor: '#38BDF8', code: 'A1' },
      { key: 'chocolate', name: 'Chocolate Cremoso', shortName: 'Chocolate', defaultPrice: 2, artwork: 'chocolate', primaryColor: '#7C3AED', secondaryColor: '#6B3410', accentColor: '#FDE047', code: 'A2' },
      { key: 'suco', name: 'Suco de Laranja', shortName: 'Suco', defaultPrice: 3, artwork: 'suco', primaryColor: '#FB923C', secondaryColor: '#FDE047', accentColor: '#22C55E', code: 'A3' },
      { key: 'biscoito', name: 'Biscoito Crocante', shortName: 'Biscoito', defaultPrice: 4, artwork: 'biscoito', primaryColor: '#2563EB', secondaryColor: '#D97706', accentColor: '#FEF08A', code: 'B1' },
      { key: 'refrigerante', name: 'Refrigerante Pop', shortName: 'Refri', defaultPrice: 5, artwork: 'refrigerante', primaryColor: '#EF4444', secondaryColor: '#FFFFFF', accentColor: '#38BDF8', code: 'B2' },
      { key: 'sorvete', name: 'Sorvete Triplo', shortName: 'Sorvete', defaultPrice: 6, artwork: 'sorvete', primaryColor: '#F472B6', secondaryColor: '#FDE68A', accentColor: '#67E8F9', code: 'B3' },
      { key: 'bolinho', name: 'Bolinho Festivo', shortName: 'Bolinho', defaultPrice: 7, artwork: 'bolinho', primaryColor: '#EC4899', secondaryColor: '#FDBA74', accentColor: '#A78BFA', code: 'C1' },
      { key: 'salgadinho', name: 'Salgadinho Crunch', shortName: 'Salgadinho', defaultPrice: 8, artwork: 'salgadinho', primaryColor: '#F59E0B', secondaryColor: '#DC2626', accentColor: '#FEF08A', code: 'C2' },
      { key: 'caixa_doces', name: 'Caixa de Doces', shortName: 'Cx. Doces', defaultPrice: 9, artwork: 'caixa_doces', primaryColor: '#E11D48', secondaryColor: '#FDE047', accentColor: '#FFFFFF', code: 'C3' },
      { key: 'kit_guloseimas', name: 'Kit de Guloseimas', shortName: 'Kit Festa', defaultPrice: 10, artwork: 'kit_guloseimas', primaryColor: '#0EA5E9', secondaryColor: '#FACC15', accentColor: '#F43F5E', code: 'D1' },
      { key: 'bala', name: 'Bala Frutada', shortName: 'Bala', defaultPrice: 1, artwork: 'bala', primaryColor: '#10B981', secondaryColor: '#A7F3D0', accentColor: '#FDE047', code: 'D2' },
      { key: 'leite', name: 'Leite Fresquinho', shortName: 'Leite', defaultPrice: 3, artwork: 'leite', primaryColor: '#38BDF8', secondaryColor: '#FFFFFF', accentColor: '#1D4ED8', code: 'D3' },
    ],
  },
  doces: {
    id: 'doces',
    label: 'Modo Doces',
    description: 'Fábrica de guloseimas coloridas, donuts, balas e chocolates.',
    products: [
      { key: 'bala', name: 'Bala de Morango', shortName: 'Bala', defaultPrice: 1, artwork: 'bala', primaryColor: '#FB7185', secondaryColor: '#FFE4E6', accentColor: '#FACC15', code: 'A1' },
      { key: 'chiclete', name: 'Chiclete Bola', shortName: 'Chiclete', defaultPrice: 1, artwork: 'chiclete', primaryColor: '#EC4899', secondaryColor: '#67E8F9', accentColor: '#FDE047', code: 'A2' },
      { key: 'pirulito', name: 'Pirulito Espiral', shortName: 'Pirulito', defaultPrice: 2, artwork: 'pirulito', primaryColor: '#A855F7', secondaryColor: '#F472B6', accentColor: '#FDE047', code: 'A3' },
      { key: 'marshmallow', name: 'Marshmallow Nuvem', shortName: 'Marshm.', defaultPrice: 3, artwork: 'marshmallow', primaryColor: '#60A5FA', secondaryColor: '#FCE7F3', accentColor: '#FFFFFF', code: 'B1' },
      { key: 'chocolate', name: 'Barra de Chocolate', shortName: 'Chocolate', defaultPrice: 4, artwork: 'chocolate', primaryColor: '#8B5CF6', secondaryColor: '#5C2B0E', accentColor: '#FDE047', code: 'B2' },
      { key: 'donut', name: 'Donut Glaceado', shortName: 'Donut', defaultPrice: 5, artwork: 'donut', primaryColor: '#F472B6', secondaryColor: '#D97706', accentColor: '#38BDF8', code: 'B3' },
      { key: 'algodao_doce', name: 'Algodão Doce', shortName: 'Algodão', defaultPrice: 6, artwork: 'algodao_doce', primaryColor: '#F9A8D4', secondaryColor: '#93C5FD', accentColor: '#FFFFFF', code: 'C1' },
      { key: 'bolinho', name: 'Cupcake Colorido', shortName: 'Cupcake', defaultPrice: 7, artwork: 'bolinho', primaryColor: '#F43F5E', secondaryColor: '#FDE68A', accentColor: '#34D399', code: 'C2' },
      { key: 'sorvete', name: 'Sorvete Arco-Íris', shortName: 'Sorvete', defaultPrice: 8, artwork: 'sorvete', primaryColor: '#38BDF8', secondaryColor: '#F472B6', accentColor: '#FDE047', code: 'C3' },
      { key: 'caixa_doces', name: 'Caixa Surpresa Doce', shortName: 'Cx. Doces', defaultPrice: 9, artwork: 'caixa_doces', primaryColor: '#E11D48', secondaryColor: '#FACC15', accentColor: '#FFFFFF', code: 'D1' },
      { key: 'kit_guloseimas', name: 'Super Kit Doce', shortName: 'Kit Doce', defaultPrice: 10, artwork: 'kit_guloseimas', primaryColor: '#C026D3', secondaryColor: '#FDE047', accentColor: '#38BDF8', code: 'D2' },
      { key: 'biscoito', name: 'Biscoito Recheado', shortName: 'Biscoito', defaultPrice: 2, artwork: 'biscoito', primaryColor: '#7C3AED', secondaryColor: '#78350F', accentColor: '#FEF08A', code: 'D3' },
    ],
  },
  bebidas: {
    id: 'bebidas',
    label: 'Modo Bebidas',
    description: 'Sucos tropicais, leites, vitaminas, achocolatados e refris.',
    products: [
      { key: 'limonada_mini', name: 'Mini Limonada', shortName: 'Limonada', defaultPrice: 1, artwork: 'limonada', primaryColor: '#84CC16', secondaryColor: '#FEF08A', accentColor: '#FFFFFF', code: 'A1' },
      { key: 'leite_mini', name: 'Leite Natural', shortName: 'Leite', defaultPrice: 2, artwork: 'leite', primaryColor: '#38BDF8', secondaryColor: '#FFFFFF', accentColor: '#0284C7', code: 'A2' },
      { key: 'suco_laranja', name: 'Suco de Laranja', shortName: 'Suco Lar.', defaultPrice: 3, artwork: 'suco', primaryColor: '#FB923C', secondaryColor: '#FDE047', accentColor: '#16A34A', code: 'A3' },
      { key: 'achocolatado', name: 'Achocolatado', shortName: 'ChocoMilk', defaultPrice: 4, artwork: 'achocolatado', primaryColor: '#92400E', secondaryColor: '#FDE68A', accentColor: '#EF4444', code: 'B1' },
      { key: 'refrigerante_cola', name: 'Refri Cereja', shortName: 'Refri', defaultPrice: 5, artwork: 'refrigerante', primaryColor: '#EF4444', secondaryColor: '#FFFFFF', accentColor: '#FACC15', code: 'B2' },
      { key: 'agua_coco', name: 'Água de Coco', shortName: 'Coco', defaultPrice: 6, artwork: 'agua_coco', primaryColor: '#10B981', secondaryColor: '#ECFDF5', accentColor: '#F59E0B', code: 'B3' },
      { key: 'vitamina_morango', name: 'Vitamina Morango', shortName: 'Vitamina', defaultPrice: 7, artwork: 'vitamina', primaryColor: '#EC4899', secondaryColor: '#FCE7F3', accentColor: '#22C55E', code: 'C1' },
      { key: 'suco_uva', name: 'Suco de Uva Mega', shortName: 'Suco Uva', defaultPrice: 8, artwork: 'suco', primaryColor: '#7C3AED', secondaryColor: '#DDD6FE', accentColor: '#FACC15', code: 'C2' },
      { key: 'refri_azul', name: 'Soda Berry Azul', shortName: 'Soda Azul', defaultPrice: 9, artwork: 'refrigerante', primaryColor: '#0EA5E9', secondaryColor: '#E0F2FE', accentColor: '#F43F5E', code: 'C3' },
      { key: 'kit_bebidas', name: 'Pack Bebidas Festa', shortName: 'Pack Mix', defaultPrice: 10, artwork: 'kit_guloseimas', primaryColor: '#06B6D4', secondaryColor: '#FACC15', accentColor: '#FFFFFF', code: 'D1' },
      { key: 'limonada_rosa', name: 'Limonada Rosa', shortName: 'Pink Lem.', defaultPrice: 2, artwork: 'limonada', primaryColor: '#F472B6', secondaryColor: '#FEF08A', accentColor: '#FFFFFF', code: 'D2' },
      { key: 'vitamina_banana', name: 'Shake Tropical', shortName: 'Shake', defaultPrice: 4, artwork: 'vitamina', primaryColor: '#F59E0B', secondaryColor: '#FEF3C7', accentColor: '#EF4444', code: 'D3' },
    ],
  },
  lanchinhos: {
    id: 'lanchinhos',
    label: 'Modo Lanchinhos',
    description: 'Hora do recreio com pipoca, sanduíches, biscoitos e salgadinhos.',
    products: [
      { key: 'pretzel_mini', name: 'Pretzel Salgado', shortName: 'Pretzel', defaultPrice: 1, artwork: 'pretzel', primaryColor: '#D97706', secondaryColor: '#FDE68A', accentColor: '#FFFFFF', code: 'A1' },
      { key: 'biscoito_leite', name: 'Biscoito Dourado', shortName: 'Biscoito', defaultPrice: 2, artwork: 'biscoito', primaryColor: '#2563EB', secondaryColor: '#F59E0B', accentColor: '#FEF08A', code: 'A2' },
      { key: 'pipoca', name: 'Pipoca de Cinema', shortName: 'Pipoca', defaultPrice: 3, artwork: 'pipoca', primaryColor: '#EF4444', secondaryColor: '#FFFFFF', accentColor: '#FDE047', code: 'A3' },
      { key: 'muffin', name: 'Muffin de Baunilha', shortName: 'Muffin', defaultPrice: 4, artwork: 'muffin', primaryColor: '#F59E0B', secondaryColor: '#78350F', accentColor: '#38BDF8', code: 'B1' },
      { key: 'salgadinho_queijo', name: 'Chips de Queijo', shortName: 'Chips Qj.', defaultPrice: 5, artwork: 'salgadinho', primaryColor: '#F59E0B', secondaryColor: '#EA580C', accentColor: '#FEF08A', code: 'B2' },
      { key: 'sanduiche', name: 'Sanduíche Natural', shortName: 'Sanduíche', defaultPrice: 6, artwork: 'sanduiche', primaryColor: '#22C55E', secondaryColor: '#FDE68A', accentColor: '#EF4444', code: 'B3' },
      { key: 'donut_choc', name: 'Donut Chocolate', shortName: 'Donut', defaultPrice: 7, artwork: 'donut', primaryColor: '#78350F', secondaryColor: '#F59E0B', accentColor: '#F472B6', code: 'C1' },
      { key: 'salgadinho_churr', name: 'Batata Ondulada', shortName: 'Batata', defaultPrice: 8, artwork: 'salgadinho', primaryColor: '#DC2626', secondaryColor: '#FACC15', accentColor: '#FFFFFF', code: 'C2' },
      { key: 'caixa_lanche', name: 'Lancheira Especial', shortName: 'Lancheira', defaultPrice: 9, artwork: 'caixa_doces', primaryColor: '#10B981', secondaryColor: '#FACC15', accentColor: '#FFFFFF', code: 'C3' },
      { key: 'kit_recreio', name: 'Combo Super Lanche', shortName: 'Combo', defaultPrice: 10, artwork: 'kit_guloseimas', primaryColor: '#EA580C', secondaryColor: '#FDE047', accentColor: '#FFFFFF', code: 'D1' },
      { key: 'suco_recreio', name: 'Suquinho Maçã', shortName: 'Suco', defaultPrice: 2, artwork: 'suco', primaryColor: '#22C55E', secondaryColor: '#FEF08A', accentColor: '#EF4444', code: 'D2' },
      { key: 'leite_recreio', name: 'Leitinho Integral', shortName: 'Leite', defaultPrice: 3, artwork: 'leite', primaryColor: '#0EA5E9', secondaryColor: '#FFFFFF', accentColor: '#FACC15', code: 'D3' },
    ],
  },
  surpresa: {
    id: 'surpresa',
    label: 'Produtos Surpresa',
    description: 'Brinquedinhos, ovos surpresa, pelúcias, mini robôs e guloseimas!',
    products: [
      { key: 'bala_magica', name: 'Bala Estrela', shortName: 'Bala ★', defaultPrice: 1, artwork: 'bala', primaryColor: '#F59E0B', secondaryColor: '#FEF08A', accentColor: '#EC4899', code: 'A1' },
      { key: 'pirulito_turbo', name: 'Pirulito Galáxia', shortName: 'Pirulito', defaultPrice: 2, artwork: 'pirulito', primaryColor: '#6366F1', secondaryColor: '#38BDF8', accentColor: '#F472B6', code: 'A2' },
      { key: 'ovo_surpresa_1', name: 'Ovo Surpresa Azul', shortName: 'Ovo Azul', defaultPrice: 3, artwork: 'ovo_surpresa', primaryColor: '#0EA5E9', secondaryColor: '#FDE047', accentColor: '#FFFFFF', code: 'A3' },
      { key: 'cubo_magico', name: 'Cubo Mágico', shortName: 'Cubo', defaultPrice: 4, artwork: 'cubo_magico', primaryColor: '#EF4444', secondaryColor: '#3B82F6', accentColor: '#FACC15', code: 'B1' },
      { key: 'ovo_surpresa_2', name: 'Ovo Surpresa Rosa', shortName: 'Ovo Rosa', defaultPrice: 5, artwork: 'ovo_surpresa', primaryColor: '#EC4899', secondaryColor: '#FDE047', accentColor: '#67E8F9', code: 'B2' },
      { key: 'sorvete_star', name: 'Sorvete Mágico', shortName: 'Sorvete', defaultPrice: 6, artwork: 'sorvete', primaryColor: '#A855F7', secondaryColor: '#67E8F9', accentColor: '#FDE047', code: 'B3' },
      { key: 'mini_robo', name: 'Mini Robô Feliz', shortName: 'Mini Robô', defaultPrice: 7, artwork: 'mini_robo', primaryColor: '#3B82F6', secondaryColor: '#38BDF8', accentColor: '#FACC15', code: 'C1' },
      { key: 'pelucia', name: 'Ursinho Pelúcia', shortName: 'Ursinho', defaultPrice: 8, artwork: 'pelucia', primaryColor: '#F59E0B', secondaryColor: '#FDE68A', accentColor: '#EF4444', code: 'C2' },
      { key: 'caixa_misterio', name: 'Caixa Misteriosa', shortName: 'Mistério', defaultPrice: 9, artwork: 'caixa_doces', primaryColor: '#7C3AED', secondaryColor: '#FACC15', accentColor: '#38BDF8', code: 'C3' },
      { key: 'kit_tesouro', name: 'Baú do Tesouro', shortName: 'Kit Ouro', defaultPrice: 10, artwork: 'kit_guloseimas', primaryColor: '#F59E0B', secondaryColor: '#FEF08A', accentColor: '#EF4444', code: 'D1' },
      { key: 'chiclete_star', name: 'Chiclete Cometa', shortName: 'Chiclete', defaultPrice: 2, artwork: 'chiclete', primaryColor: '#10B981', secondaryColor: '#FDE047', accentColor: '#EC4899', code: 'D2' },
      { key: 'donut_magic', name: 'Donut Unicórnio', shortName: 'Donut', defaultPrice: 4, artwork: 'donut', primaryColor: '#C084FC', secondaryColor: '#F9A8D4', accentColor: '#67E8F9', code: 'D3' },
    ],
  },
};

export interface BanknoteTheme {
  value: BanknoteValue;
  label: string;
  word: string;
  bgStart: string;
  bgEnd: string;
  border: string;
  accent: string;
  textDark: string;
  mascot: 'star' | 'heart' | 'crown' | 'rocket' | 'trophy';
}

export const BANKNOTE_THEMES: Record<BanknoteValue, BanknoteTheme> = {
  1: {
    value: 1,
    label: 'R$ 1',
    word: 'UM REAL',
    bgStart: '#10B981',
    bgEnd: '#059669',
    border: '#A7F3D0',
    accent: '#FEF08A',
    textDark: '#064E3B',
    mascot: 'star',
  },
  2: {
    value: 2,
    label: 'R$ 2',
    word: 'DOIS REAIS',
    bgStart: '#38BDF8',
    bgEnd: '#0284C7',
    border: '#BAE6FD',
    accent: '#FDE047',
    textDark: '#0C4A6E',
    mascot: 'heart',
  },
  5: {
    value: 5,
    label: 'R$ 5',
    word: 'CINCO REAIS',
    bgStart: '#EC4899',
    bgEnd: '#BE185D',
    border: '#FBCFE8',
    accent: '#FEF08A',
    textDark: '#831843',
    mascot: 'crown',
  },
  10: {
    value: 10,
    label: 'R$ 10',
    word: 'DEZ REAIS',
    bgStart: '#F97316',
    bgEnd: '#DC2626',
    border: '#FED7AA',
    accent: '#FEF08A',
    textDark: '#7C2D12',
    mascot: 'rocket',
  },
  20: {
    value: 20,
    label: 'R$ 20',
    word: 'VINTE REAIS',
    bgStart: '#FACC15',
    bgEnd: '#D97706',
    border: '#FEF9C3',
    accent: '#FFFFFF',
    textDark: '#713F12',
    mascot: 'trophy',
  },
};

export function createDefaultConfig(seed = 'FESTA-2026'): MatchConfig {
  return {
    presetMode: 'classico',
    productCount: 10,
    unitsPerSlot: 3,
    noteCount: 42,
    enabledNotes: {
      1: true,
      2: true,
      5: true,
      10: true,
      20: true,
    },
    noteWeights: {
      1: 1,
      2: 2,
      5: 3,
      10: 4,
      20: 3,
    },
    roundSpeed: 1.0,
    saleDuration: 2.6,
    introDuration: 3.2,
    celebrationDuration: 5.5,
    sfxEnabled: true,
    musicEnabled: true,
    narrationEnabled: true,
    subtitlesEnabled: true,
    seed,
    independentShuffle: true,
    smartDeckAssist: true,
    customPricesBlue: {},
    customPricesYellow: {},
  };
}
