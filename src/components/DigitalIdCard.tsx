import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  Check,
  Download,
  RotateCw,
  Crown,
  ShieldCheck,
  Phone,
  Mail,
  Lock,
  MessageCircle,
  X,
  CreditCard,
  UserCheck,
  UserPlus,
  ArrowRight,
  Search,
  Sparkles,
  LogIn,
  MapPin,
  ArrowLeft,
  BadgeCheck,
  Loader2,
  AlertCircle,
  Box,
} from 'lucide-react';
import { User, AvatarFrameType } from '../types';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { Tilt3DCard } from './Tilt3DCard';
import {
  InteractiveIdCard3DViewer,
  type CardMetalFinishId,
} from './three/InteractiveIdCard3DViewer';
import { api, buildReferralLink } from '../services/api';
import {
  getIdCardPlanTheme,
  IdCardPlanTheme,
  PLATFORM_OFFICE_DETAILS,
  PUBLIC_PLAN_THEME_LIST,
} from '../utils/idCardThemes';

function mapThemeToFinish(key: string): CardMetalFinishId {
  switch (key) {
    case 'normal_10':
      return 'sapphire';
    case 'normal_50':
      return 'emerald';
    case 'normal_100':
    case 'fast_500':
      return 'gold';
    case 'fast_100':
      return 'platinum';
    case 'fast_1000':
    case 'official':
      return 'rose';
    default:
      return 'gold';
  }
}

interface DigitalIdCardProps {
  user: User | null;
  /** Sponsor ID if visitor arrived via referral link (?ref=...) */
  referralSponsorId?: string | null;
  /** Default view mode when rendered in modal */
  initialMode?: 'owner' | 'sponsor';
  isOwner?: boolean;
  isModal?: boolean;
  helplineEmail?: string;
  onOpenRegister?: (planId?: string, sponsorId?: string) => void;
  onOpenLogin?: () => void;
  onSelectSponsor?: (sponsorId: string) => void;
  onSponsorFound?: (sponsorId: string) => void;
  onUpdateUser?: (updated: User) => void;
}

function buildMaskedSponsorUser(raw: any): User {
  const rawPhone = String(raw.phone || '');
  const maskedPhone =
    !rawPhone || rawPhone.includes('*')
      ? '+91 ******'
      : rawPhone.length > 4
      ? `+91 ******${rawPhone.slice(-4)}`
      : '+91 ******';

  const memberId = String(raw.memberId || '').trim().toUpperCase();
  const planId =
    raw.planId ||
    (memberId === 'EMO10ADMIN01' ? 'official' : 'normal_10');
  const planAmount =
    typeof raw.planAmount === 'number'
      ? raw.planAmount
      : memberId === 'EMO10ADMIN01'
      ? 1000
      : 10;
  const planName =
    raw.planName ||
    (memberId === 'EMO10ADMIN01'
      ? 'Platform Official (Head Office)'
      : `EmoneyO Plan (₹${planAmount})`);

  const theme = getIdCardPlanTheme({ memberId, planId, planName, planAmount });

  return {
    memberId,
    username: raw.username,
    name: raw.name || 'EmoneyO Sponsor',
    planId,
    planName,
    planAmount,
    phone: maskedPhone,
    paymentAddress: '****@upi',
    email: 's***@emoneyo.online',
    verificationStatus: (raw.status as User['verificationStatus']) || 'approved',
    canShareReferral: true,
    registrationDate: raw.registrationDate || new Date().toISOString(),
    privacySettings: {
      hidePhone: true,
      hidePayment: true,
      hideEmail: true,
      hideSponsor: true,
    },
    avatarFrame: (raw.avatarFrame as AvatarFrameType) || theme.defaultFrame,
    profilePic: raw.profilePic || '',
    accountHolderType: 'self',
    sponsorId: memberId === 'EMO10ADMIN01' ? 'SYSTEM' : 'EMO***01',
    sponsorName: 'EmoneyO Official',
    personalQrLink: buildReferralLink(memberId),
  };
}

function safeCopyText(text: string): Promise<void> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => {
      fallbackCopy(text);
    });
  }
  fallbackCopy(text);
  return Promise.resolve();
}

function fallbackCopy(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    document.execCommand('copy');
  } catch {
    // ignore
  }
  document.body.removeChild(textarea);
}

