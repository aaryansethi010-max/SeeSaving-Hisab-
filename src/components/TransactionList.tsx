import { useState } from 'react';
import { FileImage, Pencil, Trash2 } from 'lucide-react';
import { INCOME_CATEGORY } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import { Transaction } from '../types';
import { formatDisplayDate, formatMoney, formatReadableDateLabel, getLocalToday, groupTransactionsByDate } from '../utils/finance';
import { CategoryIcon } from '../utils/icons';
import { ConfirmDialog } from './ConfirmDialog';
import { ReceiptViewerModal } from './ReceiptViewerModal';

interface TransactionListProps {
  transactions: Transaction[];
  grouped?: boolean;
  sortOrder?: 'newest' | 'oldest' | 'highest' | 'lowest';
  showMemberName?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onEmptyAction?: () => void;
  emptyActionLabel?: string;
}

export function TransactionList({
  transactions,
  grouped = true,
  sortOrder = 'newest',
  showMemberName,
  emptyTitle = 'No transactions found',
  emptyDescription = 'Add an expense or adjust your filters to see entries here.',
  onEmptyAction,
  emptyActionLabel = 'Add Expense',
}: TransactionListProps) {
  const { categoriesById, profile, ledgerScope, openEditTransaction, deleteTransaction } = useLedger();
  const displayMember = showMemberName ?? ledgerScope === 'family';
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<Transaction | null>(null);
  const [viewReceiptTx, setViewReceiptTx] = useState<Transaction | null>(null);
  const today = getLocalToday();

  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">{emptyTitle}</p>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{emptyDescription}</p>
        {onEmptyAction && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors"
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  const renderRow = (tx: Transaction) => {
    const isIncome = tx.type === 'income';
    const cat = isIncome ? INCOME_CATEGORY : categoriesById[tx.categoryId];
    const catName = cat?.name || 'Other Expenses';
    const catColor = cat?.color || '#64748B';
    const catIcon = cat?.icon || 'Tag';
    const label = tx.description || catName;

    return (
      <div
        key={tx.id}
        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${catColor}18`, color: catColor }}
          >
            <CategoryIcon name={catIcon} className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              {label}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              <span>{catName}</span>
              <span aria-hidden="true"> · </span>
              <span>{tx.paymentMethod}</span>
              {!grouped && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{formatDisplayDate(tx.date, profile.dateFormat)}</span>
                </>
              )}
              {tx.time && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{tx.time}</span>
                </>
              )}
              {displayMember && tx.addedByName && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-teal-700 dark:text-teal-400">Added by {tx.addedByName}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span
            className={`font-mono tabular-nums text-sm font-semibold whitespace-nowrap ${
              isIncome ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {isIncome ? '+' : '-'}
            {formatMoney(tx.amountMinor, profile.currency)}
          </span>

          <div className="flex items-center gap-0.5">
            {tx.hasReceipt && (
              <button
                type="button"
                onClick={() => setViewReceiptTx(tx)}
                aria-label={`View receipt for ${label}`}
                title="View receipt"
                className="rounded-md p-1.5 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60"
              >
                <FileImage className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => openEditTransaction(tx)}
              aria-label={`Edit ${label}`}
              title="Edit"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteTx(tx)}
              aria-label={`Delete ${label}`}
              title="Delete"
              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {grouped ? (
        <div className="space-y-4">
          {groupTransactionsByDate(transactions, sortOrder).map((group) => (
            <section
              key={group.date}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-800/40 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {formatReadableDateLabel(group.date, today, profile.dateFormat)}
                </h3>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  {group.totalIncomeMinor > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                      +{formatMoney(group.totalIncomeMinor, profile.currency)}
                    </span>
                  )}
                  {group.totalExpenseMinor > 0 && (
                    <span className="text-red-600 dark:text-red-400 font-semibold">
                      Day total: {formatMoney(group.totalExpenseMinor, profile.currency)}
                    </span>
                  )}
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {group.transactions.map(renderRow)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
          {transactions.map(renderRow)}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteTx)}
        title="Delete this transaction?"
        description={
          confirmDeleteTx
            ? `This will permanently remove "${confirmDeleteTx.description || categoriesById[confirmDeleteTx.categoryId]?.name || 'this entry'}" (${formatMoney(confirmDeleteTx.amountMinor, profile.currency)}) and recalculate all totals.`
            : ''
        }
        confirmLabel="Delete Transaction"
        onCancel={() => setConfirmDeleteTx(null)}
        onConfirm={async () => {
          if (confirmDeleteTx) {
            await deleteTransaction(confirmDeleteTx.id);
          }
          setConfirmDeleteTx(null);
        }}
      />

      <ReceiptViewerModal
        transactionId={viewReceiptTx?.id || null}
        receiptName={viewReceiptTx?.receiptName}
        onClose={() => setViewReceiptTx(null)}
      />
    </>
  );
}
