import { useMemo, useState } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CurrencyCode,
  FinancialAccount,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../types';
import { PAYMENT_METHOD_LABELS } from '../../lib/constants';
import { exportToCSV, formatCurrency, formatDateBR } from '../../lib/format';

interface TransactionsViewProps {
  transactions: Transaction[];
  accounts: FinancialAccount[];
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
  onNew: (defaultType?: TransactionType) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onToggleStatus: (tx: Transaction) => void;
}

export function TransactionsView({
  transactions,
  accounts,
  monthKey,
  currency,
  hideBalances,
  onNew,
  onEdit,
  onDelete,
  onToggleStatus,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'todos' | TransactionType>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | TransactionStatus>('todos');
  const [accountFilter, setAccountFilter] = useState<string>('todas');
  const [scope, setScope] = useState<'mes' | 'todos'>('mes');

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (scope === 'mes' && !tx.date.startsWith(monthKey)) return false;
        if (typeFilter !== 'todos' && tx.type !== typeFilter) return false;
        if (statusFilter !== 'todos' && tx.status !== statusFilter) return false;
        if (accountFilter !== 'todas' && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) {
          return false;
        }
        if (q) {
          const hay = `${tx.description} ${tx.category} ${tx.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [transactions, scope, monthKey, typeFilter, statusFilter, accountFilter, search]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'receita') income += tx.amount;
      if (tx.type === 'despesa') expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const handleExport = () => {
    exportToCSV(
      `brayfin-lancamentos-${scope === 'mes' ? monthKey : 'completo'}.csv`,
      ['Data', 'Descrição', 'Tipo', 'Categoria', 'Conta', 'Pagamento', 'Status', 'Valor', 'Parcela', 'Observações'],
      filtered.map((tx) => [
        formatDateBR(tx.date),
        tx.description,
        tx.type === 'receita' ? 'Receita' : tx.type === 'despesa' ? 'Despesa' : 'Transferência',
        tx.category,
        accountMap.get(tx.accountId) || '',
        PAYMENT_METHOD_LABELS[tx.paymentMethod],
        tx.status === 'pago' ? 'Pago' : 'Pendente',
        tx.type === 'despesa' ? -tx.amount : tx.amount,
        tx.installmentTotal > 1 ? `${tx.installmentCurrent}/${tx.installmentTotal}` : '1/1',
        tx.notes,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Entradas filtradas</p>
          <p className="text-xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
            {formatCurrency(totals.income, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Saídas filtradas</p>
          <p className="text-xl font-bold text-rose-400 font-mono tabular-nums mt-1">
            {formatCurrency(totals.expense, currency, hideBalances)}
          </p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Saldo do filtro ({filtered.length} itens)</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              totals.net >= 0 ? 'text-[#00C8FF]' : 'text-rose-400'
            }`}
          >
            {formatCurrency(totals.net, currency, hideBalances)}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por descrição, categoria ou nota..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00C8FF]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#04070F] p-1 border border-[#1A2847]">
              <button
                type="button"
                onClick={() => setScope('mes')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'mes' ? 'bg-[#1D72FF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Mês atual
              </button>
              <button
                type="button"
                onClick={() => setScope('todos')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'todos' ? 'bg-[#1D72FF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Todo período
              </button>
            </div>

            <button
              type="button"
              onClick={handleExport}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1A2847] hover:border-[#00C8FF]/50 text-xs font-medium text-slate-200 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>

            <button
              type="button"
              onClick={() => onNew()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo lançamento
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="inline-flex rounded-lg bg-[#04070F] p-1 border border-[#1A2847]">
            {(['todos', 'receita', 'despesa', 'transferencia'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === t ? 'bg-[#131F3A] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t === 'todos'
                  ? 'Todos'
                  : t === 'receita'
                    ? 'Receitas'
                    : t === 'despesa'
                      ? 'Despesas'
                      : 'Transferências'}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'todos' | TransactionStatus)}
            aria-label="Filtrar por status"
            className="px-3 py-1.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-xs text-slate-200 focus:outline-none focus:border-[#00C8FF]"
          >
            <option value="todos">Todos os status</option>
            <option value="pago">Pagos / Recebidos</option>
            <option value="pendente">Pendentes</option>
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            aria-label="Filtrar por conta"
            className="px-3 py-1.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-xs text-slate-200 focus:outline-none focus:border-[#00C8FF]"
          >
            <option value="todas">Todas as contas</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-slate-400 mb-4">
              Nenhum lançamento encontrado com os filtros atuais.
            </p>
            <button
              type="button"
              onClick={() => onNew()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registrar lançamento
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1A2847] text-xs text-slate-400 text-left bg-[#070D1B]">
                  <th className="py-3 px-4 font-medium">Descrição</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">Categoria</th>
                  <th className="py-3 px-4 font-medium hidden lg:table-cell">Conta</th>
                  <th className="py-3 px-4 font-medium">Data</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Valor</th>
                  <th className="py-3 px-4 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2847]/70">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#0F182E]/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-100">{tx.description}</p>
                      <p className="text-xs text-slate-400 md:hidden mt-0.5">
                        {tx.category} · {accountMap.get(tx.accountId) || 'Conta'}
                      </p>
                      {tx.installmentTotal > 1 && (
                        <p className="text-[11px] text-[#00C8FF] mt-0.5 font-mono">
                          Parcela {tx.installmentCurrent}/{tx.installmentTotal}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 hidden md:table-cell whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400 hidden lg:table-cell whitespace-nowrap">
                      {tx.type === 'transferencia'
                        ? `${accountMap.get(tx.accountId) || 'Origem'} → ${accountMap.get(tx.toAccountId) || 'Destino'}`
                        : `${accountMap.get(tx.accountId) || 'Conta'} · ${PAYMENT_METHOD_LABELS[tx.paymentMethod]}`}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
                      {formatDateBR(tx.date)}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(tx)}
                        className={`text-xs font-medium whitespace-nowrap hover:underline cursor-pointer ${
                          tx.status === 'pago' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {tx.status === 'pago'
                          ? tx.type === 'receita'
                            ? 'Recebido'
                            : 'Pago'
                          : 'Pendente'}
                      </button>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        tx.type === 'receita'
                          ? 'text-emerald-400'
                          : tx.type === 'despesa'
                            ? 'text-rose-400'
                            : 'text-slate-300'
                      }`}
                    >
                      {tx.type === 'receita' ? '+' : tx.type === 'despesa' ? '−' : ''}{' '}
                      {formatCurrency(tx.amount, currency, hideBalances)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Editar ${tx.description}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#131F3A] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          aria-label={`Excluir ${tx.description}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
