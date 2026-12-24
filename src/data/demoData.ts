import { buildDefaultCategoriesForOwner, INCOME_CATEGORY_ID } from '../constants/categories';
import { Budget, Category, EarningSource, LoanEmi, ReferralRecord, Transaction } from '../types';
import { calculateEmiMinor, generateReferralCodeForUser, getLocalToday, shiftDateDays } from '../utils/finance';

export function buildDemoSeedData(ownerId = 'demo_user', refDate = new Date()): {
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  loans: LoanEmi[];
} {
  const nowIso = refDate.toISOString();
  const today = getLocalToday(refDate);
  const year = refDate.getFullYear();
  const curMonth = refDate.getMonth() + 1;

  const categories = buildDefaultCategoriesForOwner(ownerId, nowIso);
  const transactions: Transaction[] = [];

  const push = (
    idx: number,
    date: string,
    time: string,
    type: 'expense' | 'income',
    amountRupees: number,
    categoryId: string,
    paymentMethod: Transaction['paymentMethod'],
    description: string
  ) => {
    transactions.push({
      id: `tx_seed_${idx}`,
      ownerId,
      type,
      amountMinor: Math.round(amountRupees * 100),
      categoryId,
      date,
      time,
      paymentMethod,
      description,
      hasReceipt: false,
      createdAt: `${date}T${time}:00.000Z`,
      updatedAt: `${date}T${time}:00.000Z`,
    });
  };

  let idx = 1;
  // Monthly recurring entries across all months up to current month of the active year
  for (let m = 1; m <= curMonth; m++) {
    const mm = String(m).padStart(2, '0');
    const isCurrentMonth = m === curMonth;
    const maxDay = isCurrentMonth ? refDate.getDate() : 26;

    const clampDay = (d: number) => String(Math.min(d, maxDay)).padStart(2, '0');

    push(idx++, `${year}-${mm}-01`, '09:30', 'income', 85000, INCOME_CATEGORY_ID, 'Bank Transfer', 'Monthly salary credit');
    push(idx++, `${year}-${mm}-02`, '11:15', 'expense', 16500, 'cat_rent', 'Bank Transfer', 'Monthly house rent');
    push(idx++, `${year}-${mm}-${clampDay(4)}`, '07:10', 'expense', 1250 + (m % 3) * 120, 'cat_milk', 'UPI', 'Daily milk and curd subscription');
    push(idx++, `${year}-${mm}-${clampDay(5)}`, '18:40', 'expense', 4200 + (m % 4) * 350, 'cat_grocery', 'UPI', 'Supermarket monthly groceries');
    push(idx++, `${year}-${mm}-${clampDay(8)}`, '14:20', 'expense', 1480 + (m % 5) * 190, 'cat_electricity', 'UPI', 'Home electricity bill');
    push(idx++, `${year}-${mm}-${clampDay(10)}`, '19:05', 'expense', 799, 'cat_internet', 'UPI', 'Fiber broadband Wi-Fi bill');
    push(idx++, `${year}-${mm}-${clampDay(11)}`, '10:00', 'expense', 399, 'cat_mobile', 'UPI', 'Mobile recharge pack');
    push(idx++, `${year}-${mm}-${clampDay(13)}`, '17:30', 'expense', 2800 + (m % 3) * 450, 'cat_fuel', 'Credit Card', 'Petrol tank refill');
    push(idx++, `${year}-${mm}-${clampDay(15)}`, '12:15', 'expense', 350, 'cat_water', 'Cash', 'Municipal water bill');

    if (m % 2 === 1 && maxDay >= 16) {
      push(idx++, `${year}-${mm}-${clampDay(16)}`, '09:45', 'expense', 950, 'cat_gas', 'Cash', 'LPG cooking gas cylinder');
    }
    if (maxDay >= 18) {
      push(idx++, `${year}-${mm}-${clampDay(18)}`, '20:30', 'expense', 1150 + (m % 3) * 280, 'cat_food', 'Credit Card', 'Family dinner at restaurant');
    }
    if (maxDay >= 20) {
      push(idx++, `${year}-${mm}-${clampDay(20)}`, '15:10', 'expense', 650 + (m % 2) * 520, 'cat_medical', 'Debit Card', 'Pharmacy medicines & checkup');
    }
    if (m % 3 === 0 && maxDay >= 22) {
      push(idx++, `${year}-${mm}-${clampDay(22)}`, '16:00', 'expense', 3200, 'cat_insurance', 'Bank Transfer', 'Quarterly health insurance premium');
    }
    if (maxDay >= 23) {
      push(idx++, `${year}-${mm}-${clampDay(23)}`, '13:45', 'expense', 1890, 'cat_shopping', 'Credit Card', 'Clothes and household items');
    }
    if (maxDay >= 24) {
      push(idx++, `${year}-${mm}-${clampDay(24)}`, '19:50', 'expense', 680, 'cat_entertainment', 'UPI', 'Movie tickets and snacks');
    }
    if (m % 4 === 0 && maxDay >= 25) {
      push(idx++, `${year}-${mm}-${clampDay(25)}`, '11:30', 'expense', 2100, 'cat_maintenance', 'Cash', 'AC servicing and plumbing');
    }
    if (m % 3 === 1 && maxDay >= 21) {
      push(idx++, `${year}-${mm}-${clampDay(21)}`, '10:30', 'expense', 2400, 'cat_education', 'Bank Transfer', 'Online course and books');
    }
    if (maxDay >= 19) {
      push(idx++, `${year}-${mm}-${clampDay(19)}`, '08:25', 'expense', 540, 'cat_travel', 'UPI', 'Metro and auto commute');
    }
  }

  // Ensure crisp Today & Yesterday entries so Daily Report and Dashboard Today KPI feel alive immediately
  push(idx++, today, '08:15', 'expense', 180, 'cat_milk', 'UPI', 'Fresh milk & paneer');
  push(idx++, today, '12:40', 'expense', 640, 'cat_grocery', 'UPI', 'Vegetables, fruits & bread');
  push(idx++, shiftDateDays(today, -1), '18:20', 'expense', 420, 'cat_food', 'Cash', 'Evening snacks & tea');
  push(idx++, shiftDateDays(today, -2), '16:10', 'expense', 550, 'cat_other', 'Cash', 'Courier and stationery');

  // Budgets intentionally showcasing healthy, 80%+ warning, and overall tracking
  const budgets: Budget[] = [
    { id: 'budget_monthly_overall', ownerId, scope: 'monthly_overall', amountMinor: 4200000, createdAt: nowIso, updatedAt: nowIso },
    { id: 'budget_quarterly_overall', ownerId, scope: 'quarterly_overall', amountMinor: 12500000, createdAt: nowIso, updatedAt: nowIso },
    { id: 'budget_yearly_overall', ownerId, scope: 'yearly_overall', amountMinor: 50000000, createdAt: nowIso, updatedAt: nowIso },
    { id: 'budget_cat_grocery', ownerId, scope: 'category_monthly', categoryId: 'cat_grocery', amountMinor: 500000, createdAt: nowIso, updatedAt: nowIso },
    { id: 'budget_cat_fuel', ownerId, scope: 'category_monthly', categoryId: 'cat_fuel', amountMinor: 320000, createdAt: nowIso, updatedAt: nowIso },
    { id: 'budget_cat_food', ownerId, scope: 'category_monthly', categoryId: 'cat_food', amountMinor: 150000, createdAt: nowIso, updatedAt: nowIso },
  ];

  const homeStartDate = `${year - 1}-${String(curMonth).padStart(2, '0')}-05`;
  const loans: LoanEmi[] = [
    {
      id: 'loan_seed_home',
      ownerId,
      addedByName: 'You',
      name: 'Home Loan',
      lender: 'HDFC Bank',
      loanType: 'home',
      principalMinor: 250000000, // ₹25,00,000
      interestRateAnnual: 8.5,
      tenureMonths: 180,
      emiMinor: calculateEmiMinor(250000000, 8.5, 180),
      paidInstallments: 13,
      startDate: homeStartDate,
      dueDayOfMonth: 5,
      paymentMethod: 'Bank Transfer',
      status: 'active',
      lastPaidDate: `${year}-${String(curMonth).padStart(2, '0')}-05`,
      notes: 'Primary residence housing loan auto-debit',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'loan_seed_car',
      ownerId,
      addedByName: 'You',
      name: 'Car Loan',
      lender: 'SBI',
      loanType: 'car',
      principalMinor: 60000000, // ₹6,00,000
      interestRateAnnual: 9.1,
      tenureMonths: 60,
      emiMinor: calculateEmiMinor(60000000, 9.1, 60),
      paidInstallments: 17,
      startDate: `${year - 1}-08-26`,
      dueDayOfMonth: 26,
      paymentMethod: 'Bank Transfer',
      status: 'active',
      lastPaidDate: `${year}-${String(Math.max(1, curMonth - 1)).padStart(2, '0')}-26`,
      notes: 'Hatchback vehicle loan',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'loan_seed_laptop',
      ownerId,
      addedByName: 'You',
      name: 'Laptop No-Cost EMI',
      lender: 'ICICI Credit Card',
      loanType: 'electronics',
      principalMinor: 7200000, // ₹72,000
      interestRateAnnual: 0,
      tenureMonths: 12,
      emiMinor: calculateEmiMinor(7200000, 0, 12),
      paidInstallments: 9,
      startDate: `${year}-03-28`,
      dueDayOfMonth: 28,
      paymentMethod: 'Credit Card',
      status: 'active',
      lastPaidDate: `${year}-${String(Math.max(1, curMonth - 1)).padStart(2, '0')}-28`,
      notes: '0% interest 12-month card EMI',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // Ensure current month shows a realistic paid EMI expense in demo ledger
  push(idx++, `${year}-${String(curMonth).padStart(2, '0')}-05`, '10:00', 'expense', Math.round(loans[0].emiMinor / 100), 'cat_loan_emi', 'Bank Transfer', 'Home Loan EMI · HDFC Bank');

  return { categories, transactions, budgets, loans };
}

export function buildDemoFamilyData(refDate = new Date()) {
  const nowIso = refDate.toISOString();
  const today = getLocalToday(refDate);
  const year = refDate.getFullYear();
  const curMonth = refDate.getMonth() + 1;
  const mm = String(curMonth).padStart(2, '0');

  const familyGroup = {
    id: 'fam_demo_home',
    name: 'Home Family Ledger',
    ownerId: 'demo_user',
    inviteCode: 'HB-DEMO42',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const members = [
    { uid: 'demo_user', displayName: 'You', email: 'you@family.local', role: 'owner' as const, joinedAt: nowIso },
    { uid: 'fam_priya', displayName: 'Priya', email: 'priya@family.local', role: 'member' as const, joinedAt: nowIso },
    { uid: 'fam_rohan', displayName: 'Rohan', email: 'rohan@family.local', role: 'member' as const, joinedAt: nowIso },
  ];

  const categories = buildDefaultCategoriesForOwner('fam_demo_home', nowIso);

  const clamp = (d: number) => String(Math.min(d, refDate.getDate())).padStart(2, '0');

  const transactions: Transaction[] = [
    {
      id: 'ftx_1', ownerId: 'demo_user', addedByName: 'You', type: 'income', amountMinor: 9500000,
      categoryId: INCOME_CATEGORY_ID, date: `${year}-${mm}-01`, time: '09:30', paymentMethod: 'Bank Transfer',
      description: 'Household salary contribution', hasReceipt: false, createdAt: `${year}-${mm}-01T09:30:00Z`, updatedAt: `${year}-${mm}-01T09:30:00Z`,
    },
    {
      id: 'ftx_2', ownerId: 'fam_priya', addedByName: 'Priya', type: 'income', amountMinor: 6500000,
      categoryId: INCOME_CATEGORY_ID, date: `${year}-${mm}-02`, time: '10:00', paymentMethod: 'Bank Transfer',
      description: 'Salary contribution to family pool', hasReceipt: false, createdAt: `${year}-${mm}-02T10:00:00Z`, updatedAt: `${year}-${mm}-02T10:00:00Z`,
    },
    {
      id: 'ftx_3', ownerId: 'demo_user', addedByName: 'You', type: 'expense', amountMinor: 2200000,
      categoryId: 'cat_rent', date: `${year}-${mm}-${clamp(3)}`, time: '11:15', paymentMethod: 'Bank Transfer',
      description: 'Apartment monthly rent', hasReceipt: false, createdAt: `${year}-${mm}-${clamp(3)}T11:15:00Z`, updatedAt: `${year}-${mm}-${clamp(3)}T11:15:00Z`,
    },
    {
      id: 'ftx_4', ownerId: 'fam_priya', addedByName: 'Priya', type: 'expense', amountMinor: 645000,
      categoryId: 'cat_grocery', date: `${year}-${mm}-${clamp(6)}`, time: '18:10', paymentMethod: 'UPI',
      description: 'Monthly ration & kitchen groceries', hasReceipt: false, createdAt: `${year}-${mm}-${clamp(6)}T18:10:00Z`, updatedAt: `${year}-${mm}-${clamp(6)}T18:10:00Z`,
    },
    {
      id: 'ftx_5', ownerId: 'fam_rohan', addedByName: 'Rohan', type: 'expense', amountMinor: 315000,
      categoryId: 'cat_fuel', date: `${year}-${mm}-${clamp(9)}`, time: '16:40', paymentMethod: 'Credit Card',
      description: 'Car petrol full tank', hasReceipt: false, createdAt: `${year}-${mm}-${clamp(9)}T16:40:00Z`, updatedAt: `${year}-${mm}-${clamp(9)}T16:40:00Z`,
    },
    {
      id: 'ftx_6', ownerId: 'fam_priya', addedByName: 'Priya', type: 'expense', amountMinor: 198000,
      categoryId: 'cat_electricity', date: `${year}-${mm}-${clamp(12)}`, time: '12:00', paymentMethod: 'UPI',
      description: 'Home electricity bill', hasReceipt: false, createdAt: `${year}-${mm}-${clamp(12)}T12:00:00Z`, updatedAt: `${year}-${mm}-${clamp(12)}T12:00:00Z`,
    },
    {
      id: 'ftx_7', ownerId: 'fam_rohan', addedByName: 'Rohan', type: 'expense', amountMinor: 145000,
      categoryId: 'cat_food', date: shiftDateDays(today, -1), time: '20:15', paymentMethod: 'UPI',
      description: 'Family weekend dinner', hasReceipt: false, createdAt: `${shiftDateDays(today, -1)}T20:15:00Z`, updatedAt: `${shiftDateDays(today, -1)}T20:15:00Z`,
    },
    {
      id: 'ftx_8', ownerId: 'fam_priya', addedByName: 'Priya', type: 'expense', amountMinor: 24000,
      categoryId: 'cat_milk', date: today, time: '07:45', paymentMethod: 'UPI',
      description: 'Morning milk & bread', hasReceipt: false, createdAt: `${today}T07:45:00Z`, updatedAt: `${today}T07:45:00Z`,
    },
    {
      id: 'ftx_9', ownerId: 'demo_user', addedByName: 'You', type: 'expense', amountMinor: 92000,
      categoryId: 'cat_medical', date: today, time: '13:20', paymentMethod: 'Debit Card',
      description: 'Pharmacy vitamins & medicines', hasReceipt: false, createdAt: `${today}T13:20:00Z`, updatedAt: `${today}T13:20:00Z`,
    },
  ];

  const budgets: Budget[] = [
    { id: 'fbudget_monthly', ownerId: 'fam_demo_home', scope: 'monthly_overall', amountMinor: 5500000, createdAt: nowIso, updatedAt: nowIso },
    { id: 'fbudget_grocery', ownerId: 'fam_demo_home', scope: 'category_monthly', categoryId: 'cat_grocery', amountMinor: 800000, createdAt: nowIso, updatedAt: nowIso },
  ];

  const loans: LoanEmi[] = [
    {
      id: 'floan_home',
      ownerId: 'demo_user',
      addedByName: 'You',
      name: 'Shared Home Loan',
      lender: 'HDFC Bank',
      loanType: 'home',
      principalMinor: 400000000, // ₹40,00,000
      interestRateAnnual: 8.4,
      tenureMonths: 240,
      emiMinor: calculateEmiMinor(400000000, 8.4, 240),
      paidInstallments: 18,
      startDate: `${year - 1}-07-05`,
      dueDayOfMonth: 5,
      paymentMethod: 'Bank Transfer',
      status: 'active',
      lastPaidDate: `${year}-${mm}-05`,
      notes: 'Joint household home loan',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'floan_suv',
      ownerId: 'fam_priya',
      addedByName: 'Priya',
      name: 'Family SUV Loan',
      lender: 'Axis Bank',
      loanType: 'car',
      principalMinor: 80000000, // ₹8,00,000
      interestRateAnnual: 8.9,
      tenureMonths: 60,
      emiMinor: calculateEmiMinor(80000000, 8.9, 60),
      paidInstallments: 11,
      startDate: `${year}-01-27`,
      dueDayOfMonth: 27,
      paymentMethod: 'Bank Transfer',
      status: 'active',
      lastPaidDate: `${year}-${String(Math.max(1, curMonth - 1)).padStart(2, '0')}-27`,
      notes: 'Shared family car EMI',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return { familyGroup, members, categories, transactions, budgets, loans };
}

export function buildDemoGrowthData(ownerId = 'demo_user', refDate = new Date()): {
  referrals: ReferralRecord[];
  earningSources: EarningSource[];
} {
  const nowIso = refDate.toISOString();
  const today = getLocalToday(refDate);
  const referralCode = generateReferralCodeForUser(ownerId);

  const referrals: ReferralRecord[] = [
    {
      id: 'ref_seed_1',
      ownerId,
      friendName: 'Ananya Verma',
      contactNote: 'College friend · Pro yearly',
      referralCode,
      status: 'subscribed',
      rewardMinor: 15000, // ₹150
      date: shiftDateDays(today, -14),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ref_seed_2',
      ownerId,
      friendName: 'Vikram Patel',
      contactNote: 'Office colleague · Installed app',
      referralCode,
      status: 'joined',
      rewardMinor: 15000, // ₹150 pending
      date: shiftDateDays(today, -5),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ref_seed_3',
      ownerId,
      friendName: 'Neha Kulkarni',
      contactNote: 'WhatsApp invite sent',
      referralCode,
      status: 'invited',
      rewardMinor: 15000, // ₹150 pending
      date: shiftDateDays(today, -1),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const earningSources: EarningSource[] = [
    {
      id: 'earn_seed_1',
      ownerId,
      title: 'Pro Member Subscriptions (12 users)',
      sourceType: 'subscription',
      amountMinor: 238800, // ₹2,388
      frequency: 'monthly',
      date: shiftDateDays(today, -10),
      notes: 'Monthly recurring subscription plans at ₹199/user',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'earn_seed_2',
      ownerId,
      title: 'Family Plus Annual Membership',
      sourceType: 'membership',
      amountMinor: 319900, // ₹3,199
      frequency: 'yearly',
      date: shiftDateDays(today, -18),
      notes: 'Annual household membership package',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'earn_seed_3',
      ownerId,
      title: 'Referral Reward · Ananya Verma',
      sourceType: 'referral',
      amountMinor: 15000, // ₹150
      frequency: 'one_time',
      date: shiftDateDays(today, -14),
      notes: 'Subscribed referral bonus',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'earn_seed_4',
      ownerId,
      title: 'Partner Affiliate Payout',
      sourceType: 'affiliate',
      amountMinor: 85000, // ₹850
      frequency: 'monthly',
      date: shiftDateDays(today, -3),
      notes: 'Commission from recommended finance tools',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return { referrals, earningSources };
}

