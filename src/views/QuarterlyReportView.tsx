import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ReportExportBar } from '../components/ReportExportBar';
import { TransactionList } from '../components/TransactionList';
import { CURRENCY_META, QUARTER_DEFINITIONS } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import {
  computeCategoryBreakdown,
  computePaymentBreakdown,
  computeQuarterlySeriesForYear,
  filterByQuarter,
  formatMoney,
  getAvailableYears,
  getQuarterForMonth,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';

export function QuarterlyReportView() {
  const { transactions, categories, categoriesById, profile } = useLedger();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(getQuarterForMonth(now.getMonth() + 1));
  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const years = useMemo(() => getAvailableYears(transactions, now.getFullYear()), [transactions]);
  const quarterSeries = useMemo(() => computeQuarterlySeriesForYear(transactions, year), [transactions, year]);

  const activeData = useMemo(() => {
    const list = filterByQuarter(transactions, year, quarter);
    return {
      transactions: list,
      totalExpense: sumExpenseMinor(list),
      totalIncome: sumIncomeMinor(list),
      byCategory: computeCategoryBreakdown(list, categories),
      byPayment: computePaymentBreakdown(list),
    };
  }, [transactions, categories, year, quarter]);

  const activeDef = QUARTER_DEFINITIONS[quarter - 1];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {QUARTER_DEFINITIONS.map((q) => (
              <button
                key={q.quarter}
                type="button"
                onClick={() => setQuarter(q.quarter)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  quarter === q.quarter
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Select year"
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
            title: `Quarterly Report ${activeDef.label} ${year}`,
            subtitle: `${activeDef.rangeLabel} ${year}`,
            currency: profile.currency,
            dateFormat: profile.dateFormat,
            totalExpenseMinor: activeData.totalExpense,
            totalIncomeMinor: activeData.totalIncome,
            transactions: activeData.transactions,
            categoryBreakdown: activeData.byCategory,
            paymentBreakdown: activeData.byPayment,
            categoriesById,
          })}
        />
      </div>

      {/* All 4 Quarters Summary Grid */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quarterSeries.map((q) => {
          const isActive = q.quarter === quarter;
          return (
            <button
              key={q.quarter}
              type="button"
              onClick={() => setQuarter(q.quarter)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isActive
                  ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {q.label} · {q.rangeLabel}
              </p>
              <p className="mt-2 text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                {formatMoney(q.expenseMinor, profile.currency)}
              </p>
            </button>
          );
        })}
      </section>

      <section className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Quarterly Comparison ({year})
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quarterSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [`${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`, 'Expenses']}
                />
                <Bar dataKey="expense" radius={[5, 5, 0, 0]} maxBarSize={48}>
                  {quarterSeries.map((q) => (
                    <Cell key={q.quarter} fill={q.quarter === quarter ? '#0F766E' : isDark ? '#334155' : '#CBD5E1'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            {activeDef.label} Category Spending ({activeDef.rangeLabel})
          </h2>
          {activeData.byCategory.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No expenses recorded in {activeDef.label} {year}.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto custom-scrollbar pr-1">
              {activeData.byCategory.map((c) => (
                <div key={c.categoryId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="truncate text-slate-800 dark:text-slate-200">{c.name}</span>
                    <span className="text-xs text-slate-400 shrink-0">{c.sharePercent}%</span>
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

      <TransactionList
        transactions={activeData.transactions}
        grouped={true}
        emptyTitle={`No entries in ${activeDef.label} ${year}`}
        emptyDescription="Switch quarters or add new transactions to see quarterly figures."
      />
    </div>
  );
}
