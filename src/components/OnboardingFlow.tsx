import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Briefcase,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  CircleHelp,
  Clock,
  Coins,
  Delete,
  Flame,
  Fuel,
  Home,
  Lightbulb,
  Lock,
  Maximize2,
  Repeat,
  Search,
  Shield,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  TrendingUp,
  Tv,
  Utensils,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type { CurrencyCode, OnboardingResult, SubscriptionPick } from '../types';
import { CURRENCY_OPTIONS, SUBSCRIPTION_PRESETS } from '../lib/constants';
import {
  formatCurrency,
  formatMoneyDraftDisplay,
  formatWholeCurrency,
  getCurrencySymbol,
  parseFlexibleMoney,
  sanitizeMoneyDraft,
} from '../lib/format';
import { BrandIcon } from './BrandIcon';
import { CircularRing, ScoreGauge } from './CircularGauge';

type StepId =
  | 'name'
  | 'knowledge'
  | 'tracking'
  | 'monthEnd'
  | 'method'
  | 'welcome'
  | 'currency'
  | 'salary'
  | 'rent'
  | 'subscriptions'
  | 'transport'
  | 'grocery'
  | 'restaurants'
  | 'analyzing'
  | 'budgetAnalysis'
  | 'projection'
  | 'refineIntro'
  | 'dream'
  | 'blocker'
  | 'otherFixed'
  | 'guilt'
  | 'persistence'
  | 'roadmap'
  | 'time'
  | 'goal3y'
  | 'potentialStudy'
  | 'potentialResult';

const STEP_ORDER: StepId[] = [
  'name',
  'knowledge',
  'tracking',
  'monthEnd',
  'method',
  'welcome',
  'currency',
  'salary',
  'rent',
  'subscriptions',
  'transport',
  'grocery',
  'restaurants',
  'analyzing',
  'budgetAnalysis',
  'projection',
  'refineIntro',
  'dream',
  'blocker',
  'otherFixed',
  'guilt',
  'persistence',
  'roadmap',
  'time',
  'goal3y',
  'potentialStudy',
  'potentialResult',
];

const QUIZ_PHASE_1: StepId[] = ['name', 'knowledge', 'tracking', 'monthEnd', 'method'];
const QUIZ_PHASE_2: StepId[] = ['dream', 'blocker', 'otherFixed', 'guilt', 'persistence', 'time'];

type FreqMode = 'weekly' | 'varies';

interface OnboardingFlowProps {
  initialName?: string;
  initialCurrency?: CurrencyCode;
  isSignedIn: boolean;
  loggingIn: boolean;
  onLogin: () => void;
  onComplete: (result: OnboardingResult) => Promise<void> | void;
  onSkipToApp?: () => void;
}

interface SubMeta extends SubscriptionPick {
  dueDay: number;
}

const OTHER_FIXED_OPTIONS = [
  { id: 'telefone', label: 'Telefone', icon: Smartphone },
  { id: 'internet', label: 'Internet', icon: Wifi },
  { id: 'seguro', label: 'Seguro do carro', icon: Shield },
  { id: 'combustivel', label: 'Combustível', icon: Fuel },
] as const;

const KNOWLEDGE_OPTIONS = [
  {
    label: 'Nem tenho coragem de olhar meu saldo',
    icon: X,
    feedbackTitle: 'A gente resolve isso junto',
    feedbackBody: 'Olhar o saldo sem julgamento é o primeiro passo. No BrayFin tudo fica simples e visual.',
  },
  {
    label: 'Mais ou menos',
    icon: CircleHelp,
    feedbackTitle: 'Você já tem uma noção',
    feedbackBody: 'Com os números claros em um só lugar, você vai saber exatamente para onde vai cada centavo.',
  },
  {
    label: 'Muito bem',
    icon: Sparkles,
    feedbackTitle: 'Ótima base!',
    feedbackBody: 'Vamos transformar essa clareza em economia real e metas mensais automáticas.',
  },
  {
    label: 'Até o último centavo!',
    icon: Star,
    feedbackTitle: 'Excelente controle!',
    feedbackBody: 'O BrayFin vai acelerar suas projeções de longo prazo e deixar sua rotina ainda mais prática.',
  },
] as const;

const TRACKING_OPTIONS = [
  {
    label: 'Não toda semana',
    icon: Calendar,
    feedbackTitle: 'Tudo bem começar devagar',
    feedbackBody: 'Com poucos segundos por dia você cria o hábito e evita surpresas no final do mês.',
  },
  {
    label: '1 vez por semana',
    icon: Calendar,
    feedbackTitle: 'Bom ritmo inicial',
    feedbackBody: 'Revisar uma vez por semana já ajuda a frear gastos pequenos que somam muito no mês.',
  },
  {
    label: 'Várias vezes por semana',
    icon: Calendar,
    feedbackTitle: 'Consistência de ouro',
    feedbackBody: 'Quem acompanha com frequência economiza em média muito mais sem precisar cortar tudo.',
  },
  {
    label: 'Todos os dias',
    icon: Flame,
    feedbackTitle: 'Disciplina admirável!',
    feedbackBody: 'Registrar no BrayFin leva de 5 a 10 segundos para acompanhar o seu ritmo diário.',
  },
] as const;

const MONTH_END_OPTIONS = [
  {
    label: 'Muitas vezes fico no vermelho',
    icon: Wallet,
    feedbackTitle: 'Vamos virar esse jogo',
    feedbackBody: 'Separando gastos fixos e limites simples, você retoma o fôlego já nos próximos meses.',
  },
  {
    label: 'Sobra um pouquinho',
    icon: Coins,
    feedbackTitle: 'Já existe espaço para crescer',
    feedbackBody: 'Pequenos ajustes nos gastos variáveis podem dobrar o que sobra no seu bolso todo mês.',
  },
  {
    label: 'Consigo guardar um pouco',
    icon: Coins,
    feedbackTitle: 'Caminho sólido!',
    feedbackBody: 'Agora é hora de dar propósito a cada real guardado com metas claras e projeções reais.',
  },
  {
    label: 'Poupo / invisto boa parte do meu salário',
    icon: Sparkles,
    feedbackTitle: 'Nível avançado!',
    feedbackBody: 'Vamos mostrar o quanto essa disciplina pode render em 10, 20 e 30 anos.',
  },
] as const;

const METHOD_OPTIONS = [
  {
    label: 'Não, nenhum',
    icon: X,
    feedbackTitle: 'Você encontrou o método certo',
    feedbackBody: 'O BrayFin organiza sua renda em envelopes claros para você nunca mais perder o controle.',
  },
  {
    label: 'Sim, mas não funciona',
    icon: CircleHelp,
    feedbackTitle: 'A culpa não é sua',
    feedbackBody: 'Planilhas complicadas dão trabalho demais. Um painel visual e rápido faz o método durar.',
  },
  {
    label: 'Sim, e funciona',
    icon: Check,
    feedbackTitle: 'Perfeito!',
    feedbackBody: 'Você pode trazer seu método para o BrayFin e ganhar gráficos automáticos e metas de patrimônio.',
  },
] as const;

const TIME_OPTIONS = [
  {
    label: '2 minutos por dia',
    icon: Clock,
    feedbackTitle: 'Mais que suficiente',
    feedbackBody: 'Registrar um gasto leva de 5 a 10 segundos no BrayFin.',
  },
  {
    label: '5 minutos por dia',
    icon: Clock,
    feedbackTitle: 'Tempo ideal',
    feedbackBody: 'Em 5 minutos você lança seus gastos, confere os limites e dorme tranquilo.',
  },
  {
    label: '15 minutos por semana',
    icon: Calendar,
    feedbackTitle: 'Prático e eficiente',
    feedbackBody: 'Um check-in semanal no painel de Orçamento mantém todo o mês nos trilhos.',
  },
  {
    label: 'O mínimo possível',
    icon: Zap,
    feedbackTitle: 'Pensado para você',
    feedbackBody: 'Seus gastos fixos ficam prontos todo mês. Você só anota o que varia.',
  },
] as const;

function calcFinancialScore(data: {
  moneyKnowledge: string;
  methodStatus: string;
  trackingFrequency: string;
  monthEndStatus: string;
  hasLoans: boolean;
  savingsRatio: number;
  timeCommitment: string;
  persistence: number;
}): number {
  let score = 46;
  if (data.moneyKnowledge === 'Até o último centavo!') score += 11;
  else if (data.moneyKnowledge === 'Muito bem') score += 8;
  else if (data.moneyKnowledge === 'Mais ou menos') score += 5;

  if (data.methodStatus === 'Sim, e funciona') score += 10;
  else if (data.methodStatus === 'Sim, mas não funciona') score += 4;

  if (data.trackingFrequency === 'Todos os dias') score += 8;
  else if (data.trackingFrequency === 'Várias vezes por semana') score += 6;
  else if (data.trackingFrequency === '1 vez por semana') score += 3;

  if (data.monthEndStatus === 'Poupo / invisto boa parte do meu salário') score += 12;
  else if (data.monthEndStatus === 'Consigo guardar um pouco') score += 8;
  else if (data.monthEndStatus === 'Sobra um pouquinho') score += 4;

  if (!data.hasLoans) score += 3;
  if (data.savingsRatio >= 0.2) score += 6;
  else if (data.savingsRatio >= 0.1) score += 3;
  if (data.timeCommitment === '5 minutos por dia' || data.timeCommitment === '2 minutos por dia') score += 2;
  if (data.persistence >= 4) score += 3;

  return Math.max(38, Math.min(96, score));
}

function futureValue(monthly: number, annualRate: number, years: number): number {
  if (monthly <= 0) return 0;
  const r = annualRate / 12;
  const n = years * 12;
  return Math.round(monthly * ((Math.pow(1 + r, n) - 1) / r));
}

function TactileKeypad({
  onDigit,
  onBackspace,
}: {
  onDigit: (d: string) => void;
  onBackspace: () => void;
}) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'];
  return (
    <div className="grid grid-cols-3 gap-2 pt-1">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => (k === 'del' ? onBackspace() : onDigit(k))}
          className="h-12 rounded-xl bg-[#0F182E] hover:bg-[#162444] active:scale-95 border border-[#1A2847] text-white font-semibold text-lg font-mono transition-all flex items-center justify-center cursor-pointer select-none"
          aria-label={k === 'del' ? 'Apagar dígito' : `Digitar ${k}`}
        >
          {k === 'del' ? <Delete className="w-5 h-5 text-slate-300" /> : k}
        </button>
      ))}
    </div>
  );
}

