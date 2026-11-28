import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  Check,
  Download,
  RotateCw,
  Flame,
  Droplets,
  Crown,
  ShieldCheck,
  Sparkles,
  Phone,
  Mail,
  Share2,
  Lock,
  ExternalLink,
  MessageCircle,
  HelpCircle,
  Eye,
  EyeOff,
  Sliders,
  X,
  CreditCard,
  UserCheck,
  UserPlus,
  ArrowRight,
  Search,
} from 'lucide-react';
import { User, AvatarFrameType } from '../types';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { api } from '../services/api';

interface DigitalIdCardProps {
  user: User | null;
  isOwner?: boolean;
  onOpenRegister?: () => void;
  onOpenLogin?: () => void;
  onSelectSponsor?: (sponsorId: string) => void;
  onUpdateUser?: (updated: User) => void;
}

export const DigitalIdCard: React.FC<DigitalIdCardProps> = ({
  user,
  isOwner = true,
  onOpenRegister,
  onOpenLogin,
  onSelectSponsor,
  onUpdateUser,
}) => {
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [selectedFrame, setSelectedFrame] = useState<AvatarFrameType>(
    (user?.avatarFrame as AvatarFrameType) || 'rainbow_vortex'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [searchSponsorInput, setSearchSponsorInput] = useState<string>('');
  const [searchError, setSearchError] = useState<string>('');
  const [guestSponsor, setGuestSponsor] = useState<any>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Searched Sponsor Popup Window Modal State
  const [searchedSponsor, setSearchedSponsor] = useState<User | null>(null);
  const [isSponsorModalOpen, setIsSponsorModalOpen] = useState<boolean>(false);
  const [sponsorCardFlipped, setSponsorCardFlipped] = useState<boolean>(false);
  const [sponsorQrDataUrl, setSponsorQrDataUrl] = useState<string>('');
  const [sponsorCopiedLink, setSponsorCopiedLink] = useState<boolean>(false);
  const [sponsorCopiedId, setSponsorCopiedId] = useState<boolean>(false);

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

  const cardRef = useRef<HTMLDivElement | null>(null);

  // Active user data (either logged in user or searched guest sponsor)
  const displayUser = user || guestSponsor;
  // Strict Owner verification: Only the actual member who owns this card is the owner
  const isActualOwner = Boolean(user && displayUser && user.memberId === displayUser.memberId && isOwner);

  // Sync privacy state with user object
  useEffect(() => {
    if (user?.privacySettings) {
      setPrivacyToggles({
        hidePhone: user.privacySettings.hidePhone ?? true,
        hidePayment: user.privacySettings.hidePayment ?? true,
        hideEmail: user.privacySettings.hideEmail ?? true,
        hideSponsor: user.privacySettings.hideSponsor ?? true,
      });
    }
  }, [user]);

  // Generate QR Code
  useEffect(() => {
    if (!displayUser) return;
    const refUrl = displayUser.personalQrLink || `${window.location.origin}?ref=${displayUser.memberId}`;
    QRCode.toDataURL(refUrl, {
      width: 140,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('QR code error:', err));
  }, [displayUser]);

  // Sync frame with user setting if user changes
  useEffect(() => {
    if (user?.avatarFrame) {
      setSelectedFrame(user.avatarFrame);
    }
  }, [user]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Masking helpers: STRICTLY MASKED for any non-owner / searched sponsor
  const getMaskedPhone = (phone?: string) => {
    if (!phone) return '********';
    // If not owner, ALWAYS mask strictly by default
    if (!isActualOwner) {
      return phone.length > 4 ? `+91 ******${phone.slice(-4)}` : '******45';
    }
    // If owner, check owner's preference (default is masked)
    if (!privacyToggles.hidePhone) return phone;
    return phone.length > 4 ? `+91 ******${phone.slice(-4)}` : '******';
  };

  const getMaskedPayment = (payment?: string) => {
    if (!payment) return '******';
    if (!isActualOwner) return '****@upi';
    if (!privacyToggles.hidePayment) return payment;
    const parts = payment.split('@');
    if (parts.length === 2) {
      return `****@${parts[1]}`;
    }
    return `****${payment.slice(-4)}`;
  };

  const getMaskedEmail = (email?: string) => {
    if (!email) return 's***@emoneyo.online';
    if (!isActualOwner) {
      const [name, domain] = email.split('@');
      return `${name ? name.charAt(0) : 's'}***@${domain || 'emoneyo.online'}`;
    }
    if (!privacyToggles.hideEmail) return email;
    const [name, domain] = email.split('@');
    return `${name.charAt(0)}***@${domain || 'emoneyo.online'}`;
  };

  const getMaskedSponsor = (sponsorId?: string) => {
    if (!sponsorId) return 'EMO10ADMIN01';
    if (!isActualOwner) return `EMO***${sponsorId.slice(-2)}`;
    if (!privacyToggles.hideSponsor) return sponsorId;
    return `EMO***${sponsorId.slice(-2)}`;
  };

  const fallbackCopy = (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      console.error('Fallback copy error:', e);
    }
    document.body.removeChild(textarea);
  };

  const copySponsorLink = (memberId: string) => {
    const link = `${window.location.origin}${window.location.pathname}?ref=${memberId}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).catch(() => {
        fallbackCopy(link);
      });
    } else {
      fallbackCopy(link);
    }
    setSponsorCopiedLink(true);
    setTimeout(() => setSponsorCopiedLink(false), 2500);
  };

  const handleJoinWithSponsor = (sponsorId: string) => {
    if (onSelectSponsor) {
      onSelectSponsor(sponsorId);
    }
    setIsSponsorModalOpen(false);
    if (onOpenRegister) {
      onOpenRegister();
    }
  };

  // Search sponsor ID (Masked view & Pop-up Modal)
  const handleSearchSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError('');
    const term = searchSponsorInput.trim().toUpperCase();
    if (!term) {
      setSearchError('कृपया स्पॉन्सर आईडी दर्ज करें।');
      return;
    }
    setIsSearching(true);
    try {
      const data = await api.checkSponsor(term);
      if (data.success && data.sponsor) {
        const rawPhone = data.sponsor.phone || '9876543210';
        const maskedPhone = rawPhone.length > 4 ? `+91 ******${rawPhone.slice(-4)}` : '******45';
        const rawMemberId = data.sponsor.memberId;

        const sponsorObj: User = {
          memberId: rawMemberId,
          name: data.sponsor.name,
          planName: data.sponsor.planName || 'EmoneyO Standard',
          planId: 'plan_standard',
          planAmount: 100,
          phone: maskedPhone,
          paymentAddress: '****@upi',
          email: 's***@emoneyo.online',
          verificationStatus: (data.sponsor.status as any) || 'approved',
          canShareReferral: true,
          registrationDate: new Date().toISOString(),
          privacySettings: { hidePhone: true, hidePayment: true, hideEmail: true, hideSponsor: true },
          avatarFrame: 'gold',
          profilePic: data.sponsor.profilePic || '',
          accountHolderType: 'self',
          sponsorId: 'EMO***01',
          sponsorName: 'EmoneyO Official Head Office',
          personalQrLink: `${window.location.origin}${window.location.pathname}?ref=${rawMemberId}`,
        };

        setGuestSponsor(sponsorObj);
        setSearchedSponsor(sponsorObj);
        setIsSponsorModalOpen(true);
        setSponsorCardFlipped(false);

        // Generate QR code for this sponsor's referral URL
        const refUrl = `${window.location.origin}${window.location.pathname}?ref=${rawMemberId}`;
        QRCode.toDataURL(refUrl, {
          width: 140,
          margin: 1,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        })
          .then((url) => setSponsorQrDataUrl(url))
          .catch((err) => console.error('Sponsor QR code error:', err));

        if (onSelectSponsor) {
          onSelectSponsor(rawMemberId);
        }
      } else {
        setSearchError(data.message || 'स्पॉन्सर आईडी मान्य नहीं है।');
      }
    } catch (err: any) {
      setSearchError('स्पॉन्सर सर्च करने में समस्या आई।');
    } finally {
      setIsSearching(false);
    }
  };

  // Save Privacy Settings
  const handleSavePrivacySettings = async () => {
    if (!user) return;
    setIsSavingPrivacy(true);
    setPrivacySuccessMsg('');

    try {
      const data = await api.updateProfile(user.memberId, {
        privacySettings: privacyToggles,
      });
      if (data.success && data.user) {
        if (onUpdateUser) {
          onUpdateUser(data.user);
        }
        setPrivacySuccessMsg('गोपनीयता सेटिंग्स सुरक्षित रूप से सहेजी गईं!');
        setTimeout(() => {
          setShowPrivacyPanel(false);
          setPrivacySuccessMsg('');
        }, 1200);
      }
    } catch (err) {
      console.error('Error saving privacy:', err);
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  // High-Resolution Card Download (Respects Privacy Toggles!)
  const handleDownloadCard = async () => {
    if (!isActualOwner || !displayUser) return;
    setIsDownloading(true);

    try {
      // Create high-res canvas (1000 x 620)
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 620;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 1000, 620);
      bgGrad.addColorStop(0, '#0F172A');
      bgGrad.addColorStop(0.5, '#1E3A8A');
      bgGrad.addColorStop(1, '#0B2149');
      ctx.fillStyle = bgGrad;
      ctx.roundRect(0, 0, 1000, 620, [32]);
      ctx.fill();

      // Border with gold accent
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#F59E0B';
      ctx.roundRect(4, 4, 992, 612, [30]);
      ctx.stroke();

      // Header Banner
      const headerGrad = ctx.createLinearGradient(0, 0, 1000, 0);
      headerGrad.addColorStop(0, '#1D4ED8');
      headerGrad.addColorStop(1, '#2563EB');
      ctx.fillStyle = headerGrad;
      ctx.fillRect(4, 4, 992, 110);

      // Gold bottom trim on header
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(4, 110, 992, 6);

      // Header Texts
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText('EmoneyO - EARN MONEY ONLINE', 140, 60);

      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('OFFICIAL DIGITAL IDENTITY CARD • AI SOCIAL NETWORKING', 140, 92);

      // Status pill
      ctx.fillStyle = displayUser.verificationStatus === 'approved' ? '#10B981' : '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(790, 42, 170, 40, [20]);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        displayUser.verificationStatus === 'approved' ? 'VERIFIED ACTIVE' : 'PENDING APPROVAL',
        875,
        68
      );
      ctx.textAlign = 'left';

      // Avatar circle
      const avatarX = 140;
      const avatarY = 250;
      const avatarR = 85;

      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = selectedFrame === 'fire' ? '#EF4444' : selectedFrame === 'gold' ? '#F59E0B' : '#38BDF8';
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
        ctx.fillStyle = '#3B82F6';
        ctx.fillRect(avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 64px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(displayUser.name?.charAt(0) || 'U', avatarX, avatarY + 22);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      // User details (Respecting privacy settings!)
      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('MEMBER NAME', 280, 180);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(displayUser.name || 'Member', 280, 220);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('OFFICIAL MEMBER ID', 280, 275);

      ctx.fillStyle = '#38BDF8';
      ctx.font = 'bold 30px monospace';
      ctx.fillText(displayUser.memberId, 280, 312);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('JOINED PLAN', 280, 365);

      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(displayUser.planName || 'Standard Service', 280, 395);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('SPONSOR ID', 280, 445);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(getMaskedSponsor(displayUser.sponsorId), 280, 475);

      // Contact Line with Masking
      ctx.fillStyle = '#64748B';
      ctx.font = '14px sans-serif';
      const phoneText = `Mobile: ${getMaskedPhone(displayUser.phone)}`;
      const upiText = `UPI: ${getMaskedPayment(displayUser.paymentAddress)}`;
      ctx.fillText(`${phoneText}  |  ${upiText}`, 280, 515);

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
        ctx.roundRect(750, 170, 190, 230, [16]);
        ctx.fill();
        ctx.drawImage(qrImg, 765, 185, 160, 160);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SCAN FOR REFERRAL', 845, 370);
        ctx.fillText('OR JOIN NOW', 845, 390);
        ctx.textAlign = 'left';
      }

      // Footer bar
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(4, 540, 992, 76);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '14px sans-serif';
      ctx.fillText('Helpline: newuserhelpline@gmail.com  •  Website: emo-platform.online  •  Authorized Digital ID', 60, 585);

      // Download trigger
      const link = document.createElement('a');
      link.download = `EMO_ID_CARD_${displayUser.memberId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Download card error:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  // Render Searched Sponsor Masked Digital ID Card Pop-up Window
  const renderSponsorModal = () => {
    if (!isSponsorModalOpen || !searchedSponsor) return null;
    const sponsorReferralUrl = `${window.location.origin}${window.location.pathname}?ref=${searchedSponsor.memberId}`;

    return (
      <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-in fade-in">
        <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-blue-950 text-white rounded-3xl shadow-2xl max-w-lg w-full border-2 border-amber-400/70 overflow-hidden relative my-auto p-4 sm:p-6 animate-in zoom-in-95 duration-200">
          {/* Top Bar with EmoneyO Logo and Close */}
          <div className="flex items-start justify-between border-b border-slate-700/80 pb-3 mb-3.5">
            <div className="flex items-center gap-2.5">
              <EmoLogo variant="badge" size={44} />
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-1.5 flex-wrap">
                    <EmoneyOSpan size="base" />
                    <span>सत्यापित स्पॉन्सर डिजिटल पहचान पत्र</span>
                  </h3>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 flex items-center gap-0.5 shadow-xs">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                    VERIFIED
                  </span>
                </div>
                <p className="text-[11px] text-amber-300 font-semibold flex items-center gap-1 mt-0.5">
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span>सुरक्षित मास्क्ड विवरण (Privacy Masked & Protected)</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsSponsorModalOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
              title="बंद करें"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Privacy Notice Banner */}
          <div className="bg-amber-500/15 border border-amber-400/40 rounded-2xl p-2.5 mb-3.5 text-left flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-200/90 leading-tight">
              🔒 <strong>सुरक्षित मास्क्ड आईडी:</strong> स्पॉन्सर का मोबाइल नंबर व व्यक्तिगत विवरण सुरक्षा कारणों से मास्क्ड (Masked) है। आप नीचे दिए गए बटन से सीधे इस स्पॉन्सर से जुड़ सकते हैं या इनका रेफरल लिंक कॉपी कर सकते हैं।
            </p>
          </div>

          {/* 3D Flip Card Container for Searched Sponsor */}
          <div
            className="w-full perspective-1000 select-none cursor-pointer mb-3.5"
            onClick={() => setSponsorCardFlipped(!sponsorCardFlipped)}
          >
            <div
              className={`relative w-full aspect-[1.58/1] min-h-[250px] sm:min-h-[265px] transition-transform duration-700 transform-style-3d ${
                sponsorCardFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* FRONT OF SPONSOR ID CARD */}
              <div className="absolute inset-0 backface-hidden rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-400 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-3.5 sm:p-5 flex flex-col justify-between">
                {/* Background Watermark */}
                <div className="absolute -right-8 -bottom-8 pointer-events-none opacity-10">
                  <EmoLogo variant="badge" size={240} />
                </div>

                {/* Top Bar */}
                <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2">
                  <EmoLogo variant="idcard" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider bg-emerald-500 text-slate-950 flex items-center gap-1">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                      VERIFIED SPONSOR
                    </span>
                    <span className="text-[9px] bg-slate-800 border border-amber-400/60 text-amber-300 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                      <Lock className="w-2.5 h-2.5" />
                      MASKED
                    </span>
                  </div>
                </div>

                {/* Middle Section: Avatar + Masked Details */}
                <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 my-auto pt-1">
                  {/* Profile Avatar with 3D Live Frame */}
                  <LiveAvatarFrame
                    frame={searchedSponsor.avatarFrame || 'royal_gold_wings'}
                    profilePic={searchedSponsor.profilePic}
                    name={searchedSponsor.name}
                    size="lg"
                    badge={
                      <div className="bg-amber-400 text-slate-950 p-1 rounded-full shadow-md">
                        <Crown className="w-3.5 h-3.5 text-slate-950" />
                      </div>
                    }
                  />

                  {/* Sponsor Identity Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-base sm:text-lg font-black text-white truncate">
                        {searchedSponsor.name}
                      </h4>
                      <span className="w-4 h-4 rounded-full bg-blue-500 text-white flex items-center justify-center text-[10px] shrink-0 font-bold">
                        ✓
                      </span>
                    </div>

                    {/* Sponsor ID with Copy Button */}
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-xs sm:text-sm font-black text-amber-300 tracking-wider font-mono">
                        {searchedSponsor.memberId}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard(searchedSponsor.memberId);
                          setSponsorCopiedId(true);
                          setTimeout(() => setSponsorCopiedId(false), 2000);
                        }}
                        title="स्पॉन्सर आईडी कॉपी करें"
                        className="p-1 rounded-md bg-white/10 hover:bg-white/25 active:scale-90 transition-all text-amber-300"
                      >
                        {sponsorCopiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {/* Masked Info Rows */}
                    <div className="mt-1 space-y-0.5 text-[11px] font-medium text-slate-300">
                      <p className="truncate">
                        <span className="text-slate-400">प्लान:</span>{' '}
                        <span className="font-bold text-emerald-400">{searchedSponsor.planName}</span>
                      </p>
                      <p className="truncate text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-2.5 h-2.5 text-slate-400 inline" />
                        <span className="font-mono">{searchedSponsor.phone}</span>
                        <span className="mx-1">|</span>
                        <CreditCard className="w-2.5 h-2.5 text-slate-400 inline" />
                        <span className="font-mono">{searchedSponsor.paymentAddress}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bottom Bar: Sponsor Joining QR Code + Flip Indicator */}
                <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-2">
                  <div className="flex items-center gap-2">
                    {sponsorQrDataUrl && (
                      <div className="bg-white p-1 rounded-lg shrink-0 shadow-md">
                        <img src={sponsorQrDataUrl} alt="Sponsor QR" className="w-10 h-10 object-contain" />
                      </div>
                    )}
                    <div className="leading-tight">
                      <p className="text-[10px] font-black text-amber-300 tracking-wide">
                        स्पॉन्सर जॉइनिंग QR कोड
                      </p>
                      <p className="text-[9px] text-slate-400">
                        स्कैन करके सीधे जुड़ें
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-slate-300 bg-white/10 px-2 py-1 rounded-lg">
                    <RotateCw className="w-3 h-3 text-amber-300" />
                    <span>टैप करके पलटें</span>
                  </div>
                </div>
              </div>

              {/* BACK OF SPONSOR ID CARD */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl overflow-hidden shadow-2xl border-2 border-blue-400 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white p-3.5 sm:p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between border-b border-white/15 pb-2">
                  <span className="text-xs font-black text-amber-300 uppercase tracking-widest">
                    नियम व अधिकृत सत्यापन (RULES & AUTH)
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    SPONSOR-VERIFIED
                  </span>
                </div>

                <div className="text-[10px] sm:text-[11px] text-slate-300 space-y-1.5 my-auto leading-relaxed">
                  <div className="flex items-start gap-1.5">
                    <span className="text-amber-400 font-bold">•</span>
                    <span>यह आईडी कार्ड <EmoneyOSpan size="xs" /> अधिकृत स्पॉन्सर <strong className="text-white">{searchedSponsor.name}</strong> का है।</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-amber-400 font-bold">•</span>
                    <span>गोपनीयता नीति: स्पॉन्सर का मोबाइल नंबर व UPI पता सुरक्षा नियमों के अंतर्गत मास्क्ड (Masked) है।</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-amber-400 font-bold">•</span>
                    <span>आप इस स्पॉन्सर के माध्यम से सीधे पंजीकरण कर सकते हैं।</span>
                  </div>
                </div>

                <div className="border-t border-white/15 pt-2 flex items-center justify-between">
                  <span className="text-[9px] font-mono text-slate-400 tracking-widest">
                    {searchedSponsor.memberId}-OFFICIAL
                  </span>
                  <div className="flex items-center gap-1 text-[10px] text-slate-300 bg-white/10 px-2 py-1 rounded-lg">
                    <RotateCw className="w-3 h-3 text-blue-300" />
                    <span>सामने देखें</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sponsor Referral Link Box with Copy Button */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-3 mb-3.5 text-left">
            <label className="block text-[11px] font-bold text-amber-300 mb-1.5 flex items-center justify-between">
              <span>🔗 स्पॉन्सर रेफरल लिंक (Sponsor Referral Link):</span>
              {sponsorCopiedLink && (
                <span className="text-emerald-400 text-[10px] font-black flex items-center gap-1">
                  <Check className="w-3 h-3" /> लिंक कॉपी हो गया!
                </span>
              )}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={sponsorReferralUrl}
                className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-slate-200 select-all focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => copySponsorLink(searchedSponsor.memberId)}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-1.5 shrink-0"
              >
                {sponsorCopiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span>कॉपी हुआ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>लिंक कॉपी करें</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Action Buttons: Join With This Sponsor (guests only) & WhatsApp */}
          <div className="space-y-2">
            {!user && (
              <button
                type="button"
                onClick={() => handleJoinWithSponsor(searchedSponsor.memberId)}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-slate-950 font-black text-xs sm:text-base rounded-2xl shadow-xl shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-5 h-5 text-slate-950 stroke-[2.5] shrink-0" />
                <span className="flex items-center gap-1.5 flex-wrap justify-center">
                  <EmoneyOSpan size="sm" />
                  <span>में इस स्पॉन्सर से जुड़ें</span>
                </span>
                <ArrowRight className="w-4 h-4 stroke-[3] shrink-0" />
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `नमस्ते, मैं EmoneyO प्लेटफॉर्म में आपकी स्पॉन्सर आईडी ${searchedSponsor.memberId} से जुड़ना चाहता हूँ। रेफरल लिंक: ${sponsorReferralUrl}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>व्हाट्सप्प पर संपर्क</span>
              </a>

              <button
                type="button"
                onClick={() => setIsSponsorModalOpen(false)}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs rounded-xl border border-slate-700 transition-all active:scale-95 flex items-center justify-center gap-1"
              >
                <span>✕ बंद करें</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // If user not logged in and no searched sponsor, render prompt & search box
  if (!displayUser) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="w-full bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden p-5 sm:p-7 text-center animate-in fade-in">
          <div className="flex justify-center mb-4">
            <EmoLogo variant="badge" size={64} />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center justify-center gap-2 flex-wrap">
            <EmoneyOSpan size="xl" />
            <span>डिजिटल पहचान पत्र</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 font-medium">
            <EmoneyOSpan size="xs" /> डिजिटल पहचान पत्र प्राप्त करने के लिए रजिस्ट्रेशन करें या अपने स्पॉन्सर का आईडी कार्ड देखने के लिए स्पॉन्सर आईडी दर्ज करें।
          </p>

          {/* Sponsor Search Form */}
          <form onSubmit={handleSearchSponsor} className="mt-5 text-left">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
              स्पॉन्सर आईडी खोजें (जैसे EMO10ADMIN01)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="स्पॉन्सर आईडी डालें..."
                value={searchSponsorInput}
                onChange={(e) => setSearchSponsorInput(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500 uppercase font-mono"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all shrink-0 active:scale-95 flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isSearching ? 'खोज रहे...' : 'सर्च करें'}</span>
              </button>
            </div>
            {searchError && (
              <p className="text-xs text-rose-600 font-semibold mt-1.5">{searchError}</p>
            )}
          </form>

          {!user && (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-3 text-slate-500 font-bold">या सीधे जुड़ें</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={onOpenRegister}
                  className="py-3 px-3 sm:px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md shadow-amber-500/20 transition-all active:scale-95"
                >
                  नया रजिस्ट्रेशन करें
                </button>
                <button
                  onClick={onOpenLogin}
                  className="py-3 px-3 sm:px-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all active:scale-95"
                >
                  आईडी लॉगिन करें
                </button>
              </div>
            </>
          )}
        </div>

        {/* Searched Sponsor Masked ID Card Pop-up Modal */}
        {renderSponsorModal()}
      </div>
    );
  }

  // Helper for Frame CSS (8 Ultra Attractive Frames)
  const getFrameEffectClass = () => {
    switch (selectedFrame) {
      case 'fire':
        return 'anim-fire-ring ring-4 ring-orange-500 shadow-[0_0_25px_rgba(239,68,68,0.8)]';
      case 'water':
        return 'anim-water-ripple ring-4 ring-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.7)]';
      case 'gold':
        return 'anim-gold-herd ring-4 ring-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.8)]';
      case 'cyber':
        return 'anim-cyber-neon ring-4 ring-purple-500 shadow-[0_0_25px_rgba(168,85,247,0.8)]';
      case 'diamond':
        return 'anim-diamond-prism ring-4 ring-pink-300 shadow-[0_0_25px_rgba(244,114,182,0.8)]';
      case 'galaxy':
        return 'anim-galaxy-cosmic ring-4 ring-indigo-500 shadow-[0_0_25px_rgba(99,102,241,0.8)]';
      case 'emerald':
        return 'anim-emerald-king ring-4 ring-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.8)]';
      case 'rainbow':
        return 'anim-rainbow-nova ring-4 ring-rose-500 shadow-[0_0_25px_rgba(239,68,68,0.8)]';
      case 'classic':
      default:
        return 'ring-4 ring-slate-300';
    }
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center">
      {/* Top Banner Notice for Sponsor Card */}
      {!isActualOwner && (
        <div className="w-full bg-amber-50 border border-amber-300 rounded-2xl p-3 mb-3 text-left flex items-start gap-2.5 shadow-xs">
          <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-amber-900">
              यह आपके स्पॉन्सर <span className="underline">{displayUser.name}</span> का डिजिटल पहचान पत्र है।
            </p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              सुरक्षा कारणों से केवल अपना व्यक्तिगत आईडी कार्ड ही डाउनलोड किया जा सकता है। आप इनके साथ अभी जुड़ सकते हैं।
            </p>
          </div>
        </div>
      )}

      {/* Frame Selector & Privacy Settings Toolbar (Only for Card Owner) */}
      {isActualOwner && (
        <div className="w-full bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-sm border border-slate-200 mb-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 min-w-0">
          {/* Frame selection (Owner Only) */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none min-w-0 flex-1 py-1">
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
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black whitespace-nowrap transition-all flex items-center gap-1 shrink-0 ${
                  selectedFrame === f.id
                    ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-md ring-2 ring-blue-400'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{f.icon}</span>
                <span>{f.hindiName.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          {/* Privacy Settings Trigger Button */}
          <button
            onClick={() => setShowPrivacyPanel(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-900 text-amber-300 hover:bg-slate-800 shadow-xs active:scale-95 transition-all shrink-0 ml-auto"
          >
            <Lock className="w-3.5 h-3.5 text-amber-300" />
            <span>गोपनीयता सेटिंग्स</span>
            {(privacyToggles.hidePhone || privacyToggles.hidePayment || privacyToggles.hideEmail) && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 ml-0.5" />
            )}
          </button>
        </div>
      )}

      {/* 3D Flip Card Container */}
      <div
        className="w-full perspective-1000 select-none cursor-pointer"
        onClick={() => setIsFlipped(!isFlipped)}
      >
        <div
          ref={cardRef}
          className={`relative w-full aspect-[1.58/1] min-h-[245px] sm:min-h-[265px] transition-transform duration-700 transform-style-3d ${
            isFlipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* ==================== FRONT OF ID CARD ==================== */}
          <div className="absolute inset-0 backface-hidden rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-400 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-3.5 sm:p-5 flex flex-col justify-between">
            {/* Background Watermark Logo */}
            <div className="absolute -right-8 -bottom-8 pointer-events-none opacity-10">
              <EmoLogo variant="badge" size={240} />
            </div>

            {/* Top Bar */}
            <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2.5">
              <EmoLogo variant="idcard" />
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    displayUser.verificationStatus === 'approved'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {displayUser.verificationStatus === 'approved' ? 'VERIFIED' : 'PENDING'}
                </span>
                {(privacyToggles.hidePhone || privacyToggles.hidePayment) && (
                  <span className="text-[9px] bg-slate-800 border border-emerald-400/50 text-emerald-300 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    PROTECTED
                  </span>
                )}
              </div>
            </div>

            {/* Middle Section: Avatar + Details */}
            <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 my-auto pt-1">
              {/* Profile Avatar with Dynamic 3D Live Frame */}
              <LiveAvatarFrame
                frame={selectedFrame}
                profilePic={displayUser.profilePic}
                name={displayUser.name}
                size="lg"
                badge={
                  <div className="bg-amber-400 text-slate-950 p-1 rounded-full shadow-md">
                    <ShieldCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                }
              />

              {/* User Identity Details */}
              <div className="flex-1 min-w-0">
                <h3 className="text-base sm:text-lg font-black text-white truncate tracking-tight">
                  {displayUser.name}
                </h3>

                {/* Member ID with Copy Button */}
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-xs sm:text-sm font-black text-amber-300 tracking-wider font-mono">
                    {displayUser.memberId}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyToClipboard(displayUser.memberId);
                    }}
                    title="आईडी कॉपी करें"
                    className="p-1 rounded-md bg-white/10 hover:bg-white/25 active:scale-90 transition-all text-amber-300"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="mt-1 space-y-0.5 text-[11px] font-medium text-slate-300">
                  <p className="truncate">
                    <span className="text-slate-400">प्लान:</span>{' '}
                    <span className="font-bold text-emerald-400">{displayUser.planName || 'EmoneyO Standard'}</span>
                  </p>
                  <p className="truncate">
                    <span className="text-slate-400">स्पॉन्सर:</span>{' '}
                    <span className="font-semibold text-white">{getMaskedSponsor(displayUser.sponsorId)}</span>
                  </p>
                  {/* Contact / UPI Info with Privacy Masking */}
                  <p className="truncate text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <Phone className="w-2.5 h-2.5 text-slate-400 inline" />
                    <span>{getMaskedPhone(displayUser.phone)}</span>
                    <span className="mx-1">|</span>
                    <CreditCard className="w-2.5 h-2.5 text-slate-400 inline" />
                    <span>{getMaskedPayment(displayUser.paymentAddress)}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Bar: Personal / Referral QR Code + Instructions */}
            <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-2">
              <div className="flex items-center gap-2">
                {qrDataUrl && (
                  <div className="bg-white p-1 rounded-lg shrink-0 shadow-md">
                    <img src={qrDataUrl} alt="QR Code" className="w-11 h-11 object-contain" />
                  </div>
                )}
                <div className="leading-tight">
                  <p className="text-[10px] font-black text-amber-300 tracking-wide">
                    {isActualOwner ? 'रेफरल व अर्निंग QR' : 'स्पॉन्सर जॉइनिंग QR'}
                  </p>
                  <p className="text-[9px] text-slate-400">
                    स्कैन करके सीधे जुड़ें
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[10px] text-slate-300 bg-white/10 px-2 py-1 rounded-lg">
                <RotateCw className="w-3 h-3 text-amber-300" />
                <span>पलटने के लिए टैप करें</span>
              </div>
            </div>
          </div>

          {/* ==================== BACK OF ID CARD ==================== */}
          <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl overflow-hidden shadow-2xl border-2 border-blue-400 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white p-3.5 sm:p-5 flex flex-col justify-between">
            {/* Back Header */}
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <span className="text-xs font-black text-amber-300 uppercase tracking-widest">
                नियम व शर्तें एवं हेल्पलाइन (RULES & SUPPORT)
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                EMONEYO-OFFICIAL-AUTH
              </span>
            </div>

            {/* Rules and Information */}
            <div className="text-[10px] sm:text-[11px] text-slate-300 space-y-1.5 my-auto leading-relaxed">
              <div className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">•</span>
                <span>यह डिजिटल कार्ड EmoneyO (EARN MONEY ONLINE) सोशल नेटवर्किंग प्लेटफॉर्म के अधिकृत सदस्य की पहचान है।</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">•</span>
                <span>एडमिन वेरिफिकेशन के बाद ही रेफरल लिंक और डाउनलाइन अर्निंग एक्टिव होती है।</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">•</span>
                <span>गोपनीयता नीति: सदस्य के संपर्क व भुगतान विवरण इच्छानुसार सुरक्षित किए गए हैं।</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="text-amber-400 font-bold">•</span>
                <span>हेल्पलाइन: <span className="font-semibold text-white">newuserhelpline@gmail.com</span></span>
              </div>
            </div>

            {/* Bottom Bar: Barcode Mock & Back Tap */}
            <div className="border-t border-white/15 pt-2 flex items-center justify-between">
              <div className="flex flex-col">
                <div className="flex items-center gap-0.5 h-6">
                  {[...Array(34)].map((_, i) => (
                    <div
                      key={i}
                      className={`h-full ${i % 3 === 0 ? 'w-1 bg-white' : i % 2 === 0 ? 'w-0.5 bg-slate-300' : 'w-1.5 bg-white'}`}
                    />
                  ))}
                </div>
                <span className="text-[9px] font-mono text-slate-400 tracking-widest mt-0.5">
                  {displayUser.memberId}-VALID
                </span>
              </div>

              <div className="flex items-center gap-1 text-[10px] text-slate-300 bg-white/10 px-2 py-1 rounded-lg">
                <RotateCw className="w-3 h-3 text-blue-300" />
                <span>सामने देखें</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons Below Card */}
      <div className="w-full mt-4 flex flex-col gap-2.5">
        {isActualOwner ? (
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadCard}
              disabled={isDownloading}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-blue-500/25 active:scale-95 transition-all disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {isDownloading ? 'कार्ड डाउनलोड हो रहा है...' : 'प्रीमियम आईडी कार्ड डाउनलोड करें (PNG)'}
            </button>
            <button
              onClick={() => copyToClipboard(displayUser.memberId)}
              className="px-3.5 py-3 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 shadow-xs"
              title="मेंबर आईडी कॉपी करें"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              कॉपी
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {/* If viewing sponsor card, show WhatsApp Contact Request and Register */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copySponsorLink(displayUser.memberId)}
                className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5"
              >
                {sponsorCopiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{sponsorCopiedLink ? 'स्पॉन्सर लिंक कॉपी हो गया!' : 'स्पॉन्सर लिंक कॉपी करें'}</span>
              </button>
            </div>

            <div className={user ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2'}>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`नमस्ते, मैं EmoneyO प्लेटफॉर्म में आपकी स्पॉन्सर आईडी ${displayUser.memberId} से जुड़ना चाहता हूँ।`)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95"
              >
                <MessageCircle className="w-4 h-4" />
                व्हाट्सप्प रिक्वेस्ट भेजें
              </a>
              {!user && (
                <button
                  onClick={onOpenRegister}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl shadow-md transition-all active:scale-95"
                >
                  <ExternalLink className="w-4 h-4" />
                  इनके साथ रजिस्टर करें
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 text-center font-medium">
              🔒 सुरक्षा नीति: स्पॉन्सर का आईडी कार्ड डाउनलोड नहीं किया जा सकता।
            </p>
          </div>
        )}
      </div>

      {/* Quick Sponsor Search Box (Always Available) */}
      <div className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 mt-3 text-left shadow-xs">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-blue-600" />
            <span>अन्य स्पॉन्सर का मास्क्ड कार्ड खोजें</span>
          </span>
          <span className="text-[10px] text-amber-600 font-extrabold uppercase bg-amber-100 px-1.5 py-0.5 rounded-md">
            MASKED VIEW
          </span>
        </label>
        <form onSubmit={handleSearchSponsor} className="flex gap-2">
          <input
            type="text"
            placeholder="स्पॉन्सर आईडी डालें (जैसे EMO10ADMIN01)..."
            value={searchSponsorInput}
            onChange={(e) => setSearchSponsorInput(e.target.value.toUpperCase())}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500 uppercase bg-white font-mono"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all shrink-0 active:scale-95 flex items-center gap-1"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{isSearching ? '...' : 'सर्च'}</span>
          </button>
        </form>
        {searchError && (
          <p className="text-xs text-rose-600 font-semibold mt-1.5">{searchError}</p>
        )}
      </div>

      {/* ==================== PRIVACY SETTINGS PANEL MODAL ==================== */}
      {showPrivacyPanel && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden flex flex-col border border-slate-200">
            {/* Panel Header */}
            <div className="bg-gradient-to-r from-slate-900 to-blue-950 px-4 py-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-300" />
                <h3 className="font-black text-sm">आईडी कार्ड गोपनीयता सेटिंग्स</h3>
              </div>
              <button
                onClick={() => setShowPrivacyPanel(false)}
                className="p-1 rounded-full hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Panel Body */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                चुनें कि आपके सार्वजनिक डिजिटल आईडी कार्ड और डाउनलोड कॉपी पर कौन सी जानकारी दिखेगी और कौन सी छुपाई जाएगी:
              </p>

              {privacySuccessMsg && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{privacySuccessMsg}</span>
                </div>
              )}

              {/* Toggle 1: Mobile Number */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">मोबाइल नंबर छुपाएं</p>
                    <p className="text-[10px] text-slate-500 font-medium">
                      {privacyToggles.hidePhone
                        ? `कार्ड पर दिखेगा: ${getMaskedPhone(displayUser.phone)}`
                        : `कार्ड पर पूरा नंबर दिखेगा: ${displayUser.phone}`}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hidePhone}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hidePhone: e.target.checked }))
                  }
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                />
              </div>

              {/* Toggle 2: UPI / Payment Address */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="flex items-start gap-2.5">
                  <CreditCard className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">UPI / पेमेंट पता छुपाएं</p>
                    <p className="text-[10px] text-slate-500 font-medium">
                      {privacyToggles.hidePayment
                        ? `कार्ड पर दिखेगा: ${getMaskedPayment(displayUser.paymentAddress)}`
                        : `कार्ड पर पूरा UPI पता दिखेगा: ${displayUser.paymentAddress}`}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hidePayment}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hidePayment: e.target.checked }))
                  }
                  className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
                />
              </div>

              {/* Toggle 3: Email Address */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">ईमेल पता मास्क करें</p>
                    <p className="text-[10px] text-slate-500 font-medium">
                      {privacyToggles.hideEmail
                        ? `सुरक्षित दिखेगा: ${getMaskedEmail(displayUser.email)}`
                        : `पूरा ईमेल दिखेगा: ${displayUser.email}`}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hideEmail}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hideEmail: e.target.checked }))
                  }
                  className="w-5 h-5 accent-amber-600 rounded cursor-pointer"
                />
              </div>

              {/* Toggle 4: Sponsor ID */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">स्पॉन्सर विवरण मास्क करें</p>
                    <p className="text-[10px] text-slate-500 font-medium">
                      {privacyToggles.hideSponsor
                        ? `सुरक्षित दिखेगा: ${getMaskedSponsor(displayUser.sponsorId)}`
                        : `पूरा स्पॉन्सर आईडी दिखेगा: ${displayUser.sponsorId}`}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={privacyToggles.hideSponsor}
                  onChange={(e) =>
                    setPrivacyToggles((prev) => ({ ...prev, hideSponsor: e.target.checked }))
                  }
                  className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </div>
            </div>

            {/* Panel Footer */}
            <div className="p-3 bg-slate-100 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => setShowPrivacyPanel(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={isSavingPrivacy}
                onClick={handleSavePrivacySettings}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {isSavingPrivacy ? 'सहेज रहे हैं...' : 'सेटिंग्स लागू करें'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Searched Sponsor Masked ID Card Pop-up Modal */}
      {renderSponsorModal()}
    </div>
  );
};
