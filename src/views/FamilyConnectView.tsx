import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Check,
  Copy,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ReportExportBar } from '../components/ReportExportBar';
import { TransactionList } from '../components/TransactionList';
import { CURRENCY_META } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import {
  computeCategoryBreakdown,
  computeMemberBreakdown,
  computePaymentBreakdown,
  formatMoney,
  normalizeInviteCode,
  sumExpenseMinor,
  sumIncomeMinor,
} from '../utils/finance';

export function FamilyConnectView() {
  const {
    mode,
    user,
    profile,
    ledgerScope,
    setLedgerScope,
    setRoute,
    openQuickAdd,
    familyGroup,
    familyMembers,
    familyTransactions,
    familyCategories,
    createFamily,
    joinFamilyByCode,
    renameFamily,
    regenerateInviteCode,
    leaveFamily,
    removeFamilyMember,
    addDemoFamilyMember,
    pushToast,
  } = useLedger();

  const [createName, setCreateName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [demoMemberName, setDemoMemberName] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ uid: string; name: string } | null>(null);

  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';
  const currentUid = mode === 'firebase' && user ? user.uid : 'demo_user';
  const isOwner = Boolean(familyGroup && familyGroup.ownerId === currentUid);

  const categoriesById = useMemo(
    () => Object.fromEntries(familyCategories.map((c) => [c.id, c])),
    [familyCategories]
  );

  const filteredTransactions = useMemo(() => {
    if (memberFilter === 'all') return familyTransactions;
    return familyTransactions.filter((t) => t.ownerId === memberFilter);
  }, [familyTransactions, memberFilter]);

  const totalExpense = useMemo(() => sumExpenseMinor(familyTransactions), [familyTransactions]);
  const totalIncome = useMemo(() => sumIncomeMinor(familyTransactions), [familyTransactions]);
  const memberSummary = useMemo(
    () => computeMemberBreakdown(familyTransactions, familyMembers),
    [familyTransactions, familyMembers]
  );

  const chartData = useMemo(
    () =>
      memberSummary.map((m) => ({
        name: m.displayName,
        expense: m.totalExpenseMinor / 100,
      })),
    [memberSummary]
  );

  const handleCopyCode = async () => {
    if (!familyGroup?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(familyGroup.inviteCode);
      setCopied(true);
      pushToast({ type: 'success', title: 'Invite code copied', description: familyGroup.inviteCode });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ type: 'info', title: 'Invite code', description: `Share code: ${familyGroup.inviteCode}` });
    }
  };

  const handleAddFamilyExpense = () => {
    setLedgerScope('family');
    openQuickAdd('expense');
  };

  // Empty / Not Connected state
  if (!familyGroup) {
    return (
      <div className="max-w-4xl space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Connect with your family
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                Create a shared household ledger or join one using an invite code. Everyone connected can view combined expenses, reports, and budgets, and add new entries attributed to their name.
              </p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {/* Create Family Card */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!createName.trim()) return;
              const ok = await createFamily(createName);
              if (ok) setCreateName('');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Create a Family Group</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Start a fresh shared ledger and get an invite code to share with spouse, parents, or roommates.
              </p>
            </div>
            <div>
              <label htmlFor="family-create-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Family / Household Name
              </label>
              <input
                id="family-create-name"
                type="text"
                maxLength={80}
                placeholder="e.g., Sethi Family Home"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              Create Family Ledger
            </button>
          </form>

          {/* Join Family Card */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await joinFamilyByCode(joinCode);
              if (ok) setJoinCode('');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Join with Invite Code</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Enter the code shared by your family group owner to see all family expenses and add entries.
              </p>
            </div>
            <div>
              <label htmlFor="family-join-code" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Invite Code
              </label>
              <input
                id="family-join-code"
                type="text"
                maxLength={24}
                placeholder="e.g., HB-4K9M2P"
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeInviteCode(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono tracking-wider uppercase text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg border border-teal-700 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/50 px-4 py-2.5 text-sm font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950 transition-colors"
            >
              Join Family Group
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header / Group Info Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          {renaming ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!renameInput.trim()) return;
                const ok = await renameFamily(renameInput);
                if (ok) setRenaming(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={80}
                value={renameInput}
                onChange={(e) => setRenameInput(e.target.value)}
                aria-label="Family group name"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-semibold"
              />
              <button type="submit" className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white">
                Save
              </button>
              <button
                type="button"
                onClick={() => setRenaming(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                {familyGroup.name}
              </h2>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setRenameInput(familyGroup.name);
                    setRenaming(true);
                  }}
                  aria-label="Rename family group"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {familyMembers.length} member{familyMembers.length === 1 ? '' : 's'} connected
            <span aria-hidden="true"> · </span>
            {ledgerScope === 'family' ? 'Active across all reports & dashboard' : 'Viewing personal ledger in sidebar'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Invite Code Display */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400">Invite code:</span>
            <span className="font-mono text-sm font-semibold tracking-wider text-slate-900 dark:text-slate-100">
              {familyGroup.inviteCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label="Copy invite code"
              className="rounded p-1 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={regenerateInviteCode}
                aria-label="Generate new invite code"
                title="Generate new invite code"
                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setLedgerScope('family');
              setRoute('dashboard');
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Open Family Dashboard
          </button>

          <button
            type="button"
            onClick={handleAddFamilyExpense}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Family Expense
          </button>
        </div>
      </section>

      {/* Family KPI Strip */}
      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined Family Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(totalExpense, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined Family Income</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(totalIncome, profile.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Family Balance</p>
          <p className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${totalIncome - totalExpense >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {formatMoney(totalIncome - totalExpense, profile.currency)}
          </p>
        </div>
      </section>

      {/* Member Spending Chart + Roster */}
      <section className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Spending by Family Member
          </h3>
          {chartData.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No family expenses yet.</p>
          ) : (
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
                    width={60}
                    tickFormatter={(v) => {
                      const n = Number(v ?? 0);
                      if (n >= 100000) return `${currencySymbol}${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`;
                      if (n >= 1000) return `${currencySymbol}${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
                      return `${currencySymbol}${n}`;
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(v) => [`${currencySymbol}${Number(v ?? 0).toLocaleString('en-IN')}`, 'Expenses']}
                  />
                  <Bar dataKey="expense" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Connected Members</h3>
            <button
              type="button"
              onClick={() => setConfirmLeave(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {memberSummary.map((member) => (
              <div key={member.uid} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {member.displayName}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">
                      · {member.role === 'owner' ? 'Admin' : 'Member'}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {member.count} entries · {member.sharePercent}% of expenses
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-semibold text-red-600 dark:text-red-400">
                    {formatMoney(member.totalExpenseMinor, profile.currency)}
                  </span>
                  {isOwner && member.uid !== currentUid && (
                    <button
                      type="button"
                      onClick={() => setRemoveTarget({ uid: member.uid, name: member.displayName })}
                      aria-label={`Remove ${member.displayName}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Demo-mode quick add member helper */}
          {mode === 'demo' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!demoMemberName.trim()) return;
                const ok = await addDemoFamilyMember(demoMemberName);
                if (ok) setDemoMemberName('');
              }}
              className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2"
            >
              <input
                type="text"
                maxLength={60}
                placeholder="Add member (demo)..."
                value={demoMemberName}
                onChange={(e) => setDemoMemberName(e.target.value)}
                aria-label="Add family member name"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:opacity-90"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Family Transaction History Filter & Export */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Family Transactions</h3>
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              aria-label="Filter family transactions by member"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
            >
              <option value="all">All Family Members</option>
              {familyMembers.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>

          <ReportExportBar
            getDataset={() => ({
              title: `${familyGroup.name} Expense Report`,
              subtitle: memberFilter === 'all' ? 'All family members' : 'Filtered by member',
              currency: profile.currency,
              dateFormat: profile.dateFormat,
              totalExpenseMinor: sumExpenseMinor(filteredTransactions),
              totalIncomeMinor: sumIncomeMinor(filteredTransactions),
              transactions: filteredTransactions,
              categoryBreakdown: computeCategoryBreakdown(filteredTransactions, familyCategories),
              paymentBreakdown: computePaymentBreakdown(filteredTransactions),
              categoriesById,
            })}
          />
        </div>

        <TransactionList
          transactions={filteredTransactions}
          grouped={true}
          showMemberName={true}
          emptyTitle="No family transactions yet"
          emptyDescription="Add the first shared expense to start tracking together."
          onEmptyAction={handleAddFamilyExpense}
          emptyActionLabel="Add Family Expense"
        />
      </section>

      <ConfirmDialog
        open={confirmLeave}
        title="Disconnect from family ledger?"
        description="Your personal expenses will stay safe. You can rejoin anytime using the family invite code."
        confirmLabel="Leave Family"
        onCancel={() => setConfirmLeave(false)}
        onConfirm={async () => {
          await leaveFamily();
          setConfirmLeave(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove ${removeTarget?.name || 'member'}?`}
        description="They will lose access to the shared family ledger until invited again."
        confirmLabel="Remove Member"
        onCancel={() => setRemoveTarget(null)}
        onConfirm={async () => {
          if (removeTarget) await removeFamilyMember(removeTarget.uid);
          setRemoveTarget(null);
        }}
      />
    </div>
  );
}