function DayPickerGrid({
  selectedDay,
  onSelect,
}: {
  selectedDay: number;
  onSelect: (day: number) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
        const active = selectedDay === day;
        return (
          <button
            key={day}
            type="button"
            onClick={() => onSelect(day)}
            className={`h-9 rounded-full text-xs font-mono font-semibold transition-all cursor-pointer active:scale-95 ${
              active
                ? 'bg-[#1D72FF] text-white shadow-md shadow-[#1D72FF]/30'
                : 'bg-[#131F3A] text-slate-300 hover:bg-[#1D2E54]'
            }`}
          >
            {day}
          </button>
        );
      })}
    </div>
  );
}

function BudgetFlowBreakdown({
  salary,
  items,
  currency,
  compact = false,
}: {
  salary: number;
  items: { label: string; value: number; color: string }[];
  currency: CurrencyCode;
  compact?: boolean;
}) {
  const activeItems = items.filter((i) => i.value > 0);
  const totalOut = activeItems.reduce((s, i) => s + i.value, 0);
  const baseTotal = Math.max(salary, totalOut, 1);

  const svgH = compact ? 196 : 248;
  const svgW = 360;
  const leftX = 18;
  const leftW = 14;
  const rightX = 200;
  const rightW = 12;
  const topPad = 14;
  const usableH = svgH - topPad * 2;
  const gap = activeItems.length > 1 ? 6 : 0;
  const totalGap = gap * Math.max(0, activeItems.length - 1);
  const availH = Math.max(40, usableH - totalGap);

  let yLeft = topPad;
  let yRight = topPad;

  const flows = activeItems.map((item) => {
    const ratio = item.value / baseTotal;
    const hLeft = Math.max(4, ratio * usableH);
    const hRight = Math.max(12, (item.value / Math.max(totalOut, 1)) * availH);

    const ly0 = yLeft;
    const ly1 = Math.min(topPad + usableH, yLeft + hLeft);
    yLeft += hLeft;

    const ry0 = yRight;
    const ry1 = ry0 + hRight;
    yRight += hRight + gap;

    const midX = (leftX + leftW + rightX) / 2;
    const d = [
      `M ${leftX + leftW} ${ly0}`,
      `C ${midX} ${ly0}, ${midX} ${ry0}, ${rightX} ${ry0}`,
      `L ${rightX} ${ry1}`,
      `C ${midX} ${ry1}, ${midX} ${ly1}, ${leftX + leftW} ${ly1}`,
      'Z',
    ].join(' ');

    return {
      ...item,
      pct: Math.round((item.value / baseTotal) * 100),
      d,
      ry0,
      ry1,
      ryMid: (ry0 + ry1) / 2,
    };
  });

  if (activeItems.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-slate-400">
        Preencha seu salário e despesas para visualizar o fluxo do seu dinheiro.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="salary-bar-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00C8FF" />
            <stop offset="100%" stopColor="#1D72FF" />
          </linearGradient>
        </defs>

        {/* Source bar: Salary */}
        <rect
          x={leftX}
          y={topPad}
          width={leftW}
          height={usableH}
          rx={6}
          fill="url(#salary-bar-grad)"
        />

        {/* Flow ribbons */}
        {flows.map((f) => (
          <g key={f.label}>
            <path d={f.d} fill={f.color} fillOpacity={0.34} />
            <rect x={rightX} y={f.ry0} width={rightW} height={Math.max(4, f.ry1 - f.ry0)} rx={5} fill={f.color} />
            <text
              x={rightX + rightW + 8}
              y={f.ryMid - 3}
              fill="#F1F5F9"
              fontSize={compact ? '11' : '12'}
              fontWeight="700"
              fontFamily="system-ui, sans-serif"
              dominantBaseline="middle"
            >
              {f.label} · {f.pct}%
            </text>
            <text
              x={rightX + rightW + 8}
              y={f.ryMid + 10}
              fill="#94A3B8"
              fontSize={compact ? '9.5' : '10.5'}
              fontFamily="ui-monospace, monospace"
              dominantBaseline="middle"
            >
              {formatWholeCurrency(f.value, currency)}
            </text>
          </g>
        ))}
      </svg>

      {/* Proportional stacked bar */}
      <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#131F3A]">
        {flows.map((f) => (
          <div
            key={f.label}
            className="h-full transition-all duration-500"
            style={{
              width: `${Math.max(2, (f.value / baseTotal) * 100)}%`,
              backgroundColor: f.color,
            }}
            title={`${f.label}: ${f.pct}%`}
          />
        ))}
      </div>
    </div>
  );
}

