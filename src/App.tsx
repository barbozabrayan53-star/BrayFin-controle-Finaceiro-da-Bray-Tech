import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  BarChart3,
  Calendar,
  Cloud,
  Diamond,
  Eye,
  EyeOff,
  LogOut,
  RefreshCcw,
  Target,
  User as UserIcon,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  parseFriendlyError,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  buildDemoSeedData,
  computeAccountBalances,
  computeMonthlySummary,
  type AccountWithBalance,
} from './lib/finance';
import type { GoalTemplate } from './lib/savingsGoals';
import {
  generateSafeId,
  getCurrentMonthKey,
  getTodayISO,
  shiftMonthKey,
} from './lib/format';
import { LIMITS } from './lib/constants';
import type {
  AccountType,
  Budget,
  CurrencyCode,
  FinancialAccount,
  FinancialGoal,
  NavTab,
  OnboardingResult,
  RecurringBill,
  Transaction,
  TransactionType,
  UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Modal } from './components/Modal';
import { OnboardingFlow } from './components/OnboardingFlow';
import { SplashScreen } from './components/SplashScreen';
import { WealthView } from './components/views/WealthView';
import { ObjectivesView } from './components/views/ObjectivesView';
import { ActivityView } from './components/views/ActivityView';
import { MonthlyBudgetView } from './components/views/MonthlyBudgetView';
import { StatsView } from './components/views/StatsView';
import { AboutView } from './components/views/AboutView';
import {
  AccountModal,
  BillModal,
  BudgetModal,
  ConfirmDeleteModal,
  DepositModal,
  GoalModal,
  TransactionModal,
  type AccountFormValues,
  type TransactionFormValues,
} from './components/EntityModals';

const STORAGE_KEY = 'brayfin_local_state_v1';

interface LocalState {
  profile: UserProfile;
  accounts: FinancialAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  bills: RecurringBill[];
}

function makeDefaultLocalProfile(): UserProfile {
  return {
    ownerId: 'local-user',
    displayName: 'Usuário',
    currency: 'BRL',
    monthlyIncomeGoal: 0,
    savingsRateTarget: 20,
    hideBalances: false,
    demoSeeded: false,
    onboardingCompleted: false,
    financialScore: 0,
    goal3Years: 24500,
  };
}

function loadLocalState(): LocalState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalState>;
      return {
        profile: parsed.profile || makeDefaultLocalProfile(),
        accounts: parsed.accounts || [],
        transactions: parsed.transactions || [],
        budgets: parsed.budgets || [],
        goals: parsed.goals || [],
        bills: parsed.bills || [],
      };
    }
  } catch {
    // ignore corrupt localStorage
  }
  return {
    profile: makeDefaultLocalProfile(),
    accounts: [],
    transactions: [],
    budgets: [],
    goals: [],
    bills: [],
  };
}

function addMonthsToISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1 + months, 1);
  const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
}

function readLaunchParams(): { autostart: boolean; tab: NavTab | null } {
  try {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const rawTab = params.get('tab');
    const validTabs: NavTab[] = ['patrimonio', 'objetivos', 'atividade', 'orcamento', 'stats'];
    const tab = rawTab && validTabs.includes(rawTab as NavTab) ? (rawTab as NavTab) : null;
    return { autostart, tab };
  } catch {
    return { autostart: false, tab: null };
  }
}

function makeAutostartDemoState(): LocalState {
  const monthKey = getCurrentMonthKey();
  const demo = buildDemoSeedData(monthKey);
  return {
    profile: {
      ...makeDefaultLocalProfile(),
      displayName: 'Brayan',
      monthlyIncomeGoal: 8600,
      savingsRateTarget: 25,
      onboardingCompleted: true,
      financialScore: 76,
      goal3Years: 45000,
      demoSeeded: true,
    },
    accounts: demo.accounts.map((a) => ({ ...a, ownerId: 'local-user' })),
    transactions: [
      ...demo.transactions.map((t) => ({ ...t, ownerId: 'local-user' })),
      {
        id: 'demo-tx-restaurante',
        ownerId: 'local-user',
        description: 'Jantar e delivery',
        type: 'despesa',
        amount: 640,
        category: 'Restaurantes',
        accountId: 'demo-cartao-bray',
        toAccountId: '',
        date: `${monthKey}-14`,
        status: 'pago',
        paymentMethod: 'credito',
        notes: 'Gastos variáveis do mês',
        installmentCurrent: 1,
        installmentTotal: 1,
      },
    ],
    budgets: [
      ...demo.budgets.map((b) => ({ ...b, ownerId: 'local-user' })),
      {
        id: 'demo-budget-restaurantes',
        ownerId: 'local-user',
        category: 'Restaurantes',
        month: monthKey,
        limitAmount: 500,
      },
    ],
    goals: [
      ...demo.goals.map((g) => ({ ...g, ownerId: 'local-user' })),
      {
        id: 'demo-goal-viagem',
        ownerId: 'local-user',
        name: 'Viagem para Florianópolis',
        category: 'Viagem',
        targetAmount: 4200,
        currentAmount: 3500,
        deadline: `${monthKey}-28`,
        color: '#00C8FF',
      },
      {
        id: 'demo-goal-curso',
        ownerId: 'local-user',
        name: 'Especialização em Produto',
        category: 'Educação',
        targetAmount: 2400,
        currentAmount: 2400,
        deadline: `${monthKey}-05`,
        color: '#3B82F6',
      },
    ],
    bills: [],
  };
}

