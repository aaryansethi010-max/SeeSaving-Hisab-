import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { getAdditionalUserInfo, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { buildDefaultCategoriesForOwner, INCOME_CATEGORY_ID } from '../constants/categories';
import { buildDemoFamilyData, buildDemoGrowthData, buildDemoSeedData } from '../data/demoData';
import {
  auth,
  db,
  extractFriendlyFirestoreMessage,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  Budget,
  BudgetScope,
  Category,
  CurrencyCode,
  DateFormatOption,
  EarningFrequency,
  EarningSource,
  EarningSourceType,
  FamilyGroup,
  FamilyMember,
  LedgerScope,
  LoanEmi,
  LoanStatus,
  LoanType,
  MembershipPlanId,
  NavRoute,
  PaymentMethod,
  ReferralRecord,
  ReferralStatus,
  ThemeMode,
  ToastMessage,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types';
import { generateInviteCode, generateReferralCodeForUser, generateSafeId, getLocalNowTime, getLocalToday, isValidInviteCodeFormat, normalizeInviteCode } from '../utils/finance';
import { deleteReceipt, saveReceipt } from '../utils/receipts';

const DEMO_STORAGE_KEY = 'hisabbook_demo_workspace_v1';
const DEMO_FAMILY_STORAGE_KEY = 'hisabbook_demo_family_v1';
const DEMO_GROWTH_STORAGE_KEY = 'hisabbook_demo_growth_v1';
const PLAN_STORAGE_KEY = 'hisabbook_plan_v1';
const REFERRED_BY_STORAGE_KEY = 'hisabbook_referred_by_v1';
const THEME_STORAGE_KEY = 'hisabbook_theme_v1';
const MODE_STORAGE_KEY = 'hisabbook_mode_v1';
const SCOPE_STORAGE_KEY = 'hisabbook_ledger_scope_v1';

interface DemoSnapshot {
  profile: UserProfile;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  loans?: LoanEmi[];
}

interface DemoFamilySnapshot {
  familyGroup: FamilyGroup;
  members: FamilyMember[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  loans?: LoanEmi[];
}

export interface TransactionDraft {
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  date: string;
  time?: string;
  paymentMethod: PaymentMethod;
  description: string;
  receiptName?: string;
  receiptDataUrl?: string | null;
  removeReceipt?: boolean;
  clientSubmissionId?: string;
  addedByName?: string;
}

export interface CategoryDraft {
  name: string;
  icon: string;
  color: string;
}

export interface LoanDraft {
  name: string;
  lender: string;
  loanType: LoanType;
  principalMinor: number;
  interestRateAnnual: number;
  tenureMonths: number;
  emiMinor: number;
  paidInstallments: number;
  startDate: string;
  dueDayOfMonth: number;
  paymentMethod: PaymentMethod;
  status?: LoanStatus;
  notes?: string;
}

export interface ReferralDraft {
  friendName: string;
  contactNote?: string;
  status: ReferralStatus;
  rewardMinor: number;
  date?: string;
}

export interface EarningSourceDraft {
  title: string;
  sourceType: EarningSourceType;
  amountMinor: number;
  frequency: EarningFrequency;
  date: string;
  notes?: string;
  logAsIncome?: boolean;
}

interface DemoGrowthSnapshot {
  referrals: ReferralRecord[];
  earningSources: EarningSource[];
}

interface LedgerContextValue {
  mode: 'loading' | 'welcome' | 'demo' | 'firebase';
  ledgerScope: LedgerScope;
  setLedgerScope: (scope: LedgerScope) => void;
  user: User | null;
  profile: UserProfile;
  // Active workspace data (Personal OR Family depending on ledgerScope)
  categories: Category[];
  categoriesById: Record<string, Category>;
  transactions: Transaction[];
  budgets: Budget[];
  loans: LoanEmi[];
  // Family Connect state
  familyGroup: FamilyGroup | null;
  familyMembers: FamilyMember[];
  familyTransactions: Transaction[];
  familyCategories: Category[];
  familyBudgets: Budget[];
  createFamily: (name: string) => Promise<boolean>;
  joinFamilyByCode: (code: string) => Promise<boolean>;
  renameFamily: (name: string) => Promise<boolean>;
  regenerateInviteCode: () => Promise<boolean>;
  leaveFamily: () => Promise<boolean>;
  removeFamilyMember: (memberUid: string) => Promise<boolean>;
  addDemoFamilyMember: (displayName: string) => Promise<boolean>;
  // Navigation & modals
  route: NavRoute;
  setRoute: (route: NavRoute) => void;
  editingTransaction: Transaction | null;
  openEditTransaction: (tx: Transaction) => void;
  clearEditingTransaction: () => void;
  quickAddOpen: boolean;
  openQuickAdd: (type?: TransactionType) => void;
  closeQuickAdd: () => void;
  quickAddType: TransactionType;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (id: string) => void;
  syncing: boolean;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
  addTransaction: (draft: TransactionDraft) => Promise<boolean>;
  updateTransaction: (id: string, draft: TransactionDraft) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;
  addCategory: (draft: CategoryDraft) => Promise<boolean>;
  updateCategory: (id: string, draft: CategoryDraft) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<boolean>;
  upsertBudget: (scope: BudgetScope, amountMinor: number, categoryId?: string) => Promise<boolean>;
  deleteBudget: (id: string) => Promise<boolean>;
  addLoan: (draft: LoanDraft) => Promise<boolean>;
  updateLoan: (id: string, draft: LoanDraft) => Promise<boolean>;
  deleteLoan: (id: string) => Promise<boolean>;
  recordLoanEmiPayment: (
    loan: LoanEmi,
    options?: { date?: string; amountMinor?: number; paymentMethod?: PaymentMethod }
  ) => Promise<boolean>;
  // Refer & Earn, Earning Sources & Membership Plans
  referrals: ReferralRecord[];
  earningSources: EarningSource[];
  referralCode: string;
  activePlanId: MembershipPlanId;
  addReferral: (draft: ReferralDraft) => Promise<boolean>;
  updateReferralStatus: (id: string, status: ReferralStatus, logAsIncome?: boolean) => Promise<boolean>;
  deleteReferral: (id: string) => Promise<boolean>;
  addEarningSource: (draft: EarningSourceDraft) => Promise<boolean>;
  deleteEarningSource: (id: string) => Promise<boolean>;
  selectMembershipPlan: (planId: MembershipPlanId) => void;
  updateProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'currency' | 'dateFormat' | 'theme'>>) => Promise<boolean>;
  toggleTheme: () => void;
  exportBackupJson: () => string;
  restoreBackupJson: (jsonText: string) => Promise<boolean>;
  loadSampleDataIntoCloud: () => Promise<boolean>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function loadDemoFromStorage(): DemoSnapshot | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoSnapshot;
    if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadDemoFamilyFromStorage(): DemoFamilySnapshot | null {
  try {
    const raw = localStorage.getItem(DEMO_FAMILY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoFamilySnapshot;
    if (!parsed || !parsed.familyGroup || !Array.isArray(parsed.members)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadDemoGrowthFromStorage(): DemoGrowthSnapshot | null {
  try {
    const raw = localStorage.getItem(DEMO_GROWTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoGrowthSnapshot;
    if (!parsed || !Array.isArray(parsed.referrals) || !Array.isArray(parsed.earningSources)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadInitialPlan(): MembershipPlanId {
  try {
    const saved = localStorage.getItem(PLAN_STORAGE_KEY);
    if (saved === 'free' || saved === 'pro' || saved === 'family_plus') return saved;
  } catch {
    // ignore
  }
  return 'free';
}

function createFreshDemoSnapshot(theme: ThemeMode): DemoSnapshot {
  const seed = buildDemoSeedData('demo_user');
  return {
    profile: {
      uid: 'demo_user',
      displayName: 'Personal Account',
      email: 'demo@local',
      currency: 'INR',
      dateFormat: 'DD-MM-YYYY',
      theme,
    },
    ...seed,
  };
}

function timestampToIso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<'loading' | 'welcome' | 'demo' | 'firebase'>('loading');
  const [ledgerScope, setLedgerScopeState] = useState<LedgerScope>(() => {
    try {
      return localStorage.getItem(SCOPE_STORAGE_KEY) === 'family' ? 'family' : 'personal';
    } catch {
      return 'personal';
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(() => ({
    uid: 'demo_user',
    displayName: 'Personal Account',
    email: '',
    currency: 'INR',
    dateFormat: 'DD-MM-YYYY',
    theme: loadInitialTheme(),
  }));

  // Personal state
  const [personalCategories, setPersonalCategories] = useState<Category[]>([]);
  const [personalTransactions, setPersonalTransactions] = useState<Transaction[]>([]);
  const [personalBudgets, setPersonalBudgets] = useState<Budget[]>([]);
  const [personalLoans, setPersonalLoans] = useState<LoanEmi[]>([]);

  // Family state
  const [familyGroup, setFamilyGroup] = useState<FamilyGroup | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [familyCategories, setFamilyCategories] = useState<Category[]>([]);
  const [familyTransactions, setFamilyTransactions] = useState<Transaction[]>([]);
  const [familyBudgets, setFamilyBudgets] = useState<Budget[]>([]);
  const [familyLoans, setFamilyLoans] = useState<LoanEmi[]>([]);

  // Growth state (Personal Refer & Earn, Earning Sources, Membership Plan)
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [earningSources, setEarningSources] = useState<EarningSource[]>([]);
  const [activePlanId, setActivePlanId] = useState<MembershipPlanId>(loadInitialPlan);

  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<TransactionType>('expense');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const referralCode = useMemo(
    () => generateReferralCodeForUser(mode === 'firebase' && user ? user.uid : profile.uid || 'demo_user'),
    [mode, user, profile.uid]
  );

  const recentSubmissionsRef = useRef<Set<string>>(new Set());

  const activeFamilyId = mode === 'firebase' ? profile.activeFamilyId || '' : familyGroup?.id || '';
  const isFamilyActive = ledgerScope === 'family' && Boolean(familyGroup);

  const setLedgerScope = useCallback(
    (scope: LedgerScope) => {
      if (scope === 'family' && !familyGroup) {
        setRoute('family');
        return;
      }
      setLedgerScopeState(scope);
      setSelectedCategoryFilter('all');
      try {
        localStorage.setItem(SCOPE_STORAGE_KEY, scope);
      } catch {
        // ignore
      }
    },
    [familyGroup]
  );

  // Active workspace projections (seamlessly powers Dashboard, History, Categories, Reports, Budgets, Loans)
  const categories = isFamilyActive ? familyCategories : personalCategories;
  const transactions = isFamilyActive ? familyTransactions : personalTransactions;
  const budgets = isFamilyActive ? familyBudgets : personalBudgets;
  const loans = isFamilyActive ? familyLoans : personalLoans;

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateSafeId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, profile.theme);
    } catch {
      // ignore
    }
  }, [profile.theme]);

  useEffect(() => {
    testConnection().catch(() => {});
  }, []);

  // Persist demo personal snapshot
  useEffect(() => {
    if (mode !== 'demo') return;
    try {
      const snapshot: DemoSnapshot = {
        profile,
        categories: personalCategories,
        transactions: personalTransactions,
        budgets: personalBudgets,
        loans: personalLoans,
      };
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
  }, [mode, profile, personalCategories, personalTransactions, personalBudgets, personalLoans]);

  // Persist demo family snapshot
  useEffect(() => {
    if (mode !== 'demo' || !familyGroup) return;
    try {
      const snapshot: DemoFamilySnapshot = {
        familyGroup,
        members: familyMembers,
        categories: familyCategories,
        transactions: familyTransactions,
        budgets: familyBudgets,
        loans: familyLoans,
      };
      localStorage.setItem(DEMO_FAMILY_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
  }, [mode, familyGroup, familyMembers, familyCategories, familyTransactions, familyBudgets, familyLoans]);

  // Persist demo growth snapshot (referrals & earning sources)
  useEffect(() => {
    if (mode !== 'demo') return;
    try {
      const snapshot: DemoGrowthSnapshot = { referrals, earningSources };
      localStorage.setItem(DEMO_GROWTH_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
  }, [mode, referrals, earningSources]);

  const hydrateDemoState = useCallback(() => {
    const freshPersonal = createFreshDemoSnapshot(loadInitialTheme());
    const stored = loadDemoFromStorage() || freshPersonal;
    const ensureLoanCat = (cats: Category[], ownerId: string) =>
      cats.some((c) => c.id === 'cat_loan_emi')
        ? cats
        : [...cats, { id: 'cat_loan_emi', ownerId, name: 'Loan & EMI', icon: 'Landmark', color: '#B91C1C', isDefault: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }];

    setProfile(stored.profile);
    setPersonalCategories(ensureLoanCat(stored.categories, 'demo_user'));
    setPersonalTransactions(stored.transactions);
    setPersonalBudgets(stored.budgets);
    setPersonalLoans(Array.isArray(stored.loans) ? stored.loans : freshPersonal.loans || []);

    const freshFam = buildDemoFamilyData();
    const famStored = loadDemoFamilyFromStorage() || freshFam;
    setFamilyGroup(famStored.familyGroup);
    setFamilyMembers(famStored.members);
    setFamilyCategories(ensureLoanCat(famStored.categories, famStored.familyGroup.id));
    setFamilyTransactions(famStored.transactions);
    setFamilyBudgets(famStored.budgets);
    setFamilyLoans(Array.isArray(famStored.loans) ? famStored.loans : freshFam.loans);

    const growthStored = loadDemoGrowthFromStorage() || buildDemoGrowthData('demo_user');
    setReferrals(growthStored.referrals);
    setEarningSources(growthStored.earningSources);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const refParam = params.get('ref');
    if (refParam && /^[a-zA-Z0-9_-]{4,32}$/.test(refParam.trim())) {
      try {
        localStorage.setItem(REFERRED_BY_STORAGE_KEY, refParam.trim().toUpperCase());
      } catch {
        // ignore
      }
      pushToast({ type: 'info', title: 'Referral code captured', description: `Invited via code ${refParam.trim().toUpperCase()}.` });
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        setMode('firebase');
        try {
          localStorage.setItem(MODE_STORAGE_KEY, 'firebase');
        } catch {
          // ignore
        }
        return;
      }

      const savedMode = (() => {
        try {
          return localStorage.getItem(MODE_STORAGE_KEY);
        } catch {
          return null;
        }
      })();

      if (autostart || savedMode === 'demo') {
        hydrateDemoState();
        setMode('demo');
      } else {
        setMode('welcome');
      }
    });

    return unsubscribe;
  }, [hydrateDemoState]);

  // First-time Google user bootstrap
  useEffect(() => {
    if (!authReady || mode !== 'firebase' || !user) return;
    const uid = user.uid;
    let cancelled = false;

    async function ensureBootstrap() {
      setSyncing(true);
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (!snap.exists() && !cancelled) {
          const displayName = (user?.displayName || user?.email?.split('@')[0] || 'HisabBook User').slice(0, 100);
          await setDoc(userRef, {
            uid,
            displayName,
            email: (user?.email || '').slice(0, 200),
            currency: 'INR',
            dateFormat: 'DD-MM-YYYY',
            theme: loadInitialTheme(),
            activeFamilyId: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const catQ = query(collection(db, 'users', uid, 'categories'), where('ownerId', '==', uid), limit(1));
        const catSnap = await getDocs(catQ);
        if (catSnap.empty && !cancelled) {
          const defaults = buildDefaultCategoriesForOwner(uid);
          const batch = writeBatch(db);
          for (const cat of defaults) {
            batch.set(doc(db, 'users', uid, 'categories', cat.id), {
              id: cat.id,
              ownerId: uid,
              name: cat.name,
              icon: cat.icon,
              color: cat.color,
              isDefault: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } catch (err) {
        if (!cancelled) {
          pushToast({
            type: 'error',
            title: 'Sync setup error',
            description: extractFriendlyFirestoreMessage(err),
          });
        }
      } finally {
        if (!cancelled) setSyncing(false);
      }
    }

    ensureBootstrap();
    return () => {
      cancelled = true;
    };
  }, [authReady, mode, user, pushToast]);

  // Personal Firestore subscriptions
  useEffect(() => {
    if (!authReady || mode !== 'firebase' || !user) return;
    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setProfile({
          uid: String(data.uid || uid),
          displayName: String(data.displayName || user.displayName || 'User'),
          email: String(data.email || user.email || ''),
          currency: (data.currency as CurrencyCode) || 'INR',
          dateFormat: (data.dateFormat as DateFormatOption) || 'DD-MM-YYYY',
          theme: (data.theme as ThemeMode) || 'light',
          activeFamilyId: typeof data.activeFamilyId === 'string' ? data.activeFamilyId : '',
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        });
      },
      (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
    );

    const catQ = query(collection(db, 'users', uid, 'categories'), where('ownerId', '==', uid), limit(100));
    const unsubCats = onSnapshot(
      catQ,
      (snap) => {
        const list: Category[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            ownerId: String(data.ownerId || uid),
            name: String(data.name || ''),
            icon: String(data.icon || 'Tag'),
            color: String(data.color || '#64748B'),
            isDefault: Boolean(data.isDefault),
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => (a.isDefault === b.isDefault ? a.name.localeCompare(b.name) : a.isDefault ? -1 : 1));
        setPersonalCategories(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/categories`)
    );

    const txQ = query(collection(db, 'users', uid, 'transactions'), where('ownerId', '==', uid), limit(1000));
    const unsubTx = onSnapshot(
      txQ,
      (snap) => {
        const list: Transaction[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            ownerId: String(data.ownerId || uid),
            addedByName: typeof data.addedByName === 'string' ? data.addedByName : undefined,
            type: data.type === 'income' ? 'income' : 'expense',
            amountMinor: Number(data.amountMinor || 0),
            categoryId: String(data.categoryId || 'cat_other'),
            date: String(data.date || ''),
            time: typeof data.time === 'string' ? data.time : '',
            paymentMethod: (data.paymentMethod as PaymentMethod) || 'Other',
            description: String(data.description || ''),
            receiptName: typeof data.receiptName === 'string' ? data.receiptName : '',
            hasReceipt: Boolean(data.hasReceipt),
            clientSubmissionId: typeof data.clientSubmissionId === 'string' ? data.clientSubmissionId : undefined,
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        setPersonalTransactions(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/transactions`)
    );

    const budgetQ = query(collection(db, 'users', uid, 'budgets'), where('ownerId', '==', uid), limit(100));
    const unsubBudgets = onSnapshot(
      budgetQ,
      (snap) => {
        const list: Budget[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            ownerId: String(data.ownerId || uid),
            scope: (data.scope as BudgetScope) || 'monthly_overall',
            categoryId: typeof data.categoryId === 'string' ? data.categoryId : undefined,
            amountMinor: Number(data.amountMinor || 0),
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        setPersonalBudgets(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/budgets`)
    );

    const loanQ = query(collection(db, 'users', uid, 'loans'), where('ownerId', '==', uid), limit(100));
    const unsubLoans = onSnapshot(
      loanQ,
      (snap) => {
        const list: LoanEmi[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            ownerId: String(data.ownerId || uid),
            addedByName: typeof data.addedByName === 'string' ? data.addedByName : undefined,
            name: String(data.name || ''),
            lender: String(data.lender || ''),
            loanType: (data.loanType as LoanType) || 'other',
            principalMinor: Number(data.principalMinor || 0),
            interestRateAnnual: Number(data.interestRateAnnual || 0),
            tenureMonths: Number(data.tenureMonths || 1),
            emiMinor: Number(data.emiMinor || 0),
            paidInstallments: Number(data.paidInstallments || 0),
            startDate: String(data.startDate || ''),
            dueDayOfMonth: Number(data.dueDayOfMonth || 1),
            paymentMethod: (data.paymentMethod as PaymentMethod) || 'Bank Transfer',
            status: data.status === 'closed' ? 'closed' : 'active',
            lastPaidDate: typeof data.lastPaidDate === 'string' ? data.lastPaidDate : '',
            notes: typeof data.notes === 'string' ? data.notes : '',
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        setPersonalLoans(list);
      },
      (error) => console.warn('Personal loans listener error:', error)
    );

    const refQ = query(collection(db, 'users', uid, 'referrals'), where('ownerId', '==', uid), limit(200));
    const unsubReferrals = onSnapshot(
      refQ,
      (snap) => {
        const list: ReferralRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            ownerId: String(data.ownerId || uid),
            friendName: String(data.friendName || ''),
            contactNote: typeof data.contactNote === 'string' ? data.contactNote : '',
            referralCode: String(data.referralCode || ''),
            status: data.status === 'subscribed' ? 'subscribed' : data.status === 'joined' ? 'joined' : 'invited',
            rewardMinor: Number(data.rewardMinor || 0),
            date: String(data.date || ''),
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => b.date.localeCompare(a.date));
        setReferrals(list);
      },
      (error) => console.warn('Referrals listener error:', error)
    );

    const earnQ = query(collection(db, 'users', uid, 'earningSources'), where('ownerId', '==', uid), limit(200));
    const unsubEarnings = onSnapshot(
      earnQ,
      (snap) => {
        const list: EarningSource[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            ownerId: String(data.ownerId || uid),
            title: String(data.title || ''),
            sourceType: (data.sourceType as EarningSourceType) || 'other',
            amountMinor: Number(data.amountMinor || 0),
            frequency: data.frequency === 'monthly' ? 'monthly' : data.frequency === 'yearly' ? 'yearly' : 'one_time',
            date: String(data.date || ''),
            notes: typeof data.notes === 'string' ? data.notes : '',
            linkedTxId: typeof data.linkedTxId === 'string' ? data.linkedTxId : undefined,
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => b.date.localeCompare(a.date));
        setEarningSources(list);
      },
      (error) => console.warn('Earning sources listener error:', error)
    );

    return () => {
      unsubProfile();
      unsubCats();
      unsubTx();
      unsubBudgets();
      unsubLoans();
      unsubReferrals();
      unsubEarnings();
    };
  }, [authReady, mode, user]);

  // Family Connect live Firestore subscriptions
  useEffect(() => {
    if (!authReady || mode !== 'firebase' || !user) return;
    const famId = profile.activeFamilyId || '';
    if (!famId) {
      setFamilyGroup(null);
      setFamilyMembers([]);
      setFamilyCategories([]);
      setFamilyTransactions([]);
      setFamilyBudgets([]);
      setFamilyLoans([]);
      if (ledgerScope === 'family') setLedgerScopeState('personal');
      return;
    }

    const unsubFam = onSnapshot(
      doc(db, 'families', famId),
      (snap) => {
        if (!snap.exists()) {
          setFamilyGroup(null);
          return;
        }
        const d = snap.data();
        setFamilyGroup({
          id: String(d.id || snap.id),
          name: String(d.name || 'Family Group'),
          ownerId: String(d.ownerId || ''),
          inviteCode: String(d.inviteCode || ''),
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        });
      },
      (error) => {
        console.warn('Family listener error:', error);
        setFamilyGroup(null);
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'families', famId, 'members'), limit(50)),
      (snap) => {
        setFamilyMembers(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              uid: String(d.uid || docSnap.id),
              displayName: String(d.displayName || 'Member'),
              email: typeof d.email === 'string' ? d.email : '',
              role: d.role === 'owner' ? 'owner' : 'member',
              joinedAt: timestampToIso(d.joinedAt),
            };
          })
        );
      },
      (error) => console.warn('Family members listener error:', error)
    );

    const unsubCats = onSnapshot(
      query(collection(db, 'families', famId, 'categories'), limit(100)),
      (snap) => {
        const list: Category[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            ownerId: String(d.ownerId || ''),
            name: String(d.name || ''),
            icon: String(d.icon || 'Tag'),
            color: String(d.color || '#64748B'),
            isDefault: Boolean(d.isDefault),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          };
        });
        list.sort((a, b) => (a.isDefault === b.isDefault ? a.name.localeCompare(b.name) : a.isDefault ? -1 : 1));
        setFamilyCategories(list);
      },
      (error) => console.warn('Family categories listener error:', error)
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'families', famId, 'transactions'), limit(1000)),
      (snap) => {
        setFamilyTransactions(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: String(d.id || docSnap.id),
              ownerId: String(d.ownerId || ''),
              addedByName: typeof d.addedByName === 'string' ? d.addedByName : 'Member',
              type: d.type === 'income' ? 'income' : 'expense',
              amountMinor: Number(d.amountMinor || 0),
              categoryId: String(d.categoryId || 'cat_other'),
              date: String(d.date || ''),
              time: typeof d.time === 'string' ? d.time : '',
              paymentMethod: (d.paymentMethod as PaymentMethod) || 'Other',
              description: String(d.description || ''),
              receiptName: typeof d.receiptName === 'string' ? d.receiptName : '',
              hasReceipt: Boolean(d.hasReceipt),
              clientSubmissionId: typeof d.clientSubmissionId === 'string' ? d.clientSubmissionId : undefined,
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          })
        );
      },
      (error) => console.warn('Family transactions listener error:', error)
    );

    const unsubBudgets = onSnapshot(
      query(collection(db, 'families', famId, 'budgets'), limit(100)),
      (snap) => {
        setFamilyBudgets(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: String(d.id || docSnap.id),
              ownerId: String(d.ownerId || ''),
              scope: (d.scope as BudgetScope) || 'monthly_overall',
              categoryId: typeof d.categoryId === 'string' ? d.categoryId : undefined,
              amountMinor: Number(d.amountMinor || 0),
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          })
        );
      },
      (error) => console.warn('Family budgets listener error:', error)
    );

    const unsubFamLoans = onSnapshot(
      query(collection(db, 'families', famId, 'loans'), limit(100)),
      (snap) => {
        setFamilyLoans(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: String(d.id || docSnap.id),
              ownerId: String(d.ownerId || ''),
              addedByName: typeof d.addedByName === 'string' ? d.addedByName : 'Member',
              name: String(d.name || ''),
              lender: String(d.lender || ''),
              loanType: (d.loanType as LoanType) || 'other',
              principalMinor: Number(d.principalMinor || 0),
              interestRateAnnual: Number(d.interestRateAnnual || 0),
              tenureMonths: Number(d.tenureMonths || 1),
              emiMinor: Number(d.emiMinor || 0),
              paidInstallments: Number(d.paidInstallments || 0),
              startDate: String(d.startDate || ''),
              dueDayOfMonth: Number(d.dueDayOfMonth || 1),
              paymentMethod: (d.paymentMethod as PaymentMethod) || 'Bank Transfer',
              status: d.status === 'closed' ? 'closed' : 'active',
              lastPaidDate: typeof d.lastPaidDate === 'string' ? d.lastPaidDate : '',
              notes: typeof d.notes === 'string' ? d.notes : '',
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
          })
        );
      },
      (error) => console.warn('Family loans listener error:', error)
    );

    return () => {
      unsubFam();
      unsubMembers();
      unsubCats();
      unsubTx();
      unsubBudgets();
      unsubFamLoans();
    };
  }, [authReady, mode, user, profile.activeFamilyId, ledgerScope]);

  const categoriesById = useMemo(() => {
    const map: Record<string, Category> = {};
    for (const c of categories) map[c.id] = c;
    return map;
  }, [categories]);

  // Firestore path helper (switches cleanly between Personal and Family)
  const getCollectionPath = useCallback(
    (sub: 'transactions' | 'categories' | 'budgets' | 'loans') => {
      if (isFamilyActive && familyGroup) {
        return `families/${familyGroup.id}/${sub}`;
      }
      if (user) {
        return `users/${user.uid}/${sub}`;
      }
      return '';
    },
    [isFamilyActive, familyGroup, user]
  );

  const createFamily = useCallback(
    async (rawName: string): Promise<boolean> => {
      const name = rawName.trim().slice(0, 80);
      if (!name) return false;
      const inviteCode = generateInviteCode();
      const familyId = generateSafeId('fam');
      const nowIso = new Date().toISOString();

      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          const batch = writeBatch(db);
          batch.set(doc(db, 'families', familyId), {
            id: familyId,
            name,
            ownerId: user.uid,
            inviteCode,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'familyInvites', inviteCode), {
            inviteCode,
            familyId,
            familyName: name,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'families', familyId, 'members', user.uid), {
            uid: user.uid,
            displayName: (profile.displayName || user.displayName || 'Owner').slice(0, 100),
            email: (user.email || '').slice(0, 200),
            role: 'owner',
            joinedAt: serverTimestamp(),
          });
          const defaults = buildDefaultCategoriesForOwner(user.uid);
          for (const cat of defaults) {
            batch.set(doc(db, 'families', familyId, 'categories', cat.id), {
              id: cat.id,
              ownerId: user.uid,
              name: cat.name,
              icon: cat.icon,
              color: cat.color,
              isDefault: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          batch.update(doc(db, 'users', user.uid), {
            activeFamilyId: familyId,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setLedgerScopeState('family');
          pushToast({ type: 'success', title: 'Family group created', description: `Share code ${inviteCode} with family members.` });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not create family', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      const freshGroup: FamilyGroup = { id: familyId, name, ownerId: 'demo_user', inviteCode, createdAt: nowIso, updatedAt: nowIso };
      setFamilyGroup(freshGroup);
      setFamilyMembers([{ uid: 'demo_user', displayName: profile.displayName || 'You', email: 'you@family.local', role: 'owner', joinedAt: nowIso }]);
      setFamilyCategories(buildDefaultCategoriesForOwner(familyId, nowIso));
      setFamilyTransactions([]);
      setFamilyBudgets([]);
      setLedgerScopeState('family');
      pushToast({ type: 'success', title: 'Family group created', description: `Invite code: ${inviteCode}` });
      return true;
    },
    [mode, user, profile.displayName, pushToast]
  );

  const joinFamilyByCode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const code = normalizeInviteCode(rawCode);
      if (!isValidInviteCodeFormat(code)) {
        pushToast({ type: 'error', title: 'Invalid invite code', description: 'Enter a valid code like HB-4K9M2P.' });
        return false;
      }

      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          const inviteSnap = await getDoc(doc(db, 'familyInvites', code));
          if (!inviteSnap.exists()) {
            pushToast({ type: 'error', title: 'Code not found', description: 'No family group matches that invite code.' });
            return false;
          }
          const inviteData = inviteSnap.data();
          const famId = String(inviteData.familyId || '');
          const famName = String(inviteData.familyName || 'Family Group');
          if (!famId) return false;

          await setDoc(doc(db, 'families', famId, 'members', user.uid), {
            uid: user.uid,
            displayName: (profile.displayName || user.displayName || 'Member').slice(0, 100),
            email: (user.email || '').slice(0, 200),
            role: 'member',
            inviteCode: code,
            joinedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'users', user.uid), {
            activeFamilyId: famId,
            updatedAt: serverTimestamp(),
          });
          setLedgerScopeState('family');
          pushToast({ type: 'success', title: 'Joined family group', description: `Connected to ${famName}.` });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not join family', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      // Demo simulation: accept HB-DEMO42 or any well-formed code
      const fam = buildDemoFamilyData();
      setFamilyGroup({ ...fam.familyGroup, inviteCode: code });
      setFamilyMembers(fam.members);
      setFamilyCategories(fam.categories);
      setFamilyTransactions(fam.transactions);
      setFamilyBudgets(fam.budgets);
      setLedgerScopeState('family');
      pushToast({ type: 'success', title: 'Joined family ledger', description: `Connected via code ${code}.` });
      return true;
    },
    [mode, user, profile.displayName, pushToast]
  );

  const renameFamily = useCallback(
    async (rawName: string): Promise<boolean> => {
      const name = rawName.trim().slice(0, 80);
      if (!name || !familyGroup) return false;
      if (mode === 'firebase' && user) {
        try {
          await updateDoc(doc(db, 'families', familyGroup.id), { name, updatedAt: serverTimestamp() });
          pushToast({ type: 'success', title: 'Family name updated' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not rename family', description: extractFriendlyFirestoreMessage(err) });
          return false;
        }
      }
      setFamilyGroup((prev) => (prev ? { ...prev, name, updatedAt: new Date().toISOString() } : prev));
      pushToast({ type: 'success', title: 'Family name updated' });
      return true;
    },
    [familyGroup, mode, user, pushToast]
  );

  const regenerateInviteCode = useCallback(async (): Promise<boolean> => {
    if (!familyGroup) return false;
    const newCode = generateInviteCode();
    if (mode === 'firebase' && user) {
      try {
        setSyncing(true);
        const batch = writeBatch(db);
        if (familyGroup.inviteCode) {
          batch.delete(doc(db, 'familyInvites', familyGroup.inviteCode));
        }
        batch.update(doc(db, 'families', familyGroup.id), {
          inviteCode: newCode,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'familyInvites', newCode), {
          inviteCode: newCode,
          familyId: familyGroup.id,
          familyName: familyGroup.name,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        pushToast({ type: 'success', title: 'New invite code generated', description: `Share ${newCode} with family.` });
        return true;
      } catch (err) {
        pushToast({ type: 'error', title: 'Could not refresh code', description: extractFriendlyFirestoreMessage(err) });
        return false;
      } finally {
        setSyncing(false);
      }
    }
    setFamilyGroup((prev) => (prev ? { ...prev, inviteCode: newCode, updatedAt: new Date().toISOString() } : prev));
    pushToast({ type: 'success', title: 'New invite code generated', description: `Share ${newCode} with family.` });
    return true;
  }, [familyGroup, mode, user, pushToast]);

  const leaveFamily = useCallback(async (): Promise<boolean> => {
    if (!familyGroup) return false;
    if (mode === 'firebase' && user) {
      try {
        setSyncing(true);
        if (familyGroup.ownerId !== user.uid) {
          await deleteDoc(doc(db, 'families', familyGroup.id, 'members', user.uid));
        }
        await updateDoc(doc(db, 'users', user.uid), { activeFamilyId: '', updatedAt: serverTimestamp() });
        setLedgerScopeState('personal');
        pushToast({ type: 'success', title: 'Disconnected from family ledger' });
        return true;
      } catch (err) {
        pushToast({ type: 'error', title: 'Could not leave family', description: extractFriendlyFirestoreMessage(err) });
        return false;
      } finally {
        setSyncing(false);
      }
    }
    setLedgerScopeState('personal');
    setFamilyGroup(null);
    pushToast({ type: 'success', title: 'Left family group' });
    return true;
  }, [familyGroup, mode, user, pushToast]);

  const removeFamilyMember = useCallback(
    async (memberUid: string): Promise<boolean> => {
      if (!familyGroup) return false;
      if (mode === 'firebase' && user) {
        try {
          await deleteDoc(doc(db, 'families', familyGroup.id, 'members', memberUid));
          pushToast({ type: 'success', title: 'Member removed' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not remove member', description: extractFriendlyFirestoreMessage(err) });
          return false;
        }
      }
      setFamilyMembers((prev) => prev.filter((m) => m.uid !== memberUid));
      pushToast({ type: 'success', title: 'Member removed' });
      return true;
    },
    [familyGroup, mode, user, pushToast]
  );

  const addDemoFamilyMember = useCallback(
    async (rawName: string): Promise<boolean> => {
      const displayName = rawName.trim().slice(0, 60);
      if (!displayName || mode !== 'demo') return false;
      const uid = generateSafeId('fam_mem');
      setFamilyMembers((prev) => [
        ...prev,
        { uid, displayName, email: `${displayName.toLowerCase().replace(/\s+/g, '')}@family.local`, role: 'member', joinedAt: new Date().toISOString() },
      ]);
      pushToast({ type: 'success', title: `${displayName} joined`, description: 'They can now view and add family expenses.' });
      return true;
    },
    [mode, pushToast]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    let isNewUser = false;
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
        const idToken = result.credential?.idToken;
        if (!idToken) {
          throw new Error('Google did not return an ID token. Check the Android Firebase and OAuth setup.');
        }
        const userCredential = await signInWithCredential(
          auth,
          GoogleAuthProvider.credential(idToken, result.credential?.accessToken)
        );
        isNewUser = getAdditionalUserInfo(userCredential)?.isNewUser ?? false;
      } else {
        const userCredential = await signInWithPopup(auth, googleProvider);
        isNewUser = getAdditionalUserInfo(userCredential)?.isNewUser ?? false;
      }
      setRoute('dashboard');
      pushToast({
        type: 'success',
        title: isNewUser ? 'Account created' : 'Signed in',
        description: isNewUser
          ? 'Your Google account is connected and HisabBook is ready.'
          : 'Your HisabBook data is synced securely.',
      });
    } catch (err) {
      const msg = extractFriendlyFirestoreMessage(err);
      setAuthError(msg);
      pushToast({ type: 'error', title: 'Sign-in cancelled or failed', description: msg });
    } finally {
      setAuthLoading(false);
    }
  }, [pushToast]);

  const enterDemoMode = useCallback(() => {
    hydrateDemoState();
    setMode('demo');
    setRoute('dashboard');
    try {
      localStorage.setItem(MODE_STORAGE_KEY, 'demo');
    } catch {
      // ignore
    }
  }, [hydrateDemoState]);

  const logout = useCallback(async () => {
    if (mode === 'firebase') {
      await signOut(auth);
    }
    try {
      localStorage.removeItem(MODE_STORAGE_KEY);
      localStorage.removeItem(SCOPE_STORAGE_KEY);
    } catch {
      // ignore
    }
    setUser(null);
    setPersonalTransactions([]);
    setPersonalCategories([]);
    setPersonalBudgets([]);
    setPersonalLoans([]);
    setFamilyGroup(null);
    setFamilyMembers([]);
    setFamilyTransactions([]);
    setFamilyCategories([]);
    setFamilyBudgets([]);
    setFamilyLoans([]);
    setReferrals([]);
    setEarningSources([]);
    setLedgerScopeState('personal');
    setEditingTransaction(null);
    setQuickAddOpen(false);
    setMode('welcome');
  }, [mode]);

  const addTransaction = useCallback(
    async (draft: TransactionDraft): Promise<boolean> => {
      if (draft.clientSubmissionId && recentSubmissionsRef.current.has(draft.clientSubmissionId)) {
        pushToast({ type: 'warning', title: 'Duplicate prevented', description: 'This entry was already submitted.' });
        return false;
      }
      if (draft.clientSubmissionId) {
        recentSubmissionsRef.current.add(draft.clientSubmissionId);
      }

      const id = generateSafeId('tx');
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';
      const addedByName = (draft.addedByName || profile.displayName || (mode === 'demo' ? 'You' : 'Member')).slice(0, 100);
      const hasReceipt = Boolean(draft.receiptDataUrl);
      const receiptName = hasReceipt ? (draft.receiptName || 'receipt.jpg').slice(0, 180) : '';

      if (hasReceipt && draft.receiptDataUrl) {
        await saveReceipt(id, draft.receiptDataUrl);
      }

      const newTx: Transaction = {
        id,
        ownerId,
        addedByName,
        type: draft.type,
        amountMinor: draft.amountMinor,
        categoryId: draft.categoryId,
        date: draft.date,
        time: (draft.time || '').slice(0, 5),
        paymentMethod: draft.paymentMethod,
        description: draft.description.trim().slice(0, 300),
        receiptName,
        hasReceipt,
        clientSubmissionId: draft.clientSubmissionId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('transactions');
        try {
          setSyncing(true);
          await setDoc(doc(db, colPath, id), {
            id: newTx.id,
            ownerId: user.uid,
            addedByName,
            type: newTx.type,
            amountMinor: newTx.amountMinor,
            categoryId: newTx.categoryId,
            date: newTx.date,
            time: newTx.time || '',
            paymentMethod: newTx.paymentMethod,
            description: newTx.description,
            receiptName: newTx.receiptName || '',
            hasReceipt: newTx.hasReceipt,
            ...(draft.clientSubmissionId ? { clientSubmissionId: draft.clientSubmissionId } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast({
            type: 'success',
            title: isFamilyActive ? 'Family entry saved' : draft.type === 'income' ? 'Income added' : 'Expense saved',
            description: isFamilyActive ? `Shared with ${familyGroup?.name}.` : 'Dashboard, categories, and reports updated.',
          });
          return true;
        } catch (err) {
          if (draft.clientSubmissionId) recentSubmissionsRef.current.delete(draft.clientSubmissionId);
          pushToast({ type: 'error', title: 'Could not save entry', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      if (isFamilyActive) {
        setFamilyTransactions((prev) => [newTx, ...prev]);
        pushToast({ type: 'success', title: 'Family entry saved', description: `Shared with ${familyGroup?.name}.` });
      } else {
        setPersonalTransactions((prev) => [newTx, ...prev]);
        pushToast({
          type: 'success',
          title: draft.type === 'income' ? 'Income added' : 'Expense saved',
          description: 'Dashboard, categories, and reports updated.',
        });
      }
      return true;
    },
    [mode, user, profile.displayName, getCollectionPath, isFamilyActive, familyGroup?.name, pushToast]
  );

  const updateTransaction = useCallback(
    async (id: string, draft: TransactionDraft): Promise<boolean> => {
      const existingTx = transactions.find((t) => t.id === id);
      if (!existingTx) return false;

      let hasReceipt = existingTx.hasReceipt;
      let receiptName = existingTx.receiptName || '';
      if (draft.removeReceipt) {
        await deleteReceipt(id);
        hasReceipt = false;
        receiptName = '';
      } else if (draft.receiptDataUrl) {
        await saveReceipt(id, draft.receiptDataUrl);
        hasReceipt = true;
        receiptName = (draft.receiptName || 'receipt.jpg').slice(0, 180);
      }

      const cleanDesc = draft.description.trim().slice(0, 300);
      const cleanTime = (draft.time || '').slice(0, 5);

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('transactions');
        try {
          setSyncing(true);
          await updateDoc(doc(db, colPath, id), {
            type: draft.type,
            amountMinor: draft.amountMinor,
            categoryId: draft.categoryId,
            date: draft.date,
            time: cleanTime,
            paymentMethod: draft.paymentMethod,
            description: cleanDesc,
            receiptName,
            hasReceipt,
            addedByName: draft.addedByName || existingTx.addedByName || profile.displayName,
            updatedAt: serverTimestamp(),
          });
          pushToast({ type: 'success', title: 'Transaction updated', description: 'Totals recalculated.' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Update failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      const updater = (prev: Transaction[]) =>
        prev.map((tx) =>
          tx.id === id
            ? {
                ...tx,
                type: draft.type,
                amountMinor: draft.amountMinor,
                categoryId: draft.categoryId,
                date: draft.date,
                time: cleanTime,
                paymentMethod: draft.paymentMethod,
                description: cleanDesc,
                receiptName,
                hasReceipt,
                updatedAt: new Date().toISOString(),
              }
            : tx
        );

      if (isFamilyActive) setFamilyTransactions(updater);
      else setPersonalTransactions(updater);
      pushToast({ type: 'success', title: 'Transaction updated', description: 'Totals recalculated.' });
      return true;
    },
    [transactions, mode, user, getCollectionPath, isFamilyActive, profile.displayName, pushToast]
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<boolean> => {
      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('transactions');
        try {
          setSyncing(true);
          await deleteDoc(doc(db, colPath, id));
          await deleteReceipt(id);
          pushToast({ type: 'success', title: 'Transaction deleted', description: 'All totals have been updated.' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Delete failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      await deleteReceipt(id);
      if (isFamilyActive) setFamilyTransactions((prev) => prev.filter((tx) => tx.id !== id));
      else setPersonalTransactions((prev) => prev.filter((tx) => tx.id !== id));
      pushToast({ type: 'success', title: 'Transaction deleted', description: 'All totals have been updated.' });
      return true;
    },
    [mode, user, getCollectionPath, isFamilyActive, pushToast]
  );

  const addCategory = useCallback(
    async (draft: CategoryDraft): Promise<boolean> => {
      const cleanName = draft.name.trim().slice(0, 60);
      if (!cleanName) return false;
      const duplicate = categories.some((c) => c.name.toLowerCase() === cleanName.toLowerCase());
      if (duplicate) {
        pushToast({ type: 'warning', title: 'Category exists', description: `"${cleanName}" is already in your list.` });
        return false;
      }

      const id = generateSafeId('cat');
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : isFamilyActive && familyGroup ? familyGroup.id : 'demo_user';
      const newCat: Category = {
        id,
        ownerId,
        name: cleanName,
        icon: draft.icon.slice(0, 40) || 'Tag',
        color: /^#[0-9a-fA-F]{6}$/.test(draft.color) ? draft.color : '#0F766E',
        isDefault: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('categories');
        try {
          setSyncing(true);
          await setDoc(doc(db, colPath, id), {
            ...newCat,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast({ type: 'success', title: 'Category created', description: `${cleanName} is ready to use.` });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not create category', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      if (isFamilyActive) setFamilyCategories((prev) => [...prev, newCat]);
      else setPersonalCategories((prev) => [...prev, newCat]);
      pushToast({ type: 'success', title: 'Category created', description: `${cleanName} is ready to use.` });
      return true;
    },
    [categories, mode, user, isFamilyActive, familyGroup, getCollectionPath, pushToast]
  );

  const updateCategory = useCallback(
    async (id: string, draft: CategoryDraft): Promise<boolean> => {
      const cleanName = draft.name.trim().slice(0, 60);
      if (!cleanName) return false;
      const color = /^#[0-9a-fA-F]{6}$/.test(draft.color) ? draft.color : '#0F766E';
      const icon = draft.icon.slice(0, 40) || 'Tag';

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('categories');
        try {
          setSyncing(true);
          await updateDoc(doc(db, colPath, id), { name: cleanName, icon, color, updatedAt: serverTimestamp() });
          pushToast({ type: 'success', title: 'Category updated' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Update failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      const updater = (prev: Category[]) =>
        prev.map((c) => (c.id === id ? { ...c, name: cleanName, icon, color, updatedAt: new Date().toISOString() } : c));
      if (isFamilyActive) setFamilyCategories(updater);
      else setPersonalCategories(updater);
      pushToast({ type: 'success', title: 'Category updated' });
      return true;
    },
    [mode, user, getCollectionPath, isFamilyActive, pushToast]
  );

  const deleteCategory = useCallback(
    async (id: string): Promise<boolean> => {
      const target = categories.find((c) => c.id === id);
      if (!target) return false;
      if (target.isDefault) {
        pushToast({ type: 'warning', title: 'Default category', description: 'Built-in categories can be edited, not deleted.' });
        return false;
      }
      if (transactions.some((t) => t.categoryId === id)) {
        pushToast({ type: 'warning', title: 'Category has transactions', description: 'Reassign or delete its transactions first.' });
        return false;
      }

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('categories');
        try {
          setSyncing(true);
          await deleteDoc(doc(db, colPath, id));
          pushToast({ type: 'success', title: 'Category deleted' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Delete failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      if (isFamilyActive) setFamilyCategories((prev) => prev.filter((c) => c.id !== id));
      else setPersonalCategories((prev) => prev.filter((c) => c.id !== id));
      pushToast({ type: 'success', title: 'Category deleted' });
      return true;
    },
    [categories, transactions, mode, user, getCollectionPath, isFamilyActive, pushToast]
  );

  const upsertBudget = useCallback(
    async (scope: BudgetScope, amountMinor: number, categoryId?: string): Promise<boolean> => {
      if (!Number.isInteger(amountMinor) || amountMinor < 0) {
        pushToast({ type: 'error', title: 'Invalid budget', description: 'Enter a valid non-negative amount.' });
        return false;
      }
      const id =
        scope === 'category_monthly' && categoryId
          ? `budget_${categoryId.replace(/[^a-zA-Z0-9_-]/g, '_')}`
          : `budget_${scope}`;
      const existingBudget = budgets.find((b) => b.id === id);
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : isFamilyActive && familyGroup ? familyGroup.id : 'demo_user';

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('budgets');
        try {
          setSyncing(true);
          if (existingBudget) {
            await updateDoc(doc(db, colPath, id), {
              amountMinor,
              ...(categoryId ? { categoryId } : {}),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, colPath, id), {
              id,
              ownerId: user.uid,
              scope,
              ...(categoryId ? { categoryId } : {}),
              amountMinor,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          pushToast({ type: 'success', title: 'Budget saved' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not save budget', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      const updater = (prev: Budget[]) => {
        const next: Budget = {
          id,
          ownerId,
          scope,
          categoryId,
          amountMinor,
          createdAt: existingBudget?.createdAt || nowIso,
          updatedAt: nowIso,
        };
        if (existingBudget) return prev.map((b) => (b.id === id ? next : b));
        return [...prev, next];
      };
      if (isFamilyActive) setFamilyBudgets(updater);
      else setPersonalBudgets(updater);
      pushToast({ type: 'success', title: 'Budget saved' });
      return true;
    },
    [budgets, mode, user, isFamilyActive, familyGroup, getCollectionPath, pushToast]
  );

  const deleteBudget = useCallback(
    async (id: string): Promise<boolean> => {
      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('budgets');
        try {
          setSyncing(true);
          await deleteDoc(doc(db, colPath, id));
          pushToast({ type: 'success', title: 'Budget removed' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not remove budget', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }
      if (isFamilyActive) setFamilyBudgets((prev) => prev.filter((b) => b.id !== id));
      else setPersonalBudgets((prev) => prev.filter((b) => b.id !== id));
      pushToast({ type: 'success', title: 'Budget removed' });
      return true;
    },
    [mode, user, getCollectionPath, isFamilyActive, pushToast]
  );

  const addLoan = useCallback(
    async (draft: LoanDraft): Promise<boolean> => {
      const name = draft.name.trim().slice(0, 80);
      const lender = draft.lender.trim().slice(0, 80);
      const notes = (draft.notes || '').trim().slice(0, 300);
      const tenureMonths = Math.max(1, Math.min(480, Math.round(draft.tenureMonths)));
      const paidInstallments = Math.max(0, Math.min(tenureMonths, Math.round(draft.paidInstallments)));
      const dueDayOfMonth = Math.max(1, Math.min(31, Math.round(draft.dueDayOfMonth)));
      const interestRateAnnual = Math.max(0, Math.min(100, Number(draft.interestRateAnnual) || 0));
      const status: LoanStatus = paidInstallments >= tenureMonths ? 'closed' : (draft.status || 'active');
      if (!name || draft.principalMinor <= 0 || draft.emiMinor <= 0) {
        pushToast({ type: 'error', title: 'Invalid loan details', description: 'Enter a name, loan amount, and EMI greater than 0.' });
        return false;
      }

      const id = generateSafeId('loan');
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';
      const addedByName = (profile.displayName || (mode === 'demo' ? 'You' : 'Member')).slice(0, 100);

      const newLoan: LoanEmi = {
        id,
        ownerId,
        addedByName,
        name,
        lender,
        loanType: draft.loanType,
        principalMinor: Math.round(draft.principalMinor),
        interestRateAnnual,
        tenureMonths,
        emiMinor: Math.round(draft.emiMinor),
        paidInstallments,
        startDate: draft.startDate,
        dueDayOfMonth,
        paymentMethod: draft.paymentMethod,
        status,
        lastPaidDate: '',
        notes,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('loans');
        try {
          setSyncing(true);
          await setDoc(doc(db, colPath, id), {
            id: newLoan.id,
            ownerId: user.uid,
            addedByName,
            name: newLoan.name,
            lender: newLoan.lender,
            loanType: newLoan.loanType,
            principalMinor: newLoan.principalMinor,
            interestRateAnnual: newLoan.interestRateAnnual,
            tenureMonths: newLoan.tenureMonths,
            emiMinor: newLoan.emiMinor,
            paidInstallments: newLoan.paidInstallments,
            startDate: newLoan.startDate,
            dueDayOfMonth: newLoan.dueDayOfMonth,
            paymentMethod: newLoan.paymentMethod,
            status: newLoan.status,
            lastPaidDate: '',
            notes: newLoan.notes || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast({
            type: 'success',
            title: isFamilyActive ? 'Family loan added' : 'Loan & EMI added',
            description: `${name} is now tracked in your ${isFamilyActive ? 'family' : 'personal'} ledger.`,
          });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not save loan', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      if (isFamilyActive) setFamilyLoans((prev) => [newLoan, ...prev]);
      else setPersonalLoans((prev) => [newLoan, ...prev]);
      pushToast({
        type: 'success',
        title: isFamilyActive ? 'Family loan added' : 'Loan & EMI added',
        description: `${name} is now tracked.`,
      });
      return true;
    },
    [mode, user, profile.displayName, getCollectionPath, isFamilyActive, pushToast]
  );

  const updateLoan = useCallback(
    async (id: string, draft: LoanDraft): Promise<boolean> => {
      const existingLoan = loans.find((l) => l.id === id);
      if (!existingLoan) return false;
      const name = draft.name.trim().slice(0, 80);
      const lender = draft.lender.trim().slice(0, 80);
      const notes = (draft.notes || '').trim().slice(0, 300);
      const tenureMonths = Math.max(1, Math.min(480, Math.round(draft.tenureMonths)));
      const paidInstallments = Math.max(0, Math.min(tenureMonths, Math.round(draft.paidInstallments)));
      const dueDayOfMonth = Math.max(1, Math.min(31, Math.round(draft.dueDayOfMonth)));
      const interestRateAnnual = Math.max(0, Math.min(100, Number(draft.interestRateAnnual) || 0));
      const status: LoanStatus = paidInstallments >= tenureMonths ? 'closed' : (draft.status || 'active');
      if (!name || draft.principalMinor <= 0 || draft.emiMinor <= 0) {
        pushToast({ type: 'error', title: 'Invalid loan details' });
        return false;
      }

      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('loans');
        try {
          setSyncing(true);
          await updateDoc(doc(db, colPath, id), {
            name,
            lender,
            loanType: draft.loanType,
            principalMinor: Math.round(draft.principalMinor),
            interestRateAnnual,
            tenureMonths,
            emiMinor: Math.round(draft.emiMinor),
            paidInstallments,
            startDate: draft.startDate,
            dueDayOfMonth,
            paymentMethod: draft.paymentMethod,
            status,
            notes,
            updatedAt: serverTimestamp(),
          });
          pushToast({ type: 'success', title: 'Loan updated' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Update failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      const updater = (prev: LoanEmi[]) =>
        prev.map((l) =>
          l.id === id
            ? {
                ...l,
                name,
                lender,
                loanType: draft.loanType,
                principalMinor: Math.round(draft.principalMinor),
                interestRateAnnual,
                tenureMonths,
                emiMinor: Math.round(draft.emiMinor),
                paidInstallments,
                startDate: draft.startDate,
                dueDayOfMonth,
                paymentMethod: draft.paymentMethod,
                status,
                notes,
                updatedAt: new Date().toISOString(),
              }
            : l
        );
      if (isFamilyActive) setFamilyLoans(updater);
      else setPersonalLoans(updater);
      pushToast({ type: 'success', title: 'Loan updated' });
      return true;
    },
    [loans, mode, user, getCollectionPath, isFamilyActive, pushToast]
  );

  const deleteLoan = useCallback(
    async (id: string): Promise<boolean> => {
      if (mode === 'firebase' && user) {
        const colPath = getCollectionPath('loans');
        try {
          setSyncing(true);
          await deleteDoc(doc(db, colPath, id));
          pushToast({ type: 'success', title: 'Loan removed' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Delete failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }
      if (isFamilyActive) setFamilyLoans((prev) => prev.filter((l) => l.id !== id));
      else setPersonalLoans((prev) => prev.filter((l) => l.id !== id));
      pushToast({ type: 'success', title: 'Loan removed' });
      return true;
    },
    [mode, user, getCollectionPath, isFamilyActive, pushToast]
  );

  const recordLoanEmiPayment = useCallback(
    async (
      loan: LoanEmi,
      options?: { date?: string; amountMinor?: number; paymentMethod?: PaymentMethod }
    ): Promise<boolean> => {
      const paymentDate = options?.date && /^\d{4}-\d{2}-\d{2}$/.test(options.date) ? options.date : getLocalToday();
      const amountMinor = options?.amountMinor && options.amountMinor > 0 ? Math.round(options.amountMinor) : loan.emiMinor;
      const paymentMethod = options?.paymentMethod || loan.paymentMethod;
      const nextPaid = Math.min(loan.tenureMonths, loan.paidInstallments + 1);
      const nextStatus: LoanStatus = nextPaid >= loan.tenureMonths ? 'closed' : 'active';
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';
      const addedByName = (profile.displayName || (mode === 'demo' ? 'You' : 'Member')).slice(0, 100);
      const txId = generateSafeId('tx');
      const categoryId = categories.some((c) => c.id === 'cat_loan_emi') ? 'cat_loan_emi' : 'cat_other';
      const description = `${loan.name} EMI #${nextPaid}${loan.lender ? ` · ${loan.lender}` : ''}`.slice(0, 300);

      if (mode === 'firebase' && user) {
        const loansPath = getCollectionPath('loans');
        const txPath = getCollectionPath('transactions');
        try {
          setSyncing(true);
          const batch = writeBatch(db);
          batch.update(doc(db, loansPath, loan.id), {
            paidInstallments: nextPaid,
            status: nextStatus,
            lastPaidDate: paymentDate,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, txPath, txId), {
            id: txId,
            ownerId: user.uid,
            addedByName,
            type: 'expense',
            amountMinor,
            categoryId,
            date: paymentDate,
            time: getLocalNowTime(),
            paymentMethod,
            description,
            receiptName: '',
            hasReceipt: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          pushToast({
            type: 'success',
            title: nextStatus === 'closed' ? `${loan.name} paid off!` : `EMI #${nextPaid} recorded`,
            description: 'Added to expenses and dashboard totals updated.',
          });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not record EMI payment', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      const newTx: Transaction = {
        id: txId,
        ownerId,
        addedByName,
        type: 'expense',
        amountMinor,
        categoryId,
        date: paymentDate,
        time: getLocalNowTime(),
        paymentMethod,
        description,
        receiptName: '',
        hasReceipt: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const loanUpdater = (prev: LoanEmi[]) =>
        prev.map((l) =>
          l.id === loan.id
            ? { ...l, paidInstallments: nextPaid, status: nextStatus, lastPaidDate: paymentDate, updatedAt: nowIso }
            : l
        );
      if (isFamilyActive) {
        setFamilyLoans(loanUpdater);
        setFamilyTransactions((prev) => [newTx, ...prev]);
      } else {
        setPersonalLoans(loanUpdater);
        setPersonalTransactions((prev) => [newTx, ...prev]);
      }
      pushToast({
        type: 'success',
        title: nextStatus === 'closed' ? `${loan.name} paid off!` : `EMI #${nextPaid} recorded`,
        description: 'Added to expenses and dashboard totals updated.',
      });
      return true;
    },
    [mode, user, profile.displayName, categories, getCollectionPath, isFamilyActive, pushToast]
  );

  const addReferral = useCallback(
    async (draft: ReferralDraft): Promise<boolean> => {
      const friendName = draft.friendName.trim().slice(0, 80);
      const contactNote = (draft.contactNote || '').trim().slice(0, 120);
      const date = draft.date && /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : getLocalToday();
      const rewardMinor = Math.max(0, Math.round(draft.rewardMinor));
      if (!friendName) {
        pushToast({ type: 'error', title: 'Enter friend name' });
        return false;
      }
      const id = generateSafeId('ref');
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';
      const newRef: ReferralRecord = {
        id,
        ownerId,
        friendName,
        contactNote,
        referralCode,
        status: draft.status,
        rewardMinor,
        date,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          await setDoc(doc(db, 'users', user.uid, 'referrals', id), {
            id,
            ownerId: user.uid,
            friendName,
            contactNote,
            referralCode,
            status: draft.status,
            rewardMinor,
            date,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast({ type: 'success', title: 'Referral saved', description: `${friendName} added to your referral list.` });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not save referral', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      setReferrals((prev) => [newRef, ...prev]);
      pushToast({ type: 'success', title: 'Referral saved', description: `${friendName} added to your referral list.` });
      return true;
    },
    [mode, user, referralCode, pushToast]
  );

  const updateReferralStatus = useCallback(
    async (id: string, status: ReferralStatus, logAsIncome = false): Promise<boolean> => {
      const existing = referrals.find((r) => r.id === id);
      if (!existing) return false;
      const nowIso = new Date().toISOString();
      const today = getLocalToday();
      const shouldLogReward = logAsIncome && status === 'subscribed' && existing.status !== 'subscribed' && existing.rewardMinor > 0;
      const txId = shouldLogReward ? generateSafeId('tx') : '';
      const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';

      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', user.uid, 'referrals', id), {
            status,
            updatedAt: serverTimestamp(),
          });
          if (shouldLogReward) {
            batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
              id: txId,
              ownerId: user.uid,
              addedByName: (profile.displayName || 'You').slice(0, 100),
              type: 'income',
              amountMinor: existing.rewardMinor,
              categoryId: INCOME_CATEGORY_ID,
              date: today,
              time: getLocalNowTime(),
              paymentMethod: 'Bank Transfer',
              description: `Referral bonus · ${existing.friendName}`.slice(0, 300),
              receiptName: '',
              hasReceipt: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          pushToast({
            type: 'success',
            title: status === 'subscribed' ? 'Referral marked subscribed' : 'Referral updated',
            description: shouldLogReward ? 'Reward logged in your personal Income transactions.' : undefined,
          });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Update failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      setReferrals((prev) => prev.map((r) => (r.id === id ? { ...r, status, updatedAt: nowIso } : r)));
      if (shouldLogReward) {
        const tx: Transaction = {
          id: txId,
          ownerId,
          addedByName: (profile.displayName || 'You').slice(0, 100),
          type: 'income',
          amountMinor: existing.rewardMinor,
          categoryId: INCOME_CATEGORY_ID,
          date: today,
          time: getLocalNowTime(),
          paymentMethod: 'Bank Transfer',
          description: `Referral bonus · ${existing.friendName}`.slice(0, 300),
          receiptName: '',
          hasReceipt: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setPersonalTransactions((prev) => [tx, ...prev]);
      }
      pushToast({
        type: 'success',
        title: status === 'subscribed' ? 'Referral marked subscribed' : 'Referral updated',
        description: shouldLogReward ? 'Reward logged in your personal Income transactions.' : undefined,
      });
      return true;
    },
    [referrals, mode, user, profile.displayName, pushToast]
  );

  const deleteReferral = useCallback(
    async (id: string): Promise<boolean> => {
      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          await deleteDoc(doc(db, 'users', user.uid, 'referrals', id));
          pushToast({ type: 'success', title: 'Referral removed' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Delete failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }
      setReferrals((prev) => prev.filter((r) => r.id !== id));
      pushToast({ type: 'success', title: 'Referral removed' });
      return true;
    },
    [mode, user, pushToast]
  );

  const addEarningSource = useCallback(
    async (draft: EarningSourceDraft): Promise<boolean> => {
      const title = draft.title.trim().slice(0, 80);
      const notes = (draft.notes || '').trim().slice(0, 300);
      const amountMinor = Math.round(draft.amountMinor);
      const date = draft.date && /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : getLocalToday();
      if (!title || amountMinor <= 0) {
        pushToast({ type: 'error', title: 'Enter title and valid amount' });
        return false;
      }

      const id = generateSafeId('earn');
      const nowIso = new Date().toISOString();
      const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';
      const shouldLog = Boolean(draft.logAsIncome);
      const txId = shouldLog ? generateSafeId('tx') : '';

      const newSource: EarningSource = {
        id,
        ownerId,
        title,
        sourceType: draft.sourceType,
        amountMinor,
        frequency: draft.frequency,
        date,
        notes,
        linkedTxId: txId || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          const batch = writeBatch(db);
          batch.set(doc(db, 'users', user.uid, 'earningSources', id), {
            id,
            ownerId: user.uid,
            title,
            sourceType: draft.sourceType,
            amountMinor,
            frequency: draft.frequency,
            date,
            notes,
            ...(txId ? { linkedTxId: txId } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (shouldLog) {
            batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
              id: txId,
              ownerId: user.uid,
              addedByName: (profile.displayName || 'You').slice(0, 100),
              type: 'income',
              amountMinor,
              categoryId: INCOME_CATEGORY_ID,
              date,
              time: getLocalNowTime(),
              paymentMethod: 'Bank Transfer',
              description: `${title}${notes ? ` · ${notes}` : ''}`.slice(0, 300),
              receiptName: '',
              hasReceipt: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          pushToast({
            type: 'success',
            title: 'Earning source added',
            description: shouldLog ? 'Logged to your personal Income transactions too.' : 'Saved in Earning Sources.',
          });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not save earning source', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }

      setEarningSources((prev) => [newSource, ...prev]);
      if (shouldLog) {
        const tx: Transaction = {
          id: txId,
          ownerId,
          addedByName: (profile.displayName || 'You').slice(0, 100),
          type: 'income',
          amountMinor,
          categoryId: INCOME_CATEGORY_ID,
          date,
          time: getLocalNowTime(),
          paymentMethod: 'Bank Transfer',
          description: `${title}${notes ? ` · ${notes}` : ''}`.slice(0, 300),
          receiptName: '',
          hasReceipt: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setPersonalTransactions((prev) => [tx, ...prev]);
      }
      pushToast({
        type: 'success',
        title: 'Earning source added',
        description: shouldLog ? 'Logged to your personal Income transactions too.' : 'Saved in Earning Sources.',
      });
      return true;
    },
    [mode, user, profile.displayName, pushToast]
  );

  const deleteEarningSource = useCallback(
    async (id: string): Promise<boolean> => {
      if (mode === 'firebase' && user) {
        try {
          setSyncing(true);
          await deleteDoc(doc(db, 'users', user.uid, 'earningSources', id));
          pushToast({ type: 'success', title: 'Earning source removed' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Delete failed', description: extractFriendlyFirestoreMessage(err) });
          return false;
        } finally {
          setSyncing(false);
        }
      }
      setEarningSources((prev) => prev.filter((s) => s.id !== id));
      pushToast({ type: 'success', title: 'Earning source removed' });
      return true;
    },
    [mode, user, pushToast]
  );

  const selectMembershipPlan = useCallback(
    (planId: MembershipPlanId) => {
      setActivePlanId(planId);
      try {
        localStorage.setItem(PLAN_STORAGE_KEY, planId);
      } catch {
        // ignore
      }
      pushToast({
        type: 'info',
        title: 'Plan preference updated',
        description: 'Saved locally. Online payment checkout is not connected in this preview.',
      });
    },
    [pushToast]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Pick<UserProfile, 'displayName' | 'currency' | 'dateFormat' | 'theme'>>): Promise<boolean> => {
      const next = {
        ...profile,
        ...patch,
        displayName: (patch.displayName ?? profile.displayName).trim().slice(0, 100) || 'Personal Account',
      };

      if (mode === 'firebase' && user) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            displayName: next.displayName,
            email: (user.email || next.email || '').slice(0, 200),
            currency: next.currency,
            dateFormat: next.dateFormat,
            theme: next.theme,
            updatedAt: serverTimestamp(),
          });
          setProfile(next);
          if (!patch.theme) pushToast({ type: 'success', title: 'Preferences saved' });
          return true;
        } catch (err) {
          pushToast({ type: 'error', title: 'Could not update profile', description: extractFriendlyFirestoreMessage(err) });
          return false;
        }
      }

      setProfile(next);
      if (!patch.theme) pushToast({ type: 'success', title: 'Preferences saved' });
      return true;
    },
    [profile, mode, user, pushToast]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = profile.theme === 'dark' ? 'light' : 'dark';
    setProfile((prev) => ({ ...prev, theme: nextTheme }));
    if (mode === 'firebase' && user) {
      updateDoc(doc(db, 'users', user.uid), { theme: nextTheme, updatedAt: serverTimestamp() }).catch(() => {});
    }
  }, [profile.theme, mode, user]);

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        app: 'HisabBook',
        version: 3,
        scope: ledgerScope,
        exportedAt: new Date().toISOString(),
        profile,
        categories,
        transactions,
        budgets,
        loans,
      },
      null,
      2
    );
  }, [ledgerScope, profile, categories, transactions, budgets, loans]);

  const restoreBackupJson = useCallback(
    async (jsonText: string): Promise<boolean> => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || parsed.app !== 'HisabBook' || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
          pushToast({ type: 'error', title: 'Invalid backup file', description: 'Please choose a valid HisabBook JSON backup.' });
          return false;
        }

        const ownerId = mode === 'firebase' && user ? user.uid : 'demo_user';
        const restoredCats: Category[] = parsed.categories.slice(0, 100).map((c: Category) => ({
          ...c,
          id: String(c.id || generateSafeId('cat')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
          ownerId,
          name: String(c.name || 'Category').slice(0, 60),
          icon: String(c.icon || 'Tag').slice(0, 40),
          color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#0F766E',
          isDefault: Boolean(c.isDefault),
        }));
        const restoredTx: Transaction[] = parsed.transactions.slice(0, 500).map((t: Transaction) => ({
          ...t,
          id: String(t.id || generateSafeId('tx')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
          ownerId,
          type: t.type === 'income' ? 'income' : 'expense',
          amountMinor: Math.max(1, Math.round(Number(t.amountMinor) || 100)),
          categoryId: String(t.categoryId || 'cat_other').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
          date: /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : new Date().toISOString().slice(0, 10),
          time: /^\d{2}:\d{2}$/.test(t.time || '') ? t.time : '',
          paymentMethod: (t.paymentMethod as PaymentMethod) || 'Other',
          description: String(t.description || '').slice(0, 300),
          receiptName: String(t.receiptName || '').slice(0, 180),
          hasReceipt: Boolean(t.hasReceipt),
        }));
        const restoredBudgets: Budget[] = Array.isArray(parsed.budgets)
          ? parsed.budgets.slice(0, 50).map((b: Budget) => ({
              ...b,
              id: String(b.id || generateSafeId('budget')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
              ownerId,
              amountMinor: Math.max(0, Math.round(Number(b.amountMinor) || 0)),
            }))
          : [];

        if (mode === 'firebase' && user) {
          setSyncing(true);
          const batch = writeBatch(db);
          for (const c of restoredCats) {
            batch.set(doc(db, 'users', user.uid, 'categories', c.id), {
              id: c.id, ownerId: user.uid, name: c.name, icon: c.icon, color: c.color, isDefault: c.isDefault,
              createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
            });
          }
          for (const t of restoredTx.slice(0, 200)) {
            batch.set(doc(db, 'users', user.uid, 'transactions', t.id), {
              id: t.id, ownerId: user.uid, type: t.type, amountMinor: t.amountMinor, categoryId: t.categoryId,
              date: t.date, time: t.time || '', paymentMethod: t.paymentMethod, description: t.description,
              receiptName: t.receiptName || '', hasReceipt: t.hasReceipt, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
            });
          }
          for (const b of restoredBudgets) {
            batch.set(doc(db, 'users', user.uid, 'budgets', b.id), {
              id: b.id, ownerId: user.uid, scope: b.scope, ...(b.categoryId ? { categoryId: b.categoryId } : {}),
              amountMinor: b.amountMinor, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          setSyncing(false);
        } else {
          setPersonalCategories(restoredCats);
          setPersonalTransactions(restoredTx);
          setPersonalBudgets(restoredBudgets);
        }
        pushToast({ type: 'success', title: 'Backup restored', description: `${restoredTx.length} transactions imported.` });
        return true;
      } catch (err) {
        setSyncing(false);
        pushToast({ type: 'error', title: 'Restore failed', description: extractFriendlyFirestoreMessage(err) });
        return false;
      }
    },
    [mode, user, pushToast]
  );

  const loadSampleDataIntoCloud = useCallback(async (): Promise<boolean> => {
    if (mode !== 'firebase' || !user) return false;
    try {
      setSyncing(true);
      const seed = buildDemoSeedData(user.uid);
      const batch = writeBatch(db);
      for (const tx of seed.transactions.slice(0, 10)) {
        batch.set(doc(db, 'users', user.uid, 'transactions', tx.id), {
          id: tx.id, ownerId: user.uid, type: tx.type, amountMinor: tx.amountMinor, categoryId: tx.categoryId,
          date: tx.date, time: tx.time || '', paymentMethod: tx.paymentMethod, description: tx.description,
          receiptName: '', hasReceipt: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      for (const b of seed.budgets.slice(0, 4)) {
        batch.set(doc(db, 'users', user.uid, 'budgets', b.id), {
          id: b.id, ownerId: user.uid, scope: b.scope, ...(b.categoryId ? { categoryId: b.categoryId } : {}),
          amountMinor: b.amountMinor, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      pushToast({ type: 'success', title: 'Sample entries added', description: '10 sample transactions and 4 budgets saved.' });
      return true;
    } catch (err) {
      pushToast({ type: 'error', title: 'Could not load samples', description: extractFriendlyFirestoreMessage(err) });
      return false;
    } finally {
      setSyncing(false);
    }
  }, [mode, user, pushToast]);

  const openEditTransaction = useCallback((tx: Transaction) => {
    setEditingTransaction(tx);
    setQuickAddType(tx.type);
    setQuickAddOpen(true);
  }, []);

  const clearEditingTransaction = useCallback(() => {
    setEditingTransaction(null);
  }, []);

  const openQuickAdd = useCallback((type: TransactionType = 'expense') => {
    setEditingTransaction(null);
    setQuickAddType(type);
    setQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
    setEditingTransaction(null);
  }, []);

  // Avoid unused lint warning
  void activeFamilyId;

  const value: LedgerContextValue = {
    mode,
    ledgerScope,
    setLedgerScope,
    user,
    profile,
    categories,
    categoriesById,
    transactions,
    budgets,
    loans,
    familyGroup,
    familyMembers,
    familyTransactions,
    familyCategories,
    familyBudgets,
    createFamily,
    joinFamilyByCode,
    renameFamily,
    regenerateInviteCode,
    leaveFamily,
    removeFamilyMember,
    addDemoFamilyMember,
    route,
    setRoute,
    editingTransaction,
    openEditTransaction,
    clearEditingTransaction,
    quickAddOpen,
    openQuickAdd,
    closeQuickAdd,
    quickAddType,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    syncing,
    authLoading,
    authError,
    signInWithGoogle,
    enterDemoMode,
    logout,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
    updateCategory,
    deleteCategory,
    upsertBudget,
    deleteBudget,
    addLoan,
    updateLoan,
    deleteLoan,
    recordLoanEmiPayment,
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
    updateProfile,
    toggleTheme,
    exportBackupJson,
    restoreBackupJson,
    loadSampleDataIntoCloud,
    toasts,
    pushToast,
    dismissToast,
  };

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
}