export function OnboardingFlow({
  initialName = '',
  initialCurrency = 'BRL',
  isSignedIn,
  loggingIn,
  onLogin,
  onComplete,
  onSkipToApp,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<StepId>('name');

  // Phase 1: Profile quiz
  const [name, setName] = useState(initialName.split(' ')[0] || '');
  const [moneyKnowledge, setMoneyKnowledge] = useState('');
  const [trackingFrequency, setTrackingFrequency] = useState('');
  const [monthEndStatus, setMonthEndStatus] = useState('');
  const [methodStatus, setMethodStatus] = useState('');

  // Phase 3: Currency & Envelopes
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [salaryStr, setSalaryStr] = useState('0');
  const [salaryConfirmedFlash, setSalaryConfirmedFlash] = useState(false);

  const [rentStr, setRentStr] = useState('0');
  const [rentDueDay, setRentDueDay] = useState(10);
  const [rentSubStep, setRentSubStep] = useState<'amount' | 'day'>('amount');

  const [selectedSubs, setSelectedSubs] = useState<Record<string, SubMeta>>({});
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subPriceDraft, setSubPriceDraft] = useState('');
  const [subDueDay, setSubDueDay] = useState(10);

  const [transportStr, setTransportStr] = useState('0');

  const [groceryStr, setGroceryStr] = useState('0');
  const [grocerySubStep, setGrocerySubStep] = useState<'amount' | 'freq'>('amount');
  const [groceryFreq, setGroceryFreq] = useState<FreqMode>('weekly');

  const [restaurantStr, setRestaurantStr] = useState('0');
  const [restaurantSubStep, setRestaurantSubStep] = useState<'amount' | 'freq'>('amount');
  const [restaurantFreq, setRestaurantFreq] = useState<FreqMode>('weekly');

  // Phase 4: Analysis
  const [analysisStage, setAnalysisStage] = useState(0);
  const [flowExpanded, setFlowExpanded] = useState(false);

  // Phase 5: Refinement quiz
  const [dream, setDream] = useState('');
  const [blocker, setBlocker] = useState('');
  const [otherFixed, setOtherFixed] = useState<string[]>([]);
  const [impulseGuilt, setImpulseGuilt] = useState<number>(0);
  const [persistence, setPersistence] = useState<number>(0);
  const [timeCommitment, setTimeCommitment] = useState('');
  const [goal3Years, setGoal3Years] = useState(24500);
  const [goalInitialized, setGoalInitialized] = useState(false);

  // Phase 6: Potential study (3 notification questions)
  const [studyProgress, setStudyProgress] = useState(0);
  const [studyQIndex, setStudyQIndex] = useState<0 | 1 | 2 | 3>(0);
  const [electricAnswer, setElectricAnswer] = useState('');
  const [hasLoans, setHasLoans] = useState<boolean>(false);
  const [loansAnswered, setLoansAnswered] = useState(false);
  const [fullWealthAnswer, setFullWealthAnswer] = useState('');

  const [finishing, setFinishing] = useState(false);
  const salaryTimerRef = useRef<number | null>(null);

  const symbol = getCurrencySymbol(currency);

  const toNumber = (str: string) => {
    const n = parseFlexibleMoney(str);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const appendDigit = useCallback((setter: React.Dispatch<React.SetStateAction<string>>, digit: string) => {
    setter((prev) => {
      if (digit === ',' || digit === '.') {
        return prev.includes(',') ? prev : `${prev},`;
      }
      if (!/^\d$/.test(digit)) return prev;
      if (prev.includes(',')) {
        const [intPart, decPart = ''] = prev.split(',');
        if (decPart.length >= 2) return prev;
        return `${intPart},${decPart}${digit}`;
      }
      if (prev === '0') return digit;
      if (prev.length >= 10) return prev;
      return `${prev}${digit}`;
    });
  }, []);

  const backspaceDigit = useCallback((setter: React.Dispatch<React.SetStateAction<string>>) => {
    setter((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  }, []);

  const salary = toNumber(salaryStr);
  const rentAmount = toNumber(rentStr);
  const subscriptionsList = useMemo(() => Object.values(selectedSubs), [selectedSubs]);
  const subsTotal = useMemo(() => subscriptionsList.reduce((s, item) => s + item.amount, 0), [subscriptionsList]);
  const transportBudget = toNumber(transportStr);
  const groceryBudget = toNumber(groceryStr);
  const restaurantBudget = toNumber(restaurantStr);

  const allocated = rentAmount + subsTotal + transportBudget + groceryBudget + restaurantBudget;
  const remaining = salary - allocated;
  const positiveSurplus = Math.max(0, remaining);

  // Initialize sensible default 3-year goal once user enters salary
  useEffect(() => {
    if (goalInitialized || salary <= 0) return;
    const suggested = Math.max(5000, Math.round((salary * 12) / 1000) * 1000);
    setGoal3Years(suggested);
    setGoalInitialized(true);
  }, [salary, goalInitialized]);

  // Clear salary confirmation timer on unmount
  useEffect(() => {
    return () => {
      if (salaryTimerRef.current !== null) {
        window.clearTimeout(salaryTimerRef.current);
      }
    };
  }, []);

  const goTo = useCallback((next: StepId) => {
    if (next === 'rent') setRentSubStep('amount');
    if (next === 'grocery') setGrocerySubStep('amount');
    if (next === 'restaurants') setRestaurantSubStep('amount');
    if (next === 'subscriptions') setEditingSubId(null);
    setStep(next);
  }, []);

  const confirmSalary = useCallback(() => {
    if (salaryTimerRef.current !== null) {
      window.clearTimeout(salaryTimerRef.current);
    }
    if (salary > 0) {
      setSalaryConfirmedFlash(true);
      salaryTimerRef.current = window.setTimeout(() => {
        setSalaryConfirmedFlash(false);
        setRentSubStep('amount');
        setStep('rent');
        salaryTimerRef.current = null;
      }, 950);
    } else {
      setRentSubStep('amount');
      setStep('rent');
    }
  }, [salary]);

  const goBack = () => {
    if (salaryTimerRef.current !== null) {
      window.clearTimeout(salaryTimerRef.current);
      salaryTimerRef.current = null;
      setSalaryConfirmedFlash(false);
    }
    if (step === 'rent' && rentSubStep === 'day') {
      setRentSubStep('amount');
      return;
    }
    if (step === 'subscriptions' && editingSubId) {
      setEditingSubId(null);
      return;
    }
    if (step === 'grocery' && grocerySubStep === 'freq') {
      setGrocerySubStep('amount');
      return;
    }
    if (step === 'restaurants' && restaurantSubStep === 'freq') {
      setRestaurantSubStep('amount');
      return;
    }
    // Skip auto-playing transition screens when going back
    if (step === 'budgetAnalysis') {
      setRestaurantSubStep('amount');
      setStep('restaurants');
      return;
    }
    if (step === 'dream') {
      setStep('projection');
      return;
    }
    if (step === 'potentialResult') {
      setStep('goal3y');
      return;
    }
    const idx = STEP_ORDER.indexOf(step);
    if (idx > 0) {
      setStep(STEP_ORDER[idx - 1]);
    }
  };

  // Phase 4: Analyzing checklist auto-advance
  useEffect(() => {
    if (step !== 'analyzing') return;
    setAnalysisStage(0);
    const timers = [
      window.setTimeout(() => setAnalysisStage(1), 450),
      window.setTimeout(() => setAnalysisStage(2), 1000),
      window.setTimeout(() => setAnalysisStage(3), 1550),
      window.setTimeout(() => setAnalysisStage(4), 2100),
      window.setTimeout(() => setStep('budgetAnalysis'), 2650),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [step]);

  // Phase 5: Refinement intro auto-advance
  useEffect(() => {
    if (step !== 'refineIntro') return;
    const t = window.setTimeout(() => setStep('dream'), 2300);
    return () => window.clearTimeout(t);
  }, [step]);

  // Phase 6: Potential study circular progress with 3 notification pauses
  useEffect(() => {
    if (step !== 'potentialStudy') {
      setStudyProgress(0);
      setStudyQIndex(0);
      return;
    }
    const target =
      studyQIndex === 0 ? 28 : studyQIndex === 1 ? 58 : studyQIndex === 2 ? 84 : 100;

    const timer = window.setInterval(() => {
      setStudyProgress((prev) => {
        if (prev >= target) {
          window.clearInterval(timer);
          return target;
        }
        return Math.min(target, prev + 2);
      });
    }, 35);

    return () => window.clearInterval(timer);
  }, [step, studyQIndex]);

  useEffect(() => {
    if (step === 'potentialStudy' && studyQIndex === 3 && studyProgress >= 100) {
      const t = window.setTimeout(() => setStep('potentialResult'), 550);
      return () => window.clearTimeout(t);
    }
  }, [step, studyQIndex, studyProgress]);

  // Physical keyboard support on keypad screens
  useEffect(() => {
    const canTypeOnStep =
      (step === 'salary' && !salaryConfirmedFlash) ||
      step === 'transport' ||
      (step === 'grocery' && grocerySubStep === 'amount') ||
      (step === 'restaurants' && restaurantSubStep === 'amount');

    if (!canTypeOnStep) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const setter =
        step === 'salary'
          ? setSalaryStr
          : step === 'transport'
            ? setTransportStr
            : step === 'grocery'
              ? setGroceryStr
              : setRestaurantStr;

      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        appendDigit(setter, e.key);
      } else if (e.key === ',' || e.key === '.') {
        e.preventDefault();
        appendDigit(setter, ',');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspaceDigit(setter);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (step === 'salary') {
          confirmSalary();
        } else if (step === 'transport') {
          setGrocerySubStep('amount');
          setStep('grocery');
        } else if (step === 'grocery') {
          if (groceryBudget > 0) setGrocerySubStep('freq');
          else {
            setRestaurantSubStep('amount');
            setStep('restaurants');
          }
        } else if (step === 'restaurants') {
          if (restaurantBudget > 0) setRestaurantSubStep('freq');
          else setStep('analyzing');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    step,
    salaryConfirmedFlash,
    grocerySubStep,
    restaurantSubStep,
    groceryBudget,
    restaurantBudget,
    appendDigit,
    backspaceDigit,
    confirmSalary,
  ]);

  // Preset 3-year goal scaled cleanly around user's capacity
  const baseGoalMin = Math.max(5000, Math.round((salary > 0 ? salary * 3.5 : 10000) / 500) * 500);
  const baseGoalMax = Math.max(60000, Math.round((salary > 0 ? salary * 36 : 80000) / 1000) * 1000);
  const goalPresets = [
    Math.max(5000, Math.round((salary > 0 ? salary * 11 : 19000) / 1000) * 1000),
    Math.max(10000, Math.round((salary > 0 ? salary * 18 : 30000) / 1000) * 1000),
    Math.max(20000, Math.round((salary > 0 ? salary * 27 : 45000) / 1000) * 1000),
    Math.max(30000, Math.round((salary > 0 ? salary * 36 : 60000) / 1000) * 1000),
  ];

  const monthlyNeeded = goal3Years / 36;
  const savingsRatioGoal = salary > 0 ? monthlyNeeded / salary : 0.2;
  const goalLevel =
    savingsRatioGoal <= 0.18
      ? { label: 'Nível 1 · Tranquilo', color: '#00C8FF' }
      : savingsRatioGoal <= 0.35
        ? { label: 'Nível 2 · Realista', color: '#3B82F6' }
        : savingsRatioGoal <= 0.55
          ? { label: 'Nível 3 · Ambicioso', color: '#F59E0B' }
          : { label: 'Nível 4 · Muito ambicioso', color: '#22C55E' };

  const savingsRateActual = salary > 0 ? positiveSurplus / salary : 0;
  const financialScore = calcFinancialScore({
    moneyKnowledge,
    methodStatus,
    trackingFrequency,
    monthEndStatus,
    hasLoans,
    savingsRatio: savingsRateActual || 0.12,
    timeCommitment,
    persistence: persistence || 3,
  });

  // 30-year projections
  const monthlyForProjection = Math.max(
    150,
    positiveSurplus > 0 ? Math.round(positiveSurplus) : Math.round(goal3Years / 36)
  );
  const projLow = futureValue(monthlyForProjection, 0.05, 30);
  const projHigh = futureValue(monthlyForProjection, 0.08, 30);
  const totalContributed30 = monthlyForProjection * 360;
  const interestGain30 = Math.max(0, projHigh - totalContributed30);
  const optimizableMonthly = Math.max(
    50,
    Math.round((subsTotal + restaurantBudget + transportBudget) * 0.12)
  );
  const optimizable30 = futureValue(optimizableMonthly, 0.08, 30);
  const boost100Impact = futureValue(100, 0.08, 30);
  const totalLevers = Math.max(1, totalContributed30 + interestGain30 + optimizable30 + boost100Impact);

  const flowItems = useMemo(
    () => [
      { label: 'Aluguel', value: rentAmount, color: '#1D72FF' },
      { label: 'Mercado', value: groceryBudget, color: '#14B8A6' },
      { label: 'Assinaturas', value: subsTotal, color: '#6366F1' },
      { label: 'Restaurantes', value: restaurantBudget, color: '#F59E0B' },
      { label: 'Transporte', value: transportBudget, color: '#0EA5E9' },
      { label: 'Poupança', value: positiveSurplus, color: '#22C55E' },
    ],
    [rentAmount, groceryBudget, subsTotal, restaurantBudget, transportBudget, positiveSurplus]
  );

  // Dynamic strengths & watchouts for budgetAnalysis
  const strengths = useMemo(() => {
    const list: string[] = [];
    if (salary > 0 && positiveSurplus / salary >= 0.2) {
      list.push(
        `Você reserva ${Math.round((positiveSurplus / salary) * 100)}% da renda (${formatWholeCurrency(positiveSurplus, currency)}/mês).`
      );
    } else if (positiveSurplus > 0) {
      list.push(`Seu orçamento fecha no azul com ${formatWholeCurrency(positiveSurplus, currency)} livres por mês.`);
    }
    const fixedRatio = salary > 0 ? (rentAmount + subsTotal) / salary : 0;
    if (salary > 0 && fixedRatio <= 0.4) {
      list.push(`Custos fixos controlados: apenas ${Math.round(fixedRatio * 100)}% da sua renda.`);
    }
    if (positiveSurplus > 0) {
      list.push(`Potencial de guardar ${formatWholeCurrency(positiveSurplus * 12, currency)} em 12 meses.`);
    }
    if (trackingFrequency === 'Todos os dias' || trackingFrequency === 'Várias vezes por semana') {
      list.push('Seu hábito de acompanhar os gastos já coloca você à frente da maioria.');
    }
    if (list.length === 0) {
      list.push('Você deu o primeiro passo: mapear sua realidade financeira com transparência.');
    }
    return list.slice(0, 3);
  }, [salary, positiveSurplus, rentAmount, subsTotal, trackingFrequency, currency]);

  const watchouts = useMemo(() => {
    const list: string[] = [];
    if (salary > 0 && remaining < 0) {
      list.push(`Seus gastos passam da renda em ${formatWholeCurrency(Math.abs(remaining), currency)}/mês.`);
    }
    if (salary > 0 && rentAmount / salary > 0.35) {
      list.push(`Moradia consome ${Math.round((rentAmount / salary) * 100)}% da renda (ideal abaixo de 33%).`);
    }
    if (subsTotal > 0 && salary > 0 && subsTotal / salary > 0.08) {
      list.push(`Assinaturas somam ${formatCurrency(subsTotal, currency)}/mês. Vale revisar as pouco usadas.`);
    }
    if (trackingFrequency === 'Não toda semana' || !trackingFrequency) {
      list.push('Acompanhar com mais frequência evita gastos invisíveis no fim do mês.');
    }
    if (monthEndStatus === 'Muitas vezes fico no vermelho' && positiveSurplus > 0) {
      list.push('No papel sobra dinheiro, mas na prática falta: acompanhar os gastos vai revelar esse vazamento.');
    }
    if (list.length === 0) {
      list.push('Continue registrando os gastos variáveis para proteger sua margem de poupança.');
    }
    return list.slice(0, 3);
  }, [salary, remaining, rentAmount, subsTotal, trackingFrequency, monthEndStatus, positiveSurplus, currency]);

  const handleFinish = async () => {
    setFinishing(true);
    try {
      await onComplete({
        currency,
        salary,
        rentAmount,
        rentDueDay: rentDueDay || 10,
        subscriptions: subscriptionsList.map(({ id, name: subName, amount }) => ({
          id,
          name: subName,
          amount,
        })),
        transportBudget,
        groceryBudget,
        restaurantBudget,
        name: name.trim() || 'Usuário',
        moneyKnowledge,
        methodStatus,
        trackingFrequency,
        monthEndStatus,
        dream,
        blocker,
        impulseGuilt: impulseGuilt || 3,
        timeCommitment,
        hasLoans,
        goal3Years,
        financialScore,
      });
    } finally {
      setFinishing(false);
    }
  };

  const openSubOrRemove = (preset: (typeof SUBSCRIPTION_PRESETS)[number]) => {
    const existing = selectedSubs[preset.id];
    if (existing) {
      // Remove when tapping an already selected brand on the grid
      setSelectedSubs((prev) => {
        const next = { ...prev };
        delete next[preset.id];
        return next;
      });
      return;
    }
    // Open inline editor view matching the video
    setEditingSubId(preset.id);
    setSubPriceDraft(String(preset.defaultPrice).replace('.', ','));
    setSubDueDay(10);
  };

  const saveEditingSub = (dayOverride?: number) => {
    if (!editingSubId) return;
    const preset = SUBSCRIPTION_PRESETS.find((s) => s.id === editingSubId);
    if (!preset) {
      setEditingSubId(null);
      return;
    }
    const parsed = toNumber(subPriceDraft);
    const amount = parsed > 0 ? parsed : preset.defaultPrice;
    const day = dayOverride ?? subDueDay;
    setSelectedSubs((prev) => ({
      ...prev,
      [preset.id]: {
        id: preset.id,
        name: preset.name,
        amount,
        dueDay: day,
      },
    }));
    setEditingSubId(null);
    setSubPriceDraft('');
  };

  const toggleOtherFixed = (id: string) => {
    setOtherFixed((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const envelopeSteps: { id: StepId; label: string; value: number; icon: typeof Banknote; color: string }[] = [
    { id: 'salary', label: 'Salário', value: salary, icon: Banknote, color: '#22C55E' },
    { id: 'rent', label: 'Aluguel', value: rentAmount, icon: Home, color: '#1D72FF' },
    { id: 'subscriptions', label: 'Assinaturas', value: subsTotal, icon: Tv, color: '#6366F1' },
    { id: 'transport', label: 'Transporte', value: transportBudget, icon: Car, color: '#0EA5E9' },
    { id: 'grocery', label: 'Mercado', value: groceryBudget, icon: ShoppingCart, color: '#14B8A6' },
    { id: 'restaurants', label: 'Restaurantes', value: restaurantBudget, icon: Utensils, color: '#F59E0B' },
  ];

  const isEnvelopeStep = ['rent', 'subscriptions', 'transport', 'grocery', 'restaurants'].includes(step);
  const phase1Idx = QUIZ_PHASE_1.indexOf(step);
  const phase2Idx = QUIZ_PHASE_2.indexOf(step);

  const renderProgressBar = (current: number, total: number, showBack = true) => (
    <div className="flex items-center gap-3 pb-1">
      {showBack ? (
        <button
          type="button"
          onClick={goBack}
          aria-label="Voltar"
          className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#0F182E] shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      ) : (
        <div className="w-2" />
      )}
      <div className="flex-1 h-2 rounded-full bg-[#131F3A] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#1D72FF] to-[#00C8FF] transition-all duration-300"
          style={{ width: `${Math.max(8, Math.min(100, ((current + 1) / total) * 100))}%` }}
        />
      </div>
    </div>
  );

  const renderEnvelopeHeader = () => (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={goBack}
          aria-label="Voltar"
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#0F182E] shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-1">
          {envelopeSteps.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            const done = s.value > 0 && !active;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goTo(s.id)}
                className="flex flex-col items-center gap-1 shrink-0 min-w-[52px] cursor-pointer"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${
                    active
                      ? 'scale-105 text-white border-white/40 shadow-lg'
                      : done
                        ? 'text-white border-transparent opacity-90'
                        : 'bg-[#0F182E] text-slate-500 border-[#1A2847]'
                  }`}
                  style={active || done ? { backgroundColor: s.color } : undefined}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className={`text-[10px] font-mono tabular-nums ${done || active ? 'text-slate-200' : 'text-slate-500'}`}>
                  {s.value > 0 ? formatWholeCurrency(s.value, currency) : s.label.slice(0, 6)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center">
        <CircularRing
          value={salary > 0 ? Math.max(0, allocated) : 0}
          max={salary > 0 ? salary : 1}
          size={136}
          strokeWidth={11}
          color={remaining >= 0 ? '#00C8FF' : '#F43F5E'}
        >
          <p className={`text-lg font-extrabold font-mono tabular-nums leading-tight ${remaining >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatWholeCurrency(remaining, currency)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">restante</p>
        </CircularRing>
      </div>
    </div>
  );

  const renderQuizCard = (
    label: string,
    selected: boolean,
    onClick: () => void,
    icon?: React.ReactNode,
    trailing?: React.ReactNode
  ) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.99] ${
        selected
          ? 'bg-[#1D72FF]/15 border-[#00C8FF] text-white shadow-md shadow-[#1D72FF]/10'
          : 'bg-[#0A1122] border-[#1A2847] hover:border-[#2C477C] text-slate-100'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {icon && (
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              selected ? 'bg-[#1D72FF] text-white' : 'bg-[#131F3A] text-[#00C8FF]'
            }`}
          >
            {icon}
          </span>
        )}
        <span className="text-[15px] font-semibold leading-snug">{label}</span>
      </div>
      {trailing}
    </button>
  );

  const renderFeedbackCard = (title: string, body: string) => (
    <div className="rounded-2xl bg-[#0C172E] border border-[#00C8FF]/35 p-4 flex items-start gap-3 animate-in fade-in duration-200">
      <div className="w-8 h-8 rounded-full bg-[#00C8FF]/15 text-[#00C8FF] flex items-center justify-center shrink-0 mt-0.5">
        <Lightbulb className="w-4 h-4" />
      </div>
      <div className="space-y-0.5">
        <p className="text-sm font-bold text-white">{title}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{body}</p>
      </div>
    </div>
  );

  const activeSubPreset = editingSubId
    ? SUBSCRIPTION_PRESETS.find((s) => s.id === editingSubId) || null
    : null;

  return (
    <div className="min-h-[100dvh] bg-[#04070F] text-slate-100 flex items-center justify-center sm:p-4">
      <div className="w-full max-w-[440px] min-h-[100dvh] sm:min-h-[780px] sm:max-h-[92vh] sm:rounded-[2rem] bg-[#060B16] sm:border sm:border-[#1A2847] sm:shadow-2xl sm:shadow-black/70 flex flex-col overflow-hidden relative">
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #1D72FF 0%, #00C8FF 40%, transparent 75%)' }}
          aria-hidden="true"
        />

        <div className="relative flex-1 flex flex-col p-6 overflow-y-auto">
          {/* 1. NAME */}
          {step === 'name' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                {renderProgressBar(0, QUIZ_PHASE_1.length, false)}
                <div className="space-y-2 pt-2">
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    Para começar, qual é <span className="text-[#00C8FF]">o seu nome</span>?
                  </h1>
                  <p className="text-sm text-slate-400">
                    Vamos personalizar o seu diagnóstico financeiro gratuito.
                  </p>
                </div>
                <input
                  type="text"
                  autoFocus
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Seu primeiro nome"
                  onKeyDown={(e) => e.key === 'Enter' && goTo('knowledge')}
                  className="w-full px-5 py-4 rounded-2xl bg-[#0A1122] border border-[#1A2847] text-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00C8FF]"
                />
              </div>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => goTo('knowledge')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
                >
                  Continuar
                </button>
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={onLogin}
                    disabled={loggingIn}
                    className="w-full py-3 rounded-2xl border border-[#1A2847] hover:border-[#00C8FF]/40 text-slate-300 hover:text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loggingIn ? 'Conectando...' : 'Já tenho conta · Entrar com Google'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 2. KNOWLEDGE (with feedback + Continuar) */}
          {step === 'knowledge' && (() => {
            const picked = KNOWLEDGE_OPTIONS.find((o) => o.label === moneyKnowledge);
            return (
              <div className="flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-5">
                  {renderProgressBar(phase1Idx, QUIZ_PHASE_1.length)}
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    {name.trim() ? `${name.trim()}, você` : 'Você'} conhece bem{' '}
                    <span className="text-[#00C8FF]">o seu dinheiro</span>?
                  </h1>
                  <div className="space-y-2.5">
                    {KNOWLEDGE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return renderQuizCard(
                        opt.label,
                        moneyKnowledge === opt.label,
                        () => setMoneyKnowledge(opt.label),
                        <Icon className="w-5 h-5" />
                      );
                    })}
                  </div>
                  {picked && renderFeedbackCard(picked.feedbackTitle, picked.feedbackBody)}
                </div>
                <button
                  type="button"
                  disabled={!picked}
                  onClick={() => goTo('tracking')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Continuar
                </button>
              </div>
            );
          })()}

          {/* 3. TRACKING (with feedback + Continuar) */}
          {step === 'tracking' && (() => {
            const picked = TRACKING_OPTIONS.find((o) => o.label === trackingFrequency);
            return (
              <div className="flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-5">
                  {renderProgressBar(phase1Idx, QUIZ_PHASE_1.length)}
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    Você acompanha seus gastos <span className="text-[#00C8FF]">regularmente</span>?
                  </h1>
                  <div className="space-y-2.5">
                    {TRACKING_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return renderQuizCard(
                        opt.label,
                        trackingFrequency === opt.label,
                        () => setTrackingFrequency(opt.label),
                        <Icon className="w-5 h-5" />
                      );
                    })}
                  </div>
                  {picked && renderFeedbackCard(picked.feedbackTitle, picked.feedbackBody)}
                </div>
                <button
                  type="button"
                  disabled={!picked}
                  onClick={() => goTo('monthEnd')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Continuar
                </button>
              </div>
            );
          })()}

          {/* 4. MONTH END (with feedback + Continuar) */}
          {step === 'monthEnd' && (() => {
            const picked = MONTH_END_OPTIONS.find((o) => o.label === monthEndStatus);
            return (
              <div className="flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-5">
                  {renderProgressBar(phase1Idx, QUIZ_PHASE_1.length)}
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    Como são os seus <span className="text-[#00C8FF]">fins de mês</span>?
                  </h1>
                  <div className="space-y-2.5">
                    {MONTH_END_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return renderQuizCard(
                        opt.label,
                        monthEndStatus === opt.label,
                        () => setMonthEndStatus(opt.label),
                        <Icon className="w-5 h-5" />
                      );
                    })}
                  </div>
                  {picked && renderFeedbackCard(picked.feedbackTitle, picked.feedbackBody)}
                </div>
                <button
                  type="button"
                  disabled={!picked}
                  onClick={() => goTo('method')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Continuar
                </button>
              </div>
            );
          })()}

          {/* 5. METHOD (with feedback + Continuar) */}
          {step === 'method' && (() => {
            const picked = METHOD_OPTIONS.find((o) => o.label === methodStatus);
            return (
              <div className="flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-5">
                  {renderProgressBar(phase1Idx, QUIZ_PHASE_1.length)}
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    Você tem um <span className="text-[#00C8FF]">método</span> para acompanhar seu dinheiro?
                  </h1>
                  <div className="space-y-2.5">
                    {METHOD_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return renderQuizCard(
                        opt.label,
                        methodStatus === opt.label,
                        () => setMethodStatus(opt.label),
                        <Icon className="w-5 h-5" />
                      );
                    })}
                  </div>
                  {picked && renderFeedbackCard(picked.feedbackTitle, picked.feedbackBody)}
                </div>
                <button
                  type="button"
                  disabled={!picked}
                  onClick={() => goTo('welcome')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Continuar
                </button>
              </div>
            );
          })()}

          {/* 6. WELCOME */}
          {step === 'welcome' && (
            <div className="flex-1 flex flex-col justify-between py-2">
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={goBack}
                  aria-label="Voltar"
                  className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>

              <div className="text-center space-y-4 my-auto py-2">
                <div className="flex justify-center">
                  <img
                    src="/assets/brayfin-logo-hero-clean.png"
                    alt="BrayFin — Controle Financeiro da Bray Tech"
                    className="w-full max-w-[335px] h-auto select-none pointer-events-none border-0 bg-transparent"
                    draggable={false}
                  />
                </div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                  Pronto para o seu <span className="text-[#00C8FF]">diagnóstico financeiro</span>?
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed max-w-xs mx-auto">
                  O BrayFin ajuda você a assumir o controle do seu dinheiro. Totalmente gratuito.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => goTo('currency')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base transition-colors cursor-pointer"
                >
                  Analisar meu orçamento agora
                </button>
                {isSignedIn && onSkipToApp ? (
                  <button
                    type="button"
                    onClick={onSkipToApp}
                    className="w-full py-3 rounded-2xl border border-[#1A2847] text-slate-300 hover:text-white text-sm font-medium cursor-pointer"
                  >
                    Ir direto para o aplicativo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLogin}
                    disabled={loggingIn}
                    className="w-full py-3 rounded-2xl border border-[#1A2847] hover:border-[#00C8FF]/40 text-slate-300 hover:text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loggingIn ? 'Conectando...' : 'Já tenho conta · Entrar com Google'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 7. CURRENCY */}
          {step === 'currency' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>
                <h1 className="text-3xl font-extrabold text-white text-center tracking-tight">
                  Escolha a sua <span className="text-[#00C8FF]">moeda</span>
                </h1>

                <div className="grid grid-cols-2 gap-3.5">
                  {CURRENCY_OPTIONS.map((opt) => {
                    const active = currency === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setCurrency(opt.code)}
                        className={`p-5 rounded-2xl border text-center transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1D72FF]/15 border-[#00C8FF] shadow-lg shadow-[#1D72FF]/15'
                            : 'bg-[#0A1122] border-[#1A2847] hover:border-[#2B467C]'
                        }`}
                      >
                        <div className="text-3xl mb-2">{opt.flag}</div>
                        <div className="text-base font-bold text-white">{opt.code}</div>
                        <div className="text-sm font-mono text-[#00C8FF] mt-0.5">{opt.symbol}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#0A1122] border border-[#1A2847] text-xs text-slate-300">
                  <Lock className="w-4 h-4 text-[#00C8FF] shrink-0 mt-0.5" />
                  <span>Você pode mudar de moeda a qualquer momento nas configurações do app.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => goTo('salary')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
              >
                Continuar
              </button>
            </div>
          )}

          {/* 8. SALARY (with emerald "Bom salário!" confirmation flash) */}
          {step === 'salary' && (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
                    <Banknote className="w-5 h-5" />
                  </div>
                  <div className="w-9" />
                </div>

                <h1 className="text-2xl font-extrabold text-white text-center tracking-tight">
                  {salaryConfirmedFlash
                    ? 'Bom salário!'
                    : 'Para começar, informe seu salário mensal'}
                </h1>

                <div className="flex justify-center py-2">
                  <CircularRing
                    value={salary > 0 ? 1 : 0}
                    max={1}
                    size={172}
                    strokeWidth={14}
                    color={salaryConfirmedFlash ? '#22C55E' : salary > 0 ? '#10B981' : '#142038'}
                  >
                    {salaryConfirmedFlash ? (
                      <div className="flex flex-col items-center gap-1">
                        <span className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                          <Check className="w-5 h-5 stroke-[3]" />
                        </span>
                        <p className="text-base font-extrabold text-emerald-400 font-mono tabular-nums">
                          {formatWholeCurrency(salary, currency)}
                        </p>
                      </div>
                    ) : (
                      <p
                        className={`font-extrabold font-mono tabular-nums text-center px-2 leading-tight ${
                          salary > 0 ? 'text-emerald-400' : 'text-slate-500'
                        } ${formatMoneyDraftDisplay(salaryStr).length > 8 ? 'text-lg' : 'text-2xl'}`}
                      >
                        {symbol} {formatMoneyDraftDisplay(salaryStr)}
                      </p>
                    )}
                  </CircularRing>
                </div>

                <p className="text-xs text-slate-400 text-center">
                  {salaryConfirmedFlash
                    ? 'Perfeito! Agora vamos montar seus envelopes.'
                    : 'Você poderá alterar este valor depois'}
                </p>
              </div>

              {!salaryConfirmedFlash && (
                <div className="space-y-3">
                  <TactileKeypad
                    onDigit={(d) => appendDigit(setSalaryStr, d)}
                    onBackspace={() => backspaceDigit(setSalaryStr)}
                  />
                  <button
                    type="button"
                    onClick={confirmSalary}
                    className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
                  >
                    {salary > 0 ? 'Confirmar' : 'Mais tarde'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 9. RENT (Two sub-steps: amount -> day 1–31) */}
          {isEnvelopeStep && step === 'rent' && (
            <div className="flex-1 flex flex-col justify-between gap-4">
              {renderEnvelopeHeader()}

              <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-[#1D72FF]/20 border border-[#1D72FF]/40 text-[#00C8FF] flex items-center justify-center">
                      <Home className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-white">Aluguel / Moradia</h2>
                      <p className="text-xs text-slate-400">
                        {rentSubStep === 'amount' ? 'Valor mensal' : 'Escolha o dia de vencimento'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goTo('subscriptions')}
                    className="px-3 py-1 rounded-lg bg-[#131F3A] text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                  >
                    Pular
                  </button>
                </div>

                {rentSubStep === 'amount' ? (
                  <div className="space-y-4 py-2">
                    <label className="flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-[#04070F] border border-[#1A2847] focus-within:border-[#00C8FF]">
                      <span className="text-2xl font-bold text-[#00C8FF] font-mono">{symbol}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        autoFocus
                        value={rentStr === '0' ? '' : formatMoneyDraftDisplay(rentStr)}
                        onChange={(e) => setRentStr((prev) => sanitizeMoneyDraft(e.target.value, prev))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (rentAmount > 0) setRentSubStep('day');
                            else goTo('subscriptions');
                          }
                        }}
                        placeholder="0"
                        className="w-44 bg-transparent text-3xl font-extrabold text-white font-mono text-center focus:outline-none tabular-nums"
                      />
                    </label>
                    <p className="text-xs text-slate-400 text-center">
                      Se você não paga aluguel, toque em <strong className="text-slate-200">Mais tarde</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-center py-1">
                      <p className="text-xs text-slate-400">Qual dia do mês vence o aluguel?</p>
                      <p className="text-lg font-extrabold text-[#00C8FF] font-mono tabular-nums mt-0.5">
                        {formatCurrency(rentAmount, currency)}
                      </p>
                    </div>
                    <DayPickerGrid selectedDay={rentDueDay} onSelect={setRentDueDay} />
                  </div>
                )}
              </div>

              {rentSubStep === 'amount' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (rentAmount > 0) setRentSubStep('day');
                    else goTo('subscriptions');
                  }}
                  className={`w-full py-3.5 rounded-2xl font-bold text-base transition-colors cursor-pointer ${
                    rentAmount > 0
                      ? 'bg-[#1D72FF] hover:bg-[#2D7FFF] text-white'
                      : 'bg-[#131F3A] text-slate-200 hover:bg-[#1C2D52]'
                  }`}
                >
                  {rentAmount > 0 ? 'Confirmar' : 'Mais tarde →'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo('subscriptions')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
                >
                  Todo dia {rentDueDay} do mês
                </button>
              )}
            </div>
          )}

          {/* 10. SUBSCRIPTIONS (3x3 grid + inline brand editor with editable price & day 1-31) */}
          {isEnvelopeStep && step === 'subscriptions' && (
            <div className="flex-1 flex flex-col justify-between gap-4">
              {renderEnvelopeHeader()}

              {!activeSubPreset ? (
                <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 flex items-center justify-center">
                        <Tv className="w-5 h-5" />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-white">Assinaturas</h2>
                        <p className="text-xs text-slate-400">Toque para selecionar ou remover</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#00C8FF] font-semibold tabular-nums">
                      {formatCurrency(subsTotal, currency)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {SUBSCRIPTION_PRESETS.map((sub) => {
                      const picked = selectedSubs[sub.id];
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => openSubOrRemove(sub)}
                          className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                            picked
                              ? 'bg-[#1D72FF]/15 border-[#00C8FF] shadow-md shadow-[#1D72FF]/15'
                              : 'bg-[#0F182E] border-[#1A2847] hover:border-[#2C477C]'
                          }`}
                        >
                          <div className="relative">
                            <BrandIcon id={sub.id} size={46} />
                            {picked && (
                              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#00C8FF] text-[#04070F] flex items-center justify-center shadow">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-white truncate max-w-full">
                            {sub.name}
                          </span>
                          {picked && (
                            <span className="text-[10px] font-mono text-[#00C8FF] tabular-nums">
                              {formatCurrency(picked.amount, currency)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <BrandIcon id={activeSubPreset.id} size={46} />
                      <div>
                        <h2 className="text-base font-bold text-white">{activeSubPreset.name}</h2>
                        <p className="text-xs text-slate-400">Ajuste o valor e o dia de cobrança</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingSubId(null)}
                      className="px-3 py-1 rounded-lg bg-[#131F3A] text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      Pular
                    </button>
                  </div>

                  <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#04070F] border border-[#1A2847] focus-within:border-[#00C8FF]">
                    <span className="text-xl font-bold text-[#00C8FF] font-mono">{symbol}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={subPriceDraft === '0' ? '' : formatMoneyDraftDisplay(subPriceDraft)}
                      onChange={(e) => setSubPriceDraft((prev) => sanitizeMoneyDraft(e.target.value, prev))}
                      placeholder="0,00"
                      className="w-36 bg-transparent text-2xl font-extrabold text-white font-mono text-center focus:outline-none tabular-nums"
                    />
                  </label>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-300 text-center">Qual dia do mês?</p>
                    <DayPickerGrid selectedDay={subDueDay} onSelect={setSubDueDay} />
                  </div>
                </div>
              )}

              {activeSubPreset ? (
                <button
                  type="button"
                  onClick={() => saveEditingSub()}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
                >
                  Todo dia {subDueDay} do mês
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo('transport')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
                >
                  {subscriptionsList.length > 0 ? 'Continuar' : 'Mais tarde →'}
                </button>
              )}
            </div>
          )}

          {/* 11. TRANSPORT */}
          {isEnvelopeStep && step === 'transport' && (
            <div className="flex-1 flex flex-col justify-between gap-4">
              {renderEnvelopeHeader()}

              <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full flex items-center justify-center text-white bg-[#0EA5E9]">
                    <Car className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-white">Transporte</h2>
                    <p className="text-xs text-slate-400">Orçamento mensal</p>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2 py-4 rounded-2xl bg-[#04070F] border border-[#1A2847]">
                  <span className="text-3xl font-extrabold text-white font-mono">{symbol}</span>
                  <span className="text-3xl font-extrabold font-mono tabular-nums text-[#0EA5E9]">
                    {formatMoneyDraftDisplay(transportStr)}
                  </span>
                </div>

                <TactileKeypad
                  onDigit={(d) => appendDigit(setTransportStr, d)}
                  onBackspace={() => backspaceDigit(setTransportStr)}
                />
              </div>

              <div className="space-y-2">
                <p className="text-[11px] text-slate-400 text-center">Você poderá alterar este valor depois</p>
                <button
                  type="button"
                  onClick={() => goTo('grocery')}
                  className={`w-full py-3.5 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer ${
                    transportBudget > 0 ? 'bg-[#1D72FF] hover:bg-[#2D7FFF] text-white' : 'bg-[#131F3A] text-slate-200'
                  }`}
                >
                  {transportBudget > 0 ? 'Confirmar' : 'Mais tarde'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* 12 & 13. GROCERY / RESTAURANTS (two sub-steps: amount -> Toda semana / Depende) */}
          {isEnvelopeStep && (step === 'grocery' || step === 'restaurants') && (() => {
            const isGrocery = step === 'grocery';
            const title = isGrocery ? 'Mercado' : 'Restaurantes';
            const color = isGrocery ? '#14B8A6' : '#F59E0B';
            const Icon = isGrocery ? ShoppingCart : Utensils;
            const valueStr = isGrocery ? groceryStr : restaurantStr;
            const setValueStr = isGrocery ? setGroceryStr : setRestaurantStr;
            const subStep = isGrocery ? grocerySubStep : restaurantSubStep;
            const setSubStep = isGrocery ? setGrocerySubStep : setRestaurantSubStep;
            const freq = isGrocery ? groceryFreq : restaurantFreq;
            const setFreq = isGrocery ? setGroceryFreq : setRestaurantFreq;
            const num = isGrocery ? groceryBudget : restaurantBudget;
            const nextStep: StepId = isGrocery ? 'restaurants' : 'analyzing';

            return (
              <div className="flex-1 flex flex-col justify-between gap-4">
                {renderEnvelopeHeader()}

                <div className="bg-[#0A1122] border border-[#1A2847] rounded-3xl p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-11 h-11 rounded-full flex items-center justify-center text-white"
                      style={{ backgroundColor: color }}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-white">{title}</h2>
                      <p className="text-xs text-slate-400">
                        {subStep === 'amount' ? 'Orçamento mensal' : 'Com que frequência você compra?'}
                      </p>
                    </div>
                  </div>

                  {subStep === 'amount' ? (
                    <>
                      <div className="flex items-center justify-center gap-2 py-4 rounded-2xl bg-[#04070F] border border-[#1A2847]">
                        <span className="text-3xl font-extrabold text-white font-mono">{symbol}</span>
                        <span className="text-3xl font-extrabold font-mono tabular-nums" style={{ color }}>
                          {formatMoneyDraftDisplay(valueStr)}
                        </span>
                      </div>

                      <TactileKeypad
                        onDigit={(d) => appendDigit(setValueStr, d)}
                        onBackspace={() => backspaceDigit(setValueStr)}
                      />
                    </>
                  ) : (
                    <div className="space-y-3 py-2">
                      <button
                        type="button"
                        onClick={() => setFreq('weekly')}
                        className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                          freq === 'weekly'
                            ? 'bg-[#1D72FF]/15 border-[#00C8FF] text-white'
                            : 'bg-[#0F182E] border-[#1A2847] text-slate-200 hover:border-[#2C477C]'
                        }`}
                      >
                        <div>
                          <p className="text-base font-bold">Toda semana</p>
                          <p className="text-xs text-slate-400 mt-0.5">Dividido em 4 semanas no mês</p>
                        </div>
                        <span className="text-sm font-extrabold font-mono tabular-nums text-[#00C8FF]">
                          {formatWholeCurrency(num / 4, currency)}/sem
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFreq('varies')}
                        className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                          freq === 'varies'
                            ? 'bg-[#1D72FF]/15 border-[#00C8FF] text-white'
                            : 'bg-[#0F182E] border-[#1A2847] text-slate-200 hover:border-[#2C477C]'
                        }`}
                      >
                        <div>
                          <p className="text-base font-bold">Depende</p>
                          <p className="text-xs text-slate-400 mt-0.5">Flexível ao longo do mês</p>
                        </div>
                        <span className="text-sm font-extrabold font-mono tabular-nums text-[#00C8FF]">
                          {formatWholeCurrency(num, currency)}/mês
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {subStep === 'amount' && (
                    <p className="text-[11px] text-slate-400 text-center">Você poderá alterar este valor depois</p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (subStep === 'amount') {
                        if (num > 0) setSubStep('freq');
                        else goTo(nextStep);
                      } else {
                        goTo(nextStep);
                      }
                    }}
                    className={`w-full py-3.5 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer ${
                      num > 0 || subStep === 'freq'
                        ? 'bg-[#1D72FF] hover:bg-[#2D7FFF] text-white'
                        : 'bg-[#131F3A] text-slate-200'
                    }`}
                  >
                    {subStep === 'amount' ? (num > 0 ? 'Confirmar' : 'Mais tarde') : 'Continuar'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 14. ANALYZING */}
          {step === 'analyzing' && (
            <div className="flex-1 flex flex-col items-center justify-center gap-8 text-center">
              <img
                src="/assets/brayfin-logo-mark-clean.png"
                alt="BrayFin"
                className="h-20 w-auto object-contain animate-pulse select-none pointer-events-none border-0 bg-transparent"
                draggable={false}
              />
              <h1 className="text-2xl font-extrabold text-white max-w-xs leading-snug">
                Estou preparando sua análise personalizada!
              </h1>

              <div className="w-full max-w-xs space-y-3 text-left">
                {[
                  'Análise do seu salário',
                  'Análise dos seus gastos fixos',
                  'Análise dos seus gastos variáveis',
                  'Montagem do seu diagnóstico BrayFin',
                ].map((label, idx) => {
                  const done = analysisStage > idx;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-300 ${
                        done
                          ? 'bg-[#1D72FF]/15 border-[#00C8FF]/50 text-white'
                          : 'bg-[#0A1122] border-[#1A2847] text-slate-500'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          done ? 'bg-[#00C8FF] text-[#04070F]' : 'bg-[#131F3A] text-slate-600'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                      <span className="text-sm font-medium">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 15. BUDGET ANALYSIS (Sankey flow + strengths + watchouts) */}
          {step === 'budgetAnalysis' && (
            <div className="flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#00C8FF]">
                    Diagnóstico Inicial
                  </span>
                  <div className="w-8" />
                </div>

                <h1 className="text-2xl font-extrabold text-white tracking-tight">
                  Análise do seu <span className="text-[#00C8FF]">orçamento</span>
                </h1>

                <div className="rounded-3xl bg-[#0A1122] border border-[#1A2847] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white">Para onde vai seu dinheiro</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        Salário base: {formatWholeCurrency(salary, currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFlowExpanded(true)}
                      aria-label="Ampliar gráfico"
                      className="p-2 rounded-xl bg-[#131F3A] text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>
                  <BudgetFlowBreakdown salary={salary} items={flowItems} currency={currency} compact />
                </div>

                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pontos fortes</span>
                  </div>
                  <ul className="space-y-1.5">
                    {strengths.map((s) => (
                      <li key={s} className="text-xs text-slate-200 leading-relaxed flex items-start gap-2">
                        <span className="text-emerald-400 font-bold mt-0.5">✓</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Pontos de atenção</span>
                  </div>
                  <ul className="space-y-1.5">
                    {watchouts.map((w) => (
                      <li key={w} className="text-xs text-slate-200 leading-relaxed flex items-start gap-2">
                        <span className="text-amber-400 font-bold mt-0.5">!</span>
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => goTo('projection')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
              >
                Continuar
              </button>
            </div>
          )}

          {/* 16. PROJECTION (30-year curve + ScoreGauge) */}
          {step === 'projection' && (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>

                <h1 className="text-2xl font-extrabold text-white text-center leading-tight">
                  Sua poupança pode levar <span className="text-[#00C8FF]">você longe</span>.
                </h1>

                <div className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-4 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center">
                    Projeção estimada em 30 anos (8% a.a.)
                  </p>
                  <svg viewBox="0 0 320 135" className="w-full h-32">
                    <defs>
                      <linearGradient id="proj-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00C8FF" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#00C8FF" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 16 112 Q 110 105, 190 72 T 304 18 L 304 114 L 16 114 Z"
                      fill="url(#proj-area)"
                    />
                    <path
                      d="M 16 112 Q 110 105, 190 72 T 304 18"
                      fill="none"
                      stroke="#00C8FF"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx="110" cy="96" r="4" fill="#1D72FF" />
                    <circle cx="210" cy="62" r="4" fill="#00C8FF" />
                    <circle cx="304" cy="18" r="5" fill="#22C55E" />
                    <text x="110" y="128" fill="#94A3B8" fontSize="9.5" textAnchor="middle" fontFamily="monospace">
                      10 anos
                    </text>
                    <text x="210" y="128" fill="#94A3B8" fontSize="9.5" textAnchor="middle" fontFamily="monospace">
                      20 anos
                    </text>
                    <text x="292" y="128" fill="#22C55E" fontSize="9.5" textAnchor="middle" fontWeight="700" fontFamily="monospace">
                      30 anos
                    </text>
                  </svg>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center border-t border-[#1A2847]">
                    <div>
                      <p className="text-[10px] text-slate-400">10 anos</p>
                      <p className="text-xs font-bold text-white font-mono tabular-nums">
                        {formatWholeCurrency(futureValue(monthlyForProjection, 0.08, 10), currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">20 anos</p>
                      <p className="text-xs font-bold text-[#00C8FF] font-mono tabular-nums">
                        {formatWholeCurrency(futureValue(monthlyForProjection, 0.08, 20), currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">30 anos</p>
                      <p className="text-xs font-bold text-emerald-400 font-mono tabular-nums">
                        {formatWholeCurrency(projHigh, currency)}
                      </p>
                    </div>
                  </div>
                </div>

                <ScoreGauge score={financialScore} size={215} />

                <p className="text-[10px] text-slate-500 text-center leading-relaxed px-2">
                  Simulação ilustrativa baseada em aportes mensais de{' '}
                  {formatWholeCurrency(monthlyForProjection, currency)} com juros compostos de 8% ao ano.
                </p>
              </div>

              <button
                type="button"
                onClick={() => goTo('refineIntro')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
              >
                Alcançar meu potencial
              </button>
            </div>
          )}

          {/* 17. REFINE INTRO (transition screen) */}
          {step === 'refineIntro' && (
            <button
              type="button"
              onClick={() => goTo('dream')}
              className="flex-1 flex flex-col items-center justify-center text-center gap-6 px-4 cursor-pointer"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#1D72FF]/15 border border-[#00C8FF]/40 text-[#00C8FF] flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <div className="space-y-3">
                <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                  Seu primeiro diagnóstico está pronto.
                </h1>
                <p className="text-base text-slate-300 leading-relaxed max-w-xs mx-auto">
                  Agora, vamos refinar sua situação para montar seu plano.
                </p>
              </div>
              <span className="text-xs text-slate-500 pt-4">Toque para avançar</span>
            </button>
          )}

          {/* 18. DREAM */}
          {step === 'dream' && (
            <div className="flex-1 flex flex-col gap-6">
              {renderProgressBar(phase2Idx, QUIZ_PHASE_2.length)}
              <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                Qual é o seu <span className="text-[#00C8FF]">maior sonho</span>?
              </h1>
              <div className="space-y-3">
                {[
                  { label: 'Nunca mais me estressar com dinheiro', icon: <Sparkles className="w-5 h-5" /> },
                  { label: 'Ser financeiramente livre', icon: <Star className="w-5 h-5" /> },
                  { label: 'Construir um grande patrimônio', icon: <Home className="w-5 h-5" /> },
                  { label: 'Trabalhar por escolha, não por obrigação', icon: <Briefcase className="w-5 h-5" /> },
                ].map((opt) =>
                  renderQuizCard(
                    opt.label,
                    dream === opt.label,
                    () => {
                      setDream(opt.label);
                      goTo('blocker');
                    },
                    opt.icon
                  )
                )}
              </div>
            </div>
          )}

          {/* 19. BLOCKER */}
          {step === 'blocker' && (
            <div className="flex-1 flex flex-col gap-6">
              {renderProgressBar(phase2Idx, QUIZ_PHASE_2.length)}
              <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                O que impede você de alcançar <span className="text-[#00C8FF]">esse sonho</span>?
              </h1>
              <div className="space-y-3">
                {[
                  { label: 'Não sei para onde vai meu dinheiro', icon: <Search className="w-5 h-5" /> },
                  { label: 'Tenho gastos demais', icon: <Wallet className="w-5 h-5" /> },
                  { label: 'Não consigo poupar', icon: <Coins className="w-5 h-5" /> },
                  { label: 'Tenho imprevistos com frequência', icon: <Zap className="w-5 h-5" /> },
                ].map((opt) =>
                  renderQuizCard(
                    opt.label,
                    blocker === opt.label,
                    () => {
                      setBlocker(opt.label);
                      goTo('otherFixed');
                    },
                    opt.icon
                  )
                )}
              </div>
            </div>
          )}

          {/* 20. OTHER FIXED EXPENSES (multi-select) */}
          {step === 'otherFixed' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                {renderProgressBar(phase2Idx, QUIZ_PHASE_2.length)}
                <div className="space-y-1.5">
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    Você tem outros <span className="text-[#00C8FF]">gastos fixos</span>?
                  </h1>
                  <p className="text-sm text-slate-400">Selecione todos os que fazem parte da sua rotina.</p>
                </div>

                <div className="space-y-3">
                  {OTHER_FIXED_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = otherFixed.includes(opt.id);
                    return renderQuizCard(
                      opt.label,
                      active,
                      () => toggleOtherFixed(opt.id),
                      <Icon className="w-5 h-5" />,
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-[#00C8FF] border-[#00C8FF] text-[#04070F]'
                            : 'border-[#2B467C] bg-transparent'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => goTo('guilt')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
              >
                {otherFixed.length > 0 ? 'Continuar' : 'Pular'}
              </button>
            </div>
          )}

          {/* 21. IMPULSE GUILT (1–5 scale) */}
          {step === 'guilt' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                {renderProgressBar(phase2Idx, QUIZ_PHASE_2.length)}
                <h1 className="text-3xl font-extrabold text-white text-center tracking-tight leading-tight pt-4">
                  Quando gasto sem pensar, <span className="text-[#00C8FF]">costumo me culpar</span>.
                </h1>
                <div className="space-y-3 pt-4">
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setImpulseGuilt(n)}
                        className={`h-14 rounded-2xl border font-bold text-lg font-mono transition-all cursor-pointer active:scale-95 ${
                          impulseGuilt === n
                            ? 'bg-[#1D72FF] border-[#00C8FF] text-white shadow-lg shadow-[#1D72FF]/25'
                            : 'bg-[#0A1122] border-[#1A2847] text-slate-300 hover:border-[#2B467C]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-xs text-slate-400 px-1">
                    <span>De jeito nenhum</span>
                    <span>Totalmente</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={impulseGuilt === 0}
                onClick={() => goTo('persistence')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Continuar
              </button>
            </div>
          )}

          {/* 22. PERSISTENCE (1–5 scale) */}
          {step === 'persistence' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                {renderProgressBar(phase2Idx, QUIZ_PHASE_2.length)}
                <h1 className="text-3xl font-extrabold text-white text-center tracking-tight leading-tight pt-4">
                  Sou do tipo que <span className="text-[#00C8FF]">persiste</span> mesmo quando é difícil.
                </h1>
                <div className="space-y-3 pt-4">
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPersistence(n)}
                        className={`h-14 rounded-2xl border font-bold text-lg font-mono transition-all cursor-pointer active:scale-95 ${
                          persistence === n
                            ? 'bg-[#1D72FF] border-[#00C8FF] text-white shadow-lg shadow-[#1D72FF]/25'
                            : 'bg-[#0A1122] border-[#1A2847] text-slate-300 hover:border-[#2B467C]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-xs text-slate-400 px-1">
                    <span>De jeito nenhum</span>
                    <span>Totalmente</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={persistence === 0}
                onClick={() => goTo('roadmap')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Continuar
              </button>
            </div>
          )}

          {/* 23. ROADMAP */}
          {step === 'roadmap' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>

                <div className="rounded-3xl bg-[#0A1122] border border-[#1A2847] p-5">
                  <svg viewBox="0 0 320 210" className="w-full h-52">
                    <defs>
                      <linearGradient id="bray-road-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1D72FF" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#1D72FF" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 18 176 C 95 170, 145 145, 200 112 C 245 84, 275 56, 302 28 L 302 184 L 18 184 Z"
                      fill="url(#bray-road-fill)"
                    />
                    <path
                      d="M 18 176 C 95 170, 145 145, 200 112 C 245 84, 275 56, 302 28"
                      fill="none"
                      stroke="#00C8FF"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <circle cx="24" cy="175" r="7" fill="#00C8FF" />
                    <text x="24" y="156" fill="#00C8FF" fontSize="11" fontWeight="700" fontFamily="system-ui">
                      Você está aqui
                    </text>

                    <circle cx="118" cy="154" r="5" fill="#1D72FF" />
                    <text x="118" y="138" fill="#E2E8F0" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="monospace">
                      {symbol} 1.000
                    </text>

                    <circle cx="212" cy="105" r="5" fill="#1D72FF" />
                    <text x="208" y="88" fill="#E2E8F0" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="monospace">
                      {symbol} 10.000
                    </text>

                    <circle cx="298" cy="30" r="6" fill="#22C55E" />
                    <text x="266" y="19" fill="#22C55E" fontSize="12" fontWeight="800" textAnchor="middle" fontFamily="monospace">
                      {symbol} 100.000
                    </text>
                  </svg>
                </div>

                <div className="space-y-2 text-center px-2">
                  <h1 className="text-2xl font-extrabold text-white leading-tight">
                    Ninguém constrói patrimônio da noite para o dia.
                  </h1>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Os primeiros {formatWholeCurrency(1000, currency)} são sempre os mais difíceis — depois a constância faz o efeito bola de neve trabalhar a seu favor.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => goTo('time')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
              >
                Continuar
              </button>
            </div>
          )}

          {/* 24. TIME COMMITMENT (with feedback card + Continuar) */}
          {step === 'time' && (() => {
            const picked = TIME_OPTIONS.find((o) => o.label === timeCommitment);
            return (
              <div className="flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-5">
                  {renderProgressBar(phase2Idx, QUIZ_PHASE_2.length)}
                  <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                    Quanto tempo você está disposto a dedicar às{' '}
                    <span className="text-[#00C8FF]">suas finanças</span>?
                  </h1>
                  <div className="space-y-2.5">
                    {TIME_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return renderQuizCard(
                        opt.label,
                        timeCommitment === opt.label,
                        () => setTimeCommitment(opt.label),
                        <Icon className="w-5 h-5" />
                      );
                    })}
                  </div>
                  {picked && renderFeedbackCard(picked.feedbackTitle, picked.feedbackBody)}
                </div>

                <button
                  type="button"
                  disabled={!picked}
                  onClick={() => goTo('goal3y')}
                  className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:bg-[#131F3A] disabled:text-slate-500 text-white font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Continuar
                </button>
              </div>
            );
          })()}

          {/* 25. 3-YEAR GOAL */}
          {step === 'goal3y' && (
            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>

                <h1 className="text-3xl font-extrabold text-white text-center tracking-tight leading-tight">
                  Quanto você quer conseguir <span className="text-[#00C8FF]">guardar</span> em 3 anos?
                </h1>

                <div className="text-center py-4 space-y-2">
                  <p className="text-4xl font-extrabold text-white font-mono tabular-nums">
                    {formatWholeCurrency(goal3Years, currency)}
                  </p>
                  <p className="text-sm font-semibold" style={{ color: goalLevel.color }}>
                    {goalLevel.label}
                  </p>
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    ≈ {formatWholeCurrency(monthlyNeeded, currency)} / mês
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {goalPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGoal3Years(preset)}
                      className={`py-2.5 rounded-xl border text-sm font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                        Math.abs(goal3Years - preset) < 500
                          ? 'bg-[#1D72FF]/20 border-[#00C8FF] text-white'
                          : 'bg-[#0A1122] border-[#1A2847] text-slate-300'
                      }`}
                    >
                      {formatWholeCurrency(preset, currency)}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 pt-2">
                  <input
                    type="range"
                    min={baseGoalMin}
                    max={baseGoalMax}
                    step={500}
                    value={Math.max(baseGoalMin, Math.min(baseGoalMax, goal3Years))}
                    onChange={(e) => setGoal3Years(Number(e.target.value))}
                    className="w-full accent-[#00C8FF] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                    <span>{formatWholeCurrency(baseGoalMin, currency)}</span>
                    <span>{formatWholeCurrency(baseGoalMax, currency)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => goTo('potentialStudy')}
                className="w-full py-3.5 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer"
              >
                Continuar
              </button>
            </div>
          )}

          {/* 26. POTENTIAL STUDY (circular ring + 3 notification-style quick questions) */}
          {step === 'potentialStudy' && (
            <div className="flex-1 flex flex-col items-center justify-center gap-6 py-4">
              <div className="text-center space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#00C8FF]">
                  Estudo do seu potencial
                </p>
                <p className="text-sm text-slate-400">
                  {studyQIndex < 3
                    ? 'Responda rapidamente para calibrar o seu plano'
                    : 'Finalizando sua projeção de patrimônio...'}
                </p>
              </div>

              <CircularRing value={studyProgress} max={100} size={172} strokeWidth={12} color="#00C8FF">
                <img
                  src="/assets/brayfin-logo-mark-clean.png"
                  alt="BrayFin"
                  className="h-14 w-auto object-contain select-none pointer-events-none border-0 bg-transparent"
                  draggable={false}
                />
                <p className="text-sm font-extrabold font-mono text-[#00C8FF] mt-1 tabular-nums">
                  {studyProgress}%
                </p>
              </CircularRing>

              {/* Notification-style quick question cards */}
              <div className="w-full space-y-3 min-h-[210px] flex flex-col justify-start">
                {studyQIndex === 0 && (
                  <div className="rounded-2xl bg-[#0A1122] border border-[#00C8FF]/40 p-4 space-y-3 shadow-xl shadow-[#1D72FF]/10">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-[#00C8FF]">
                      <span className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        Pergunta rápida · agora
                      </span>
                      <span className="text-slate-400 font-mono">1/3</span>
                    </div>
                    <p className="text-sm font-bold text-white leading-snug">
                      Você paga a luz separada do aluguel?
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {['Sim', 'Está incluída no condomínio', 'Não sei'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setElectricAnswer(opt);
                            setStudyQIndex(1);
                          }}
                          className={`py-2.5 px-3.5 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                            electricAnswer === opt
                              ? 'bg-[#1D72FF]/20 border-[#00C8FF] text-white'
                              : 'bg-[#131F3A] border-[#1A2847] text-slate-200 hover:border-[#00C8FF]/50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {studyQIndex === 1 && (
                  <div className="rounded-2xl bg-[#0A1122] border border-[#00C8FF]/40 p-4 space-y-3 shadow-xl shadow-[#1D72FF]/10">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-[#00C8FF]">
                      <span className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        Pergunta rápida · agora
                      </span>
                      <span className="text-slate-400 font-mono">2/3</span>
                    </div>
                    <p className="text-sm font-bold text-white leading-snug">
                      Você tem empréstimos em andamento?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Sim', val: true },
                        { label: 'Não', val: false },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setHasLoans(opt.val);
                            setLoansAnswered(true);
                            setStudyQIndex(2);
                          }}
                          className={`py-3 rounded-xl border text-center text-sm font-semibold transition-colors cursor-pointer ${
                            loansAnswered && hasLoans === opt.val
                              ? 'bg-[#1D72FF]/20 border-[#00C8FF] text-white'
                              : 'bg-[#131F3A] border-[#1A2847] text-slate-200 hover:border-[#00C8FF]/50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {studyQIndex === 2 && (
                  <div className="rounded-2xl bg-[#0A1122] border border-[#00C8FF]/40 p-4 space-y-3 shadow-xl shadow-[#1D72FF]/10">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold text-[#00C8FF]">
                      <span className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        Pergunta rápida · agora
                      </span>
                      <span className="text-slate-400 font-mono">3/3</span>
                    </div>
                    <p className="text-sm font-bold text-white leading-snug">
                      Você quer ter uma visão completa do seu patrimônio?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {['Sim', 'Não'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setFullWealthAnswer(opt);
                            setStudyQIndex(3);
                          }}
                          className={`py-3 rounded-xl border text-center text-sm font-semibold transition-colors cursor-pointer ${
                            fullWealthAnswer === opt
                              ? 'bg-[#1D72FF]/20 border-[#00C8FF] text-white'
                              : 'bg-[#131F3A] border-[#1A2847] text-slate-200 hover:border-[#00C8FF]/50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {studyQIndex === 3 && (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 text-center space-y-1.5">
                    <p className="text-sm font-bold text-emerald-400">Plano personalizado pronto!</p>
                    <p className="text-xs text-slate-300">Abrindo seu potencial de patrimônio em 4 alavancas...</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 27. POTENTIAL RESULT (Range + 4 levers + Summary + Enter BrayFin) */}
          {step === 'potentialResult' && (
            <div className="flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Voltar"
                    className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#00C8FF]">
                    Potencial de Patrimônio
                  </span>
                  <div className="w-8" />
                </div>

                <div className="text-center space-y-1.5">
                  <p className="text-xs text-slate-400">Em 30 anos (entre 5% e 8% a.a.)</p>
                  <p className="text-2xl sm:text-[26px] font-extrabold text-white font-mono tabular-nums tracking-tight leading-tight">
                    {formatWholeCurrency(projLow, currency)} – {formatWholeCurrency(projHigh, currency)}
                  </p>
                </div>

                {/* 4-color segmented bar */}
                <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#131F3A] gap-0.5 p-0.5">
                  <div
                    className="h-full rounded-l-full bg-[#1D72FF]"
                    style={{ width: `${Math.max(10, (totalContributed30 / totalLevers) * 100)}%` }}
                  />
                  <div
                    className="h-full bg-[#00C8FF]"
                    style={{ width: `${Math.max(15, (interestGain30 / totalLevers) * 100)}%` }}
                  />
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${Math.max(8, (optimizable30 / totalLevers) * 100)}%` }}
                  />
                  <div
                    className="h-full rounded-r-full bg-emerald-400"
                    style={{ width: `${Math.max(8, (boost100Impact / totalLevers) * 100)}%` }}
                  />
                </div>

                <div className="space-y-2.5">
                  <p className="text-sm font-bold text-white">Seu potencial em 4 alavancas</p>

                  <div className="grid grid-cols-1 gap-2">
                    <div className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-3.5 flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-[#1D72FF]/20 text-[#1D72FF] flex items-center justify-center shrink-0">
                        <Repeat className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white">Poupança regular</p>
                        <p className="text-[11px] text-slate-400">Constância todo mês</p>
                      </div>
                      <span className="text-xs font-extrabold font-mono text-[#1D72FF] tabular-nums">
                        {formatWholeCurrency(monthlyForProjection, currency)}/mês
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-3.5 flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-[#00C8FF]/15 text-[#00C8FF] flex items-center justify-center shrink-0">
                        <TrendingUp className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white">Efeito do tempo</p>
                        <p className="text-[11px] text-slate-400">Juros compostos em 30 anos</p>
                      </div>
                      <span className="text-xs font-extrabold font-mono text-[#00C8FF] tabular-nums">
                        +{formatWholeCurrency(interestGain30, currency)}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-3.5 flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white">Gastos otimizáveis</p>
                        <p className="text-[11px] text-slate-400">Pequenos cortes sem perder qualidade</p>
                      </div>
                      <span className="text-xs font-extrabold font-mono text-amber-400 tabular-nums">
                        +{formatWholeCurrency(optimizableMonthly, currency)}/mês
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#0A1122] border border-[#1A2847] p-3.5 flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                        <Zap className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white">Aumento da poupança</p>
                        <p className="text-[11px] text-slate-400">+{formatWholeCurrency(100, currency)}/mês em 30 anos</p>
                      </div>
                      <span className="text-xs font-extrabold font-mono text-emerald-400 tabular-nums">
                        +{formatWholeCurrency(boost100Impact, currency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Summary box */}
                <div className="rounded-2xl bg-[#0C172E] border border-[#1A2847] p-4 grid grid-cols-2 gap-3 text-center">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Valores aportados</p>
                    <p className="text-sm font-extrabold text-white font-mono tabular-nums mt-0.5">
                      {formatWholeCurrency(totalContributed30, currency)}
                    </p>
                  </div>
                  <div className="border-l border-[#1A2847]">
                    <p className="text-[10px] uppercase tracking-wider text-[#00C8FF]">Podem representar a 8%</p>
                    <p className="text-sm font-extrabold text-emerald-400 font-mono tabular-nums mt-0.5">
                      {formatWholeCurrency(projHigh, currency)}
                    </p>
                  </div>
                </div>

                <p className="text-[10px] text-slate-500 text-center leading-relaxed px-2">
                  Estimativa educacional sem garantia de rentabilidade. Você pode ajustar todos os valores dentro do BrayFin.
                </p>
              </div>

              <button
                type="button"
                disabled={finishing}
                onClick={handleFinish}
                className="w-full py-4 rounded-2xl bg-[#1D72FF] hover:bg-[#2D7FFF] text-white font-bold text-base cursor-pointer disabled:opacity-60"
              >
                {finishing ? 'Abrindo seu painel...' : 'Entrar no BrayFin'}
              </button>
            </div>
          )}
        </div>

        {/* Expanded Flow Modal */}
        {flowExpanded && (
          <div className="absolute inset-0 z-50 bg-[#04070F]/95 backdrop-blur-sm p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-white">Para onde vai seu dinheiro</h2>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Salário base: {formatWholeCurrency(salary, currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFlowExpanded(false)}
                aria-label="Fechar visualização"
                className="p-2 rounded-xl bg-[#131F3A] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-3xl bg-[#0A1122] border border-[#1A2847] p-5">
              <BudgetFlowBreakdown salary={salary} items={flowItems} currency={currency} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {flowItems.map((item) => (
                <div key={item.label} className="rounded-xl bg-[#0A1122] border border-[#1A2847] p-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-xs font-semibold text-slate-200">{item.label}</span>
                  </div>
                  <p className="text-sm font-extrabold font-mono text-white tabular-nums mt-1">
                    {formatWholeCurrency(item.value, currency)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
