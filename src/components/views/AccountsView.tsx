import { CreditCard, Landmark, Pencil, PiggyBank, Plus, Trash2, TrendingUp, Wallet } from 'lucide-react';
import type { AccountType, CurrencyCode } from '../../types';
import { ACCOUNT_TYPE_LABELS } from '../../lib/constants';
import type { AccountWithBalance } from '../../lib/finance';
import { formatCurrency } from '../../lib/format';

interface AccountsViewProps {
  accounts: AccountWithBalance[];
  currency: CurrencyCode;
  hideBalances: boolean;
  onNew: (defaultType?: AccountType) => void;
  onEdit: (acc: AccountWithBalance) => void;
  onDelete: (acc: AccountWithBalance) => void;
}

const ACCOUNT_ICONS: Record<AccountType, typeof Wallet> = {
  corrente: Landmark,
  poupanca: PiggyBank,
  carteira: Wallet,
  investimento: TrendingUp,
  cartao: CreditCard,
};

export function AccountsView({
  accounts,
  currency,
  hideBalances,
  onNew,
  onEdit,
  onDelete,
}: AccountsViewProps) {
  const bankAccounts = accounts.filter((a) => a.type !== 'cartao');
  const cards = accounts.filter((a) => a.type === 'cartao');

  const totalAssets = bankAccounts
    .filter((a) => a.includeInTotal)
    .reduce((sum, a) => sum + a.currentBalance, 0);
  const totalLimit = cards.reduce((sum, c) => sum + c.creditLimit, 0);
  const totalUsed = cards.reduce((sum, c) => sum + Math.max(0, -c.currentBalance), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Patrimônio em contas</p>
          <p className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
            {formatCurrency(totalAssets, currency, hideBalances)}
          </p>
          <p className="text-xs text-slate-400 mt-1">{bankAccounts.length} conta(s)</p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Limite total em cartões</p>
          <p className="text-2xl font-bold text-[#00C8FF] font-mono tabular-nums mt-1">
            {formatCurrency(totalLimit, currency, hideBalances)}
          </p>
          <p className="text-xs text-slate-400 mt-1">{cards.length} cartão(ões)</p>
        </div>
        <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5">
          <p className="text-xs text-slate-400">Limite utilizado</p>
          <p className="text-2xl font-bold text-rose-400 font-mono tabular-nums mt-1">
            {formatCurrency(totalUsed, currency, hideBalances)}
          </p>
          <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
            {totalLimit > 0 ? `${Math.round((totalUsed / totalLimit) * 100)}% do total` : 'Sem cartões cadastrados'}
          </p>
        </div>
      </div>

      {/* Bank Accounts Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-white">Contas e carteiras</h2>
          <button
            type="button"
            onClick={() => onNew('corrente')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova conta
          </button>
        </div>

        {bankAccounts.length === 0 ? (
          <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-8 text-center text-sm text-slate-400">
            Nenhuma conta bancária ou carteira cadastrada ainda.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {bankAccounts.map((acc) => {
              const Icon = ACCOUNT_ICONS[acc.type];
              return (
                <div
                  key={acc.id}
                  className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: `${acc.color}25`, border: `1px solid ${acc.color}55` }}
                      >
                        <Icon className="w-5 h-5" style={{ color: acc.color }} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-white truncate">{acc.name}</h3>
                        <p className="text-xs text-slate-400 truncate">
                          {ACCOUNT_TYPE_LABELS[acc.type]}
                          {acc.institution ? ` · ${acc.institution}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEdit(acc)}
                        aria-label={`Editar ${acc.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#131F3A] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(acc)}
                        aria-label={`Excluir ${acc.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#1A2847]/70 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-400">Saldo atual</p>
                      <p
                        className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                          acc.currentBalance >= 0 ? 'text-white' : 'text-rose-400'
                        }`}
                      >
                        {formatCurrency(acc.currentBalance, currency, hideBalances)}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {acc.includeInTotal ? 'Soma no total' : 'Fora do total'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Credit Cards Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-white">Cartões de crédito</h2>
          <button
            type="button"
            onClick={() => onNew('cartao')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1A2847] hover:border-[#00C8FF]/50 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo cartão
          </button>
        </div>

        {cards.length === 0 ? (
          <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-8 text-center text-sm text-slate-400">
            Nenhum cartão de crédito cadastrado ainda.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {cards.map((card) => {
              const used = Math.max(0, -card.currentBalance);
              const pct = card.creditLimit > 0 ? Math.min(100, Math.round((used / card.creditLimit) * 100)) : 0;
              return (
                <div
                  key={card.id}
                  className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-white truncate">{card.name}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Fecha dia {card.closingDay || '—'} · Vence dia {card.dueDay || '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEdit(card)}
                        aria-label={`Editar ${card.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#131F3A] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(card)}
                        aria-label={`Excluir ${card.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-slate-400">Fatura do mês</span>
                      <span className="font-mono tabular-nums text-white font-semibold text-sm">
                        {formatCurrency(card.invoiceAmount, currency, hideBalances)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#131F3A] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-400' : 'bg-[#00C8FF]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                      <span>Usado: {formatCurrency(used, currency, hideBalances)}</span>
                      <span>Disponível: {formatCurrency(card.availableLimit, currency, hideBalances)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
