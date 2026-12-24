import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Plus,
  Share2,
  Smartphone,
  Trash2,
  TrendingUp,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CURRENCY_META } from '../constants/categories';
import { EARNING_SOURCE_COLORS, EARNING_SOURCE_LABELS, MEMBERSHIP_PLANS } from '../constants/plans';
import { EarningSourceDraft, ReferralDraft, useLedger } from '../context/LedgerContext';
import {
  EarningFrequency,
  EarningSource,
  EarningSourceType,
  ReferralRecord,
  ReferralStatus,
} from '../types';
import {
  buildReferralLink,
  computeAnnualPlanSavings,
  computeEarningSourcesBreakdown,
  computeReferralSummary,
  formatDisplayDate,
  formatMoney,
  getLocalToday,
  toMinorUnits,
} from '../utils/finance';

type HubTab = 'referrals' | 'earnings' | 'plans';
type BillingCycle = 'monthly' | 'yearly';

const FREQUENCY_LABELS: Record<EarningFrequency, string> = {
  one_time: 'One-time',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

const STATUS_LABELS: Record<ReferralStatus, string> = {
  invited: 'Invited',
  joined: 'Joined',
  subscribed: 'Subscribed',
};

const STATUS_STYLES: Record<ReferralStatus, string> = {
  invited: 'text-slate-600 dark:text-slate-400',
  joined: 'text-blue-700 dark:text-blue-400',
  subscribed: 'text-emerald-700 dark:text-emerald-400',
};

const SHORT_SOURCE_LABELS: Record<EarningSourceType, string> = {
  subscription: 'Subscription',
  membership: 'Membership',
  referral: 'Referral',
  affiliate: 'Affiliate',
  freelance: 'Freelance',
  dividend: 'Dividend',
  other: 'Other',
};

const SOURCE_TYPE_OPTIONS = Object.entries(EARNING_SOURCE_LABELS) as [EarningSourceType, string][];

export function ReferEarnView() {
  const {
    profile,
    referrals,
    earningSources,
    referralCode,
    activePlanId,
    addReferral,
    updateReferralStatus,
    deleteReferral,
    addEarningSource,
    deleteEarningSource,
    selectMembershipPlan,
    pushToast,
  } = useLedger();

  const isDark = profile.theme === 'dark';
  const currencySymbol = CURRENCY_META[profile.currency]?.symbol || '₹';
  const today = getLocalToday();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referralLink = useMemo(() => buildReferralLink(origin || 'https://hisabbook.app', referralCode), [origin, referralCode]);

  const activePlan = useMemo(
    () => MEMBERSHIP_PLANS.find((p) => p.id === activePlanId) || MEMBERSHIP_PLANS[0],
    [activePlanId]
  );

  const [tab, setTab] = useState<HubTab>('referrals');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | 'apk' | null>(null);

  // Add Referral inline form state
  const [refFormOpen, setRefFormOpen] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [refStatus, setRefStatus] = useState<ReferralStatus>('invited');
  const [refReward, setRefReward] = useState(() => String(Math.round(activePlan.referralBonusMinor / 100)));
  const [refDate, setRefDate] = useState(today);
  const [savingRef, setSavingRef] = useState(false);

  // Add Earning Source modal state
  const [earnModalOpen, setEarnModalOpen] = useState(false);
  const [earnTitle, setEarnTitle] = useState('');
  const [earnType, setEarnType] = useState<EarningSourceType>('subscription');
  const [earnAmount, setEarnAmount] = useState('');
  const [earnFrequency, setEarnFrequency] = useState<EarningFrequency>('monthly');
  const [earnDate, setEarnDate] = useState(today);
  const [earnNotes, setEarnNotes] = useState('');
  const [logAsIncome, setLogAsIncome] = useState(true);
  const [savingEarn, setSavingEarn] = useState(false);

  // Delete confirmation targets
  const [deleteRefTarget, setDeleteRefTarget] = useState<ReferralRecord | null>(null);
  const [deleteEarnTarget, setDeleteEarnTarget] = useState<EarningSource | null>(null);

  const refSummary = useMemo(() => computeReferralSummary(referrals), [referrals]);

  const earningStats = useMemo(() => {
    let totalRecordedMinor = 0;
    let monthlyRecurringMinor = 0;
    let yearlyRecurringMinor = 0;
    for (const s of earningSources) {
      totalRecordedMinor += s.amountMinor;
      if (s.frequency === 'monthly') monthlyRecurringMinor += s.amountMinor;
      else if (s.frequency === 'yearly') yearlyRecurringMinor += s.amountMinor;
    }
    return { totalRecordedMinor, monthlyRecurringMinor, yearlyRecurringMinor, count: earningSources.length };
  }, [earningSources]);

  const earningChartData = useMemo(() => {
    return computeEarningSourcesBreakdown(earningSources).map((row) => ({
      sourceType: row.sourceType,
      name: SHORT_SOURCE_LABELS[row.sourceType],
      fullName: EARNING_SOURCE_LABELS[row.sourceType],
      amount: row.totalMinor / 100,
      amountMinor: row.totalMinor,
      count: row.count,
      sharePercent: row.sharePercent,
      color: EARNING_SOURCE_COLORS[row.sourceType],
    }));
  }, [earningSources]);

  const copyText = async (value: string, key: 'code' | 'link' | 'apk', label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      pushToast({ type: 'success', title: `${label} copied` });
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      pushToast({ type: 'error', title: 'Copy failed', description: 'Please copy the text manually.' });
    }
  };

  const handleShareLink = async () => {
    const shareText = `Track daily expenses, loans & EMIs, and shared family budgets with HisabBook. Join using my code ${referralCode}: ${referralLink}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join HisabBook',
          text: shareText,
          url: referralLink,
        });
        return;
      } catch {
        // User cancelled or share unavailable; fall back to copy
      }
    }
    await copyText(referralLink, 'link', 'Invite link');
  };

  const handleAddReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const rewardMinor = refReward.trim() === '' ? 0 : toMinorUnits(refReward);
    if (!Number.isFinite(rewardMinor) || rewardMinor < 0) {
      pushToast({ type: 'error', title: 'Invalid reward amount' });
      return;
    }
    setSavingRef(true);
    const draft: ReferralDraft = {
      friendName,
      contactNote,
      status: refStatus,
      rewardMinor,
      date: refDate,
    };
    const ok = await addReferral(draft);
    setSavingRef(false);
    if (ok) {
      setFriendName('');
      setContactNote('');
      setRefStatus('invited');
      setRefReward(String(Math.round(activePlan.referralBonusMinor / 100)));
      setRefDate(today);
      setRefFormOpen(false);
    }
  };

  const handleAddEarning = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = toMinorUnits(earnAmount);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      pushToast({ type: 'error', title: 'Enter a valid positive amount' });
      return;
    }
    setSavingEarn(true);
    const draft: EarningSourceDraft = {
      title: earnTitle,
      sourceType: earnType,
      amountMinor,
      frequency: earnFrequency,
      date: earnDate,
      notes: earnNotes,
      logAsIncome,
    };
    const ok = await addEarningSource(draft);
    setSavingEarn(false);
    if (ok) {
      setEarnTitle('');
      setEarnType('subscription');
      setEarnAmount('');
      setEarnFrequency('monthly');
      setEarnDate(today);
      setEarnNotes('');
      setLogAsIncome(true);
      setEarnModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Invite friends, track subscription &amp; membership earnings, and manage your plan tier.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {tab === 'referrals' && (
            <button
              type="button"
              onClick={() => {
                setRefReward(String(Math.round(activePlan.referralBonusMinor / 100)));
                setRefFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              Add Referral
            </button>
          )}
          {tab === 'earnings' && (
            <button
              type="button"
              onClick={() => setEarnModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add Earning Source
            </button>
          )}
        </div>
      </div>

      {/* Section Tabs */}
      <div
        className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar"
        role="tablist"
        aria-label="Refer and earn sections"
      >
        {(
          [
            { id: 'referrals', label: 'Refer & Earn', shortLabel: 'Refer & Earn', icon: Gift },
            { id: 'earnings', label: 'Earning Sources', shortLabel: 'Earnings', icon: TrendingUp },
            { id: 'plans', label: 'Membership Plans', shortLabel: 'Plans', icon: Wallet },
          ] as { id: HubTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-300'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: REFER & EARN */}
      {tab === 'referrals' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Earned Rewards</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
                {formatMoney(refSummary.earnedRewardMinor, profile.currency, { decimals: 0 })}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">From subscribed referrals</p>
            </div>
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Rewards</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                {formatMoney(refSummary.pendingRewardMinor, profile.currency, { decimals: 0 })}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Invited or joined friends</p>
            </div>
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Referred Friends</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {refSummary.totalCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {refSummary.invitedCount} invited · {refSummary.joinedCount} joined
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Subscribed</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {refSummary.subscribedCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {formatMoney(activePlan.referralBonusMinor, profile.currency, { decimals: 0 })} bonus on {activePlan.name}
              </p>
            </div>
          </div>

          {/* Referral Link Card */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Your Personal Referral Code</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Share this link so friends open HisabBook with your code. Track their status below and record rewards as Income when they subscribe.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 font-mono text-sm font-bold tracking-wider text-slate-900 dark:text-slate-100">
                  {referralCode}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(referralCode, 'code', 'Referral code')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedKey === 'code' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  Copy Code
                </button>
                <button
                  type="button"
                  onClick={() => copyText(referralLink, 'link', 'Invite link')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedKey === 'link' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  Copy Link
                </button>
                <button
                  type="button"
                  onClick={handleShareLink}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors"
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </button>
              </div>
            </div>
            <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
              {referralLink}
            </div>
          </section>

          {/* Inline Add Referral Form */}
          {refFormOpen && (
            <form
              onSubmit={handleAddReferral}
              className="rounded-xl border border-teal-200 dark:border-teal-900 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Log a Referral Invite</h2>
                <button
                  type="button"
                  onClick={() => setRefFormOpen(false)}
                  aria-label="Close referral form"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Friend Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Contact / Note</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={contactNote}
                    onChange={(e) => setContactNote(e.target.value)}
                    placeholder="WhatsApp / Colleague"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Status</label>
                  <select
                    value={refStatus}
                    onChange={(e) => setRefStatus(e.target.value as ReferralStatus)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="invited">Invited</option>
                    <option value="joined">Joined</option>
                    <option value="subscribed">Subscribed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Bonus ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={refReward}
                    onChange={(e) => setRefReward(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="w-full sm:w-48">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Invite Date</label>
                  <input
                    type="date"
                    value={refDate}
                    onChange={(e) => setRefDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRefFormOpen(false)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingRef}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {savingRef ? 'Saving...' : 'Save Referral'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Referrals List */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Referral Tracker</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {referrals.length} total
              </span>
            </div>

            {referrals.length === 0 ? (
              <div className="p-8 text-center">
                <Gift className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">No referrals logged yet</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Share your link above or log a friend you invited to track bonus rewards.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {referrals.map((ref) => (
                  <div
                    key={ref.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {ref.friendName}
                        </span>
                        <span className={`text-xs font-medium ${STATUS_STYLES[ref.status]}`}>
                          {STATUS_LABELS[ref.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {formatDisplayDate(ref.date, profile.dateFormat)}
                        {ref.contactNote ? ` · ${ref.contactNote}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100 mr-1">
                        {formatMoney(ref.rewardMinor, profile.currency, { decimals: 0 })}
                      </span>
                      {ref.status === 'invited' && (
                        <button
                          type="button"
                          onClick={() => updateReferralStatus(ref.id, 'joined', false)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          Mark Joined
                        </button>
                      )}
                      {ref.status !== 'subscribed' && (
                        <button
                          type="button"
                          onClick={() => updateReferralStatus(ref.id, 'subscribed', true)}
                          className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 transition-colors"
                        >
                          Mark Subscribed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteRefTarget(ref)}
                        aria-label={`Delete referral ${ref.friendName}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Honest Android APK Packaging Info Card */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300">
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Android App &amp; APK Packaging</h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  This web workspace cannot compile or host a direct <span className="font-mono">.apk</span> download file. After publishing your app, paste the live HTTPS URL into <span className="font-medium text-slate-900 dark:text-slate-200">pwabuilder.com</span> to package a signed Android APK, or install HisabBook directly from Chrome using <span className="font-medium text-slate-900 dark:text-slate-200">Install App</span> in Settings.
                </p>
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
                  <code className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-300">
                    {origin || 'Publish app first to get live HTTPS URL'}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(origin, 'apk', 'App URL')}
                    disabled={!origin}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    {copiedKey === 'apk' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy App URL
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: EARNING SOURCES */}
      {tab === 'earnings' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Recorded</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
                {formatMoney(earningStats.totalRecordedMinor, profile.currency, { decimals: 0 })}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">All logged earning entries</p>
            </div>
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Recurring</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                {formatMoney(earningStats.monthlyRecurringMinor, profile.currency, { decimals: 0 })}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Subscriptions &amp; monthly plans</p>
            </div>
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Yearly Recurring</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                {formatMoney(earningStats.yearlyRecurringMinor, profile.currency, { decimals: 0 })}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Annual memberships &amp; payouts</p>
            </div>
            <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Sources</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {earningStats.count}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Across {earningChartData.length} stream types
              </p>
            </div>
          </div>

          {/* Breakdown Chart */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Earnings by Source Type</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Subscriptions, memberships, referrals, affiliate income, and more.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEarnModalOpen(true)}
                className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Log New Stream
              </button>
            </div>

            {earningChartData.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Add an earning source to visualize your revenue breakdown.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={earningChartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tickFormatter={(val: number) => formatMoney(Math.round(val * 100), profile.currency, { compact: true })}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatMoney(Math.round(Number(value ?? 0) * 100), profile.currency, { decimals: 0 }),
                        'Total',
                      ]}
                      contentStyle={{
                        backgroundColor: isDark ? '#0f172a' : '#ffffff',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        borderRadius: '0.5rem',
                        fontSize: '12px',
                        color: isDark ? '#f1f5f9' : '#0f172a',
                      }}
                    />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={52}>
                      {earningChartData.map((entry) => (
                        <Cell key={entry.sourceType} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Earning Sources List */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recorded Earning Sources</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {earningSources.length} entries
              </span>
            </div>

            {earningSources.length === 0 ? (
              <div className="p-8 text-center">
                <TrendingUp className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">No earning sources added yet</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Track subscriptions, membership plans, affiliate commissions, and referral bonuses.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {earningSources.map((src) => (
                  <div
                    key={src.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex items-start gap-3">
                      <span
                        className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: EARNING_SOURCE_COLORS[src.sourceType] }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {src.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {EARNING_SOURCE_LABELS[src.sourceType]} · {FREQUENCY_LABELS[src.frequency]} ·{' '}
                          {formatDisplayDate(src.date, profile.dateFormat)}
                          {src.linkedTxId ? ' · Logged in Income' : ''}
                        </p>
                        {src.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">{src.notes}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400">
                        +{formatMoney(src.amountMinor, profile.currency, { decimals: 0 })}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeleteEarnTarget(src)}
                        aria-label={`Delete earning source ${src.title}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: MEMBERSHIP PLANS */}
      {tab === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Subscription &amp; Membership Plans</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Compare plan tiers and higher referral bonus rates. Online payment checkout is not connected in this preview — selections save locally as your workspace preference.
              </p>
            </div>
            <div
              className="inline-flex items-center self-start sm:self-auto rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium"
              role="group"
              aria-label="Billing cycle"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-md px-3.5 py-1.5 transition-colors ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`rounded-md px-3.5 py-1.5 transition-colors ${
                  billingCycle === 'yearly'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {MEMBERSHIP_PLANS.map((plan) => {
              const isSelected = activePlanId === plan.id;
              const priceMinor = billingCycle === 'monthly' ? plan.monthlyMinor : plan.yearlyMinor;
              const savings = computeAnnualPlanSavings(plan.monthlyMinor, plan.yearlyMinor);

              return (
                <article
                  key={plan.id}
                  className={`flex flex-col rounded-xl border p-5 bg-white dark:bg-slate-900 ${
                    plan.highlighted
                      ? 'border-teal-600 dark:border-teal-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{plan.name}</h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{plan.tagline}</p>
                    </div>
                    {plan.highlighted && (
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400 shrink-0">
                        Popular
                      </span>
                    )}
                  </div>

                  <div className="mt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {priceMinor === 0
                          ? 'Free'
                          : formatMoney(priceMinor, profile.currency, { decimals: 0 })}
                      </span>
                      {priceMinor > 0 && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          / {billingCycle === 'monthly' ? 'month' : 'year'}
                        </span>
                      )}
                    </div>
                    {billingCycle === 'yearly' && savings.savedPercent > 0 ? (
                      <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Save {savings.savedPercent}% ({formatMoney(savings.savedMinor, profile.currency, { decimals: 0 })}/yr)
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatMoney(plan.referralBonusMinor, profile.currency, { decimals: 0 })} referral bonus per subscriber
                      </p>
                    )}
                  </div>

                  <ul className="mt-4 space-y-2.5 flex-1">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => selectMembershipPlan(plan.id)}
                    className={`mt-6 w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        : plan.highlighted
                          ? 'bg-teal-700 text-white hover:bg-teal-800'
                          : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="h-4 w-4" />
                        Current Selection
                      </>
                    ) : (
                      <>
                        Select {plan.name}
                        <ArrowUpRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Earning Source Modal */}
      {earnModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="earn-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 id="earn-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Add Earning Source
              </h2>
              <button
                type="button"
                onClick={() => setEarnModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddEarning} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Source Title *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={earnTitle}
                  onChange={(e) => setEarnTitle(e.target.value)}
                  placeholder="e.g. Monthly Pro Subscriptions"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Earning Type
                  </label>
                  <select
                    value={earnType}
                    onChange={(e) => setEarnType(e.target.value as EarningSourceType)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SOURCE_TYPE_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={earnAmount}
                    onChange={(e) => setEarnAmount(e.target.value)}
                    placeholder="1999"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Frequency
                  </label>
                  <select
                    value={earnFrequency}
                    onChange={(e) => setEarnFrequency(e.target.value as EarningFrequency)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="one_time">One-time</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={earnDate}
                    onChange={(e) => setEarnDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={earnNotes}
                  onChange={(e) => setEarnNotes(e.target.value)}
                  placeholder="Plan tier, subscriber count, or payout reference"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={logAsIncome}
                  onChange={(e) => setLogAsIncome(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Also log in <span className="font-medium">Income Transactions</span> so Dashboard, Reports, and Net Balance update immediately.
                </span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEarnModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEarn}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingEarn ? 'Saving...' : 'Save Earning Source'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Dialogs */}
      <ConfirmDialog
        open={Boolean(deleteRefTarget)}
        title="Remove referral?"
        description={`Remove "${deleteRefTarget?.friendName || ''}" from your referral tracker? Any income already logged in transactions will remain unchanged.`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setDeleteRefTarget(null)}
        onConfirm={async () => {
          if (deleteRefTarget) await deleteReferral(deleteRefTarget.id);
          setDeleteRefTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteEarnTarget)}
        title="Remove earning source?"
        description={`Remove "${deleteEarnTarget?.title || ''}" from Earning Sources? Any linked transaction in Income History will remain unchanged.`}
        confirmLabel="Remove"
        destructive
        onCancel={() => setDeleteEarnTarget(null)}
        onConfirm={async () => {
          if (deleteEarnTarget) await deleteEarningSource(deleteEarnTarget.id);
          setDeleteEarnTarget(null);
        }}
      />
    </div>
  );
}
