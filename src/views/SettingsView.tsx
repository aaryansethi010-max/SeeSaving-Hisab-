import React, { useRef, useState } from 'react';
import { Database, Download, LogOut, Moon, Sun, Upload } from 'lucide-react';
import { ReportExportBar } from '../components/ReportExportBar';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { CURRENCY_META } from '../constants/categories';
import { useLedger } from '../context/LedgerContext';
import { CurrencyCode, DateFormatOption } from '../types';
import { computeCategoryBreakdown, computePaymentBreakdown, sumExpenseMinor, sumIncomeMinor } from '../utils/finance';

export function SettingsView() {
  const {
    profile,
    mode,
    updateProfile,
    toggleTheme,
    exportBackupJson,
    restoreBackupJson,
    loadSampleDataIntoCloud,
    signInWithGoogle,
    logout,
    transactions,
    categories,
    categoriesById,
    pushToast,
  } = useLedger();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(profile.dateFormat);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateProfile({ displayName, currency, dateFormat });
    setSaving(false);
  };

  const handleBackupDownload = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hisabbook-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    pushToast({ type: 'success', title: 'Backup downloaded', description: 'Keep this JSON file safe for restore.' });
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await restoreBackupJson(text);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile & Preferences */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Profile & Preferences</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 mb-5">
          {mode === 'firebase' ? `Signed in as ${profile.email}` : 'Using Demo Workspace (saved in this browser).'}
        </p>

        <form onSubmit={handleSavePreferences} className="space-y-4">
          <div>
            <label htmlFor="settings-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              id="settings-name"
              type="text"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-currency" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Currency
              </label>
              <select
                id="settings-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="settings-date-format" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Date Format
              </label>
              <select
                id="settings-date-format"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              >
                <option value="DD-MM-YYYY">DD-MM-YYYY (Indian)</option>
                <option value="MM-DD-YYYY">MM-DD-YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Appearance</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Currently using {profile.theme === 'dark' ? 'Dark' : 'Light'} mode.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          {profile.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {profile.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        </button>
      </section>

      {/* Backup, Restore & Export */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Export, Backup & Restore</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Download your complete ledger as CSV, Excel, PDF, or a restorable JSON backup file.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Export full transaction history</span>
          <ReportExportBar
            getDataset={() => ({
              title: 'HisabBook Complete Ledger',
              subtitle: `${transactions.length} transactions`,
              currency: profile.currency,
              dateFormat: profile.dateFormat,
              totalExpenseMinor: sumExpenseMinor(transactions),
              totalIncomeMinor: sumIncomeMinor(transactions),
              transactions: [...transactions].sort((a, b) => b.date.localeCompare(a.date)),
              categoryBreakdown: computeCategoryBreakdown(transactions, categories),
              paymentBreakdown: computePaymentBreakdown(transactions),
              categoriesById,
            })}
          />
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Download JSON Backup
          </button>

          <input ref={fileInputRef} type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Upload className="h-4 w-4" />
            Restore from Backup
          </button>

          {mode === 'firebase' && transactions.length === 0 && (
            <button
              type="button"
              onClick={loadSampleDataIntoCloud}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 px-4 py-2 text-sm font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950"
            >
              <Database className="h-4 w-4" />
              Add 10 Sample Entries
            </button>
          )}
        </div>
      </section>

      {/* Install App */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Install App (Android & iOS)</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Install HisabBook directly to your phone or desktop home screen with offline access, or package your published link as an Android APK via PWABuilder.
          </p>
        </div>
        <PWAInstallButton variant="settings" />
      </section>

      {/* Account Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Account & Sync</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {mode === 'firebase'
              ? 'Your financial records are privately stored in Firebase Firestore under your Google account.'
              : 'Sign in with Google to securely sync and back up your records across devices.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {mode === 'demo' && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              Sign in with Google
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            {mode === 'firebase' ? 'Sign out' : 'Exit Demo'}
          </button>
        </div>
      </section>
    </div>
  );
}