export const DigitalIdCard: React.FC<DigitalIdCardProps> = ({
  user,
  referralSponsorId,
  initialMode,
  isOwner = true,
  isModal = false,
  helplineEmail = PLATFORM_OFFICE_DETAILS.defaultEmail,
  onOpenRegister,
  onOpenLogin,
  onSelectSponsor,
  onSponsorFound,
  onUpdateUser,
}) => {
  // For logged-in users: toggle between 'owner' (their card) and 'sponsor' (their sponsor's card)
  const [activeTab, setActiveTab] = useState<'owner' | 'sponsor'>(() => {
    if (!user) return 'sponsor';
    return initialMode || 'owner';
  });

  // Card flip & copy states
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  // Sponsor lookup & loaded sponsor state
  const [sponsorCard, setSponsorCard] = useState<User | null>(null);
  const [isLoadingSponsor, setIsLoadingSponsor] = useState<boolean>(false);
  const [searchInput, setSearchInput] = useState<string>('');
  const [searchError, setSearchError] = useState<string>('');
  const [showChangeSponsorForm, setShowChangeSponsorForm] = useState<boolean>(false);

  // Guest plan preview selector (when guest visits without a sponsor)
  const [previewPlanTheme, setPreviewPlanTheme] = useState<IdCardPlanTheme>(
    PUBLIC_PLAN_THEME_LIST[2] // Highlight ₹100 Pro by default
  );

  // 3D WebGL Studio vs Flat Interactive Flip Card switcher
  const [guest3DMode, setGuest3DMode] = useState<'studio' | 'card'>(() =>
    isModal ? 'card' : 'studio'
  );
  const [card3DMode, setCard3DMode] = useState<'card' | 'studio'>('card');

  // Owner's selected 3D avatar frame
  const ownerTheme = user ? getIdCardPlanTheme(user) : null;
  const [selectedFrame, setSelectedFrame] = useState<AvatarFrameType>(
    (user?.avatarFrame as AvatarFrameType) || ownerTheme?.defaultFrame || 'rainbow_vortex'
  );

  // Privacy Settings Panel State (Masked by default)
  const [showPrivacyPanel, setShowPrivacyPanel] = useState<boolean>(false);
  const [privacyToggles, setPrivacyToggles] = useState({
    hidePhone: user?.privacySettings?.hidePhone ?? true,
    hidePayment: user?.privacySettings?.hidePayment ?? true,
    hideEmail: user?.privacySettings?.hideEmail ?? true,
    hideSponsor: user?.privacySettings?.hideSponsor ?? true,
  });
  const [isSavingPrivacy, setIsSavingPrivacy] = useState<boolean>(false);
  const [privacySuccessMsg, setPrivacySuccessMsg] = useState<string>('');

  // Keep activeTab in sync when auth state or initialMode changes
  useEffect(() => {
    if (!user) {
      setActiveTab('sponsor');
    } else if (initialMode) {
      setActiveTab(initialMode);
    }
  }, [user?.memberId, initialMode]);

  // Sync owner's privacy toggles & frame
  useEffect(() => {
    if (user?.privacySettings) {
      setPrivacyToggles({
        hidePhone: user.privacySettings.hidePhone ?? true,
        hidePayment: user.privacySettings.hidePayment ?? true,
        hideEmail: user.privacySettings.hideEmail ?? true,
        hideSponsor: user.privacySettings.hideSponsor ?? true,
      });
    }
    if (user?.avatarFrame) {
      setSelectedFrame(user.avatarFrame);
    } else if (user) {
      setSelectedFrame(getIdCardPlanTheme(user).defaultFrame);
    }
  }, [user]);

  const loadSponsorById = useCallback(
    async (rawId: string, silentError = false): Promise<boolean> => {
      const term = rawId.trim().toUpperCase();
      if (!term) {
        if (!silentError) setSearchError('कृपया सही स्पॉन्सर आईडी दर्ज करें।');
        return false;
      }
      setIsLoadingSponsor(true);
      setSearchError('');
      try {
        const res = await api.checkSponsor(term);
        if (res.success && res.sponsor) {
          const masked = buildMaskedSponsorUser(res.sponsor);
          setSponsorCard(masked);
          setIsFlipped(false);
          setShowChangeSponsorForm(false);
          setSearchInput('');
          if (onSponsorFound) {
            onSponsorFound(masked.memberId);
          }
          return true;
        }
        if (!silentError) {
          setSearchError(
            res.message ||
              'यह स्पॉन्सर आईडी नहीं मिली। कृपया सही आईडी जांचें या नीचे से खुद रजिस्टर करें।'
          );
        }
        return false;
      } catch {
        if (!silentError) {
          setSearchError('स्पॉन्सर कार्ड लोड करने में समस्या आई। कृपया पुनः प्रयास करें।');
        }
        return false;
      } finally {
        setIsLoadingSponsor(false);
      }
    },
    [onSponsorFound]
  );

  // Auto-load referral sponsor for guests who arrived via ?ref=...
  useEffect(() => {
    if (!user && referralSponsorId && referralSponsorId.trim()) {
      const cleanRef = referralSponsorId.trim().toUpperCase();
      if (!sponsorCard || sponsorCard.memberId.toUpperCase() !== cleanRef) {
        void loadSponsorById(cleanRef, true);
      }
    }
  }, [user, referralSponsorId, loadSponsorById]);

  // Auto-load logged-in member's own sponsor when they switch to the Sponsor tab
  useEffect(() => {
    if (user && activeTab === 'sponsor' && !sponsorCard && !isLoadingSponsor) {
      const targetSponsorId =
        user.sponsorId && user.sponsorId !== 'SYSTEM' ? user.sponsorId : 'EMO10ADMIN01';
      void loadSponsorById(targetSponsorId, true);
    }
  }, [user, activeTab, sponsorCard, isLoadingSponsor, loadSponsorById]);

  // Determine which card is currently displayed
  const displayUser: User | null =
    user && activeTab === 'owner' ? user : sponsorCard;
  const isActualOwner = Boolean(
    user && activeTab === 'owner' && displayUser && user.memberId === displayUser.memberId && isOwner
  );
  const activeTheme = displayUser ? getIdCardPlanTheme(displayUser) : previewPlanTheme;

  // Generate QR code for currently displayed user
  useEffect(() => {
    if (!displayUser) {
      setQrDataUrl('');
      return;
    }
    const refUrl = displayUser.personalQrLink || buildReferralLink(displayUser.memberId);
    QRCode.toDataURL(refUrl, {
      width: 160,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [displayUser?.memberId, displayUser?.personalQrLink]);

  // Strict privacy masking helpers
  const getMaskedPhone = (phone?: string) => {
    if (!phone || phone.includes('*')) return '+91 ******';
    if (!isActualOwner || privacyToggles.hidePhone) {
      return phone.length > 4 ? `+91 ******${phone.slice(-4)}` : '+91 ******';
    }
    return phone;
  };

  const getMaskedPayment = (payment?: string) => {
    if (!payment || payment.includes('*')) return '****@upi';
    if (!isActualOwner || privacyToggles.hidePayment) {
      const parts = payment.split('@');
      return parts.length === 2 ? `****@${parts[1]}` : `****${payment.slice(-4)}`;
    }
    return payment;
  };

  const getMaskedEmail = (email?: string) => {
    if (!email) return 's***@emoneyo.online';
    if (!isActualOwner || privacyToggles.hideEmail) {
      const [name, domain] = email.split('@');
      return `${name ? name.charAt(0) : 's'}***@${domain || 'emoneyo.online'}`;
    }
    return email;
  };

  const getMaskedSponsor = (sponsorId?: string) => {
    if (!sponsorId) return 'EMO10ADMIN01';
    if (sponsorId === 'SYSTEM') return 'OFFICIAL HQ';
    if (!isActualOwner || privacyToggles.hideSponsor) {
      return sponsorId.length > 2 ? `EMO***${sponsorId.slice(-2)}` : 'EMO***';
    }
    return sponsorId;
  };

  const handleCopyMemberId = (id: string) => {
    void safeCopyText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleCopyReferralLink = (id: string) => {
    const link = buildReferralLink(id);
    void safeCopyText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadSponsorById(searchInput, false);
  };

  const handleJoinWithDisplayedSponsor = (sponsorId: string) => {
    if (onSelectSponsor) {
      onSelectSponsor(sponsorId);
      return;
    }
    if (onOpenRegister) {
      onOpenRegister(undefined, sponsorId);
    }
  };

  const handleSavePrivacySettings = async () => {
    if (!user) return;
    setIsSavingPrivacy(true);
    setPrivacySuccessMsg('');
    try {
      const data = await api.updateProfile(user.memberId, {
        privacySettings: privacyToggles,
      });
      if (data.success && data.user) {
        if (onUpdateUser) onUpdateUser(data.user);
        setPrivacySuccessMsg('गोपनीयता सेटिंग्स सुरक्षित रूप से सहेजी गईं!');
        setTimeout(() => {
          setShowPrivacyPanel(false);
          setPrivacySuccessMsg('');
        }, 1100);
      }
    } catch {
      // ignore
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  // High-Resolution Plan-Tiered PNG Download (Owner Only)
  const handleDownloadCard = async () => {
    if (!isActualOwner || !displayUser) return;
    setIsDownloading(true);
    try {
      const theme = getIdCardPlanTheme(displayUser);
      const { canvas: tc } = theme;
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 620;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background gradient matched to user's plan
      const bgGrad = ctx.createLinearGradient(0, 0, 1000, 620);
      bgGrad.addColorStop(0, tc.bgStops[0]);
      bgGrad.addColorStop(0.5, tc.bgStops[1]);
      bgGrad.addColorStop(1, tc.bgStops[2]);
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(0, 0, 1000, 620, [32]);
      ctx.fill();

      // Plan foil border
      ctx.lineWidth = 6;
      ctx.strokeStyle = tc.borderHex;
      ctx.beginPath();
      ctx.roundRect(4, 4, 992, 612, [30]);
      ctx.stroke();

      // Header Banner
      const headerGrad = ctx.createLinearGradient(0, 0, 1000, 0);
      headerGrad.addColorStop(0, tc.headerStops[0]);
      headerGrad.addColorStop(1, tc.headerStops[1]);
      ctx.fillStyle = headerGrad;
      ctx.fillRect(6, 6, 988, 108);

      // Accent trim line
      ctx.fillStyle = tc.borderHex;
      ctx.fillRect(6, 112, 988, 5);

      // Brand Header Text
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('EmoneyO - EARN MONEY ONLINE', 52, 58);

      ctx.fillStyle = tc.accentHex;
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(
        `OFFICIAL DIGITAL ID CARD  •  ${theme.tierCode} TIER (${theme.priceLabel})`,
        52,
        90
      );

      // Status Pill
      ctx.fillStyle = displayUser.verificationStatus === 'approved' ? '#10B981' : '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(775, 24, 185, 34, [17]);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        displayUser.verificationStatus === 'approved' ? '✓ VERIFIED ACTIVE' : 'PENDING APPROVAL',
        867,
        46
      );

      // Plan Tier Badge
      ctx.fillStyle = tc.badgeBgHex;
      ctx.beginPath();
      ctx.roundRect(775, 66, 185, 30, [15]);
      ctx.fill();
      ctx.fillStyle = tc.badgeTextHex;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${theme.tierCode} • ${theme.priceLabel}`, 867, 86);
      ctx.textAlign = 'left';

      // Avatar circle
      const avatarX = 140;
      const avatarY = 275;
      const avatarR = 86;
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = tc.borderHex;
      ctx.stroke();
      ctx.clip();

      if (displayUser.profilePic) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
          img.src = displayUser.profilePic!;
        });
        ctx.drawImage(img, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
      } else {
        ctx.fillStyle = tc.headerStops[0];
        ctx.fillRect(avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 64px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(displayUser.name?.charAt(0)?.toUpperCase() || 'E', avatarX, avatarY + 22);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      // Member Details
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('MEMBER NAME', 270, 178);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(displayUser.name || 'Member', 270, 216);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('OFFICIAL MEMBER ID', 270, 266);
      ctx.fillStyle = tc.idHex;
      ctx.font = 'bold 30px monospace';
      ctx.fillText(displayUser.memberId, 270, 302);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('ACTIVE PLAN & TIER', 270, 352);
      ctx.fillStyle = tc.planHex;
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText(
        `${displayUser.planName || theme.tierSubtitle} (${theme.priceLabel})`,
        270,
        382
      );

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('SPONSOR ID', 270, 428);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(getMaskedSponsor(displayUser.sponsorId), 270, 456);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '15px sans-serif';
      ctx.fillText(
        `Mobile: ${getMaskedPhone(displayUser.phone)}   |   UPI: ${getMaskedPayment(displayUser.paymentAddress)}`,
        270,
        498
      );

      // QR Code on right
      if (qrDataUrl) {
        const qrImg = new Image();
        await new Promise((resolve) => {
          qrImg.onload = resolve;
          qrImg.onerror = resolve;
          qrImg.src = qrDataUrl;
        });
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(755, 168, 195, 240, [18]);
        ctx.fill();
        ctx.drawImage(qrImg, 773, 184, 160, 160);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SCAN TO JOIN', 852, 370);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(displayUser.memberId, 852, 392);
        ctx.textAlign = 'left';
      }

      // Crisp Footer Strip with Platform Name, Office Address & Complaint Helpline
      ctx.fillStyle = tc.footerHex;
      ctx.fillRect(6, 534, 988, 80);
      ctx.fillStyle = tc.borderHex;
      ctx.fillRect(6, 534, 988, 2);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(
        `EmoneyO Technologies Network  •  Helpline: ${helplineEmail && !helplineEmail.includes('@') ? helplineEmail : 'In-App Support Desk'}`,
        42,
        566
      );
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '13px sans-serif';
      ctx.fillText(
        `Office: Plot No. 42, Digital Hub Tower, Gandhi Maidan Road, Patna, Bihar - 800001 (India)  •  Telegram: @NEWUSERHELPLINE`,
        42,
        594
      );

      const link = document.createElement('a');
      link.download = `EmoneyO_${theme.tierCode}_ID_${displayUser.memberId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      // ignore
    } finally {
      setIsDownloading(false);
    }
  };

  // ==================== LOADING STATE (auto-fetching referral sponsor) ====================
  if (!displayUser && isLoadingSponsor) {
    return (
      <div className="w-full max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <h3 className="text-base font-black text-slate-900">
          स्पॉन्सर का डिजिटल आईडी कार्ड लोड हो रहा है...
        </h3>
        <p className="text-xs text-slate-600 mt-1">
          कृपया प्रतीक्षा करें, हम प्लान व सत्यापन विवरण ला रहे हैं।
        </p>
      </div>
    );
  }

  // ==================== GUEST WITHOUT SPONSOR: CLEAN ATTRACTIVE POPUP ====================
  if (!displayUser) {
    const sampleCardId =
      previewPlanTheme.key === 'normal_10'
        ? 'EMO10YOU01'
        : previewPlanTheme.key === 'normal_50'
        ? 'EMO50YOU01'
        : previewPlanTheme.key === 'normal_100'
        ? 'EMO100PRO1'
        : previewPlanTheme.key === 'fast_100'
        ? 'EMO100SLV1'
        : previewPlanTheme.key === 'fast_500'
        ? 'EMO500GLD1'
        : 'EMO1KPLT01';

    return (
      <div className={`w-full ${isModal ? 'max-w-lg' : 'max-w-2xl'} mx-auto`}>
        <div
          className={`w-full bg-white text-slate-900 ${
            isModal ? '' : 'card-3d-light rounded-3xl p-4 sm:p-6'
          } text-left`}
        >
          {/* Header */}
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <EmoLogo variant="badge" size={46} />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-slate-900 leading-tight flex items-center gap-1.5 flex-wrap">
                <EmoneyOSpan size="base" />
                <span>डिजिटल आईडी कार्ड</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                स्पॉन्सर का ID कार्ड देखें या खुद रजिस्टर कर अपना कार्ड पाएं
              </p>
            </div>
          </div>

          {/* Step 1: Enter Sponsor ID */}
          <form onSubmit={handleSearchSubmit} className="mt-4">
            <label className="block text-xs font-extrabold text-slate-800 mb-1.5 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>स्पॉन्सर ID दर्ज करें (Sponsor ID है तो)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="जैसे: EMO10ADMIN01 या @username"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value.toUpperCase());
                  if (searchError) setSearchError('');
                }}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-600 uppercase font-mono"
              />
              <button
                type="submit"
                disabled={isLoadingSponsor}
                className="px-4 py-2.5 btn-3d-blue text-white font-black text-xs sm:text-sm rounded-xl transition-all shrink-0 flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {isLoadingSponsor ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>कार्ड देखें</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
            {searchError && (
              <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs font-semibold text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{searchError}</span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>ऑफिशियल कार्ड देखना चाहते हैं?</span>
              <button
                type="button"
                onClick={() => void loadSponsorById('EMO10ADMIN01', false)}
                className="font-bold text-blue-700 hover:underline whitespace-nowrap"
              >
                हेड ऑफिस ID कार्ड देखें →
              </button>
            </div>
          </form>

          {/* Divider */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
                स्पॉन्सर ID नहीं है?
              </span>
            </div>
          </div>

          {/* Interactive Plan-Tiered Card Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>हर प्लान का अलग डिजिटल ID कार्ड</span>
              </p>
              <span className="text-[11px] font-extrabold text-slate-600 tabular-nums">
                {previewPlanTheme.priceLabel}
              </span>
            </div>

            {/* 6 Plan Selector Chips */}
            <div className="grid grid-cols-3 gap-1.5">
              {PUBLIC_PLAN_THEME_LIST.map((t) => {
                const active = previewPlanTheme.key === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setPreviewPlanTheme(t)}
                    className={`px-2 py-1.5 rounded-xl border text-[11px] font-extrabold transition-all text-center leading-tight active:scale-95 ${
                      active
                        ? t.chipButtonActiveClass
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block tabular-nums">{t.priceLabel}</span>
                    <span className="block text-[9.5px] font-bold opacity-90 truncate">
                      {t.tierCode}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Interactive Plan Preview Mode Switcher */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-bold text-slate-600">
                {guest3DMode === 'studio'
                  ? '360° घुमाएँ · लेयर एक्सप्लोर करें'
                  : 'कॉम्पैक्ट 3D टिल्ट प्रिव्यू'}
              </span>
              <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setGuest3DMode('studio')}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                    guest3DMode === 'studio'
                      ? 'bg-slate-900 text-amber-300 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  <span>360° 3D Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGuest3DMode('card')}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all cursor-pointer ${
                    guest3DMode === 'card'
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Flat Preview
                </button>
              </div>
            </div>

            {guest3DMode === 'studio' ? (
              <InteractiveIdCard3DViewer
                compact
                name="आपका नाम यहाँ"
                memberId={sampleCardId}
                planTitle={previewPlanTheme.tierSubtitle}
                priceLabel={previewPlanTheme.priceLabel}
                categoryLabel={previewPlanTheme.categoryLabel}
                statusLabel="SAMPLE 3D PASS"
                sponsorId="EMO10ADMIN01"
                email={helplineEmail && !helplineEmail.includes('@') ? helplineEmail : 'In-App Support Desk'}
                officeLine={PLATFORM_OFFICE_DETAILS.fullAddress}
                initialFinish={mapThemeToFinish(previewPlanTheme.key)}
              />
            ) : (
              /* Live Compact Plan Card Preview with CSS 3D Pointer Tilt */
              <Tilt3DCard maxTilt={6} glareOpacity={0.16} className="rounded-2xl">
                <div
                  className={`relative rounded-2xl overflow-hidden border-2 ${previewPlanTheme.borderClass} ${previewPlanTheme.frontBgClass} text-white p-3.5 shadow-lg transition-all duration-300`}
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${previewPlanTheme.accentStripClass}`}
                  />
                  <div
                    className={`absolute -right-6 -bottom-6 w-28 h-28 rounded-full blur-2xl pointer-events-none ${previewPlanTheme.glowClass}`}
                  />

                  <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-white/15">
                    <div className="flex items-center gap-2 min-w-0">
                      <EmoLogo variant="badge" size={26} />
                      <div className="leading-none">
                        <p className="text-xs font-black rainbow-text">EmoneyO</p>
                        <p className="text-[8px] font-bold text-amber-200 mt-0.5">
                          EARN MONEY ONLINE
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[9.5px] font-black px-2 py-0.5 rounded-md uppercase tracking-wide whitespace-nowrap ${previewPlanTheme.tierBadgeClass}`}
                    >
                      {previewPlanTheme.tierCode} • {previewPlanTheme.priceLabel}
                    </span>
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-white/15 border-2 border-white/40 flex items-center justify-center text-sm font-black shrink-0">
                        YOU
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-white truncate">आपका नाम यहाँ</p>
                        <p className={`text-[11px] font-mono font-bold ${previewPlanTheme.idTextClass}`}>
                          {sampleCardId}
                        </p>
                        <p className={`text-[10px] font-semibold truncate ${previewPlanTheme.planTextClass}`}>
                          {previewPlanTheme.tierSubtitle} ({previewPlanTheme.priceLabel})
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black bg-emerald-400 text-slate-950 px-1.5 py-0.5 rounded">
                        <BadgeCheck className="w-2.5 h-2.5" />
                        SAMPLE
                      </span>
                      <p className="text-[8.5px] text-white/75 mt-1 font-medium">
                        3D + QR + PNG
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 pt-1.5 border-t border-white/10 flex items-center justify-between text-[9px] text-white/80">
                    <span className="truncate">{previewPlanTheme.categoryLabel}</span>
                    <span className="font-semibold text-white whitespace-nowrap">
                      रजिस्ट्रेशन पर तुरंत मिलेगा
                    </span>
                  </div>
                </div>
              </Tilt3DCard>
            )}

            {/* Primary & Secondary CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenRegister?.(previewPlanTheme.planId, 'EMO10ADMIN01')}
                className="w-full py-3 px-4 btn-3d-gold text-slate-950 font-black text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>खुद रजिस्टर करें ({previewPlanTheme.priceLabel})</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenLogin?.()}
                className="w-full py-3 px-4 btn-3d-slate text-white font-bold text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0 text-sky-300" />
                <span>पहले से ID है? लॉगिन करें</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== CARD DISPLAY VIEW (OWNER OR SPONSOR) ====================
  const activeFrame: AvatarFrameType = isActualOwner
    ? selectedFrame
    : (displayUser.avatarFrame as AvatarFrameType) || activeTheme.defaultFrame;
  const referralUrl = buildReferralLink(displayUser.memberId);

  return (
    <div
      className={`w-full ${
        card3DMode === 'studio' && !isModal ? 'max-w-2xl' : 'max-w-md'
      } mx-auto flex flex-col items-center transition-all`}
    >
      {/* Logged-in Member 2-Tab Switcher: My Card vs Sponsor Card */}
      {user && (
        <div className="w-full grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200 mb-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('owner');
              setIsFlipped(false);
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'owner'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BadgeCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="truncate">मेरा कार्ड ({ownerTheme?.priceLabel})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('sponsor');
              setIsFlipped(false);
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'sponsor'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">स्पॉन्सर कार्ड</span>
          </button>
        </div>
      )}

      {/* Sponsor Context Strip (when viewing a Sponsor's card) */}
      {!isActualOwner && (
        <div className="w-full bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 mb-3 flex items-center justify-between gap-2 text-left">
          <div className="flex items-start gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-amber-950 truncate">
                सत्यापित स्पॉन्सर कार्ड: {displayUser.name}
              </p>
              <p className="text-[11px] text-amber-800 leading-snug">
                निजी जानकारी सुरक्षा हेतु मास्क्ड (Masked) है।
              </p>
            </div>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => {
                setSponsorCard(null);
                setSearchError('');
                setShowChangeSponsorForm(false);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100 whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>बदलें</span>
            </button>
          )}
        </div>
      )}

      {/* Active Plan Tier Summary Line */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-1 mb-2">
        <span
          className={`text-[11px] font-extrabold flex items-center gap-1.5 ${
            isModal ? 'text-slate-700' : 'text-slate-200'
          }`}
        >
          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{activeTheme.tierLabelHi}</span>
          <span className={isModal ? 'text-slate-400' : 'text-slate-500'}>·</span>
          <span className={`${isModal ? 'text-blue-700' : 'text-amber-300'} tabular-nums`}>
            {activeTheme.priceLabel}
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <div
            className={`inline-flex items-center p-0.5 rounded-lg border ${
              isModal
                ? 'bg-slate-100 border-slate-200'
                : 'bg-slate-900/90 border-blue-400/25'
            }`}
          >
            <button
              type="button"
              onClick={() => setCard3DMode('card')}
              className={`px-2 py-0.5 rounded-md text-[10px] font-black transition-all cursor-pointer ${
                card3DMode === 'card'
                  ? isModal
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'bg-blue-600 text-white shadow-xs'
                  : isModal
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Flip Card
            </button>
            <button
              type="button"
              onClick={() => setCard3DMode('studio')}
              className={`px-2 py-0.5 rounded-md text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                card3DMode === 'studio'
                  ? 'bg-amber-400 text-slate-950 shadow-xs'
                  : isModal
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-amber-300 hover:text-amber-200'
              }`}
            >
              <Box className="w-3 h-3" />
              <span>360° 3D Studio</span>
            </button>
          </div>
          {card3DMode === 'card' && (
            <button
              type="button"
              onClick={() => setIsFlipped((prev) => !prev)}
              className={`text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                isModal
                  ? 'text-slate-600 hover:text-blue-700'
                  : 'text-sky-300 hover:text-amber-300'
              }`}
            >
              <RotateCw className="w-3 h-3" />
              <span>{isFlipped ? 'सामने देखें' : 'पीछे देखें'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Owner Toolbar: 3D Frame Selector & Privacy Settings */}
      {isActualOwner && (
        <div className="w-full bg-white p-2 rounded-2xl shadow-xs border border-slate-200 mb-3 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none min-w-0 flex-1 py-0.5">
            {ALL_AVATAR_FRAMES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFrame(f.id);
                  if (user && onUpdateUser) {
                    api.updateProfile(user.memberId, { avatarFrame: f.id }).then((res) => {
                      if (res.success && res.user) onUpdateUser(res.user);
                    });
                  }
                }}
                title={f.desc}
                className={`px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold whitespace-nowrap transition-all flex items-center gap-1 shrink-0 ${
                  selectedFrame === f.id
                    ? 'bg-slate-900 text-amber-300 shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{f.icon}</span>
                <span>{f.hindiName.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowPrivacyPanel(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-900 text-amber-300 hover:bg-slate-800 active:scale-95 transition-all shrink-0"
          >
            <Lock className="w-3 h-3" />
            <span>प्राइवेसी</span>
          </button>
        </div>
      )}

      {/* ==================== 360° WEBGL STUDIO OR 3D FLIP PLAN-TIERED ID CARD ==================== */}
      {card3DMode === 'studio' ? (
        <div className="w-full">
          <InteractiveIdCard3DViewer
            compact={isModal}
            name={displayUser.name}
            memberId={displayUser.memberId}
            planTitle={displayUser.planName}
            priceLabel={activeTheme.priceLabel}
            categoryLabel={activeTheme.categoryLabel}
            statusLabel={
              displayUser.verificationStatus === 'approved' ? 'Verified' : 'Pending'
            }
            sponsorId={displayUser.sponsorId || 'EMO10ADMIN01'}
            email={helplineEmail && !helplineEmail.includes('@') ? helplineEmail : 'In-App Support Desk'}
            officeLine={PLATFORM_OFFICE_DETAILS.fullAddress}
            qrDataUrl={qrDataUrl}
            avatarUrl={displayUser.profilePic}
            initialFinish={mapThemeToFinish(activeTheme.key)}
          />
        </div>
      ) : (
        <Tilt3DCard maxTilt={5.5} glareOpacity={0.14} className="w-full rounded-3xl">
          <div
            className="w-full perspective-1000 select-none cursor-pointer"
            onClick={() => setIsFlipped((prev) => !prev)}
          >
            <div
              className={`relative w-full min-h-[268px] sm:min-h-[286px] transition-transform duration-700 transform-style-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
          {/* ---------- FRONT FACE ---------- */}
          <div
            className={`absolute inset-0 backface-hidden rounded-3xl overflow-hidden shadow-2xl border-2 ${activeTheme.borderClass} ${activeTheme.frontBgClass} text-white p-3.5 sm:p-5 flex flex-col justify-between`}
          >
            {/* Plan Accent Top Bar */}
            <div
              className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${activeTheme.accentStripClass}`}
            />
            {/* Ambient Plan Glow & Watermark */}
            <div
              className={`absolute -right-10 -bottom-10 w-44 h-44 rounded-full blur-3xl pointer-events-none ${activeTheme.glowClass}`}
            />
            <div className="absolute -right-8 -bottom-8 pointer-events-none opacity-10">
              <EmoLogo variant="badge" size={200} />
            </div>

            {/* Top Header Row */}
            <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/15 pb-2 pt-0.5">
              <EmoLogo variant="idcard" size={32} />
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span
                  className={`text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider leading-none ${
                    displayUser.verificationStatus === 'approved'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {displayUser.verificationStatus === 'approved' ? '✓ VERIFIED' : 'PENDING'}
                </span>
                <span
                  className={`text-[8.5px] sm:text-[9.5px] font-black px-2 py-0.5 rounded-md uppercase tracking-wide leading-none tabular-nums ${activeTheme.tierBadgeClass}`}
                >
                  {activeTheme.tierCode} • {activeTheme.priceLabel}
                </span>
              </div>
            </div>

            {/* Middle Body: Avatar + Identity */}
            <div className="relative z-10 flex items-center gap-3 sm:gap-4 my-auto py-2">
              <LiveAvatarFrame
                frame={activeFrame}
                profilePic={displayUser.profilePic}
                name={displayUser.name}
                size="md"
                badge={
                  <div className={`${activeTheme.avatarBadgeClass} p-1 rounded-full shadow-md`}>
                    {isActualOwner ? (
                      <ShieldCheck className="w-3 h-3 stroke-[2.5]" />
                    ) : (
                      <Crown className="w-3 h-3 stroke-[2.5]" />
                    )}
                  </div>
                }
              />

              <div className="flex-1 min-w-0 text-left">
                <h3 className="text-base sm:text-lg font-black text-white truncate leading-tight">
                  {displayUser.name}
                </h3>

                {/* Member ID + Copy */}
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`text-xs sm:text-sm font-black tracking-wider font-mono truncate ${activeTheme.idTextClass}`}
                  >
                    {displayUser.memberId}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyMemberId(displayUser.memberId);
                    }}
                    title="आईडी कॉपी करें"
                    className="p-1 rounded-md bg-white/10 hover:bg-white/25 active:scale-90 transition-all text-white shrink-0"
                  >
                    {copiedId ? (
                      <Check className="w-3 h-3 text-emerald-300" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>

                {/* Plan & Sponsor Info */}
                <div className="mt-1 space-y-0.5 text-[11px] leading-snug">
                  <p className="truncate text-white/90">
                    <span className="text-white/60">प्लान: </span>
                    <span className={`font-extrabold ${activeTheme.planTextClass}`}>
                      {displayUser.planName || activeTheme.tierSubtitle}
                    </span>
                  </p>
                  <p className="truncate text-white/85 text-[10.5px]">
                    <span className="text-white/60">
                      {isActualOwner ? 'स्पॉन्सर: ' : 'स्टेटस: '}
                    </span>
                    <span className="font-bold font-mono text-white">
                      {isActualOwner
                        ? getMaskedSponsor(displayUser.sponsorId)
                        : 'AUTHORIZED SPONSOR'}
                    </span>
                  </p>
                  <p className="truncate text-[10px] text-white/75 flex items-center gap-1 font-mono">
                    <Phone className="w-2.5 h-2.5 shrink-0" />
                    <span>{getMaskedPhone(displayUser.phone)}</span>
                    <span className="opacity-50">|</span>
                    <CreditCard className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{getMaskedPayment(displayUser.paymentAddress)}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Row: QR + Clear Platform Contact Strip */}
            <div className="relative z-10 flex items-center justify-between gap-2 border-t border-white/15 pt-2">
              <div className="flex items-center gap-2 min-w-0">
                {qrDataUrl && (
                  <div className="bg-white p-1 rounded-lg shrink-0 shadow-md">
                    <img
                      src={qrDataUrl}
                      alt="Referral QR Code"
                      className="w-10 h-10 sm:w-11 sm:h-11 object-contain"
                    />
                  </div>
                )}
                <div className="leading-tight text-left min-w-0">
                  <p className={`text-[10px] font-black tracking-wide truncate ${activeTheme.qrLabelClass}`}>
                    {isActualOwner ? 'रेफरल व अर्निंग QR' : 'स्पॉन्सर जॉइनिंग QR'}
                  </p>
                  <p className="text-[9px] text-white/80 truncate">
                    {PLATFORM_OFFICE_DETAILS.brandName} • {helplineEmail && !helplineEmail.includes('@') ? helplineEmail : 'In-App Support Desk'}
                  </p>
                  <p className="text-[8.5px] text-white/65 truncate">
                    पटना, बिहार - 800001
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[9.5px] font-bold text-white/90 bg-white/10 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
                <RotateCw className="w-3 h-3" />
                <span>पलटें</span>
              </div>
            </div>
          </div>

          {/* ---------- BACK FACE ---------- */}
          <div
            className={`absolute inset-0 backface-hidden rotate-y-180 rounded-3xl overflow-hidden shadow-2xl border-2 ${activeTheme.backBorderClass} ${activeTheme.backBgClass} text-white p-3.5 sm:p-5 flex flex-col justify-between text-left`}
          >
            <div
              className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${activeTheme.accentStripClass}`}
            />

            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2 pt-0.5">
              <span className={`text-[10.5px] sm:text-xs font-black uppercase tracking-wide ${activeTheme.qrLabelClass}`}>
                नियम, पता एवं शिकायत डेस्क
              </span>
              <span className="text-[9.5px] font-mono font-bold text-white/80">
                {activeTheme.tierCode} • {activeTheme.priceLabel}
              </span>
            </div>

            <div className="text-[10.5px] sm:text-[11px] text-white/90 space-y-1.5 my-auto leading-snug py-1">
              <p>
                <strong className="text-white">प्लेटफॉर्म:</strong>{' '}
                {PLATFORM_OFFICE_DETAILS.legalName} ({PLATFORM_OFFICE_DETAILS.brandName})
              </p>
              <p className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">पता:</strong> {PLATFORM_OFFICE_DETAILS.fullAddress}
                </span>
              </p>
              <p className="flex items-start gap-1.5 break-all">
                <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">हेल्पलाइन / शिकायत:</strong> {helplineEmail && !helplineEmail.includes('@') ? helplineEmail : 'In-App Support Desk'}
                </span>
              </p>
              <p className="text-[10px] text-white/75 pt-0.5">
                • Telegram सपोर्ट: <strong className="text-white">{PLATFORM_OFFICE_DETAILS.telegramHandle}</strong> • निजी डेटा गोपनीयता नीति के अंतर्गत सुरक्षित है।
              </p>
            </div>

            <div className="border-t border-white/15 pt-2 flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-0.5 h-5">
                  {[...Array(28)].map((_, i) => (
                    <div
                      key={i}
                      className={`h-full ${
                        i % 3 === 0 ? 'w-1 bg-white' : i % 2 === 0 ? 'w-0.5 bg-white/50' : 'w-1.5 bg-white/90'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[9px] font-mono text-white/75 tracking-wider mt-0.5 truncate">
                  {displayUser.memberId}-VERIFIED
                </span>
              </div>

              <div className="flex items-center gap-1 text-[9.5px] font-bold text-white/90 bg-white/10 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
                <RotateCw className="w-3 h-3" />
                <span>सामने देखें</span>
              </div>
            </div>
          </div>
            </div>
          </div>
        </Tilt3DCard>
      )}

      {/* ==================== ACTION BUTTONS BELOW CARD ==================== */}
      <div className="w-full mt-3.5 space-y-2.5">
        {isActualOwner ? (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCard}
                disabled={isDownloading}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-50"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {isDownloading
                    ? 'कार्ड बन रहा है...'
                    : `${activeTheme.tierCode} कार्ड डाउनलोड (PNG)`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyMemberId(displayUser.memberId)}
                className="px-3.5 py-3 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 shrink-0"
                title="मेंबर आईडी कॉपी करें"
              >
                {copiedId ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedId ? 'कॉपी' : 'ID'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleCopyReferralLink(displayUser.memberId)}
              className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">आपका रेफरल लिंक कॉपी हो गया!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-blue-600" />
                  <span>अपना रेफरल लिंक कॉपी करें (?ref={displayUser.memberId})</span>
                </>
              )}
            </button>
          </>
        ) : (
          <>
            {/* Primary Join button for guests viewing sponsor's card */}
            {!user && (
              <button
                type="button"
                onClick={() => handleJoinWithDisplayedSponsor(displayUser.memberId)}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-orange-400 hover:from-amber-600 hover:to-orange-500 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>इस स्पॉन्सर से जुड़ें और अपना कार्ड पाएं</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopyReferralLink(displayUser.memberId)}
                className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>लिंक कॉपी हुआ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>रेफरल लिंक कॉपी</span>
                  </>
                )}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `नमस्ते, मैं EmoneyO प्लेटफॉर्म में स्पॉन्सर आईडी ${displayUser.memberId} के माध्यम से जुड़ना चाहता हूँ। लिंक: ${referralUrl}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp संपर्क</span>
              </a>
            </div>

            {!user && (
              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setShowChangeSponsorForm((prev) => !prev)}
                  className={`font-bold hover:underline flex items-center gap-1 cursor-pointer ${
                    isModal ? 'text-blue-700' : 'text-sky-300'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{showChangeSponsorForm ? 'खोज बंद करें' : 'दूसरा स्पॉन्सर खोजें'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLogin?.()}
                  className={`font-bold cursor-pointer ${
                    isModal
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  पहले से ID है? लॉगिन →
                </button>
              </div>
            )}

            <p
              className={`text-[11px] text-center ${
                isModal ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              सुरक्षा नीति: केवल अपना व्यक्तिगत आईडी कार्ड ही PNG में डाउनलोड किया जा सकता है।
            </p>
          </>
        )}

        {/* Inline Sponsor Lookup Bar (collapsed toggle for guests viewing a card, or always compact under Sponsor tab for members) */}
        {(showChangeSponsorForm || (user && activeTab === 'sponsor')) && (
          <form
            onSubmit={handleSearchSubmit}
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-left"
          >
            <label className="block text-[11px] font-extrabold text-slate-700 mb-1.5">
              अन्य स्पॉन्सर आईडी का कार्ड देखें
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="स्पॉन्सर ID डालें (जैसे EMO10ADMIN01)"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value.toUpperCase());
                  if (searchError) setSearchError('');
                }}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold uppercase font-mono focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={isLoadingSponsor}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shrink-0 flex items-center gap-1"
              >
                {isLoadingSponsor ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>खोजें</span>
              </button>
            </div>
            {searchError && (
              <p className="text-xs text-rose-600 font-semibold mt-1.5">{searchError}</p>
            )}
          </form>
        )}
      </div>

      {/* ==================== PRIVACY SETTINGS MODAL (OWNER ONLY) ==================== */}
      {showPrivacyPanel && isActualOwner && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 animate-in fade-in">
          <div className="bg-white text-slate-900 rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden flex flex-col border border-slate-200 text-left">
            <div className="bg-slate-900 px-4 py-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-300" />
                <h3 className="font-black text-sm">आईडी कार्ड गोपनीयता सेटिंग्स</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacyPanel(false)}
                className="p-1 rounded-full hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                चुनें कि आपके डिजिटल आईडी कार्ड और PNG डाउनलोड पर कौन सी जानकारी छुपाई जाए:
              </p>

              {privacySuccessMsg && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{privacySuccessMsg}</span>
                </div>
              )}

              <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <div className="flex items-start gap-2.5 min-w-0 pr-2">
                  <Phone className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900">मोबाइल नंबर छुपाएं</p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {privacyToggles.hidePhone ? getMaskedPhone(displayUser.phone) : displayUser.phone}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hidePhone}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hidePhone: e.target.checked }))
                  }
                  className="w-5 h-5 accent-blue-600 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <div className="flex items-start gap-2.5 min-w-0 pr-2">
                  <CreditCard className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900">UPI / पेमेंट पता छुपाएं</p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {privacyToggles.hidePayment
                        ? getMaskedPayment(displayUser.paymentAddress)
                        : displayUser.paymentAddress}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hidePayment}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hidePayment: e.target.checked }))
                  }
                  className="w-5 h-5 accent-blue-600 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <div className="flex items-start gap-2.5 min-w-0 pr-2">
                  <Mail className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900">ईमेल पता मास्क करें</p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {privacyToggles.hideEmail ? getMaskedEmail(displayUser.email) : displayUser.email}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hideEmail}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hideEmail: e.target.checked }))
                  }
                  className="w-5 h-5 accent-blue-600 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <div className="flex items-start gap-2.5 min-w-0 pr-2">
                  <UserCheck className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900">स्पॉन्सर ID मास्क करें</p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {privacyToggles.hideSponsor
                        ? getMaskedSponsor(displayUser.sponsorId)
                        : displayUser.sponsorId}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hideSponsor}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hideSponsor: e.target.checked }))
                  }
                  className="w-5 h-5 accent-blue-600 shrink-0"
                />
              </label>
            </div>

            <div className="p-3 bg-slate-100 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => setShowPrivacyPanel(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-200"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={isSavingPrivacy}
                onClick={handleSavePrivacySettings}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black disabled:opacity-50"
              >
                {isSavingPrivacy ? 'सहेज रहे...' : 'सेटिंग्स सेव करें'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
