import type { FinancialAccount, Transaction } from '../types';
import { formatMonthLabel, getTodayISO, shiftMonthKey } from './format';

export interface AccountWithBalance extends FinancialAccount {
  currentBalance: number;
  invoiceAmount: number;
  availableLimit: number;
}

export function computeAccountBalances(
  accounts: FinancialAccount[],
  transactions: Transaction[],
  monthKey: string
): AccountWithBalance[] {
  return accounts.map((acc) => {
    let balance = acc.initialBalance;
    let invoice = 0;

    for (const tx of transactions) {
      if (tx.status !== 'pago') {
        // Pending credit card expenses in the selected month still show on open invoice projection
        if (acc.type === 'cartao' && tx.accountId === acc.id && tx.type === 'despesa' && tx.date.startsWith(monthKey)) {
          invoice += tx.amount;
        }
        continue;
      }

      if (acc.type === 'cartao') {
        if (tx.accountId === acc.id && tx.type === 'despesa') {
          balance -= tx.amount;
          if (tx.date.startsWith(monthKey)) {
            invoice += tx.amount;
          }
        } else if (tx.accountId === acc.id && tx.type === 'receita') {
          balance += tx.amount;
        } else if (tx.toAccountId === acc.id && tx.type === 'transferencia') {
          // Paying card bill via transfer
          balance += tx.amount;
        }
      } else {
        if (tx.accountId === acc.id) {
          if (tx.type === 'receita') balance += tx.amount;
          if (tx.type === 'despesa') balance -= tx.amount;
          if (tx.type === 'transferencia') balance -= tx.amount;
        }
        if (tx.toAccountId === acc.id && tx.type === 'transferencia') {
          balance += tx.amount;
        }
      }
    }

    const used = acc.type === 'cartao' ? Math.max(0, -balance) : 0;
    return {
      ...acc,
      currentBalance: Math.round(balance * 100) / 100,
      invoiceAmount: Math.round(invoice * 100) / 100,
      availableLimit: acc.type === 'cartao' ? Math.max(0, acc.creditLimit - used) : 0,
    };
  });
}

export interface MonthlySummary {
  totalBalance: number;
  monthIncome: number;
  monthExpense: number;
  monthNet: number;
  savingsRate: number;
  pendingExpense: number;
  pendingIncome: number;
  totalCreditUsed: number;
  totalCreditLimit: number;
}

export function computeMonthlySummary(
  accountsWithBalance: AccountWithBalance[],
  transactions: Transaction[],
  monthKey: string
): MonthlySummary {
  let totalBalance = 0;
  let totalCreditUsed = 0;
  let totalCreditLimit = 0;

  for (const acc of accountsWithBalance) {
    if (acc.type === 'cartao') {
      totalCreditLimit += acc.creditLimit;
      totalCreditUsed += Math.max(0, -acc.currentBalance);
    } else if (acc.includeInTotal) {
      totalBalance += acc.currentBalance;
    }
  }

  let monthIncome = 0;
  let monthExpense = 0;
  let pendingExpense = 0;
  let pendingIncome = 0;

  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    if (tx.type === 'receita') {
      if (tx.status === 'pago') monthIncome += tx.amount;
      else pendingIncome += tx.amount;
    } else if (tx.type === 'despesa') {
      if (tx.status === 'pago') monthExpense += tx.amount;
      else pendingExpense += tx.amount;
    }
  }

  const monthNet = monthIncome - monthExpense;
  const savingsRate = monthIncome > 0 ? Math.round((monthNet / monthIncome) * 100) : 0;

  return {
    totalBalance: Math.round(totalBalance * 100) / 100,
    monthIncome: Math.round(monthIncome * 100) / 100,
    monthExpense: Math.round(monthExpense * 100) / 100,
    monthNet: Math.round(monthNet * 100) / 100,
    savingsRate,
    pendingExpense: Math.round(pendingExpense * 100) / 100,
    pendingIncome: Math.round(pendingIncome * 100) / 100,
    totalCreditUsed: Math.round(totalCreditUsed * 100) / 100,
    totalCreditLimit: Math.round(totalCreditLimit * 100) / 100,
  };
}

export interface CashFlowPoint {
  monthKey: string;
  label: string;
  receitas: number;
  despesas: number;
  saldo: number;
}

export function buildCashFlowSeries(
  transactions: Transaction[],
  endMonthKey: string,
  monthsCount = 6
): CashFlowPoint[] {
  const points: CashFlowPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const mk = shiftMonthKey(endMonthKey, -i);
    let receitas = 0;
    let despesas = 0;
    for (const tx of transactions) {
      if (!tx.date.startsWith(mk) || tx.status !== 'pago') continue;
      if (tx.type === 'receita') receitas += tx.amount;
      if (tx.type === 'despesa') despesas += tx.amount;
    }
    points.push({
      monthKey: mk,
      label: formatMonthLabel(mk, true),
      receitas: Math.round(receitas * 100) / 100,
      despesas: Math.round(despesas * 100) / 100,
      saldo: Math.round((receitas - despesas) * 100) / 100,
    });
  }
  return points;
}

