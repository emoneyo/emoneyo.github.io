import React, { useState, useEffect, useRef } from 'react';
import {
  Zap,
  TrendingUp,
  Shield,
  Layers,
  ArrowRight,
  Calculator,
  Award,
  Sparkles,
  CheckCircle2,
  Users,
  ChevronRight,
  ChevronDown,
  Check,
  Info,
  DollarSign,
  Plus,
  Minus,
} from 'lucide-react';
import { PlanService, User } from '../types';
import { EmoneyOSpan } from './EmoLogo';

interface PlansSectionProps {
  services: PlanService[];
  onSelectPlan: (planId: string) => void;
  currentUser?: User | null;
  onOpenSponsorJoin?: (planId: string) => void;
}

export const PlansSection: React.FC<PlansSectionProps> = ({
  services,
  onSelectPlan,
  currentUser = null,
  onOpenSponsorJoin,
}) => {
  const [activeTab, setActiveTab] = useState<'normal' | 'fast'>('normal');

  // Realistic transparent calculator states
  const [calculatorPlan, setCalculatorPlan] = useState<string>('fast_100');
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [level1Count, setLevel1Count] = useState<number>(5); // Direct downlines
  const [level2PerDirect, setLevel2PerDirect] = useState<number>(3); // Each direct refers X
  const [level3PerLevel2, setLevel3PerLevel2] = useState<number>(2); // Each level-2 refers Y

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const normalPlans = services.filter((s) => s.category === 'normal');
  const fastPlans = services.filter((s) => s.category === 'fast');

  // Exact plan lookup and real rate calculations
  const selectedPlanData = services.find((s) => s.id === calculatorPlan) || services[0];
  const isFastPlan = selectedPlanData.category === 'fast';

  // Exact 3-Level Math Breakdown
  // Rates:
  // Normal Plans: Direct only (Level 1)
  //   ₹10: ₹3 / member
  //   ₹50: ₹20 / member
  //   ₹100: ₹55 / member
  // Fast Plans: 3 Levels
  //   ₹100: L1: ₹30, L2: ₹10, L3: ₹5
  //   ₹500: L1: ₹150, L2: ₹75, L3: ₹25
  //   ₹1000: L1: ₹400, L2: ₹150, L3: ₹50

  let rateL1 = 0;
  let rateL2 = 0;
  let rateL3 = 0;

  if (calculatorPlan === 'normal_10') {
    rateL1 = 3;
  } else if (calculatorPlan === 'normal_50') {
    rateL1 = 20;
  } else if (calculatorPlan === 'normal_100') {
    rateL1 = 55;
  } else if (calculatorPlan === 'fast_100') {
    rateL1 = 30;
    rateL2 = 10;
    rateL3 = 5;
  } else if (calculatorPlan === 'fast_500') {
    rateL1 = 150;
    rateL2 = 75;
    rateL3 = 25;
  } else if (calculatorPlan === 'fast_1000') {
    rateL1 = 400;
    rateL2 = 150;
    rateL3 = 50;
  }

  // Exact count of members at each level
  const countL1 = Math.max(0, level1Count);
  const countL2 = isFastPlan ? countL1 * Math.max(0, level2PerDirect) : 0;
  const countL3 = isFastPlan ? countL2 * Math.max(0, level3PerLevel2) : 0;

  // Exact earnings
  const incomeL1 = countL1 * rateL1;
  const incomeL2 = countL2 * rateL2;
  const incomeL3 = countL3 * rateL3;
  const totalIncome = incomeL1 + incomeL2 + incomeL3;
  const totalTeamCount = countL1 + countL2 + countL3;

  return (
    <section id="plans" className="w-full py-7 sm:py-11 px-1 sm:px-2 max-w-6xl mx-auto">
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto mb-7 sm:mb-9">
        <p className="text-amber-300 font-extrabold text-xs tracking-wide inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>ऑफिशियल अर्निंग सर्विसेज</span>
        </p>
        <h2
          className="text-2xl sm:text-4xl font-black text-white mt-2 tracking-tight text-3d-relief"
          style={{ textWrap: 'balance' }}
        >
          अपनी सुविधानुसार प्लान चुनें और कमाई शुरू करें
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-2 font-medium leading-relaxed">
          EmoneyO (EARN MONEY ONLINE) दो अद्वितीय मॉडल्स प्रदान करता है — कम इन्वेस्टमेंट में तुरंत शुरुआत करें!
        </p>

        {/* Sculpted 3D Category Tabs: Normal vs Fast */}
        <div className="mt-6 grid grid-cols-1 min-[440px]:grid-cols-2 sm:inline-flex justify-center p-1.5 recessed-3d rounded-2xl max-w-full gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('normal')}
            className={`flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-3 sm:px-6 rounded-xl font-black text-[11px] sm:text-sm transition-all min-w-0 cursor-pointer ${
              activeTab === 'normal'
                ? 'btn-3d-gold'
                : 'text-slate-200 hover:text-white hover:bg-white/5'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'normal' ? 'text-slate-950' : 'text-amber-400'}`} />
            <span className="safe-wrap">1️⃣ NORMAL EARNING SERVICE</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('fast')}
            className={`flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-3 sm:px-6 rounded-xl font-black text-[11px] sm:text-sm transition-all min-w-0 cursor-pointer ${
              activeTab === 'fast'
                ? 'btn-3d-blue'
                : 'text-slate-200 hover:text-white hover:bg-white/5'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 shrink-0" />
            <span className="safe-wrap">2️⃣ FAST INCOME (3-LEVEL) SERVICE</span>
          </button>
        </div>
      </div>

      {/* Plan Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7 items-stretch">
        {(activeTab === 'normal' ? normalPlans : fastPlans).map((plan) => {
          const isPro = plan.id === 'normal_100';
          const isPlatinum = plan.id === 'fast_1000';
          const isFeatured = isPro || isPlatinum;

          return (
            <div key={plan.id} className="rounded-3xl h-full">
              <div
                className={`relative rounded-3xl p-5 sm:p-6 flex flex-col justify-between h-full text-slate-100 transition-transform duration-200 hover:-translate-y-0.5 ${
                  isFeatured ? 'card-3d-gold' : 'card-3d-dark'
                }`}
              >
                {/* Top metallic accent sheen */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-6 right-6 h-[2px] rounded-full ${
                    isFeatured
                      ? 'bg-gradient-to-r from-transparent via-amber-300 to-transparent'
                      : 'bg-gradient-to-r from-transparent via-sky-400/75 to-transparent'
                  }`}
                />

                <div>
                  {/* Quiet unboxed kicker metadata row (zero pill sandwiches) */}
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className={isFeatured ? 'text-amber-300' : 'text-sky-300'}>
                      {plan.category === 'normal' ? 'Normal Plan' : '3-Level Fast Plan'}
                      {isFeatured ? ' · टॉप प्लान' : ''}
                    </span>
                    <span className="text-slate-400">
                      {plan.category === 'normal' ? 'डायरेक्ट इनकम' : '3-Level Income'}
                    </span>
                  </div>

                  {isFeatured && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] font-extrabold text-amber-300 tracking-wide">
                      <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>सर्वाधिक लोकप्रिय (Top Recommended)</span>
                    </p>
                  )}

                  <h3 className="text-lg sm:text-xl font-black text-white mt-2 text-3d-relief">
                    {plan.title}
                  </h3>

                  <div className="my-3.5 flex items-baseline gap-1.5">
                    <span className={`text-3xl sm:text-4xl font-black font-mono tabular-nums ${isFeatured ? 'text-amber-300' : 'text-sky-300'}`}>
                      ₹{plan.price}
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">/ एकमुश्त सर्विस चार्ज</span>
                  </div>

                  {/* Recessed 3D Earnings Highlight Chamber */}
                  <div className="p-3.5 recessed-3d rounded-2xl mb-4">
                    {plan.category === 'normal' ? (
                      <div>
                        <p className="text-xs text-slate-300 font-bold">प्रत्येक डाउनलाइन पर कमाई:</p>
                        <p className="text-2xl font-black text-emerald-400 mt-0.5 font-mono tabular-nums">
                          ₹{plan.perDownline}{' '}
                          <span className="text-xs font-sans font-bold text-slate-300">प्रति रेफर</span>
                        </p>
                        <p className="text-[11px] text-slate-300 mt-1 font-medium">
                          {plan.price === 10 && 'सिर्फ ₹10 में सीखें और डाउनलाइन पर ₹3 कमाएं!'}
                          {plan.price === 50 && 'शानदार ₹20 मार्जिन (40% सीधा मुनाफा)!'}
                          {plan.price === 100 && 'बंपर ₹55 मार्जिन (55% सीधा भारी रिटर्न)!'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs text-slate-200 font-bold mb-2 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-sky-400" />
                          <span>3 लेवल प्रति-सदस्य कमाई:</span>
                        </p>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-[#0b1633] p-2 rounded-xl border border-emerald-500/35 shadow-[0_3px_0_#020617]">
                            <p className="text-[9.5px] text-slate-400 font-bold">Level-1</p>
                            <p className="text-sm font-black text-emerald-400 font-mono tabular-nums mt-0.5">
                              ₹{plan.levels?.[0]?.amount}
                            </p>
                          </div>
                          <div className="bg-[#0b1633] p-2 rounded-xl border border-sky-500/35 shadow-[0_3px_0_#020617]">
                            <p className="text-[9.5px] text-slate-400 font-bold">Level-2</p>
                            <p className="text-sm font-black text-sky-300 font-mono tabular-nums mt-0.5">
                              ₹{plan.levels?.[1]?.amount}
                            </p>
                          </div>
                          <div className="bg-[#0b1633] p-2 rounded-xl border border-amber-500/35 shadow-[0_3px_0_#020617]">
                            <p className="text-[9.5px] text-slate-400 font-bold">Level-3</p>
                            <p className="text-sm font-black text-amber-300 font-mono tabular-nums mt-0.5">
                              ₹{plan.levels?.[2]?.amount}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Benefits List */}
                  <ul className="space-y-2.5 mb-6">
                    {plan.benefits.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs font-medium text-slate-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tactile 3D Action Button: Guest Join OR Sponsor Assist Join Member */}
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => onOpenSponsorJoin?.(plan.id)}
                    className="btn-3d-emerald w-full py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="safe-wrap">अपने स्पॉन्सर ID से नया मेंबर जोड़ें (₹{plan.price})</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className={`w-full py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      isFeatured ? 'btn-3d-gold' : 'btn-3d-blue'
                    }`}
                  >
                    <span className="safe-wrap">अभी ₹{plan.price} से जॉइन करें</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 100% REAL LIVE INCOME CALCULATOR (100% सटीक 3-लेवल गणित एवं विस्तृत विवरण) */}
      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* 100% REAL LIVE INCOME CALCULATOR (100% सटीक 3-लेवल गणित एवं विस्तृत विवरण) */}
      {/* ========================================================================= */}
      <div className="mt-10 rounded-3xl p-[2.5px] rainbow-border shadow-2xl shadow-indigo-950/50 relative overflow-hidden">
        <div className="bg-gradient-to-br from-[#050b1d] via-[#091433] to-[#040818] text-white rounded-[22px] p-5 sm:p-8 relative overflow-hidden">
          {/* Multi-layered ambient lighting */}
          <div className="absolute -right-20 -top-20 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -left-20 -bottom-20 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute right-1/3 top-1/3 w-80 h-80 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            {/* Header Title */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-blue-500/25 pb-5">
              <div>
                <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-amber-500/10 px-3.5 py-1.5 rounded-full border border-amber-400/40 shadow-inner">
                  <Calculator className="w-4 h-4 text-amber-400" />
                  <span>100% रियल लाइव इनकम कैलकुलेटर (REAL CALCULATION ENGINE)</span>
                </div>
                <h3 className="text-xl sm:text-3xl font-black mt-2.5 tracking-tight text-white">
                  प्लान के अनुसार <span className="rainbow-text">सटीक व पारदर्शी कमाई</span> का हिसाब
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl font-medium leading-relaxed">
                  यह कोई काल्पनिक अनुमान नहीं, बल्कि <span className="rainbow-text font-black">EmoneyO</span> के आधिकारिक प्लान नियमों के अनुसार तैयार किया गया 100% सटीक गणित है।
                </p>
              </div>

              {/* Custom Plan Selector Dropdown System */}
              <div ref={dropdownRef} className="shrink-0 relative w-full md:w-88 min-w-0">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>प्लान चयन मोड (SELECT PLAN):</span>
                  </label>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border shadow-2xs uppercase ${
                    isFastPlan
                      ? 'bg-blue-500/20 text-cyan-300 border-blue-400/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                  }`}>
                    {isFastPlan ? '🚀 3-लेवल टीम' : '⚡ डायरेक्ट'}
                  </span>
                </div>

                {/* Dropdown Trigger Button */}
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className={`w-full bg-gradient-to-r from-slate-950 via-[#0a132c] to-slate-950 text-white rounded-2xl p-3 border-2 transition-all flex items-center justify-between gap-3 shadow-xl cursor-pointer ${
                    isDropdownOpen
                      ? 'border-amber-400 ring-2 ring-amber-400/40 shadow-amber-500/20'
                      : 'border-blue-400/40 hover:border-amber-400/70 hover:shadow-blue-500/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 text-left">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white font-black text-sm shadow-md ${
                      isFastPlan
                        ? 'bg-gradient-to-br from-indigo-500 to-purple-600'
                        : 'bg-gradient-to-br from-amber-500 to-orange-600'
                    }`}>
                      {isFastPlan ? <TrendingUp className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-white truncate">
                        {selectedPlanData.title}
                      </p>
                      <p className="text-[10px] text-amber-300 font-bold truncate">
                        {calculatorPlan === 'normal_10' && '₹3 प्रति डायरेक्ट डाउनलाइन'}
                        {calculatorPlan === 'normal_50' && '₹20 प्रति डायरेक्ट डाउनलाइन (40%)'}
                        {calculatorPlan === 'normal_100' && '₹55 प्रति डायरेक्ट डाउनलाइन (55%)'}
                        {calculatorPlan === 'fast_100' && 'L1: ₹30 | L2: ₹10 | L3: ₹5'}
                        {calculatorPlan === 'fast_500' && 'L1: ₹150 | L2: ₹75 | L3: ₹25'}
                        {calculatorPlan === 'fast_1000' && 'L1: ₹400 | L2: ₹150 | L3: ₹50'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-black text-xs sm:text-sm text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-lg border border-emerald-500/40">
                      ₹{selectedPlanData.price}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-amber-400 transition-transform duration-200 ${
                        isDropdownOpen ? 'rotate-180 text-amber-300' : ''
                      }`}
                    />
                  </div>
                </button>

                {/* Dropdown Popover Menu (solid opaque backing — zero backdrop-blur over WebGL) */}
                {isDropdownOpen && (
                  <div className="absolute right-0 left-0 mt-2 z-50 bg-[#070d22] border-2 border-blue-400/60 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.92)] overflow-hidden">
                    {/* Quick Mode Switcher inside Dropdown */}
                    <div className="p-2 bg-slate-900/90 border-b border-blue-500/25 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isFastPlan) setCalculatorPlan('normal_10');
                        }}
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          !isFastPlan
                            ? 'bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>1️⃣ NORMAL (डायरेक्ट)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isFastPlan) setCalculatorPlan('fast_100');
                        }}
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isFastPlan
                            ? 'bg-blue-600 text-white shadow-md'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <TrendingUp className="w-3 h-3" />
                        <span>2️⃣ FAST (3-लेवल)</span>
                      </button>
                    </div>

                    {/* Scrollable Plans List */}
                    <div className="p-2 space-y-1.5 max-h-[320px] overflow-y-auto">
                      {/* Normal Group Header */}
                      <div className="px-2 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-400" />
                        <span>नॉर्मल डायरेक्ट प्लान्स (Direct Earning):</span>
                      </div>
                      {normalPlans.map((plan) => {
                        const isSelected = calculatorPlan === plan.id;
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => {
                              setCalculatorPlan(plan.id);
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full p-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-transparent border border-amber-400 shadow-md'
                                : 'bg-slate-900/60 hover:bg-slate-800/80 border border-slate-700/60'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                                isSelected ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                              }`}>
                                ₹{plan.price}
                              </div>
                              <div className="min-w-0">
                                <p className={`text-xs font-black truncate ${isSelected ? 'text-amber-300' : 'text-white'}`}>
                                  {plan.title}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  ₹{plan.perDownline} प्रति डाउनलाइन कमाई
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}

                      {/* Fast Group Header */}
                      <div className="px-2 pt-2.5 pb-1 text-[10px] font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1 border-t border-slate-800 mt-2">
                        <TrendingUp className="w-3 h-3 text-cyan-400" />
                        <span>फास्ट 3-लेवल टीम प्लान्स (3-Level Team Income):</span>
                      </div>
                      {fastPlans.map((plan) => {
                        const isSelected = calculatorPlan === plan.id;
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => {
                              setCalculatorPlan(plan.id);
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full p-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-transparent border border-cyan-400 shadow-md'
                                : 'bg-slate-900/60 hover:bg-slate-800/80 border border-slate-700/60'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                                isSelected ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                              }`}>
                                ₹{plan.price}
                              </div>
                              <div className="min-w-0">
                                <p className={`text-xs font-black truncate ${isSelected ? 'text-cyan-300' : 'text-white'}`}>
                                  {plan.title}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  L1: ₹{plan.levels?.[0]?.amount} | L2: ₹{plan.levels?.[1]?.amount} | L3: ₹{plan.levels?.[2]?.amount}
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Controls & Team Multiplier */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Controls: Sliders and Level explanation */}
              <div className="lg:col-span-7 space-y-4">
                {/* Level 1 Direct Slider */}
                <div className="bg-gradient-to-br from-emerald-950/35 via-slate-900/90 to-slate-900/90 rounded-2xl p-4 sm:p-5 border border-emerald-500/35 shadow-lg shadow-emerald-950/20 hover:border-emerald-500/50 transition-all">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-300 font-black text-xs flex items-center justify-center border border-emerald-400/40 shadow-xs shrink-0">
                        1
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-black text-white safe-wrap">
                          Level-1: आपके सीधे (Direct) जोड़े गए सदस्य
                        </h4>
                        <p className="text-[11px] text-slate-400 safe-wrap">
                          जिन्होंने आपके रेफरल कोड से सीधे रजिस्ट्रेशन किया
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-emerald-400 font-black text-base sm:text-xl font-mono">
                        {countL1} सदस्य
                      </span>
                      <span className="text-[10px] text-slate-400 block font-semibold">
                        (₹{rateL1} / सदस्य)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setLevel1Count((prev) => Math.max(1, prev - 1))}
                      className="p-2 bg-slate-800 hover:bg-emerald-600 text-white rounded-xl border border-slate-700 active:scale-90 transition-all shadow-xs cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="range"
                      min="1"
                      max="50"
                      value={level1Count}
                      onChange={(e) => setLevel1Count(parseInt(e.target.value) || 1)}
                      className="flex-1 h-2.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-emerald-400 border border-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => setLevel1Count((prev) => Math.min(100, prev + 1))}
                      className="p-2 bg-slate-800 hover:bg-emerald-600 text-white rounded-xl border border-slate-700 active:scale-90 transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Fast Plan Level 2 & Level 3 Controls */}
                {isFastPlan ? (
                  <>
                    {/* Level 2 Control */}
                    <div className="bg-gradient-to-br from-blue-950/35 via-slate-900/90 to-slate-900/90 rounded-2xl p-4 sm:p-5 border border-blue-500/35 shadow-lg shadow-blue-950/20 hover:border-blue-500/50 transition-all">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-7 h-7 rounded-xl bg-blue-500/20 text-blue-300 font-black text-xs flex items-center justify-center border border-blue-400/40 shadow-xs shrink-0">
                            2
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black text-white safe-wrap">
                              Level-2: प्रत्येक डायरेक्ट मेंबर आगे कितने लोगों को जोड़ता है?
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              {countL1} direct × {level2PerDirect} = <strong className="text-cyan-300 font-mono font-bold">{countL2} सदस्य</strong>
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-cyan-400 font-black text-base sm:text-xl font-mono">
                            {level2PerDirect} प्रति व्यक्ति
                          </span>
                          <span className="text-[10px] text-slate-400 block font-semibold">
                            (₹{rateL2} / सदस्य)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setLevel2PerDirect((prev) => Math.max(0, prev - 1))}
                          className="p-2 bg-slate-800 hover:bg-blue-600 text-white rounded-xl border border-slate-700 active:scale-90 transition-all shadow-xs cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="20"
                          value={level2PerDirect}
                          onChange={(e) => setLevel2PerDirect(parseInt(e.target.value) || 0)}
                          className="flex-1 h-2.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-cyan-400 border border-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setLevel2PerDirect((prev) => Math.min(30, prev + 1))}
                          className="p-2 bg-slate-800 hover:bg-blue-600 text-white rounded-xl border border-slate-700 active:scale-90 transition-all shadow-xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Level 3 Control */}
                    <div className="bg-gradient-to-br from-amber-950/35 via-slate-900/90 to-slate-900/90 rounded-2xl p-4 sm:p-5 border border-amber-500/35 shadow-lg shadow-amber-950/20 hover:border-amber-500/50 transition-all">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-300 font-black text-xs flex items-center justify-center border border-amber-400/40 shadow-xs shrink-0">
                            3
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black text-white safe-wrap">
                              Level-3: Level-2 का हर सदस्य आगे कितने लोगों को जोड़ता है?
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              {countL2} सदस्य × {level3PerLevel2} = <strong className="text-amber-300 font-mono font-bold">{countL3} सदस्य</strong>
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-amber-400 font-black text-base sm:text-xl font-mono">
                            {level3PerLevel2} प्रति व्यक्ति
                          </span>
                          <span className="text-[10px] text-slate-400 block font-semibold">
                            (₹{rateL3} / सदस्य)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setLevel3PerLevel2((prev) => Math.max(0, prev - 1))}
                          className="p-2 bg-slate-800 hover:bg-amber-600 text-white rounded-xl border border-slate-700 active:scale-90 transition-all shadow-xs cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="15"
                          value={level3PerLevel2}
                          onChange={(e) => setLevel3PerLevel2(parseInt(e.target.value) || 0)}
                          className="flex-1 h-2.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-amber-400 border border-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setLevel3PerLevel2((prev) => Math.min(25, prev + 1))}
                          className="p-2 bg-slate-800 hover:bg-amber-600 text-white rounded-xl border border-slate-700 active:scale-90 transition-all shadow-xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-950/70 via-indigo-950/50 to-blue-950/70 border border-blue-500/40 text-xs text-blue-200 shadow-md">
                    <p className="font-bold flex items-center gap-1.5 text-blue-300 mb-1">
                      <Info className="w-4 h-4 text-blue-400" />
                      नॉर्मल सर्विस में केवल डायरेक्ट डाउनलाइन कमाई होती है:
                    </p>
                    <p className="leading-relaxed">
                      इस प्लान में आपको केवल सीधे जोड़े गए सदस्यों से <strong>₹{rateL1}</strong> प्रति व्यक्ति प्राप्त होता है। 3-लेवल पैसिव टीम इनकम कमाने के लिए ऊपर दिए गए <strong>FAST INCOME PLANS</strong> को चुनें!
                    </p>
                  </div>
                )}
              </div>

              {/* Right Summary Board: Exact Itemized Calculation */}
              <div className="lg:col-span-5 bg-gradient-to-b from-[#0a122c] via-[#0f1b3d] to-[#060b1c] rounded-3xl p-5 sm:p-6 border-2 border-blue-400/40 shadow-2xl shadow-blue-950/60 ring-1 ring-white/10 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -top-16 -right-16 w-40 h-40 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />
                <div className="relative z-10">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-500/30 pb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-300">
                      प्लान का नाम:
                    </span>
                    <span className="text-xs font-black text-amber-300 bg-amber-400/15 border border-amber-400/30 px-3 py-1 rounded-xl safe-wrap">
                      {selectedPlanData.title}
                    </span>
                  </div>

                  {/* Level-by-Level Breakdown */}
                  <div className="my-4 space-y-2.5">
                    {/* Level 1 item */}
                    <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-xl border border-emerald-500/30 shadow-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-300 font-black text-xs flex items-center justify-center border border-emerald-500/40">
                          L1
                        </span>
                        <div className="text-left">
                          <span className="text-xs font-bold text-white block">
                            Level-1 ({countL1} सदस्य)
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {countL1} × ₹{rateL1}
                          </span>
                        </div>
                      </div>
                      <span className="text-sm sm:text-base font-black text-emerald-400 font-mono">
                        = ₹{incomeL1.toLocaleString('en-IN')}
                      </span>
                    </div>

                    {/* Level 2 item (Fast plans only) */}
                    {isFastPlan && (
                      <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-xl border border-blue-500/30 shadow-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-300 font-black text-xs flex items-center justify-center border border-blue-500/40">
                            L2
                          </span>
                          <div className="text-left">
                            <span className="text-xs font-bold text-white block">
                              Level-2 ({countL2} सदस्य)
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {countL2} × ₹{rateL2}
                            </span>
                          </div>
                        </div>
                        <span className="text-sm sm:text-base font-black text-cyan-400 font-mono">
                          = ₹{incomeL2.toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}

                    {/* Level 3 item (Fast plans only) */}
                    {isFastPlan && (
                      <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-xl border border-amber-500/30 shadow-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 font-black text-xs flex items-center justify-center border border-amber-500/40">
                            L3
                          </span>
                          <div className="text-left">
                            <span className="text-xs font-bold text-white block">
                              Level-3 ({countL3} सदस्य)
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {countL3} × ₹{rateL3}
                            </span>
                          </div>
                        </div>
                        <span className="text-sm sm:text-base font-black text-amber-400 font-mono">
                          = ₹{incomeL3.toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Team stats pill */}
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300 py-2.5 border-t border-blue-500/30">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-blue-400" />
                      <span>कुल टीम सदस्य संख्या:</span>
                    </span>
                    <span className="font-mono font-black text-white bg-slate-950 px-3 py-1 rounded-xl border border-blue-500/40 shadow-xs">
                      {totalTeamCount} सदस्य
                    </span>
                  </div>
                </div>

                {/* Total Income Big Display */}
                <div className="mt-4 pt-4 border-t-2 border-blue-500/30 text-center relative bg-gradient-to-b from-blue-950/40 to-slate-950/60 p-4 rounded-2xl border border-blue-500/25">
                  <span className="text-[11px] font-black uppercase tracking-widest text-amber-300 flex items-center justify-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>सटीक कुल कमाई (REAL TOTAL EARNINGS)</span>
                  </span>
                  <div className="text-4xl sm:text-5xl font-black text-white mt-1.5 font-mono tracking-tight flex items-center justify-center gap-1.5 drop-shadow-[0_0_25px_rgba(255,215,0,0.35)]">
                    <span className="text-amber-400">₹</span>
                    <span className="rainbow-text">{totalIncome.toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 font-semibold">
                    {isFastPlan
                      ? `(Level-1: ₹${incomeL1} + Level-2: ₹${incomeL2} + Level-3: ₹${incomeL3})`
                      : `(सीधे ${countL1} डाउनलाइन × ₹${rateL1} = ₹${incomeL1})`}
                  </p>

                  {/* Tactile 3D Direct Action Button */}
                  {currentUser ? (
                    <button
                      type="button"
                      onClick={() => onOpenSponsorJoin?.(calculatorPlan)}
                      className="btn-3d-emerald mt-5 w-full py-3.5 px-4 font-black text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 tracking-wide cursor-pointer"
                    >
                      <span className="safe-wrap">अपने स्पॉन्सर ID से नया मेंबर जोड़ें (₹{selectedPlanData.price})</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectPlan(calculatorPlan)}
                      className="btn-3d-gold mt-5 w-full py-4 px-5 font-black text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 tracking-wide cursor-pointer"
                    >
                      <span className="safe-wrap">इस प्लान (₹{selectedPlanData.price}) से अभी जुड़ें</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
