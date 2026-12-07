import React, { useState } from 'react';
import {
  LogIn,
  UserPlus,
  LayoutDashboard,
  ShieldAlert,
  Menu,
  X,
  HelpCircle,
  BookOpen,
  QrCode,
  Share2,
  Phone,
  Mail,
  Send,
  Sparkles,
  LogOut,
  ChevronDown,
  Sliders,
} from 'lucide-react';
import { User, SystemSettings } from '../types';
import { EmoLogo } from './EmoLogo';

interface HeaderProps {
  user: User | null;
  onOpenRegister: () => void;
  onOpenLogin: () => void;
  onOpenDashboard: () => void;
  onOpenAdmin: () => void;
  onOpenIdCard: () => void;
  onOpenGuidelines: () => void;
  onOpenFaq: () => void;
  onOpenLegalCompany?: (tab: 'about' | 'services' | 'contact' | 'privacy' | 'terms' | 'disclaimer') => void;
  onLogout: () => void;
  settings: SystemSettings;
  hasActiveSponsor?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  onOpenRegister,
  onOpenLogin,
  onOpenDashboard,
  onOpenAdmin,
  onOpenIdCard,
  onOpenGuidelines,
  onOpenFaq,
  onOpenLegalCompany,
  onLogout,
  settings,
  hasActiveSponsor = false,
}) => {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs select-none">
      <div className="max-w-6xl mx-auto px-2 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4 relative">
        {/* Left: Official EmoneyO Logo */}
        <div
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="cursor-pointer shrink-0 min-w-0"
        >
          <EmoLogo variant="navbar" size={34} />
        </div>

        {/* Center / Right: Action Buttons - Auto-adjusts cleanly down to 320px */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
          {/* 1. ID Card Button */}
          <button
            type="button"
            onClick={onOpenIdCard}
            aria-label="Digital ID Card"
            className="relative flex items-center gap-1 px-1.5 min-[360px]:px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-extrabold text-blue-800 bg-blue-50/90 hover:bg-blue-100 transition-all active:scale-95 shrink-0 border border-blue-200/90 shadow-2xs"
            title={hasActiveSponsor ? 'स्पॉन्सर का डिजिटल ID कार्ड देखें' : 'डिजिटल ID कार्ड देखें / खोजें'}
          >
            <QrCode className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="hidden min-[360px]:inline whitespace-nowrap">ID Card</span>
            {hasActiveSponsor && !user && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500 ring-2 ring-white shrink-0"
                aria-hidden="true"
              />
            )}
          </button>

          {/* 2. Control Login Panel Button */}
          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="Control Panel"
            className="flex items-center gap-1 p-1.5 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-black text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all active:scale-95 shrink-0"
            title="Control Panel (कंट्रोल पैनल)"
          >
            <Sliders className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="hidden sm:inline font-black">Control</span>
          </button>

          {!user ? (
            /* Guest / Non-logged in buttons - NEVER shown when user is logged in */
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-black text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-all active:scale-95 shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="font-bold">Login</span>
              </button>

              <button
                type="button"
                onClick={onOpenRegister}
                className="flex items-center gap-1 px-2 sm:px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-black text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/20 transition-all active:scale-95 shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="font-black">Join</span>
              </button>
            </>
          ) : (
            /* Logged in User button: Zero Login/Join buttons visible */
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-black text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 shadow-md shadow-blue-500/25 transition-all active:scale-95 shrink-0"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate max-w-[60px] min-[400px]:max-w-[84px] sm:max-w-[120px]">{user.name.split(' ')[0]}</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                title="Logout"
                aria-label="Logout"
                className="p-1.5 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* "More" Dropdown Button */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsMoreMenuOpen((prev) => !prev)}
              aria-expanded={isMoreMenuOpen}
              aria-label="More Menu"
              className={`p-1.5 min-[420px]:px-2 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-bold border transition-all flex items-center gap-1 shrink-0 ${
                isMoreMenuOpen
                  ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden min-[420px]:inline font-bold">More</span>
            </button>

            {/* Dropdown Menu Modal */}
            {isMoreMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs"
                  onClick={() => setIsMoreMenuOpen(false)}
                />
                <div className="fixed sm:absolute right-2 sm:right-0 top-15 sm:top-full sm:mt-2 w-[calc(100vw-16px)] sm:w-64 max-w-xs bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 p-2 space-y-1 animate-in fade-in zoom-in-95 max-h-[82dvh] overflow-y-auto">
                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenGuidelines();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left"
                  >
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <span>उपयोगकर्ता गाइड (Guidelines)</span>
                  </button>

                  {onOpenLegalCompany && (
                    <>
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenLegalCompany('about');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left"
                      >
                        <Sparkles className="w-4 h-4 text-indigo-600" />
                        <span>हमारे बारे में (About Us)</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenLegalCompany('contact');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left"
                      >
                        <Mail className="w-4 h-4 text-blue-600" />
                        <span>संपर्क करें (Contact Us)</span>
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenFaq();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left"
                  >
                    <HelpCircle className="w-4 h-4 text-amber-500" />
                    <span>सामान्य सवाल (FAQ)</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenIdCard();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left"
                  >
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    <span>डिजिटल आईडी कार्ड खोजें</span>
                  </button>

                  <div className="border-t border-slate-100 my-1" />

                  {onOpenLegalCompany && (
                    <>
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenLegalCompany('privacy');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors text-left"
                      >
                        <span>गोपनीयता नीति (Privacy Policy)</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenLegalCompany('terms');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors text-left"
                      >
                        <span>नियम व शर्तें (Terms of Service)</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenLegalCompany('disclaimer');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors text-left"
                      >
                        <span>अस्वीकरण (Disclaimer)</span>
                      </button>

                      <div className="border-t border-slate-100 my-1" />
                    </>
                  )}

                  {/* Telegram Helpline */}
                  {settings.telegramChannel && (
                    <a
                      href={settings.telegramChannel}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setIsMoreMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-sky-700 hover:bg-sky-50 transition-colors text-left"
                    >
                      <Send className="w-4 h-4 text-sky-600" />
                      <span>टेलीग्राम सपोर्ट चैनल</span>
                    </a>
                  )}

                  {/* WhatsApp Helpline (only if enabled by admin) */}
                  {settings.showWhatsApp && settings.whatsAppNumber && (
                    <a
                      href={`https://wa.me/${settings.whatsAppNumber.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setIsMoreMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition-colors text-left"
                    >
                      <Phone className="w-4 h-4 text-emerald-600" />
                      <span>WhatsApp हेल्पलाइन</span>
                    </a>
                  )}

                  {/* Helpline Email */}
                  <a
                    href={`mailto:${settings.helplineEmail}`}
                    onClick={() => setIsMoreMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left"
                  >
                    <Mail className="w-4 h-4 text-slate-500" />
                    <span className="truncate">{settings.helplineEmail}</span>
                  </a>

                  <div className="border-t border-slate-100 my-1" />

                  {/* Control Panel button */}
                  <button
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenAdmin();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-black text-rose-700 hover:bg-rose-50 transition-colors text-left"
                  >
                    <Sliders className="w-4 h-4 text-rose-600" />
                    <span>कंट्रोल पैनल (Control Panel)</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
