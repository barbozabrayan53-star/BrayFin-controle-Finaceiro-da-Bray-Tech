export type CurrencyCode = 'BRL' | 'USD' | 'EUR' | 'GBP';

export type AccountType = 'corrente' | 'poupanca' | 'carteira' | 'investimento' | 'cartao';

export type TransactionType = 'receita' | 'despesa' | 'transferencia';

export type TransactionStatus = 'pago' | 'pendente';

export type PaymentMethod =
  | 'pix'
  | 'debito'
  | 'credito'
  | 'dinheiro'
  | 'boleto'
  | 'transferencia';

export type NavTab =
  | 'patrimonio'
  | 'objetivos'
  | 'atividade'
  | 'orcamento'
  | 'stats';

export interface SubscriptionPick {
  id: string;
  name: string;
  amount: number;
}

export interface OnboardingResult {
  currency: CurrencyCode;
  salary: number;
  rentAmount: number;
  rentDueDay: number;
  subscriptions: SubscriptionPick[];
  transportBudget: number;
  groceryBudget: number;
  restaurantBudget: number;
  name: string;
  moneyKnowledge: string;
  methodStatus: string;
  trackingFrequency: string;
  monthEndStatus: string;
  dream: string;
  blocker: string;
  impulseGuilt: number;
  timeCommitment: string;
  hasLoans: boolean;
  goal3Years: number;
  financialScore: number;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  currency: CurrencyCode;
  monthlyIncomeGoal: number;
  savingsRateTarget: number;
  hideBalances: boolean;
  demoSeeded: boolean;
  onboardingCompleted?: boolean;
  financialScore?: number;
  goal3Years?: number;
  hasLoans?: boolean;
  moneyKnowledge?: string;
  methodStatus?: string;
  trackingFrequency?: string;
  monthEndStatus?: string;
  dream?: string;
  blocker?: string;
  impulseGuilt?: number;
  timeCommitment?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FinancialAccount {
  id: string;
  ownerId: string;
  name: string;
  institution: string;
  type: AccountType;
  initialBalance: number;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  color: string;
  includeInTotal: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  ownerId: string;
  description: string;
  type: TransactionType;
  amount: number;
  category: string;
  accountId: string;
  toAccountId: string;
  date: string; // YYYY-MM-DD
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  notes: string;
  installmentCurrent: number;
  installmentTotal: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Budget {
  id: string;
  ownerId: string;
  category: string;
  month: string; // YYYY-MM
  limitAmount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FinancialGoal {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD or ''
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecurringBill {
  id: string;
  ownerId: string;
  title: string;
  type: 'receita' | 'despesa';
  amount: number;
  category: string;
  accountId: string;
  dueDay: number;
  active: boolean;
  lastSettledMonth: string; // YYYY-MM or ''
  createdAt?: unknown;
  updatedAt?: unknown;
}
