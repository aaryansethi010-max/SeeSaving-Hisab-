export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';
export type DateFormatOption = 'DD-MM-YYYY' | 'MM-DD-YYYY' | 'YYYY-MM-DD';
export type ThemeMode = 'light' | 'dark';
export type TransactionType = 'expense' | 'income';

export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Bank Transfer'
  | 'Other';

export type BudgetScope =
  | 'monthly_overall'
  | 'quarterly_overall'
  | 'yearly_overall'
  | 'category_monthly';

export type NavRoute =
  | 'dashboard'
  | 'add-expense'
  | 'transactions'
  | 'categories'
  | 'loans'
  | 'family'
  | 'daily-report'
  | 'monthly-report'
  | 'quarterly-report'
  | 'yearly-report'
  | 'custom-report'
  | 'budgets'
  | 'refer-earn'
  | 'settings';

export type LedgerScope = 'personal' | 'family';

export const VALIDATION_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 200,
  CATEGORY_NAME_MAX: 60,
  ICON_NAME_MAX: 40,
  COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^$|^\d{2}:\d{2}$/,
  DESCRIPTION_MAX: 300,
  RECEIPT_NAME_MAX: 180,
  MAX_AMOUNT_MINOR: 99_999_999_900, // 999,999,999.00
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  dateFormat: DateFormatOption;
  theme: ThemeMode;
  activeFamilyId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Transaction {
  id: string;
  ownerId: string;
  addedByName?: string;
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  date: string; // YYYY-MM-DD (timezone-safe local date)
  time?: string; // HH:MM optional
  paymentMethod: PaymentMethod;
  description: string;
  receiptName?: string;
  hasReceipt: boolean;
  clientSubmissionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyGroup {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMember {
  uid: string;
  displayName: string;
  email?: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

export interface MemberSummary {
  uid: string;
  displayName: string;
  role: 'owner' | 'member';
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  count: number;
  sharePercent: number;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  ownerId: string;
  scope: BudgetScope;
  categoryId?: string;
  amountMinor: number;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetStatus {
  budget: Budget;
  spentMinor: number;
  remainingMinor: number;
  percentage: number;
  level: 'healthy' | 'warning' | 'exceeded';
  label: string;
}

export interface DateGroup {
  date: string;
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  transactions: Transaction[];
}

export interface CategorySummary {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  totalMinor: number;
  count: number;
  sharePercent: number;
}

export interface PaymentSummary {
  method: PaymentMethod;
  totalMinor: number;
  count: number;
  sharePercent: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ExportDataset {
  title: string;
  subtitle: string;
  currency: CurrencyCode;
  dateFormat: DateFormatOption;
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  transactions: Transaction[];
  categoryBreakdown: CategorySummary[];
  paymentBreakdown: PaymentSummary[];
  categoriesById: Record<string, Category>;
}

export type LoanType =
  | 'home'
  | 'car'
  | 'personal'
  | 'education'
  | 'electronics'
  | 'credit_card'
  | 'other';

export type LoanStatus = 'active' | 'closed';

export interface LoanEmi {
  id: string;
  ownerId: string;
  addedByName?: string;
  name: string;
  lender: string;
  loanType: LoanType;
  principalMinor: number;
  interestRateAnnual: number; // e.g., 8.5 for 8.5% p.a., 0 for no-cost EMI
  tenureMonths: number;
  emiMinor: number;
  paidInstallments: number;
  startDate: string; // YYYY-MM-DD
  dueDayOfMonth: number; // 1..31
  paymentMethod: PaymentMethod;
  status: LoanStatus;
  lastPaidDate?: string; // YYYY-MM-DD or ''
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanSummary {
  loan: LoanEmi;
  totalPayableMinor: number;
  totalInterestMinor: number;
  remainingInstallments: number;
  paidAmountMinor: number;
  remainingAmountMinor: number;
  progressPercent: number;
  nextDueDate: string | null; // YYYY-MM-DD or null when closed
  daysUntilDue: number | null;
  isDueSoon: boolean; // <= 7 days
  isOverdue: boolean;
}

export interface PortfolioLoanStats {
  activeCount: number;
  closedCount: number;
  monthlyEmiMinor: number;
  totalPrincipalMinor: number;
  totalPayableMinor: number;
  totalPaidMinor: number;
  totalRemainingMinor: number;
  nextDue: LoanSummary | null;
}

export type ReferralStatus = 'invited' | 'joined' | 'subscribed';

export interface ReferralRecord {
  id: string;
  ownerId: string;
  friendName: string;
  contactNote?: string;
  referralCode: string;
  status: ReferralStatus;
  rewardMinor: number;
  date: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export type EarningSourceType =
  | 'subscription'
  | 'membership'
  | 'referral'
  | 'affiliate'
  | 'freelance'
  | 'dividend'
  | 'other';

export type EarningFrequency = 'one_time' | 'monthly' | 'yearly';

export interface EarningSource {
  id: string;
  ownerId: string;
  title: string;
  sourceType: EarningSourceType;
  amountMinor: number;
  frequency: EarningFrequency;
  date: string; // YYYY-MM-DD
  notes?: string;
  linkedTxId?: string;
  createdAt: string;
  updatedAt: string;
}

export type MembershipPlanId = 'free' | 'pro' | 'family_plus';

export interface MembershipPlan {
  id: MembershipPlanId;
  name: string;
  tagline: string;
  monthlyMinor: number;
  yearlyMinor: number;
  referralBonusMinor: number;
  features: string[];
  highlighted?: boolean;
}

export interface ReferralSummary {
  totalCount: number;
  invitedCount: number;
  joinedCount: number;
  subscribedCount: number;
  earnedRewardMinor: number;
  pendingRewardMinor: number;
}


