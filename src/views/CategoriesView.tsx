import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeft, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ReportExportBar } from '../components/ReportExportBar';
import { TransactionList } from '../components/TransactionList';
import { CATEGORY_COLOR_OPTIONS, CATEGORY_ICON_OPTIONS, CURRENCY_META, MONTH_NAMES } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import { Category, VALIDATION_LIMITS } from '../types';
import {
  computeCategoryBreakdown,
  computeCategoryMonthlyTrend,
  computePaymentBreakdown,
  filterByDate,
  filterByDateRange,
  filterByMonth,
  filterByQuarter,
  filterByYear,
  formatMoney,
  getLocalToday,
  getQuarterForMonth,
  parseDateParts,
  shiftDateDays,
  sumExpenseMinor,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';

export function CategoriesView() {
  const { categories, categoriesById, transactions, profile, addCategory, updateCategory, deleteCategory } = useLedger();

  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(CATEGORY_ICON_OPTIONS[0]);
  const [color, setColor] = useState<string>(CATEGORY_COLOR_OPTIONS[0]);
  const [formError, setFormError] = useState('');

  const today = getLocalToday();
  const todayParts = parseDateParts(today) || { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() };
  const currentQuarter = getQuarterForMonth(todayParts.month);

  const [customFrom, setCustomFrom] = useState(shiftDateDays(today, -30));
  const [customTo, setCustomTo] = useState(today);
  const [appliedRange, setAppliedRange] = useState({ from: shiftDateDays(today, -30), to: today });

  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const summaryByCat = useMemo(() => {
    const map = new Map<string, { totalMinor: number; count: number; monthMinor: number }>();
    const monthTx = filterByMonth(transactions, todayParts.year, todayParts.month);
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const cur = map.get(tx.categoryId) || { totalMinor: 0, count: 0, monthMinor: 0 };
      cur.totalMinor += tx.amountMinor;
      cur.count += 1;
      map.set(tx.categoryId, cur);
    }
    for (const tx of monthTx) {
      if (tx.type !== 'expense') continue;
      const cur = map.get(tx.categoryId) || { totalMinor: 0, count: 0, monthMinor: 0 };
      cur.monthMinor += tx.amountMinor;
      map.set(tx.categoryId, cur);
    }
    return map;
  }, [transactions, todayParts.year, todayParts.month]);

  const openCreateModal = () => {
    setEditingCat(null);
    setName('');
    setIcon('Tag');
    setColor(CATEGORY_COLOR_OPTIONS[0]);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Enter a category name.');
      return;
    }
    const ok = editingCat
      ? await updateCategory(editingCat.id, { name, icon, color })
      : await addCategory({ name, icon, color });
    if (ok) setModalOpen(false);
  };

  const selectedCategory = selectedCatId ? categoriesById[selectedCatId] : null;

  if (selectedCategory) {
    const catTx = transactions.filter((t) => t.type === 'expense' && t.categoryId === selectedCategory.id);
    const totalSpent = sumExpenseMinor(catTx);
    const todaySpent = sumExpenseMinor(filterByDate(catTx, today));
    const monthSpent = sumExpenseMinor(filterByMonth(catTx, todayParts.year, todayParts.month));
    const quarterSpent = sumExpenseMinor(filterByQuarter(catTx, todayParts.year, currentQuarter));
    const yearSpent = sumExpenseMinor(filterByYear(catTx, todayParts.year));
    const rangeTx = filterByDateRange(catTx, appliedRange.from, appliedRange.to);
    const rangeSpent = sumExpenseMinor(rangeTx);
    const monthlyTrend = computeCategoryMonthlyTrend(catTx, selectedCategory.id, todayParts.year);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedCatId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              All Categories
            </button>
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${selectedCategory.color}18`, color: selectedCategory.color }}
              >
                <CategoryIcon name={selectedCategory.icon} className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{selectedCategory.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{catTx.length} total transactions</p>
              </div>
            </div>
          </div>

          <ReportExportBar
            getDataset={() => ({
              title: `${selectedCategory.name} Expense Report`,
              subtitle: `Custom Range: ${appliedRange.from} to ${appliedRange.to}`,
              currency: profile.currency,
              dateFormat: profile.dateFormat,
              totalExpenseMinor: rangeSpent,
              totalIncomeMinor: 0,
              transactions: rangeTx,
              categoryBreakdown: computeCategoryBreakdown(rangeTx, categories),
              paymentBreakdown: computePaymentBreakdown(rangeTx),
              categoriesById,
            })}
          />
        </div>

        {/* Category Period Metrics */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'Total Spent', value: totalSpent },
            { label: 'Today', value: todaySpent },
            { label: MONTH_NAMES[todayParts.month - 1], value: monthSpent },
            { label: `Q${currentQuarter} ${todayParts.year}`, value: quarterSpent },
            { label: `Year ${todayParts.year}`, value: yearSpent },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className="mt-1.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(stat.value, profile.currency)}
              </p>
            </div>
          ))}
        </section>

        {/* Monthly Trend for Selected Category */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Month-wise Spending ({todayParts.year})
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [`${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`, selectedCategory.name]}
                />
                <Bar dataKey="expense" fill={selectedCategory.color} radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Custom Range Report */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="cat-from" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                From Date
              </label>
              <input
                id="cat-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="cat-to" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                To Date
              </label>
              <input
                id="cat-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => setAppliedRange({ from: customFrom, to: customTo })}
              className="rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              Generate Report
            </button>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Range Total ({rangeTx.length} entries)</p>
            <p className="text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
              {formatMoney(rangeSpent, profile.currency)}
            </p>
          </div>
        </section>

        <TransactionList
          transactions={rangeTx}
          grouped={true}
          emptyTitle="No transactions in this range"
          emptyDescription="Adjust the custom dates above to view older expenses for this category."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage {categories.length} expense categories. Click any category to view monthly trends and custom reports.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Category
        </button>
      </div>

      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const stats = summaryByCat.get(cat.id) || { totalMinor: 0, count: 0, monthMinor: 0 };
          return (
            <div
              key={cat.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 group"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-teal-700 dark:group-hover:text-teal-400">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {stats.count} transaction{stats.count === 1 ? '' : 's'}
                      {!cat.isDefault ? ' · Custom' : ''}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    aria-label={`Edit category ${cat.name}`}
                    className="rounded p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {!cat.isDefault && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Delete category ${cat.name}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs w-full text-left"
              >
                <span className="text-slate-500 dark:text-slate-400">
                  This month:{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                    {formatMoney(stats.monthMinor, profile.currency)}
                  </span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-red-600 dark:text-red-400">
                  {formatMoney(stats.totalMinor, profile.currency)}
                </span>
              </button>
            </div>
          );
        })}
      </section>

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
              <h2 id="cat-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingCat ? 'Edit Category' : 'Create Custom Category'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close category modal"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="p-5 space-y-4">
              <div>
                <label htmlFor="cat-name-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Category Name *
                </label>
                <input
                  id="cat-name-input"
                  type="text"
                  maxLength={VALIDATION_LIMITS.CATEGORY_NAME_MAX}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setFormError('');
                  }}
                  placeholder="e.g., Pet Care, Subscriptions, Charity"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
                {formError && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{formError}</p>}
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Icon</span>
                <div className="grid grid-cols-6 gap-2">
                  {CATEGORY_ICON_OPTIONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      aria-label={`Select icon ${ic}`}
                      className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${
                        icon === ic
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <CategoryIcon name={ic} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Color</span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Select color ${c}`}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        color === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  {editingCat ? 'Save Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete custom category?"
        description={`Are you sure you want to delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete Category"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteCategory(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
