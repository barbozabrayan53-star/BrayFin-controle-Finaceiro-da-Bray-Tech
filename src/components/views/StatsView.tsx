import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import type { CurrencyCode, Transaction, UserProfile } from '../../types';
import { BRAY_TECH_CONTACT } from '../../lib/constants';
import { getCategoryMeta, GROUP_COLORS, type BudgetGroup } from '../../lib/categoryMeta';
import { exportToCSV, formatCurrency, formatDateBR, formatWholeCurrency, getTodayISO } from '../../lib/format';

type PeriodMode = '7d' | '1m' | '1a' | 'tudo';

interface StatsViewProps {
  profile: UserProfile;
  transactions: Transaction[];
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
}

export function StatsView({
  profile,
  transactions,
  monthKey,
  currency,
  hideBalances,
}: StatsViewProps) {
  const [period, setPeriod] = useState<PeriodMode>('7d');
  const [txType, setTxType] = useState<'despesa' | 'receita'>('despesa');
  const [splitMode, setSplitMode] = useState<'grupo' | 'categoria'>('grupo');
  const [checkedTips, setCheckedTips] = useState<Record<string, boolean>>({});

  const today = getTodayISO();

  const stats = useMemo(() => {
    const paid = transactions.filter((t) => t.status === 'pago' && t.type === txType);

    const endDt = new Date(today + 'T00:00:00');
    const pad = (n: number) => String(n).padStart(2, '0');
    const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    let buckets: { key: string; label: string; value: number }[] = [];
    let currentItems: Transaction[] = [];
    let prevTotal = 0;
    let avgDivisor = 1;

    if (period === '7d') {
      const startDt = new Date(endDt);
      startDt.setDate(endDt.getDate() - 6);
      const prevStartDt = new Date(startDt);
      prevStartDt.setDate(startDt.getDate() - 7);
      const prevEndDt = new Date(startDt);
      prevEndDt.setDate(startDt.getDate() - 1);

      const startIso = toISO(startDt);
      const prevStartIso = toISO(prevStartDt);
      const prevEndIso = toISO(prevEndDt);

      buckets = Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(startDt);
        d.setDate(startDt.getDate() + idx);
        const iso = toISO(d);
        return { key: iso, label: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`, value: 0 };
      });

      const bMap = new Map(buckets.map((b) => [b.key, b]));
      for (const tx of paid) {
        if (tx.date >= startIso && tx.date <= today) {
          currentItems.push(tx);
          const hit = bMap.get(tx.date);
          if (hit) hit.value += tx.amount;
        } else if (tx.date >= prevStartIso && tx.date <= prevEndIso) {
          prevTotal += tx.amount;
        }
      }
      avgDivisor = 7;
    } else if (period === '1m') {
      const [y, m] = monthKey.split('-').map(Number);
      const prevMonthDt = new Date(y, m - 2, 1);
      const prevMk = `${prevMonthDt.getFullYear()}-${pad(prevMonthDt.getMonth() + 1)}`;

      buckets = [
        { key: '1', label: 'Sem 1', value: 0 },
        { key: '2', label: 'Sem 2', value: 0 },
        { key: '3', label: 'Sem 3', value: 0 },
        { key: '4', label: 'Sem 4+', value: 0 },
      ];

      for (const tx of paid) {
        if (tx.date.startsWith(monthKey)) {
          currentItems.push(tx);
          const d = Number(tx.date.slice(8, 10));
          const idx = d <= 7 ? 0 : d <= 14 ? 1 : d <= 21 ? 2 : 3;
          buckets[idx].value += tx.amount;
        } else if (tx.date.startsWith(prevMk)) {
          prevTotal += tx.amount;
        }
      }
      avgDivisor = new Date(y, m, 0).getDate();
    } else {
      const count = 12;
      const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const nowY = Number(today.slice(0, 4));
      const nowM = Number(today.slice(5, 7));

      for (let i = count - 1; i >= 0; i--) {
        const dt = new Date(nowY, nowM - 1 - i, 1);
        const mk = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`;
        buckets.push({ key: mk, label: monthNames[dt.getMonth()], value: 0 });
      }
      const bMap = new Map(buckets.map((b) => [b.key, b]));
      for (const tx of paid) {
        const mk = tx.date.slice(0, 7);
        const hit = bMap.get(mk);
        if (hit || period === 'tudo') {
          currentItems.push(tx);
          if (hit) hit.value += tx.amount;
        }
      }
      avgDivisor = count * 30;
    }

    const total = currentItems.reduce((s, t) => s + t.amount, 0);
    const dailyAvg = total / Math.max(1, avgDivisor);
    const diffPct =
      prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : total > 0 ? 100 : 0;
    const maxBar = Math.max(...buckets.map((b) => b.value), 1);

    // Split by group or category
    const splitMap = new Map<string, { label: string; value: number; color: string }>();
    for (const tx of currentItems) {
      const meta = getCategoryMeta(tx.category);
      const key = splitMode === 'grupo' ? meta.group : tx.category;
      const color = splitMode === 'grupo' ? GROUP_COLORS[meta.group as BudgetGroup] : meta.color;
      const cur = splitMap.get(key) || { label: key, value: 0, color };
      cur.value += tx.amount;
      splitMap.set(key, cur);
    }

    const breakdown = Array.from(splitMap.values())
      .map((item) => ({
        ...item,
        pct: total > 0 ? Math.round((item.value / total) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value);

    return { total, dailyAvg, prevTotal, diffPct, buckets, maxBar, breakdown };
  }, [transactions, period, txType, monthKey, today, splitMode]);

  // Real 50/30/20 financial coaching based on current month
  const rule503020 = useMemo(() => {
    let income = 0;
    let essentials = 0;
    let wants = 0;
    let future = 0;

    for (const tx of transactions) {
      if (!tx.date.startsWith(monthKey) || tx.status !== 'pago') continue;
      if (tx.type === 'receita') {
        income += tx.amount;
      } else if (tx.type === 'despesa') {
        const meta = getCategoryMeta(tx.category);
        if (meta.bucket === 'essenciais') essentials += tx.amount;
        else if (meta.bucket === 'desejos') wants += tx.amount;
        else future += tx.amount;
      }
    }

    const base = income || profile.monthlyIncomeGoal || essentials + wants + future;
    const saved = Math.max(0, income - (essentials + wants));
    const essPct = base > 0 ? Math.round((essentials / base) * 100) : 0;
    const wantsPct = base > 0 ? Math.round((wants / base) * 100) : 0;
    const futPct = base > 0 ? Math.round(((future + saved) / base) * 100) : 0;

    return { base, essPct, wantsPct, futPct, hasData: base > 0 };
  }, [transactions, monthKey, profile.monthlyIncomeGoal]);

  const handleExportCSV = () => {
    const headers = ['Data', 'Descrição', 'Tipo', 'Categoria', 'Valor', 'Status'];
    const rows = transactions.map((tx) => [
      formatDateBR(tx.date),
      tx.description,
      tx.type,
      tx.category,
      tx.amount.toFixed(2).replace('.', ','),
      tx.status,
    ]);
    exportToCSV(`brayfin-extrato-${monthKey}.csv`, headers, rows);
  };

  const isGoodTrend = txType === 'despesa' ? stats.diffPct <= 0 : stats.diffPct >= 0;

  return (
    <div className="space-y-4 pb-6">
      {/* Period Selector Header matching IMG_3615 */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2A5C] via-[#0A1836] to-[#060B16] border border-[#1D72FF]/40 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-extrabold text-white tracking-tight">Estatísticas</h1>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-black/35 border border-white/10">
          {(
            [
              { id: '7d', label: '7 dias' },
              { id: '1m', label: '1 mês' },
              { id: '1a', label: '1 ano' },
              { id: 'tudo', label: 'Tudo' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                period === opt.id ? 'bg-white text-[#04070F]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Main Bar Chart Card */}
      <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#04070F] border border-[#1A2847]">
          <button
            type="button"
            onClick={() => setTxType('despesa')}
            className={`py-1.5 rounded-full text-xs font-bold cursor-pointer ${
              txType === 'despesa' ? 'bg-rose-500 text-white' : 'text-slate-400'
            }`}
          >
            Despesas
          </button>
          <button
            type="button"
            onClick={() => setTxType('receita')}
            className={`py-1.5 rounded-full text-xs font-bold cursor-pointer ${
              txType === 'receita' ? 'bg-emerald-500 text-white' : 'text-slate-400'
            }`}
          >
            Receitas
          </button>
        </div>

        <div className="flex items-start justify-between gap-2">
          <div>
            <p
              className={`text-3xl font-extrabold font-mono tabular-nums tracking-tight ${
                txType === 'despesa' ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {formatCurrency(stats.total, currency, hideBalances)}
            </p>
            {stats.prevTotal > 0 && (
              <p className="inline-flex items-center gap-1 mt-1 text-xs font-medium text-slate-400">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center ${
                    isGoodTrend ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                  }`}
                >
                  {stats.diffPct <= 0 ? (
                    <ArrowDown className="w-3 h-3" />
                  ) : (
                    <ArrowUp className="w-3 h-3" />
                  )}
                </span>
                <span className={`font-mono font-bold ${isGoodTrend ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {stats.diffPct > 0 ? '+' : ''}
                  {stats.diffPct}%
                </span>
                <span>vs anterior</span>
              </p>
            )}
          </div>

          <div className="text-right shrink-0">
            <p
              className={`text-sm font-extrabold font-mono tabular-nums ${
                txType === 'despesa' ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {formatCurrency(stats.dailyAvg, currency, hideBalances)}
            </p>
            <p className="text-[10px] text-slate-500">média / dia</p>
          </div>
        </div>

        {/* Vertical Bar Chart */}
        <div className="pt-4">
          <div className="h-40 flex items-end justify-between gap-2">
            {stats.buckets.map((b) => {
              const pct = stats.maxBar > 0 ? Math.round((b.value / stats.maxBar) * 100) : 0;
              return (
                <div key={b.key} className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full">
                  <span className="text-[9px] font-mono text-slate-300 tabular-nums h-3">
                    {b.value > 0 ? formatWholeCurrency(b.value, currency, hideBalances).replace(/R\$\s?/, '') : ''}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-xl transition-all duration-500 ${
                        b.value > 0
                          ? txType === 'despesa'
                            ? 'bg-gradient-to-t from-rose-600 to-rose-400'
                            : 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                          : 'bg-[#131F3A] h-1.5 rounded-full'
                      }`}
                      style={b.value > 0 ? { height: `${Math.max(10, pct)}%` } : undefined}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 truncate max-w-full">
                    {b.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Proportional Group / Category Block Card (matching IMG_3615) */}
      <section className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#04070F] border border-[#1A2847]">
          <button
            type="button"
            onClick={() => setSplitMode('grupo')}
            className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              splitMode === 'grupo' ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
            }`}
          >
            Por grupo
          </button>
          <button
            type="button"
            onClick={() => setSplitMode('categoria')}
            className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              splitMode === 'categoria' ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
            }`}
          >
            Por categoria
          </button>
        </div>

        {stats.breakdown.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            Sem lançamentos pagos neste período para exibir a divisão.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {stats.breakdown.slice(0, 4).map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl p-4 flex-1 min-w-[125px] flex flex-col items-center justify-center text-center border border-white/10"
                  style={{ backgroundColor: `${item.color}CC` }}
                >
                  <p className="text-base font-extrabold text-white font-mono tabular-nums">
                    {formatCurrency(item.value, currency, hideBalances)}
                  </p>
                  <p className="text-[11px] font-medium text-white/90 mt-0.5 truncate max-w-full">
                    {item.label} · {item.pct}%
                  </p>
                </div>
              ))}
            </div>

            <div className="divide-y divide-[#1A2847]/80">
              {stats.breakdown.map((item) => (
                <div key={item.label} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-100 font-medium truncate">{item.label}</span>
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums shrink-0">
                    {formatCurrency(item.value, currency, hideBalances)} ({item.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Guia & Suporte Financeiro — Regra 50/30/20 + Checklist Anti-Impulso */}
      <section className="bg-[#0A1122] border border-[#1D72FF]/35 rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#1D72FF]/20 text-[#00C8FF] flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-white">Guia BrayFin · Regra 50 / 30 / 20</h2>
            <p className="text-[11px] text-slate-400">
              Ajuda prática para equilibrar seus gastos e renda
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {[
            { label: 'Essenciais (meta: 50%)', value: rule503020.essPct, target: 50, color: '#1D72FF' },
            { label: 'Desejos e lazer (meta: 30%)', value: rule503020.wantsPct, target: 30, color: '#F59E0B' },
            { label: 'Poupança & dívidas (meta: 20%)', value: rule503020.futPct, target: 20, color: '#22C55E' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-300">{row.label}</span>
                <span className="font-mono font-bold text-white">
                  {rule503020.hasData ? `${row.value}%` : '—'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#131F3A] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, row.value)}%`, backgroundColor: row.color }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-[#1A2847] space-y-2">
          <p className="text-xs font-bold text-white">Checklist rápido para controlar impulsos</p>
          {[
            { id: 'c1', text: 'Esperar 24h antes de compras acima de R$ 100' },
            { id: 'c2', text: 'Revisar assinaturas mensais que quase não uso' },
            { id: 'c3', text: 'Separar uma pequena quantia assim que o salário cair' },
          ].map((tip) => {
            const done = Boolean(checkedTips[tip.id]);
            return (
              <button
                key={tip.id}
                type="button"
                onClick={() => setCheckedTips((prev) => ({ ...prev, [tip.id]: !prev[tip.id] }))}
                className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  done
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200 line-through'
                    : 'bg-[#04070F] border-[#1A2847] text-slate-300 hover:border-[#2C477C]'
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${done ? 'text-emerald-400' : 'text-slate-600'}`}
                />
                <span>{tip.text}</span>
              </button>
            );
          })}
        </div>

        {/* Support card */}
        <div className="rounded-2xl bg-[#04070F] border border-[#1A2847] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#00C8FF] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">Precisa de ajuda com o app?</p>
              <p className="text-[10px] text-slate-400 truncate">Suporte gratuito Bray Tech</p>
            </div>
          </div>
          <a
            href={BRAY_TECH_CONTACT.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04070F] text-xs font-bold shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}
