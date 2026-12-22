import { Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode, Transaction } from '../../types';
import { CATEGORY_CHART_COLORS } from '../../lib/constants';
import { buildCashFlowSeries, buildCategoryBreakdown } from '../../lib/finance';
import { exportToCSV, formatCompactCurrency, formatCurrency, formatMonthLabel } from '../../lib/format';

interface ReportsViewProps {
  transactions: Transaction[];
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
}

export function ReportsView({ transactions, monthKey, currency, hideBalances }: ReportsViewProps) {
  const series12 = buildCashFlowSeries(transactions, monthKey, 12);
  const expenseSlices = buildCategoryBreakdown(transactions, monthKey, 'despesa');
  const incomeSlices = buildCategoryBreakdown(transactions, monthKey, 'receita');

  const annualIncome = series12.reduce((s, p) => s + p.receitas, 0);
  const annualExpense = series12.reduce((s, p) => s + p.despesas, 0);
  const annualNet = annualIncome - annualExpense;
  const annualRate = annualIncome > 0 ? Math.round((annualNet / annualIncome) * 100) : 0;

  const handleExportReport = () => {
    exportToCSV(
      `brayfin-relatorio-anual-${monthKey}.csv`,
      ['Mês', 'Receitas', 'Despesas', 'Resultado'],
      series12.map((p) => [p.label, p.receitas, p.despesas, p.saldo])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Relatórios e análises</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Consolidado dos últimos 12 meses até {formatMonthLabel(monthKey)}.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1A2847] hover:border-[#00C8FF]/50 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Exportar resumo CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Receitas (12 meses)</p>
          <p className="text-xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
            {formatCurrency(annualIncome, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Despesas (12 meses)</p>
          <p className="text-xl font-bold text-rose-400 font-mono tabular-nums mt-1">
            {formatCurrency(annualExpense, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Resultado acumulado</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              annualNet >= 0 ? 'text-[#00C8FF]' : 'text-rose-400'
            }`}
          >
            {formatCurrency(annualNet, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Taxa média de economia</p>
          <p className="text-xl font-bold text-white font-mono tabular-nums mt-1">{annualRate}%</p>
        </div>
      </div>

      {/* 12-Month Trend Area Chart */}
      <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base font-bold text-white">Evolução mensal de fluxo de caixa</h3>
            <p className="text-xs text-slate-400 mt-0.5">Entradas e saídas confirmadas mês a mês</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1D72FF]" />
              Receitas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00C8FF]" />
              Despesas
            </span>
          </div>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series12} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="incFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D72FF" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#1D72FF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00C8FF" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#00C8FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1A2847" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: '#1A2847' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => (hideBalances ? '•••' : formatCompactCurrency(v, currency))}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#070D1B',
                  borderColor: '#1A2847',
                  borderRadius: '10px',
                  color: '#F1F5F9',
                  fontSize: '12px',
                }}
                formatter={(val: unknown, name: unknown) => [
                  formatCurrency(Number(val), currency, hideBalances),
                  name === 'receitas' ? 'Receitas' : 'Despesas',
                ]}
              />
              <Area type="monotone" dataKey="receitas" stroke="#1D72FF" strokeWidth={2.2} fill="url(#incFill)" />
              <Area type="monotone" dataKey="despesas" stroke="#00C8FF" strokeWidth={2} fill="url(#expFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-white">
            Ranking de despesas ({formatMonthLabel(monthKey)})
          </h3>
          {expenseSlices.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Sem despesas pagas neste mês.</p>
          ) : (
            <ul className="space-y-3">
              {expenseSlices.map((s, idx) => (
                <li key={s.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{s.category}</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {formatCurrency(s.amount, currency, hideBalances)} · {s.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#131F3A] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${s.percent}%`,
                        backgroundColor: CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length],
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-white">
            Origem das receitas ({formatMonthLabel(monthKey)})
          </h3>
          {incomeSlices.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Sem receitas recebidas neste mês.</p>
          ) : (
            <ul className="space-y-3">
              {incomeSlices.map((s) => (
                <li key={s.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{s.category}</span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      {formatCurrency(s.amount, currency, hideBalances)} · {s.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#131F3A] overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${s.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
