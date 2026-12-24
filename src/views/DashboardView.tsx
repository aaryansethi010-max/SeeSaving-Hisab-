import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Landmark, Plus } from 'lucide-react';
import { CURRENCY_META, MONTH_NAMES } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import {
  computeAllBudgetStatuses,
  computeCategoryBreakdown,
  computeLastNDaysSeries,
  computeMonthlySeriesForYear,
  computePortfolioLoanStats,
  filterByDate,
  filterByMonth,
  filterByYear,
  formatDisplayDate,
  formatMoney,
  getLocalToday,
  parseDateParts,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';
import { TransactionList } from '../components/TransactionList';

export function DashboardView() {
  const { transactions, categories, categoriesById, budgets, loans, profile, setRoute, openQuickAdd } = useLedger();
  const [selectedDate, setSelectedDate] = useState(getLocalToday());
  const loanStats = useMemo(() => computePortfolioLoanStats(loans, getLocalToday()), [loans]);

  const dateParts = parseDateParts(selectedDate) || { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() };
  const isDark = profile.theme === 'dark';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const stats = useMemo(() => {
    const todayTx = filterByDate(transactions, selectedDate);
    const monthTx = filterByMonth(transactions, dateParts.year, dateParts.month);
    const yearTx = filterByYear(transactions, dateParts.year);

    const todayExpense = sumExpenseMinor(todayTx);
    const monthExpense = sumExpenseMinor(monthTx);
    const yearExpense = sumExpenseMinor(yearTx);
    const overallExpense = sumExpenseMinor(transactions);
    const monthIncome = sumIncomeMinor(monthTx);
    const overallIncome = sumIncomeMinor(transactions);

    const monthCategoryBreakdown = computeCategoryBreakdown(monthTx, categories);
    const highestCategory = monthCategoryBreakdown[0] || null;

    const monthlyOverallBudget = budgets.find((b) => b.scope === 'monthly_overall') || null;
    const remainingBudgetMinor = monthlyOverallBudget ? monthlyOverallBudget.amountMinor - monthExpense : null;
    const budgetPercent =
      monthlyOverallBudget && monthlyOverallBudget.amountMinor > 0
        ? Math.round((monthExpense / monthlyOverallBudget.amountMinor) * 1000) / 10
        : null;

    const alerts = computeAllBudgetStatuses(
      budgets,
      transactions,
      dateParts.year,
      dateParts.month,
      categoriesById
    ).filter((s) => s.level === 'warning' || s.level === 'exceeded');

    const dailySeries = computeLastNDaysSeries(transactions, selectedDate, 14);
    const monthlySeries = computeMonthlySeriesForYear(transactions, dateParts.year);

    const recentTx = [...transactions]
      .sort((a, b) => `${b.date}T${b.time || '00:00'}|${b.createdAt}`.localeCompare(`${a.date}T${a.time || '00:00'}|${a.createdAt}`))
      .slice(0, 7);

    return {
      todayExpense,
      monthExpense,
      yearExpense,
      overallExpense,
      monthIncome,
      overallIncome,
      monthCategoryBreakdown,
      highestCategory,
      monthlyOverallBudget,
      remainingBudgetMinor,
      budgetPercent,
      alerts,
      dailySeries,
      monthlySeries,
      recentTx,
    };
  }, [transactions, categories, categoriesById, budgets, selectedDate, dateParts.year, dateParts.month]);

  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  return (
    <div className="space-y-6">
      {/* Dashboard Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Showing overview for <span className="font-medium text-slate-900 dark:text-slate-100">{MONTH_NAMES[dateParts.month - 1]} {dateParts.year}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <label htmlFor="dashboard-date-filter" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Reference date
          </label>
          <input
            id="dashboard-date-filter"
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="button"
            onClick={() => openQuickAdd('income')}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Income
          </button>
        </div>
      </div>

      {/* Budget Alert Banner */}
      {stats.alerts.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>{stats.alerts.length} budget alert{stats.alerts.length > 1 ? 's' : ''}:</strong>{' '}
              {stats.alerts
                .slice(0, 2)
                .map((a) => `${a.label} (${a.percentage.toFixed(0)}%)`)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRoute('budgets')}
            className="text-xs font-semibold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap"
          >
            Review Budgets
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <section aria-label="Expense summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Expenses Today</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(stats.todayExpense, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Selected date
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">This Month</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(stats.monthExpense, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {MONTH_NAMES[dateParts.month - 1]} {dateParts.year}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">This Year</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(stats.yearExpense, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Full year {dateParts.year}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Expenses</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(stats.overallExpense, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {transactions.filter((t) => t.type === 'expense').length} total entries
          </p>
        </div>
      </section>

      {/* Secondary Financial Strip */}
      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Income (This Month)</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(stats.monthIncome, profile.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Net: <span className={`font-mono tabular-nums font-medium ${stats.monthIncome - stats.monthExpense >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatMoney(stats.monthIncome - stats.monthExpense, profile.currency)}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining Budget</p>
            <button
              type="button"
              onClick={() => setRoute('budgets')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Manage
            </button>
          </div>
          {stats.remainingBudgetMinor !== null && stats.budgetPercent !== null ? (
            <>
              <p
                className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
                  stats.remainingBudgetMinor < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatMoney(stats.remainingBudgetMinor, profile.currency)}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      stats.budgetPercent >= 100
                        ? 'bg-red-600'
                        : stats.budgetPercent >= 80
                          ? 'bg-amber-500'
                          : 'bg-teal-600'
                    }`}
                    style={{ width: `${Math.min(stats.budgetPercent, 100)}%` }}
                  />
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {stats.budgetPercent.toFixed(0)}%
                </span>
              </div>
            </>
          ) : (
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">No monthly budget set yet.</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Highest Spending Category</p>
          {stats.highestCategory ? (
            <div className="mt-1.5 flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${stats.highestCategory.color}18`, color: stats.highestCategory.color }}
              >
                <CategoryIcon name={stats.highestCategory.icon} className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {stats.highestCategory.name}
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatMoney(stats.highestCategory.totalMinor, profile.currency)} · {stats.highestCategory.sharePercent}%
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">No expenses this month.</p>
          )}
        </div>
      </section>

      {/* Active Loans & EMIs Strip */}
      {loanStats.activeCount > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400">
              <Landmark className="h-4 w-4" />
            </div>
            <div className="min-w-0 text-sm text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">Loans & EMIs</span>
              {' · '}
              <span className="font-mono tabular-nums font-medium text-red-600 dark:text-red-400">
                {formatMoney(loanStats.monthlyEmiMinor, profile.currency)}/mo
              </span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                {' · '}{loanStats.activeCount} active
                {loanStats.nextDue?.nextDueDate
                  ? ` · Next due: ${loanStats.nextDue.loan.name} (${formatDisplayDate(loanStats.nextDue.nextDueDate, profile.dateFormat)})`
                  : ''}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRoute('loans')}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
          >
            Manage Loans
          </button>
        </section>
      )}

      {/* Charts Row 1: Daily Expense Bar + Category Pie */}
      <section className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Daily Expense Chart</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Last 14 days ending {formatDisplayDate(selectedDate, profile.dateFormat)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('daily-report')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Daily Report
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval={1}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={50}
                  allowDecimals={false}
                  tickFormatter={(v) => {
                    const n = Number(v);
                    if (n === 0) return '0';
                    if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
                    return `${Math.round(n)}`;
                  }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${currencySymbol}${Number(value ?? 0).toLocaleString('en-IN')}`, 'Expenses']}
                />
                <Bar dataKey="expense" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Category-wise Breakdown</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{MONTH_NAMES[dateParts.month - 1]} {dateParts.year}</p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('categories')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              View All
            </button>
          </div>

          {stats.monthCategoryBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 min-h-[220px]">
              No category expenses yet for this month.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3 items-center flex-1">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.monthCategoryBreakdown.slice(0, 8)}
                      dataKey="totalMinor"
                      nameKey="name"
                      innerRadius="52%"
                      outerRadius="82%"
                      paddingAngle={2}
                    >
                      {stats.monthCategoryBreakdown.slice(0, 8).map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val) => formatMoney(Number(val ?? 0), profile.currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                {stats.monthCategoryBreakdown.slice(0, 6).map((cat) => (
                  <div key={cat.categoryId} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="truncate text-slate-700 dark:text-slate-300">{cat.name}</span>
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 shrink-0">
                      {cat.sharePercent}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Charts Row 2: Monthly Comparison + Yearly Expense Trend */}
      <section className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Spending Comparison</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Income vs Expenses ({dateParts.year})</p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('monthly-report')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Monthly Report
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value, name) => [
                    `${currencySymbol}${Number(value ?? 0).toLocaleString('en-IN')}`,
                    name === 'income' ? 'Income' : 'Expenses',
                  ]}
                />
                <Bar dataKey="income" fill="#16A34A" radius={[3, 3, 0, 0]} maxBarSize={18} />
                <Bar dataKey="expense" fill="#DC2626" radius={[3, 3, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Yearly Expense Graph</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Month-by-month trend for {dateParts.year}</p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('yearly-report')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Yearly Report
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${currencySymbol}${Number(value ?? 0).toLocaleString('en-IN')}`, 'Expenses']}
                />
                <Line
                  type="monotone"
                  dataKey="expense"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#0F766E' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Recent Transactions */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recent Transactions</h2>
          <button
            type="button"
            onClick={() => setRoute('transactions')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
          >
            View all transactions
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <TransactionList
          transactions={stats.recentTx}
          grouped={false}
          emptyTitle="Your ledger is empty"
          emptyDescription="Record your first daily expense or income entry to see live charts and reports."
          onEmptyAction={() => openQuickAdd('expense')}
          emptyActionLabel="Add First Expense"
        />
      </section>
    </div>
  );
}
