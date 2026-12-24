import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Landmark,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CURRENCY_META, PAYMENT_METHODS } from '../constants/categories';
import { LoanDraft, useLedger } from '../context/LedgerContext';
import { LoanEmi, LoanType, PaymentMethod } from '../types';
import {
  calculateEmiMinor,
  computeLoanSummary,
  computePortfolioLoanStats,
  formatDisplayDate,
  formatMoney,
  formatMoneyPlain,
  getLocalToday,
  parseDateParts,
  toMinorUnits,
} from '../utils/finance';

const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  home: 'Home Loan',
  car: 'Car / Vehicle',
  personal: 'Personal Loan',
  education: 'Education Loan',
  electronics: 'Gadget / Electronics',
  credit_card: 'Credit Card EMI',
  other: 'Other Loan',
};

const LOAN_TYPE_OPTIONS = Object.entries(LOAN_TYPE_LABELS) as [LoanType, string][];

type FilterTab = 'active' | 'closed' | 'all';

interface LoanFormState {
  name: string;
  lender: string;
  loanType: LoanType;
  principal: string;
  interestRate: string;
  tenureMonths: string;
  emiOverride: string;
  manualEmi: boolean;
  paidInstallments: string;
  startDate: string;
  dueDayOfMonth: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

function makeInitialForm(today: string, existing?: LoanEmi | null): LoanFormState {
  if (existing) {
    return {
      name: existing.name,
      lender: existing.lender,
      loanType: existing.loanType,
      principal: formatMoneyPlain(existing.principalMinor),
      interestRate: String(existing.interestRateAnnual),
      tenureMonths: String(existing.tenureMonths),
      emiOverride: formatMoneyPlain(existing.emiMinor),
      manualEmi: true,
      paidInstallments: String(existing.paidInstallments),
      startDate: existing.startDate,
      dueDayOfMonth: String(existing.dueDayOfMonth),
      paymentMethod: existing.paymentMethod,
      notes: existing.notes || '',
    };
  }
  const day = parseDateParts(today)?.day || 5;
  return {
    name: '',
    lender: '',
    loanType: 'personal',
    principal: '',
    interestRate: '0',
    tenureMonths: '12',
    emiOverride: '',
    manualEmi: false,
    paidInstallments: '0',
    startDate: today,
    dueDayOfMonth: String(day),
    paymentMethod: 'Bank Transfer',
    notes: '',
  };
}

export function LoansView() {
  const {
    loans,
    profile,
    ledgerScope,
    familyGroup,
    addLoan,
    updateLoan,
    deleteLoan,
    recordLoanEmiPayment,
    setRoute,
    setSelectedCategoryFilter,
  } = useLedger();

  const today = getLocalToday();
  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';

  const [filterTab, setFilterTab] = useState<FilterTab>('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanEmi | null>(null);
  const [form, setForm] = useState<LoanFormState>(() => makeInitialForm(today));
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LoanEmi | null>(null);

  const [payTarget, setPayTarget] = useState<LoanEmi | null>(null);
  const [payDate, setPayDate] = useState(today);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Bank Transfer');
  const [paying, setPaying] = useState(false);

  const stats = useMemo(() => computePortfolioLoanStats(loans, today), [loans, today]);

  const summaries = useMemo(() => {
    const all = loans.map((l) => computeLoanSummary(l, today));
    all.sort((a, b) => {
      if (a.loan.status !== b.loan.status) return a.loan.status === 'active' ? -1 : 1;
      if (a.nextDueDate && b.nextDueDate) return a.nextDueDate.localeCompare(b.nextDueDate);
      return b.remainingAmountMinor - a.remainingAmountMinor;
    });
    if (filterTab === 'active') return all.filter((s) => s.loan.status === 'active' && s.remainingInstallments > 0);
    if (filterTab === 'closed') return all.filter((s) => s.loan.status === 'closed' || s.remainingInstallments === 0);
    return all;
  }, [loans, today, filterTab]);

  const chartData = useMemo(
    () =>
      loans
        .filter((l) => l.status === 'active')
        .map((l) => {
          const s = computeLoanSummary(l, today);
          return {
            name: l.name.length > 16 ? `${l.name.slice(0, 15)}…` : l.name,
            remaining: Math.round(s.remainingAmountMinor / 100),
            monthlyEmi: Math.round(l.emiMinor / 100),
          };
        })
        .sort((a, b) => b.remaining - a.remaining)
        .slice(0, 8),
    [loans, today]
  );

  const openAddModal = () => {
    setEditingLoan(null);
    setForm(makeInitialForm(today));
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (loan: LoanEmi) => {
    setEditingLoan(loan);
    setForm(makeInitialForm(today, loan));
    setFormError(null);
    setFormOpen(true);
  };

  const openPayModal = (loan: LoanEmi) => {
    setPayTarget(loan);
    setPayDate(today);
    setPayAmount(formatMoneyPlain(loan.emiMinor));
    setPayMethod(loan.paymentMethod);
  };

  const principalMinorPreview = toMinorUnits(form.principal);
  const ratePreview = Number(form.interestRate);
  const tenurePreview = Math.max(0, Math.round(Number(form.tenureMonths) || 0));
  const calculatedEmiMinor =
    Number.isFinite(principalMinorPreview) && principalMinorPreview > 0 && tenurePreview > 0
      ? calculateEmiMinor(principalMinorPreview, Number.isFinite(ratePreview) ? ratePreview : 0, tenurePreview)
      : 0;
  const effectiveEmiMinor = form.manualEmi
    ? toMinorUnits(form.emiOverride)
    : calculatedEmiMinor;
  const totalPayablePreview =
    Number.isFinite(effectiveEmiMinor) && effectiveEmiMinor > 0 && tenurePreview > 0
      ? effectiveEmiMinor * tenurePreview
      : 0;
  const totalInterestPreview =
    totalPayablePreview > 0 && Number.isFinite(principalMinorPreview) && principalMinorPreview > 0
      ? Math.max(0, totalPayablePreview - principalMinorPreview)
      : 0;

  const handleSubmitLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError('Enter a name for this loan or EMI.');
      return;
    }
    if (!Number.isFinite(principalMinorPreview) || principalMinorPreview <= 0) {
      setFormError('Enter a valid loan amount greater than 0.');
      return;
    }
    if (tenurePreview < 1 || tenurePreview > 480) {
      setFormError('Tenure must be between 1 and 480 months.');
      return;
    }
    if (!Number.isFinite(effectiveEmiMinor) || effectiveEmiMinor <= 0) {
      setFormError('Enter a valid monthly EMI amount greater than 0.');
      return;
    }
    const paidCount = Math.max(0, Math.round(Number(form.paidInstallments) || 0));
    if (paidCount > tenurePreview) {
      setFormError('Already paid EMIs cannot exceed total tenure.');
      return;
    }
    if (!parseDateParts(form.startDate)) {
      setFormError('Select a valid start date.');
      return;
    }

    const draft: LoanDraft = {
      name: form.name,
      lender: form.lender,
      loanType: form.loanType,
      principalMinor: principalMinorPreview,
      interestRateAnnual: Number.isFinite(ratePreview) && ratePreview >= 0 ? Math.min(100, ratePreview) : 0,
      tenureMonths: tenurePreview,
      emiMinor: effectiveEmiMinor,
      paidInstallments: paidCount,
      startDate: form.startDate,
      dueDayOfMonth: Math.max(1, Math.min(31, Math.round(Number(form.dueDayOfMonth) || 1))),
      paymentMethod: form.paymentMethod,
      notes: form.notes,
    };

    setSubmitting(true);
    const ok = editingLoan ? await updateLoan(editingLoan.id, draft) : await addLoan(draft);
    setSubmitting(false);
    if (ok) {
      setFormOpen(false);
      setEditingLoan(null);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const minor = toMinorUnits(payAmount);
    if (!Number.isFinite(minor) || minor <= 0) return;
    setPaying(true);
    const ok = await recordLoanEmiPayment(payTarget, {
      date: payDate,
      amountMinor: minor,
      paymentMethod: payMethod,
    });
    setPaying(false);
    if (ok) setPayTarget(null);
  };

  const formatCompactAxis = (v: unknown) => {
    const n = Number(v ?? 0);
    if (profile.currency === 'INR' && n >= 100000) {
      return `${currencySymbol}${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`;
    }
    if (n >= 1000) {
      return `${currencySymbol}${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
    }
    return `${currencySymbol}${n}`;
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track {ledgerScope === 'family' && familyGroup ? `${familyGroup.name} ` : ''}loans, no-cost EMIs, due dates, and record monthly payments directly as expenses.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategoryFilter('cat_loan_emi');
              setRoute('transactions');
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            View EMI History
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Loan / EMI
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <section aria-label="Loan summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly EMI Burden</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 truncate">
            {formatMoney(stats.monthlyEmiMinor, profile.currency, { decimals: 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {stats.activeCount} active loan{stats.activeCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining Balance</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
            {formatMoney(stats.totalRemainingMinor, profile.currency, { decimals: 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Total payable incl. interest
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Paid So Far</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
            {formatMoney(stats.totalPaidMinor, profile.currency, { decimals: 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.totalPayableMinor > 0
              ? `${Math.round((stats.totalPaidMinor / stats.totalPayableMinor) * 100)}% of total payable`
              : 'No loans tracked yet'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Next Due EMI</p>
          {stats.nextDue && stats.nextDue.nextDueDate ? (
            <>
              <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                {formatMoney(stats.nextDue.loan.emiMinor, profile.currency, { decimals: 0 })}
              </p>
              <p
                className={`mt-1 text-xs truncate ${
                  stats.nextDue.isOverdue
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : stats.nextDue.isDueSoon
                      ? 'font-medium text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {stats.nextDue.loan.name} · {formatDisplayDate(stats.nextDue.nextDueDate, profile.dateFormat)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                All clear
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {stats.closedCount} closed loan{stats.closedCount === 1 ? '' : 's'}
              </p>
            </>
          )}
        </div>
      </section>

      {/* Chart */}
      {chartData.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Remaining Balance by Loan
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Active principal + remaining interest
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={formatCompactAxis}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: isDark ? '#F1F5F9' : '#0F172A',
                  }}
                  formatter={(v) => [`${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`, 'Remaining']}
                />
                <Bar dataKey="remaining" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Filter Tabs & Loan List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium" role="tablist" aria-label="Filter loans">
            {(
              [
                { id: 'active', label: `Active (${stats.activeCount})` },
                { id: 'closed', label: `Closed (${stats.closedCount})` },
                { id: 'all', label: `All (${loans.length})` },
              ] as { id: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filterTab === tab.id}
                onClick={() => setFilterTab(tab.id)}
                className={`rounded-md px-3 py-1.5 transition-colors whitespace-nowrap ${
                  filterTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {summaries.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <Landmark className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
              {filterTab === 'closed' ? 'No closed loans yet' : 'No loans or EMIs added yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add your home loan, vehicle loan, or no-cost card EMI to track balances and log monthly payments in one click.
            </p>
            {filterTab !== 'closed' && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                Add Your First Loan
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {summaries.map((s) => {
              const { loan } = s;
              const isClosed = loan.status === 'closed' || s.remainingInstallments === 0;
              return (
                <article
                  key={loan.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {loan.name}
                        </h3>
                        {isClosed && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Paid off
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {[
                          loan.lender || 'Lender not set',
                          LOAN_TYPE_LABELS[loan.loanType],
                          loan.interestRateAnnual === 0 ? '0% No-Cost' : `${loan.interestRateAnnual}% p.a.`,
                          ledgerScope === 'family' && loan.addedByName ? `Added by ${loan.addedByName}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                        {formatMoney(loan.emiMinor, profile.currency)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">per month</p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {loan.paidInstallments} / {loan.tenureMonths} EMIs paid
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                        {s.progressPercent.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${isClosed ? 'bg-emerald-600' : 'bg-teal-600'}`}
                        style={{ width: `${Math.min(100, s.progressPercent)}%` }}
                      />
                    </div>
                  </div>

                  {/* Details Row */}
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Remaining</p>
                      <p className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatMoney(s.remainingAmountMinor, profile.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Loan Amount</p>
                      <p className="mt-0.5 font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                        {formatMoney(loan.principalMinor, profile.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Next Due</p>
                      <p
                        className={`mt-0.5 font-mono tabular-nums font-medium ${
                          isClosed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : s.isOverdue
                              ? 'text-red-600 dark:text-red-400'
                              : s.isDueSoon
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isClosed
                          ? 'Completed'
                          : s.nextDueDate
                            ? formatDisplayDate(s.nextDueDate, profile.dateFormat)
                            : '—'}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(loan)}
                        aria-label={`Edit ${loan.name}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(loan)}
                        aria-label={`Delete ${loan.name}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>

                    {!isClosed && (
                      <button
                        type="button"
                        onClick={() => openPayModal(loan)}
                        className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
                      >
                        Pay EMI #{loan.paidInstallments + 1}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Loan Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="loan-modal-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div>
                <h2 id="loan-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {editingLoan ? 'Edit Loan / EMI' : 'Add Loan / EMI'}
                </h2>
                {ledgerScope === 'family' && familyGroup && (
                  <p className="text-xs text-teal-700 dark:text-teal-400">
                    Shared Family Ledger · {familyGroup.name}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitLoan} className="p-5 space-y-4">
              {formError && (
                <p className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </p>
              )}

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="loan-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Loan / EMI Name *
                  </label>
                  <input
                    id="loan-name"
                    type="text"
                    maxLength={80}
                    required
                    placeholder="e.g., Home Loan, iPhone EMI"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="loan-lender" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Bank / Lender
                  </label>
                  <input
                    id="loan-lender"
                    type="text"
                    maxLength={80}
                    placeholder="e.g., HDFC Bank, SBI"
                    value={form.lender}
                    onChange={(e) => setForm((f) => ({ ...f, lender: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="loan-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Loan Type
                  </label>
                  <select
                    id="loan-type"
                    value={form.loanType}
                    onChange={(e) => setForm((f) => ({ ...f, loanType: e.target.value as LoanType }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {LOAN_TYPE_OPTIONS.map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="loan-method" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    id="loan-method"
                    value={form.paymentMethod}
                    onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value as PaymentMethod }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="loan-principal" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Loan Amount ({currencySymbol}) *
                  </label>
                  <input
                    id="loan-principal"
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="500000"
                    value={form.principal}
                    onChange={(e) => setForm((f) => ({ ...f, principal: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="loan-rate" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Interest (% / yr)
                  </label>
                  <input
                    id="loan-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.interestRate}
                    onChange={(e) => setForm((f) => ({ ...f, interestRate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="loan-tenure" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tenure (Months) *
                  </label>
                  <input
                    id="loan-tenure"
                    type="number"
                    min="1"
                    max="480"
                    required
                    value={form.tenureMonths}
                    onChange={(e) => setForm((f) => ({ ...f, tenureMonths: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {/* Live EMI Preview */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {form.manualEmi ? 'Custom Monthly EMI' : 'Auto-calculated Monthly EMI'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        manualEmi: !f.manualEmi,
                        emiOverride: !f.manualEmi && calculatedEmiMinor > 0 ? formatMoneyPlain(calculatedEmiMinor) : f.emiOverride,
                      }))
                    }
                    className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    {form.manualEmi ? 'Use auto-calculate' : 'Enter exact EMI'}
                  </button>
                </div>

                {form.manualEmi ? (
                  <input
                    id="loan-emi-override"
                    type="text"
                    inputMode="decimal"
                    required
                    value={form.emiOverride}
                    onChange={(e) => setForm((f) => ({ ...f, emiOverride: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                ) : (
                  <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                    {calculatedEmiMinor > 0 ? formatMoney(calculatedEmiMinor, profile.currency) : `${currencySymbol}0`}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400"> / month</span>
                  </p>
                )}

                {totalPayablePreview > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Total payable: {formatMoney(totalPayablePreview, profile.currency)} · Total interest: {formatMoney(totalInterestPreview, profile.currency)}
                  </p>
                )}
              </div>

              <div className="grid sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="loan-start-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    First EMI Date *
                  </label>
                  <input
                    id="loan-start-date"
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      const day = parseDateParts(val)?.day;
                      setForm((f) => ({
                        ...f,
                        startDate: val,
                        dueDayOfMonth: day ? String(day) : f.dueDayOfMonth,
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="loan-due-day" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Due Day (1–31)
                  </label>
                  <input
                    id="loan-due-day"
                    type="number"
                    min="1"
                    max="31"
                    value={form.dueDayOfMonth}
                    onChange={(e) => setForm((f) => ({ ...f, dueDayOfMonth: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="loan-paid-count" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    EMIs Already Paid
                  </label>
                  <input
                    id="loan-paid-count"
                    type="number"
                    min="0"
                    max="480"
                    value={form.paidInstallments}
                    onChange={(e) => setForm((f) => ({ ...f, paidInstallments: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="loan-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes (optional)
                </label>
                <input
                  id="loan-notes"
                  type="text"
                  maxLength={300}
                  placeholder="Account number hint, foreclosure terms, etc."
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingLoan ? 'Update Loan' : 'Save Loan / EMI'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay EMI Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-emi-title"
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 id="pay-emi-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Record EMI #{payTarget.paidInstallments + 1}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {payTarget.name}{payTarget.lender ? ` · ${payTarget.lender}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="p-5 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                This will automatically add a <strong>Loan & EMI</strong> expense to your {ledgerScope} ledger and mark installment #{payTarget.paidInstallments + 1} of {payTarget.tenureMonths} as paid.
              </p>

              <div>
                <label htmlFor="pay-emi-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Amount ({currencySymbol})
                </label>
                <input
                  id="pay-emi-amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pay-emi-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Date
                  </label>
                  <input
                    id="pay-emi-date"
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="pay-emi-method" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    id="pay-emi-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {paying ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove "${deleteTarget?.name || 'loan'}"?`}
        description="This removes the loan schedule from your tracker. Any EMI expense transactions you already recorded will remain in your transaction history."
        confirmLabel="Remove Loan"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteLoan(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
