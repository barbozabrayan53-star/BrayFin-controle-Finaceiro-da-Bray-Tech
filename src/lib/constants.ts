import type { AccountType, CurrencyCode, PaymentMethod } from '../types';

export const EXPENSE_CATEGORIES = [
  'Aluguel',
  'Assinaturas',
  'Transporte',
  'Mercado',
  'Restaurantes',
  'Alimentação',
  'Contas de Casa',
  'Saúde',
  'Educação',
  'Lazer',
  'Compras',
  'Impostos',
  'Empréstimos',
  'Investimentos',
  'Outros',
] as const;

export const INCOME_CATEGORIES = [
  'Salário',
  'Freelance',
  'Vendas',
  'Dividendos',
  'Reembolso',
  'Aluguel',
  'Bônus',
  'Outros',
] as const;

export const GOAL_CATEGORIES = [
  'Reserva de Emergência',
  'Liberdade Financeira',
  'Viagem',
  'Equipamento',
  'Imóvel',
  'Veículo',
  'Educação',
  'Investimento',
  'Outro',
] as const;

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  corrente: 'Conta Corrente',
  poupanca: 'Poupança',
  carteira: 'Carteira',
  investimento: 'Investimento',
  cartao: 'Cartão de Crédito',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  debito: 'Débito',
  credito: 'Crédito',
  dinheiro: 'Dinheiro',
  boleto: 'Boleto',
  transferencia: 'Transferência',
};

export const CURRENCY_OPTIONS: { code: CurrencyCode; symbol: string; name: string; flag: string }[] = [
  { code: 'BRL', symbol: 'R$', name: 'Real', flag: '🇧🇷' },
  { code: 'USD', symbol: '$', name: 'Dólar', flag: '🇺🇸' },
  { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', name: 'Libra', flag: '🇬🇧' },
];

export const SUBSCRIPTION_PRESETS = [
  { id: 'netflix', name: 'Netflix', abbr: 'N', bg: '#E50914', defaultPrice: 44.9 },
  { id: 'disney', name: 'Disney+', abbr: 'D+', bg: '#113CCF', defaultPrice: 43.9 },
  { id: 'spotify', name: 'Spotify', abbr: 'S', bg: '#1DB954', defaultPrice: 21.9 },
  { id: 'max', name: 'HBO Max', abbr: 'M', bg: '#5B21B6', defaultPrice: 34.9 },
  { id: 'duolingo', name: 'Duolingo', abbr: 'DL', bg: '#58CC02', defaultPrice: 29.9 },
  { id: 'strava', name: 'Strava', abbr: 'ST', bg: '#FC4C02', defaultPrice: 24.9 },
  { id: 'smartfit', name: 'Smart Fit', abbr: 'SF', bg: '#FFB800', defaultPrice: 129.9 },
  { id: 'bluefit', name: 'BlueFit', abbr: 'BF', bg: '#0057FF', defaultPrice: 119.9 },
  { id: 'globoplay', name: 'Globoplay', abbr: 'G', bg: '#FF0048', defaultPrice: 27.9 },
] as const;

export const BRAND_COLORS = [
  '#1D72FF',
  '#00C8FF',
  '#3B82F6',
  '#0EA5E9',
  '#22C55E',
  '#6366F1',
  '#F59E0B',
  '#EC4899',
  '#14B8A6',
  '#8B5CF6',
];

export const CATEGORY_CHART_COLORS = [
  '#1D72FF',
  '#00C8FF',
  '#3B82F6',
  '#6366F1',
  '#14B8A6',
  '#22C55E',
  '#F59E0B',
  '#F43F5E',
  '#8B5CF6',
  '#94A3B8',
];

export const BRAY_TECH_CONTACT = {
  whatsappDisplay: '(34) 99895-8335',
  whatsappHref: 'https://wa.me/5534998958335',
  instagram: 'Bray Tech',
  facebook: 'Brayan Barbosa | Bray Tech',
};

export const LIMITS = {
  displayName: 80,
  accountName: 60,
  institution: 60,
  description: 120,
  category: 50,
  notes: 300,
  goalName: 80,
  goalCategory: 40,
  billTitle: 80,
  maxMoney: 1_000_000_000,
} as const;
