import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccountType,
  CurrencyCode,
  FinancialAccount,
  RecurringBill,
  Transaction,
  TransactionType,
} from '../../types';
import type { AccountWithBalance } from '../../lib/finance';
import { getCategoryMeta, matchBrandIconId } from '../../lib/categoryMeta';
import { formatCurrency, formatDateBR, formatWholeCurrency, getTodayISO } from '../../lib/format';
import { BankCard } from '../BankCard';
import { BrandIcon } from '../BrandIcon';

interface ActivityViewProps {
  accounts: AccountWithBalance[];
  transactions: Transaction[];
  bills: RecurringBill[];
  monthKey: string;
  currency: CurrencyCode;
  hideBalances: boolean;
  onNewTransaction: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onToggleTxStatus: (tx: Transaction) => void;
  onSettleBill: (bill: RecurringBill) => void;
  onNewAccount: (type?: AccountType) => void;
  onEditAccount: (acc: FinancialAccount) => void;
}

export function ActivityView({
  accounts,
  transactions,
  bills,
  monthKey,
  currency,
  hideBalances,
  onNewTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onToggleTxStatus,
  onSettleBill,
  onNewAccount,
  onEditAccount,
}: ActivityViewProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [showFilters, setShowFilters] = useState(false);

  const today = getTodayISO();
  const todayDay = Number(today.slice(8, 10));
  const currentMonth = today.slice(0, 7);

  const netWorth = useMemo(() => {
    const assets = accounts.filter((a) => a.type !== 'cartao').reduce((s, a) => s + a.currentBalance, 0);
    const cardDebt = accounts
      .filter((a) => a.type === 'cartao')
      .reduce((s, a) => s + Math.max(0, -a.currentBalance), 0);
    return Math.round((assets - cardDebt) * 100) / 100;
  }, [accounts]);

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const filteredTx = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (q) {
          const hay = `${tx.description} ${tx.category} ${accountMap.get(tx.accountId) || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [transactions, searchTerm, typeFilter, accountMap]);

  // "A CONFIRMAR": pending transactions up to today + active bills due today or overdue this month
  const pendingToConfirmTx = useMemo(
    () => filteredTx.filter((tx) => tx.status === 'pendente' && tx.date <= today),
    [filteredTx, today]
  );

  const billsToConfirm = useMemo(
    () =>
      bills.filter(
        (b) =>
          b.active &&
          b.lastSettledMonth !== monthKey &&
          (monthKey < currentMonth || (monthKey === currentMonth && b.dueDay <= todayDay))
      ),
    [bills, monthKey, currentMonth, todayDay]
  );

  // "PRÓXIMOS": active bills later this month + future pending transactions
  const upcomingBills = useMemo(
    () =>
      bills
        .filter(
          (b) =>
            b.active &&
            b.lastSettledMonth !== monthKey &&
            (monthKey > currentMonth || (monthKey === currentMonth && b.dueDay > todayDay))
        )
        .sort((a, b) => a.dueDay - b.dueDay),
    [bills, monthKey, currentMonth, todayDay]
  );

  // "HISTÓRICO": paid transactions (or all matching search) grouped by day
  const groupedHistory = useMemo(() => {
    const items = filteredTx.filter((tx) => tx.status === 'pago' && tx.date.startsWith(monthKey));
    const map = new Map<string, Transaction[]>();
    for (const tx of items) {
      const list = map.get(tx.date) || [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filteredTx, monthKey]);

  const formatDayHeader = (iso: string) => {
    if (iso === today) return 'Hoje';
    const dt = new Date(today + 'T00:00:00');
    dt.setDate(dt.getDate() - 1);
    const yest = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    if (iso === yest) return 'Ontem';
    return formatDateBR(iso).slice(0, 5);
  };

  const renderLeadingIcon = (description: string, category: string) => {
    const brandId = matchBrandIconId(description);
    if (brandId) {
      return <BrandIcon id={brandId} size={40} />;
    }
    const meta = getCategoryMeta(category);
    const Icon = meta.icon;
    return (
      <span
        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
        style={{ backgroundColor: meta.color }}
      >
        <Icon className="w-5 h-5" />
      </span>
    );
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Top Patrimônio Total + Card Grid (IMG_3612) */}
      <section className="space-y-3">
        <div className="text-center space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Patrimônio total
          </p>
          <p className="text-3xl font-extrabold text-white font-mono tabular-nums tracking-tight">
            {formatWholeCurrency(netWorth, currency, hideBalances)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {accounts.slice(0, 5).map((acc) => (
            <BankCard
              key={acc.id}
              account={acc}
              currency={currency}
              hideBalances={hideBalances}
              compact
              onClick={() => onEditAccount(acc)}
            />
          ))}
          <button
            type="button"
            onClick={() => onNewAccount('corrente')}
            className="h-[96px] rounded-2xl border border-dashed border-[#2C477C] bg-[#0A1122]/70 hover:bg-[#0F182E] flex flex-col items-center justify-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full bg-[#131F3A] text-[#00C8FF] flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-semibold">Adicionar conta</span>
          </button>
        </div>

        {/* 3 Circular Quick Actions matching IMG_3612 */}
        <div className="flex items-center justify-center gap-7 pt-2">
          <button
            type="button"
            onClick={() => onNewTransaction('despesa')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <span className="w-13 h-13 rounded-full bg-rose-500/15 border border-rose-500/40 group-hover:bg-rose-500/25 text-rose-400 flex items-center justify-center transition-all active:scale-95">
              <ArrowUpRight className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-slate-200">Despesa</span>
          </button>

          <button
            type="button"
            onClick={() => onNewTransaction('receita')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <span className="w-13 h-13 rounded-full bg-emerald-500/15 border border-emerald-500/40 group-hover:bg-emerald-500/25 text-emerald-400 flex items-center justify-center transition-all active:scale-95">
              <ArrowDownLeft className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-slate-200">Receita</span>
          </button>

          <button
            type="button"
            onClick={() => onNewTransaction('transferencia')}
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <span className="w-13 h-13 rounded-full bg-[#1D72FF]/20 border border-[#00C8FF]/40 group-hover:bg-[#1D72FF]/30 text-[#00C8FF] flex items-center justify-center transition-all active:scale-95">
              <ArrowLeftRight className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-slate-200">Transferir</span>
          </button>
        </div>
      </section>

      {/* Transactions Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-extrabold text-white tracking-tight">Lançamentos</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchTerm('');
              }}
              aria-label="Buscar lançamentos"
              className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                searchOpen
                  ? 'bg-[#1D72FF] border-[#00C8FF] text-white'
                  : 'bg-[#0A1122] border-[#1A2847] text-slate-300'
              }`}
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-label="Filtrar lançamentos"
              className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                showFilters || typeFilter !== 'all'
                  ? 'bg-[#1D72FF] border-[#00C8FF] text-white'
                  : 'bg-[#0A1122] border-[#1A2847] text-slate-300'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {searchOpen && (
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
            placeholder="Buscar por nome, categoria ou conta..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#0A1122] border border-[#1A2847] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00C8FF]"
          />
        )}

        {showFilters && (
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#0A1122] border border-[#1A2847]">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'despesa', label: 'Despesas' },
                { id: 'receita', label: 'Receitas' },
                { id: 'transferencia', label: 'Transf.' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                  typeFilter === opt.id ? 'bg-[#1D72FF] text-white' : 'text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* A CONFIRMAR */}
        {(pendingToConfirmTx.length > 0 || billsToConfirm.length > 0) && (
          <div className="space-y-2">
            <p className="text-[11px] font-bold tracking-wider text-rose-400 uppercase px-1">
              A confirmar
            </p>
            <div className="space-y-2">
              {billsToConfirm.map((bill) => (
                <div
                  key={bill.id}
                  className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {renderLeadingIcon(bill.title, bill.category)}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{bill.title}</p>
                      <p className="text-[11px] text-rose-300/90 truncate">
                        Dia {String(bill.dueDay).padStart(2, '0')} · {bill.category}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSettleBill(bill)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold font-mono shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {formatWholeCurrency(bill.amount, currency, hideBalances)}
                  </button>
                </div>
              ))}

              {pendingToConfirmTx.map((tx) => (
                <div
                  key={tx.id}
                  className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer flex-1"
                  >
                    {renderLeadingIcon(tx.description, tx.category)}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{tx.description}</p>
                      <p className="text-[11px] text-amber-300/90 truncate">
                        {formatDayHeader(tx.date)} · {tx.category}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTxStatus(tx)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-[#04070F] text-xs font-bold font-mono shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Confirmar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PRÓXIMOS */}
        {upcomingBills.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase px-1">
              Próximos vencimentos
            </p>
            <div className="space-y-2">
              {upcomingBills.slice(0, 5).map((bill) => {
                const daysLeft = monthKey === currentMonth ? bill.dueDay - todayDay : null;
                return (
                  <div
                    key={bill.id}
                    className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {renderLeadingIcon(bill.title, bill.category)}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{bill.title}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {daysLeft !== null ? `em ${daysLeft} dias` : `dia ${String(bill.dueDay).padStart(2, '0')}`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSettleBill(bill)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold font-mono tabular-nums shrink-0 cursor-pointer ${
                        bill.type === 'receita'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-[#131F3A] text-slate-100 border border-[#1A2847] hover:border-[#00C8FF]/40'
                      }`}
                    >
                      {bill.type === 'receita' ? '+' : '−'}{' '}
                      {formatCurrency(bill.amount, currency, hideBalances)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* HISTÓRICO */}
        <div className="space-y-3">
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase px-1">
            Histórico do mês
          </p>

          {groupedHistory.length === 0 ? (
            <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-7 text-center space-y-3">
              <p className="text-xs text-slate-400">
                Nenhum lançamento encontrado neste período.
              </p>
              <button
                type="button"
                onClick={() => onNewTransaction('despesa')}
                className="px-4 py-2 rounded-xl bg-[#1D72FF] text-white text-xs font-bold cursor-pointer"
              >
                + Registrar gasto ou receita
              </button>
            </div>
          ) : (
            groupedHistory.map(([dateIso, items]) => {
              const dayNet = items.reduce((sum, tx) => {
                if (tx.type === 'receita') return sum + tx.amount;
                if (tx.type === 'despesa') return sum - tx.amount;
                return sum;
              }, 0);

              return (
                <div key={dateIso} className="space-y-2">
                  <div className="flex items-center gap-2 px-1">
                    <span className="text-xs font-bold text-slate-300">
                      {formatDayHeader(dateIso)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono tabular-nums ${
                        dayNet >= 0
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {dayNet >= 0 ? '+' : '−'} {formatWholeCurrency(Math.abs(dayNet), currency, hideBalances)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {items.map((tx) => (
                      <div
                        key={tx.id}
                        className="bg-[#0A1122] border border-[#1A2847] hover:border-[#2C477C] rounded-2xl p-3 flex items-center justify-between gap-2.5 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                        >
                          {renderLeadingIcon(tx.description, tx.category)}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">{tx.description}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {tx.category} · {accountMap.get(tx.accountId) || 'Conta'}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono tabular-nums ${
                              tx.type === 'receita'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : tx.type === 'despesa'
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'bg-[#1D72FF]/20 text-[#9ADFFF]'
                            }`}
                          >
                            {tx.type === 'receita' ? '+' : tx.type === 'despesa' ? '−' : ''}{' '}
                            {formatCurrency(tx.amount, currency, hideBalances)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            aria-label={`Excluir ${tx.description}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
