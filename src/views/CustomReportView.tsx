import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ReportExportBar } from '../components/ReportExportBar';
import { TransactionList } from '../components/TransactionList';
import { CURRENCY_META } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import {
  computeCategoryBreakdown,
  computePaymentBreakdown,
  filterByDateRange,
  formatDisplayDate,
  formatMoney,
  getLocalToday,
  isValidDateRange,
  shiftDateDays,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';

export function CustomReportView() {
  const { transactions, categories, categoriesById, profile } = useLedger();
  const today = getLocalToday();
  const [fromInput, setFromInput] = useState(shiftDateDays(today, -30));
  const [toInput, setToInput] = useState(today);
  const [applied, setApplied] = useState({ from: shiftDateDays(today, -30), to: today });
  const [rangeError, setRangeError] = useState('');
  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const handleGenerate = () => {
    if (!isValidDateRange(fromInput, toInput)) {
      setRangeError('From Date must be on or before To Date.');
      return;
    }
    setRangeError('');
    setApplied({ from: fromInput, to: toInput });
  };

  const report = useMemo(() => {
    const list = filterByDateRange(transactions, applied.from, applied.to);
    return {
      transactions: list,
      totalExpense: sumExpenseMinor(list),
      totalIncome: sumIncomeMinor(list),
      byCategory: computeCategoryBreakdown(list, categories),
      byPayment: computePaymentBreakdown(list),
    };
  }, [transactions, categories, applied]);

  const paymentChartData = report.byPayment.map((p) => ({
    method: p.method,
    amount: p.totalMinor / 100,
    totalMinor: p.totalMinor,
  }));

  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="custom-from-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              From Date
            </label>
            <input
              id="custom-from-date"
              type="date"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="custom-to-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              To Date
            </label>
            <input
              id="custom-to-date"
              type="date"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
          >
            Generate Report
          </button>
        </div>

        <ReportExportBar
          getDataset={() => ({
            title: 'Custom Date Range Report',
            subtitle: `${formatDisplayDate(applied.from, profile.dateFormat)} to ${formatDisplayDate(applied.to, profile.dateFormat)}`,
            currency: profile.currency,
            dateFormat: profile.dateFormat,
            totalExpenseMinor: report.totalExpense,
            totalIncomeMinor: report.totalIncome,
            transactions: report.transactions,
            categoryBreakdown: report.byCategory,
            paymentBreakdown: report.byPayment,
            categoriesById,
          })}
        />

        {rangeError && (
          <p role="alert" className="w-full text-xs text-red-600 dark:text-red-400">
            {rangeError}
          </p>
        )}
      </section>

      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Expenses in Range</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(report.totalExpense, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Income in Range</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(report.totalIncome, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Matching Entries</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {report.transactions.length}
          </p>
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Category-wise Expense Report
          </h2>
          {report.byCategory.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No expenses in this date range.</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={report.byCategory} dataKey="totalMinor" nameKey="name" innerRadius="50%" outerRadius="82%">
                    {report.byCategory.map((c) => (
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

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Payment Method-wise Expense Report
          </h2>
          {paymentChartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No expenses in this date range.</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentChartData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} horizontal={false} />
                  <XAxis type="number" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="method" width={92} tick={{ fill: isDark ? '#CBD5E1' : '#334155', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v) => [`${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`, 'Spent']}
                  />
                  <Bar dataKey="amount" fill="#0F766E" radius={[0, 4, 4, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      <TransactionList
        transactions={report.transactions}
        grouped={true}
        emptyTitle="No transactions in selected date range"
        emptyDescription="Adjust From Date and To Date and click Generate Report."
      />
    </div>
  );
}
