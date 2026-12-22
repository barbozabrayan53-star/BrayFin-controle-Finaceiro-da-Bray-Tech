import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronRight,
  Clock,
  Lightbulb,
  PiggyBank,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  Budget,
  CurrencyCode,
  RecurringBill,
  Transaction,
  UserProfile,
} from '../../types';
import type { MonthlySummary } from '../../lib/finance';
import { getCategoryMeta, GROUP_COLORS, type BudgetGroup } from '../../lib/categoryMeta';
import { formatCurrency, formatWholeCurrency, getTodayISO } from '../../lib/format';

type BudgetSubMode = 'calendario' | 'orcamento' | 'previsao';

interface MonthlyBudgetViewProps {
  profile: UserProfile;
  budgets: Budget[];
  transactions: Transaction[];
  bills: RecurringBill[];
  summary: MonthlySummary;
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
  onNewBudget: () => void;
  onEditBudget: (b: Budget) => void;
  onNewBill: (type?: 'receita' | 'despesa') => void;
  onSettleBill: (b: RecurringBill) => void;
  onCopyPreviousMonth: () => void;
}

export function MonthlyBudgetView({
  profile,
  budgets,
  transactions,
  bills,
  summary,
  monthKey,
  currency,
  hideBalances,
  onNewBudget,
  onEditBudget,
  onNewBill,
  onSettleBill,
  onCopyPreviousMonth,
}: MonthlyBudgetViewProps) {
  const [mode, setMode] = useState<BudgetSubMode>('orcamento');
  const [planView, setPlanView] = useState<'planejado' | 'realizado'>('planejado');
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const t = getTodayISO();
    return t.startsWith(monthKey) ? Number(t.slice(8, 10)) : 1;
  });

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.month === monthKey),
    [budgets, monthKey]
  );

  const monthTx = useMemo(
    () => transactions.filter((t) => t.date.startsWith(monthKey)),
    [transactions, monthKey]
  );

  const incomeBills = useMemo(
    () => bills.filter((b) => b.active && b.type === 'receita'),
    [bills]
  );

  const expenseBills = useMemo(
    () => bills.filter((b) => b.active && b.type === 'despesa'),
    [bills]
  );

  // Planned income vs realized income
  const plannedIncome =
    incomeBills.reduce((s, b) => s + b.amount, 0) ||
    profile.monthlyIncomeGoal ||
    summary.monthIncome;
  const activeIncome = planView === 'planejado' ? plannedIncome : summary.monthIncome;

  // Group expenses (either planned budgets or realized expenses)
  const groupRows = useMemo(() => {
    const spentByCat = new Map<string, number>();
    for (const tx of monthTx) {
      if (tx.type === 'despesa' && tx.status === 'pago') {
        spentByCat.set(tx.category, (spentByCat.get(tx.category) || 0) + tx.amount);
      }
    }

    const budgetByCat = new Map<string, Budget>();
    for (const b of monthBudgets) {
      budgetByCat.set(b.category, b);
    }

    const map = new Map<
      BudgetGroup,
      { group: BudgetGroup; color: string; planned: number; spent: number; primaryBudget?: Budget; primaryCategory: string }
    >();

    const allCats = new Set<string>([...budgetByCat.keys(), ...spentByCat.keys()]);
    for (const cat of allCats) {
      const meta = getCategoryMeta(cat);
      const b = budgetByCat.get(cat);
      const spent = spentByCat.get(cat) || 0;
      const cur = map.get(meta.group) || {
        group: meta.group,
        color: GROUP_COLORS[meta.group],
        planned: 0,
        spent: 0,
        primaryBudget: b,
        primaryCategory: cat,
      };
      cur.planned += b?.limitAmount || 0;
      cur.spent += spent;
      if (!cur.primaryBudget && b) cur.primaryBudget = b;
      map.set(meta.group, cur);
    }

    return Array.from(map.values()).sort((a, b) => {
      const av = planView === 'planejado' ? a.planned || a.spent : a.spent;
      const bv = planView === 'planejado' ? b.planned || b.spent : b.spent;
      return bv - av;
    });
  }, [monthBudgets, monthTx, planView]);

  const totalPlannedExpense = monthBudgets.reduce((s, b) => s + b.limitAmount, 0);
  const activeExpense =
    planView === 'planejado' ? totalPlannedExpense || summary.monthExpense : summary.monthExpense;
  const activeSavings = Math.round((activeIncome - activeExpense) * 100) / 100;
  const savingsPct =
    activeIncome > 0 ? Math.max(-100, Math.min(100, Math.round((activeSavings / activeIncome) * 100))) : 0;
  const expensePct = activeIncome > 0 ? Math.min(100, Math.max(0, 100 - Math.max(0, savingsPct))) : 0;

  // Daily safe-to-spend guidance
  const [yearNum, monthNum] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const today = getTodayISO();
  const isCurrentMonth = today.startsWith(monthKey);
  const daysRemaining = isCurrentMonth ? Math.max(1, daysInMonth - Number(today.slice(8, 10)) + 1) : daysInMonth;
  const remainingCash = Math.max(0, activeIncome - summary.monthExpense - summary.pendingExpense);
  const dailySafeSpend = remainingCash / daysRemaining;

  const overBudgetGroups = groupRows.filter((g) => g.planned > 0 && g.spent > g.planned);

  // Donut segments SVG
  const donutSegments = useMemo(() => {
    const r = 68;
    const c = 2 * Math.PI * r;
    const parts = [
      ...groupRows
        .map((g) => ({
          label: g.group,
          color: g.color,
          value: Math.max(0, planView === 'planejado' ? g.planned || g.spent : g.spent),
        }))
        .filter((p) => p.value > 0),
    ];
    if (activeSavings > 0) {
      parts.push({ label: 'Poupança', color: '#22C55E', value: activeSavings });
    }
    const total = parts.reduce((s, p) => s + p.value, 0);
    if (total <= 0) return [];

    let acc = 0;
    return parts.map((p) => {
      const len = (p.value / total) * c;
      const offset = -acc;
      acc += len;
      return { ...p, strokeDasharray: `${Math.max(2, len - 2)} ${c}`, strokeDashoffset: offset, r };
    });
  }, [groupRows, activeSavings, planView]);

  // Calendar grid (1..daysInMonth)
  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(yearNum, monthNum - 1, 1).getDay(); // 0=Sun
    const blanks = Array.from({ length: firstWeekday }, () => null);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    return [...blanks, ...days];
  }, [yearNum, monthNum, daysInMonth]);

  const dayEvents = useMemo(() => {
    const map = new Map<number, { tx: Transaction[]; bills: RecurringBill[] }>();
    for (const tx of monthTx) {
      const d = Number(tx.date.slice(8, 10));
      const cur = map.get(d) || { tx: [], bills: [] };
      cur.tx.push(tx);
      map.set(d, cur);
    }
    for (const b of bills.filter((x) => x.active)) {
      const d = Math.min(daysInMonth, b.dueDay);
      const cur = map.get(d) || { tx: [], bills: [] };
      cur.bills.push(b);
      map.set(d, cur);
    }
    return map;
  }, [monthTx, bills, daysInMonth]);

  // End-of-month forecast ("Previsão")
  const forecast = useMemo(() => {
    const unsettledIncomeBills = incomeBills
      .filter((b) => b.lastSettledMonth !== monthKey)
      .reduce((s, b) => s + b.amount, 0);
    const unsettledExpenseBills = expenseBills
      .filter((b) => b.lastSettledMonth !== monthKey)
      .reduce((s, b) => s + b.amount, 0);

    const expectedTotalIncome = summary.monthIncome + summary.pendingIncome + unsettledIncomeBills;
    const expectedTotalExpense = summary.monthExpense + summary.pendingExpense + unsettledExpenseBills;
    const projectedNet = Math.round((expectedTotalIncome - expectedTotalExpense) * 100) / 100;
    const projectedBalance = Math.round((summary.totalBalance + summary.pendingIncome + unsettledIncomeBills - summary.pendingExpense - unsettledExpenseBills) * 100) / 100;

    return {
      unsettledIncomeBills,
      unsettledExpenseBills,
      expectedTotalIncome,
      expectedTotalExpense,
      projectedNet,
      projectedBalance,
    };
  }, [incomeBills, expenseBills, monthKey, summary]);

  const safeSelectedDay = Math.max(1, Math.min(selectedDay, daysInMonth));
  const selectedDayInfo = dayEvents.get(safeSelectedDay) || { tx: [], bills: [] };

  return (
    <div className="space-y-4 pb-6">
      {/* Segmented header matching IMG_3613 */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0A1122] border border-[#1A2847]">
        {(
          [
            { id: 'calendario', label: 'Calendário', icon: CalendarIcon },
            { id: 'orcamento', label: 'Orçamento', icon: Wallet },
            { id: 'previsao', label: 'Previsão', icon: TrendingUp },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                active ? 'bg-[#1D72FF] text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* MODE 1: ORÇAMENTO */}
      {mode === 'orcamento' && (
        <div className="space-y-4">
          {/* Donut summary card */}
          <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-5">
            <div className="flex justify-center">
              <div className="inline-flex p-1 rounded-full bg-[#04070F] border border-[#1A2847]">
                <button
                  type="button"
                  onClick={() => setPlanView('planejado')}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    planView === 'planejado' ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Planejado
                </button>
                <button
                  type="button"
                  onClick={() => setPlanView('realizado')}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    planView === 'realizado' ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
                  }`}
                >
                  <PiggyBank className="w-3.5 h-3.5" />
                  Realizado
                </button>
              </div>
            </div>

            {/* Multi-segment Donut Chart */}
            <div className="flex justify-center">
              <div className="relative w-[176px] h-[176px] flex items-center justify-center">
                <svg viewBox="0 0 176 176" className="w-full h-full -rotate-90">
                  <circle cx="88" cy="88" r="68" fill="none" stroke="#131F3A" strokeWidth="18" />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.label}
                      cx="88"
                      cy="88"
                      r={seg.r}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={seg.strokeDasharray}
                      strokeDashoffset={seg.strokeDashoffset}
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                  <span
                    className={`text-3xl font-extrabold font-mono tabular-nums ${
                      savingsPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {savingsPct}%
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5">
                    {savingsPct >= 0 ? 'de poupança' : 'acima da renda'}
                  </span>
                </div>
              </div>
            </div>

            {/* Expenses vs Savings boxes */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#04070F] border border-[#1A2847] p-3.5">
                <p className="text-[11px] text-slate-400">Despesas ({expensePct}%)</p>
                <p className="text-lg font-extrabold text-rose-400 font-mono tabular-nums mt-0.5">
                  {formatWholeCurrency(activeExpense, currency, hideBalances)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#04070F] border border-[#1A2847] p-3.5">
                <p className="text-[11px] text-slate-400">
                  Poupança ({Math.max(0, savingsPct)}%)
                </p>
                <p
                  className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${
                    activeSavings >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatWholeCurrency(activeSavings, currency, hideBalances)}
                </p>
              </div>
            </div>

            {/* Horizontal split bar */}
            <div className="h-2.5 w-full rounded-full bg-[#131F3A] overflow-hidden flex">
              <div className="h-full bg-rose-500 transition-all" style={{ width: `${expensePct}%` }} />
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${Math.max(0, 100 - expensePct)}%` }}
              />
            </div>
          </section>

          {/* Smart Help & Support Banner */}
          <section
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              overBudgetGroups.length > 0
                ? 'bg-amber-500/10 border-amber-500/35'
                : 'bg-[#1D72FF]/10 border-[#1D72FF]/35'
            }`}
          >
            {overBudgetGroups.length > 0 ? (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <Lightbulb className="w-5 h-5 text-[#00C8FF] shrink-0 mt-0.5" />
            )}
            <div className="text-xs text-slate-200 leading-relaxed space-y-1">
              {overBudgetGroups.length > 0 ? (
                <>
                  <p className="font-bold text-white">
                    Atenção em {overBudgetGroups.map((g) => g.group).join(', ')}
                  </p>
                  <p className="text-slate-300">
                    Você ultrapassou o limite planejado. Tente compensar reduzindo gastos não essenciais nos próximos{' '}
                    <strong className="text-white">{daysRemaining} dias</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-white">
                    Teto diário recomendado:{' '}
                    <span className="text-[#00C8FF] font-mono">
                      {formatWholeCurrency(dailySafeSpend, currency, hideBalances)}/dia
                    </span>
                  </p>
                  <p className="text-slate-300">
                    Respeitando esse valor pelos próximos {daysRemaining} dias, você fecha o mês no azul sem sustos.
                  </p>
                </>
              )}
            </div>
          </section>

          {/* Receitas fixas */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-white">Receitas</h2>
              <span className="text-xs font-mono font-bold text-emerald-400 tabular-nums">
                {formatWholeCurrency(activeIncome, currency, hideBalances)}
              </span>
            </div>

            <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl divide-y divide-[#1A2847]/80 overflow-hidden">
              {incomeBills.map((bill) => (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => onSettleBill(bill)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#0F182E] transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{bill.title}</p>
                      <p className="text-[11px] text-slate-400">
                        Todo mês, dia {String(bill.dueDay).padStart(2, '0')}
                        {bill.lastSettledMonth === monthKey ? ' · Recebido' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold font-mono text-emerald-400 tabular-nums">
                      {formatWholeCurrency(bill.amount, currency, hideBalances)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </div>
                </button>
              ))}

              <button
                type="button"
                onClick={() => onNewBill('receita')}
                className="w-full px-4 py-3 flex items-center justify-center gap-1.5 text-xs font-bold text-[#00C8FF] hover:bg-[#0F182E] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar receita fixa
              </button>
            </div>
          </section>

          {/* Despesas por grupo */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-white">Despesas por grupo</h2>
              <div className="flex items-center gap-2">
                {monthBudgets.length === 0 && (
                  <button
                    type="button"
                    onClick={onCopyPreviousMonth}
                    className="text-[11px] font-medium text-slate-400 hover:text-white cursor-pointer"
                  >
                    Copiar mês anterior
                  </button>
                )}
                <button
                  type="button"
                  onClick={onNewBudget}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#00C8FF] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Limite
                </button>
              </div>
            </div>

            {groupRows.length === 0 ? (
              <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-6 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  Defina limites por categoria para receber alertas antes de estourar o orçamento.
                </p>
                <button
                  type="button"
                  onClick={onNewBudget}
                  className="px-4 py-2 rounded-xl bg-[#1D72FF] text-white text-xs font-bold cursor-pointer"
                >
                  + Criar primeiro envelope
                </button>
              </div>
            ) : (
              <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl divide-y divide-[#1A2847]/80 overflow-hidden">
                {groupRows.map((g) => {
                  const meta = getCategoryMeta(g.primaryCategory);
                  const Icon = meta.icon;
                  const target = g.planned || g.spent;
                  const pct = target > 0 ? Math.min(100, Math.round((g.spent / target) * 100)) : 0;
                  const over = g.planned > 0 && g.spent > g.planned;

                  return (
                    <button
                      key={g.group}
                      type="button"
                      onClick={() => (g.primaryBudget ? onEditBudget(g.primaryBudget) : onNewBudget())}
                      className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-[#0F182E] transition-colors cursor-pointer text-left"
                    >
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: g.color }}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white truncate">{g.group}</span>
                          <span
                            className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                              over ? 'text-rose-400' : 'text-slate-100'
                            }`}
                          >
                            {formatWholeCurrency(planView === 'planejado' ? target : g.spent, currency, hideBalances)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#131F3A] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: over ? '#F43F5E' : g.color,
                            }}
                          />
                        </div>
                        <p className="text-[10px] font-mono text-slate-400">
                          {g.planned > 0
                            ? `${formatWholeCurrency(g.spent, currency, hideBalances)} de ${formatWholeCurrency(g.planned, currency, hideBalances)} (${pct}%)`
                            : `Gasto: ${formatWholeCurrency(g.spent, currency, hideBalances)} · sem limite`}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODE 2: CALENDÁRIO */}
      {mode === 'calendario' && (
        <div className="space-y-4">
          <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-4 space-y-3">
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                <span key={`${d}-${i}`}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((day, idx) => {
                if (day === null) return <div key={`b-${idx}`} />;
                const ev = dayEvents.get(day);
                const hasInc = ev?.tx.some((t) => t.type === 'receita') || ev?.bills.some((b) => b.type === 'receita');
                const hasExp = ev?.tx.some((t) => t.type === 'despesa');
                const hasBill = ev?.bills.some((b) => b.type === 'despesa' && b.lastSettledMonth !== monthKey);
                const selected = safeSelectedDay === day;

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`h-11 rounded-xl flex flex-col items-center justify-center gap-1 border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#1D72FF] border-[#00C8FF] text-white'
                        : 'bg-[#04070F] border-[#1A2847]/70 text-slate-200 hover:border-[#2C477C]'
                    }`}
                  >
                    <span>{day}</span>
                    <span className="flex items-center gap-0.5 h-1.5">
                      {hasInc && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                      {hasExp && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
                      {hasBill && <span className="w-1.5 h-1.5 rounded-full bg-[#00C8FF]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-center gap-4 pt-2 text-[10px] text-slate-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Receita</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> Despesa</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#00C8FF]" /> Vencimento</span>
            </div>
          </section>

          <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Dia {String(safeSelectedDay).padStart(2, '0')}
            </h3>
            {selectedDayInfo.tx.length === 0 && selectedDayInfo.bills.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                Nenhum lançamento ou vencimento neste dia.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayInfo.bills.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#04070F] border border-[#1D72FF]/30"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{b.title}</p>
                      <p className="text-[10px] text-[#00C8FF]">Conta fixa · {b.category}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSettleBill(b)}
                      className="text-xs font-bold font-mono text-white bg-[#1D72FF] px-2.5 py-1 rounded-lg cursor-pointer shrink-0"
                    >
                      {formatCurrency(b.amount, currency, hideBalances)}
                    </button>
                  </div>
                ))}
                {selectedDayInfo.tx.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#04070F] border border-[#1A2847]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{t.description}</p>
                      <p className="text-[10px] text-slate-400">{t.category}</p>
                    </div>
                    <span
                      className={`text-xs font-bold font-mono shrink-0 ${
                        t.type === 'receita' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.type === 'receita' ? '+' : '−'} {formatCurrency(t.amount, currency, hideBalances)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODE 3: PREVISÃO */}
      {mode === 'previsao' && (
        <div className="space-y-4">
          <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs text-slate-400">Saldo previsto no fim do mês</p>
              <p
                className={`text-4xl font-extrabold font-mono tabular-nums ${
                  forecast.projectedBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatWholeCurrency(forecast.projectedBalance, currency, hideBalances)}
              </p>
              <p className="text-xs text-slate-400">
                Resultado do mês:{' '}
                <strong
                  className={forecast.projectedNet >= 0 ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}
                >
                  {forecast.projectedNet >= 0 ? '+' : ''}
                  {formatWholeCurrency(forecast.projectedNet, currency, hideBalances)}
                </strong>
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#1A2847]">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Receitas previstas no mês</span>
                <span className="font-mono font-bold text-emerald-400">
                  {formatCurrency(forecast.expectedTotalIncome, currency, hideBalances)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Despesas pagas + pendentes</span>
                <span className="font-mono font-bold text-rose-400">
                  {formatCurrency(forecast.expectedTotalExpense, currency, hideBalances)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Contas fixas ainda a pagar</span>
                <span className="font-mono font-bold text-amber-400">
                  {formatCurrency(forecast.unsettledExpenseBills, currency, hideBalances)}
                </span>
              </div>
            </div>
          </section>

          <section
            className={`rounded-3xl border p-5 space-y-2 ${
              forecast.projectedNet >= 0
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-rose-500/10 border-rose-500/30'
            }`}
          >
            <p className="text-sm font-bold text-white">
              {forecast.projectedNet >= 0
                ? 'Previsão positiva para este mês!'
                : 'Alerta: risco de fechar o mês no vermelho'}
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              {forecast.projectedNet >= 0
                ? `Se você mantiver suas contas previstas, poderá guardar cerca de ${formatWholeCurrency(forecast.projectedNet, currency, hideBalances)} para sua reserva ou objetivo.`
                : 'Pause compras por impulso, revise assinaturas que você quase não usa e renegocie ou adie gastos variáveis até equilibrar suas entradas.'}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
