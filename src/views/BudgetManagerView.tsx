import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CURRENCY_META, MONTH_NAMES, QUARTER_DEFINITIONS } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import { Budget, BudgetStatus } from '../types';
import {
  evaluateBudgetStatus,
  filterByMonth,
  filterByQuarter,
  filterByYear,
  formatMoney,
  formatMoneyPlain,
  getLocalToday,
  getQuarterForMonth,
  parseDateParts,
  sumExpenseMinor,
  toMinorUnits,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';

function BudgetProgressCard({
  status,
  currency,
  onSaveAmount,
  onDelete,
}: {
  status: BudgetStatus;
  currency: 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';
  onSaveAmount: (amountMinor: number) => Promise<void>;
  onDelete?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState(formatMoneyPlain(status.budget.amountMinor));

  const barColor =
    status.level === 'exceeded'
      ? 'bg-red-600'
      : status.level === 'warning'
        ? 'bg-amber-500'
        : 'bg-teal-600';

  const statusBadge =
    status.level === 'exceeded' ? (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400">
        <AlertCircle className="h-3.5 w-3.5" />
        Budget exceeded (100%+)
      </span>
    ) : status.level === 'warning' ? (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5" />
        Approaching limit (80%+)
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Within budget
      </span>
    );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const minor = toMinorUnits(inputVal);
    if (!Number.isFinite(minor) || minor <= 0) return;
    await onSaveAmount(minor);
    setEditing(false);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{status.label}</h3>
          <div className="mt-1">{statusBadge}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setInputVal(formatMoneyPlain(status.budget.amountMinor));
                setEditing(true);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Remove ${status.label}`}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="flex items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            aria-label={`Budget amount for ${status.label}`}
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono tabular-nums"
          />
          <button type="submit" className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800">
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${Math.min(status.percentage, 100)}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Spent</p>
              <p className="font-mono tabular-nums font-semibold text-red-600 dark:text-red-400 mt-0.5">
                {formatMoney(status.spentMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Budget</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatMoney(status.budget.amountMinor, currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-500 dark:text-slate-400">Remaining ({status.percentage.toFixed(1)}%)</p>
              <p
                className={`font-mono tabular-nums font-semibold mt-0.5 ${
                  status.remainingMinor < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatMoney(status.remainingMinor, currency)}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function BudgetManagerView() {
  const { budgets, transactions, categories, categoriesById, profile, upsertBudget, deleteBudget } = useLedger();
  const todayParts = parseDateParts(getLocalToday()) || { year: new Date().getFullYear(), month: new Date().getMonth() + 1, day: new Date().getDate() };
  const currentQuarter = getQuarterForMonth(todayParts.month);
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const [newCatId, setNewCatId] = useState(categories[0]?.id || '');
  const [newCatAmount, setNewCatAmount] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);

  const [monthlyInput, setMonthlyInput] = useState('');
  const [quarterlyInput, setQuarterlyInput] = useState('');
  const [yearlyInput, setYearlyInput] = useState('');

  const spending = useMemo(() => {
    const monthTx = filterByMonth(transactions, todayParts.year, todayParts.month);
    const quarterTx = filterByQuarter(transactions, todayParts.year, currentQuarter);
    const yearTx = filterByYear(transactions, todayParts.year);
    return {
      monthTx,
      monthTotal: sumExpenseMinor(monthTx),
      quarterTotal: sumExpenseMinor(quarterTx),
      yearTotal: sumExpenseMinor(yearTx),
    };
  }, [transactions, todayParts.year, todayParts.month, currentQuarter]);

  const overallBudgets = useMemo(() => {
    const find = (scope: Budget['scope']) => budgets.find((b) => b.scope === scope) || null;
    const m = find('monthly_overall');
    const q = find('quarterly_overall');
    const y = find('yearly_overall');
    return {
      monthly: m ? evaluateBudgetStatus(m, spending.monthTotal, categoriesById) : null,
      quarterly: q ? evaluateBudgetStatus(q, spending.quarterTotal, categoriesById) : null,
      yearly: y ? evaluateBudgetStatus(y, spending.yearTotal, categoriesById) : null,
    };
  }, [budgets, spending, categoriesById]);

  const categoryBudgetStatuses = useMemo(() => {
    return budgets
      .filter((b) => b.scope === 'category_monthly' && b.categoryId)
      .map((b) => {
        const spent = sumExpenseMinor(spending.monthTx.filter((t) => t.categoryId === b.categoryId));
        return evaluateBudgetStatus(b, spent, categoriesById);
      })
      .sort((a, b) => b.percentage - a.percentage);
  }, [budgets, spending.monthTx, categoriesById]);

  const handleSetOverall = async (scope: 'monthly_overall' | 'quarterly_overall' | 'yearly_overall', value: string, clear: () => void) => {
    const minor = toMinorUnits(value);
    if (!Number.isFinite(minor) || minor <= 0) return;
    const ok = await upsertBudget(scope, minor);
    if (ok) clear();
  };

  const handleAddCategoryBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const minor = toMinorUnits(newCatAmount);
    if (!newCatId || !Number.isFinite(minor) || minor <= 0) return;
    const ok = await upsertBudget('category_monthly', minor, newCatId);
    if (ok) setNewCatAmount('');
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Tracking {MONTH_NAMES[todayParts.month - 1]} {todayParts.year} ({QUARTER_DEFINITIONS[currentQuarter - 1].label}). Automatic warnings appear at <strong>80%</strong> and <strong>100%</strong> usage.
      </p>

      {/* Overall Period Budgets */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Overall Budgets</h2>
        <div className="grid lg:grid-cols-3 gap-4">
          {overallBudgets.monthly ? (
            <BudgetProgressCard
              status={overallBudgets.monthly}
              currency={profile.currency}
              onSaveAmount={async (amt) => {
                await upsertBudget('monthly_overall', amt);
              }}
              onDelete={() => setDeleteTarget(overallBudgets.monthly!.budget)}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Overall Budget</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Spent this month: {formatMoney(spending.monthTotal, profile.currency)}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={`${currencySymbol}40000`}
                  value={monthlyInput}
                  onChange={(e) => setMonthlyInput(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleSetOverall('monthly_overall', monthlyInput, () => setMonthlyInput(''))}
                  className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                >
                  Set
                </button>
              </div>
            </div>
          )}

          {overallBudgets.quarterly ? (
            <BudgetProgressCard
              status={overallBudgets.quarterly}
              currency={profile.currency}
              onSaveAmount={async (amt) => {
                await upsertBudget('quarterly_overall', amt);
              }}
              onDelete={() => setDeleteTarget(overallBudgets.quarterly!.budget)}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Quarterly Budget ({QUARTER_DEFINITIONS[currentQuarter - 1].label})</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Spent this quarter: {formatMoney(spending.quarterTotal, profile.currency)}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={`${currencySymbol}120000`}
                  value={quarterlyInput}
                  onChange={(e) => setQuarterlyInput(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleSetOverall('quarterly_overall', quarterlyInput, () => setQuarterlyInput(''))}
                  className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                >
                  Set
                </button>
              </div>
            </div>
          )}

          {overallBudgets.yearly ? (
            <BudgetProgressCard
              status={overallBudgets.yearly}
              currency={profile.currency}
              onSaveAmount={async (amt) => {
                await upsertBudget('yearly_overall', amt);
              }}
              onDelete={() => setDeleteTarget(overallBudgets.yearly!.budget)}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Yearly Budget ({todayParts.year})</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Spent this year: {formatMoney(spending.yearTotal, profile.currency)}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={`${currencySymbol}500000`}
                  value={yearlyInput}
                  onChange={(e) => setYearlyInput(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleSetOverall('yearly_overall', yearlyInput, () => setYearlyInput(''))}
                  className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                >
                  Set
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Add Category Monthly Budget */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Add / Update Category Monthly Budget
        </h2>
        <form onSubmit={handleAddCategoryBudget} className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label htmlFor="budget-cat-select" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Category
            </label>
            <select
              id="budget-cat-select"
              value={newCatId}
              onChange={(e) => setNewCatId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="budget-cat-amount" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Monthly Limit ({currencySymbol.trim()})
            </label>
            <input
              id="budget-cat-amount"
              type="text"
              inputMode="decimal"
              placeholder="e.g., 5000"
              value={newCatAmount}
              onChange={(e) => setNewCatAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Save
            </button>
          </div>
        </form>
      </section>

      {/* Category Budgets Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Category-wise Monthly Budgets</h2>
        {categoryBudgetStatuses.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <CategoryIcon name="Tag" className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-sm text-slate-600 dark:text-slate-400">No category budgets set yet. Use the form above to add limits for Grocery, Milk, Petrol, or any category.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryBudgetStatuses.map((status) => (
              <BudgetProgressCard
                key={status.budget.id}
                status={status}
                currency={profile.currency}
                onSaveAmount={async (amt) => {
                  await upsertBudget('category_monthly', amt, status.budget.categoryId);
                }}
                onDelete={() => setDeleteTarget(status.budget)}
              />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this budget limit?"
        description="Your recorded transactions will stay safe; only the spending target alert will be removed."
        confirmLabel="Remove Budget"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteBudget(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
