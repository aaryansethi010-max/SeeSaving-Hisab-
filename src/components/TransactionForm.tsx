import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { CURRENCY_META, INCOME_CATEGORY_ID, PAYMENT_METHODS } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import { PaymentMethod, Transaction, TransactionType, VALIDATION_LIMITS } from '../types';
import { formatMoneyPlain, generateSafeId, getLocalNowTime, getLocalToday, validateTransactionInput } from '../utils/finance';
import { compressImageFile, getReceipt } from '../utils/receipts';

interface TransactionFormProps {
  initialTransaction?: Transaction | null;
  defaultType?: TransactionType;
  onSuccess?: () => void;
  onCancel?: () => void;
  inModal?: boolean;
}

export function TransactionForm({
  initialTransaction = null,
  defaultType = 'expense',
  onSuccess,
  onCancel,
  inModal = false,
}: TransactionFormProps) {
  const { categories, profile, ledgerScope, familyGroup, addTransaction, updateTransaction } = useLedger();
  const isEditing = Boolean(initialTransaction);

  const [type, setType] = useState<TransactionType>(initialTransaction?.type || defaultType);
  const [amount, setAmount] = useState(initialTransaction ? formatMoneyPlain(initialTransaction.amountMinor) : '');
  const [categoryId, setCategoryId] = useState(
    initialTransaction?.categoryId || categories[0]?.id || 'cat_grocery'
  );
  const [date, setDate] = useState(initialTransaction?.date || getLocalToday());
  const [time, setTime] = useState(initialTransaction?.time ?? getLocalNowTime());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialTransaction?.paymentMethod || 'UPI');
  const [description, setDescription] = useState(initialTransaction?.description || '');
  const [receiptName, setReceiptName] = useState(initialTransaction?.receiptName || '');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const submissionTokenRef = useRef<string>(generateSafeId('sub'));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmount(formatMoneyPlain(initialTransaction.amountMinor));
      setCategoryId(initialTransaction.categoryId);
      setDate(initialTransaction.date);
      setTime(initialTransaction.time || '');
      setPaymentMethod(initialTransaction.paymentMethod);
      setDescription(initialTransaction.description);
      setReceiptName(initialTransaction.receiptName || '');
      setRemoveReceipt(false);
      if (initialTransaction.hasReceipt) {
        getReceipt(initialTransaction.id).then((url) => setReceiptDataUrl(url));
      } else {
        setReceiptDataUrl(null);
      }
    } else {
      setType(defaultType);
      setCategoryId((prev) => (prev && categories.some((c) => c.id === prev) ? prev : categories[0]?.id || 'cat_grocery'));
    }
  }, [initialTransaction, defaultType, categories]);

  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, receipt: 'Please attach an image file (JPG, PNG, or WebP).' }));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, receipt: 'Image size must be under 10 MB.' }));
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setReceiptDataUrl(compressed);
      setReceiptName(file.name.slice(0, 180));
      setRemoveReceipt(false);
      setErrors((prev) => {
        const next = { ...prev };
        delete next.receipt;
        return next;
      });
    } catch {
      setErrors((prev) => ({ ...prev, receipt: 'Could not process the selected image.' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const effectiveCategoryId = type === 'income' ? INCOME_CATEGORY_ID : categoryId;
    const validation = validateTransactionInput({
      amount,
      categoryId: effectiveCategoryId,
      date,
      time,
      description,
      type,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const ok = isEditing && initialTransaction
        ? await updateTransaction(initialTransaction.id, {
            type,
            amountMinor: validation.amountMinor,
            categoryId: effectiveCategoryId,
            date,
            time,
            paymentMethod,
            description,
            receiptName,
            receiptDataUrl: removeReceipt ? null : receiptDataUrl,
            removeReceipt,
          })
        : await addTransaction({
            type,
            amountMinor: validation.amountMinor,
            categoryId: effectiveCategoryId,
            date,
            time,
            paymentMethod,
            description,
            receiptName,
            receiptDataUrl,
            clientSubmissionId: submissionTokenRef.current,
          });

      if (ok) {
        submissionTokenRef.current = generateSafeId('sub');
        if (!isEditing) {
          setAmount('');
          setDescription('');
          setReceiptName('');
          setReceiptDataUrl(null);
          setRemoveReceipt(false);
          setDate(getLocalToday());
          setTime(getLocalNowTime());
        }
        onSuccess?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {ledgerScope === 'family' && familyGroup && (
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
          Shared Family Ledger · {familyGroup.name} (visible to all connected members)
        </p>
      )}
      {/* Expense / Income Segmented Switch */}
      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1" role="tablist" aria-label="Transaction type">
        <button
          type="button"
          role="tab"
          aria-selected={type === 'expense'}
          onClick={() => setType('expense')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
            type === 'expense'
              ? 'bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Expense
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={type === 'income'}
          onClick={() => setType('income')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
            type === 'income'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Income
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {/* Amount */}
        <div className="sm:col-span-2">
          <label htmlFor={inModal ? 'modal-tx-amount' : 'page-tx-amount'} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            {type === 'income' ? 'Income Amount' : 'Expense Amount'} ({currencySymbol.trim()}) *
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-mono font-semibold text-slate-400">
              {currencySymbol.trim()}
            </span>
            <input
              id={inModal ? 'modal-tx-amount' : 'page-tx-amount'}
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
              }}
              className={`w-full rounded-lg border bg-white dark:bg-slate-950 pl-10 pr-4 py-2.5 text-lg font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                errors.amount ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
              required
            />
          </div>
          {errors.amount && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.amount}</p>}
        </div>

        {/* Category */}
        {type === 'expense' && (
          <div>
            <label htmlFor={inModal ? 'modal-tx-category' : 'page-tx-category'} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Expense Category *
            </label>
            <select
              id={inModal ? 'modal-tx-category' : 'page-tx-category'}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={`w-full rounded-lg border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                errors.categoryId ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.categoryId && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.categoryId}</p>}
          </div>
        )}

        {/* Payment Method */}
        <div className={type === 'income' ? 'sm:col-span-2' : ''}>
          <label htmlFor={inModal ? 'modal-tx-payment' : 'page-tx-payment'} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Payment Method *
          </label>
          <select
            id={inModal ? 'modal-tx-payment' : 'page-tx-payment'}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </div>

        {/* Date */}
        <div>
          <label htmlFor={inModal ? 'modal-tx-date' : 'page-tx-date'} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Date *
          </label>
          <input
            id={inModal ? 'modal-tx-date' : 'page-tx-date'}
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (errors.date) setErrors((p) => ({ ...p, date: '' }));
            }}
            className={`w-full rounded-lg border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
              errors.date ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
            }`}
            required
          />
          {errors.date && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.date}</p>}
        </div>

        {/* Time (optional) */}
        <div>
          <label htmlFor={inModal ? 'modal-tx-time' : 'page-tx-time'} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Time (optional)
          </label>
          <input
            id={inModal ? 'modal-tx-time' : 'page-tx-time'}
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          {errors.time && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.time}</p>}
        </div>

        {/* Description / Notes */}
        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor={inModal ? 'modal-tx-desc' : 'page-tx-desc'} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description / Notes
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {description.length}/{VALIDATION_LIMITS.DESCRIPTION_MAX}
            </span>
          </div>
          <textarea
            id={inModal ? 'modal-tx-desc' : 'page-tx-desc'}
            rows={2}
            maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
            placeholder={type === 'income' ? 'e.g., Monthly salary, freelance payment' : 'e.g., Vegetables, milk, fuel receipt details'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 resize-none"
          />
          {errors.description && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.description}</p>}
        </div>

        {/* Receipt Attachment */}
        <div className="sm:col-span-2">
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Receipt Image (optional)
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleReceiptChange}
            className="hidden"
          />

          {receiptDataUrl && !removeReceipt ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <img src={receiptDataUrl} alt="Receipt preview" className="h-12 w-12 rounded object-cover border border-slate-200 dark:border-slate-800 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{receiptName || 'Receipt attached'}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Compressed and saved locally</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReceiptDataUrl(null);
                  setReceiptName('');
                  setRemoveReceipt(true);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Remove receipt image"
                className="rounded-lg p-2 text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-3 text-sm text-slate-600 dark:text-slate-400 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Upload bill / receipt photo</span>
            </button>
          )}
          {errors.receipt && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.receipt}</p>}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
        >
          {submitting
            ? 'Saving...'
            : isEditing
              ? 'Save Changes'
              : type === 'income'
                ? 'Save Income'
                : 'Save Expense'}
        </button>
      </div>
    </form>
  );
}

export function QuickAddModal() {
  const { quickAddOpen, closeQuickAdd, editingTransaction, quickAddType } = useLedger();

  if (!quickAddOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl my-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <h2 id="quick-add-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {editingTransaction ? 'Edit Transaction' : quickAddType === 'income' ? 'Add Income' : 'Add New Expense'}
          </h2>
          <button
            type="button"
            onClick={closeQuickAdd}
            aria-label="Close transaction dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">
          <TransactionForm
            initialTransaction={editingTransaction}
            defaultType={quickAddType}
            onSuccess={closeQuickAdd}
            onCancel={closeQuickAdd}
            inModal
          />
        </div>
      </div>
    </div>
  );
}
