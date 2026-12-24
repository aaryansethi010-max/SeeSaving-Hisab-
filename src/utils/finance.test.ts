import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReferralLink,
  calculateEmiMinor,
  computeAnnualPlanSavings,
  computeCategoryBreakdown,
  computeEarningSourcesBreakdown,
  computeLoanSummary,
  computeMemberBreakdown,
  computeMonthlySeriesForYear,
  computeNextEmiDueDate,
  computePaymentBreakdown,
  computePortfolioLoanStats,
  computeQuarterlySeriesForYear,
  computeReferralSummary,
  evaluateBudgetStatus,
  filterByDate,
  filterByDateRange,
  filterByMonth,
  filterByQuarter,
  filterByYear,
  formatDisplayDate,
  formatMoney,
  generateInviteCode,
  generateReferralCodeForUser,
  getQuarterForMonth,
  groupTransactionsByDate,
  isValidInviteCodeFormat,
  normalizeInviteCode,
  sanitizeCsvCell,
  sumExpenseMinor,
  sumIncomeMinor,
  toMinorUnits,
  validateTransactionInput,
} from './finance';
import type { Budget, Category, EarningSource, FamilyMember, LoanEmi, ReferralRecord, Transaction } from '../types';

const mockCategories: Category[] = [
  { id: 'cat_grocery', ownerId: 'u1', name: 'Grocery / Groceries', icon: 'ShoppingBasket', color: '#059669', isDefault: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
  { id: 'cat_milk', ownerId: 'u1', name: 'Milk & Dairy', icon: 'Milk', color: '#0891B2', isDefault: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
  { id: 'cat_fuel', ownerId: 'u1', name: 'Petrol / Diesel / Fuel', icon: 'Fuel', color: '#EA580C', isDefault: true, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
];

const sampleTx: Transaction[] = [
  { id: 't1', ownerId: 'u1', type: 'expense', amountMinor: 450000, categoryId: 'cat_grocery', date: '2026-01-10', time: '10:00', paymentMethod: 'UPI', description: 'Monthly grocery', hasReceipt: false, createdAt: '2026-01-10T10:00:00Z', updatedAt: '2026-01-10T10:00:00Z' },
  { id: 't2', ownerId: 'u1', type: 'expense', amountMinor: 120050, categoryId: 'cat_milk', date: '2026-01-10', time: '07:30', paymentMethod: 'Cash', description: 'Milk bill', hasReceipt: false, createdAt: '2026-01-10T07:30:00Z', updatedAt: '2026-01-10T07:30:00Z' },
  { id: 't3', ownerId: 'u1', type: 'expense', amountMinor: 300000, categoryId: 'cat_fuel', date: '2026-02-14', time: '18:00', paymentMethod: 'Credit Card', description: 'Petrol refill', hasReceipt: false, createdAt: '2026-02-14T18:00:00Z', updatedAt: '2026-02-14T18:00:00Z' },
  { id: 't4', ownerId: 'u1', type: 'expense', amountMinor: 520025, categoryId: 'cat_grocery', date: '2026-04-02', time: '11:00', paymentMethod: 'UPI', description: 'Q2 grocery', hasReceipt: false, createdAt: '2026-04-02T11:00:00Z', updatedAt: '2026-04-02T11:00:00Z' },
  { id: 't5', ownerId: 'u1', type: 'income', amountMinor: 7500000, categoryId: 'cat_income', date: '2026-01-01', time: '09:00', paymentMethod: 'Bank Transfer', description: 'Salary', hasReceipt: false, createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-01-01T09:00:00Z' },
  { id: 't6', ownerId: 'u1', type: 'expense', amountMinor: 1999, categoryId: 'cat_milk', date: '2025-12-31', time: '20:00', paymentMethod: 'Cash', description: 'Year end milk', hasReceipt: false, createdAt: '2025-12-31T20:00:00Z', updatedAt: '2025-12-31T20:00:00Z' },
];

test('toMinorUnits eliminates floating point rounding issues', () => {
  assert.equal(toMinorUnits('19.99'), 1999);
  assert.equal(toMinorUnits('0.1'), 10);
  assert.equal(toMinorUnits('0.2'), 20);
  assert.equal(toMinorUnits('0.1') + toMinorUnits('0.2'), 30);
  assert.equal(toMinorUnits('1,234.5'), 123450);
  assert.equal(toMinorUnits('4500'), 450000);
  assert.equal(Number.isNaN(toMinorUnits('abc')), true);
  assert.equal(Number.isNaN(toMinorUnits('12.345')), true);
});

test('formatMoney formats INR with Indian grouping and respects minor units', () => {
  assert.equal(formatMoney(450000, 'INR'), '₹4,500');
  assert.equal(formatMoney(120050, 'INR'), '₹1,200.50');
  assert.equal(formatMoney(12345600, 'INR'), '₹1,23,456');
  assert.equal(formatMoney(-50000, 'INR'), '-₹500');
});

test('date formatting is timezone-safe and supports Indian DD-MM-YYYY', () => {
  assert.equal(formatDisplayDate('2026-01-10', 'DD-MM-YYYY'), '10-01-2026');
  assert.equal(formatDisplayDate('2026-01-10', 'MM-DD-YYYY'), '01-10-2026');
  assert.equal(formatDisplayDate('2026-01-10', 'YYYY-MM-DD'), '2026-01-10');
});

test('daily, monthly, quarterly, yearly, and custom range filters are exact', () => {
  assert.equal(sumExpenseMinor(filterByDate(sampleTx, '2026-01-10')), 570050);
  assert.equal(sumExpenseMinor(filterByMonth(sampleTx, 2026, 1)), 570050);
  assert.equal(sumIncomeMinor(filterByMonth(sampleTx, 2026, 1)), 7500000);
  assert.equal(sumExpenseMinor(filterByQuarter(sampleTx, 2026, 1)), 870050); // Jan + Feb
  assert.equal(sumExpenseMinor(filterByQuarter(sampleTx, 2026, 2)), 520025); // Apr
  assert.equal(sumExpenseMinor(filterByYear(sampleTx, 2026)), 1390075);
  assert.equal(sumExpenseMinor(filterByYear(sampleTx, 2025)), 1999);
  assert.equal(sumExpenseMinor(filterByDateRange(sampleTx, '2026-01-10', '2026-02-14')), 870050);
  assert.equal(filterByDateRange(sampleTx, '2026-05-01', '2026-01-01').length, 0);
});

test('quarter helper maps every calendar month correctly', () => {
  assert.equal(getQuarterForMonth(1), 1);
  assert.equal(getQuarterForMonth(3), 1);
  assert.equal(getQuarterForMonth(4), 2);
  assert.equal(getQuarterForMonth(6), 2);
  assert.equal(getQuarterForMonth(7), 3);
  assert.equal(getQuarterForMonth(9), 3);
  assert.equal(getQuarterForMonth(10), 4);
  assert.equal(getQuarterForMonth(12), 4);
});

test('category and payment breakdowns sum accurately and exclude income', () => {
  const yearTx = filterByYear(sampleTx, 2026);
  const cats = computeCategoryBreakdown(yearTx, mockCategories);
  assert.equal(cats.length, 3);
  assert.equal(cats[0].categoryId, 'cat_grocery');
  assert.equal(cats[0].totalMinor, 970025);
  assert.equal(cats[0].count, 2);

  const payments = computePaymentBreakdown(yearTx);
  const totalPay = payments.reduce((acc, p) => acc + p.totalMinor, 0);
  assert.equal(totalPay, 1390075);
});

test('monthly and quarterly series compute exact buckets', () => {
  const monthly = computeMonthlySeriesForYear(sampleTx, 2026);
  assert.equal(monthly.length, 12);
  assert.equal(monthly[0].expenseMinor, 570050);
  assert.equal(monthly[0].incomeMinor, 7500000);
  assert.equal(monthly[1].expenseMinor, 300000);
  assert.equal(monthly[3].expenseMinor, 520025);

  const quarterly = computeQuarterlySeriesForYear(sampleTx, 2026);
  assert.equal(quarterly[0].expenseMinor, 870050);
  assert.equal(quarterly[1].expenseMinor, 520025);
  assert.equal(quarterly[2].expenseMinor, 0);
  assert.equal(quarterly[3].expenseMinor, 0);
});

test('grouping transactions by date preserves daily totals', () => {
  const groups = groupTransactionsByDate(filterByYear(sampleTx, 2026), 'newest');
  assert.equal(groups[0].date, '2026-04-02');
  assert.equal(groups[2].date, '2026-01-10');
  assert.equal(groups[2].totalExpenseMinor, 570050);
  assert.equal(groups[2].transactions.length, 2);
});

test('budget status triggers healthy, 80% warning, and 100% exceeded states', () => {
  const budget: Budget = {
    id: 'b_monthly',
    ownerId: 'u1',
    scope: 'monthly_overall',
    amountMinor: 1000000, // ₹10,000
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
  const catsById = Object.fromEntries(mockCategories.map((c) => [c.id, c]));

  const ok = evaluateBudgetStatus(budget, 500000, catsById);
  assert.equal(ok.level, 'healthy');
  assert.equal(ok.percentage, 50);
  assert.equal(ok.remainingMinor, 500000);

  const warn = evaluateBudgetStatus(budget, 800000, catsById);
  assert.equal(warn.level, 'warning');
  assert.equal(warn.percentage, 80);

  const over = evaluateBudgetStatus(budget, 1100000, catsById);
  assert.equal(over.level, 'exceeded');
  assert.equal(over.remainingMinor, -100000);
});

test('validateTransactionInput rejects invalid or empty entries', () => {
  assert.equal(validateTransactionInput({ amount: '', categoryId: 'cat_grocery', date: '2026-01-10', description: '', type: 'expense' }).valid, false);
  assert.equal(validateTransactionInput({ amount: '-50', categoryId: 'cat_grocery', date: '2026-01-10', description: '', type: 'expense' }).valid, false);
  assert.equal(validateTransactionInput({ amount: '250.75', categoryId: '', date: '2026-01-10', description: '', type: 'expense' }).valid, false);
  assert.equal(validateTransactionInput({ amount: '250.75', categoryId: 'cat_grocery', date: '2026-01-10', description: 'Milk', type: 'expense' }).valid, true);
});

test('sanitizeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('Milk, Fresh'), '"Milk, Fresh"');
});

test('invite code helpers normalize, generate, and validate cleanly', () => {
  assert.equal(normalizeInviteCode(' hb-4k9m2p '), 'HB-4K9M2P');
  assert.equal(isValidInviteCodeFormat('HB-4K9M2P'), true);
  assert.equal(isValidInviteCodeFormat('ab'), false);
  const generated = generateInviteCode();
  assert.equal(generated.startsWith('HB-'), true);
  assert.equal(isValidInviteCodeFormat(generated), true);
});

test('computeMemberBreakdown aggregates family expenses and share percentages accurately', () => {
  const members: FamilyMember[] = [
    { uid: 'm1', displayName: 'Aarav', role: 'owner', joinedAt: '2026-01-01T00:00:00Z' },
    { uid: 'm2', displayName: 'Priya', role: 'member', joinedAt: '2026-01-02T00:00:00Z' },
  ];
  const familyTx: Transaction[] = [
    { id: 'f1', ownerId: 'm1', addedByName: 'Aarav', type: 'expense', amountMinor: 600000, categoryId: 'cat_grocery', date: '2026-12-01', paymentMethod: 'UPI', description: 'Rent', hasReceipt: false, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' },
    { id: 'f2', ownerId: 'm2', addedByName: 'Priya', type: 'expense', amountMinor: 400000, categoryId: 'cat_grocery', date: '2026-12-02', paymentMethod: 'Cash', description: 'Grocery', hasReceipt: false, createdAt: '2026-12-02T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z' },
    { id: 'f3', ownerId: 'm2', addedByName: 'Priya', type: 'income', amountMinor: 5000000, categoryId: 'cat_income', date: '2026-12-03', paymentMethod: 'Bank Transfer', description: 'Salary', hasReceipt: false, createdAt: '2026-12-03T10:00:00Z', updatedAt: '2026-12-03T10:00:00Z' },
  ];
  const summary = computeMemberBreakdown(familyTx, members);
  assert.equal(summary[0].uid, 'm1');
  assert.equal(summary[0].totalExpenseMinor, 600000);
  assert.equal(summary[0].sharePercent, 60);
  assert.equal(summary[1].uid, 'm2');
  assert.equal(summary[1].totalExpenseMinor, 400000);
  assert.equal(summary[1].totalIncomeMinor, 5000000);
  assert.equal(summary[1].sharePercent, 40);
  assert.equal(summary[1].count, 2);
});

test('calculateEmiMinor handles 0% no-cost EMI and reducing-balance loans accurately', () => {
  // No-cost EMI: ₹60,000 over 12 months => ₹5,000/month
  assert.equal(calculateEmiMinor(6000000, 0, 12), 500000);

  // Standard reducing-balance: ₹10,00,000 at 8.5% p.a. for 120 months => ~₹12,398.57
  const emiMinor = calculateEmiMinor(100000000, 8.5, 120);
  assert.equal(Math.abs(emiMinor - 1239857) <= 5, true);
  assert.equal(calculateEmiMinor(0, 8.5, 120), 0);
  assert.equal(calculateEmiMinor(5000000, 9, 0), 0);
});

test('computeNextEmiDueDate rolls forward months and clamps day 31 in February', () => {
  const next = computeNextEmiDueDate(
    { startDate: '2026-01-31', dueDayOfMonth: 31, paidInstallments: 1, tenureMonths: 12, status: 'active' },
    '2026-02-10'
  );
  assert.equal(next, '2026-02-28');

  const closed = computeNextEmiDueDate(
    { startDate: '2026-01-05', dueDayOfMonth: 5, paidInstallments: 12, tenureMonths: 12, status: 'closed' },
    '2026-12-23'
  );
  assert.equal(closed, null);
});

test('computeLoanSummary and computePortfolioLoanStats aggregate active and closed loans accurately', () => {
  const loans: LoanEmi[] = [
    {
      id: 'l1', ownerId: 'u1', name: 'Car Loan', lender: 'SBI', loanType: 'car',
      principalMinor: 50000000, interestRateAnnual: 9, tenureMonths: 60, emiMinor: 1037900,
      paidInstallments: 12, startDate: '2025-12-25', dueDayOfMonth: 25, paymentMethod: 'Bank Transfer',
      status: 'active', createdAt: '2025-12-25T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'l2', ownerId: 'u1', name: 'Phone EMI', lender: 'ICICI', loanType: 'electronics',
      principalMinor: 6000000, interestRateAnnual: 0, tenureMonths: 6, emiMinor: 1000000,
      paidInstallments: 6, startDate: '2026-01-05', dueDayOfMonth: 5, paymentMethod: 'Credit Card',
      status: 'closed', createdAt: '2026-01-05T00:00:00Z', updatedAt: '2026-06-05T00:00:00Z',
    },
  ];
  const carSummary = computeLoanSummary(loans[0], '2026-12-23');
  assert.equal(carSummary.remainingInstallments, 48);
  assert.equal(carSummary.progressPercent, 20);
  assert.equal(carSummary.nextDueDate, '2026-12-25');
  assert.equal(carSummary.isDueSoon, true);
  assert.equal(carSummary.isOverdue, false);

  const stats = computePortfolioLoanStats(loans, '2026-12-23');
  assert.equal(stats.activeCount, 1);
  assert.equal(stats.closedCount, 1);
  assert.equal(stats.monthlyEmiMinor, 1037900);
  assert.equal(stats.nextDue?.loan.id, 'l1');
});

test('referral code, link builder, and summary compute earned vs pending rewards accurately', () => {
  const code = generateReferralCodeForUser('user_abc123');
  assert.equal(code.startsWith('HB-'), true);
  assert.equal(buildReferralLink('https://example.com/', code), `https://example.com/?ref=${code}`);

  const refs: ReferralRecord[] = [
    { id: 'r1', ownerId: 'u1', friendName: 'Aarav', referralCode: code, status: 'subscribed', rewardMinor: 15000, date: '2026-12-01', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' },
    { id: 'r2', ownerId: 'u1', friendName: 'Neha', referralCode: code, status: 'joined', rewardMinor: 15000, date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z', updatedAt: '2026-12-10T00:00:00Z' },
    { id: 'r3', ownerId: 'u1', friendName: 'Vikram', referralCode: code, status: 'invited', rewardMinor: 15000, date: '2026-12-20', createdAt: '2026-12-20T00:00:00Z', updatedAt: '2026-12-20T00:00:00Z' },
  ];
  const sum = computeReferralSummary(refs);
  assert.equal(sum.totalCount, 3);
  assert.equal(sum.subscribedCount, 1);
  assert.equal(sum.joinedCount, 1);
  assert.equal(sum.invitedCount, 1);
  assert.equal(sum.earnedRewardMinor, 15000);
  assert.equal(sum.pendingRewardMinor, 30000);
});

test('computeEarningSourcesBreakdown aggregates revenue streams and share percentages', () => {
  const sources: EarningSource[] = [
    { id: 'e1', ownerId: 'u1', title: 'Pro plan revenue', sourceType: 'subscription', amountMinor: 600000, frequency: 'monthly', date: '2026-12-01', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' },
    { id: 'e2', ownerId: 'u1', title: 'Family membership', sourceType: 'membership', amountMinor: 300000, frequency: 'monthly', date: '2026-12-02', createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z' },
    { id: 'e3', ownerId: 'u1', title: 'Referral bonus', sourceType: 'referral', amountMinor: 100000, frequency: 'one_time', date: '2026-12-03', createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z' },
  ];
  const breakdown = computeEarningSourcesBreakdown(sources);
  assert.equal(breakdown[0].sourceType, 'subscription');
  assert.equal(breakdown[0].sharePercent, 60);
  assert.equal(breakdown[1].sharePercent, 30);
  assert.equal(breakdown[2].sharePercent, 10);
});

test('computeAnnualPlanSavings calculates yearly discount accurately', () => {
  const savings = computeAnnualPlanSavings(19900, 179900);
  assert.equal(savings.savedMinor, 58900); // 238800 - 179900
  assert.equal(savings.savedPercent, 25);
  assert.equal(computeAnnualPlanSavings(0, 0).savedPercent, 0);
});