export interface CategorySlice {
  category: string;
  amount: number;
  percent: number;
}

export function buildCategoryBreakdown(
  transactions: Transaction[],
  monthKey: string,
  type: 'despesa' | 'receita' = 'despesa'
): CategorySlice[] {
  const map = new Map<string, number>();
  let total = 0;

  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey) || tx.type !== type || tx.status !== 'pago') continue;
    map.set(tx.category, (map.get(tx.category) || 0) + tx.amount);
    total += tx.amount;
  }

  return Array.from(map.entries())
    .map(([category, amount]) => ({
      category,
      amount: Math.round(amount * 100) / 100,
      percent: total > 0 ? Math.round((amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

// Guarded demo dataset: strictly 10 documents total to respect Firestore quota guidelines
export function buildDemoSeedData(monthKey: string) {
  const today = getTodayISO();
  const day = (d: number) => `${monthKey}-${String(Math.min(28, d)).padStart(2, '0')}`;

  return {
    accounts: [
      {
        id: 'demo-conta-principal',
        name: 'Conta Principal',
        institution: 'Banco Digital',
        type: 'corrente' as const,
        initialBalance: 4200,
        creditLimit: 0,
        closingDay: 0,
        dueDay: 0,
        color: '#1D72FF',
        includeInTotal: true,
      },
      {
        id: 'demo-cartao-bray',
        name: 'Cartão Principal',
        institution: 'Crédito',
        type: 'cartao' as const,
        initialBalance: 0,
        creditLimit: 6000,
        closingDay: 5,
        dueDay: 12,
        color: '#00C8FF',
        includeInTotal: false,
      },
    ],
    transactions: [
      {
        id: 'demo-tx-salario',
        description: 'Recebimento mensal / Pró-labore',
        type: 'receita' as const,
        amount: 6800,
        category: 'Salário',
        accountId: 'demo-conta-principal',
        toAccountId: '',
        date: day(5),
        status: 'pago' as const,
        paymentMethod: 'pix' as const,
        notes: 'Entrada principal do mês',
        installmentCurrent: 1,
        installmentTotal: 1,
      },
      {
        id: 'demo-tx-moradia',
        description: 'Aluguel e condomínio',
        type: 'despesa' as const,
        amount: 1650,
        category: 'Moradia',
        accountId: 'demo-conta-principal',
        toAccountId: '',
        date: day(10),
        status: 'pago' as const,
        paymentMethod: 'boleto' as const,
        notes: '',
        installmentCurrent: 1,
        installmentTotal: 1,
      },
      {
        id: 'demo-tx-mercado',
        description: 'Supermercado do mês',
        type: 'despesa' as const,
        amount: 840.5,
        category: 'Alimentação',
        accountId: 'demo-cartao-bray',
        toAccountId: '',
        date: day(12),
        status: 'pago' as const,
        paymentMethod: 'credito' as const,
        notes: 'Compras essenciais',
        installmentCurrent: 1,
        installmentTotal: 1,
      },
      {
        id: 'demo-tx-freelance',
        description: 'Projeto de site / Freelance',
        type: 'receita' as const,
        amount: 1800,
        category: 'Freelance',
        accountId: 'demo-conta-principal',
        toAccountId: '',
        date: today.startsWith(monthKey) ? today : day(18),
        status: 'pago' as const,
        paymentMethod: 'pix' as const,
        notes: 'Entrega de projeto',
        installmentCurrent: 1,
        installmentTotal: 1,
      },
      {
        id: 'demo-tx-energia',
        description: 'Energia e internet fibra',
        type: 'despesa' as const,
        amount: 320,
        category: 'Contas de Casa',
        accountId: 'demo-conta-principal',
        toAccountId: '',
        date: day(20),
        status: 'pendente' as const,
        paymentMethod: 'pix' as const,
        notes: 'Vence este mês',
        installmentCurrent: 1,
        installmentTotal: 1,
      },
    ],
    budgets: [
      {
        id: 'demo-budget-alimentacao',
        category: 'Alimentação',
        month: monthKey,
        limitAmount: 1400,
      },
    ],
    goals: [
      {
        id: 'demo-goal-reserva',
        name: 'Reserva de Emergência',
        category: 'Reserva de Emergência',
        targetAmount: 20000,
        currentAmount: 6500,
        deadline: `${Number(monthKey.slice(0, 4)) + 1}-12-31`,
        color: '#1D72FF',
      },
      {
        id: 'demo-goal-notebook',
        name: 'Upgrade de Equipamento',
        category: 'Equipamento',
        targetAmount: 5500,
        currentAmount: 2200,
        deadline: `${monthKey.slice(0, 4)}-12-20`,
        color: '#00C8FF',
      },
    ],
  };
}
