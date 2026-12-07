import React from 'react';
import {
  Home,
  TrendingUp,
  QrCode,
  UserPlus,
  LayoutDashboard,
  MessageSquare,
  Send,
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
      {/* Floating Telegram Support Quick Action on Right */}
      {telegramLink && (
        <a
          href={telegramLink}
          target="_blank"
          rel="noreferrer"
          title="टेलीग्राम सहायता समूह"
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3.5 z-40 bg-sky-500 hover:bg-sky-600 text-white p-3 rounded-full shadow-lg shadow-sky-500/40 flex items-center justify-center transition-all active:scale-90 hover:scale-105"
        >
          <Send className="w-5 h-5" />
        </a>
      )}

      {/* Locked Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-2xl min-h-[60px] h-auto pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] select-none">
        <div className="max-w-lg mx-auto h-full px-1 sm:px-2 flex items-center justify-around">
          {/* 1. Home */}
          <button
            onClick={onNavigateHome}
            className="flex flex-col items-center justify-center text-slate-600 hover:text-blue-600 active:scale-95 transition-all py-1 px-1 min-w-0"
          >
            <Home className="w-4 h-4 sm:w-5 sm:h-5 text-slate-700" />
            <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate">मुख्य पेज</span>
          </button>

          {/* 2. Plans / Services */}
          <button
            onClick={onNavigatePlans}
            className="flex flex-col items-center justify-center text-slate-600 hover:text-blue-600 active:scale-95 transition-all py-1 px-1 min-w-0"
          >
            <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-slate-700" />
            <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate">प्लान्स</span>
          </button>

          {/* 3. IOIS Chat & Help (if logged in) OR Digital ID Card (if guest) */}
          {user && onOpenSocialChat ? (
            <button
              onClick={onOpenSocialChat}
              className="flex flex-col items-center justify-center text-indigo-700 hover:text-indigo-800 active:scale-95 transition-all py-1 px-1 min-w-0"
            >
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
              <span className="text-[9px] sm:text-[10px] font-black text-indigo-700 mt-0.5 truncate">IOIS Chat</span>
            </button>
          ) : (
            <button
              onClick={onOpenIdCard}
              className="flex flex-col items-center justify-center text-slate-600 hover:text-blue-600 active:scale-95 transition-all py-1 px-1 min-w-0"
            >
              <QrCode className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
              <span className="text-[9px] sm:text-[10px] font-black text-blue-700 mt-0.5 truncate">आईडी कार्ड</span>
            </button>
          )}

          {/* 4. Dynamic: Register (only if guest) OR Sponsor Join Member (if logged in) */}
          {!user ? (
            <button
              onClick={onOpenRegister}
              className="flex flex-col items-center justify-center text-amber-600 hover:text-amber-700 active:scale-95 transition-all py-1 px-1 min-w-0"
            >
              <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white p-1 rounded-lg shadow-xs">
                <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <span className="text-[9px] sm:text-[10px] font-black text-amber-700 mt-0.5 truncate">रजिस्टर</span>
            </button>
          ) : (
            <button
              onClick={onOpenSponsorJoin}
              className="flex flex-col items-center justify-center text-emerald-700 hover:text-emerald-800 active:scale-95 transition-all py-1 px-1 min-w-0"
            >
              <div className="bg-emerald-600 text-white p-1 rounded-lg shadow-xs">
                <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <span className="text-[9px] sm:text-[10px] font-black text-emerald-800 mt-0.5 truncate">मेंबर जोड़ें</span>
            </button>
          )}

          {/* 5. Dashboard (if logged in) or Control (if guest) */}
          {user ? (
            <button
              onClick={onOpenDashboard}
              className="flex flex-col items-center justify-center text-slate-600 hover:text-blue-600 active:scale-95 transition-all py-1 px-1 min-w-0"
            >
              <LayoutDashboard className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
              <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate">डैशबोर्ड</span>
            </button>
          ) : (
            <button
              onClick={onOpenAdmin}
              className="flex flex-col items-center justify-center text-rose-700 hover:text-rose-800 active:scale-95 transition-all py-1 px-1 min-w-0"
            >
              <Sliders className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600" />
              <span className="text-[9px] sm:text-[10px] font-black mt-0.5 truncate">कंट्रोल</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
};
