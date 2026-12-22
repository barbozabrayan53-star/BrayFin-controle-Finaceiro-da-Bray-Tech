import { useMemo, useState } from 'react';
import { ChevronRight, Cloud, Eye, EyeOff, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import type { AccountType, CurrencyCode, FinancialAccount, FinancialGoal, Transaction } from '../../types';
import type { AccountWithBalance } from '../../lib/finance';
import { formatCurrency, formatWholeCurrency, getTodayISO, shiftMonthKey } from '../../lib/format';
import { summarizeSavingsGoals } from '../../lib/savingsGoals';
import { BankCard } from '../BankCard';

type TimeRange = '1m' | 'ytd' | '1a' | 'tudo';

interface WealthViewProps {
  accounts: AccountWithBalance[];
  transactions: Transaction[];
  goals: FinancialGoal[];
  currency: CurrencyCode;
  hideBalances: boolean;
  isSignedIn: boolean;
  onLogin: () => void;
  onToggleHideBalances: () => void;
  onNewAccount: (defaultType?: AccountType) => void;
  onEditAccount: (acc: FinancialAccount) => void;
  onNewTransaction: (type?: 'receita' | 'despesa') => void;
  onOpenGoals: () => void;
}

export function WealthView({
  accounts,
  transactions,
  goals,
  currency,
  hideBalances,
  isSignedIn,
  onLogin,
  onToggleHideBalances,
  onNewAccount,
  onEditAccount,
  onNewTransaction,
  onOpenGoals,
}: WealthViewProps) {
  const [range, setRange] = useState<TimeRange>('1a');
  const [splitMode, setSplitMode] = useState<'categoria' | 'conta'>('categoria');
  const goalsSummary = useMemo(() => summarizeSavingsGoals(goals, getTodayISO()), [goals]);

  const nonCardAccounts = useMemo(() => accounts.filter((a) => a.type !== 'cartao'), [accounts]);
  const cardAccounts = useMemo(() => accounts.filter((a) => a.type === 'cartao'), [accounts]);

  const dailyAccounts = useMemo(
    () => nonCardAccounts.filter((a) => a.type === 'corrente' || a.type === 'carteira'),
    [nonCardAccounts]
  );
  const reserveAccounts = useMemo(
    () => nonCardAccounts.filter((a) => a.type === 'poupanca' || a.type === 'investimento'),
    [nonCardAccounts]
  );

  const totalAssets = useMemo(
    () => nonCardAccounts.reduce((s, a) => s + a.currentBalance, 0),
    [nonCardAccounts]
  );
  const totalCardDebt = useMemo(
    () => cardAccounts.reduce((s, a) => s + Math.max(0, -a.currentBalance), 0),
    [cardAccounts]
  );
  const netWorth = Math.round((totalAssets - totalCardDebt) * 100) / 100;

  const dailyTotal = dailyAccounts.reduce((s, a) => s + a.currentBalance, 0);
  const savingsTotal = reserveAccounts
    .filter((a) => a.type === 'poupanca')
    .reduce((s, a) => s + a.currentBalance, 0);
  const investTotal = reserveAccounts
    .filter((a) => a.type === 'investimento')
    .reduce((s, a) => s + a.currentBalance, 0);
  const reserveTotal = savingsTotal + investTotal;

  // Compute historical wealth evolution curve from initial balances + paid transactions
  const evolution = useMemo(() => {
    const today = getTodayISO();
    const curMonth = today.slice(0, 7);
    const months =
      range === '1m' ? 2 : range === 'ytd' ? Math.max(2, Number(today.slice(5, 7))) : range === '1a' ? 12 : 18;

    const monthKeys: string[] = [];
    for (let i = months - 1; i >= 0; i--) {
      monthKeys.push(shiftMonthKey(curMonth, -i));
    }

    const paidTx = transactions.filter((t) => t.status === 'pago' && t.type !== 'transferencia');
    const netByMonth = new Map<string, number>();
    for (const tx of paidTx) {
      const mk = tx.date.slice(0, 7);
      const delta = tx.type === 'receita' ? tx.amount : -tx.amount;
      netByMonth.set(mk, (netByMonth.get(mk) || 0) + delta);
    }

    // Back-calculate ending balance for each month relative to today's netWorth
    const series: { label: string; value: number }[] = new Array(monthKeys.length);
    let running = netWorth;
    for (let i = monthKeys.length - 1; i >= 0; i--) {
      const mk = monthKeys[i];
      series[i] = {
        label: `${mk.slice(5, 7)}/${mk.slice(2, 4)}`,
        value: Math.round(running * 100) / 100,
      };
      running -= netByMonth.get(mk) || 0;
    }

    const startVal = series[0]?.value ?? netWorth;
    const delta = Math.round((netWorth - startVal) * 100) / 100;
    const pct = Math.abs(startVal) > 1 ? Math.round((delta / Math.abs(startVal)) * 100) : delta > 0 ? 100 : 0;

    return { series, startVal, delta, pct };
  }, [transactions, netWorth, range]);

  // SVG chart coordinates
  const chart = useMemo(() => {
    const w = 340;
    const h = 132;
    const padX = 8;
    const padY = 14;
    const vals = evolution.series.map((p) => p.value);
    const min = Math.min(...vals, 0);
    const max = Math.max(...vals, min + 100);
    const span = max - min || 1;
    const pts = evolution.series.map((p, idx) => {
      const x =
        evolution.series.length === 1
          ? w / 2
          : padX + (idx / (evolution.series.length - 1)) * (w - padX * 2);
      const y = h - padY - ((p.value - min) / span) * (h - padY * 2);
      return { x, y, ...p };
    });
    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;
    return { w, h, pts, lineD, areaD };
  }, [evolution]);

  const splitBlocks = useMemo(() => {
    if (splitMode === 'categoria') {
      const groups = [
        { label: 'Poupança', value: Math.max(0, savingsTotal), gradient: 'from-emerald-500/80 to-emerald-900/90' },
        { label: 'Investimentos', value: Math.max(0, investTotal), gradient: 'from-indigo-500/80 to-violet-950/90' },
        { label: 'Dia a dia', value: Math.max(0, dailyTotal), gradient: 'from-[#1D72FF]/85 to-slate-900/90' },
      ].filter((g) => g.value > 0);
      const total = groups.reduce((s, g) => s + g.value, 0);
      return groups.map((g) => ({
        ...g,
        pct: total > 0 ? Math.round((g.value / total) * 100) : 0,
      }));
    }

    const items = nonCardAccounts
      .filter((a) => a.currentBalance > 0)
      .sort((a, b) => b.currentBalance - a.currentBalance)
      .slice(0, 4);
    const total = items.reduce((s, a) => s + a.currentBalance, 0);
    return items.map((a, idx) => ({
      label: a.name,
      value: a.currentBalance,
      pct: total > 0 ? Math.round((a.currentBalance / total) * 100) : 0,
      gradient:
        idx === 0
          ? 'from-[#1D72FF]/85 to-[#06183D]'
          : idx === 1
            ? 'from-[#00C8FF]/70 to-[#0B2B4B]'
            : idx === 2
              ? 'from-emerald-500/75 to-emerald-950'
              : 'from-violet-500/75 to-slate-950',
    }));
  }, [splitMode, savingsTotal, investTotal, dailyTotal, nonCardAccounts]);

  return (
    <div className="space-y-4 pb-6">
      {!isSignedIn && (
        <button
          type="button"
          onClick={onLogin}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#1D72FF]/15 border border-[#1D72FF]/40 text-left hover:bg-[#1D72FF]/20 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 text-xs text-slate-100">
            <Cloud className="w-4 h-4 text-[#00C8FF] shrink-0" />
            <span>Entre com Google para salvar tudo na nuvem</span>
          </span>
          <span className="text-xs font-bold text-[#00C8FF] shrink-0">Entrar</span>
        </button>
      )}

      {/* Hero: Patrimônio Total (matching IMG_3611 style in electric blue & deep navy) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2A5C] via-[#0B1938] to-[#060B16] border border-[#1D72FF]/40 p-5 text-center space-y-4 shadow-xl shadow-black/40">
        <div
          className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-60 h-40 rounded-full bg-[#00C8FF]/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative space-y-1">
          <p className="text-[11px] font-bold tracking-widest uppercase text-[#9ADFFF]">
            Seu patrimônio
          </p>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onToggleHideBalances}
              aria-label={hideBalances ? 'Mostrar valores' : 'Ocultar valores'}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
            >
              {hideBalances ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
            <p className="text-4xl font-extrabold text-white font-mono tabular-nums tracking-tight">
              {formatWholeCurrency(netWorth, currency, hideBalances)}
            </p>
          </div>
          {totalCardDebt > 0 && (
            <p className="text-[11px] text-rose-300 font-mono">
              − {formatCurrency(totalCardDebt, currency, hideBalances)} em faturas abertas
            </p>
          )}
        </div>

        {/* Timeframe Switch */}
        <div className="relative inline-flex items-center gap-1 p-1 rounded-full bg-black/35 border border-white/10">
          {(
            [
              { id: '1m', label: '1 mês' },
              { id: 'ytd', label: 'YTD' },
              { id: '1a', label: '1 ano' },
              { id: 'tudo', label: 'Tudo' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                range === opt.id
                  ? 'bg-white text-[#04070F] shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Evolução do patrimônio */}
      <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-400">Evolução do patrimônio</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xl font-extrabold text-white font-mono tabular-nums">
                {evolution.delta >= 0 ? '+' : ''}
                {formatWholeCurrency(evolution.delta, currency, hideBalances)}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                  evolution.delta >= 0
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-rose-500/15 text-rose-400'
                }`}
              >
                {evolution.delta >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {evolution.delta >= 0 ? '+' : ''}
                {evolution.pct}%
              </span>
            </div>
          </div>
          <span className="text-[10px] font-mono text-slate-500 mt-1">
            {evolution.series[0]?.label} → hoje
          </span>
        </div>

        <svg viewBox={`0 0 ${chart.w} ${chart.h}`} className="w-full h-36 overflow-visible">
          <defs>
            <linearGradient id="wealth-area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00C8FF" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#1D72FF" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d={chart.areaD} fill="url(#wealth-area-grad)" />
          <path
            d={chart.lineD}
            fill="none"
            stroke="#00C8FF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {chart.pts.length > 0 && (
            <circle
              cx={chart.pts[chart.pts.length - 1].x}
              cy={chart.pts[chart.pts.length - 1].y}
              r="4.5"
              fill="#1D72FF"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          )}
        </svg>

        <div className="flex justify-between text-[10px] font-mono text-slate-500 px-1">
          <span>{evolution.series[0]?.label}</span>
          {evolution.series.length > 2 && (
            <span>{evolution.series[Math.floor(evolution.series.length / 2)]?.label}</span>
          )}
          <span>{evolution.series[evolution.series.length - 1]?.label}</span>
        </div>
      </section>

      {/* Distribuição (Categoria / Conta) */}
      <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Distribuição</h2>
          <div className="inline-flex p-0.5 rounded-xl bg-[#04070F] border border-[#1A2847]">
            <button
              type="button"
              onClick={() => setSplitMode('categoria')}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                splitMode === 'categoria' ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
              }`}
            >
              Categoria
            </button>
            <button
              type="button"
              onClick={() => setSplitMode('conta')}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                splitMode === 'conta' ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
              }`}
            >
              Conta
            </button>
          </div>
        </div>

        {splitBlocks.length === 0 ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-xs text-slate-400">
              Cadastre suas contas ou registre sua primeira entrada para visualizar seu patrimônio.
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => onNewAccount('corrente')}
                className="px-3.5 py-2 rounded-xl bg-[#1D72FF] text-white text-xs font-semibold cursor-pointer"
              >
                + Nova conta
              </button>
              <button
                type="button"
                onClick={() => onNewTransaction('receita')}
                className="px-3.5 py-2 rounded-xl bg-[#131F3A] text-[#00C8FF] text-xs font-semibold cursor-pointer"
              >
                + Receita
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 min-h-[124px]">
            {splitBlocks.map((b) => (
              <div
                key={b.label}
                className={`rounded-2xl bg-gradient-to-br ${b.gradient} border border-white/10 p-3.5 flex flex-col items-center justify-center text-center min-w-[78px]`}
                style={{ flexGrow: Math.max(12, b.pct) }}
              >
                <p className="text-sm sm:text-base font-extrabold text-white font-mono tabular-nums leading-tight">
                  {formatWholeCurrency(b.value, currency, hideBalances)}
                </p>
                <p className="text-[11px] text-white/85 font-medium mt-1 truncate max-w-full">
                  {b.label}
                </p>
                <p className="text-[10px] font-mono text-white/70">{b.pct}%</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dinheiro do dia a dia */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-bold text-white">Dinheiro do dia a dia</h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {formatWholeCurrency(dailyTotal, currency, hideBalances)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNewAccount('corrente')}
            aria-label="Adicionar conta do dia a dia"
            className="w-7 h-7 rounded-full bg-[#1D72FF]/20 border border-[#1D72FF]/40 text-[#00C8FF] flex items-center justify-center hover:bg-[#1D72FF]/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {dailyAccounts.map((acc) => (
            <BankCard
              key={acc.id}
              account={acc}
              currency={currency}
              hideBalances={hideBalances}
              onClick={() => onEditAccount(acc)}
            />
          ))}
          <button
            type="button"
            onClick={() => onNewAccount('corrente')}
            className="h-[112px] rounded-2xl border border-dashed border-[#2C477C] bg-[#0A1122]/60 hover:bg-[#0F182E] flex flex-col items-center justify-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-[#131F3A] text-[#00C8FF] flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold">Adicionar conta</span>
          </button>
        </div>
      </section>

      {/* Poupança & Investimentos */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-bold text-white">Poupança & Investimentos</h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {formatWholeCurrency(reserveTotal, currency, hideBalances)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNewAccount('poupanca')}
            aria-label="Adicionar reserva ou investimento"
            className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center hover:bg-emerald-500/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {reserveAccounts.map((acc) => (
            <BankCard
              key={acc.id}
              account={acc}
              currency={currency}
              hideBalances={hideBalances}
              onClick={() => onEditAccount(acc)}
            />
          ))}
          <button
            type="button"
            onClick={() => onNewAccount('investimento')}
            className="h-[112px] rounded-2xl border border-dashed border-[#2C477C] bg-[#0A1122]/60 hover:bg-[#0F182E] flex flex-col items-center justify-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold">Nova reserva</span>
          </button>
        </div>
      </section>

      {/* Cartões de crédito */}
      {cardAccounts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-white">Cartões de crédito</h2>
            <button
              type="button"
              onClick={() => onNewAccount('cartao')}
              className="text-xs text-[#00C8FF] font-semibold cursor-pointer"
            >
              + Cartão
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {cardAccounts.map((acc) => (
              <BankCard
                key={acc.id}
                account={acc}
                currency={currency}
                hideBalances={hideBalances}
                onClick={() => onEditAccount(acc)}
              />
            ))}
          </div>
        </section>
      )}
      {/* Metas de economia (compact preview linking to Objetivos) */}
      <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">Metas de economia</h2>
            <p className="text-xs text-slate-400">
              {goals.length === 0
                ? 'Defina objetivos financeiros e acompanhe seu progresso.'
                : `${goalsSummary.activeCount} ${goalsSummary.activeCount === 1 ? 'ativa' : 'ativas'} · ${goalsSummary.completedCount} ${goalsSummary.completedCount === 1 ? 'concluída' : 'concluídas'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGoals}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#00C8FF] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {goals.length === 0 ? 'Criar meta' : 'Ver metas'}
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {goals.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
              <span className="font-bold text-white">
                {formatWholeCurrency(goalsSummary.totalSaved, currency, hideBalances)}
                <span className="font-normal text-slate-400">
                  {' '}de {formatWholeCurrency(goalsSummary.totalTarget, currency, hideBalances)}
                </span>
              </span>
              <span className="font-bold text-[#00C8FF]">{goalsSummary.overallPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Progresso geral das metas de economia"
              aria-valuenow={goalsSummary.overallPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 w-full rounded-full bg-[#04070F] border border-[#1A2847] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1D72FF] to-[#00C8FF] transition-all duration-500"
                style={{ width: `${goalsSummary.overallPct}%` }}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
