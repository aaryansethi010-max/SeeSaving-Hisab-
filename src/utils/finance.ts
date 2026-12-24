import { CURRENCY_META, MONTH_SHORT_NAMES, PAYMENT_METHODS, QUARTER_DEFINITIONS } from '../constants/categories';
import {
  Budget,
  BudgetStatus,
  Category,
  CategorySummary,
  CurrencyCode,
  DateFormatOption,
  DateGroup,
  EarningSource,
  EarningSourceType,
  FamilyMember,
  LoanEmi,
  LoanSummary,
  MemberSummary,
  PaymentSummary,
  PortfolioLoanStats,
  ReferralRecord,
  ReferralSummary,
  Transaction,
  VALIDATION_LIMITS,
} from '../types';

/**
 * Convert user-entered decimal string/number to exact integer minor units (e.g., paise/cents).
 * Avoids floating-point rounding errors like 19.99 * 100 === 1998.9999999999998.
 */
export function toMinorUnits(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return NaN;
    return Math.round((input + Number.EPSILON) * 100);
  }
  const cleaned = input.replace(/[,\s]/g, '').trim();
  if (!cleaned) return NaN;
  const match = /^(-)?(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return NaN;
  const sign = match[1] === '-' ? -1 : 1;
  const whole = parseInt(match[2], 10);
  const fracRaw = match[3] || '';
  const frac = parseInt(fracRaw.padEnd(2, '0'), 10);
  return sign * (whole * 100 + frac);
}

export function fromMinorUnits(amountMinor: number): number {
  return amountMinor / 100;
}

export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; decimals?: number }
): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META.INR;
  const major = amountMinor / 100;
  const isWhole = amountMinor % 100 === 0;
  const decimals = options?.decimals ?? (options?.compact && Math.abs(major) >= 1000 ? 0 : isWhole ? 0 : 2);

  if (options?.compact && Math.abs(major) >= 100000 && currency === 'INR') {
    return `${meta.symbol}${(major / 100000).toFixed(major % 100000 === 0 ? 0 : 1)}L`;
  }
  if (options?.compact && Math.abs(major) >= 1000) {
    return `${meta.symbol}${(major / 1000).toFixed(major % 1000 === 0 ? 0 : 1)}k`;
  }

  const formatted = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(major));

  return `${amountMinor < 0 ? '-' : ''}${meta.symbol}${formatted}`;
}

export function formatMoneyPlain(amountMinor: number): string {
  const value = (amountMinor / 100).toFixed(2);
  return value.endsWith('.00') ? value.slice(0, -3) : value;
}

/**
 * Timezone-safe local today date as YYYY-MM-DD.
 */
