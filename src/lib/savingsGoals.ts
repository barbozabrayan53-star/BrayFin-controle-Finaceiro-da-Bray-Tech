import type { Budget, CurrencyCode, FinancialGoal, Transaction } from '../types';
import { formatWholeCurrency, getTodayISO } from './format';

export type GoalPaceStatus = 'concluida' | 'no_ritmo' | 'atencao' | 'atrasada' | 'sem_prazo';
export type GoalFilter = 'todas' | 'andamento' | 'urgentes' | 'concluidas';
export type GoalSort = 'prazo' | 'progresso' | 'restante' | 'valor';
export type TipKind = 'urgente' | 'economia' | 'ritmo' | 'orcamento' | 'conquista' | 'planejamento';

export interface GoalTemplate {
  id: string;
  name: string;
  category: string;
  suggestedTarget: number;
  suggestedMonths: number;
  color: string;
  description: string;
}

export const GOAL_TEMPLATES: GoalTemplate[] = [
  {
    id: 'reserva',
    name: 'Reserva de Emergência',
    category: 'Reserva de Emergência',
    suggestedTarget: 15000,
    suggestedMonths: 18,
    color: '#1D72FF',
    description: 'Segurança para imprevistos (3 a 6 meses de gastos).',
  },
  {
    id: 'viagem',
    name: 'Viagem dos Sonhos',
    category: 'Viagem',
    suggestedTarget: 6000,
    suggestedMonths: 12,
    color: '#00C8FF',
    description: 'Passagens, hospedagem e lazer sem entrar em dívidas.',
  },
  {
    id: 'equipamento',
    name: 'Novo Equipamento',
    category: 'Equipamento',
    suggestedTarget: 4500,
    suggestedMonths: 8,
    color: '#3B82F6',
    description: 'Notebook, smartphone ou setup de trabalho à vista.',
  },
  {
    id: 'imovel',
    name: 'Entrada de Imóvel',
    category: 'Imóvel',
    suggestedTarget: 50000,
    suggestedMonths: 36,
    color: '#0EA5E9',
    description: 'Reduza os juros do financiamento dando uma boa entrada.',
  },
  {
    id: 'educacao',
    name: 'Curso ou Especialização',
    category: 'Educação',
    suggestedTarget: 3500,
    suggestedMonths: 6,
    color: '#2563EB',
    description: 'Invista em habilidades para aumentar sua renda.',
  },
  {
    id: 'liberdade',
    name: 'Liberdade Financeira',
    category: 'Liberdade Financeira',
    suggestedTarget: 25000,
    suggestedMonths: 36,
    color: '#00C8FF',
    description: 'Base sólida para investir e construir patrimônio.',
  },
];

export interface GoalAnalysis {
  goal: FinancialGoal;
  progressPct: number;
  exactPct: number;
  remaining: number;
  isCompleted: boolean;
  daysRemaining: number | null;
  monthsRemaining: number | null;
  isOverdue: boolean;
  isUrgent: boolean;
  suggestedMonthly: number;
  paceStatus: GoalPaceStatus;
  paceLabel: string;
  estimatedMonthsAtSurplus: number | null;
  tipTitle: string;
  tipBody: string;
}

export interface GoalsSummary {
  totalSaved: number;
  totalTarget: number;
  totalRemaining: number;
  overallPct: number;
  activeCount: number;
  completedCount: number;
  urgentCount: number;
  totalMonthlyNeeded: number;
}

export interface AutomatedSavingsTip {
  id: string;
  kind: TipKind;
  priority: number; // higher = shown first
  title: string;
  description: string;
  actionLabel?: string;
  targetGoalId?: string;
  metricLabel?: string;
}

const DISCRETIONARY_CATEGORIES = new Set([
  'Restaurantes',
  'Lazer',
  'Compras',
  'Assinaturas',
  'Outros',
]);

