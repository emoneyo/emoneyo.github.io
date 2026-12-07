import { AvatarFrameType, User } from '../types';

export type PlanCardKey =
  | 'normal_10'
  | 'normal_50'
  | 'normal_100'
  | 'fast_100'
  | 'fast_500'
  | 'fast_1000'
  | 'official';

export interface IdCardPlanTheme {
  key: PlanCardKey;
  planId: string;
  tierCode: string;
  tierLabelHi: string;
  tierSubtitle: string;
  priceLabel: string;
  price: number;
  categoryLabel: string;
  defaultFrame: AvatarFrameType;
  frontBgClass: string;
  backBgClass: string;
  borderClass: string;
  backBorderClass: string;
  accentStripClass: string;
  tierBadgeClass: string;
  idTextClass: string;
  planTextClass: string;
  qrLabelClass: string;
  avatarBadgeClass: string;
  glowClass: string;
  chipButtonActiveClass: string;
  // High-resolution PNG Canvas download colors
  canvas: {
    bgStops: [string, string, string];
    headerStops: [string, string];
    borderHex: string;
    accentHex: string;
    idHex: string;
    planHex: string;
    footerHex: string;
    badgeBgHex: string;
    badgeTextHex: string;
  };
}

export const ID_CARD_PLAN_THEMES: Record<PlanCardKey, IdCardPlanTheme> = {
  normal_10: {
    key: 'normal_10',
    planId: 'normal_10',
    tierCode: 'STARTER',
    tierLabelHi: 'स्टार्टर कार्ड',
    tierSubtitle: 'Normal Starter Plan',
    priceLabel: '₹10',
    price: 10,
    categoryLabel: 'NORMAL INCOME',
    defaultFrame: 'elemental_ice',
    frontBgClass: 'bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950',
    backBgClass: 'bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950',
    borderClass: 'border-sky-400/80',
    backBorderClass: 'border-sky-400/70',
    accentStripClass: 'from-sky-400 via-cyan-300 to-sky-500',
    tierBadgeClass: 'bg-sky-400/20 text-sky-200 border border-sky-300/60',
    idTextClass: 'text-sky-300',
    planTextClass: 'text-sky-200',
    qrLabelClass: 'text-sky-300',
    avatarBadgeClass: 'bg-sky-400 text-slate-950',
    glowClass: 'bg-sky-400/20',
    chipButtonActiveClass: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    canvas: {
      bgStops: ['#0f172a', '#1e293b', '#0c4a6e'],
      headerStops: ['#0284c7', '#0369a1'],
      borderHex: '#38bdf8',
      accentHex: '#7dd3fc',
      idHex: '#38bdf8',
      planHex: '#bae6fd',
      footerHex: '#0b1324',
      badgeBgHex: '#38bdf8',
      badgeTextHex: '#0f172a',
    },
  },
  normal_50: {
    key: 'normal_50',
    planId: 'normal_50',
    tierCode: 'GROWTH',
    tierLabelHi: 'ग्रोथ कार्ड',
    tierSubtitle: 'Normal Growth Plan',
    priceLabel: '₹50',
    price: 50,
    categoryLabel: 'NORMAL INCOME',
    defaultFrame: 'jade_dragon',
    frontBgClass: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-950',
    backBgClass: 'bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-950',
    borderClass: 'border-emerald-400/85',
    backBorderClass: 'border-teal-400/75',
    accentStripClass: 'from-emerald-400 via-teal-300 to-emerald-500',
    tierBadgeClass: 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/60',
    idTextClass: 'text-emerald-300',
    planTextClass: 'text-teal-200',
    qrLabelClass: 'text-emerald-300',
    avatarBadgeClass: 'bg-emerald-400 text-slate-950',
    glowClass: 'bg-emerald-400/20',
    chipButtonActiveClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    canvas: {
      bgStops: ['#022c22', '#115e59', '#0f172a'],
      headerStops: ['#047857', '#0f766e'],
      borderHex: '#34d399',
      accentHex: '#6ee7b7',
      idHex: '#34d399',
      planHex: '#a7f3d0',
      footerHex: '#031e18',
      badgeBgHex: '#34d399',
      badgeTextHex: '#022c22',
    },
  },
  normal_100: {
    key: 'normal_100',
    planId: 'normal_100',
    tierCode: 'PRO',
    tierLabelHi: 'प्रो सफायर कार्ड',
    tierSubtitle: 'Normal Pro Plan',
    priceLabel: '₹100',
    price: 100,
    categoryLabel: 'NORMAL PRO • 55%',
    defaultFrame: 'sapphire_thunder',
    frontBgClass: 'bg-gradient-to-br from-blue-950 via-indigo-900 to-slate-950',
    backBgClass: 'bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950',
    borderClass: 'border-blue-400',
    backBorderClass: 'border-indigo-400',
    accentStripClass: 'from-blue-400 via-indigo-300 to-amber-300',
    tierBadgeClass: 'bg-blue-400/25 text-blue-100 border border-blue-300/70',
    idTextClass: 'text-amber-300',
    planTextClass: 'text-blue-200',
    qrLabelClass: 'text-blue-200',
    avatarBadgeClass: 'bg-blue-400 text-slate-950',
    glowClass: 'bg-blue-500/25',
    chipButtonActiveClass: 'bg-blue-700 text-white border-blue-700 shadow-sm',
    canvas: {
      bgStops: ['#0f172a', '#1e3a8a', '#1e1b4b'],
      headerStops: ['#1d4ed8', '#3730a3'],
      borderHex: '#60a5fa',
      accentHex: '#fde68a',
      idHex: '#fcd34d',
      planHex: '#bfdbfe',
      footerHex: '#0b1533',
      badgeBgHex: '#60a5fa',
      badgeTextHex: '#0f172a',
    },
  },
  fast_100: {
    key: 'fast_100',
    planId: 'fast_100',
    tierCode: 'SILVER',
    tierLabelHi: 'सिल्वर कार्ड',
    tierSubtitle: 'Fast Income Silver',
    priceLabel: '₹100',
    price: 100,
    categoryLabel: 'FAST INCOME • 3 LVL',
    defaultFrame: 'holographic_3d',
    frontBgClass: 'bg-gradient-to-br from-zinc-900 via-slate-700 to-zinc-950',
    backBgClass: 'bg-gradient-to-br from-zinc-950 via-slate-800 to-zinc-900',
    borderClass: 'border-slate-300',
    backBorderClass: 'border-zinc-300',
    accentStripClass: 'from-slate-200 via-white to-slate-400',
    tierBadgeClass: 'bg-white/15 text-slate-100 border border-slate-200/70',
    idTextClass: 'text-slate-100',
    planTextClass: 'text-slate-200',
    qrLabelClass: 'text-slate-200',
    avatarBadgeClass: 'bg-slate-200 text-slate-950',
    glowClass: 'bg-white/15',
    chipButtonActiveClass: 'bg-slate-700 text-white border-slate-700 shadow-sm',
    canvas: {
      bgStops: ['#18181b', '#475569', '#09090b'],
      headerStops: ['#334155', '#64748b'],
      borderHex: '#e2e8f0',
      accentHex: '#f8fafc',
      idHex: '#f1f5f9',
      planHex: '#e2e8f0',
      footerHex: '#111827',
      badgeBgHex: '#e2e8f0',
      badgeTextHex: '#0f172a',
    },
  },
  fast_500: {
    key: 'fast_500',
    planId: 'fast_500',
    tierCode: 'GOLD',
    tierLabelHi: '24K गोल्ड कार्ड',
    tierSubtitle: 'Fast Income Gold',
    priceLabel: '₹500',
    price: 500,
    categoryLabel: 'FAST VIP • 3 LVL',
    defaultFrame: 'royal_gold_wings',
    frontBgClass: 'bg-gradient-to-br from-stone-950 via-amber-900 to-stone-950',
    backBgClass: 'bg-gradient-to-br from-stone-950 via-yellow-950 to-stone-900',
    borderClass: 'border-amber-400',
    backBorderClass: 'border-amber-300',
    accentStripClass: 'from-amber-300 via-yellow-200 to-amber-500',
    tierBadgeClass: 'bg-amber-400/25 text-amber-200 border border-amber-300/80',
    idTextClass: 'text-amber-300',
    planTextClass: 'text-yellow-200',
    qrLabelClass: 'text-amber-300',
    avatarBadgeClass: 'bg-amber-400 text-stone-950',
    glowClass: 'bg-amber-400/25',
    chipButtonActiveClass: 'bg-amber-600 text-white border-amber-600 shadow-sm',
    canvas: {
      bgStops: ['#1c1917', '#78350f', '#0c0a09'],
      headerStops: ['#92400e', '#b45309'],
      borderHex: '#fbbf24',
      accentHex: '#fef08a',
      idHex: '#fcd34d',
      planHex: '#fde68a',
      footerHex: '#14110f',
      badgeBgHex: '#fbbf24',
      badgeTextHex: '#1c1917',
    },
  },
  fast_1000: {
    key: 'fast_1000',
    planId: 'fast_1000',
    tierCode: 'PLATINUM',
    tierLabelHi: 'प्लैटिनम VIP कार्ड',
    tierSubtitle: 'Fast Income Platinum',
    priceLabel: '₹1000',
    price: 1000,
    categoryLabel: 'IMPERIAL • 3 LVL',
    defaultFrame: 'rainbow_vortex',
    frontBgClass: 'bg-gradient-to-br from-indigo-950 via-purple-900 to-slate-950',
    backBgClass: 'bg-gradient-to-br from-slate-950 via-purple-950 to-indigo-950',
    borderClass: 'border-fuchsia-300/90',
    backBorderClass: 'border-purple-300/85',
    accentStripClass: 'from-fuchsia-300 via-amber-200 to-violet-400',
    tierBadgeClass: 'bg-fuchsia-400/25 text-fuchsia-100 border border-fuchsia-300/75',
    idTextClass: 'text-amber-200',
    planTextClass: 'text-fuchsia-200',
    qrLabelClass: 'text-fuchsia-200',
    avatarBadgeClass: 'bg-gradient-to-r from-fuchsia-300 to-amber-300 text-slate-950',
    glowClass: 'bg-fuchsia-400/25',
    chipButtonActiveClass: 'bg-purple-700 text-white border-purple-700 shadow-sm',
    canvas: {
      bgStops: ['#1e1b4b', '#581c87', '#0f172a'],
      headerStops: ['#6d28d9', '#86198f'],
      borderHex: '#e879f9',
      accentHex: '#fde68a',
      idHex: '#fde68a',
      planHex: '#f5d0fe',
      footerHex: '#130d2e',
      badgeBgHex: '#e879f9',
      badgeTextHex: '#1e1b4b',
    },
  },
  official: {
    key: 'official',
    planId: 'official',
    tierCode: 'OFFICIAL HQ',
    tierLabelHi: 'हेड ऑफिस कार्ड',
    tierSubtitle: 'EmoneyO Head Office',
    priceLabel: 'HQ',
    price: 1000,
    categoryLabel: 'VERIFIED PLATFORM HQ',
    defaultFrame: 'royal_gold_wings',
    frontBgClass: 'bg-gradient-to-br from-slate-950 via-blue-950 to-amber-950',
    backBgClass: 'bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950',
    borderClass: 'border-amber-400',
    backBorderClass: 'border-amber-400',
    accentStripClass: 'from-amber-400 via-yellow-200 to-orange-500',
    tierBadgeClass: 'bg-amber-400 text-slate-950 border border-yellow-200',
    idTextClass: 'text-amber-300',
    planTextClass: 'text-amber-200',
    qrLabelClass: 'text-amber-300',
    avatarBadgeClass: 'bg-amber-400 text-slate-950',
    glowClass: 'bg-amber-500/20',
    chipButtonActiveClass: 'bg-slate-900 text-amber-300 border-amber-400 shadow-sm',
    canvas: {
      bgStops: ['#020617', '#172554', '#451a03'],
      headerStops: ['#1e3a8a', '#92400e'],
      borderHex: '#f59e0b',
      accentHex: '#fde68a',
      idHex: '#fcd34d',
      planHex: '#fde68a',
      footerHex: '#090d1a',
      badgeBgHex: '#f59e0b',
      badgeTextHex: '#0f172a',
    },
  },
};

