import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CalendarDays,
  CalendarRange,
  FolderKanban,
  Gift,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  PieChart,
  Plus,
  Settings,
  Sun,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { NavRoute } from '../types';
import { computeAllBudgetStatuses, getLocalToday, parseDateParts } from '../utils/finance';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  id: NavRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'main' | 'reports' | 'manage';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, group: 'main' },
  { id: 'add-expense', label: 'Add Expense', shortLabel: 'Add', icon: Plus, group: 'main' },
  { id: 'transactions', label: 'All Transactions', shortLabel: 'History', icon: ListOrdered, group: 'main' },
  { id: 'categories', label: 'Categories', shortLabel: 'Categories', icon: FolderKanban, group: 'main' },
  { id: 'loans', label: 'Loans & EMIs', shortLabel: 'Loans', icon: Landmark, group: 'main' },
  { id: 'family', label: 'Family Connect', shortLabel: 'Family', icon: Users, group: 'main' },
  { id: 'daily-report', label: 'Daily Report', shortLabel: 'Daily', icon: CalendarDays, group: 'reports' },
  { id: 'monthly-report', label: 'Monthly Report', shortLabel: 'Monthly', icon: Calendar, group: 'reports' },
  { id: 'quarterly-report', label: 'Quarterly Report', shortLabel: 'Quarterly', icon: PieChart, group: 'reports' },
  { id: 'yearly-report', label: 'Yearly Report', shortLabel: 'Yearly', icon: BarChart3, group: 'reports' },
  { id: 'custom-report', label: 'Custom Reports', shortLabel: 'Custom', icon: CalendarRange, group: 'reports' },
  { id: 'budgets', label: 'Budget Manager', shortLabel: 'Budgets', icon: Target, group: 'manage' },
  { id: 'refer-earn', label: 'Refer & Earn', shortLabel: 'Refer', icon: Gift, group: 'manage' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, group: 'manage' },
];

const ROUTE_TITLES: Record<NavRoute, string> = {
  dashboard: 'Dashboard',
  'add-expense': 'Add Expense',
  transactions: 'All Transactions',
  categories: 'Categories',
  loans: 'Loans & EMIs',
  family: 'Family Connect',
  'daily-report': 'Daily Report',
  'monthly-report': 'Monthly Report',
  'quarterly-report': 'Quarterly Report',
  'yearly-report': 'Yearly Report',
  'custom-report': 'Custom Reports',
  budgets: 'Budget Manager',
  'refer-earn': 'Refer & Earn',
  settings: 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    ledgerScope,
    setLedgerScope,
    familyGroup,
    profile,
    mode,
    toggleTheme,
    openQuickAdd,
    logout,
    signInWithGoogle,
    budgets,
    transactions,
    categoriesById,
  } = useLedger();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Unified alert count across monthly, quarterly, yearly, and category budgets (>= 80% used)
  const budgetAlertCount = useMemo(() => {
    const today = getLocalToday();
    const parts = parseDateParts(today);
    if (!parts) return 0;
    return computeAllBudgetStatuses(budgets, transactions, parts.year, parts.month, categoriesById).filter(
      (s) => s.level === 'warning' || s.level === 'exceeded'
    ).length;
  }, [budgets, transactions, categoriesById]);

  const navigate = (next: NavRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
  };

  const renderGroup = (group: NavItem['group'], heading?: string) => (
    <div key={group} className={heading ? 'mt-5' : ''}>
      {heading && (
        <p className="px-3 mb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
          {heading}
        </p>
      )}
      <div className="space-y-0.5">
        {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-700 dark:text-teal-400' : ''}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'budgets' && budgetAlertCount > 0 && (
                <span
                  aria-label={`${budgetAlertCount} budget alerts`}
                  className="text-xs font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400"
                >
                  {budgetAlertCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen no-print">
        <div className="px-5 h-16 flex items-center border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            HisabBook
          </button>
        </div>

        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium" role="group" aria-label="Switch ledger">
            <button
              type="button"
              onClick={() => setLedgerScope('personal')}
              className={`rounded-md py-1.5 transition-colors whitespace-nowrap ${
                ledgerScope === 'personal'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Personal
            </button>
            <button
              type="button"
              onClick={() => setLedgerScope('family')}
              className={`rounded-md py-1.5 transition-colors whitespace-nowrap ${
                ledgerScope === 'family'
                  ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Family
            </button>
          </div>
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto custom-scrollbar px-3 py-3">
          {renderGroup('main')}
          {renderGroup('reports', 'Reports')}
          {renderGroup('manage', 'Plan & Account')}
        </nav>

        <div className="border-t border-slate-100 dark:border-slate-800/80 p-3 shrink-0">
          <div className="px-2 pb-2.5">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{profile.displayName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {mode === 'firebase' ? profile.email : 'Demo Workspace · Local'}
            </p>
          </div>
          <PWAInstallButton variant="sidebar" />
          {mode === 'demo' ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full mb-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors"
            >
              Sign in for Cloud Sync
            </button>
          ) : null}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            {mode === 'firebase' ? 'Sign out' : 'Exit demo'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 -ml-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base lg:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {ROUTE_TITLES[route]}
              {ledgerScope === 'family' && familyGroup && route !== 'family' && (
                <span className="hidden sm:inline ml-2 text-xs font-medium text-teal-700 dark:text-teal-400">
                  · {familyGroup.name}
                </span>
              )}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={profile.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {profile.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd('expense')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 sm:px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Expense</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-5 lg:px-8 lg:py-7 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full shadow-xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">HisabBook</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-3 pt-3 pb-1 shrink-0">
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium" role="group" aria-label="Switch ledger">
                <button
                  type="button"
                  onClick={() => setLedgerScope('personal')}
                  className={`rounded-md py-1.5 transition-colors whitespace-nowrap ${
                    ledgerScope === 'personal'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Personal
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerScope('family')}
                  className={`rounded-md py-1.5 transition-colors whitespace-nowrap ${
                    ledgerScope === 'family'
                      ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Family
                </button>
              </div>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-3 py-3">
              {renderGroup('main')}
              {renderGroup('reports', 'Reports')}
              {renderGroup('manage', 'Plan & Account')}
            </nav>
            <div className="border-t border-slate-100 dark:border-slate-800 p-3">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                {mode === 'firebase' ? 'Sign out' : 'Exit demo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (compact <= 64px to stay under 15% cap with header) */}
      <nav
        aria-label="Quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur grid grid-cols-5 no-print"
      >
        {[
          { id: 'dashboard' as NavRoute, label: 'Home', icon: LayoutDashboard },
          { id: 'transactions' as NavRoute, label: 'History', icon: ListOrdered },
          { id: 'add-expense' as NavRoute, label: 'Add', icon: Plus, isAdd: true },
          { id: 'monthly-report' as NavRoute, label: 'Reports', icon: BarChart3 },
          { id: 'budgets' as NavRoute, label: 'Budgets', icon: Target },
        ].map((item) => {
          const Icon = item.icon;
          const active =
            item.id === 'monthly-report'
              ? ['daily-report', 'monthly-report', 'quarterly-report', 'yearly-report', 'custom-report'].includes(route)
              : route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => (item.isAdd ? openQuickAdd('expense') : navigate(item.id))}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                item.isAdd
                  ? 'text-teal-700 dark:text-teal-400'
                  : active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.isAdd ? (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-white">
                  <Icon className="h-4 w-4" />
                </span>
              ) : (
                <Icon className="h-5 w-5" />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <OfflineIndicator />
    </div>
  );
}
