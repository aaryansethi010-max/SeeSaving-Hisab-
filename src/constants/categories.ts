import { Category, CurrencyCode, PaymentMethod } from '../types';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
  'Other',
];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; locale: string; label: string }> = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'Indian Rupee (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'US Dollar ($)' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'Euro (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'British Pound (£)' },
  AED: { symbol: 'AED ', locale: 'en-AE', label: 'UAE Dirham (AED)' },
};

export const CATEGORY_ICON_OPTIONS = [
  'ShoppingBasket',
  'Milk',
  'Fuel',
  'Zap',
  'Droplets',
  'Smartphone',
  'Wifi',
  'Home',
  'Flame',
  'HeartPulse',
  'ShoppingBag',
  'Car',
  'GraduationCap',
  'Film',
  'UtensilsCrossed',
  'Wrench',
  'ShieldCheck',
  'Tag',
  'Briefcase',
  'Gift',
  'Plane',
  'Dumbbell',
  'Coffee',
  'Baby',
  'Landmark',
  'CreditCard',
  'Percent',
] as const;

export const CATEGORY_COLOR_OPTIONS = [
  '#0F766E', // Teal
  '#2563EB', // Blue
  '#D97706', // Amber
  '#DC2626', // Red
  '#7C3AED', // Violet
  '#059669', // Emerald
  '#EA580C', // Orange
  '#0891B2', // Cyan
  '#4F46E5', // Indigo
  '#BE123C', // Rose
  '#475569', // Slate
  '#65A30D', // Lime
] as const;

export interface DefaultCategorySeed {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  { id: 'cat_grocery', name: 'Grocery / Groceries', icon: 'ShoppingBasket', color: '#2563EB' },
  { id: 'cat_milk', name: 'Milk & Dairy', icon: 'Milk', color: '#0891B2' },
  { id: 'cat_fuel', name: 'Petrol / Diesel / Fuel', icon: 'Fuel', color: '#EA580C' },
  { id: 'cat_electricity', name: 'Electricity Bill', icon: 'Zap', color: '#D97706' },
  { id: 'cat_water', name: 'Water Bill', icon: 'Droplets', color: '#0284C7' },
  { id: 'cat_mobile', name: 'Mobile Recharge & Phone Bill', icon: 'Smartphone', color: '#4F46E5' },
  { id: 'cat_internet', name: 'Internet & Wi-Fi Bill', icon: 'Wifi', color: '#6366F1' },
  { id: 'cat_rent', name: 'House Rent', icon: 'Home', color: '#0F766E' },
  { id: 'cat_loan_emi', name: 'Loan & EMI', icon: 'Landmark', color: '#B91C1C' },
  { id: 'cat_gas', name: 'Gas Cylinder', icon: 'Flame', color: '#DC2626' },
  { id: 'cat_medical', name: 'Medical & Healthcare', icon: 'HeartPulse', color: '#BE123C' },
  { id: 'cat_shopping', name: 'Shopping', icon: 'ShoppingBag', color: '#DB2777' },
  { id: 'cat_travel', name: 'Travel & Transportation', icon: 'Car', color: '#0D9488' },
  { id: 'cat_education', name: 'Education', icon: 'GraduationCap', color: '#4338CA' },
  { id: 'cat_entertainment', name: 'Entertainment', icon: 'Film', color: '#9333EA' },
  { id: 'cat_food', name: 'Food & Restaurant', icon: 'UtensilsCrossed', color: '#C2410C' },
  { id: 'cat_maintenance', name: 'Maintenance & Repairs', icon: 'Wrench', color: '#475569' },
  { id: 'cat_insurance', name: 'Insurance', icon: 'ShieldCheck', color: '#7C3AED' },
  { id: 'cat_other', name: 'Other Expenses', icon: 'Tag', color: '#64748B' },
];

export const INCOME_CATEGORY_ID = 'cat_income';

export const INCOME_CATEGORY: DefaultCategorySeed = {
  id: INCOME_CATEGORY_ID,
  name: 'Income / Salary',
  icon: 'Briefcase',
  color: '#16A34A',
};

export function buildDefaultCategoriesForOwner(ownerId: string, nowIso = new Date().toISOString()): Category[] {
  return DEFAULT_CATEGORIES.map((seed) => ({
    ...seed,
    ownerId,
    isDefault: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export const QUARTER_DEFINITIONS = [
  { quarter: 1 as const, label: 'Q1', rangeLabel: 'January – March', months: [1, 2, 3] },
  { quarter: 2 as const, label: 'Q2', rangeLabel: 'April – June', months: [4, 5, 6] },
  { quarter: 3 as const, label: 'Q3', rangeLabel: 'July – September', months: [7, 8, 9] },
  { quarter: 4 as const, label: 'Q4', rangeLabel: 'October – December', months: [10, 11, 12] },
] as const;
