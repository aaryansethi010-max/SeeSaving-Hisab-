import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ReportExportBar } from '../components/ReportExportBar';
import { TransactionList } from '../components/TransactionList';
import { CURRENCY_META, MONTH_NAMES } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import {
  computeCategoryBreakdown,
  computeDailySeriesForMonth,
  computePaymentBreakdown,
  filterByMonth,
  formatMoney,
  getAvailableYears,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';

export function MonthlyReportView() {
  const { transactions, categories, categoriesById, profile } = useLedger();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const years = useMemo(() => getAvailableYears(transactions, now.getFullYear()), [transactions]);

  const data = useMemo(() => {
    const list = filterByMonth(transactions, year, month);
    return {
      transactions: list,
      totalExpense: sumExpenseMinor(list),
      totalIncome: sumIncomeMinor(list),
      byCategory: computeCategoryBreakdown(list, categories),
      byPayment: computePaymentBreakdown(list),
      dailySeries: computeDailySeriesForMonth(transactions, year, month),
    };
  }, [transactions, categories, year, month]);

  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="Select month"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Select year"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <ReportExportBar
          getDataset={() => ({
            title: 'Monthly Expense Report',
            subtitle: `${MONTH_NAMES[month - 1]} ${year}`,
            currency: profile.currency,
            dateFormat: profile.dateFormat,
            totalExpenseMinor: data.totalExpense,
            totalIncomeMinor: data.totalIncome,
            transactions: data.transactions,
            categoryBreakdown: data.byCategory,
            paymentBreakdown: data.byPayment,
            categoriesById,
          })}
        />
      </div>

      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(data.totalExpense, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Income</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(data.totalIncome, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Balance</p>
          <p className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${data.totalIncome - data.totalExpense >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {formatMoney(data.totalIncome - data.totalExpense, profile.currency)}
          </p>
        </div>
      </section>

      <section className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Daily Expense Breakdown ({MONTH_NAMES[month - 1]} {year})
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} vertical={false} />
                <XAxis dataKey="day" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`, 'Expenses']}
                />
                <Bar dataKey="expense" fill="#0F766E" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Category Spending</h2>
          {data.byCategory.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No expenses for this month.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.byCategory} dataKey="totalMinor" nameKey="name" innerRadius="50%" outerRadius="82%">
                    {data.byCategory.map((c) => (
                      <Cell key={c.categoryId} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val) => formatMoney(Number(val ?? 0), profile.currency)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {data.byCategory.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Category-wise Table</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-5 py-2.5">Category</th>
                  <th className="text-right font-medium px-5 py-2.5">Transactions</th>
                  <th className="text-right font-medium px-5 py-2.5">Share</th>
                  <th className="text-right font-medium px-5 py-2.5">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.byCategory.map((c) => (
                  <tr key={c.categoryId}>
                    <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{c.name}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">{c.count}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">{c.sharePercent}%</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums font-semibold text-red-600 dark:text-red-400">
                      {formatMoney(c.totalMinor, profile.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <TransactionList
        transactions={data.transactions}
        grouped={true}
        emptyTitle={`No entries for ${MONTH_NAMES[month - 1]} ${year}`}
        emptyDescription="Select another month or add expenses to populate this report."
      />
    </div>
  );
}
