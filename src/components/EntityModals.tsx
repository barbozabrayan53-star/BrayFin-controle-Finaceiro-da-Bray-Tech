import { useEffect, useMemo, useState } from 'react';
import {
  ACCOUNT_TYPE_LABELS,
  BRAND_COLORS,
  EXPENSE_CATEGORIES,
  GOAL_CATEGORIES,
  INCOME_CATEGORIES,
  LIMITS,
  PAYMENT_METHOD_LABELS,
} from '../lib/constants';
import { formatWholeCurrency, getTodayISO, parseFlexibleMoney } from '../lib/format';
import {
  addMonthsFromDate,
  analyzeGoal,
  GOAL_TEMPLATES,
  previewContribution,
  type GoalTemplate,
} from '../lib/savingsGoals';
import type {
  AccountType,
  Budget,
  CurrencyCode,
  FinancialAccount,
  FinancialGoal,
  PaymentMethod,
  RecurringBill,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types';
import { Modal } from './Modal';

/* ---------- Transaction Modal ---------- */
export interface TransactionFormValues {
  description: string;
  type: TransactionType;
  amount: number;
  category: string;
  accountId: string;
  toAccountId: string;
  date: string;
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  notes: string;
  installments: number;
  installmentCurrent: number;
  installmentTotal: number;
}

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  accounts: FinancialAccount[];
  editing: Transaction | null;
  defaultType: TransactionType;
  onSubmit: (values: TransactionFormValues) => Promise<void>;
}