function BrayFinApp() {
  const launchParams = useMemo(() => readLaunchParams(), []);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Local state (for instant app usage before signing in with Google)
  const [localState, setLocalState] = useState<LocalState>(() => {
    const existing = loadLocalState();
    if (launchParams.autostart && !existing.profile.onboardingCompleted) {
      return makeAutostartDemoState();
    }
    return existing;
  });

  // Cloud state
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudAccounts, setCloudAccounts] = useState<FinancialAccount[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<Budget[]>([]);
  const [cloudGoals, setCloudGoals] = useState<FinancialGoal[]>([]);
  const [cloudBills, setCloudBills] = useState<RecurringBill[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);

  const [splashDone, setSplashDone] = useState(() => launchParams.autostart);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>(() => launchParams.tab || 'patrimonio');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [monthKey] = useState(getCurrentMonthKey());
  const [toast, setToast] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Modal states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txEditing, setTxEditing] = useState<Transaction | null>(null);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('despesa');
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [accEditing, setAccEditing] = useState<FinancialAccount | null>(null);
  const [accDefaultType, setAccDefaultType] = useState<AccountType>('corrente');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetEditing, setBudgetEditing] = useState<Budget | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalEditing, setGoalEditing] = useState<FinancialGoal | null>(null);
  const [goalTemplate, setGoalTemplate] = useState<GoalTemplate | null>(null);
  const [depositGoal, setDepositGoal] = useState<FinancialGoal | null>(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [billEditing, setBillEditing] = useState<RecurringBill | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ label: string; run: () => Promise<void> } | null>(null);

  const notify = (text: string, kind: 'ok' | 'error' = 'ok') => {
    setToast({ text, kind });
    window.setTimeout(() => setToast((curr) => (curr?.text === text ? null : curr)), 3500);
  };

  // Persist local draft
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localState));
    } catch {
      // ignore quota
    }
  }, [localState, user]);

  // Firebase Auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setCloudProfile(null);
        setCloudAccounts([]);
        setCloudTransactions([]);
        setCloudBudgets([]);
        setCloudGoals([]);
        setCloudBills([]);
        setCloudLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  // Sync authenticated Firestore data
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    let cancelled = false;
    setCloudLoading(true);

    const userDocRef = doc(db, 'users', uid);

    (async () => {
      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          // If the user just completed onboarding locally, promote it to Firestore!
          const lp = localState.profile;
          const initial: UserProfile = {
            ownerId: uid,
            displayName: (lp.onboardingCompleted ? lp.displayName : user.displayName || 'Usuário').slice(0, LIMITS.displayName),
            currency: lp.currency || 'BRL',
            monthlyIncomeGoal: lp.monthlyIncomeGoal || 0,
            savingsRateTarget: lp.savingsRateTarget || 20,
            hideBalances: false,
            demoSeeded: false,
            onboardingCompleted: Boolean(lp.onboardingCompleted),
            financialScore: lp.financialScore || 0,
            goal3Years: lp.goal3Years || 24500,
            hasLoans: Boolean(lp.hasLoans),
            moneyKnowledge: (lp.moneyKnowledge || '').slice(0, 60),
            methodStatus: (lp.methodStatus || '').slice(0, 60),
            trackingFrequency: (lp.trackingFrequency || '').slice(0, 60),
            monthEndStatus: (lp.monthEndStatus || '').slice(0, 80),
            dream: (lp.dream || '').slice(0, 80),
            blocker: (lp.blocker || '').slice(0, 80),
            impulseGuilt: lp.impulseGuilt || 3,
            timeCommitment: (lp.timeCommitment || '').slice(0, 60),
          };
          const batch = writeBatch(db);
          batch.set(userDocRef, {
            ...initial,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          if (lp.onboardingCompleted && localState.accounts.length > 0) {
            for (const acc of localState.accounts.slice(0, 2)) {
              batch.set(doc(db, `users/${uid}/accounts/${acc.id}`), {
                ownerId: uid,
                name: acc.name.slice(0, LIMITS.accountName),
                institution: acc.institution.slice(0, LIMITS.institution),
                type: acc.type,
                initialBalance: acc.initialBalance,
                creditLimit: acc.creditLimit,
                closingDay: acc.closingDay,
                dueDay: acc.dueDay,
                color: acc.color,
                includeInTotal: acc.includeInTotal,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            for (const b of localState.budgets.slice(0, 5)) {
              batch.set(doc(db, `users/${uid}/budgets/${b.id}`), {
                ownerId: uid,
                category: b.category,
                month: b.month,
                limitAmount: b.limitAmount,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            for (const g of localState.goals.slice(0, 2)) {
              batch.set(doc(db, `users/${uid}/goals/${g.id}`), {
                ownerId: uid,
                name: g.name,
                category: g.category,
                targetAmount: g.targetAmount,
                currentAmount: g.currentAmount,
                deadline: g.deadline,
                color: g.color,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            for (const bill of localState.bills.slice(0, 10)) {
              batch.set(doc(db, `users/${uid}/bills/${bill.id}`), {
                ownerId: uid,
                title: bill.title,
                type: bill.type,
                amount: bill.amount,
                category: bill.category,
                accountId: bill.accountId,
                dueDay: bill.dueDay,
                active: bill.active,
                lastSettledMonth: bill.lastSettledMonth,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }

          await batch.commit();
          if (!cancelled) setCloudProfile(initial);
        } else if (!cancelled) {
          setCloudProfile(snap.data() as UserProfile);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('the client is offline') || msg.includes('unavailable')) {
          if (!cancelled) {
            notify('Sem conexão com a nuvem no momento. Exibindo modo local temporário.', 'error');
          }
        } else {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          } catch {
            if (!cancelled) {
              notify(parseFriendlyError(err), 'error');
            }
          }
        }
      } finally {
        if (!cancelled) setCloudLoading(false);
      }
    })();

    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) setCloudProfile(snap.data() as UserProfile);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );
    const unsubAccounts = onSnapshot(
      query(collection(db, `users/${uid}/accounts`), where('ownerId', '==', uid), limit(100)),
      (snap) => setCloudAccounts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FinancialAccount, 'id'>) }))),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/accounts`)
    );
    const unsubTx = onSnapshot(
      query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }));
        rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
        setCloudTransactions(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`)
    );
    const unsubBudgets = onSnapshot(
      query(collection(db, `users/${uid}/budgets`), where('ownerId', '==', uid), limit(200)),
      (snap) => setCloudBudgets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Budget, 'id'>) }))),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/budgets`)
    );
    const unsubGoals = onSnapshot(
      query(collection(db, `users/${uid}/goals`), where('ownerId', '==', uid), limit(100)),
      (snap) => setCloudGoals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FinancialGoal, 'id'>) }))),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/goals`)
    );
    const unsubBills = onSnapshot(
      query(collection(db, `users/${uid}/bills`), where('ownerId', '==', uid), limit(100)),
      (snap) => setCloudBills(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecurringBill, 'id'>) }))),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/bills`)
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubAccounts();
      unsubTx();
      unsubBudgets();
      unsubGoals();
      unsubBills();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid, user]);

  // Unified active source (cloud when signed in, local draft before login)
  const profile = user ? cloudProfile || localState.profile : localState.profile;
  const accounts = user ? cloudAccounts : localState.accounts;
  const transactions = user ? cloudTransactions : localState.transactions;
  const budgets = user ? cloudBudgets : localState.budgets;
  const goals = user ? cloudGoals : localState.goals;
  const bills = user ? cloudBills : localState.bills;

  const accountsWithBalance: AccountWithBalance[] = useMemo(
    () => computeAccountBalances(accounts, transactions, monthKey),
    [accounts, transactions, monthKey]
  );

  const summary = useMemo(
    () => computeMonthlySummary(accountsWithBalance, transactions, monthKey),
    [accountsWithBalance, transactions, monthKey]
  );

  const currency: CurrencyCode = profile.currency || 'BRL';
  const hideBalances = Boolean(profile.hideBalances);

  /* --- Auth --- */
  const handleLogin = async () => {
    setLoggingIn(true);
    try {
      await signInWithGoogle();
      notify('Conectado com Google! Seus dados estão sincronizados na nuvem.');
    } catch (err) {
      notify(parseFriendlyError(err), 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  /* --- Onboarding Completion --- */
  const handleCompleteOnboarding = async (res: OnboardingResult) => {
    const mainAccId = accounts[0]?.id || generateSafeId('acc');
    const needsMainAcc = accounts.length === 0;
    const deadline3y = `${new Date().getFullYear() + 3}-12-31`;
    const newBudgets: Budget[] = [];
    if (res.rentAmount > 0) newBudgets.push({ id: generateSafeId('bud'), ownerId: uid || 'local-user', category: 'Aluguel', month: monthKey, limitAmount: res.rentAmount });
    const subsTotal = res.subscriptions.reduce((s, x) => s + x.amount, 0);
    if (subsTotal > 0) newBudgets.push({ id: generateSafeId('bud'), ownerId: uid || 'local-user', category: 'Assinaturas', month: monthKey, limitAmount: subsTotal });
    if (res.transportBudget > 0) newBudgets.push({ id: generateSafeId('bud'), ownerId: uid || 'local-user', category: 'Transporte', month: monthKey, limitAmount: res.transportBudget });
    if (res.groceryBudget > 0) newBudgets.push({ id: generateSafeId('bud'), ownerId: uid || 'local-user', category: 'Mercado', month: monthKey, limitAmount: res.groceryBudget });
    if (res.restaurantBudget > 0) newBudgets.push({ id: generateSafeId('bud'), ownerId: uid || 'local-user', category: 'Restaurantes', month: monthKey, limitAmount: res.restaurantBudget });

    const newBills: RecurringBill[] = [];
    if (res.rentAmount > 0) {
      newBills.push({
        id: generateSafeId('bill'),
        ownerId: uid || 'local-user',
        title: 'Aluguel / Moradia',
        type: 'despesa',
        amount: res.rentAmount,
        category: 'Aluguel',
        accountId: mainAccId,
        dueDay: Math.max(1, Math.min(31, res.rentDueDay || 10)),
        active: true,
        lastSettledMonth: '',
      });
    }
    for (const sub of res.subscriptions) {
      if (sub.amount <= 0) continue;
      newBills.push({
        id: generateSafeId('bill'),
        ownerId: uid || 'local-user',
        title: sub.name,
        type: 'despesa',
        amount: sub.amount,
        category: 'Assinaturas',
        accountId: mainAccId,
        dueDay: 15,
        active: true,
        lastSettledMonth: '',
      });
    }

    const goal3yObj: FinancialGoal = {
      id: generateSafeId('goal'),
      ownerId: uid || 'local-user',
      name: 'Meta de economia em 3 anos',
      category: 'Liberdade Financeira',
      targetAmount: Math.max(1000, res.goal3Years),
      currentAmount: 0,
      deadline: deadline3y,
      color: '#00C8FF',
    };

    const profileUpdates = {
      displayName: res.name.slice(0, LIMITS.displayName),
      currency: res.currency,
      monthlyIncomeGoal: res.salary,
      savingsRateTarget: res.salary > 0 ? Math.min(100, Math.round(((res.goal3Years / 36) / res.salary) * 100)) : 20,
      onboardingCompleted: true,
      financialScore: res.financialScore,
      goal3Years: res.goal3Years,
      hasLoans: res.hasLoans,
      moneyKnowledge: res.moneyKnowledge.slice(0, 60),
      methodStatus: res.methodStatus.slice(0, 60),
      trackingFrequency: res.trackingFrequency.slice(0, 60),
      monthEndStatus: res.monthEndStatus.slice(0, 80),
      dream: res.dream.slice(0, 80),
      blocker: res.blocker.slice(0, 80),
      impulseGuilt: Math.max(1, Math.min(5, res.impulseGuilt || 3)),
      timeCommitment: res.timeCommitment.slice(0, 60),
    };

    if (uid) {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid), {
          ...profileUpdates,
          updatedAt: serverTimestamp(),
        });
        if (needsMainAcc) {
          batch.set(doc(db, `users/${uid}/accounts/${mainAccId}`), {
            ownerId: uid,
            name: 'Conta Principal',
            institution: 'Banco',
            type: 'corrente',
            initialBalance: 0,
            creditLimit: 0,
            closingDay: 0,
            dueDay: 0,
            color: '#1D72FF',
            includeInTotal: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (res.salary > 0 && transactions.filter((t) => t.date.startsWith(monthKey) && t.category === 'Salário').length === 0) {
          const txId = generateSafeId('tx');
          batch.set(doc(db, `users/${uid}/transactions/${txId}`), {
            ownerId: uid,
            description: 'Salário mensal',
            type: 'receita',
            amount: res.salary,
            category: 'Salário',
            accountId: mainAccId,
            toAccountId: '',
            date: getTodayISO(),
            status: 'pago',
            paymentMethod: 'transferencia',
            notes: 'Registrado no diagnóstico inicial',
            installmentCurrent: 1,
            installmentTotal: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const b of newBudgets) {
          batch.set(doc(db, `users/${uid}/budgets/${b.id}`), {
            ownerId: uid,
            category: b.category,
            month: b.month,
            limitAmount: b.limitAmount,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const bill of newBills) {
          batch.set(doc(db, `users/${uid}/bills/${bill.id}`), {
            ownerId: uid,
            title: bill.title,
            type: bill.type,
            amount: bill.amount,
            category: bill.category,
            accountId: bill.accountId,
            dueDay: bill.dueDay,
            active: bill.active,
            lastSettledMonth: bill.lastSettledMonth,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, `users/${uid}/goals/${goal3yObj.id}`), {
          ownerId: uid,
          name: goal3yObj.name,
          category: goal3yObj.category,
          targetAmount: goal3yObj.targetAmount,
          currentAmount: goal3yObj.currentAmount,
          deadline: goal3yObj.deadline,
          color: goal3yObj.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
    } else {
      const mainAcc: FinancialAccount = {
        id: mainAccId,
        ownerId: 'local-user',
        name: 'Conta Principal',
        institution: 'Banco',
        type: 'corrente',
        initialBalance: 0,
        creditLimit: 0,
        closingDay: 0,
        dueDay: 0,
        color: '#1D72FF',
        includeInTotal: true,
      };
      const salaryTx: Transaction[] =
        res.salary > 0
          ? [
              {
                id: generateSafeId('tx'),
                ownerId: 'local-user',
                description: 'Salário mensal',
                type: 'receita',
                amount: res.salary,
                category: 'Salário',
                accountId: mainAccId,
                toAccountId: '',
                date: getTodayISO(),
                status: 'pago',
                paymentMethod: 'transferencia',
                notes: 'Registrado no diagnóstico inicial',
                installmentCurrent: 1,
                installmentTotal: 1,
              },
            ]
          : [];

      setLocalState((prev) => ({
        profile: { ...prev.profile, ...profileUpdates },
        accounts: needsMainAcc ? [...prev.accounts, mainAcc] : prev.accounts,
        transactions: [...salaryTx, ...prev.transactions],
        budgets: [...newBudgets, ...prev.budgets.filter((b) => b.month !== monthKey)],
        goals: [goal3yObj, ...prev.goals],
        bills: [...newBills, ...prev.bills],
      }));
    }

    setShowOnboarding(false);
    setActiveTab('patrimonio');
    notify(`Tudo pronto, ${res.name}! Seu plano BrayFin está ativo.`);
  };

  /* --- Unified CRUD helpers (Firestore if signed in, localState otherwise) --- */
  const handleToggleHideBalances = async () => {
    if (uid) {
      await updateDoc(doc(db, 'users', uid), { hideBalances: !hideBalances, updatedAt: serverTimestamp() });
    } else {
      setLocalState((p) => ({ ...p, profile: { ...p.profile, hideBalances: !hideBalances } }));
    }
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlyIncomeGoal: number;
    savingsRateTarget: number;
  }) => {
    if (uid) {
      await updateDoc(doc(db, 'users', uid), { ...updates, updatedAt: serverTimestamp() });
    } else {
      setLocalState((p) => ({ ...p, profile: { ...p.profile, ...updates } }));
    }
    notify('Preferências salvas.');
  };

  const handleSaveAccount = async (values: AccountFormValues) => {
    if (uid) {
      if (accEditing) {
        await updateDoc(doc(db, `users/${uid}/accounts/${accEditing.id}`), { ...values, updatedAt: serverTimestamp() });
      } else {
        const id = generateSafeId('acc');
        await setDoc(doc(db, `users/${uid}/accounts/${id}`), {
          ownerId: uid,
          ...values,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      setLocalState((p) => ({
        ...p,
        accounts: accEditing
          ? p.accounts.map((a) => (a.id === accEditing.id ? { ...a, ...values } : a))
          : [...p.accounts, { id: generateSafeId('acc'), ownerId: 'local-user', ...values }],
      }));
    }
    notify(accEditing ? 'Conta atualizada.' : 'Conta cadastrada.');
  };

  const handleDeleteAccount = (acc: AccountWithBalance) => {
    const hasLinks =
      transactions.some((t) => t.accountId === acc.id || t.toAccountId === acc.id) ||
      bills.some((b) => b.accountId === acc.id);
    if (hasLinks) {
      notify('Exclua os lançamentos ou recorrências desta conta primeiro.', 'error');
      return;
    }
    setPendingDelete({
      label: acc.name,
      run: async () => {
        if (uid) await deleteDoc(doc(db, `users/${uid}/accounts/${acc.id}`));
        else setLocalState((p) => ({ ...p, accounts: p.accounts.filter((a) => a.id !== acc.id) }));
        notify('Conta excluída.');
      },
    });
  };

  const handleOpenNewTransaction = (defaultType: TransactionType = 'despesa') => {
    if (accounts.length === 0) {
      setAccEditing(null);
      setAccDefaultType('corrente');
      setAccModalOpen(true);
      notify('Cadastre sua primeira conta antes de lançar.');
      return;
    }
    setTxEditing(null);
    setTxDefaultType(defaultType);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = async (values: TransactionFormValues) => {
    if (txEditing) {
      const payload = {
        description: values.description,
        type: values.type,
        amount: values.amount,
        category: values.category,
        accountId: values.accountId,
        toAccountId: values.toAccountId,
        date: values.date,
        status: values.status,
        paymentMethod: values.paymentMethod,
        notes: values.notes,
        installmentCurrent: values.installmentCurrent,
        installmentTotal: values.installmentTotal,
      };
      if (uid) await updateDoc(doc(db, `users/${uid}/transactions/${txEditing.id}`), { ...payload, updatedAt: serverTimestamp() });
      else setLocalState((p) => ({ ...p, transactions: p.transactions.map((t) => (t.id === txEditing.id ? { ...t, ...payload } : t)) }));
      notify('Lançamento atualizado.');
    } else if (values.installments > 1 && values.type === 'despesa') {
      const perInstallment = Math.round((values.amount / values.installments) * 100) / 100;
      const newRows: Transaction[] = [];
      for (let i = 0; i < values.installments; i++) {
        newRows.push({
          id: generateSafeId('tx'),
          ownerId: uid || 'local-user',
          description: values.description,
          type: values.type,
          amount: perInstallment,
          category: values.category,
          accountId: values.accountId,
          toAccountId: '',
          date: addMonthsToISO(values.date, i),
          status: i === 0 ? values.status : 'pendente',
          paymentMethod: values.paymentMethod,
          notes: values.notes,
          installmentCurrent: i + 1,
          installmentTotal: values.installments,
        });
      }
      if (uid) {
        const batch = writeBatch(db);
        for (const r of newRows) {
          batch.set(doc(db, `users/${uid}/transactions/${r.id}`), { ...r, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        await batch.commit();
      } else {
        setLocalState((p) => ({ ...p, transactions: [...newRows, ...p.transactions] }));
      }
      notify(`${values.installments} parcelas registradas.`);
    } else {
      const row: Transaction = {
        id: generateSafeId('tx'),
        ownerId: uid || 'local-user',
        description: values.description,
        type: values.type,
        amount: values.amount,
        category: values.category,
        accountId: values.accountId,
        toAccountId: values.toAccountId,
        date: values.date,
        status: values.status,
        paymentMethod: values.paymentMethod,
        notes: values.notes,
        installmentCurrent: 1,
        installmentTotal: 1,
      };
      if (uid) await setDoc(doc(db, `users/${uid}/transactions/${row.id}`), { ...row, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      else setLocalState((p) => ({ ...p, transactions: [row, ...p.transactions] }));
      notify('Lançamento registrado.');
    }
  };

  const handleToggleTxStatus = async (tx: Transaction) => {
    const nextStatus = tx.status === 'pago' ? 'pendente' : 'pago';
    if (uid) await updateDoc(doc(db, `users/${uid}/transactions/${tx.id}`), { status: nextStatus, updatedAt: serverTimestamp() });
    else setLocalState((p) => ({ ...p, transactions: p.transactions.map((t) => (t.id === tx.id ? { ...t, status: nextStatus } : t)) }));
  };

  const handleDeleteTx = (tx: Transaction) => {
    setPendingDelete({
      label: tx.description,
      run: async () => {
        if (uid) await deleteDoc(doc(db, `users/${uid}/transactions/${tx.id}`));
        else setLocalState((p) => ({ ...p, transactions: p.transactions.filter((t) => t.id !== tx.id) }));
        notify('Lançamento excluído.');
      },
    });
  };

  const handleSaveBudget = async (values: { category: string; month: string; limitAmount: number }) => {
    if (uid) {
      if (budgetEditing) await updateDoc(doc(db, `users/${uid}/budgets/${budgetEditing.id}`), { ...values, updatedAt: serverTimestamp() });
      else {
        const id = generateSafeId('bud');
        await setDoc(doc(db, `users/${uid}/budgets/${id}`), { ownerId: uid, ...values, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
    } else {
      setLocalState((p) => ({
        ...p,
        budgets: budgetEditing
          ? p.budgets.map((b) => (b.id === budgetEditing.id ? { ...b, ...values } : b))
          : [...p.budgets, { id: generateSafeId('bud'), ownerId: 'local-user', ...values }],
      }));
    }
    notify('Orçamento salvo.');
  };

  const handleCopyPrevBudgets = async () => {
    const prevKey = shiftMonthKey(monthKey, -1);
    const prevItems = budgets.filter((b) => b.month === prevKey);
    if (prevItems.length === 0) return;
    if (uid) {
      const batch = writeBatch(db);
      for (const b of prevItems) {
        const id = generateSafeId('bud');
        batch.set(doc(db, `users/${uid}/budgets/${id}`), { ownerId: uid, category: b.category, month: monthKey, limitAmount: b.limitAmount, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
      await batch.commit();
    } else {
      const copies = prevItems.map((b) => ({ ...b, id: generateSafeId('bud'), month: monthKey }));
      setLocalState((p) => ({ ...p, budgets: [...p.budgets, ...copies] }));
    }
    notify('Orçamentos copiados do mês anterior.');
  };

  const handleSaveGoal = async (values: {
    name: string;
    category: string;
    targetAmount: number;
    currentAmount: number;
    deadline: string;
    color: string;
  }) => {
    if (uid) {
      if (goalEditing) await updateDoc(doc(db, `users/${uid}/goals/${goalEditing.id}`), { ...values, updatedAt: serverTimestamp() });
      else {
        const id = generateSafeId('goal');
        await setDoc(doc(db, `users/${uid}/goals/${id}`), { ownerId: uid, ...values, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
    } else {
      setLocalState((p) => ({
        ...p,
        goals: goalEditing
          ? p.goals.map((g) => (g.id === goalEditing.id ? { ...g, ...values } : g))
          : [...p.goals, { id: generateSafeId('goal'), ownerId: 'local-user', ...values }],
      }));
    }
    notify('Meta salva.');
  };

  const handleDepositGoal = async (goal: FinancialGoal, deltaAmount: number) => {
    const nextVal = Math.max(0, Math.min(LIMITS.maxMoney, Math.round((goal.currentAmount + deltaAmount) * 100) / 100));
    if (uid) await updateDoc(doc(db, `users/${uid}/goals/${goal.id}`), { currentAmount: nextVal, updatedAt: serverTimestamp() });
    else setLocalState((p) => ({ ...p, goals: p.goals.map((g) => (g.id === goal.id ? { ...g, currentAmount: nextVal } : g)) }));
    notify(
      deltaAmount < 0
        ? 'Resgate registrado na meta.'
        : nextVal >= goal.targetAmount
          ? `Parabéns! Você concluiu a meta "${goal.name}".`
          : 'Aporte registrado!'
    );
  };

  const handleSaveBill = async (values: {
    title: string;
    type: 'receita' | 'despesa';
    amount: number;
    category: string;
    accountId: string;
    dueDay: number;
  }) => {
    if (uid) {
      if (billEditing) {
        await updateDoc(doc(db, `users/${uid}/bills/${billEditing.id}`), {
          ...values,
          active: billEditing.active,
          lastSettledMonth: billEditing.lastSettledMonth,
          updatedAt: serverTimestamp(),
        });
      } else {
        const id = generateSafeId('bill');
        await setDoc(doc(db, `users/${uid}/bills/${id}`), {
          ownerId: uid,
          ...values,
          active: true,
          lastSettledMonth: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      setLocalState((p) => ({
        ...p,
        bills: billEditing
          ? p.bills.map((b) => (b.id === billEditing.id ? { ...b, ...values } : b))
          : [...p.bills, { id: generateSafeId('bill'), ownerId: 'local-user', ...values, active: true, lastSettledMonth: '' }],
      }));
    }
    notify('Recorrência salva.');
  };

  const handleSettleBill = async (bill: RecurringBill) => {
    const txId = generateSafeId('tx');
    const dateStr = `${monthKey}-${String(Math.min(28, bill.dueDay)).padStart(2, '0')}`;
    const newTx: Transaction = {
      id: txId,
      ownerId: uid || 'local-user',
      description: bill.title.slice(0, LIMITS.description),
      type: bill.type,
      amount: bill.amount,
      category: bill.category,
      accountId: bill.accountId,
      toAccountId: '',
      date: dateStr.length === 10 ? dateStr : getTodayISO(),
      status: 'pago',
      paymentMethod: 'boleto',
      notes: 'Baixado das contas fixas',
      installmentCurrent: 1,
      installmentTotal: 1,
    };
    if (uid) {
      const batch = writeBatch(db);
      batch.set(doc(db, `users/${uid}/transactions/${txId}`), { ...newTx, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      batch.update(doc(db, `users/${uid}/bills/${bill.id}`), { lastSettledMonth: monthKey, updatedAt: serverTimestamp() });
      await batch.commit();
    } else {
      setLocalState((p) => ({
        ...p,
        transactions: [newTx, ...p.transactions],
        bills: p.bills.map((b) => (b.id === bill.id ? { ...b, lastSettledMonth: monthKey } : b)),
      }));
    }
    notify(`${bill.title} pago e lançado no extrato!`);
  };

  const handleToggleBillActive = async (bill: RecurringBill) => {
    if (uid) await updateDoc(doc(db, `users/${uid}/bills/${bill.id}`), { active: !bill.active, updatedAt: serverTimestamp() });
    else setLocalState((p) => ({ ...p, bills: p.bills.map((b) => (b.id === bill.id ? { ...b, active: !b.active } : b)) }));
  };

  const handleExportBackup = () => {
    const payload = { exportedAt: new Date().toISOString(), app: 'BrayFin by Bray Tech', profile, accounts, transactions, budgets, goals, bills };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brayfin-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON exportado.');
  };

  if (!splashDone || !authReady || (user && cloudLoading)) {
    return <SplashScreen onFinish={() => setSplashDone(true)} />;
  }

  // First-time users OR when user taps "Refazer diagnóstico" go straight into the App Onboarding Flow!
  if (showOnboarding || !profile.onboardingCompleted) {
    return (
      <OnboardingFlow
        initialName={profile.displayName !== 'Usuário' ? profile.displayName : user?.displayName || ''}
        initialCurrency={currency}
        isSignedIn={Boolean(user)}
        loggingIn={loggingIn}
        onLogin={handleLogin}
        onComplete={handleCompleteOnboarding}
        onSkipToApp={profile.onboardingCompleted ? () => setShowOnboarding(false) : undefined}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#04070F] text-slate-100 flex justify-center sm:py-4 sm:px-4">
      {/* Native Mobile App Frame (full-screen on mobile, sleek centered app window on desktop) */}
      <div className="w-full max-w-[460px] md:max-w-[780px] min-h-[100dvh] sm:min-h-0 sm:h-[calc(100dvh-2rem)] sm:max-h-[920px] sm:rounded-[2rem] bg-[#060B16] sm:border sm:border-[#1A2847] sm:shadow-2xl sm:shadow-black/70 flex flex-col relative overflow-hidden">
        {/* Compact App Top Bar */}
        <header className="sticky top-0 z-30 h-[72px] bg-[#060B16]/95 backdrop-blur-md border-b border-[#1A2847]/80 px-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img
              src="/assets/brayfin-logo-mark-clean.png"
              alt="BrayFin"
              className="h-12 sm:h-[52px] w-auto object-contain shrink-0 select-none pointer-events-none border-0 bg-transparent shadow-none"
              draggable={false}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-[#00C8FF] leading-none">BrayFin</p>
              <p className="text-[15px] font-bold text-white leading-snug mt-0.5 truncate">
                Olá, {profile.displayName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleHideBalances}
              aria-label={hideBalances ? 'Mostrar valores' : 'Ocultar valores'}
              className="p-2 rounded-xl bg-[#0A1122] border border-[#1A2847] text-slate-300 hover:text-white cursor-pointer"
            >
              {hideBalances ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              aria-label="Perfil e suporte Bray Tech"
              className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1D72FF] to-[#00C8FF] text-white font-bold text-xs flex items-center justify-center shadow-md shadow-[#1D72FF]/25 cursor-pointer shrink-0"
            >
              {(profile.displayName || 'U').trim().charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        {/* Scrollable App Viewport */}
        <main className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
          {toast && (
            <div
              role="status"
              className={`mb-4 px-4 py-2.5 rounded-2xl border text-xs font-medium ${
                toast.kind === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  : 'bg-[#1D72FF]/15 border-[#1D72FF]/40 text-[#B8EEFF]'
              }`}
            >
              {toast.text}
            </div>
          )}

          {activeTab === 'patrimonio' && (
            <WealthView
              accounts={accountsWithBalance}
              transactions={transactions}
              goals={goals}
              currency={currency}
              hideBalances={hideBalances}
              isSignedIn={Boolean(user)}
              onLogin={handleLogin}
              onToggleHideBalances={handleToggleHideBalances}
              onNewAccount={(t = 'corrente') => {
                setAccEditing(null);
                setAccDefaultType(t);
                setAccModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setAccEditing(acc);
                setAccDefaultType(acc.type);
                setAccModalOpen(true);
              }}
              onNewTransaction={(t = 'receita') => handleOpenNewTransaction(t)}
              onOpenGoals={() => setActiveTab('objetivos')}
            />
          )}

          {activeTab === 'objetivos' && (
            <ObjectivesView
              profile={profile}
              goals={goals}
              transactions={transactions}
              budgets={budgets}
              bills={bills}
              monthKey={monthKey}
              currentNetWorth={
                accountsWithBalance.filter((a) => a.type !== 'cartao').reduce((s, a) => s + a.currentBalance, 0) -
                accountsWithBalance.filter((a) => a.type === 'cartao').reduce((s, a) => s + Math.max(0, -a.currentBalance), 0)
              }
              monthlySurplus={summary.monthNet}
              currency={currency}
              hideBalances={hideBalances}
              onNewGoal={(template) => {
                setGoalEditing(null);
                setGoalTemplate(template || null);
                setGoalModalOpen(true);
              }}
              onEditGoal={(g) => {
                setGoalEditing(g);
                setGoalTemplate(null);
                setGoalModalOpen(true);
              }}
              onDeleteGoal={(g) =>
                setPendingDelete({
                  label: g.name,
                  run: async () => {
                    if (uid) await deleteDoc(doc(db, `users/${uid}/goals/${g.id}`));
                    else setLocalState((p) => ({ ...p, goals: p.goals.filter((x) => x.id !== g.id) }));
                    notify('Meta excluída.');
                  },
                })
              }
              onDepositGoal={(g) => setDepositGoal(g)}
              onNewLoan={() => handleOpenNewTransaction('despesa')}
              onStartOnboarding={() => setShowOnboarding(true)}
            />
          )}

          {activeTab === 'atividade' && (
            <ActivityView
              accounts={accountsWithBalance}
              transactions={transactions}
              bills={bills}
              monthKey={monthKey}
              currency={currency}
              hideBalances={hideBalances}
              onNewTransaction={handleOpenNewTransaction}
              onEditTransaction={(tx) => {
                setTxEditing(tx);
                setTxDefaultType(tx.type);
                setTxModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTx}
              onToggleTxStatus={handleToggleTxStatus}
              onSettleBill={handleSettleBill}
              onNewAccount={(t = 'corrente') => {
                setAccEditing(null);
                setAccDefaultType(t);
                setAccModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setAccEditing(acc);
                setAccDefaultType(acc.type);
                setAccModalOpen(true);
              }}
            />
          )}

          {activeTab === 'orcamento' && (
            <MonthlyBudgetView
              profile={profile}
              budgets={budgets}
              transactions={transactions}
              bills={bills}
              summary={summary}
              monthKey={monthKey}
              currency={currency}
              hideBalances={hideBalances}
              onNewBudget={() => {
                setBudgetEditing(null);
                setBudgetModalOpen(true);
              }}
              onEditBudget={(b) => {
                setBudgetEditing(b);
                setBudgetModalOpen(true);
              }}
              onNewBill={() => {
                if (accounts.length === 0) {
                  setAccEditing(null);
                  setAccDefaultType('corrente');
                  setAccModalOpen(true);
                  return;
                }
                setBillEditing(null);
                setBillModalOpen(true);
              }}
              onSettleBill={handleSettleBill}
              onCopyPreviousMonth={handleCopyPrevBudgets}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              profile={profile}
              transactions={transactions}
              monthKey={monthKey}
              currency={currency}
              hideBalances={hideBalances}
            />
          )}
        </main>

        {/* Native App Bottom Tab Bar matching the 5 reference screens */}
        <nav
          aria-label="Navegação principal do aplicativo"
          className="fixed sm:absolute bottom-0 left-0 right-0 z-30 h-[68px] bg-[#070C18]/95 backdrop-blur-md border-t border-[#1A2847] px-1 flex items-center justify-around"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {(
            [
              { id: 'patrimonio', label: 'Patrimônio', icon: Diamond },
              { id: 'objetivos', label: 'Objetivos', icon: Target },
              { id: 'atividade', label: 'Atividade', icon: ArrowLeftRight },
              { id: 'orcamento', label: 'Orçamento', icon: Calendar },
              { id: 'stats', label: 'Stats', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const hasPending =
              item.id === 'atividade' &&
              (transactions.some((t) => t.status === 'pendente' && t.date <= getTodayISO()) ||
                bills.some((b) => b.active && b.lastSettledMonth !== monthKey));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 flex-1 h-full text-[10px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[#00C8FF]' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {hasPending && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#070C18]" />
                  )}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* CRUD Modals */}
      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        accounts={accounts}
        editing={txEditing}
        defaultType={txDefaultType}
        onSubmit={handleSaveTransaction}
      />
      <AccountModal
        open={accModalOpen}
        onClose={() => setAccModalOpen(false)}
        editing={accEditing}
        defaultType={accDefaultType}
        onSubmit={handleSaveAccount}
      />
      <BudgetModal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        editing={budgetEditing}
        monthKey={monthKey}
        onSubmit={handleSaveBudget}
      />
      <GoalModal
        open={goalModalOpen}
        onClose={() => {
          setGoalModalOpen(false);
          setGoalTemplate(null);
        }}
        editing={goalEditing}
        initialTemplate={goalTemplate}
        currency={currency}
        onSubmit={handleSaveGoal}
      />
      <DepositModal
        goal={depositGoal}
        currency={currency}
        monthlySurplus={summary.monthNet}
        onClose={() => setDepositGoal(null)}
        onConfirm={handleDepositGoal}
      />
      <BillModal
        open={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        accounts={accounts}
        editing={billEditing}
        onSubmit={handleSaveBill}
      />
      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        label={pendingDelete?.label || ''}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete) await pendingDelete.run();
        }}
      />

      {/* Profile, Settings & Bray Tech Support Modal */}
      <Modal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="Perfil & Suporte"
        subtitle="Preferências da conta, diagnóstico financeiro e canais Bray Tech."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="bg-[#04070F] border border-[#1A2847] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1D72FF] to-[#00C8FF] text-white flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{profile.displayName}</p>
                <p className="text-xs text-slate-400">
                  {user ? 'Sincronizado com Google' : 'Modo local (sem login)'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setProfileModalOpen(false);
                  setShowOnboarding(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131F3A] text-xs font-medium text-[#00C8FF] cursor-pointer"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
                Diagnóstico
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1A2847] text-xs font-medium text-slate-300 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={loggingIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D72FF] text-xs font-semibold text-white cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Entrar
                </button>
              )}
            </div>
          </div>

          <AboutView
            profile={profile}
            onSaveProfile={handleSaveProfile}
            onExportBackup={handleExportBackup}
          />
        </div>
      </Modal>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrayFinApp />
    </ErrorBoundary>
  );
}
