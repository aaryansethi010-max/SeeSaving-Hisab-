/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastStack } from './components/ToastStack';
import { QuickAddModal } from './components/TransactionForm';
import { WelcomeScreen } from './components/WelcomeScreen';
import { LedgerProvider, useLedger } from './context/LedgerContext';
import { AddExpenseView } from './views/AddExpenseView';
import { BudgetManagerView } from './views/BudgetManagerView';
import { CategoriesView } from './views/CategoriesView';
import { CustomReportView } from './views/CustomReportView';
import { DashboardView } from './views/DashboardView';
import { DailyReportView } from './views/DailyReportView';
import { FamilyConnectView } from './views/FamilyConnectView';
import { LoansView } from './views/LoansView';
import { MonthlyReportView } from './views/MonthlyReportView';
import { QuarterlyReportView } from './views/QuarterlyReportView';
import { ReferEarnView } from './views/ReferEarnView';
import { SettingsView } from './views/SettingsView';
import { TransactionsView } from './views/TransactionsView';
import { YearlyReportView } from './views/YearlyReportView';

function HisabBookRouter() {
  const { mode, route } = useLedger();

  if (mode === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <p className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">HisabBook</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Loading your ledger...</p>
        </div>
      </div>
    );
  }

  if (mode === 'welcome') {
    return (
      <>
        <WelcomeScreen />
        <ToastStack />
      </>
    );
  }

  const renderView = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardView />;
      case 'add-expense':
        return <AddExpenseView />;
      case 'transactions':
        return <TransactionsView />;
      case 'categories':
        return <CategoriesView />;
      case 'loans':
        return <LoansView />;
      case 'family':
        return <FamilyConnectView />;
      case 'daily-report':
        return <DailyReportView />;
      case 'monthly-report':
        return <MonthlyReportView />;
      case 'quarterly-report':
        return <QuarterlyReportView />;
      case 'yearly-report':
        return <YearlyReportView />;
      case 'custom-report':
        return <CustomReportView />;
      case 'budgets':
        return <BudgetManagerView />;
      case 'refer-earn':
        return <ReferEarnView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <AppShell>
      {renderView()}
      <QuickAddModal />
      <ToastStack />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerProvider>
        <HisabBookRouter />
      </LedgerProvider>
    </ErrorBoundary>
  );
}
