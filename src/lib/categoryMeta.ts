import {
  Briefcase,
  Car,
  CreditCard,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  PiggyBank,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Tv,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { BrandId } from '../components/BrandIcon';

export type BudgetGroup = 'Moradia' | 'Mercado' | 'Restaurantes' | 'Transporte' | 'Assinaturas' | 'Compras & Lazer' | 'Saúde & Educação' | 'Dívidas & Outros' | 'Poupança';

export type Rule503020Bucket = 'essenciais' | 'desejos' | 'futuro';

export interface CategoryMeta {
  icon: LucideIcon;
  color: string;
  group: BudgetGroup;
  bucket: Rule503020Bucket;
}

const DEFAULT_META: CategoryMeta = {
  icon: MoreHorizontal,
  color: '#64748B',
  group: 'Dívidas & Outros',
  bucket: 'essenciais',
};

export const CATEGORY_META_MAP: Record<string, CategoryMeta> = {
  // Despesas
  Aluguel: { icon: Home, color: '#F59E0B', group: 'Moradia', bucket: 'essenciais' },
  Moradia: { icon: Home, color: '#F59E0B', group: 'Moradia', bucket: 'essenciais' },
  'Contas de Casa': { icon: Zap, color: '#EAB308', group: 'Moradia', bucket: 'essenciais' },
  Mercado: { icon: ShoppingCart, color: '#14B8A6', group: 'Mercado', bucket: 'essenciais' },
  Alimentação: { icon: ShoppingCart, color: '#14B8A6', group: 'Mercado', bucket: 'essenciais' },
  Restaurantes: { icon: Utensils, color: '#F97316', group: 'Restaurantes', bucket: 'desejos' },
  Transporte: { icon: Car, color: '#0EA5E9', group: 'Transporte', bucket: 'essenciais' },
  Assinaturas: { icon: Repeat, color: '#8B5CF6', group: 'Assinaturas', bucket: 'desejos' },
  Lazer: { icon: Tv, color: '#A855F7', group: 'Compras & Lazer', bucket: 'desejos' },
  Compras: { icon: ShoppingBag, color: '#EC4899', group: 'Compras & Lazer', bucket: 'desejos' },
  Saúde: { icon: HeartPulse, color: '#EF4444', group: 'Saúde & Educação', bucket: 'essenciais' },
  Educação: { icon: GraduationCap, color: '#3B82F6', group: 'Saúde & Educação', bucket: 'essenciais' },
  Impostos: { icon: CreditCard, color: '#64748B', group: 'Dívidas & Outros', bucket: 'essenciais' },
  Empréstimos: { icon: CreditCard, color: '#F43F5E', group: 'Dívidas & Outros', bucket: 'futuro' },
  Investimentos: { icon: PiggyBank, color: '#22C55E', group: 'Poupança', bucket: 'futuro' },
  Outros: { icon: MoreHorizontal, color: '#64748B', group: 'Dívidas & Outros', bucket: 'desejos' },
  // Receitas
  Salário: { icon: Briefcase, color: '#22C55E', group: 'Poupança', bucket: 'futuro' },
  Freelance: { icon: Sparkles, color: '#00C8FF', group: 'Poupança', bucket: 'futuro' },
  Vendas: { icon: TrendingUp, color: '#10B981', group: 'Poupança', bucket: 'futuro' },
  Dividendos: { icon: TrendingUp, color: '#14B8A6', group: 'Poupança', bucket: 'futuro' },
  Reembolso: { icon: Wallet, color: '#0EA5E9', group: 'Poupança', bucket: 'futuro' },
  Bônus: { icon: Sparkles, color: '#22C55E', group: 'Poupança', bucket: 'futuro' },
  Transferência: { icon: Repeat, color: '#1D72FF', group: 'Dívidas & Outros', bucket: 'futuro' },
};

export const GROUP_COLORS: Record<BudgetGroup, string> = {
  Moradia: '#F59E0B',
  Mercado: '#14B8A6',
  Restaurantes: '#F97316',
  Transporte: '#0EA5E9',
  Assinaturas: '#8B5CF6',
  'Compras & Lazer': '#EC4899',
  'Saúde & Educação': '#3B82F6',
  'Dívidas & Outros': '#F43F5E',
  Poupança: '#22C55E',
};

export function getCategoryMeta(category: string): CategoryMeta {
  return CATEGORY_META_MAP[category] || DEFAULT_META;
}

const BRAND_KEYWORDS: { id: BrandId; terms: string[] }[] = [
  { id: 'netflix', terms: ['netflix'] },
  { id: 'disney', terms: ['disney'] },
  { id: 'spotify', terms: ['spotify'] },
  { id: 'max', terms: ['hbo', 'max '] },
  { id: 'duolingo', terms: ['duolingo'] },
  { id: 'strava', terms: ['strava'] },
  { id: 'smartfit', terms: ['smart fit', 'smartfit'] },
  { id: 'bluefit', terms: ['bluefit', 'blue fit'] },
  { id: 'globoplay', terms: ['globoplay'] },
];

export function matchBrandIconId(description: string): BrandId | null {
  const lower = description.toLowerCase();
  if (lower.trim() === 'max') return 'max';
  for (const item of BRAND_KEYWORDS) {
    if (item.terms.some((t) => lower.includes(t))) return item.id;
  }
  return null;
}

export function getGoalThemeGradient(category: string): {
  gradient: string;
  accent: string;
  emojiLabel: string;
} {
  switch (category) {
    case 'Viagem':
      return {
        gradient: 'linear-gradient(145deg, #060C1A 0%, #0D2D5E 58%, #071326 100%)',
        accent: '#38BDF8',
        emojiLabel: 'Viagem',
      };
    case 'Reserva de Emergência':
      return {
        gradient: 'linear-gradient(145deg, #050A14 0%, #0B357A 55%, #061124 100%)',
        accent: '#00C8FF',
        emojiLabel: 'Reserva',
      };
    case 'Liberdade Financeira':
      return {
        gradient: 'linear-gradient(145deg, #050A16 0%, #1545B8 58%, #071836 100%)',
        accent: '#60D5FF',
        emojiLabel: 'Liberdade',
      };
    case 'Imóvel':
      return {
        gradient: 'linear-gradient(145deg, #040812 0%, #0F2B5B 55%, #081226 100%)',
        accent: '#60A5FA',
        emojiLabel: 'Imóvel',
      };
    case 'Veículo':
      return {
        gradient: 'linear-gradient(145deg, #050A14 0%, #0E3A73 55%, #04070F 100%)',
        accent: '#38BDF8',
        emojiLabel: 'Veículo',
      };
    case 'Equipamento':
      return {
        gradient: 'linear-gradient(145deg, #060B18 0%, #1344A0 55%, #04070F 100%)',
        accent: '#22D3EE',
        emojiLabel: 'Equipamento',
      };
    case 'Educação':
      return {
        gradient: 'linear-gradient(145deg, #050A16 0%, #113880 55%, #04070F 100%)',
        accent: '#60A5FA',
        emojiLabel: 'Educação',
      };
    default:
      return {
        gradient: 'linear-gradient(145deg, #060B16 0%, #0F2F6E 58%, #04070F 100%)',
        accent: '#00C8FF',
        emojiLabel: category,
      };
  }
}
