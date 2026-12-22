import { CheckCircle2, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import type { CurrencyCode, FinancialGoal } from '../../types';
import { formatCurrency, formatDateBR } from '../../lib/format';

interface GoalsViewProps {
  goals: FinancialGoal[];
  currency: CurrencyCode;
  hideBalances: boolean;
  onNew: () => void;
  onEdit: (goal: FinancialGoal) => void;
  onDelete: (goal: FinancialGoal) => void;
  onDeposit: (goal: FinancialGoal) => void;
}

export function GoalsView({
  goals,
  currency,
  hideBalances,
  onNew,
  onEdit,
  onDelete,
  onDeposit,
}: GoalsViewProps) {
  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const globalPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Total acumulado em metas</p>
          <p className="text-2xl font-bold text-[#00C8FF] font-mono tabular-nums mt-1">
            {formatCurrency(totalSaved, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Valor total desejado</p>
          <p className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
            {formatCurrency(totalTarget, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Progresso geral</p>
          <p className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
            {globalPct}%
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold text-white">Seus objetivos financeiros</h2>
        <button
          type="button"
          onClick={onNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Nova meta
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-10 text-center">
          <Target className="w-8 h-8 text-[#00C8FF] mx-auto mb-3" />
          <p className="text-sm text-slate-400 mb-4">
            Crie metas para sua reserva de emergência, viagens, estudos ou novos equipamentos.
          </p>
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Criar primeira meta
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const reached = goal.currentAmount >= goal.targetAmount;

            return (
              <div
                key={goal.id}
                className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">
                      {goal.category}
                      {goal.deadline ? ` · Prazo ${formatDateBR(goal.deadline)}` : ''}
                    </p>
                    <h3 className="text-base font-bold text-white mt-0.5 truncate">{goal.name}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(goal)}
                      aria-label={`Editar meta ${goal.name}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#131F3A] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(goal)}
                      aria-label={`Excluir meta ${goal.name}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                    <span className="text-white font-semibold">
                      {formatCurrency(goal.currentAmount, currency, hideBalances)}
                    </span>
                    <span className="text-slate-400">
                      de {formatCurrency(goal.targetAmount, currency, hideBalances)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#131F3A] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: reached ? '#22C55E' : goal.color || '#1D72FF',
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#1A2847]/70 gap-3">
                  {reached ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Meta atingida
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      Faltam {formatCurrency(remaining, currency, hideBalances)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeposit(goal)}
                    className="px-3 py-1.5 rounded-lg bg-[#1D72FF]/15 hover:bg-[#1D72FF]/30 text-[#00C8FF] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    + Registrar aporte
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
