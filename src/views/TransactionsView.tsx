import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, RotateCcw, Search } from 'lucide-react';
import { TransactionList } from '../components/TransactionList';
import { PAYMENT_METHODS } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import { computeCategoryBreakdown, computePaymentBreakdown, formatMoney, sumExpenseMinor, sumIncomeMinor } from '../utils/finance';
import { exportReportCsv, exportReportExcel, exportReportPdf } from '../utils/export';

export function TransactionsView() {
  const { transactions, categories, categoriesById, profile, openQuickAdd, selectedCategoryFilter, setSelectedCategoryFilter } = useLedger();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (selectedCategoryFilter !== 'all' && tx.categoryId !== selectedCategoryFilter) return false;
      if (paymentFilter !== 'all' && tx.paymentMethod !== paymentFilter) return false;
      if (dateFilter && tx.date !== dateFilter) return false;
      if (q) {
        const catName = categoriesById[tx.categoryId]?.name || '';
        const haystack = `${tx.description} ${catName} ${tx.paymentMethod} ${tx.date}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, categoriesById, search, typeFilter, selectedCategoryFilter, paymentFilter, dateFilter]);

  const totalExpense = useMemo(() => sumExpenseMinor(filtered), [filtered]);
  const totalIncome = useMemo(() => sumIncomeMinor(filtered), [filtered]);

  const buildDataset = () => ({
    title: 'Transaction History',
    subtitle: dateFilter ? `Date: ${dateFilter}` : `${filtered.length} matching entries`,
    currency: profile.currency,
    dateFormat: profile.dateFormat,
    totalExpenseMinor: totalExpense,
    totalIncomeMinor: totalIncome,
    transactions: [...filtered].sort((a, b) => b.date.localeCompare(a.date)),
    categoryBreakdown: computeCategoryBreakdown(filtered, categories),
    paymentBreakdown: computePaymentBreakdown(filtered),
    categoriesById,
  });

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setSelectedCategoryFilter('all');
    setPaymentFilter('all');
    setDateFilter('');
    setSortOrder('newest');
  };

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              placeholder="Search description, category, method..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search transactions"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            value={selectedCategoryFilter}
            onChange={(e) => setSelectedCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">All Payment Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by exact date"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
            aria-label="Sort transactions"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option>
            <option value="lowest">Lowest amount</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
              {(['all', 'expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                    typeFilter === t
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportReportCsv(buildDataset())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => exportReportExcel(buildDataset())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={() => exportReportPdf(buildDataset())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>
      </section>

      {/* Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm">
        <p className="text-slate-600 dark:text-slate-400">
          Showing <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">{filtered.length}</span> transactions
        </p>
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span className="text-red-600 dark:text-red-400 font-semibold">
            Expenses: {formatMoney(totalExpense, profile.currency)}
          </span>
          {totalIncome > 0 && (
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Income: {formatMoney(totalIncome, profile.currency)}
            </span>
          )}
        </div>
      </div>

      {/* Date-grouped Transaction List */}
      <TransactionList
        transactions={filtered}
        grouped={true}
        sortOrder={sortOrder}
        onEmptyAction={() => openQuickAdd('expense')}
      />
    </div>
  );
}
