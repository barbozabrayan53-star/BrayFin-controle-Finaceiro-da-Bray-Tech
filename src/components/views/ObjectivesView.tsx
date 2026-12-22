import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  Lightbulb,
  PiggyBank,
  Plus,
  ShieldAlert,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  Budget,
  CurrencyCode,
  FinancialGoal,
  RecurringBill,
  Transaction,
  UserProfile,
} from '../../types';
import { getGoalThemeGradient } from '../../lib/categoryMeta';
import { formatDateBR, formatWholeCurrency, getTodayISO } from '../../lib/format';
import {
  analyzeGoal,
  filterAndSortGoals,
  generateAutomatedSavingsTips,
  GOAL_TEMPLATES,
  summarizeSavingsGoals,
  type GoalFilter,
  type GoalSort,
  type GoalTemplate,
  type TipKind,
} from '../../lib/savingsGoals';
import { ScoreGauge } from '../CircularGauge';

type ObjSubTab = 'objetivos' | 'emprestimos' | 'trajetoria';

interface ObjectivesViewProps {
  profile: UserProfile;
  goals: FinancialGoal[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: RecurringBill[];
  monthKey: string;
  currentNetWorth: number;
  monthlySurplus: number;
  currency: CurrencyCode;
  hideBalances: boolean;
  onNewGoal: (template?: GoalTemplate) => void;
  onEditGoal: (g: FinancialGoal) => void;
  onDeleteGoal: (g: FinancialGoal) => void;
  onDepositGoal: (g: FinancialGoal) => void;
  onNewLoan: () => void;
  onStartOnboarding: () => void;
}

const TIP_LABELS: Record<TipKind, string> = {
  urgente: 'Prioridade',
  economia: 'Oportunidade de economia',
  ritmo: 'Ritmo mensal',
  orcamento: 'Alerta de orçamento',
  conquista: 'Conquista próxima',
  planejamento: 'Planejamento',
};

function renderTipIcon(kind: TipKind) {
  switch (kind) {
    case 'urgente':
      return <ShieldAlert className="w-4 h-4 text-[#00C8FF] shrink-0" aria-hidden="true" />;
    case 'orcamento':
      return <AlertTriangle className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />;
    case 'conquista':
      return <CheckCircle2 className="w-4 h-4 text-[#00C8FF] shrink-0" aria-hidden="true" />;
    case 'ritmo':
      return <TrendingUp className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />;
    default:
      return <Lightbulb className="w-4 h-4 text-[#00C8FF] shrink-0" aria-hidden="true" />;
  }
}

export function ObjectivesView({
  profile,
  goals,
  transactions,
  budgets,
  bills,
  monthKey,
  currentNetWorth,
  monthlySurplus,
  currency,
  hideBalances,
  onNewGoal,
  onEditGoal,
  onDeleteGoal,
  onDepositGoal,
  onNewLoan,
  onStartOnboarding,
}: ObjectivesViewProps) {
  const [subTab, setSubTab] = useState<ObjSubTab>('objetivos');
  const [goalFilter, setGoalFilter] = useState<GoalFilter>('todas');
  const [goalSort, setGoalSort] = useState<GoalSort>('prazo');
  const [showDetails, setShowDetails] = useState(true);
  const [showAllTips, setShowAllTips] = useState(false);

  const todayISO = getTodayISO();

  const goalAnalyses = useMemo(
    () => goals.map((g) => analyzeGoal(g, todayISO, monthlySurplus)),
    [goals, todayISO, monthlySurplus]
  );

  const goalsSummary = useMemo(
    () => summarizeSavingsGoals(goals, todayISO, monthlySurplus),
    [goals, todayISO, monthlySurplus]
  );

  const visibleGoals = useMemo(
    () => filterAndSortGoals(goalAnalyses, goalFilter, goalSort),
    [goalAnalyses, goalFilter, goalSort]
  );

  const automatedTips = useMemo(
    () =>
      generateAutomatedSavingsTips({
        goals,
        transactions,
        budgets,
        monthlySurplus,
        monthKey,
        currency,
        todayISO,
      }),
    [goals, transactions, budgets, monthlySurplus, monthKey, currency, todayISO]
  );

  const displayedTips = showAllTips ? automatedTips : automatedTips.slice(0, 2);

  // Gather active loans / installment debts from transactions & recurring bills
  const debtItems = useMemo(() => {
    const loanTxs = transactions.filter(
      (t) =>
        t.type === 'despesa' &&
        (t.category === 'Empréstimos' || (t.installmentTotal && t.installmentTotal > 1))
    );
    const loanBills = bills.filter(
      (b) => b.active && b.type === 'despesa' && b.category === 'Empréstimos'
    );

    const grouped = new Map<
      string,
      { id: string; title: string; total: number; paid: number; count: number; totalCount: number; due?: string }
    >();

    for (const tx of loanTxs) {
      const baseTitle = tx.description.replace(/\s*\(\d+\/\d+\)$/, '');
      const cur = grouped.get(baseTitle) || {
        id: tx.id,
        title: baseTitle,
        total: 0,
        paid: 0,
        count: 0,
        totalCount: 0,
        due: tx.date,
      };
      cur.total += tx.amount;
      cur.totalCount += 1;
      if (tx.status === 'pago') {
        cur.paid += tx.amount;
        cur.count += 1;
      }
      grouped.set(baseTitle, cur);
    }

    for (const b of loanBills) {
      if (!grouped.has(b.title)) {
        grouped.set(b.title, {
          id: b.id,
          title: b.title,
          total: b.amount,
          paid: 0,
          count: 0,
          totalCount: 1,
          due: `Todo dia ${String(b.dueDay).padStart(2, '0')}`,
        });
      }
    }

    return Array.from(grouped.values());
  }, [transactions, bills]);

  const totalDebtRemaining = debtItems.reduce((s, d) => s + Math.max(0, d.total - d.paid), 0);

  // Trajectory 30-year projection (8% a.a.)
  const projection = useMemo(() => {
    const baseMonthly =
      monthlySurplus > 0
        ? Math.round(monthlySurplus)
        : Math.max(250, Math.round((profile.goal3Years || 24500) / 36));
    const r = 0.08 / 12;
    const calc = (years: number) => {
      const n = years * 12;
      const start = Math.max(0, currentNetWorth);
      return Math.round(start * Math.pow(1 + r, n) + baseMonthly * ((Math.pow(1 + r, n) - 1) / r));
    };
    return {
      monthly: baseMonthly,
      y3: calc(3),
      y10: calc(10),
      y20: calc(20),
      y30: calc(30),
    };
  }, [currentNetWorth, monthlySurplus, profile.goal3Years]);

  const score = profile.financialScore ?? 68;

  return (
    <div className="space-y-4 pb-6">
      {/* Header & Sub-tabs */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div>
            <h1 className="text-xl font-extrabold text-white tracking-tight">Metas & Objetivos</h1>
            <p className="text-xs text-slate-400">
              Acompanhe suas metas de economia e receba recomendações automáticas.
            </p>
          </div>
          {subTab === 'objetivos' && (
            <button
              type="button"
              onClick={() => onNewGoal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Nova meta
            </button>
          )}
          {subTab === 'emprestimos' && (
            <button
              type="button"
              onClick={onNewLoan}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Registrar
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Seções de objetivos"
          className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0A1122] border border-[#1A2847]"
        >
          {(
            [
              { id: 'objetivos', label: 'Metas', icon: Target },
              { id: 'emprestimos', label: 'Empréstimos', icon: CreditCard },
              { id: 'trajetoria', label: 'Trajetória', icon: TrendingUp },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#1D72FF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.label}</span>
                {t.id === 'emprestimos' && totalDebtRemaining > 0 && (
                  <span className="sr-only">(possui dívidas pendentes)</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: METAS DE ECONOMIA */}
      {subTab === 'objetivos' && (
        <div className="space-y-4">
          {/* Overall Savings Progress Summary (Bray Tech Blue & Black) */}
          <section
            aria-label="Resumo das metas de economia"
            className="rounded-3xl bg-gradient-to-br from-[#0A1D42] via-[#071124] to-[#04070F] border border-[#1D72FF]/35 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-medium text-[#9ADFFF]">Total acumulado em metas</p>
                <p className="text-3xl font-extrabold text-white font-mono tabular-nums tracking-tight">
                  {formatWholeCurrency(goalsSummary.totalSaved, currency, hideBalances)}
                </p>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  de {formatWholeCurrency(goalsSummary.totalTarget, currency, hideBalances)}
                  <span aria-hidden="true"> · </span>
                  {goals.length} {goals.length === 1 ? 'meta' : 'metas'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-slate-400">Progresso</p>
                <p className="text-3xl font-extrabold text-[#00C8FF] font-mono tabular-nums leading-tight">
                  {goalsSummary.overallPct}%
                </p>
              </div>
            </div>

            {/* Overall Visual Progress Bar with milestone ticks */}
            <div className="space-y-1.5">
              <div
                role="progressbar"
                aria-label="Progresso geral das metas de economia"
                aria-valuenow={goalsSummary.overallPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="relative h-3 w-full rounded-full bg-[#04070F] border border-[#1A2847] overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1D72FF] to-[#00C8FF] transition-all duration-500"
                  style={{ width: `${goalsSummary.overallPct}%` }}
                />
                {[25, 50, 75].map((mark) => (
                  <span
                    key={mark}
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-px bg-white/15"
                    style={{ left: `${mark}%` }}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Hairline-separated KPI row (no nested cards) */}
            <div className="grid grid-cols-3 divide-x divide-[#1A2847] pt-3 border-t border-[#1A2847]/80">
              <div className="pr-3">
                <p className="text-[11px] text-slate-400">Falta poupar</p>
                <p className="text-sm font-bold text-white font-mono tabular-nums mt-0.5 truncate">
                  {formatWholeCurrency(goalsSummary.totalRemaining, currency, hideBalances)}
                </p>
              </div>
              <div className="px-3">
                <p className="text-[11px] text-slate-400">Ritmo ideal</p>
                <p className="text-sm font-bold text-[#9ADFFF] font-mono tabular-nums mt-0.5 truncate">
                  {goalsSummary.totalMonthlyNeeded > 0
                    ? `${formatWholeCurrency(goalsSummary.totalMonthlyNeeded, currency, hideBalances)}/mês`
                    : '—'}
                </p>
              </div>
              <div className="pl-3">
                <p className="text-[11px] text-slate-400">Concluídas</p>
                <p className="text-sm font-bold text-white font-mono tabular-nums mt-0.5">
                  {goalsSummary.completedCount}/{goals.length}
                </p>
              </div>
            </div>
          </section>

          {/* Automated Savings Tips */}
          {automatedTips.length > 0 && (
            <section
              aria-label="Dicas automatizadas de economia"
              className="rounded-3xl bg-[#0A1122] border border-[#1A2847] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">Dicas automatizadas</h2>
                  <p className="text-xs text-slate-400">
                    Análise baseada nas suas metas, prazos e gastos do mês.
                  </p>
                </div>
                {automatedTips.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllTips((v) => !v)}
                    className="text-xs font-semibold text-[#00C8FF] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {showAllTips ? 'Ver menos' : `Ver todas (${automatedTips.length})`}
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#1A2847]/80">
                {displayedTips.map((tip) => {
                  const targetGoal = tip.targetGoalId
                    ? goals.find((g) => g.id === tip.targetGoalId)
                    : undefined;
                  return (
                    <div key={tip.id} className="py-3 first:pt-1 last:pb-0 flex items-start gap-3">
                      <span className="w-8 h-8 rounded-xl bg-[#0E1E3D] border border-[#1D72FF]/30 flex items-center justify-center shrink-0 mt-0.5">
                        {renderTipIcon(tip.kind)}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                          <span className="text-[#9ADFFF] font-medium">{TIP_LABELS[tip.kind]}</span>
                          {tip.metricLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-slate-300">
                                {tip.metricLabel}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-white leading-snug">{tip.title}</p>
                        <p className="text-xs text-slate-400 leading-relaxed">{tip.description}</p>
                        {tip.actionLabel && (
                          <button
                            type="button"
                            onClick={() => {
                              if (targetGoal) onDepositGoal(targetGoal);
                              else onNewGoal();
                            }}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#00C8FF] hover:text-white transition-colors cursor-pointer"
                          >
                            {tip.actionLabel}
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Filter / Sort / Details Toolbar */}
          {goals.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Filtrar metas por status"
                  className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0A1122] border border-[#1A2847] max-w-full overflow-x-auto"
                >
                  {(
                    [
                      { id: 'todas', label: `Todas (${goals.length})` },
                      { id: 'andamento', label: `Ativas (${goalsSummary.activeCount})` },
                      { id: 'urgentes', label: `Urgentes (${goalsSummary.urgentCount})` },
                      { id: 'concluidas', label: `Concluídas (${goalsSummary.completedCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={goalFilter === f.id}
                      onClick={() => setGoalFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        goalFilter === f.id
                          ? 'bg-[#1D72FF] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="sr-only">Ordenar metas</span>
                    <select
                      value={goalSort}
                      onChange={(e) => setGoalSort(e.target.value as GoalSort)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0A1122] border border-[#1A2847] text-[11px] font-medium text-slate-200 focus:outline-none focus:border-[#00C8FF] cursor-pointer"
                    >
                      <option value="prazo">Prazo mais próximo</option>
                      <option value="progresso">Maior progresso</option>
                      <option value="restante">Menor valor restante</option>
                      <option value="valor">Maior valor alvo</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={showDetails}
                      onChange={(e) => setShowDetails(e.target.checked)}
                      className="accent-[#1D72FF] rounded"
                    />
                    <span>Detalhes</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Goal Cards or Empty State with Templates */}
          {goals.length === 0 ? (
            <section className="rounded-3xl bg-[#0A1122] border border-[#1A2847] p-6 space-y-5">
              <div className="text-center space-y-2 max-w-sm mx-auto">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#0E1E3D] border border-[#1D72FF]/35 flex items-center justify-center text-[#00C8FF]">
                  <PiggyBank className="w-6 h-6" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-white">Defina seu primeiro objetivo</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Escolha um modelo rápido abaixo ou crie uma meta personalizada com prazo e acompanhamento automático.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GOAL_TEMPLATES.slice(0, 4).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onNewGoal(tpl)}
                    className="text-left p-3.5 rounded-2xl bg-[#060C1A] border border-[#1A2847] hover:border-[#1D72FF]/60 transition-colors cursor-pointer space-y-1"
                  >
                    <p className="text-xs font-medium text-[#9ADFFF]">
                      {tpl.category}
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {formatWholeCurrency(tpl.suggestedTarget, currency, false)}
                      </span>
                    </p>
                    <p className="text-sm font-bold text-white">{tpl.name}</p>
                    <p className="text-[11px] text-slate-400 leading-snug">{tpl.description}</p>
                  </button>
                ))}
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => onNewGoal()}
                  className="px-5 py-2.5 rounded-xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  + Criar meta personalizada
                </button>
              </div>
            </section>
          ) : visibleGoals.length === 0 ? (
            <div className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-white">Nenhuma meta neste filtro</p>
              <p className="text-xs text-slate-400">
                Troque o filtro acima para visualizar suas outras metas de economia.
              </p>
              <button
                type="button"
                onClick={() => setGoalFilter('todas')}
                className="mt-1 px-3.5 py-1.5 rounded-lg bg-[#131F3A] hover:bg-[#1C2E54] text-xs font-semibold text-[#00C8FF] cursor-pointer"
              >
                Mostrar todas
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {visibleGoals.map((analysis) => {
                const { goal: g } = analysis;
                const theme = getGoalThemeGradient(g.category);
                const deadlineText = g.deadline
                  ? analysis.isCompleted
                    ? `Prazo ${formatDateBR(g.deadline)}`
                    : analysis.isOverdue
                      ? `Venceu em ${formatDateBR(g.deadline)}`
                      : analysis.daysRemaining === 0
                        ? 'Vence hoje'
                        : `Até ${formatDateBR(g.deadline)} (${analysis.daysRemaining}d)`
                  : 'Sem prazo definido';

                return (
                  <article
                    key={g.id}
                    className={`rounded-3xl border p-5 space-y-4 transition-colors ${
                      analysis.isUrgent
                        ? 'border-[#00C8FF]/55'
                        : analysis.isCompleted
                          ? 'border-[#1D72FF]/50'
                          : 'border-[#1A2847]'
                    }`}
                    style={{ background: theme.gradient }}
                  >
                    {/* Top row: quiet unboxed metadata + action icons */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="font-medium text-[#9ADFFF]">{theme.emojiLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{deadlineText}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              analysis.isCompleted
                                ? 'text-[#00C8FF] font-semibold'
                                : analysis.isOverdue
                                  ? 'text-rose-300 font-semibold'
                                  : analysis.paceStatus === 'no_ritmo'
                                    ? 'text-sky-200 font-medium'
                                    : 'text-slate-200'
                            }
                          >
                            {analysis.paceLabel}
                          </span>
                        </p>
                        <h3 className="text-base font-bold text-white leading-snug truncate">
                          {g.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditGoal(g)}
                          aria-label={`Editar meta ${g.name}`}
                          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(g)}
                          aria-label={`Excluir meta ${g.name}`}
                          className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Core Progress Readout & Primary Action */}
                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-2xl font-extrabold text-white font-mono tabular-nums">
                            {formatWholeCurrency(g.currentAmount, currency, hideBalances)}
                          </span>
                          <span className="text-xs text-slate-300 font-mono tabular-nums">
                            de {formatWholeCurrency(g.targetAmount, currency, hideBalances)}
                          </span>
                        </div>
                      </div>

                      <span className="text-2xl font-extrabold font-mono tabular-nums text-[#00C8FF] shrink-0">
                        {analysis.progressPct}%
                      </span>
                    </div>

                    {/* Visual Progress Bar with milestone markers */}
                    <div
                      role="progressbar"
                      aria-label={`Progresso de ${g.name}`}
                      aria-valuenow={analysis.progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="relative h-3 w-full rounded-full bg-[#04070F]/85 border border-[#1A2847] overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${analysis.progressPct}%`,
                          background: analysis.isCompleted
                            ? 'linear-gradient(90deg, #1D72FF 0%, #60D5FF 100%)'
                            : `linear-gradient(90deg, #1D72FF 0%, ${theme.accent} 100%)`,
                        }}
                      />
                      {[25, 50, 75].map((mark) => (
                        <span
                          key={mark}
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-px bg-white/15"
                          style={{ left: `${mark}%` }}
                        />
                      ))}
                    </div>

                    {/* Detailed Metrics & Automated Per-Goal Tip */}
                    {showDetails && (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-3 divide-x divide-white/10 text-left">
                          <div className="pr-2.5">
                            <p className="text-[10px] text-slate-300">Guardado</p>
                            <p className="text-xs font-bold text-white font-mono tabular-nums mt-0.5 truncate">
                              {formatWholeCurrency(g.currentAmount, currency, hideBalances)}
                            </p>
                          </div>
                          <div className="px-2.5">
                            <p className="text-[10px] text-slate-300">Faltando</p>
                            <p className="text-xs font-bold text-white font-mono tabular-nums mt-0.5 truncate">
                              {formatWholeCurrency(analysis.remaining, currency, hideBalances)}
                            </p>
                          </div>
                          <div className="pl-2.5">
                            <p className="text-[10px] text-slate-300">
                              {analysis.isCompleted ? 'Status' : g.deadline ? 'Meta/mês' : 'Plano 12m'}
                            </p>
                            <p className="text-xs font-bold text-[#9ADFFF] font-mono tabular-nums mt-0.5 truncate">
                              {analysis.isCompleted
                                ? '100%'
                                : formatWholeCurrency(analysis.suggestedMonthly, currency, hideBalances)}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#04070F]/70 border border-white/10 px-3.5 py-2.5 flex items-start gap-2.5">
                          <Lightbulb
                            className="w-3.5 h-3.5 text-[#00C8FF] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-[11px] font-semibold text-white">{analysis.tipTitle}</p>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {analysis.tipBody}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action footer */}
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 font-mono tabular-nums">
                        {analysis.isCompleted ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#00C8FF]" aria-hidden="true" />
                            <span>Meta atingida</span>
                          </>
                        ) : analysis.estimatedMonthsAtSurplus ? (
                          <>
                            <Clock className="w-3.5 h-3.5 text-[#9ADFFF]" aria-hidden="true" />
                            <span>
                              No saldo atual: ~{analysis.estimatedMonthsAtSurplus}{' '}
                              {analysis.estimatedMonthsAtSurplus === 1 ? 'mês' : 'meses'}
                            </span>
                          </>
                        ) : (
                          <span>
                            Faltam {formatWholeCurrency(analysis.remaining, currency, hideBalances)}
                          </span>
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={() => onDepositGoal(g)}
                        className="px-4 py-2 rounded-xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {analysis.isCompleted ? 'Ajustar saldo' : '+ Aportar'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Quick-add templates shelf when user already has goals */}
          {goals.length > 0 && (
            <section className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-white">Modelos rápidos</h2>
                <span className="text-[11px] text-slate-400">Clique para pré-preencher</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {GOAL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onNewGoal(tpl)}
                    className="px-3 py-1.5 rounded-lg bg-[#060C1A] border border-[#1A2847] hover:border-[#1D72FF]/60 text-[11px] font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    + {tpl.name}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SUB-TAB 2: EMPRÉSTIMOS / PARCELAMENTOS */}
      {subTab === 'emprestimos' && (
        <div className="space-y-4">
          <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">Saldo pendente de dívidas e parcelas</p>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-rose-400 mt-1">
                {formatWholeCurrency(totalDebtRemaining, currency, hideBalances)}
              </p>
            </div>
            <span className="w-11 h-11 rounded-2xl bg-[#0E1E3D] border border-[#1A2847] text-[#00C8FF] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" aria-hidden="true" />
            </span>
          </div>

          {debtItems.length === 0 ? (
            <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-7 text-center space-y-3">
              <p className="text-sm font-bold text-white">Nenhum empréstimo ou parcelamento ativo</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                Quando você lança uma despesa parcelada ou na categoria Empréstimos, o progresso de quitação aparece aqui automaticamente.
              </p>
              <button
                type="button"
                onClick={onNewLoan}
                className="px-4 py-2 rounded-xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-xs font-semibold cursor-pointer"
              >
                + Adicionar empréstimo ou parcela
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {debtItems.map((d) => {
                const pct = d.total > 0 ? Math.min(100, Math.round((d.paid / d.total) * 100)) : 0;
                const left = Math.max(0, d.total - d.paid);
                return (
                  <div
                    key={d.id}
                    className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{d.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {d.count}/{d.totalCount} pagas
                          {d.due ? ` · ${d.due.includes('-') ? formatDateBR(d.due) : d.due}` : ''}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold font-mono text-rose-400 tabular-nums shrink-0">
                        {formatWholeCurrency(left, currency, hideBalances)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#04070F] border border-[#1A2847] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1D72FF] to-[#00C8FF] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-400">
                      <span>Pago: {formatWholeCurrency(d.paid, currency, hideBalances)} ({pct}%)</span>
                      <span>Total: {formatWholeCurrency(d.total, currency, hideBalances)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="rounded-2xl bg-[#0A1122] border border-[#1D72FF]/30 p-4 flex items-start gap-3">
            <Lightbulb className="w-5 h-5 text-[#00C8FF] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs text-slate-300 leading-relaxed">
              <p className="font-bold text-white">Estratégia rápida para sair do vermelho</p>
              <p>
                Priorize quitar primeiro a dívida com o <strong className="text-white">maior juro mensal</strong> ou a <strong className="text-white">menor parcela total</strong> para liberar alívio imediato no seu orçamento.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: TRAJETÓRIA */}
      {subTab === 'trajetoria' && (
        <div className="space-y-4">
          <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-slate-400">Projeção patrimonial (8% a.a.) · Horizonte de 30 anos</p>
                <p className="text-2xl font-extrabold font-mono text-[#00C8FF] tabular-nums mt-0.5">
                  {formatWholeCurrency(projection.y30, currency, hideBalances)}
                </p>
              </div>
            </div>

            <svg viewBox="0 0 320 120" className="w-full h-32" aria-label="Curva de projeção patrimonial">
              <defs>
                <linearGradient id="traj-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00C8FF" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#1D72FF" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M 10 105 C 95 98, 200 72, 308 16 L 308 110 L 10 110 Z" fill="url(#traj-fill)" />
              <path
                d="M 10 105 C 95 98, 200 72, 308 16"
                fill="none"
                stroke="#00C8FF"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="10" cy="105" r="4" fill="#1D72FF" stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="110" cy="91" r="4" fill="#060B16" stroke="#00C8FF" strokeWidth="2.5" />
              <circle cx="215" cy="60" r="4" fill="#060B16" stroke="#00C8FF" strokeWidth="2.5" />
              <circle cx="308" cy="16" r="5" fill="#1D72FF" stroke="#FFFFFF" strokeWidth="2" />
            </svg>

            <div className="grid grid-cols-3 divide-x divide-[#1A2847] pt-2 border-t border-[#1A2847]">
              {[
                { label: 'Em 3 anos', val: projection.y3 },
                { label: 'Em 10 anos', val: projection.y10 },
                { label: 'Em 20 anos', val: projection.y20 },
              ].map((item, idx) => (
                <div
                  key={item.label}
                  className={idx === 0 ? 'pr-3 text-center' : idx === 2 ? 'pl-3 text-center' : 'px-3 text-center'}
                >
                  <p className="text-[10px] text-slate-400">{item.label}</p>
                  <p className="text-xs font-extrabold font-mono text-white tabular-nums mt-0.5 truncate">
                    {formatWholeCurrency(item.val, currency, hideBalances)}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              Simulação usando aporte estimado de{' '}
              <strong className="text-white font-mono tabular-nums">
                {formatWholeCurrency(projection.monthly, currency, hideBalances)}/mês
              </strong>
              . Valores são apenas projeções educativas.
            </p>
          </div>

          <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 flex flex-col items-center space-y-2">
            <ScoreGauge score={score} size={220} />
            <button
              type="button"
              onClick={onStartOnboarding}
              className="px-4 py-2 rounded-xl bg-[#131F3A] hover:bg-[#1C2E54] text-xs font-semibold text-[#00C8FF] cursor-pointer"
            >
              Refazer diagnóstico financeiro
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
