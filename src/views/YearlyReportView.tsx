import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ReportExportBar } from '../components/ReportExportBar';
import { CURRENCY_META, MONTH_NAMES } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import {
  computeCategoryBreakdown,
  computeMonthlySeriesForYear,
  computePaymentBreakdown,
  filterByYear,
  formatMoney,
  getAvailableYears,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';

export function YearlyReportView() {
  const { transactions, categories, categoriesById, profile } = useLedger();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const years = useMemo(() => getAvailableYears(transactions, now.getFullYear()), [transactions]);

  const data = useMemo(() => {
    const list = filterByYear(transactions, year);
    return {
      transactions: list,
      totalExpense: sumExpenseMinor(list),
      totalIncome: sumIncomeMinor(list),
      monthlySeries: computeMonthlySeriesForYear(transactions, year),
      byCategory: computeCategoryBreakdown(list, categories),
      byPayment: computePaymentBreakdown(list),
    };
  }, [transactions, categories, year]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center gap-3">
          <label htmlFor="yearly-select" className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Select Year
          </label>
          <select
            id="yearly-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono tabular-nums"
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
            title: `Yearly Expense Report ${year}`,
            subtitle: `January – December ${year}`,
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
          <p className="text-xs text-slate-500 dark:text-slate-400">Yearly Total Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(data.totalExpense, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Yearly Total Income</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(data.totalIncome, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Yearly Net Savings</p>
          <p className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${data.totalIncome - data.totalExpense >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {formatMoney(data.totalIncome - data.totalExpense, profile.currency)}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Month-wise Income vs Expenses ({year})
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} width={58} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(v, name) => [
                  `${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`,
                  name === 'income' ? 'Income' : 'Expenses',
                ]}
              />
              <Bar dataKey="income" fill="#16A34A" radius={[3, 3, 0, 0]} />
              <Bar dataKey="expense" fill="#DC2626" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Month-wise Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500">
                <tr>
                  <th className="text-left font-medium px-5 py-2.5">Month</th>
                  <th className="text-right font-medium px-5 py-2.5">Income</th>
                  <th className="text-right font-medium px-5 py-2.5">Expenses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.monthlySeries.map((m) => (
                  <tr key={m.month}>
                    <td className="px-5 py-2 font-medium text-slate-800 dark:text-slate-200">{MONTH_NAMES[m.month - 1]}</td>
                    <td className="px-5 py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatMoney(m.incomeMinor, profile.currency)}
                    </td>
                    <td className="px-5 py-2 text-right font-mono tabular-nums font-semibold text-red-600 dark:text-red-400">
                      {formatMoney(m.expenseMinor, profile.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Category-wise Yearly Spending</h2>
          </div>
          {data.byCategory.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No expenses for {year}.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.byCategory.map((c) => (
                <div key={c.categoryId} className="px-5 py-2.5 flex items-center justify-between text-sm">
                  <span className="truncate text-slate-800 dark:text-slate-200">
                    {c.name} <span className="text-xs text-slate-400">· {c.sharePercent}%</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                    {formatMoney(c.totalMinor, profile.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
