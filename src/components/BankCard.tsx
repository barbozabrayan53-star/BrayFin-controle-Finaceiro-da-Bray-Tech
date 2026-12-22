import { CreditCard, Landmark, PiggyBank, TrendingUp, Wallet } from 'lucide-react';
import type { CurrencyCode } from '../types';
import type { AccountWithBalance } from '../lib/finance';
import { ACCOUNT_TYPE_LABELS } from '../lib/constants';
import { formatCurrency } from '../lib/format';

interface BankCardProps {
  account: AccountWithBalance;
  currency: CurrencyCode;
  hideBalances: boolean;
  compact?: boolean;
  onClick?: () => void;
}

function getCardBackground(color: string, type: AccountWithBalance['type']): string {
  if (type === 'poupanca') {
    return `linear-gradient(135deg, ${color}DD 0%, #052E16 100%)`;
  }
  if (type === 'investimento') {
    return `linear-gradient(135deg, #312E81 0%, ${color}CC 55%, #090D1A 100%)`;
  }
  if (type === 'carteira') {
    return `linear-gradient(135deg, #78350F 0%, #B45309 50%, #1C1917 100%)`;
  }
  if (type === 'cartao') {
    return `linear-gradient(135deg, #0B1933 0%, ${color}CC 55%, #1D72FF 100%)`;
  }
  return `linear-gradient(135deg, ${color}EE 0%, #0A142C 68%, #04070F 100%)`;
}

function getCardIcon(type: AccountWithBalance['type']) {
  switch (type) {
    case 'poupanca':
      return PiggyBank;
    case 'investimento':
      return TrendingUp;
    case 'carteira':
      return Wallet;
    case 'cartao':
      return CreditCard;
    default:
      return Landmark;
  }
}

export function BankCard({
  account,
  currency,
  hideBalances,
  compact = false,
  onClick,
}: BankCardProps) {
  const Icon = getCardIcon(account.type);
  const displayValue = account.type === 'cartao' ? account.invoiceAmount : account.currentBalance;
  const subLabel = account.type === 'cartao' ? 'FATURA ATUAL' : 'SALDO';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative w-full text-left overflow-hidden rounded-2xl border border-white/15 shadow-lg shadow-black/40 transition-transform active:scale-[0.98] hover:border-[#00C8FF]/50 cursor-pointer flex flex-col justify-between ${
        compact ? 'h-[96px] p-3' : 'h-[112px] p-3.5'
      }`}
      style={{ background: getCardBackground(account.color || '#1D72FF', account.type) }}
    >
      {/* Subtle glossy diagonal sheen */}
      <div
        className="pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full bg-white/15 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate drop-shadow-sm">
            {account.name}
          </p>
          <p className="text-[10px] text-white/75 truncate">
            {account.institution || ACCOUNT_TYPE_LABELS[account.type]}
          </p>
        </div>
        <span className="w-6 h-6 rounded-lg bg-black/25 backdrop-blur-sm flex items-center justify-center text-white/90 shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Decorative chip + balance */}
      <div className="relative flex items-end justify-between gap-2">
        <div>
          <p className="text-[9px] font-semibold tracking-wider text-white/65 uppercase">
            {subLabel}
          </p>
          <p
            className={`font-extrabold font-mono tabular-nums tracking-tight leading-tight ${
              compact ? 'text-xs' : 'text-sm'
            } ${displayValue < 0 && account.type !== 'cartao' ? 'text-rose-200' : 'text-white'}`}
          >
            {formatCurrency(displayValue, currency, hideBalances)}
          </p>
        </div>
        <span
          className="w-6 h-4 rounded-[4px] border border-amber-200/50 bg-gradient-to-br from-amber-200/50 to-amber-500/30 shrink-0"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}
