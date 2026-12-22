import { AlertTriangle, CheckCircle2, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Budget, CurrencyCode, Transaction } from '../../types';
import { formatCurrency, formatMonthLabel, shiftMonthKey } from '../../lib/format';

interface BudgetsViewProps {
  budgets: Budget[];
  transactions: Transaction[];
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
  onNew: () => void;
  onEdit: (budget: Budget) => void;
  onDelete: (budget: Budget) => void;
  onCopyPreviousMonth: () => void;
}

export function BudgetsView({
  budgets,
  transactions,
  monthKey,
  currency,
  hideBalances,
  onNew,
  onEdit,
  onDelete,
  onCopyPreviousMonth,
}: BudgetsViewProps) {
  const monthBudgets = budgets.filter((b) => b.month === monthKey);
  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const hasPrevBudgets = budgets.some((b) => b.month === prevMonthKey);

  const spentMap = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.date.startsWith(monthKey) && tx.type === 'despesa' && tx.status === 'pago') {
      spentMap.set(tx.category, (spentMap.get(tx.category) || 0) + tx.amount);
    }
  }

  const totalLimit = monthBudgets.reduce((s, b) => s + b.limitAmount, 0);
  const totalSpent = monthBudgets.reduce((s, b) => s + (spentMap.get(b.category) || 0), 0);
  const totalRemaining = totalLimit - totalSpent;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Orçado em {formatMonthLabel(monthKey)}</p>
          <p className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
            {formatCurrency(totalLimit, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Gasto nas categorias orçadas</p>
          <p className="text-2xl font-bold text-[#00C8FF] font-mono tabular-nums mt-1">
            {formatCurrency(totalSpent, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Saldo disponível do orçamento</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              totalRemaining >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatCurrency(totalRemaining, currency, hideBalances)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">Limites por categoria</h2>
        <div className="flex flex-wrap items-center gap-2">
          {hasPrevBudgets && monthBudgets.length === 0 && (
            <button
              type="button"
              onClick={onCopyPreviousMonth}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1A2847] hover:border-[#00C8FF]/50 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copiar mês anterior
            </button>
          )}
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo orçamento
          </button>
        </div>
      </div>

      {monthBudgets.length === 0 ? (
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-400 mb-4">
            Nenhum teto de gastos definido para {formatMonthLabel(monthKey)}.
          </p>
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Definir primeiro orçamento
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {monthBudgets.map((b) => {
            const spent = spentMap.get(b.category) || 0;
            const rawPct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
            const barPct = Math.min(100, rawPct);
            const over = spent > b.limitAmount;
            const warning = !over && rawPct >= 80;

            return (
              <div
                key={b.id}
                className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">{b.category}</h3>
                    <p
                      className={`text-xs font-medium mt-1 inline-flex items-center gap-1.5 ${
                        over ? 'text-rose-400' : warning ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {over || warning ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {over ? 'Limite excedido' : warning ? 'Atenção: perto do limite' : 'Dentro do limite'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(b)}
                      aria-label={`Editar orçamento ${b.category}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#131F3A] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(b)}
                      aria-label={`Excluir orçamento ${b.category}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="h-2.5 rounded-full bg-[#131F3A] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        over ? 'bg-rose-500' : warning ? 'bg-amber-400' : 'bg-[#00C8FF]'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-300">
                      Gasto: {formatCurrency(spent, currency, hideBalances)} ({rawPct}%)
                    </span>
                    <span className="text-slate-400">
                      Teto: {formatCurrency(b.limitAmount, currency, hideBalances)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
