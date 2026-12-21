import React from 'react';
import {
  Home,
  TrendingUp,
  QrCode,
  UserPlus,
  LayoutDashboard,
  MessageSquare,
  Send,
  LogIn,
  Sliders,
} from 'lucide-react';
import { User } from '../types';

interface FooterNavProps {
  user: User | null;
  onNavigateHome: () => void;
  onNavigatePlans: () => void;
  onOpenIdCard: () => void;
  onOpenRegister: () => void;
  onOpenDashboard: () => void;
  onOpenAdmin: () => void;
  onOpenPromotionKit: () => void;
  onOpenSponsorJoin?: () => void;
  onOpenSocialChat?: () => void;
  telegramLink: string;
}

export const FooterNav: React.FC<FooterNavProps> = ({
  user,
  onNavigateHome,
  onNavigatePlans,
  onOpenIdCard,
  onOpenRegister,
  onOpenDashboard,
  onOpenAdmin,
  onOpenSponsorJoin,
  onOpenSocialChat,
  telegramLink,
}) => {
  return (
    <>
      {/* Floating 3D Telegram Support Quick Action on Right */}
      {telegramLink && (
        <a
          href={telegramLink}
          target="_blank"
          rel="noreferrer"
          title="टेलीग्राम सहायता समूह"
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3.5 z-40 text-white p-3 rounded-2xl flex items-center justify-center transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-1 border border-sky-300/50"
          style={{
            background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 4px 0 #075985, 0 12px 24px rgba(2,132,199,0.4)',
          }}
        >
          <Send className="w-5 h-5" />
        </a>
      )}

      {/* Locked 3D Bottom Navigation Dock (zero backdrop-blur for smooth WebGL) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 dock-3d min-h-[60px] h-auto pt-1 pb-[max(0.3rem,env(safe-area-inset-bottom))] select-none">
        <div className="max-w-lg mx-auto h-full px-1 sm:px-2 flex items-center justify-around">
          {/* 1. Home */}
          <button
            type="button"
            onClick={onNavigateHome}
            className="flex flex-col items-center justify-center text-slate-300 hover:text-amber-300 active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
          >
            <Home className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate whitespace-nowrap">मुख्य पेज</span>
          </button>

          {/* 2. Plans / Services */}
          <button
            type="button"
            onClick={onNavigatePlans}
            className="flex flex-col items-center justify-center text-slate-300 hover:text-amber-300 active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
          >
            <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate whitespace-nowrap">प्लान्स</span>
          </button>

          {/* 3. IOIS Chat & Help (if logged in) OR Digital ID Card (if guest) */}
          {user && onOpenSocialChat ? (
            <button
              type="button"
              onClick={onOpenSocialChat}
              className="flex flex-col items-center justify-center text-sky-300 hover:text-white active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
              <span className="text-[9px] sm:text-[10px] font-black mt-0.5 truncate whitespace-nowrap">IOIS Chat</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenIdCard}
              className="flex flex-col items-center justify-center text-sky-300 hover:text-white active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
              <span className="text-[9px] sm:text-[10px] font-black mt-0.5 truncate whitespace-nowrap">आईडी कार्ड</span>
            </button>
          )}

          {/* 4. Dynamic: Register (only if guest) OR Sponsor Join Member (if logged in) */}
          {!user ? (
            <button
              type="button"
              onClick={onOpenRegister}
              className="flex flex-col items-center justify-center text-amber-300 hover:text-amber-200 transition-all py-0.5 px-1.5 min-w-0 cursor-pointer"
            >
              <div className="btn-3d-gold p-1.5 rounded-xl">
                <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-950" />
              </div>
              <span className="text-[9px] sm:text-[10px] font-black text-amber-300 mt-1 truncate whitespace-nowrap">रजिस्टर</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSponsorJoin}
              className="flex flex-col items-center justify-center text-emerald-300 hover:text-emerald-200 transition-all py-0.5 px-1.5 min-w-0 cursor-pointer"
            >
              <div className="btn-3d-emerald p-1.5 rounded-xl">
                <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              </div>
              <span className="text-[9px] sm:text-[10px] font-black text-emerald-300 mt-1 truncate whitespace-nowrap">मेंबर जोड़ें</span>
            </button>
          )}

          {/* 5. Dashboard (or Control if delegated) when logged in; Login when guest (ZERO public Control button) */}
          {user ? (
            user.canAccessControl ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="flex flex-col items-center justify-center text-rose-300 hover:text-rose-200 active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
              >
                <Sliders className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400" />
                <span className="text-[9px] sm:text-[10px] font-black mt-0.5 truncate whitespace-nowrap">कंट्रोल</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="flex flex-col items-center justify-center text-slate-200 hover:text-amber-300 active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate whitespace-nowrap">डैशबोर्ड</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="flex flex-col items-center justify-center text-slate-200 hover:text-amber-300 active:translate-y-0.5 transition-all py-1 px-1.5 min-w-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
              <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate whitespace-nowrap">लॉगिन</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
};
