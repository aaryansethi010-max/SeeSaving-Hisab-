import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ReportExportBar } from '../components/ReportExportBar';
import { TransactionList } from '../components/TransactionList';
import { useLedger } from '../context/LedgerContext';
import {
  computeCategoryBreakdown,
  computePaymentBreakdown,
  filterByDate,
  formatDisplayDate,
  formatMoney,
  getLocalToday,
  shiftDateDays,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';

export function DailyReportView() {
  const { transactions, categories, categoriesById, profile, openQuickAdd } = useLedger();
  const [selectedDate, setSelectedDate] = useState(getLocalToday());
  const isDark = profile.theme === 'dark';

  const dayData = useMemo(() => {
    const list = filterByDate(transactions, selectedDate);
    return {
      transactions: list,
      totalExpense: sumExpenseMinor(list),
      totalIncome: sumIncomeMinor(list),
      byCategory: computeCategoryBreakdown(list, categories),
      byPayment: computePaymentBreakdown(list),
    };
  }, [transactions, categories, selectedDate]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateDays(d, -1))}
            aria-label="Previous day"
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Select report date"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono tabular-nums"
          />
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateDays(d, 1))}
            aria-label="Next day"
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(getLocalToday())}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60"
          >
            Today
          </button>
        </div>

        <ReportExportBar
          getDataset={() => ({
            title: 'Daily Expense Report',
            subtitle: formatDisplayDate(selectedDate, profile.dateFormat),
            currency: profile.currency,
            dateFormat: profile.dateFormat,
            totalExpenseMinor: dayData.totalExpense,
            totalIncomeMinor: dayData.totalIncome,
            transactions: dayData.transactions,
            categoryBreakdown: dayData.byCategory,
            paymentBreakdown: dayData.byPayment,
            categoriesById,
          })}
        />
      </div>

      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Day Total Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(dayData.totalExpense, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Day Total Income</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(dayData.totalIncome, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Transactions</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {dayData.transactions.length}
          </p>
        </div>
      </section>

      {dayData.byCategory.length > 0 && (
        <section className="grid lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Category Split</h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={dayData.byCategory} dataKey="totalMinor" nameKey="name" innerRadius="50%" outerRadius="82%">
                    {dayData.byCategory.map((c) => (
                      <Cell key={c.categoryId} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => formatMoney(Number(val ?? 0), profile.currency)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Payment Methods</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dayData.byPayment.map((p) => (
                <div key={p.method} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-slate-700 dark:text-slate-300">
                    {p.method} <span className="text-xs text-slate-400">· {p.count} entries</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatMoney(p.totalMinor, profile.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <TransactionList
        transactions={dayData.transactions}
        grouped={false}
        emptyTitle={`No entries for ${formatDisplayDate(selectedDate, profile.dateFormat)}`}
        emptyDescription="Pick another date or add a new expense for this day."
        onEmptyAction={() => openQuickAdd('expense')}
      />
    </div>
  );
}
