import { useMemo } from 'react';
import { TransactionForm } from '../components/TransactionForm';
import { TransactionList } from '../components/TransactionList';
import { useLedger } from '../context/LedgerContext';

export function AddExpenseView() {
  const { transactions, setRoute } = useLedger();

  const recentThree = useMemo(() => {
    return [...transactions]
      .sort((a, b) => `${b.date}T${b.time || '00:00'}|${b.createdAt}`.localeCompare(`${a.date}T${a.time || '00:00'}|${a.createdAt}`))
      .slice(0, 4);
  }, [transactions]);

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Record a New Entry</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 mb-5">
          All dashboard KPIs, category totals, budgets, and reports update automatically once saved.
        </p>
        <TransactionForm onSuccess={() => setRoute('dashboard')} />
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recently Added</h3>
          <button
            type="button"
            onClick={() => setRoute('transactions')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
          >
            View all
          </button>
        </div>
        <TransactionList
          transactions={recentThree}
          grouped={false}
          emptyTitle="No recent entries"
          emptyDescription="Entries you save here will appear right away."
        />
      </div>
    </div>
  );
}