export const PUBLIC_PLAN_THEME_LIST: IdCardPlanTheme[] = [
  ID_CARD_PLAN_THEMES.normal_10,
  ID_CARD_PLAN_THEMES.normal_50,
  ID_CARD_PLAN_THEMES.normal_100,
  ID_CARD_PLAN_THEMES.fast_100,
  ID_CARD_PLAN_THEMES.fast_500,
  ID_CARD_PLAN_THEMES.fast_1000,
];

export function getIdCardPlanTheme(input?: Partial<Pick<User, 'memberId' | 'planId' | 'planName' | 'planAmount'>> | null): IdCardPlanTheme {
  if (!input) return ID_CARD_PLAN_THEMES.normal_10;

  const memberId = String(input.memberId || '').trim().toUpperCase();
  const planId = String(input.planId || '').trim().toLowerCase();
  const planName = String(input.planName || '').trim().toLowerCase();
  const amount = Number(input.planAmount || 0);

  if (memberId === 'EMO10ADMIN01' || planId === 'official' || planName.includes('official') || planName.includes('head office')) {
    return ID_CARD_PLAN_THEMES.official;
  }

  if (planId === 'fast_1000' || planName.includes('platinum') || amount >= 1000) {
    return ID_CARD_PLAN_THEMES.fast_1000;
  }
  if (planId === 'fast_500' || planName.includes('gold') || amount >= 500) {
    return ID_CARD_PLAN_THEMES.fast_500;
  }
  if (planId === 'fast_100' || planName.includes('silver') || (planName.includes('fast') && amount === 100)) {
    return ID_CARD_PLAN_THEMES.fast_100;
  }
  if (planId === 'normal_100' || planName.includes('pro') || amount >= 100) {
    return ID_CARD_PLAN_THEMES.normal_100;
  }
  if (planId === 'normal_50' || planName.includes('growth') || amount >= 50) {
    return ID_CARD_PLAN_THEMES.normal_50;
  }
  return ID_CARD_PLAN_THEMES.normal_10;
}

export const PLATFORM_OFFICE_DETAILS = {
  brandName: 'EmoneyO',
  tagline: 'EARN MONEY ONLINE',
  legalName: 'EmoneyO Technologies Network',
  shortAddress: 'गांधी मैदान रोड, पटना, बिहार - 800001 (भारत)',
  fullAddress: 'प्लॉट सं. 42, डिजिटल हब टावर, गांधी मैदान रोड, पटना, बिहार - 800001 (भारत)',
  defaultEmail: 'newuserhelpline@gmail.com',
  telegramHandle: '@NEWUSERHELPLINE',
  supportHours: 'सोम–रवि: सुबह 9:00 से रात 9:00 तक',
};