function parseISODateUTC(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function addMonthsFromDate(baseISO: string, months: number): string {
  const [y, m, d] = baseISO.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d || 1, lastDay);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function diffDaysISO(fromISO: string, toISO: string): number | null {
  const a = parseISODateUTC(fromISO.slice(0, 10));
  const b = parseISODateUTC(toISO.slice(0, 10));
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function analyzeGoal(
  goal: FinancialGoal,
  todayISO: string = getTodayISO(),
  monthlySurplus = 0
): GoalAnalysis {
  const target = Math.max(0, Number(goal.targetAmount) || 0);
  const current = Math.max(0, Number(goal.currentAmount) || 0);
  const remaining = Math.max(0, Math.round((target - current) * 100) / 100);
  const rawPct = target > 0 ? (current / target) * 100 : 0;
  const exactPct = Math.min(100, Math.round(rawPct * 10) / 10);
  const progressPct = Math.min(100, Math.round(rawPct));
  const isCompleted = target > 0 && current >= target;

  const daysRemaining = goal.deadline ? diffDaysISO(todayISO, goal.deadline) : null;
  const isOverdue = !isCompleted && daysRemaining !== null && daysRemaining < 0;
  const isUrgent = !isCompleted && daysRemaining !== null && daysRemaining <= 60;
  const monthsRemaining =
    daysRemaining === null ? null : Math.max(1, Math.ceil(Math.max(0, daysRemaining) / 30.4375));

  const suggestedMonthly = isCompleted
    ? 0
    : monthsRemaining !== null
      ? Math.round((remaining / monthsRemaining) * 100) / 100
      : Math.round((remaining / 12) * 100) / 100;

  const estimatedMonthsAtSurplus =
    isCompleted || monthlySurplus <= 0 ? null : Math.max(1, Math.ceil(remaining / monthlySurplus));

  let paceStatus: GoalPaceStatus = 'sem_prazo';
  let paceLabel = 'Sem prazo';
  let tipTitle = 'Defina um prazo para acelerar';
  let tipBody = 'Escolher uma data-alvo permite calcular exatamente quanto guardar por mês.';

  if (isCompleted) {
    paceStatus = 'concluida';
    paceLabel = 'Concluída';
    tipTitle = 'Objetivo alcançado';
    tipBody = 'Considere transferir o valor para um investimento de renda fixa segura ou definir sua próxima meta.';
  } else if (isOverdue) {
    paceStatus = 'atrasada';
    paceLabel = 'Prazo vencido';
    tipTitle = 'Reajuste o prazo ou reforce os aportes';
    tipBody = 'O prazo original passou. Escolha uma nova data realista para manter o plano motivador e executável.';
  } else if (daysRemaining !== null) {
    if (monthlySurplus > 0 && monthlySurplus >= suggestedMonthly) {
      paceStatus = 'no_ritmo';
      paceLabel = 'No ritmo';
      tipTitle = 'Seu saldo mensal cobre esta meta';
      tipBody = 'Separe o aporte assim que receber sua renda principal para garantir o cumprimento do prazo.';
    } else if (isUrgent || (monthlySurplus > 0 && monthlySurplus < suggestedMonthly * 0.7)) {
      paceStatus = 'atencao';
      paceLabel = isUrgent ? 'Reta final' : 'Ritmo abaixo';
      tipTitle = isUrgent ? 'Foco total nos próximos dias' : 'Aumente o aporte ou estenda o prazo';
      tipBody = isUrgent
        ? 'Você está perto da data limite. Redirecione sobras extras desta semana para fechar a meta.'
        : 'O aporte mensal necessário está acima da sua sobra atual. Pequenos cortes em gastos variáveis ajudam a fechar a conta.';
    } else {
      paceStatus = 'atencao';
      paceLabel = 'Acompanhar';
      tipTitle = 'Mantenha aportes recorrentes';
      tipBody = 'Automatize o valor mensal sugerido logo no início do mês para evitar gastar por impulso.';
    }
  } else if (progressPct >= 75) {
    tipTitle = 'Quase lá!';
    tipBody = 'Você já passou de 75% do objetivo. Um último esforço coloca esta meta na lista de conquistas.';
  }

  return {
    goal,
    progressPct,
    exactPct,
    remaining,
    isCompleted,
    daysRemaining,
    monthsRemaining,
    isOverdue,
    isUrgent,
    suggestedMonthly,
    paceStatus,
    paceLabel,
    estimatedMonthsAtSurplus,
    tipTitle,
    tipBody,
  };
}

export function summarizeSavingsGoals(
  goals: FinancialGoal[],
  todayISO: string = getTodayISO(),
  monthlySurplus = 0
): GoalsSummary {
  let totalSaved = 0;
  let totalTarget = 0;
  let totalRemaining = 0;
  let activeCount = 0;
  let completedCount = 0;
  let urgentCount = 0;
  let totalMonthlyNeeded = 0;

  for (const goal of goals) {
    const a = analyzeGoal(goal, todayISO, monthlySurplus);
    totalSaved += Math.max(0, goal.currentAmount);
    totalTarget += Math.max(0, goal.targetAmount);
    totalRemaining += a.remaining;
    if (a.isCompleted) {
      completedCount += 1;
    } else {
      activeCount += 1;
      totalMonthlyNeeded += a.suggestedMonthly;
      if (a.isUrgent) urgentCount += 1;
    }
  }

  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return {
    totalSaved: Math.round(totalSaved * 100) / 100,
    totalTarget: Math.round(totalTarget * 100) / 100,
    totalRemaining: Math.round(totalRemaining * 100) / 100,
    overallPct,
    activeCount,
    completedCount,
    urgentCount,
    totalMonthlyNeeded: Math.round(totalMonthlyNeeded * 100) / 100,
  };
}

export function filterAndSortGoals(
  analyses: GoalAnalysis[],
  filter: GoalFilter,
  sort: GoalSort
): GoalAnalysis[] {
  const filtered = analyses.filter((a) => {
    if (filter === 'andamento') return !a.isCompleted;
    if (filter === 'urgentes') return a.isUrgent;
    if (filter === 'concluidas') return a.isCompleted;
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === 'progresso') return b.exactPct - a.exactPct;
    if (sort === 'restante') return a.remaining - b.remaining;
    if (sort === 'valor') return b.goal.targetAmount - a.goal.targetAmount;

    // Default: 'prazo' (incomplete overdue/nearest deadline first, no deadline after, completed last)
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
    const da = a.daysRemaining ?? Number.POSITIVE_INFINITY;
    const db = b.daysRemaining ?? Number.POSITIVE_INFINITY;
    if (da !== db) return da - db;
    return b.exactPct - a.exactPct;
  });

  return sorted;
}

export function previewContribution(
  goal: FinancialGoal,
  amount: number,
  mode: 'aporte' | 'resgate',
  maxMoney = 1_000_000_000
): {
  nextAmount: number;
  nextPct: number;
  nextRemaining: number;
  reachesGoal: boolean;
} {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const rawNext = mode === 'aporte' ? goal.currentAmount + safeAmount : goal.currentAmount - safeAmount;
  const nextAmount = Math.max(0, Math.min(maxMoney, Math.round(rawNext * 100) / 100));
  const nextRemaining = Math.max(0, Math.round((goal.targetAmount - nextAmount) * 100) / 100);
  const nextPct =
    goal.targetAmount > 0 ? Math.min(100, Math.round((nextAmount / goal.targetAmount) * 100)) : 0;
  const reachesGoal = goal.targetAmount > 0 && nextAmount >= goal.targetAmount;

  return { nextAmount, nextPct, nextRemaining, reachesGoal };
}

export interface GenerateTipsParams {
  goals: FinancialGoal[];
  transactions: Transaction[];
  budgets: Budget[];
  monthlySurplus: number;
  monthKey: string;
  currency: CurrencyCode;
  todayISO?: string;
}

export function generateAutomatedSavingsTips({
  goals,
  transactions,
  budgets,
  monthlySurplus,
  monthKey,
  currency,
  todayISO = getTodayISO(),
}: GenerateTipsParams): AutomatedSavingsTip[] {
  const tips: AutomatedSavingsTip[] = [];
  const analyses = goals.map((g) => analyzeGoal(g, todayISO, monthlySurplus));
  const active = analyses.filter((a) => !a.isCompleted);
  const completed = analyses.filter((a) => a.isCompleted);
  const fmt = (v: number) => formatWholeCurrency(v, currency, false);

  // 1. Month expenses grouped by category
  const expenseByCategory = new Map<string, number>();
  let totalMonthExpense = 0;
  for (const tx of transactions) {
    if (tx.type !== 'despesa' || tx.status !== 'pago' || !tx.date.startsWith(monthKey)) continue;
    expenseByCategory.set(tx.category, (expenseByCategory.get(tx.category) || 0) + tx.amount);
    totalMonthExpense += tx.amount;
  }

  // 2. Empty state / first goal tip
  if (goals.length === 0) {
    const suggestedReserve = totalMonthExpense > 0 ? Math.max(3000, Math.round(totalMonthExpense * 3)) : 10000;
    tips.push({
      id: 'tip-first-goal',
      kind: 'planejamento',
      priority: 100,
      title: 'Comece pela reserva de emergência',
      description:
        totalMonthExpense > 0
          ? `Com base nas suas despesas pagas neste mês (${fmt(totalMonthExpense)}), um bom ponto de partida é guardar 3 meses de custos: ${fmt(suggestedReserve)}.`
          : `Criar uma meta clara transforma economia em hábito. Sugerimos começar com uma reserva inicial de ${fmt(suggestedReserve)}.`,
      actionLabel: 'Criar meta agora',
      metricLabel: `${fmt(suggestedReserve)} sugerido`,
    });
    return tips;
  }

  // 3. Completed celebration
  if (completed.length > 0 && active.length === 0) {
    tips.push({
      id: 'tip-all-done',
      kind: 'conquista',
      priority: 95,
      title: `Parabéns! ${completed.length === 1 ? 'Meta concluída' : `${completed.length} metas concluídas`}`,
      description:
        'Todos os seus objetivos cadastrados atingiram 100%. Mantenha o valor rendendo e crie seu próximo marco financeiro.',
      actionLabel: 'Nova meta',
      metricLabel: '100% atingido',
    });
  }

  // 4. Overdue or urgent goals
  const overdue = active.filter((a) => a.isOverdue);
  if (overdue.length > 0) {
    const top = overdue[0];
    tips.push({
      id: `tip-overdue-${top.goal.id}`,
      kind: 'urgente',
      priority: 98,
      title: `Prazo vencido em "${top.goal.name}"`,
      description: `Ainda faltam ${fmt(top.remaining)}. Atualize a data-alvo ou direcione um aporte extra para retomar o ritmo sem frustração.`,
      actionLabel: 'Aportar',
      targetGoalId: top.goal.id,
      metricLabel: `${fmt(top.remaining)} restantes`,
    });
  } else {
    const urgent = active
      .filter((a) => a.isUrgent && !a.isOverdue)
      .sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));
    if (urgent.length > 0) {
      const top = urgent[0];
      tips.push({
        id: `tip-urgent-${top.goal.id}`,
        kind: 'urgente',
        priority: 92,
        title: `Reta final para "${top.goal.name}"`,
        description: `Faltam ${top.daysRemaining} ${top.daysRemaining === 1 ? 'dia' : 'dias'} e ${fmt(top.remaining)} para alcançar 100%. Um aporte de ${fmt(top.suggestedMonthly)} mantém o prazo em dia.`,
        actionLabel: 'Aportar',
        targetGoalId: top.goal.id,
        metricLabel: `${top.daysRemaining}d restantes`,
      });
    }
  }

  // 5. Nearly complete momentum tip (>= 75% and < 100%)
  const almostDone = active
    .filter((a) => a.progressPct >= 75)
    .sort((a, b) => b.exactPct - a.exactPct)[0];
  if (almostDone) {
    tips.push({
      id: `tip-almost-${almostDone.goal.id}`,
      kind: 'conquista',
      priority: 86,
      title: `"${almostDone.goal.name}" já está em ${almostDone.progressPct}%`,
      description: `Restam apenas ${fmt(almostDone.remaining)} para bater a meta. Priorize concluir este objetivo para liberar foco nas demais metas.`,
      actionLabel: 'Concluir aporte',
      targetGoalId: almostDone.goal.id,
      metricLabel: `${almostDone.progressPct}% pronto`,
    });
  }

  // 6. Top discretionary expense optimization tip
  const priorityGoal = active
    .slice()
    .sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      const da = a.daysRemaining ?? 9999;
      const db = b.daysRemaining ?? 9999;
      return da - db;
    })[0];

  let topDiscCat = '';
  let topDiscAmount = 0;
  for (const [cat, amount] of expenseByCategory.entries()) {
    if (DISCRETIONARY_CATEGORIES.has(cat) && amount > topDiscAmount) {
      topDiscCat = cat;
      topDiscAmount = amount;
    }
  }

  if (priorityGoal && topDiscAmount >= 80) {
    const saving15 = Math.round(topDiscAmount * 0.15);
    if (saving15 >= 15) {
      const monthsSavedText =
        priorityGoal.suggestedMonthly > 0 && saving15 < priorityGoal.remaining
          ? ` Com isso, você cobre ${Math.min(100, Math.round((saving15 / priorityGoal.suggestedMonthly) * 100))}% do aporte mensal sugerido para "${priorityGoal.goal.name}".`
          : ` Esse valor pode acelerar "${priorityGoal.goal.name}" ainda neste mês.`;
      tips.push({
        id: `tip-cut-${topDiscCat}`,
        kind: 'economia',
        priority: 82,
        title: `Economize ${fmt(saving15)}/mês em ${topDiscCat}`,
        description: `Você gastou ${fmt(topDiscAmount)} em ${topDiscCat} neste mês. Reduzindo apenas 15% dessa categoria, libera ${fmt(saving15)} extras.${monthsSavedText}`,
        targetGoalId: priorityGoal.goal.id,
        metricLabel: `−15% = +${fmt(saving15)}`,
      });
    }
  }

  // 7. Over-budget alert impacting savings capacity
  const monthBudgets = budgets.filter((b) => b.month === monthKey && b.limitAmount > 0);
  for (const b of monthBudgets) {
    const spent = expenseByCategory.get(b.category) || 0;
    if (spent > b.limitAmount) {
      const excess = Math.round(spent - b.limitAmount);
      tips.push({
        id: `tip-budget-${b.id}`,
        kind: 'orcamento',
        priority: 88,
        title: `Limite de ${b.category} excedido em ${fmt(excess)}`,
        description: `Esse excesso compromete sua capacidade de poupar. Ajuste o gasto de ${b.category} nas próximas semanas para proteger suas metas.`,
        metricLabel: `+${fmt(excess)} acima`,
      });
      break;
    }
  }

  // 8. Monthly surplus allocation tip
  const totalNeeded = active.reduce((s, a) => s + a.suggestedMonthly, 0);
  if (priorityGoal && monthlySurplus > 0) {
    if (monthlySurplus >= totalNeeded && totalNeeded > 0) {
      const extra = Math.round(monthlySurplus - totalNeeded);
      tips.push({
        id: 'tip-surplus-strong',
        kind: 'ritmo',
        priority: 76,
        title: 'Sobra do mês acima do necessário',
        description: `Seu saldo positivo (${fmt(monthlySurplus)}) cobre todas as metas ativas (${fmt(totalNeeded)}/mês).${extra >= 50 ? ` Os ${fmt(extra)} extras podem antecipar "${priorityGoal.goal.name}".` : ''}`,
        actionLabel: 'Aportar sobra',
        targetGoalId: priorityGoal.goal.id,
        metricLabel: `${fmt(monthlySurplus)} livre`,
      });
    } else if (totalNeeded > 0) {
      const coverage = Math.min(100, Math.round((monthlySurplus / totalNeeded) * 100));
      tips.push({
        id: 'tip-surplus-gap',
        kind: 'ritmo',
        priority: 78,
        title: `Sua sobra cobre ${coverage}% do ritmo ideal`,
        description: `Para cumprir todos os prazos juntos seriam necessários ${fmt(totalNeeded)}/mês. Foque primeiro em "${priorityGoal.goal.name}" (${fmt(priorityGoal.suggestedMonthly)}/mês).`,
        targetGoalId: priorityGoal.goal.id,
        metricLabel: `${coverage}% coberto`,
      });
    }
  } else if (priorityGoal && monthlySurplus <= 0) {
    tips.push({
      id: 'tip-no-surplus',
      kind: 'planejamento',
      priority: 72,
      title: 'Reserve o aporte antes de gastar',
      description: `Aplique a regra "pague-se primeiro": mesmo pequenos aportes semanais de ${fmt(Math.max(25, Math.round(priorityGoal.suggestedMonthly / 4)))} mantêm "${priorityGoal.goal.name}" evoluindo.`,
      actionLabel: 'Aportar',
      targetGoalId: priorityGoal.goal.id,
      metricLabel: 'Hábito semanal',
    });
  }

  return tips.sort((a, b) => b.priority - a.priority).slice(0, 4);
}
