import { CheckCircle2, PauseCircle, Pencil, PlayCircle, Plus, Trash2 } from 'lucide-react';
import type { CurrencyCode, FinancialAccount, RecurringBill } from '../../types';
import { formatCurrency, formatMonthLabel } from '../../lib/format';

interface BillsViewProps {
  bills: RecurringBill[];
  accounts: FinancialAccount[];
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
  onNew: () => void;
  onEdit: (bill: RecurringBill) => void;
  onDelete: (bill: RecurringBill) => void;
  onSettle: (bill: RecurringBill) => void;
  onToggleActive: (bill: RecurringBill) => void;
}

export function BillsView({
  bills,
  accounts,
  monthKey,
  currency,
  hideBalances,
  onNew,
  onEdit,
  onDelete,
  onSettle,
  onToggleActive,
}: BillsViewProps) {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const sorted = [...bills].sort((a, b) => a.dueDay - b.dueDay);

  const activeBills = bills.filter((b) => b.active);
  const monthlyExpenseTotal = activeBills
    .filter((b) => b.type === 'despesa')
    .reduce((s, b) => s + b.amount, 0);
  const monthlyIncomeTotal = activeBills
    .filter((b) => b.type === 'receita')
    .reduce((s, b) => s + b.amount, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Receitas fixas mensais</p>
          <p className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
            {formatCurrency(monthlyIncomeTotal, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Despesas fixas mensais</p>
          <p className="text-2xl font-bold text-rose-400 font-mono tabular-nums mt-1">
            {formatCurrency(monthlyExpenseTotal, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Saldo fixo previsto</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              monthlyIncomeTotal - monthlyExpenseTotal >= 0 ? 'text-[#00C8FF]' : 'text-rose-400'
            }`}
          >
            {formatCurrency(monthlyIncomeTotal - monthlyExpenseTotal, currency, hideBalances)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Contas fixas e recorrências</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Ao baixar uma conta em {formatMonthLabel(monthKey)}, o lançamento é criado automaticamente.
          </p>
        </div>
        <button
          type="button"
          onClick={onNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Nova recorrência
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-400 mb-4">
            Cadastre aluguel, internet, salário, mensalidades ou qualquer valor recorrente.
          </p>
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Adicionar conta fixa
          </button>
        </div>
      ) : (
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1A2847] text-xs text-slate-400 text-left bg-[#070D1B]">
                  <th className="py-3 px-4 font-medium">Descrição</th>
                  <th className="py-3 px-4 font-medium">Dia</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">Conta</th>
                  <th className="py-3 px-4 font-medium">Situação no mês</th>
                  <th className="py-3 px-4 font-medium text-right">Valor</th>
                  <th className="py-3 px-4 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2847]/70">
                {sorted.map((bill) => {
                  const settled = bill.lastSettledMonth === monthKey;
                  return (
                    <tr
                      key={bill.id}
                      className={`hover:bg-[#0F182E]/70 transition-colors ${!bill.active ? 'opacity-55' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-100">{bill.title}</p>
                        <p className="text-xs text-slate-400">
                          {bill.type === 'receita' ? 'Receita' : 'Despesa'} · {bill.category}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-300">
                        Dia {String(bill.dueDay).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-400 hidden md:table-cell">
                        {accountMap.get(bill.accountId) || 'Conta'}
                      </td>
                      <td className="py-3 px-4">
                        {!bill.active ? (
                          <span className="text-xs text-slate-400">Pausada</span>
                        ) : settled ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {bill.type === 'receita' ? 'Recebido' : 'Pago'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSettle(bill)}
                            className="px-2.5 py-1 rounded-md bg-[#1D72FF]/15 hover:bg-[#1D72FF]/30 text-[#00C8FF] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {bill.type === 'receita' ? 'Confirmar recebimento' : 'Baixar pagamento'}
                          </button>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          bill.type === 'receita' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {bill.type === 'receita' ? '+' : '−'}{' '}
                        {formatCurrency(bill.amount, currency, hideBalances)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleActive(bill)}
                            title={bill.active ? 'Pausar recorrência' : 'Reativar recorrência'}
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#00C8FF] hover:bg-[#131F3A] cursor-pointer"
                          >
                            {bill.active ? (
                              <PauseCircle className="w-3.5 h-3.5" />
                            ) : (
                              <PlayCircle className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(bill)}
                            aria-label={`Editar ${bill.title}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#131F3A] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(bill)}
                            aria-label={`Excluir ${bill.title}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
