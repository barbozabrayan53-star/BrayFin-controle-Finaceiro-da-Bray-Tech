import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGoal,
  filterAndSortGoals,
  generateAutomatedSavingsTips,
  previewContribution,
  summarizeSavingsGoals,
} from './savingsGoals';
import type { Budget, FinancialGoal, Transaction } from '../types';

function makeGoal(overrides: Partial<FinancialGoal> = {}): FinancialGoal {
  return {
    id: 'goal-1',
    ownerId: 'u1',
    name: 'Reserva de Emergência',
    category: 'Reserva de Emergência',
    targetAmount: 10000,
    currentAmount: 2500,
    deadline: '2027-06-21',
    color: '#1D72FF',
    ...overrides,
  };
}

test('analyzeGoal calculates progress, remaining, and suggested monthly contribution', () => {
  const analysis = analyzeGoal(makeGoal({ deadline: '2027-06-21' }), '2026-12-21', 1500);
  assert.equal(analysis.progressPct, 25);
  assert.equal(analysis.remaining, 7500);
  assert.equal(analysis.isCompleted, false);
  assert.equal(analysis.isOverdue, false);
  assert.equal(analysis.paceStatus, 'no_ritmo');
  assert.ok(analysis.suggestedMonthly > 1000 && analysis.suggestedMonthly <= 1300);
});

test('analyzeGoal marks completed goal accurately and clamps progress at 100%', () => {
  const analysis = analyzeGoal(
    makeGoal({ targetAmount: 5000, currentAmount: 6200, deadline: '2026-01-01' }),
    '2026-12-21',
    500
  );
  assert.equal(analysis.progressPct, 100);
  assert.equal(analysis.remaining, 0);
  assert.equal(analysis.isCompleted, true);
  assert.equal(analysis.isOverdue, false);
  assert.equal(analysis.paceStatus, 'concluida');
});

test('analyzeGoal detects overdue and urgent goals', () => {
  const overdue = analyzeGoal(makeGoal({ deadline: '2026-12-01' }), '2026-12-21', 500);
  assert.equal(overdue.isOverdue, true);
  assert.equal(overdue.isUrgent, true);
  assert.equal(overdue.paceStatus, 'atrasada');

  const urgent = analyzeGoal(makeGoal({ deadline: '2027-01-20' }), '2026-12-21', 500);
  assert.equal(urgent.isOverdue, false);
  assert.equal(urgent.isUrgent, true);
  assert.equal(urgent.daysRemaining, 30);
});

test('summarizeSavingsGoals aggregates totals and counts', () => {
  const goals = [
    makeGoal({ id: 'g1', targetAmount: 10000, currentAmount: 5000, deadline: '2027-01-15' }),
    makeGoal({ id: 'g2', targetAmount: 4000, currentAmount: 4000, deadline: '2026-12-01' }),
  ];
  const summary = summarizeSavingsGoals(goals, '2026-12-21', 1000);
  assert.equal(summary.totalSaved, 9000);
  assert.equal(summary.totalTarget, 14000);
  assert.equal(summary.totalRemaining, 5000);
  assert.equal(summary.overallPct, 64);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.urgentCount, 1);
});

test('previewContribution handles deposits, goal completion, and clamped withdrawals', () => {
  const goal = makeGoal({ targetAmount: 1000, currentAmount: 800 });
  const deposit = previewContribution(goal, 250, 'aporte');
  assert.equal(deposit.nextAmount, 1050);
  assert.equal(deposit.nextPct, 100);
  assert.equal(deposit.nextRemaining, 0);
  assert.equal(deposit.reachesGoal, true);

  const withdraw = previewContribution(goal, 2000, 'resgate');
  assert.equal(withdraw.nextAmount, 0);
  assert.equal(withdraw.nextPct, 0);
  assert.equal(withdraw.nextRemaining, 1000);
  assert.equal(withdraw.reachesGoal, false);
});

test('filterAndSortGoals filters by status and sorts by deadline and progress', () => {
  const goals = [
    makeGoal({ id: 'done', targetAmount: 1000, currentAmount: 1000, deadline: '2026-11-01' }),
    makeGoal({ id: 'late', targetAmount: 5000, currentAmount: 1000, deadline: '2027-12-01' }),
    makeGoal({ id: 'soon', targetAmount: 3000, currentAmount: 2400, deadline: '2027-01-10' }),
  ];
  const analyses = goals.map((g) => analyzeGoal(g, '2026-12-21', 1000));

  assert.deepEqual(
    filterAndSortGoals(analyses, 'concluidas', 'prazo').map((a) => a.goal.id),
    ['done']
  );
  assert.deepEqual(
    filterAndSortGoals(analyses, 'urgentes', 'prazo').map((a) => a.goal.id),
    ['soon']
  );
  assert.deepEqual(
    filterAndSortGoals(analyses, 'andamento', 'prazo').map((a) => a.goal.id),
    ['soon', 'late']
  );
  assert.deepEqual(
    filterAndSortGoals(analyses, 'todas', 'progresso').map((a) => a.goal.id),
    ['done', 'soon', 'late']
  );
});

test('generateAutomatedSavingsTips produces actionable tips from goals, spending, and budgets', () => {
  const emptyTips = generateAutomatedSavingsTips({
    goals: [],
    transactions: [],
    budgets: [],
    monthlySurplus: 0,
    monthKey: '2026-12',
    currency: 'BRL',
    todayISO: '2026-12-21',
  });
  assert.equal(emptyTips.length, 1);
  assert.equal(emptyTips[0].kind, 'planejamento');

  const goals = [
    makeGoal({ id: 'g1', name: 'Viagem', targetAmount: 4000, currentAmount: 3400, deadline: '2027-01-20' }),
  ];
  const transactions: Transaction[] = [
    {
      id: 't1',
      ownerId: 'u1',
      description: 'Restaurante fim de semana',
      type: 'despesa',
      amount: 1000,
      category: 'Restaurantes',
      accountId: 'a1',
      toAccountId: '',
      date: '2026-12-10',
      status: 'pago',
      paymentMethod: 'credito',
      notes: '',
      installmentCurrent: 1,
      installmentTotal: 1,
    },
  ];
  const budgets: Budget[] = [
    {
      id: 'b1',
      ownerId: 'u1',
      category: 'Restaurantes',
      month: '2026-12',
      limitAmount: 700,
    },
  ];

  const tips = generateAutomatedSavingsTips({
    goals,
    transactions,
    budgets,
    monthlySurplus: 800,
    monthKey: '2026-12',
    currency: 'BRL',
    todayISO: '2026-12-21',
  });

  assert.ok(tips.length >= 3);
  assert.ok(tips.some((t) => t.kind === 'urgente'));
  assert.ok(tips.some((t) => t.kind === 'orcamento'));
  assert.ok(tips.some((t) => t.kind === 'economia'));
  assert.ok(tips.some((t) => t.kind === 'conquista'));
});
