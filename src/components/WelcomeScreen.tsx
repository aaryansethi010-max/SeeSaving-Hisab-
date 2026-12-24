import { BarChart3, CalendarRange, Lock, Moon, ShieldCheck, Sun, Wallet } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';

export function WelcomeScreen() {
  const { signInWithGoogle, enterDemoMode, authLoading, authError, profile, toggleTheme } = useLedger();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          HisabBook
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={profile.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {profile.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={enterDemoMode}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Try Demo
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 md:py-16 grid lg:grid-cols-12 gap-12 items-center">
        <section className="lg:col-span-7">
          <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
            Personal Expense Manager · INR & Multi-Currency
          </p>
          <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] [text-wrap:balance]">
            Track every rupee with clarity and precision
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
            Record daily household and personal expenses, organize spending across 18 ready categories, set monthly or yearly budgets with early alerts, and export clean PDF, Excel, or CSV reports.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={authLoading}
              className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Lock className="h-4 w-4" />
              {authLoading ? 'Connecting...' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={authLoading}
              className="inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {authLoading ? 'Connecting...' : 'Sign up with Google'}
            </button>
            <button
              type="button"
              onClick={enterDemoMode}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Explore with sample data
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Google creates your account the first time you continue; existing accounts will sign in.
          </p>

          {authError && (
            <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
              {authError}
            </p>
          )}

          <div className="mt-10 grid sm:grid-cols-3 gap-6 pt-8 border-t border-slate-200 dark:border-slate-800">
            <div>
              <CalendarRange className="h-5 w-5 text-teal-700 dark:text-teal-400 mb-2" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Exact Date Reports</h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Daily, monthly, Q1–Q4 quarterly, yearly, and custom date ranges.
              </p>
            </div>
            <div>
              <BarChart3 className="h-5 w-5 text-teal-700 dark:text-teal-400 mb-2" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Interactive Charts</h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Live category breakdown, daily bars, monthly comparisons, and yearly trends.
              </p>
            </div>
            <div>
              <ShieldCheck className="h-5 w-5 text-teal-700 dark:text-teal-400 mb-2" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Private Cloud Sync</h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Integer minor-unit math and per-user isolated storage for accurate books.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Sample Monthly Snapshot</p>
                <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">₹34,628</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
                <Wallet className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {[
                { name: 'House Rent', meta: 'Bank Transfer · 02-12-2026', amount: '₹16,500' },
                { name: 'Grocery / Groceries', meta: 'UPI · 05-12-2026', amount: '₹4,550' },
                { name: 'Petrol / Diesel / Fuel', meta: 'Credit Card · 13-12-2026', amount: '₹3,250' },
                { name: 'Electricity Bill', meta: 'UPI · 08-12-2026', amount: '₹1,670' },
                { name: 'Milk & Dairy', meta: 'UPI · 04-12-2026', amount: '₹1,370' },
              ].map((row) => (
                <div key={row.name} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{row.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{row.meta}</p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-red-600 dark:text-red-400 shrink-0">
                    -{row.amount}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-slate-600 dark:text-slate-400">Monthly Budget Usage</span>
                <span className="font-mono tabular-nums font-medium text-amber-700 dark:text-amber-400">82.4% · Approaching limit</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-amber-500" style={{ width: '82.4%' }} />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-5 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>HisabBook · Personal Expense Manager</span>
        <span>Private accounts · DD-MM-YYYY format · PDF, Excel & CSV export</span>
      </footer>
    </div>
  );
}
