import { EarningSourceType, MembershipPlan } from '../types';

export const EARNING_SOURCE_LABELS: Record<EarningSourceType, string> = {
  subscription: 'Subscription Plan',
  membership: 'Membership Plan',
  referral: 'Referral Bonus',
  affiliate: 'Affiliate Income',
  freelance: 'Freelance / Service',
  dividend: 'Rent / Dividend',
  other: 'Other Earning',
};

export const EARNING_SOURCE_COLORS: Record<EarningSourceType, string> = {
  subscription: '#0F766E',
  membership: '#2563EB',
  referral: '#059669',
  affiliate: '#7C3AED',
  freelance: '#D97706',
  dividend: '#0891B2',
  other: '#64748B',
};

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'free',
    name: 'Free Starter',
    tagline: 'Essential daily expense tracking for individuals.',
    monthlyMinor: 0,
    yearlyMinor: 0,
    referralBonusMinor: 5000, // ₹50
    features: [
      'Unlimited expense & income entries',
      '18 built-in categories + custom categories',
      'Daily, monthly, quarterly & yearly reports',
      'Basic budget tracking & receipt attachments',
      'Earn ₹50 per subscribed referral',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Member',
    tagline: 'Complete control with loans, EMIs, and exports.',
    monthlyMinor: 19900, // ₹199
    yearlyMinor: 179900, // ₹1,799
    referralBonusMinor: 15000, // ₹150
    highlighted: true,
    features: [
      'Everything in Free Starter',
      'Unlimited Loans & EMIs with auto calculator',
      'Excel, PDF & CSV financial report exports',
      'Earning & subscription revenue tracker',
      'Earn ₹150 per subscribed referral',
    ],
  },
  {
    id: 'family_plus',
    name: 'Family Plus',
    tagline: 'Shared household ledger for up to 6 members.',
    monthlyMinor: 34900, // ₹349
    yearlyMinor: 319900, // ₹3,199
    referralBonusMinor: 25000, // ₹250
    features: [
      'Everything in Pro Member',
      'Shared Family Connect ledger & invite codes',
      'Combined household budgets & member charts',
      'Shared family loan & EMI tracking',
      'Earn ₹250 per subscribed referral',
    ],
  },
];