export function TransactionModal({
  open,
  onClose,
  accounts,
  editing,
  defaultType,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [status, setStatus] = useState<TransactionStatus>('pago');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [notes, setNotes] = useState('');
  const [installments, setInstallments] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setType(editing.type);
      setDescription(editing.description);
      setAmount(String(editing.amount).replace('.', ','));
      setCategory(editing.category);
      setAccountId(editing.accountId);
      setToAccountId(editing.toAccountId);
      setDate(editing.date);
      setStatus(editing.status);
      setPaymentMethod(editing.paymentMethod);
      setNotes(editing.notes);
      setInstallments(String(editing.installmentTotal || 1));
    } else {
      setType(defaultType);
      setDescription('');
      setAmount('');
      setCategory(defaultType === 'receita' ? INCOME_CATEGORIES[0] : defaultType === 'transferencia' ? 'Transferência' : EXPENSE_CATEGORIES[0]);
      setAccountId(accounts[0]?.id || '');
      setToAccountId(accounts[1]?.id || '');
      setDate(getTodayISO());
      setStatus('pago');
      setPaymentMethod(defaultType === 'transferencia' ? 'transferencia' : 'pix');
      setNotes('');
      setInstallments('1');
    }
  }, [open, editing, defaultType, accounts]);

  const categories =
    type === 'receita' ? INCOME_CATEGORIES : type === 'despesa' ? EXPENSE_CATEGORIES : (['Transferência'] as const);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFlexibleMoney(amount);
    if (!description.trim()) return setError('Informe uma descrição.');
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > LIMITS.maxMoney) {
      return setError('Informe um valor válido maior que zero.');
    }
    if (!accountId) return setError('Cadastre e selecione uma conta.');
    if (type === 'transferencia' && (!toAccountId || toAccountId === accountId)) {
      return setError('Selecione uma conta de destino diferente da origem.');
    }

    const totalParc = Math.max(1, Math.min(24, Math.floor(Number(installments) || 1)));
    setSaving(true);
    try {
      await onSubmit({
        description: description.trim().slice(0, LIMITS.description),
        type,
        amount: parsedAmount,
        category: type === 'transferencia' ? 'Transferência' : category.slice(0, LIMITS.category),
        accountId,
        toAccountId: type === 'transferencia' ? toAccountId : '',
        date,
        status,
        paymentMethod: type === 'transferencia' ? 'transferencia' : paymentMethod,
        notes: notes.trim().slice(0, LIMITS.notes),
        installments: editing ? 1 : totalParc,
        installmentCurrent: editing ? editing.installmentCurrent : 1,
        installmentTotal: editing ? editing.installmentTotal : totalParc,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar lançamento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar lançamento' : 'Novo lançamento'}
      subtitle="Registre receitas, despesas ou transferências entre suas contas."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#04070F] border border-[#1A2847]">
          {(['receita', 'despesa', 'transferencia'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                if (t === 'receita') setCategory(INCOME_CATEGORIES[0]);
                if (t === 'despesa') setCategory(EXPENSE_CATEGORIES[0]);
                if (t === 'transferencia') {
                  setCategory('Transferência');
                  setPaymentMethod('transferencia');
                }
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                type === t
                  ? t === 'receita'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : t === 'despesa'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-[#1D72FF]/25 text-[#00C8FF] border border-[#1D72FF]/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {t === 'receita' ? 'Receita' : t === 'despesa' ? 'Despesa' : 'Transferência'}
            </button>
          ))}
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Descrição</span>
          <input
            type="text"
            required
            maxLength={LIMITS.description}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Supermercado, Salário, Pix cliente..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00C8FF]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Valor</span>
            <input
              type="text"
              inputMode="decimal"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Data</span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              {type === 'transferencia' ? 'Conta de origem' : 'Conta / Cartão'}
            </span>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </label>

          {type === 'transferencia' ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Conta de destino</span>
              <select
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
              >
                <option value="">Selecione...</option>
                {accounts
                  .filter((a) => a.id !== accountId)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Categoria</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {type !== 'transferencia' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Forma de pagamento</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((pm) => (
                  <option key={pm} value={pm}>
                    {PAYMENT_METHOD_LABELS[pm]}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TransactionStatus)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              <option value="pago">{type === 'receita' ? 'Recebido' : 'Pago'}</option>
              <option value="pendente">Pendente</option>
            </select>
          </label>

          {!editing && type === 'despesa' && (
            <label className="block space-y-1.5 col-span-2">
              <span className="text-xs font-medium text-slate-300">
                Parcelas (cria lançamentos mensais automaticamente)
              </span>
              <input
                type="number"
                min="1"
                max="24"
                value={installments}
                onChange={(e) => setInstallments(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
              />
            </label>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Observações (opcional)</span>
          <textarea
            rows={2}
            maxLength={LIMITS.notes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detalhes extras sobre este lançamento..."
            className="w-full px-3.5 py-2 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00C8FF] resize-none"
          />
        </label>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
          >
            {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Adicionar lançamento'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Account Modal ---------- */
export interface AccountFormValues {
  name: string;
  institution: string;
  type: AccountType;
  initialBalance: number;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  color: string;
  includeInTotal: boolean;
}

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  editing: FinancialAccount | null;
  defaultType: AccountType;
  onSubmit: (values: AccountFormValues) => Promise<void>;
}

export function AccountModal({ open, onClose, editing, defaultType, onSubmit }: AccountModalProps) {
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [type, setType] = useState<AccountType>(defaultType);
  const [initialBalance, setInitialBalance] = useState('0');
  const [creditLimit, setCreditLimit] = useState('0');
  const [closingDay, setClosingDay] = useState('5');
  const [dueDay, setDueDay] = useState('12');
  const [color, setColor] = useState(BRAND_COLORS[0]);
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setName(editing.name);
      setInstitution(editing.institution);
      setType(editing.type);
      setInitialBalance(String(editing.initialBalance).replace('.', ','));
      setCreditLimit(String(editing.creditLimit).replace('.', ','));
      setClosingDay(String(editing.closingDay || 5));
      setDueDay(String(editing.dueDay || 12));
      setColor(editing.color);
      setIncludeInTotal(editing.includeInTotal);
    } else {
      setName('');
      setInstitution('');
      setType(defaultType);
      setInitialBalance('0');
      setCreditLimit('3000');
      setClosingDay('5');
      setDueDay('12');
      setColor(defaultType === 'cartao' ? '#00C8FF' : '#1D72FF');
      setIncludeInTotal(defaultType !== 'cartao');
    }
  }, [open, editing, defaultType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Informe o nome da conta ou cartão.');

    const bal = parseFlexibleMoney(initialBalance || '0', true);
    const lim = parseFlexibleMoney(creditLimit || '0');
    if (!Number.isFinite(bal) || Math.abs(bal) > LIMITS.maxMoney) {
      return setError('Saldo inicial inválido.');
    }
    if (type === 'cartao' && (!Number.isFinite(lim) || lim < 0 || lim > LIMITS.maxMoney)) {
      return setError('Limite de crédito inválido.');
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim().slice(0, LIMITS.accountName),
        institution: institution.trim().slice(0, LIMITS.institution),
        type,
        initialBalance: bal,
        creditLimit: type === 'cartao' ? lim : 0,
        closingDay: type === 'cartao' ? Math.max(1, Math.min(31, Number(closingDay) || 5)) : 0,
        dueDay: type === 'cartao' ? Math.max(1, Math.min(31, Number(dueDay) || 12)) : 0,
        color,
        includeInTotal: type === 'cartao' ? false : includeInTotal,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar conta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar conta' : type === 'cartao' ? 'Novo cartão de crédito' : 'Nova conta'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5 col-span-2">
            <span className="text-xs font-medium text-slate-300">Nome</span>
            <input
              type="text"
              required
              maxLength={LIMITS.accountName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Conta Principal, Carteira, Cartão Azul"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Tipo</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Instituição (opcional)</span>
            <input
              type="text"
              maxLength={LIMITS.institution}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Banco / Bandeira"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
        </div>

        {type === 'cartao' ? (
          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1.5 col-span-3 sm:col-span-1">
              <span className="text-xs font-medium text-slate-300">Limite</span>
              <input
                type="text"
                inputMode="decimal"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Dia fechamento</span>
              <input
                type="number"
                min="1"
                max="31"
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Dia vencimento</span>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Saldo inicial</span>
              <input
                type="text"
                inputMode="decimal"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
              />
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInTotal}
                onChange={(e) => setIncludeInTotal(e.target.checked)}
                className="rounded border-[#1A2847] accent-[#1D72FF]"
              />
              Incluir esta conta na soma do saldo disponível total
            </label>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Cor de identificação</span>
          <div className="flex flex-wrap gap-2">
            {BRAND_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Cor ${c}`}
                className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${
                  color === c ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
          >
            {saving ? 'Salvando...' : editing ? 'Salvar conta' : 'Cadastrar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Budget Modal ---------- */
interface BudgetModalProps {
  open: boolean;
  onClose: () => void;
  editing: Budget | null;
  monthKey: string;
  onSubmit: (values: { category: string; month: string; limitAmount: number }) => Promise<void>;
}

export function BudgetModal({ open, onClose, editing, monthKey, onSubmit }: BudgetModalProps) {
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [limitAmount, setLimitAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setCategory(editing.category);
      setLimitAmount(String(editing.limitAmount).replace('.', ','));
    } else {
      setCategory(EXPENSE_CATEGORIES[0]);
      setLimitAmount('');
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFlexibleMoney(limitAmount);
    if (!Number.isFinite(num) || num <= 0 || num > LIMITS.maxMoney) {
      return setError('Informe um limite válido maior que zero.');
    }
    setSaving(true);
    try {
      await onSubmit({ category, month: editing?.month || monthKey, limitAmount: num });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar orçamento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Editar orçamento' : 'Novo orçamento mensal'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Categoria</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Limite máximo no mês</span>
          <input
            type="text"
            inputMode="decimal"
            required
            value={limitAmount}
            onChange={(e) => setLimitAmount(e.target.value)}
            placeholder="Ex.: 1.200,00"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
          />
        </label>
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 cursor-pointer">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-sm font-semibold text-white cursor-pointer">
            {saving ? 'Salvando...' : 'Salvar orçamento'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Goal Modal ---------- */
const GOAL_BLUE_SWATCHES = ['#1D72FF', '#00C8FF', '#3B82F6', '#0EA5E9', '#2563EB', '#60A5FA'];

interface GoalModalProps {
  open: boolean;
  onClose: () => void;
  editing: FinancialGoal | null;
  initialTemplate?: GoalTemplate | null;
  currency?: CurrencyCode;
  onSubmit: (values: {
    name: string;
    category: string;
    targetAmount: number;
    currentAmount: number;
    deadline: string;
    color: string;
  }) => Promise<void>;
}

export function GoalModal({
  open,
  onClose,
  editing,
  initialTemplate,
  currency = 'BRL',
  onSubmit,
}: GoalModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(GOAL_CATEGORIES[0]);
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [deadline, setDeadline] = useState('');
  const [color, setColor] = useState(GOAL_BLUE_SWATCHES[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const applyTemplate = (tpl: GoalTemplate) => {
    setName(tpl.name);
    setCategory(tpl.category);
    setTargetAmount(String(tpl.suggestedTarget));
    setDeadline(addMonthsFromDate(getTodayISO(), tpl.suggestedMonths));
    setColor(tpl.color);
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setName(editing.name);
      setCategory(editing.category);
      setTargetAmount(String(editing.targetAmount).replace('.', ','));
      setCurrentAmount(String(editing.currentAmount).replace('.', ','));
      setDeadline(editing.deadline);
      setColor(GOAL_BLUE_SWATCHES.includes(editing.color) ? editing.color : GOAL_BLUE_SWATCHES[0]);
    } else if (initialTemplate) {
      setName(initialTemplate.name);
      setCategory(initialTemplate.category);
      setTargetAmount(String(initialTemplate.suggestedTarget));
      setCurrentAmount('0');
      setDeadline(addMonthsFromDate(getTodayISO(), initialTemplate.suggestedMonths));
      setColor(initialTemplate.color);
    } else {
      setName('');
      setCategory(GOAL_CATEGORIES[0]);
      setTargetAmount('');
      setCurrentAmount('0');
      setDeadline('');
      setColor(GOAL_BLUE_SWATCHES[0]);
    }
  }, [open, editing, initialTemplate]);

  const parsedTarget = parseFlexibleMoney(targetAmount);
  const parsedCurrent = parseFlexibleMoney(currentAmount || '0');
  const previewAnalysis =
    Number.isFinite(parsedTarget) && parsedTarget > 0
      ? analyzeGoal(
          {
            id: 'preview',
            ownerId: 'preview',
            name: name || 'Meta',
            category,
            targetAmount: parsedTarget,
            currentAmount: Number.isFinite(parsedCurrent) && parsedCurrent >= 0 ? parsedCurrent : 0,
            deadline,
            color,
          },
          getTodayISO(),
          0
        )
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFlexibleMoney(targetAmount);
    const current = parseFlexibleMoney(currentAmount || '0');
    if (!name.trim()) return setError('Informe o nome da meta.');
    if (!Number.isFinite(target) || target <= 0 || target > LIMITS.maxMoney) {
      return setError('Informe um valor alvo válido.');
    }
    if (!Number.isFinite(current) || current < 0 || current > LIMITS.maxMoney) {
      return setError('Valor já guardado inválido.');
    }
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim().slice(0, LIMITS.goalName),
        category: category.slice(0, LIMITS.goalCategory),
        targetAmount: target,
        currentAmount: current,
        deadline,
        color,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar meta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar meta de economia' : 'Nova meta de economia'}
      subtitle="Defina seu objetivo financeiro para acompanhar com barras visuais e dicas automáticas."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editing && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Modelos rápidos</span>
            <div className="flex flex-wrap gap-1.5">
              {GOAL_TEMPLATES.slice(0, 4).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#04070F] border border-[#1A2847] hover:border-[#1D72FF] text-[11px] font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Nome do objetivo</span>
          <input
            type="text"
            required
            maxLength={LIMITS.goalName}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Reserva de Emergência, Viagem"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00C8FF]"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Categoria</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Prazo (opcional)</span>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Valor alvo</span>
            <input
              type="text"
              inputMode="decimal"
              required
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="Ex.: 10000"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Já guardado</span>
            <input
              type="text"
              inputMode="decimal"
              value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
              placeholder="0,00"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
        </div>

        {previewAnalysis && (
          <div className="rounded-xl bg-[#04070F] border border-[#1A2847] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">
                {previewAnalysis.isCompleted
                  ? 'Objetivo já atingido'
                  : deadline
                    ? 'Aporte mensal sugerido'
                    : 'Estimativa em 12 meses'}
              </span>
              <span className="font-mono font-bold text-[#00C8FF] tabular-nums">
                {previewAnalysis.isCompleted
                  ? '100%'
                  : `${formatWholeCurrency(previewAnalysis.suggestedMonthly, currency, false)}/mês`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#0A1122] border border-[#1A2847] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1D72FF] to-[#00C8FF] transition-all"
                style={{ width: `${previewAnalysis.progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Tom de destaque (Bray Tech)</span>
          <div className="flex flex-wrap gap-2">
            {GOAL_BLUE_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Selecionar cor ${c}`}
                onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-lg cursor-pointer transition-transform ${
                  color === c ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 hover:text-white cursor-pointer">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer">
            {saving ? 'Salvando...' : 'Salvar meta'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Deposit / Withdraw Modal ---------- */
interface DepositModalProps {
  goal: FinancialGoal | null;
  currency?: CurrencyCode;
  monthlySurplus?: number;
  onClose: () => void;
  onConfirm: (goal: FinancialGoal, deltaAmount: number) => Promise<void>;
}

export function DepositModal({
  goal,
  currency = 'BRL',
  monthlySurplus = 0,
  onClose,
  onConfirm,
}: DepositModalProps) {
  const [mode, setMode] = useState<'aporte' | 'resgate'>('aporte');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMode('aporte');
    setAmount('');
    setError(null);
  }, [goal]);

  const analysis = goal ? analyzeGoal(goal, getTodayISO(), monthlySurplus) : null;
  const parsedAmount = parseFlexibleMoney(amount);
  const preview =
    goal && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? previewContribution(goal, parsedAmount, mode, LIMITS.maxMoney)
      : goal
        ? previewContribution(goal, 0, mode, LIMITS.maxMoney)
        : null;

  const quickPresets = useMemo(() => {
    if (!goal || !analysis) return [];
    if (mode === 'resgate') {
      return [100, 250, 500].filter((v) => v <= goal.currentAmount);
    }
    const base = [100, 250, 500];
    const suggested = Math.round(analysis.suggestedMonthly);
    if (suggested > 0 && !base.includes(suggested) && suggested < analysis.remaining) {
      return [100, suggested, 500].sort((a, b) => a - b);
    }
    return base;
  }, [goal, analysis, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal) return;
    const val = parseFlexibleMoney(amount);
    if (!Number.isFinite(val) || val <= 0) return setError('Informe um valor positivo.');
    if (mode === 'resgate' && val > goal.currentAmount) {
      return setError('O resgate não pode ser maior que o saldo guardado na meta.');
    }
    setSaving(true);
    try {
      await onConfirm(goal, mode === 'aporte' ? val : -val);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar saldo da meta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(goal)}
      onClose={onClose}
      title={goal ? `Movimentar meta · ${goal.name}` : 'Movimentar meta'}
      subtitle="Acompanhe em tempo real o impacto no progresso da sua meta."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#04070F] border border-[#1A2847]">
          <button
            type="button"
            onClick={() => {
              setMode('aporte');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'aporte' ? 'bg-[#1D72FF] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            + Aportar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('resgate');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'resgate' ? 'bg-[#131F3A] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            − Resgatar
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">
            {mode === 'aporte' ? 'Valor do aporte' : 'Valor do resgate'}
          </span>
          <input
            type="text"
            inputMode="decimal"
            required
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0,00"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
          />
        </label>

        {quickPresets.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {quickPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="px-3 py-1.5 rounded-lg bg-[#04070F] border border-[#1A2847] hover:border-[#1D72FF] text-xs font-mono font-semibold text-slate-200 hover:text-white transition-colors tabular-nums cursor-pointer"
              >
                {mode === 'aporte' ? '+' : '−'}
                {formatWholeCurrency(preset, currency, false)}
              </button>
            ))}
            {mode === 'aporte' && analysis && analysis.remaining > 0 && (
              <button
                type="button"
                onClick={() => setAmount(String(analysis.remaining).replace('.', ','))}
                className="px-3 py-1.5 rounded-lg bg-[#0E1E3D] border border-[#1D72FF]/50 hover:border-[#00C8FF] text-xs font-semibold text-[#9ADFFF] hover:text-white transition-colors cursor-pointer"
              >
                Quitar ({formatWholeCurrency(analysis.remaining, currency, false)})
              </button>
            )}
          </div>
        )}

        {goal && preview && (
          <div className="rounded-xl bg-[#04070F] border border-[#1A2847] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Novo progresso previsto</span>
              <span className="font-mono font-bold text-[#00C8FF] tabular-nums">
                {preview.nextPct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#0A1122] border border-[#1A2847] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1D72FF] to-[#00C8FF] transition-all duration-300"
                style={{ width: `${preview.nextPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
              <span>
                Saldo: {formatWholeCurrency(preview.nextAmount, currency, false)}
              </span>
              <span>
                {preview.reachesGoal
                  ? 'Meta atingida!'
                  : `Faltam ${formatWholeCurrency(preview.nextRemaining, currency, false)}`}
              </span>
            </div>
          </div>
        )}

        {error && <p className="text-xs text-rose-400">{error}</p>}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 hover:text-white cursor-pointer">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer">
            {saving ? 'Salvando...' : mode === 'aporte' ? 'Confirmar aporte' : 'Confirmar resgate'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Recurring Bill Modal ---------- */
interface BillModalProps {
  open: boolean;
  onClose: () => void;
  accounts: FinancialAccount[];
  editing: RecurringBill | null;
  onSubmit: (values: {
    title: string;
    type: 'receita' | 'despesa';
    amount: number;
    category: string;
    accountId: string;
    dueDay: number;
  }) => Promise<void>;
}

export function BillModal({ open, onClose, accounts, editing, onSubmit }: BillModalProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'receita' | 'despesa'>('despesa');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[1]);
  const [accountId, setAccountId] = useState('');
  const [dueDay, setDueDay] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setTitle(editing.title);
      setType(editing.type);
      setAmount(String(editing.amount).replace('.', ','));
      setCategory(editing.category);
      setAccountId(editing.accountId);
      setDueDay(String(editing.dueDay));
    } else {
      setTitle('');
      setType('despesa');
      setAmount('');
      setCategory('Moradia');
      setAccountId(accounts[0]?.id || '');
      setDueDay('10');
    }
  }, [open, editing, accounts]);

  const cats = type === 'receita' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFlexibleMoney(amount);
    if (!title.trim()) return setError('Informe o nome da recorrência.');
    if (!Number.isFinite(num) || num <= 0 || num > LIMITS.maxMoney) return setError('Valor inválido.');
    if (!accountId) return setError('Selecione uma conta.');
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim().slice(0, LIMITS.billTitle),
        type,
        amount: num,
        category,
        accountId,
        dueDay: Math.max(1, Math.min(31, Number(dueDay) || 10)),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar recorrência.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Editar recorrência' : 'Nova conta fixa'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#04070F] border border-[#1A2847]">
          {(['despesa', 'receita'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setCategory(t === 'receita' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[1]);
              }}
              className={`py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                type === t
                  ? t === 'receita'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                  : 'text-slate-400'
              }`}
            >
              {t === 'receita' ? 'Receita fixa' : 'Despesa fixa'}
            </button>
          ))}
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Descrição</span>
          <input
            type="text"
            required
            maxLength={LIMITS.billTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Aluguel, Internet, Salário"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Valor mensal</span>
            <input
              type="text"
              inputMode="decimal"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Dia de vencimento</span>
            <input
              type="number"
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Categoria</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              {cats.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Conta</span>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 cursor-pointer">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] text-sm font-semibold text-white cursor-pointer">
            {saving ? 'Salvando...' : 'Salvar recorrência'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Confirm Delete Modal ---------- */
interface ConfirmDeleteModalProps {
  open: boolean;
  label: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({ open, label, onClose, onConfirm }: ConfirmDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Confirmar exclusão" maxWidthClass="max-w-sm">
      <div className="space-y-5">
        <p className="text-sm text-slate-300 leading-relaxed">
          Deseja excluir <strong className="text-white">{label}</strong>? Esta ação não pode ser
          desfeita.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-[#1A2847] text-sm text-slate-300 cursor-pointer">
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
          >
            {deleting ? 'Excluindo...' : 'Excluir'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
