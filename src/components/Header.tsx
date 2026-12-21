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
    <header className="sticky top-0 z-40 w-full header-3d select-none">
      <div className="max-w-6xl mx-auto px-2 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4 relative">
        {/* Left: Official EmoneyO 3D Emblem & Wordmark */}
        <div
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="cursor-pointer shrink-0 min-w-0"
        >
          <EmoLogo variant="navbar" size={34} />
        </div>

        {/* Center / Right: Tactile 3D Action Controls - Auto-adjusts cleanly down to 320px */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          {/* 1. ID Card Button */}
          <button
            type="button"
            onClick={onOpenIdCard}
            aria-label="Digital ID Card"
            className="btn-3d-slate relative flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-extrabold text-sky-200 hover:text-white shrink-0 whitespace-nowrap cursor-pointer"
            title={hasActiveSponsor ? 'स्पॉन्सर का डिजिटल ID कार्ड देखें' : 'डिजिटल ID कार्ड देखें / खोजें'}
          >
            <QrCode className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="hidden min-[360px]:inline whitespace-nowrap">ID Card</span>
          </button>

          {/* 2. Control Panel Button — ONLY visible to logged-in users granted Control Access */}
          {Boolean(user?.canAccessControl) && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Control Panel"
              className="btn-3d-slate flex items-center gap-1 p-1.5 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-black text-rose-300 hover:text-rose-200 border-rose-400/35 shrink-0 whitespace-nowrap cursor-pointer"
              title="Control Panel (कंट्रोल पैनल)"
            >
              <Sliders className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="hidden sm:inline font-black whitespace-nowrap">Control</span>
            </button>
          )}

          {!user ? (
            /* Guest / Non-logged in buttons - NEVER shown when user is logged in */
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="btn-3d-slate flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-black text-white shrink-0 whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="font-bold whitespace-nowrap">Login</span>
              </button>

              <button
                type="button"
                onClick={onOpenRegister}
                className="btn-3d-gold flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-black shrink-0 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                <span className="font-black whitespace-nowrap">Join</span>
              </button>
            </>
          ) : (
            /* Logged in User button: Zero Login/Join buttons visible */
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="btn-3d-blue flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-black shrink-0 whitespace-nowrap cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate max-w-[60px] min-[400px]:max-w-[84px] sm:max-w-[120px]">{user.name.split(' ')[0]}</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                title="Logout"
                aria-label="Logout"
                className="btn-3d-slate p-1.5 rounded-xl text-slate-300 hover:text-rose-300 shrink-0 cursor-pointer"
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
              className={`p-1.5 min-[420px]:px-2 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer ${
                isMoreMenuOpen ? 'btn-3d-blue' : 'btn-3d-slate'
              }`}
            >
              <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden min-[420px]:inline font-bold">More</span>
            </button>

            {/* Dropdown Menu Modal */}
            {isMoreMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-50 bg-black/60"
                  onClick={() => setIsMoreMenuOpen(false)}
                />
                <div className="fixed sm:absolute right-2 sm:right-0 top-15 sm:top-full sm:mt-2 w-[calc(100vw-16px)] sm:w-64 max-w-xs card-3d-light text-slate-900 rounded-2xl z-50 p-2 space-y-1 max-h-[82dvh] overflow-y-auto">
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

                  {/* Support Desk (no personal/platform email exposed publicly) */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenLegalCompany?.('contact');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-slate-500" />
                    <span className="truncate">ऑनलाइन सहायता डेस्क</span>
                  </button>

                  {/* Control Panel button — ONLY visible when logged-in user has Control Access */}
                  {Boolean(user?.canAccessControl) && (
                    <>
                      <div className="border-t border-slate-100 my-1" />
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenAdmin();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-black text-rose-700 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                      >
                        <Sliders className="w-4 h-4 text-rose-600" />
                        <span>कंट्रोल पैनल (Control Panel)</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