export function getLocalToday(refDate: Date = new Date()): string {
  const y = refDate.getFullYear();
  const m = String(refDate.getMonth() + 1).padStart(2, '0');
  const d = String(refDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalNowTime(refDate: Date = new Date()): string {
  return `${String(refDate.getHours()).padStart(2, '0')}:${String(refDate.getMinutes()).padStart(2, '0')}`;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } | null {
  if (!VALIDATION_LIMITS.DATE_PATTERN.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { year: y, month: m, day: d };
}

export function formatDisplayDate(dateStr: string, format: DateFormatOption = 'DD-MM-YYYY'): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return dateStr;
  const dd = String(parts.day).padStart(2, '0');
  const mm = String(parts.month).padStart(2, '0');
  const yyyy = String(parts.year);
  if (format === 'MM-DD-YYYY') return `${mm}-${dd}-${yyyy}`;
  if (format === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  return `${dd}-${mm}-${yyyy}`;
}

export function formatReadableDateLabel(dateStr: string, todayStr: string, format: DateFormatOption = 'DD-MM-YYYY'): string {
  if (dateStr === todayStr) return `Today · ${formatDisplayDate(dateStr, format)}`;
  const todayParts = parseDateParts(todayStr);
  const parts = parseDateParts(dateStr);
  if (todayParts && parts) {
    const tDate = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);
    const dDate = Date.UTC(parts.year, parts.month - 1, parts.day);
    const diffDays = Math.round((tDate - dDate) / 86_400_000);
    if (diffDays === 1) return `Yesterday · ${formatDisplayDate(dateStr, format)}`;
  }
  return formatDisplayDate(dateStr, format);
}

export function getQuarterForMonth(month: number): 1 | 2 | 3 | 4 {
  if (month <= 3) return 1;
  if (month <= 6) return 2;
  if (month <= 9) return 3;
  return 4;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function shiftDateDays(dateStr: string, deltaDays: number): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return dateStr;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function isValidDateRange(from: string, to: string): boolean {
  if (!parseDateParts(from) || !parseDateParts(to)) return false;
  return from <= to;
}

export function sumExpenseMinor(transactions: Transaction[]): number {
  let total = 0;
  for (const tx of transactions) {
    if (tx.type === 'expense' && Number.isFinite(tx.amountMinor) && tx.amountMinor > 0) {
      total += tx.amountMinor;
    }
  }
  return total;
}

export function sumIncomeMinor(transactions: Transaction[]): number {
  let total = 0;
  for (const tx of transactions) {
    if (tx.type === 'income' && Number.isFinite(tx.amountMinor) && tx.amountMinor > 0) {
      total += tx.amountMinor;
    }
  }
  return total;
}

export function filterByDate(transactions: Transaction[], dateStr: string): Transaction[] {
  return transactions.filter((t) => t.date === dateStr);
}

export function filterByMonth(transactions: Transaction[], year: number, month: number): Transaction[] {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return transactions.filter((t) => t.date.startsWith(prefix));
}

export function filterByQuarter(transactions: Transaction[], year: number, quarter: 1 | 2 | 3 | 4): Transaction[] {
  const def = QUARTER_DEFINITIONS[quarter - 1];
  return transactions.filter((t) => {
    const p = parseDateParts(t.date);
    return p !== null && p.year === year && def.months.includes(p.month as never);
  });
}

export function filterByYear(transactions: Transaction[], year: number): Transaction[] {
  const prefix = `${year}-`;
  return transactions.filter((t) => t.date.startsWith(prefix));
}

export function filterByDateRange(transactions: Transaction[], fromDate: string, toDate: string): Transaction[] {
  if (!isValidDateRange(fromDate, toDate)) return [];
  return transactions.filter((t) => t.date >= fromDate && t.date <= toDate);
}

export function groupTransactionsByDate(
  transactions: Transaction[],
  sortOrder: 'newest' | 'oldest' | 'highest' | 'lowest' = 'newest'
): DateGroup[] {
  const sorted = [...transactions].sort((a, b) => {
    if (sortOrder === 'highest') return b.amountMinor - a.amountMinor || b.date.localeCompare(a.date);
    if (sortOrder === 'lowest') return a.amountMinor - b.amountMinor || b.date.localeCompare(a.date);
    const keyA = `${a.date}T${a.time || '00:00'}|${a.createdAt}`;
    const keyB = `${b.date}T${b.time || '00:00'}|${b.createdAt}`;
    return sortOrder === 'oldest' ? keyA.localeCompare(keyB) : keyB.localeCompare(keyA);
  });

  if (sortOrder === 'highest' || sortOrder === 'lowest') {
    const map = new Map<string, Transaction[]>();
    for (const tx of sorted) {
      const list = map.get(tx.date) || [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries()).map(([date, list]) => ({
      date,
      totalExpenseMinor: sumExpenseMinor(list),
      totalIncomeMinor: sumIncomeMinor(list),
      transactions: list,
    }));
  }

  const map = new Map<string, Transaction[]>();
  for (const tx of sorted) {
    const list = map.get(tx.date) || [];
    list.push(tx);
    map.set(tx.date, list);
  }
  return Array.from(map.entries()).map(([date, list]) => ({
    date,
    totalExpenseMinor: sumExpenseMinor(list),
    totalIncomeMinor: sumIncomeMinor(list),
    transactions: list,
  }));
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[]
): CategorySummary[] {
  const expenses = transactions.filter((t) => t.type === 'expense');
  const totalMinor = sumExpenseMinor(expenses);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const buckets = new Map<string, { totalMinor: number; count: number }>();

  for (const tx of expenses) {
    const cur = buckets.get(tx.categoryId) || { totalMinor: 0, count: 0 };
    cur.totalMinor += tx.amountMinor;
    cur.count += 1;
    buckets.set(tx.categoryId, cur);
  }

  return Array.from(buckets.entries())
    .map(([categoryId, data]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name || 'Other Expenses',
        icon: cat?.icon || 'Tag',
        color: cat?.color || '#64748B',
        totalMinor: data.totalMinor,
        count: data.count,
        sharePercent: totalMinor > 0 ? Math.round((data.totalMinor / totalMinor) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

export function computePaymentBreakdown(transactions: Transaction[]): PaymentSummary[] {
  const expenses = transactions.filter((t) => t.type === 'expense');
  const totalMinor = sumExpenseMinor(expenses);
  const buckets = new Map<string, { totalMinor: number; count: number }>();

  for (const method of PAYMENT_METHODS) {
    buckets.set(method, { totalMinor: 0, count: 0 });
  }
  for (const tx of expenses) {
    const cur = buckets.get(tx.paymentMethod) || { totalMinor: 0, count: 0 };
    cur.totalMinor += tx.amountMinor;
    cur.count += 1;
    buckets.set(tx.paymentMethod, cur);
  }

  return Array.from(buckets.entries())
    .map(([method, data]) => ({
      method: method as PaymentSummary['method'],
      totalMinor: data.totalMinor,
      count: data.count,
      sharePercent: totalMinor > 0 ? Math.round((data.totalMinor / totalMinor) * 1000) / 10 : 0,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

export function computeDailySeriesForMonth(
  transactions: Transaction[],
  year: number,
  month: number
): { day: string; date: string; expenseMinor: number; expense: number }[] {
  const days = getDaysInMonth(year, month);
  const totals = new Array<number>(days).fill(0);
  const monthTx = filterByMonth(transactions, year, month);
  for (const tx of monthTx) {
    if (tx.type !== 'expense') continue;
    const p = parseDateParts(tx.date);
    if (p && p.day >= 1 && p.day <= days) {
      totals[p.day - 1] += tx.amountMinor;
    }
  }
  const mm = String(month).padStart(2, '0');
  return totals.map((minor, i) => ({
    day: String(i + 1),
    date: `${year}-${mm}-${String(i + 1).padStart(2, '0')}`,
    expenseMinor: minor,
    expense: fromMinorUnits(minor),
  }));
}

export function computeLastNDaysSeries(
  transactions: Transaction[],
  endDate: string,
  days = 14
): { label: string; date: string; expenseMinor: number; expense: number }[] {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    map.set(tx.date, (map.get(tx.date) || 0) + tx.amountMinor);
  }
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = shiftDateDays(endDate, -i);
    const p = parseDateParts(date);
    const label = p ? `${p.day} ${MONTH_SHORT_NAMES[p.month - 1]}` : date;
    const minor = map.get(date) || 0;
    series.push({ label, date, expenseMinor: minor, expense: fromMinorUnits(minor) });
  }
  return series;
}

export function computeMonthlySeriesForYear(
  transactions: Transaction[],
  year: number
): { month: number; label: string; expenseMinor: number; incomeMinor: number; expense: number; income: number }[] {
  const exp = new Array<number>(12).fill(0);
  const inc = new Array<number>(12).fill(0);
  for (const tx of filterByYear(transactions, year)) {
    const p = parseDateParts(tx.date);
    if (!p) continue;
    if (tx.type === 'expense') exp[p.month - 1] += tx.amountMinor;
    if (tx.type === 'income') inc[p.month - 1] += tx.amountMinor;
  }
  return MONTH_SHORT_NAMES.map((label, idx) => ({
    month: idx + 1,
    label,
    expenseMinor: exp[idx],
    incomeMinor: inc[idx],
    expense: fromMinorUnits(exp[idx]),
    income: fromMinorUnits(inc[idx]),
  }));
}

export function computeQuarterlySeriesForYear(
  transactions: Transaction[],
  year: number
): { quarter: 1 | 2 | 3 | 4; label: string; rangeLabel: string; expenseMinor: number; expense: number }[] {
  return QUARTER_DEFINITIONS.map((def) => {
    const qTx = filterByQuarter(transactions, year, def.quarter);
    const minor = sumExpenseMinor(qTx);
    return {
      quarter: def.quarter,
      label: def.label,
      rangeLabel: def.rangeLabel,
      expenseMinor: minor,
      expense: fromMinorUnits(minor),
    };
  });
}

export function computeCategoryMonthlyTrend(
  transactions: Transaction[],
  categoryId: string,
  year: number
): { month: number; label: string; expenseMinor: number; expense: number }[] {
  const exp = new Array<number>(12).fill(0);
  for (const tx of filterByYear(transactions, year)) {
    if (tx.type !== 'expense' || tx.categoryId !== categoryId) continue;
    const p = parseDateParts(tx.date);
    if (p) exp[p.month - 1] += tx.amountMinor;
  }
  return MONTH_SHORT_NAMES.map((label, idx) => ({
    month: idx + 1,
    label,
    expenseMinor: exp[idx],
    expense: fromMinorUnits(exp[idx]),
  }));
}

export function evaluateBudgetStatus(
  budget: Budget,
  spentMinor: number,
  categoriesById: Record<string, Category>
): BudgetStatus {
  const remainingMinor = budget.amountMinor - spentMinor;
  const percentage = budget.amountMinor > 0 ? Math.round((spentMinor / budget.amountMinor) * 1000) / 10 : 0;
  let level: BudgetStatus['level'] = 'healthy';
  if (percentage >= 100) level = 'exceeded';
  else if (percentage >= 80) level = 'warning';

  let label = 'Monthly Overall Budget';
  if (budget.scope === 'quarterly_overall') label = 'Quarterly Overall Budget';
  else if (budget.scope === 'yearly_overall') label = 'Yearly Overall Budget';
  else if (budget.scope === 'category_monthly') {
    label = budget.categoryId ? (categoriesById[budget.categoryId]?.name || 'Category Budget') : 'Category Budget';
  }

  return { budget, spentMinor, remainingMinor, percentage, level, label };
}

export function computeAllBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  refYear: number,
  refMonth: number,
  categoriesById: Record<string, Category>
): BudgetStatus[] {
  const monthTx = filterByMonth(transactions, refYear, refMonth);
  const yearTx = filterByYear(transactions, refYear);
  const monthTotal = sumExpenseMinor(monthTx);
  const yearTotal = sumExpenseMinor(yearTx);
  const quarter = getQuarterForMonth(refMonth);
  const quarterTotal = sumExpenseMinor(filterByQuarter(transactions, refYear, quarter));

  return budgets
    .filter((b) => b.amountMinor > 0)
    .map((b) => {
      let spent = 0;
      if (b.scope === 'monthly_overall') spent = monthTotal;
      else if (b.scope === 'quarterly_overall') spent = quarterTotal;
      else if (b.scope === 'yearly_overall') spent = yearTotal;
      else if (b.scope === 'category_monthly' && b.categoryId) {
        spent = sumExpenseMinor(monthTx.filter((t) => t.categoryId === b.categoryId));
      }
      return evaluateBudgetStatus(b, spent, categoriesById);
    });
}

export function getAvailableYears(transactions: Transaction[], refYear: number): number[] {
  const years = new Set<number>([refYear, refYear - 1]);
  for (const tx of transactions) {
    const p = parseDateParts(tx.date);
    if (p) years.add(p.year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  // Prevent CSV formula injection
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function generateSafeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export interface TransactionInputValidation {
  valid: boolean;
  errors: Record<string, string>;
  amountMinor: number;
}

export function validateTransactionInput(input: {
  amount: string;
  categoryId: string;
  date: string;
  time?: string;
  description: string;
  type: 'expense' | 'income';
}): TransactionInputValidation {
  const errors: Record<string, string> = {};
  const amountMinor = toMinorUnits(input.amount);

  if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
    errors.amount = 'Enter a valid amount greater than 0 (up to 2 decimal places).';
  } else if (amountMinor > VALIDATION_LIMITS.MAX_AMOUNT_MINOR) {
    errors.amount = 'Amount exceeds the maximum allowed limit.';
  }

  if (input.type === 'expense' && !input.categoryId.trim()) {
    errors.categoryId = 'Please select an expense category.';
  }

  if (!parseDateParts(input.date)) {
    errors.date = 'Select a valid date.';
  }

  if (input.time && !VALIDATION_LIMITS.TIME_PATTERN.test(input.time)) {
    errors.time = 'Use HH:MM 24-hour time format.';
  }

  if (input.description.length > VALIDATION_LIMITS.DESCRIPTION_MAX) {
    errors.description = `Notes must be under ${VALIDATION_LIMITS.DESCRIPTION_MAX} characters.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    amountMinor,
  };
}

export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim().slice(0, 24);
}

export function isValidInviteCodeFormat(code: string): boolean {
  return /^[A-Z0-9_-]{4,24}$/.test(code);
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `HB-${suffix}`;
}

export function computeMemberBreakdown(
  transactions: Transaction[],
  members: FamilyMember[]
): MemberSummary[] {
  const totalExpenseMinor = sumExpenseMinor(transactions);
  const buckets = new Map<string, MemberSummary>();

  for (const m of members) {
    buckets.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName,
      role: m.role,
      totalExpenseMinor: 0,
      totalIncomeMinor: 0,
      count: 0,
      sharePercent: 0,
    });
  }

  for (const tx of transactions) {
    const existing = buckets.get(tx.ownerId) || {
      uid: tx.ownerId,
      displayName: tx.addedByName || 'Family Member',
      role: 'member' as const,
      totalExpenseMinor: 0,
      totalIncomeMinor: 0,
      count: 0,
      sharePercent: 0,
    };
    if (tx.type === 'expense') {
      existing.totalExpenseMinor += tx.amountMinor;
    } else {
      existing.totalIncomeMinor += tx.amountMinor;
    }
    existing.count += 1;
    buckets.set(tx.ownerId, existing);
  }

  return Array.from(buckets.values())
    .map((m) => ({
      ...m,
      sharePercent:
        totalExpenseMinor > 0 ? Math.round((m.totalExpenseMinor / totalExpenseMinor) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.totalExpenseMinor - a.totalExpenseMinor);
}

/**
 * Standard reducing-balance monthly EMI in integer minor units.
 * Handles 0% interest (no-cost EMI) with exact ceiling/rounding division.
 */
export function calculateEmiMinor(
  principalMinor: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  if (!Number.isFinite(principalMinor) || principalMinor <= 0) return 0;
  if (!Number.isFinite(tenureMonths) || tenureMonths <= 0) return 0;
  const n = Math.round(tenureMonths);
  const rate = Number.isFinite(annualRatePercent) && annualRatePercent > 0 ? annualRatePercent : 0;

  if (rate === 0) {
    return Math.round(principalMinor / n);
  }

  const r = rate / 12 / 100;
  const factor = Math.pow(1 + r, n);
  const emi = (principalMinor * r * factor) / (factor - 1);
  return Math.round(emi);
}

function buildClampedDate(year: number, month: number, dayOfMonth: number): string {
  const maxDay = getDaysInMonth(year, month);
  const day = Math.max(1, Math.min(dayOfMonth, maxDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function computeNextEmiDueDate(
  loan: Pick<LoanEmi, 'startDate' | 'dueDayOfMonth' | 'paidInstallments' | 'tenureMonths' | 'status'>,
  todayStr: string
): string | null {
  if (loan.status === 'closed' || loan.paidInstallments >= loan.tenureMonths) {
    return null;
  }

  const startParts = parseDateParts(loan.startDate) || parseDateParts(todayStr);
  if (!startParts) return null;

  // Next unpaid installment index is paidInstallments (0-based from start month)
  const totalMonthsFromStart = (startParts.year * 12 + (startParts.month - 1)) + loan.paidInstallments;
  const dueYear = Math.floor(totalMonthsFromStart / 12);
  const dueMonth = (totalMonthsFromStart % 12) + 1;
  return buildClampedDate(dueYear, dueMonth, loan.dueDayOfMonth);
}

export function diffDaysBetween(fromDateStr: string, toDateStr: string): number | null {
  const a = parseDateParts(fromDateStr);
  const b = parseDateParts(toDateStr);
  if (!a || !b) return null;
  const ua = Date.UTC(a.year, a.month - 1, a.day);
  const ub = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((ub - ua) / 86_400_000);
}

export function computeLoanSummary(loan: LoanEmi, todayStr: string): LoanSummary {
  const tenure = Math.max(1, Math.round(loan.tenureMonths));
  const paidCount = Math.max(0, Math.min(Math.round(loan.paidInstallments), tenure));
  const remainingInstallments = Math.max(0, tenure - paidCount);
  const totalPayableMinor = loan.emiMinor * tenure;
  const totalInterestMinor = Math.max(0, totalPayableMinor - loan.principalMinor);
  const paidAmountMinor = loan.emiMinor * paidCount;
  const remainingAmountMinor = Math.max(0, totalPayableMinor - paidAmountMinor);
  const progressPercent = Math.round((paidCount / tenure) * 1000) / 10;

  const isClosed = loan.status === 'closed' || remainingInstallments === 0;
  const nextDueDate = isClosed ? null : computeNextEmiDueDate(loan, todayStr);
  const daysUntilDue = nextDueDate ? diffDaysBetween(todayStr, nextDueDate) : null;
  const isOverdue = daysUntilDue !== null && daysUntilDue < 0;
  const isDueSoon = daysUntilDue !== null && daysUntilDue >= 0 && daysUntilDue <= 7;

  return {
    loan,
    totalPayableMinor,
    totalInterestMinor,
    remainingInstallments,
    paidAmountMinor,
    remainingAmountMinor,
    progressPercent,
    nextDueDate,
    daysUntilDue,
    isDueSoon,
    isOverdue,
  };
}

export function computePortfolioLoanStats(loans: LoanEmi[], todayStr: string): PortfolioLoanStats {
  const summaries = loans.map((l) => computeLoanSummary(l, todayStr));
  let activeCount = 0;
  let closedCount = 0;
  let monthlyEmiMinor = 0;
  let totalPrincipalMinor = 0;
  let totalPayableMinor = 0;
  let totalPaidMinor = 0;
  let totalRemainingMinor = 0;
  let nextDue: LoanSummary | null = null;

  for (const s of summaries) {
    totalPrincipalMinor += s.loan.principalMinor;
    totalPayableMinor += s.totalPayableMinor;
    totalPaidMinor += s.paidAmountMinor;
    totalRemainingMinor += s.remainingAmountMinor;

    if (s.loan.status === 'closed' || s.remainingInstallments === 0) {
      closedCount += 1;
    } else {
      activeCount += 1;
      monthlyEmiMinor += s.loan.emiMinor;
      if (s.nextDueDate && (!nextDue || !nextDue.nextDueDate || s.nextDueDate < nextDue.nextDueDate)) {
        nextDue = s;
      }
    }
  }

  return {
    activeCount,
    closedCount,
    monthlyEmiMinor,
    totalPrincipalMinor,
    totalPayableMinor,
    totalPaidMinor,
    totalRemainingMinor,
    nextDue,
  };
}

export function generateReferralCodeForUser(uidOrSeed: string): string {
  const clean = uidOrSeed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const base = clean.slice(0, 6).padEnd(6, 'X');
  let hash = 0;
  for (let i = 0; i < uidOrSeed.length; i++) {
    hash = (hash * 31 + uidOrSeed.charCodeAt(i)) % 9999;
  }
  const suffix = String(Math.abs(hash)).padStart(4, '0');
  return `HB-${base.slice(0, 3)}${suffix.slice(0, 3)}`;
}

export function buildReferralLink(origin: string, code: string): string {
  const safeOrigin = origin.replace(/\/+$/, '');
  return `${safeOrigin}/?ref=${encodeURIComponent(code)}`;
}

export function computeReferralSummary(referrals: ReferralRecord[]): ReferralSummary {
  let invitedCount = 0;
  let joinedCount = 0;
  let subscribedCount = 0;
  let earnedRewardMinor = 0;
  let pendingRewardMinor = 0;

  for (const r of referrals) {
    if (r.status === 'subscribed') {
      subscribedCount += 1;
      earnedRewardMinor += Math.max(0, r.rewardMinor);
    } else if (r.status === 'joined') {
      joinedCount += 1;
      pendingRewardMinor += Math.max(0, r.rewardMinor);
    } else {
      invitedCount += 1;
      pendingRewardMinor += Math.max(0, r.rewardMinor);
    }
  }

  return {
    totalCount: referrals.length,
    invitedCount,
    joinedCount,
    subscribedCount,
    earnedRewardMinor,
    pendingRewardMinor,
  };
}

export function computeEarningSourcesBreakdown(
  sources: EarningSource[]
): { sourceType: EarningSourceType; totalMinor: number; count: number; sharePercent: number }[] {
  let grandTotal = 0;
  const buckets = new Map<EarningSourceType, { totalMinor: number; count: number }>();

  for (const s of sources) {
    if (!Number.isFinite(s.amountMinor) || s.amountMinor <= 0) continue;
    grandTotal += s.amountMinor;
    const cur = buckets.get(s.sourceType) || { totalMinor: 0, count: 0 };
    cur.totalMinor += s.amountMinor;
    cur.count += 1;
    buckets.set(s.sourceType, cur);
  }

  return Array.from(buckets.entries())
    .map(([sourceType, data]) => ({
      sourceType,
      totalMinor: data.totalMinor,
      count: data.count,
      sharePercent: grandTotal > 0 ? Math.round((data.totalMinor / grandTotal) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

export function computeAnnualPlanSavings(
  monthlyMinor: number,
  yearlyMinor: number
): { savedMinor: number; savedPercent: number } {
  if (monthlyMinor <= 0 || yearlyMinor <= 0) return { savedMinor: 0, savedPercent: 0 };
  const fullYear = monthlyMinor * 12;
  const savedMinor = Math.max(0, fullYear - yearlyMinor);
  const savedPercent = Math.round((savedMinor / fullYear) * 100);
  return { savedMinor, savedPercent };
}


