import React, { useState, useEffect, useRef } from 'react';
import {
  User as UserIcon,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  Share2,
  Users,
  Edit3,
  MessageSquare,
  QrCode,
  Flame,
  Droplets,
  Crown,
  LogOut,
  Send,
  ExternalLink,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  Camera,
  AlertTriangle,
  HelpCircle,
  TrendingUp,
  X,
  CreditCard,
  Smartphone,
  Laptop,
  Monitor,
  ShieldAlert,
  ArrowUpRight,
  Gift,
  Zap,
  ChevronRight,
  BadgeCheck,
  SmartphoneNfc,
  RefreshCw,
  Image as ImageIcon,
  Video,
  Paperclip,
  Play,
  Calendar,
  Bell,
  AtSign,
  UserPlus,
  Heart,
  Shield,
  Upload,
  Receipt,
} from 'lucide-react';
import { User, ReferralMember, ChatMessage, DeviceSession, AvatarFrameType } from '../types';
import { AvatarCropper } from './AvatarCropper';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { IoisSocialHub } from './IoisSocialHub';
import { api, buildReferralLink } from '../services/api';
import { readFileAsCompressedDataUrl } from '../utils/imageCompress';

interface UserDashboardProps {
  user: User;
  onUpdateUser: (updatedUser: User) => void;
  onLogout: () => void;
  onOpenIdCard: () => void;
  onOpenPromotionKit: () => void;
  onOpenSponsorJoin?: () => void;
  requestedTab?: { tab: 'pay_overview' | 'team' | 'devices' | 'chat' | 'iois'; nonce: number };
  telegramLink: string;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  user,
  onUpdateUser,
  onLogout,
  onOpenIdCard,
  onOpenPromotionKit,
  onOpenSponsorJoin,
  requestedTab,
  telegramLink,
}) => {
  const [activeTab, setActiveTab] = useState<'pay_overview' | 'team' | 'devices' | 'chat' | 'iois'>('pay_overview');
  const [ioisNav, setIoisNav] = useState<{
    subTab: 'feed' | 'explore' | 'friends' | 'dm' | 'groups';
    targetId?: string;
    groupId?: string;
  }>({ subTab: 'feed' });
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<boolean>(false);

  // Team data from backend
  const [referralsData, setReferralsData] = useState<{
    stats: {
      totalTeam: number;
      directCount: number;
      level2Count: number;
      level3Count: number;
      approvedDirectCount: number;
      earningsEstimate: number;
    };
    directMembers: ReferralMember[];
    level2Members: ReferralMember[];
    level3Members: ReferralMember[];
  } | null>(null);

  const [isLoadingTeam, setIsLoadingTeam] = useState<boolean>(false);

  // Chat with admin - 2-Way Multimedia
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatImage, setChatImage] = useState<string>('');
  const [chatVideo, setChatVideo] = useState<string>('');
  const [chatLink, setChatLink] = useState<string>('');
  const [showLinkInput, setShowLinkInput] = useState<boolean>(false);
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [userUnreadCount, setUserUnreadCount] = useState<number>(0);
  const [previewMediaModal, setPreviewMediaModal] = useState<{ type: 'image' | 'video'; url: string } | null>(null);
  const chatImageInputRef = useRef<HTMLInputElement | null>(null);
  const chatVideoInputRef = useRef<HTMLInputElement | null>(null);

  // Multi-Device Security State
  const [isRevokingDevice, setIsRevokingDevice] = useState<boolean>(false);
  const [deviceSuccessMsg, setDeviceSuccessMsg] = useState<string>('');

  // 3D Live Frame Modal & Selection (15 Ultra-Premium 3D Frames)
  const [showFrameModal, setShowFrameModal] = useState<boolean>(false);
  const [selectedPreviewFrame, setSelectedPreviewFrame] = useState<AvatarFrameType>(
    (user.avatarFrame as AvatarFrameType) || 'rainbow_vortex'
  );
  const [frameFilterCategory, setFrameFilterCategory] = useState<
    'all' | 'rainbow' | 'golden' | 'neon' | 'mystic' | 'elemental'
  >('all');
  const [isSavingFrame, setIsSavingFrame] = useState<boolean>(false);

  // Profile Edit modal
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>(user.name);
  const [editUsername, setEditUsername] = useState<string>(user.username || '');
  const [editBio, setEditBio] = useState<string>(user.bio || '');
  const [editEmail, setEditEmail] = useState<string>(user.email);
  const [editPhone, setEditPhone] = useState<string>(user.phone);
  const [editPayment, setEditPayment] = useState<string>(user.paymentAddress);
  const [editFrame, setEditFrame] = useState<AvatarFrameType>(
    (user.avatarFrame as AvatarFrameType) || 'rainbow_vortex'
  );
  const [editPrivacy, setEditPrivacy] = useState(
    user.privacySettings || { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false }
  );
  const [showAvatarCropper, setShowAvatarCropper] = useState<boolean>(false);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string>('');
  const [profileErrorMsg, setProfileErrorMsg] = useState<string>('');

  // Submit Payment UTR & Proof Modal State
  const [showUtrModal, setShowUtrModal] = useState<boolean>(false);
  const [utrInput, setUtrInput] = useState<string>(user.utrNumber || '');
  const [utrScreenshot, setUtrScreenshot] = useState<string>(user.paymentScreenshot || '');
  const [isSubmittingUtr, setIsSubmittingUtr] = useState<boolean>(false);
  const [utrError, setUtrError] = useState<string>('');
  const [utrSuccessMsg, setUtrSuccessMsg] = useState<string>('');
  const utrScreenshotInputRef = useRef<HTMLInputElement | null>(null);

  // IOIS CHAT & HELP Live Notifications
  const [socialNotifs, setSocialNotifs] = useState<{
    totalUnreadDms: number;
    totalUnreadGroups: number;
    pendingFriendRequests: number;
    dmSenders: Array<{
      senderId: string;
      senderName: string;
      senderUsername?: string;
      senderPic?: string;
      senderFrame?: any;
      count: number;
      lastMessage: string;
      lastTimestamp: string;
    }>;
    groupUnreads: Array<{
      groupId: string;
      groupName: string;
      avatarEmoji: string;
      count: number;
      lastMessage: string;
      lastTimestamp: string;
    }>;
    friendRequests: Array<{
      memberId: string;
      username?: string;
      name: string;
      profilePic?: string;
      avatarFrame?: any;
    }>;
  }>({
    totalUnreadDms: 0,
    totalUnreadGroups: 0,
    pendingFriendRequests: 0,
    dmSenders: [],
    groupUnreads: [],
    friendRequests: [],
  });

  // Sync external requested tab (e.g., from Bottom FooterNav IOIS Chat button)
  useEffect(() => {
    if (requestedTab && requestedTab.nonce > 0) {
      setActiveTab(requestedTab.tab);
      if (requestedTab.tab === 'iois') {
        setIoisNav({ subTab: 'feed' });
      }
    }
  }, [requestedTab]);

  // Keep edit form fields synced when opening edit modal
  useEffect(() => {
    if (isEditingProfile) {
      setEditName(user.name);
      setEditUsername(user.username || '');
      setEditBio(user.bio || '');
      setEditEmail(user.email);
      setEditPhone(user.phone);
      setEditPayment(user.paymentAddress);
      setEditFrame((user.avatarFrame as AvatarFrameType) || 'rainbow_vortex');
      setEditPrivacy(
        user.privacySettings || { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false }
      );
      setProfileErrorMsg('');
      setProfileSuccessMsg('');
    }
  }, [isEditingProfile, user]);

  const referralUrl = buildReferralLink(user.memberId);

  // Fetch Referral Team data
  const fetchTeam = async () => {
    setIsLoadingTeam(true);
    try {
      const data = await api.getReferrals(user.memberId);
      if (data.success) {
        setReferralsData(data);
      }
    } catch (err) {
      console.error('Error fetching team:', err);
    } finally {
      setIsLoadingTeam(false);
    }
  };

  // Fetch Chat messages & calculate unread
  const fetchChat = async () => {
    try {
      const data = await api.getChat(user.memberId);
      if (data.success && data.messages) {
        setChatMessages(data.messages);
        const unread = data.messages.filter((m: ChatMessage) => m.sender === 'admin' && !m.read).length;
        setUserUnreadCount(unread);
        if (activeTab === 'chat' && unread > 0) {
          api.markChatRead(user.memberId, 'user');
        }
      }
    } catch (err) {
      console.error('Error fetching chat:', err);
    }
  };

  // Fetch IOIS Social & DM Notifications
  const fetchSocialNotifications = async () => {
    try {
      const res = await api.getSocialNotifications(user.memberId);
      if (res && res.success) {
        setSocialNotifs({
          totalUnreadDms: res.totalUnreadDms || 0,
          totalUnreadGroups: res.totalUnreadGroups || 0,
          pendingFriendRequests: res.pendingFriendRequests || 0,
          dmSenders: res.dmSenders || [],
          groupUnreads: res.groupUnreads || [],
          friendRequests: res.friendRequests || [],
        });
      }
    } catch {
      // ignore on static host
    }
  };

  useEffect(() => {
    fetchTeam();
    fetchChat();
    fetchSocialNotifications();
  }, [user.memberId]);

  // 5-Second Live Polling for Admin Support Chat + IOIS Chat & Friend notifications
  useEffect(() => {
    const timer = setInterval(() => {
      fetchChat();
      fetchSocialNotifications();
    }, 5000);
    return () => clearInterval(timer);
  }, [user.memberId, activeTab]);

  // When user opens Chat tab, mark messages as read immediately
  useEffect(() => {
    if (activeTab === 'chat') {
      setUserUnreadCount(0);
      api.markChatRead(user.memberId, 'user');
    }
  }, [activeTab, user.memberId]);

  const copyReferralLink = () => {
    navigator.clipboard.writeText(referralUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyMemberId = () => {
    navigator.clipboard.writeText(user.memberId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Handle Photo upload in Chat
  const handleChatImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setChatImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle Video upload in Chat
  const handleChatVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setChatVideo(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Send message in private admin chat with multimedia attachments
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() && !chatImage && !chatVideo && !chatLink.trim()) return;

    setIsSendingChat(true);
    try {
      const data = await api.sendChat({
        memberId: user.memberId,
        sender: 'user',
        text: chatInput.trim() || (chatImage ? '📷 फोटो साझा की' : chatVideo ? '🎥 वीडियो साझा किया' : '🔗 लिंक साझा किया'),
        imageUrl: chatImage || undefined,
        videoUrl: chatVideo || undefined,
        linkUrl: chatLink.trim() || undefined,
      });
      if (data.success && data.message) {
        setChatMessages((prev) => [...prev, data.message]);
        setChatInput('');
        setChatImage('');
        setChatVideo('');
        setChatLink('');
        setShowLinkInput(false);
      }
    } catch (err) {
      console.error('Error sending message:', err);
    } finally {
      setIsSendingChat(false);
    }
  };

  // Save new 3D avatar frame
  const handleSaveAvatarFrame = async (frameId: string) => {
    setIsSavingFrame(true);
    try {
      const res = await api.updateProfile(user.memberId, { avatarFrame: frameId as any });
      if (res.success && res.user) {
        onUpdateUser(res.user);
        setShowFrameModal(false);
      }
    } catch (err) {
      console.error('Error saving frame:', err);
    } finally {
      setIsSavingFrame(false);
    }
  };

  // Helper for 3D Frame CSS (8 Ultra Attractive Frames)
  const getFrameCss = (frameKey: string = user.avatarFrame || 'fire') => {
    switch (frameKey) {
      case 'fire':
        return 'anim-fire-ring ring-4 ring-orange-500 shadow-[0_0_20px_rgba(239,68,68,0.7)]';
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
        return 'anim-rainbow-nova ring-4 ring-rose-400 shadow-[0_0_25px_rgba(255,0,127,0.8)]';
      default:
        return 'ring-4 ring-slate-300';
    }
  };

  // Revoke device session (Multi-device logout)
  const handleRevokeDevice = async (deviceId?: string, revokeAllOthers = false) => {
    setIsRevokingDevice(true);
    setDeviceSuccessMsg('');
    try {
      const data = await api.revokeDevice({
        memberId: user.memberId,
        deviceId,
        revokeAllOthers,
      });
      if (data.success && data.activeDevices) {
        onUpdateUser({ ...user, activeDevices: data.activeDevices });
        setDeviceSuccessMsg(
          revokeAllOthers
            ? 'अन्य सभी डिवाइस से सफलतापूर्वक लॉगआउट कर दिया गया!'
            : 'डिवाइस सेशन समाप्त कर दिया गया।'
        );
        setTimeout(() => setDeviceSuccessMsg(''), 2500);
      }
    } catch (err) {
      console.error('Error revoking device:', err);
    } finally {
      setIsRevokingDevice(false);
    }
  };

  // Save profile edits (immutable Member ID and Sponsor ID)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileSuccessMsg('');
    setProfileErrorMsg('');

    try {
      const data = await api.updateProfile(user.memberId, {
        name: editName.trim(),
        username: editUsername.trim().replace(/^@/, '').toLowerCase(),
        bio: editBio.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        paymentAddress: editPayment.trim(),
        avatarFrame: editFrame,
        privacySettings: editPrivacy,
      });
      if (data.success && data.user) {
        onUpdateUser(data.user);
        setProfileSuccessMsg('प्रोफ़ाइल, @यूजरनेम और गोपनीयता सेटिंग्स सफलतापूर्वक अपडेट हो गईं!');
        setTimeout(() => {
          setIsEditingProfile(false);
          setProfileSuccessMsg('');
        }, 1200);
      } else {
        setProfileErrorMsg(data.message || 'प्रोफ़ाइल अपडेट करने में समस्या आई।');
      }
    } catch (err) {
      console.error('Error updating profile:', err);
      setProfileErrorMsg('सर्वर से संपर्क करने में समस्या आई।');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Open Submit Payment UTR Modal cleanly
  const openSubmitUtrModal = () => {
    setUtrInput(user.utrNumber || '');
    setUtrScreenshot(user.paymentScreenshot || '');
    setUtrError('');
    setUtrSuccessMsg('');
    setShowUtrModal(true);
  };

  const handleUtrScreenshotFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setUtrError('फ़ाइल का आकार 12MB से कम होना चाहिए।');
      return;
    }
    try {
      setUtrError('');
      const compressed = await readFileAsCompressedDataUrl(file, {
        maxDim: 1100,
        quality: 0.78,
        maxChars: 280000,
      });
      setUtrScreenshot(compressed);
    } catch {
      setUtrError('स्क्रीनशॉट पढ़ने में समस्या आई। कृपया दूसरी छवि चुनें।');
    }
    e.target.value = '';
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    setUtrError('');
    setUtrSuccessMsg('');

    const cleanUtr = utrInput.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanUtr.length < 6 || !/^[A-Z0-9_-]{6,40}$/.test(cleanUtr)) {
      setUtrError('कृपया कम से कम 6 अक्षरों/अंकों का मान्य UTR या ट्रांजैक्शन आईडी दर्ज करें।');
      return;
    }
    if (!utrScreenshot || !utrScreenshot.startsWith('data:image/')) {
      setUtrError('कृपया पेमेंट प्रूफ स्क्रीनशॉट अपलोड करें।');
      return;
    }

    setIsSubmittingUtr(true);
    try {
      const res = await api.submitPaymentUtr({
        memberId: user.memberId,
        utrNumber: cleanUtr,
        paymentScreenshot: utrScreenshot,
      });
      if (res?.success && res.user) {
        onUpdateUser(res.user);
        setUtrSuccessMsg(
          res.message || 'आपका पेमेंट UTR और स्क्रीनशॉट सीधे एडमिन के Pending Registrations में भेज दिया गया है!'
        );
        setTimeout(() => {
          setShowUtrModal(false);
          setUtrSuccessMsg('');
        }, 1600);
      } else {
        setUtrError(res?.message || 'UTR सबमिट करने में समस्या आई। कृपया पुनः प्रयास करें।');
      }
    } catch {
      setUtrError('नेटवर्क त्रुटि: कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmittingUtr(false);
    }
  };

  const totalIoisNotifications =
    socialNotifs.totalUnreadDms + socialNotifs.totalUnreadGroups + socialNotifs.pendingFriendRequests;

  return (
    <div className="w-full max-w-full mx-auto py-1.5 sm:py-2.5 px-1 sm:px-2 lg:px-3 space-y-3.5 sm:space-y-4 overflow-x-clip">
      {/* ==================== AMAZON PAY STYLE FINTECH HEADER ==================== */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 lg:p-6 text-white shadow-2xl relative overflow-hidden border border-blue-900/60">
        {/* Subtle Watermark */}
        <div className="absolute -right-8 -bottom-8 opacity-8 pointer-events-none hidden sm:block">
          <EmoLogo variant="badge" size={220} />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 min-w-0">
          {/* User info */}
          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
            <div className="shrink-0">
              <LiveAvatarFrame
                frame={user.avatarFrame || 'rainbow_vortex'}
                profilePic={user.profilePic}
                name={user.name}
                size="lg"
                showEditButton={true}
                onEditClick={() => setShowAvatarCropper(true)}
                showFrameSelectorButton={true}
                onFrameSelectorClick={() => {
                  setSelectedPreviewFrame((user.avatarFrame as AvatarFrameType) || 'rainbow_vortex');
                  setShowFrameModal(true);
                }}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] sm:text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  <EmoneyOSpan size="xs" /> PAY DASHBOARD
                </span>
                {user.verificationStatus === 'approved' ? (
                  <span className="bg-emerald-500 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-xs whitespace-nowrap">
                    <BadgeCheck className="w-3 h-3 shrink-0" />
                    VERIFIED KYC
                  </span>
                ) : user.verificationStatus === 'rejected' ? (
                  <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-xs whitespace-nowrap">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    REJECTED (अस्वीकृत)
                  </span>
                ) : (
                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-xs whitespace-nowrap">
                    <Clock className="w-3 h-3 shrink-0" />
                    KYC UNDER REVIEW
                  </span>
                )}
              </div>

              <h2 className="text-[clamp(1.1rem,2.6vw,1.65rem)] font-black tracking-tight text-white mt-0.5 leading-snug break-words">
                {user.name}
              </h2>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1.5">
                <div className="inline-flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-lg border border-white/15 max-w-full">
                  <span className="text-[11px] sm:text-xs font-mono font-bold text-amber-300 truncate">
                    {user.memberId}
                  </span>
                  <button
                    onClick={copyMemberId}
                    className="p-0.5 text-amber-200 hover:text-white shrink-0"
                    title="आईडी कॉपी करें"
                  >
                    {copiedId ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIoisNav({ subTab: 'explore' });
                    setActiveTab('iois');
                  }}
                  className="text-[10.5px] sm:text-[11px] font-bold bg-indigo-500/30 hover:bg-indigo-500/45 text-cyan-200 px-2 py-0.5 rounded-lg border border-indigo-400/40 inline-flex items-center gap-1 transition-all max-w-full"
                  title="अपनी सोशल प्रोफ़ाइल देखें"
                >
                  <AtSign className="w-3 h-3 shrink-0" />
                  <span className="truncate">{user.username || user.memberId.toLowerCase()}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIoisNav({ subTab: 'explore' });
                    setActiveTab('iois');
                  }}
                  className="text-[10.5px] sm:text-[11px] font-bold bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 px-2 py-0.5 rounded-lg border border-emerald-400/30 inline-flex items-center gap-1 transition-all tabular-nums whitespace-nowrap"
                >
                  <Eye className="w-3 h-3 shrink-0" />
                  <span>{user.profileViewsCount || 0} Views</span>
                </button>
                <span className="text-[11px] sm:text-xs text-blue-200 font-semibold tabular-nums">
                  {user.planName} (₹{user.planAmount})
                </span>
                <span className="text-[10.5px] sm:text-[11px] text-slate-300 inline-flex items-center gap-1 bg-white/5 px-2 py-0.5 rounded-lg border border-white/10 whitespace-nowrap tabular-nums">
                  <Calendar className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>जॉइनिंग: <strong>{new Date(user.registrationDate).toLocaleDateString('hi-IN')}</strong></span>
                </span>
              </div>
            </div>
          </div>

          {/* Quick Header Actions — equal-height balanced row on mobile, compact inline on lg+ */}
          <div className="grid grid-cols-[1fr_auto_auto] sm:flex sm:flex-wrap items-center gap-2 shrink-0 border-t lg:border-t-0 border-white/10 pt-3 lg:pt-0 w-full lg:w-auto">
            <button
              onClick={onOpenIdCard}
              className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2.5 sm:py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl text-[11px] sm:text-xs font-black shadow-md active:scale-95 transition-all whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 text-amber-300 shrink-0" />
              <span>3D डिजिटल आईडी</span>
            </button>
            <button
              onClick={() => setIsEditingProfile(true)}
              className="flex items-center justify-center gap-1 px-3 py-2.5 sm:py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-[11px] sm:text-xs font-bold transition-all active:scale-95 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-300 shrink-0" />
              <span>एडिट</span>
            </button>
            <button
              onClick={onLogout}
              title="लॉगआउट"
              aria-label="लॉगआउट"
              className="flex items-center justify-center px-3 py-2.5 sm:p-2 bg-rose-500/85 hover:bg-rose-600 rounded-xl text-white transition-all active:scale-95"
            >
              <LogOut className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Persistent Rejection Notice Banner for Rejected Users */}
        {user.verificationStatus === 'rejected' && (
          <div className="mt-4 bg-rose-950/90 border-2 border-rose-400 rounded-2xl p-3.5 sm:p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="space-y-1">
              <p className="text-xs font-black text-rose-200 uppercase flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>आपका KYC सत्यापन अस्वीकृत हुआ है — कारण:</span>
              </p>
              <p className="text-xs sm:text-sm font-bold text-white leading-relaxed">
                {user.rejectionReason || 'पेमेंट सत्यापन में विसंगति या अधूरा स्क्रीनशॉट।'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openSubmitUtrModal}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shrink-0 transition-all active:scale-95 flex items-center gap-1.5 shadow-sm"
              >
                <Receipt className="w-3.5 h-3.5 text-amber-300" />
                <span>Submit Payment UTR</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl shrink-0 transition-all active:scale-95"
              >
                📩 Admin Support Chat पर बात करें
              </button>
            </div>
          </div>
        )}

        {/* ==================== AMAZON PAY EARNINGS WALLET CARD ==================== */}
        <div className="mt-4 sm:mt-5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 rounded-2xl p-3.5 sm:p-5 text-slate-950 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 border border-amber-300 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="bg-slate-950 text-amber-300 text-[10px] font-black uppercase px-2 py-0.5 rounded-md whitespace-nowrap">
                EmoneyO PAY WALLET
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-900">
                कुल अनुमानित अर्निंग्स (Total Rewards)
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-1">
              <span className="text-[clamp(1.85rem,4.5vw,2.6rem)] leading-none font-black tracking-tight text-slate-950 tabular-nums">
                ₹{referralsData?.stats.earningsEstimate || 0}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-800 tabular-nums">
                ({referralsData?.stats.approvedDirectCount || 0} सत्यापित डाउनलाइन)
              </span>
            </div>
            <p className="text-[11px] font-semibold text-slate-900 mt-1.5 flex items-start sm:items-center gap-1 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-900 shrink-0 mt-0.5 sm:mt-0" />
              <span className="min-w-0 break-all">
                डायरेक्ट पेआउट पता: <strong className="font-mono">{user.paymentAddress}</strong>
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={openSubmitUtrModal}
              className="px-3.5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-black text-[11px] sm:text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Receipt className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Submit Payment UTR</span>
            </button>
            {onOpenSponsorJoin && (
              <button
                onClick={onOpenSponsorJoin}
                className="px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[11px] sm:text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-amber-300 shrink-0" />
                <span>स्पॉन्सर ID से मेंबर जोड़ें</span>
              </button>
            )}
            <button
              onClick={onOpenPromotionKit}
              className="min-[420px]:col-span-2 sm:col-span-1 px-4 py-2.5 bg-slate-950 hover:bg-slate-900 text-amber-300 font-black text-[11px] sm:text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Gift className="w-4 h-4 text-amber-400 shrink-0" />
              <span>इनवाइट & रिवार्ड्स</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== LIVE NOTIFICATION CENTER (IOIS CHAT & HELP ALERTS) ==================== */}
      {totalIoisNotifications > 0 && (
        <div className="mt-4 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-3.5 sm:p-4 border border-indigo-500/40 shadow-xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black text-amber-300">
                  IOIS CHAT & HELP लाइव सूचनाएं ({totalIoisNotifications} नए अलर्ट)
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-300">
                  किस सदस्य ने कितने मैसेज भेजे और किसकी फ्रेंड रिक्वेस्ट आई है — सीधे टैप करके खोलें
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIoisNav({ subTab: 'dm' });
                setActiveTab('iois');
              }}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black rounded-xl shrink-0"
            >
              IOIS HUB खोलें
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {/* Unread Direct Messages */}
            {socialNotifs.dmSenders.map((s) => (
              <button
                key={s.senderId}
                type="button"
                onClick={() => {
                  setIoisNav({ subTab: 'dm', targetId: s.senderId });
                  setActiveTab('iois');
                }}
                className="flex items-center justify-between gap-2 p-2.5 bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl text-left transition-all"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-white truncate">
                    💬 {s.senderName} <span className="text-[10px] text-cyan-300 font-mono">@{s.senderUsername || s.senderId}</span>
                  </p>
                  <p className="text-[10px] text-slate-300 truncate">{s.lastMessage}</p>
                </div>
                <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shrink-0">
                  {s.count} मैसेज
                </span>
              </button>
            ))}

            {/* Unread Group Messages */}
            {socialNotifs.groupUnreads.map((g) => (
              <button
                key={g.groupId}
                type="button"
                onClick={() => {
                  setIoisNav({ subTab: 'groups', groupId: g.groupId });
                  setActiveTab('iois');
                }}
                className="flex items-center justify-between gap-2 p-2.5 bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl text-left transition-all"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-white truncate">
                    {g.avatarEmoji} {g.groupName}
                  </p>
                  <p className="text-[10px] text-slate-300 truncate">{g.lastMessage}</p>
                </div>
                <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full shrink-0">
                  {g.count} नए
                </span>
              </button>
            ))}

            {/* Pending Friend Requests */}
            {socialNotifs.pendingFriendRequests > 0 && (
              <button
                type="button"
                onClick={() => {
                  setIoisNav({ subTab: 'friends' });
                  setActiveTab('iois');
                }}
                className="flex items-center justify-between gap-2 p-2.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 rounded-2xl text-left transition-all"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-emerald-200 truncate">
                    🤝 नई फ्रेंड रिक्वेस्ट
                  </p>
                  <p className="text-[10px] text-emerald-100 truncate">
                    {socialNotifs.friendRequests.map((r) => r.name).join(', ')}
                  </p>
                </div>
                <span className="bg-emerald-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full shrink-0">
                  {socialNotifs.pendingFriendRequests} रिक्वेस्ट
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== ACCOUNT SECURITY NOTICE ==================== */}
      <div className="mt-4 bg-rose-50 border border-rose-200 rounded-2xl p-3 text-left flex items-start gap-2.5 shadow-2xs">
        <Shield className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <p className="text-[11px] font-semibold text-rose-900 leading-relaxed">
          🔒 <strong>सुरक्षा चेतावनी:</strong> अपना पासवर्ड, OTP या PIN किसी के साथ भी साझा न करें — आधिकारिक Admin, टीम अधिकारी या आधिकारिक HELP LINE के साथ भी नहीं। यदि कोई नया डिवाइस लॉगिन करता है तो पुराना डिवाइस तुरंत लॉगआउट हो जाएगा।
        </p>
      </div>

      {/* ==================== AMAZON PAY STYLE QUICK ACTION TILES ==================== */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-5 border border-slate-200 shadow-md">
        <h3 className="text-[11px] sm:text-xs font-extrabold text-slate-700 uppercase tracking-wide mb-2.5 sm:mb-3 flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="safe-wrap">क्विक सर्विसेज व अर्निंग डैशबोर्ड (Quick Actions)</span>
        </h3>

        <div className="grid grid-cols-3 min-[420px]:grid-cols-4 sm:grid-cols-5 lg:grid-cols-5 xl:grid-cols-10 gap-1.5 sm:gap-2.5 text-center">
          {/* Tile 0: IOIS CHAT & HELP */}
          <button
            onClick={() => {
              setIoisNav({ subTab: 'feed' });
              setActiveTab('iois');
            }}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-indigo-50/70 transition-all active:scale-95 group relative"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 via-blue-600 to-purple-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform relative">
              <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" />
              {totalIoisNotifications > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] font-black min-w-4 h-4 px-1 rounded-full flex items-center justify-center border border-white">
                  {totalIoisNotifications}
                </span>
              )}
            </div>
            <span className="text-[10px] sm:text-[11px] font-black text-indigo-800 mt-1.5 leading-tight safe-wrap">
              IOIS CHAT
            </span>
          </button>

          {/* Tile 0B: Sponsor Assist Join New Member */}
          {onOpenSponsorJoin && (
            <button
              onClick={onOpenSponsorJoin}
              className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-emerald-50/70 transition-all active:scale-95 group"
            >
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                <UserPlus className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-800 mt-1.5 leading-tight safe-wrap">
                मेंबर जोड़ें
              </span>
            </button>
          )}

          {/* Tile 1: 3D ID Card */}
          <button
            onClick={onOpenIdCard}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-blue-50/70 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <QrCode className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              आईडी कार्ड
            </span>
          </button>

          {/* Tile 2: Refer & Earn */}
          <button
            onClick={onOpenPromotionKit}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-amber-50/70 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Gift className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              रेफरल किट
            </span>
          </button>

          {/* Tile 3: Team Downlines */}
          <button
            onClick={() => setActiveTab('team')}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-emerald-50/70 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              मेरी टीम ({referralsData?.stats.totalTeam || 0})
            </span>
          </button>

          {/* Tile 4: Device Security */}
          <button
            onClick={() => setActiveTab('devices')}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-sky-50/70 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-sky-600 to-blue-700 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform relative">
              <SmartphoneNfc className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              <span className="absolute -top-1 -right-1 bg-emerald-400 text-slate-950 font-black text-[9px] w-4 h-4 rounded-full flex items-center justify-center border border-white">
                {user.activeDevices?.length || 1}
              </span>
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              डिवाइस लॉग्स
            </span>
          </button>

          {/* Tile 5: Live Help Chat */}
          <button
            onClick={() => setActiveTab('chat')}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-violet-50/70 transition-all active:scale-95 group relative"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-violet-600 to-purple-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform relative">
              <HelpCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              {userUnreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-white">
                  {userUnreadCount}
                </span>
              )}
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              हेल्प चैट
            </span>
          </button>

          {/* Tile 6: Edit Profile */}
          <button
            onClick={() => setIsEditingProfile(true)}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-slate-100 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-slate-700 to-slate-800 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Edit3 className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              प्रोफाइल
            </span>
          </button>

          {/* Tile 7: Telegram Group */}
          <a
            href={telegramLink}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-sky-50/70 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-sky-500 to-blue-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Send className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              टेलीग्राम
            </span>
          </a>

          {/* Tile 8: Copy Referral */}
          <button
            onClick={copyReferralLink}
            className="flex flex-col items-center p-1.5 sm:p-2 rounded-2xl hover:bg-emerald-50/70 transition-all active:scale-95 group"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-green-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              {copiedLink ? <Check className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" /> : <Share2 className="w-5 h-5 sm:w-6 sm:h-6 text-white" />}
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 mt-1.5 leading-tight safe-wrap">
              {copiedLink ? 'कॉपी हुआ' : 'शेयर लिंक'}
            </span>
          </button>
        </div>
      </div>

      {/* Quick Tile Extension notice & Verification Banner */}
      {!user.canShareReferral && (
        <div className="mt-4 bg-amber-50 border border-amber-300 rounded-2xl p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-amber-900">
                पेमेंट सत्यापन प्रक्रियाधीन (Verification Under Process)
                {user.utrNumber ? ` • UTR: ${user.utrNumber}` : ''}
              </p>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                एडमिन द्वारा आपके पेमेंट स्क्रीनशॉट व UTR की जांच की जा रही है।{' '}
                <strong className="text-amber-950">
                  एडमिन द्वारा वेरीफाई व अप्रूव होने के बाद ही आपका रेफरल लिंक एक्टिवेट होगा
                </strong>{' '}
                और आप डाउनलाइन कमीशन प्राप्त कर सकेंगे।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openSubmitUtrModal}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-sm transition-all active:scale-95 flex items-center gap-1.5 shrink-0 self-start sm:self-center"
          >
            <Receipt className="w-3.5 h-3.5 text-amber-300" />
            <span>Submit Payment UTR</span>
          </button>
        </div>
      )}

      {/* ==================== SUB-TABS (Auto-Adjusting Uniform Grid Across Every Screen) ==================== */}
      <div className="bg-white/90 p-1.5 sm:p-2 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-2 min-[480px]:grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-2">
        <button
          onClick={() => setActiveTab('pay_overview')}
          className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-black transition-all min-w-0 ${
            activeTab === 'pay_overview'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">अर्निंग व रेफरल</span>
        </button>
        <button
          onClick={() => setActiveTab('iois')}
          className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-black transition-all min-w-0 ${
            activeTab === 'iois'
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25'
              : 'bg-indigo-50/60 text-indigo-800 hover:bg-indigo-50 border border-indigo-200/80'
          }`}
        >
          <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">IOIS CHAT</span>
          {totalIoisNotifications > 0 && (
            <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black shrink-0 tabular-nums">
              {totalIoisNotifications}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('team')}
          className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-black transition-all min-w-0 ${
            activeTab === 'team'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">मेरी टीम</span>
          {referralsData?.stats.totalTeam ? (
            <span className="bg-amber-400 text-slate-950 text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 tabular-nums">
              {referralsData.stats.totalTeam}
            </span>
          ) : null}
        </button>
        <button
          onClick={() => setActiveTab('devices')}
          className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-black transition-all min-w-0 ${
            activeTab === 'devices'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">डिवाइस सुरक्षा</span>
          <span className="bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 tabular-nums">
            {user.activeDevices?.length || 1}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`col-span-2 min-[480px]:col-span-1 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-black transition-all min-w-0 ${
            activeTab === 'chat'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate">सपोर्ट चैट</span>
          {userUnreadCount > 0 ? (
            <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black shrink-0 shadow-xs tabular-nums">
              {userUnreadCount} नया
            </span>
          ) : chatMessages.length > 0 ? (
            <span className="bg-blue-100 text-blue-700 text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 tabular-nums">
              {chatMessages.length}
            </span>
          ) : null}
        </button>
      </div>

      {/* ==================== TAB 0: IOIS CHAT & HELP HUB ==================== */}
      {activeTab === 'iois' && (
        <div className="mt-4">
          <IoisSocialHub
            currentUser={user}
            onUpdateUser={onUpdateUser}
            initialSubTab={ioisNav.subTab}
            initialChatTargetId={ioisNav.targetId}
            initialGroupId={ioisNav.groupId}
          />
        </div>
      )}

      {/* ==================== TAB 1: PAY OVERVIEW & REFERRAL ==================== */}
      {activeTab === 'pay_overview' && (
        <div className="space-y-3.5 sm:space-y-4">
          {/* Earnings Breakdown Ledger Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-xs h-full flex flex-col justify-between min-w-0">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase truncate">कुल टीम सदस्य</span>
              <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
                {referralsData?.stats.totalTeam || 0}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                सत्यापित: {referralsData?.stats.approvedDirectCount || 0}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-xs h-full flex flex-col justify-between min-w-0">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase truncate">लेवल 1 डायरेक्ट</span>
              <p className="text-xl sm:text-2xl font-black text-blue-600 mt-1 tabular-nums">
                {referralsData?.stats.directCount || 0}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">प्रत्यक्ष रेफरल</p>
            </div>

            <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-xs h-full flex flex-col justify-between min-w-0">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase truncate">लेवल 2 व 3 टीम</span>
              <p className="text-xl sm:text-2xl font-black text-indigo-600 mt-1 tabular-nums">
                {(referralsData?.stats.level2Count || 0) + (referralsData?.stats.level3Count || 0)}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">फास्ट इनकम डाउनलाइन</p>
            </div>

            <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-xs h-full flex flex-col justify-between min-w-0">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase truncate">भुगतान गंतव्य</span>
              <p className="text-[11px] sm:text-xs font-mono font-bold text-slate-800 mt-1 truncate" title={user.paymentAddress}>
                {user.paymentAddress}
              </p>
              <p className="text-[10px] text-emerald-700 font-bold mt-0.5 flex items-center gap-0.5">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                <span className="truncate">सक्रिय UPI खाता</span>
              </p>
            </div>
          </div>

          {/* Referral Link & Social Sharing */}
          <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-blue-600" />
                  आपका व्यक्तिगत रेफरल लिंक (INVITE & EARN)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 font-medium">
                  दोस्तों को अपने लिंक से जॉइन करवाएं और प्रत्येक मेंबर पर सीधी कमाई पाएं।
                </p>
              </div>

              <button
                onClick={onOpenPromotionKit}
                className="self-start sm:self-auto px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-amber-500/20 active:scale-95 transition-all flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                प्रमोशन किट व पोस्टर
              </button>
            </div>

            {user.canShareReferral ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    value={referralUrl}
                    className="flex-1 px-4 py-3 bg-slate-50 rounded-xl border border-slate-300 font-mono text-xs sm:text-sm font-bold text-slate-800 select-all focus:outline-hidden"
                  />
                  <button
                    onClick={copyReferralLink}
                    className="py-3 px-5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/25 active:scale-95 transition-all flex items-center justify-center gap-2 shrink-0"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? 'लिंक कॉपी हो गया!' : 'लिंक कॉपी करें'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-1">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `🚨🚨 आ गया घर बैठे ऑनलाइन कमाई करने का सबसे आसान तरीका (EmoneyO)! EmoneyO NORMAL & FAST INCOME SERVICE से अभी जुड़ें। मेरा स्पॉन्सर आईडी है: ${user.memberId}। इस लिंक से अभी रजिस्टर करें: ${referralUrl}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">व्हाट्सप्प शेयर</span>
                  </a>

                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${encodeURIComponent(
                      `EmoneyO (Earn Money Online)! जॉइनिंग हेतु स्पॉन्सर आईडी: ${user.memberId}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span className="truncate">टेलीग्राम शेयर</span>
                  </a>

                  <button
                    onClick={onOpenIdCard}
                    className="min-[380px]:col-span-2 sm:col-span-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95"
                  >
                    <QrCode className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="truncate">कार्ड QR शेयर करें</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-slate-100 p-4 rounded-2xl border border-slate-300 text-center">
                <Lock className="w-6 h-6 text-slate-500 mx-auto mb-1.5" />
                <p className="text-xs font-bold text-slate-800">
                  रेफरल लिंक अभी लॉक है (Locked)
                </p>
                <p className="text-[11px] text-slate-600 mt-1 max-w-md mx-auto">
                  जैसे ही एडमिन आपके पेमेंट स्क्रीनशॉट को वेरीफाई करेंगे, आपका रेफरल लिंक एक्टिव हो जाएगा और आप असीमित कमाई कर सकेंगे।
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: TEAM MEMBERS (PRIVACY MASKED — Mobile Cards + Desktop Table) ==================== */}
      {activeTab === 'team' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-md">
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600 shrink-0" />
                <span>मेरी डाउनलाइन टीम (रेफरल सदस्य)</span>
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                🔒 पूर्ण गोपनीयता: केवल आईडी, नाम, जॉइनिंग तारीख व प्लान प्रदर्शित (संपर्क जानकारी सुरक्षित)
              </p>
            </div>
            <button
              onClick={fetchTeam}
              className="text-xs font-extrabold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg px-3 py-1.5 shrink-0"
            >
              रिफ्रेश करें
            </button>
          </div>

          {isLoadingTeam ? (
            <div className="py-8 text-center text-xs text-slate-500 font-semibold">
              टीम जानकारी लोड हो रही है...
            </div>
          ) : !referralsData || referralsData.directMembers.length === 0 ? (
            <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 p-5 sm:p-6">
              <Users className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">अभी तक कोई डाउनलाइन सदस्य नहीं जुड़ा है</p>
              <p className="text-xs text-slate-500 mt-1">
                अपना रेफरल लिंक दोस्तों के साथ साझा करें और कमाई की शुरुआत करें!
              </p>
            </div>
          ) : (() => {
            const allMembers = [
              ...referralsData.directMembers,
              ...(referralsData.level2Members || []),
              ...(referralsData.level3Members || []),
            ];
            return (
              <>
                {/* Mobile Stacked Cards (zero sideways scroll on phones) */}
                <div className="md:hidden space-y-2.5">
                  {allMembers.map((m, idx) => (
                    <div
                      key={`mob-${m.memberId}-${idx}`}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-extrabold text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md shrink-0">
                            L{m.level}
                          </span>
                          <span className="font-black text-xs text-slate-900 truncate">
                            {m.name}
                          </span>
                        </div>
                        {m.status === 'approved' ? (
                          <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full shrink-0">
                            VERIFIED
                          </span>
                        ) : (
                          <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full shrink-0">
                            PENDING
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600">
                        <span className="font-mono font-bold text-blue-800">{m.memberId}</span>
                        <span className="tabular-nums text-slate-500">
                          {new Date(m.joiningDate).toLocaleDateString('hi-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600 truncate">
                        {m.planName}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tablet & Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase font-black tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">लेवल</th>
                        <th className="py-2.5 px-3">मेंबर आईडी</th>
                        <th className="py-2.5 px-3">सदस्य का नाम</th>
                        <th className="py-2.5 px-3">प्लान</th>
                        <th className="py-2.5 px-3">जॉइनिंग तारीख</th>
                        <th className="py-2.5 px-3">स्टेटस</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {allMembers.map((m, idx) => (
                        <tr key={`desk-${m.memberId}-${idx}`} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3">
                            <span className="font-extrabold text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md">
                              L{m.level}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-900">
                            {m.memberId}
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-800">
                            {m.name}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {m.planName}
                          </td>
                          <td className="py-3 px-3 text-slate-500 tabular-nums">
                            {new Date(m.joiningDate).toLocaleDateString('hi-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3 px-3">
                            {m.status === 'approved' ? (
                              <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                VERIFIED
                              </span>
                            ) : (
                              <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                                PENDING
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ==================== TAB 3: MULTI-DEVICE LOGIN SECURITY ==================== */}
      {activeTab === 'devices' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-blue-600 shrink-0" />
                <span>मल्टी-डिवाइस सुरक्षित लॉगिन (Multi-Device Security)</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                आप एक ही अकाउंट से अपने मोबाइल, लैपटॉप या टैबलेट में एक साथ सुरक्षित लॉगिन कर सकते हैं।
              </p>
            </div>

            <button
              onClick={() => handleRevokeDevice(undefined, true)}
              disabled={isRevokingDevice || (user.activeDevices?.length || 0) <= 1}
              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-black transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1.5 w-full sm:w-auto shrink-0"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>अन्य सभी डिवाइस से लॉगआउट करें</span>
            </button>
          </div>

          {deviceSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center gap-2 text-emerald-800 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{deviceSuccessMsg}</span>
            </div>
          )}

          {/* Device Sessions List */}
          <div className="space-y-2.5 sm:space-y-3">
            {(user.activeDevices && user.activeDevices.length > 0
              ? user.activeDevices
              : [
                  {
                    deviceId: 'dev-curr',
                    deviceName: 'वर्तमान मोबाइल डिवाइस (Current Phone)',
                    deviceType: 'mobile',
                    browser: 'Chrome Mobile',
                    os: 'Android / iOS',
                    lastActive: new Date().toISOString(),
                    isCurrent: true,
                  },
                ]
            ).map((dev, i) => {
              const isCurrent = i === 0 || dev.isCurrent;
              return (
                <div
                  key={dev.deviceId || i}
                  className={`p-3 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 transition-all min-w-0 ${
                    isCurrent
                      ? 'bg-blue-50/70 border-blue-200 shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCurrent ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {dev.deviceType === 'desktop' ? (
                        <Laptop className="w-5 h-5" />
                      ) : (
                        <Smartphone className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 break-words">
                          {dev.deviceName || 'Authorized Device'}
                        </p>
                        {isCurrent && (
                          <span className="bg-emerald-500 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                            यह डिवाइस (ACTIVE NOW)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {dev.browser} • {dev.os} • अंतिम सक्रिय:{' '}
                        {new Date(dev.lastActive).toLocaleDateString('hi-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  {!isCurrent && (
                    <button
                      onClick={() => handleRevokeDevice(dev.deviceId)}
                      disabled={isRevokingDevice}
                      className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 hover:text-rose-600 hover:border-rose-300 text-xs font-bold rounded-xl transition-all"
                    >
                      लॉगआउट
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
            🔒 <strong>क्लाउड मल्टी-डिवाइस सुरक्षा:</strong> आपका डेटा किसी भी डिवाइस पर सुरक्षित रहता है। यदि आपने किसी अन्य फोन या कंप्यूटर पर अपना अकाउंट खोला था, तो आप यहां से एक क्लिक में उसे समाप्त कर सकते हैं।
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CHAT WITH ADMIN / SUPPORT DESK ==================== */}
      {activeTab === 'chat' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-md overflow-hidden flex flex-col h-[56dvh] min-h-[340px] max-h-[540px]">
          <div className="bg-slate-900 px-3.5 sm:px-4 py-3 text-white flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="font-black text-xs sm:text-sm truncate">
                EmoneyO आधिकारिक सपोर्ट डेस्क
              </span>
            </div>
            <span className="text-[10px] text-emerald-300 font-semibold truncate">
              24x7 सुरक्षित लाइव हेल्प डेस्क
            </span>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
                <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-xs font-semibold">एडमिन को कोई भी प्रश्न या समस्या पूछें</p>
              </div>
            ) : (
              chatMessages.map((msg) => {
                const isAdmin = msg.sender === 'admin';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isAdmin ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed shadow-xs ${
                        isAdmin
                          ? 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                          : 'bg-blue-600 text-white rounded-tr-xs'
                      }`}
                    >
                      {isAdmin && (
                        <p className="text-[10px] font-black text-blue-600 mb-1 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          <EmoneyOSpan size="xs" /> <span>एडमिन (Official)</span>
                        </p>
                      )}
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                      {msg.imageUrl && (
                        <div
                          onClick={() => setPreviewMediaModal({ type: 'image', url: msg.imageUrl! })}
                          className="mt-2 rounded-xl overflow-hidden max-h-56 border border-slate-200 cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={msg.imageUrl}
                            alt="Attachment"
                            className="w-full h-auto object-cover max-h-56"
                          />
                        </div>
                      )}
                      {msg.videoUrl && (
                        <div className="mt-2 rounded-xl overflow-hidden max-h-56 bg-black border border-slate-700">
                          <video
                            src={msg.videoUrl}
                            controls
                            className="w-full max-h-56 object-contain"
                            preload="metadata"
                          />
                        </div>
                      )}
                      {msg.linkUrl && (
                        <a
                          href={msg.linkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1 text-[11px] underline font-bold bg-white/20 px-2 py-0.5 rounded-lg"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span className="truncate max-w-[200px]">{msg.linkUrl}</span>
                        </a>
                      )}
                      <span
                        className={`block text-[9px] mt-1 text-right ${
                          isAdmin ? 'text-slate-400' : 'text-blue-200'
                        }`}
                      >
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Multimedia Attachment Previews */}
          {(chatImage || chatVideo || showLinkInput) && (
            <div className="p-2.5 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center gap-2">
              {chatImage && (
                <div className="relative inline-block rounded-xl overflow-hidden border border-slate-300">
                  <img src={chatImage} alt="Attachment Preview" className="w-14 h-14 object-cover" />
                  <button
                    type="button"
                    onClick={() => setChatImage('')}
                    className="absolute top-0 right-0 bg-rose-600 text-white p-0.5 rounded-bl-lg shadow-xs"
                    title="फोटो हटाएं"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {chatVideo && (
                <div className="relative inline-flex items-center gap-1.5 bg-blue-100 text-blue-900 px-2.5 py-1.5 rounded-xl border border-blue-300 text-xs font-bold">
                  <Video className="w-4 h-4 text-blue-700" />
                  <span>वीडियो चयनित</span>
                  <button
                    type="button"
                    onClick={() => setChatVideo('')}
                    className="p-0.5 text-rose-600 hover:text-rose-800"
                    title="वीडियो हटाएं"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {showLinkInput && (
                <div className="flex-1 min-w-[200px] flex items-center gap-1">
                  <input
                    type="url"
                    placeholder="https://... लिंक यहाँ चिपकाएं"
                    value={chatLink}
                    onChange={(e) => setChatLink(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowLinkInput(false);
                      setChatLink('');
                    }}
                    className="p-1 text-slate-500 hover:text-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Chat Composer Form */}
          <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex items-center gap-1.5 sm:gap-2">
            {/* Hidden File Inputs */}
            <input
              ref={chatImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleChatImageSelect}
            />
            <input
              ref={chatVideoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/ogg"
              className="hidden"
              onChange={handleChatVideoSelect}
            />

            {/* Attachment Action Buttons */}
            <button
              type="button"
              onClick={() => chatImageInputRef.current?.click()}
              title="फोटो / तस्वीर अपलोड करें"
              className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors shrink-0"
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => chatVideoInputRef.current?.click()}
              title="वीडियो अपलोड करें"
              className="p-2 rounded-xl text-slate-500 hover:text-purple-600 hover:bg-purple-50 transition-colors shrink-0"
            >
              <Video className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowLinkInput(!showLinkInput)}
              title="लिंक साझा करें"
              className="p-2 rounded-xl text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            <input
              type="text"
              placeholder="सपोर्ट के लिए संदेश लिखें..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              className="min-w-0 flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-900 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={isSendingChat || (!chatInput.trim() && !chatImage && !chatVideo && !chatLink.trim())}
              className="px-3 sm:px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden min-[380px]:inline">भेजें</span>
            </button>
          </form>
        </div>
      )}

      {/* ==================== 3D ATTRACTIVE FRAME SELECTION MODAL ==================== */}
      {showFrameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85">
          <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col border border-slate-200 animate-in zoom-in-95">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300" />
                <h3 className="font-black text-sm sm:text-base">3D आकर्षक प्रोफ़ाइल फ्रेम गैलरी (Attractive Frames)</h3>
              </div>
              <button
                onClick={() => setShowFrameModal(false)}
                className="p-1 rounded-full hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto max-h-[75vh] space-y-4">
              {/* Grand Live 3D Preview Card */}
              <div className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 rounded-3xl p-5 text-center text-white flex flex-col items-center border border-white/10 shadow-2xl overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.15)_0,transparent_70%)] pointer-events-none" />
                <span className="relative text-[10px] uppercase font-black text-amber-300 tracking-widest mb-3 px-3 py-0.5 rounded-full bg-white/10 border border-white/10">
                  ✨ 3D लाइव अवतार प्रीव्यू (Live Avatar Preview)
                </span>

                <div className="my-2">
                  <LiveAvatarFrame
                    frame={selectedPreviewFrame}
                    profilePic={user.profilePic}
                    name={user.name}
                    size="xl"
                  />
                </div>

                <p className="mt-2 font-black text-lg text-white">{user.name}</p>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap justify-center">
                  <span className="text-xs font-bold text-amber-300">
                    {ALL_AVATAR_FRAMES.find((f) => f.id === selectedPreviewFrame)?.hindiName}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    ({ALL_AVATAR_FRAMES.find((f) => f.id === selectedPreviewFrame)?.name})
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 max-w-sm">
                  {ALL_AVATAR_FRAMES.find((f) => f.id === selectedPreviewFrame)?.desc}
                </p>
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                {[
                  { id: 'all', label: `सभी (${ALL_AVATAR_FRAMES.length} फ्रेम)` },
                  { id: 'rainbow', label: '🌈 रेनबो व मिक्स्ड' },
                  { id: 'golden', label: '👑 24K रॉयल गोल्ड' },
                  { id: 'neon', label: '⚡ नियॉन व इलेक्ट्रिक' },
                  { id: 'mystic', label: '🔮 अर्काना व मिस्टिक' },
                  { id: 'elemental', label: '🔥 प्राकृतिक तत्व' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFrameFilterCategory(cat.id as any)}
                    className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap text-xs transition-all ${
                      frameFilterCategory === cat.id
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Frames Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ALL_AVATAR_FRAMES.filter(
                  (f) => frameFilterCategory === 'all' || f.themeCategory === frameFilterCategory
                ).map((f) => {
                  const isSelected = selectedPreviewFrame === f.id;
                  return (
                    <div
                      key={f.id}
                      onClick={() => setSelectedPreviewFrame(f.id)}
                      className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-center gap-3 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/80 shadow-md ring-2 ring-blue-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                      }`}
                    >
                      {/* Live Mini Frame Avatar Preview */}
                      <LiveAvatarFrame
                        frame={f.id}
                        profilePic={user.profilePic}
                        name={user.name}
                        size="xs"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-black text-slate-900 truncate">
                            {f.hindiName}
                          </p>
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                            {f.tag}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                          {f.name}
                        </p>
                        <p className="text-[10px] text-slate-600 leading-snug line-clamp-2 mt-1">
                          {f.desc}
                        </p>
                      </div>

                      <div className="shrink-0 pl-1">
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowFrameModal(false)}
                  className="px-4 py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-100"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  disabled={isSavingFrame}
                  onClick={() => handleSaveAvatarFrame(selectedPreviewFrame)}
                  className="flex-1 py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>{isSavingFrame ? 'सहेज रहे हैं...' : 'यह 3D फ्रेम प्रोफ़ाइल पर लागू करें'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Zoom Media Modal */}
      {previewMediaModal && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-3 bg-black/92">
          <div className="relative max-w-2xl w-full bg-slate-900 rounded-2xl p-3 flex flex-col items-center">
            <button
              onClick={() => setPreviewMediaModal(null)}
              className="absolute top-2 right-2 p-1.5 bg-white/20 hover:bg-white/30 text-white rounded-full z-10"
            >
              <X className="w-5 h-5" />
            </button>
            {previewMediaModal.type === 'image' ? (
              <img
                src={previewMediaModal.url}
                alt="Enlarged"
                className="max-h-[80vh] w-auto object-contain rounded-xl"
              />
            ) : (
              <video
                src={previewMediaModal.url}
                controls
                autoPlay
                className="max-h-[80vh] w-full object-contain rounded-xl"
              />
            )}
          </div>
        </div>
      )}

      {/* ==================== EDIT PROFILE MODAL ==================== */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85">
          <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col border border-slate-200 animate-in fade-in">
            <div className="bg-gradient-to-r from-blue-700 to-indigo-700 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-amber-300" />
                <h3 className="font-black text-sm sm:text-base">प्रोफ़ाइल जानकारी व गोपनीयता एडिट करें</h3>
              </div>
              <button
                onClick={() => setIsEditingProfile(false)}
                className="p-1 rounded-full hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-4 sm:p-5 overflow-y-auto max-h-[80vh] space-y-3.5">
              {profileErrorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl flex items-center gap-2 text-rose-700 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{profileErrorMsg}</span>
                </div>
              )}
              {profileSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center gap-2 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{profileSuccessMsg}</span>
                </div>
              )}

              {/* Locked Member ID & Sponsor ID Notice */}
              <div className="bg-slate-100 p-3 rounded-2xl border border-slate-200 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    मेंबर आईडी (स्थायी / लॉक):
                  </span>
                  <span className="font-mono font-black text-blue-700">{user.memberId}</span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    स्पॉन्सर आईडी (स्थायी / लॉक):
                  </span>
                  <span className="font-mono font-bold text-slate-800">{user.sponsorId}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">पूरा नाम</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">यूनिक @यूजरनेम (Username)</label>
                  <input
                    type="text"
                    placeholder="rahul_emo"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">बायो / परिचय (Profile Bio)</label>
                <textarea
                  rows={2}
                  placeholder="अपने बारे में और अपनी टीम के बारे में लिखें..."
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ईमेल</label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">मोबाइल नंबर</label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  कमाई प्राप्त करने का UPI / बैंक पता
                </label>
                <input
                  type="text"
                  required
                  value={editPayment}
                  onChange={(e) => setEditPayment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              {/* 25 Live 3D Frame Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  आईडी व प्रोफ़ाइल 3D लाइव फ्रेम चुनें ({ALL_AVATAR_FRAMES.length} प्रीमियम फ्रेम्स)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-1.5 border border-slate-200 rounded-2xl bg-slate-50">
                  {ALL_AVATAR_FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setEditFrame(f.id)}
                      className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 truncate transition-all ${
                        editFrame === f.id
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-blue-700 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className="shrink-0">{f.icon}</span>
                      <span className="truncate">{f.hindiName}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Privacy Toggles */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase">
                  गोपनीयता सेटिंग्स (Privacy Controls)
                </span>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                  <span>स्पॉन्सर / सार्वजनिक कार्ड पर मोबाइल नंबर छुपाएं</span>
                  <input
                    type="checkbox"
                    checked={editPrivacy.hidePhone}
                    onChange={(e) =>
                      setEditPrivacy((p) => ({ ...p, hidePhone: e.target.checked }))
                    }
                    className="accent-blue-600 w-4 h-4 rounded"
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                  <span>मेरा पेमेंट / UPI पता सार्वजनिक न करें</span>
                  <input
                    type="checkbox"
                    checked={editPrivacy.hidePayment}
                    onChange={(e) =>
                      setEditPrivacy((p) => ({ ...p, hidePayment: e.target.checked }))
                    }
                    className="accent-blue-600 w-4 h-4 rounded"
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer">
                  <span>ईमेल पता सार्वजनिक न करें</span>
                  <input
                    type="checkbox"
                    checked={editPrivacy.hideEmail}
                    onChange={(e) =>
                      setEditPrivacy((p) => ({ ...p, hideEmail: e.target.checked }))
                    }
                    className="accent-blue-600 w-4 h-4 rounded"
                  />
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="flex-1 py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95"
                >
                  {isSavingProfile ? 'सहेज रहे हैं...' : 'बदलाव सहेजें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Profile Photo Cropper Modal Overlay */}
      {showAvatarCropper && (
        <AvatarCropper
          initialImage={user.profilePic}
          onCropComplete={async (dataUrl) => {
            try {
              const data = await api.updateProfile(user.memberId, { profilePic: dataUrl });
              if (data.success && data.user) {
                onUpdateUser(data.user);
              }
            } catch (err) {
              console.error('Error saving avatar:', err);
            } finally {
              setShowAvatarCropper(false);
            }
          }}
          onCancel={() => setShowAvatarCropper(false)}
        />
      )}

      {/* ==================== SUBMIT PAYMENT UTR & PROOF MODAL ==================== */}
      {showUtrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/88 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl max-w-md w-full my-auto overflow-hidden flex flex-col border border-slate-200 max-h-[92dvh] animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base leading-tight">
                    Submit Payment UTR & Proof
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    सीधे एडमिन Pending Registrations में भेजें
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUtrModal(false)}
                className="p-1.5 rounded-full hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitUtr} className="p-4 sm:p-5 overflow-y-auto space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">मेंबर आईडी:</span>
                  <span className="font-mono font-black text-blue-700">{user.memberId}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">प्लान व राशि:</span>
                  <span className="font-black text-slate-900">
                    {user.planName} (₹{user.planAmount})
                  </span>
                </div>
                {user.utrNumber && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-bold">पिछला UTR:</span>
                    <span className="font-mono font-bold text-indigo-700">{user.utrNumber}</span>
                  </div>
                )}
              </div>

              {utrError && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl text-rose-700 text-xs font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{utrError}</span>
                </div>
              )}

              {utrSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-800 text-xs font-bold">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{utrSuccessMsg}</span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  UTR / ट्रांजैक्शन आईडी (Transaction Reference Number) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="उदा. 412589632145 या T250112..."
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs sm:text-sm font-black text-slate-900 uppercase focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  PhonePe, Google Pay, Paytm या बैंक ऐप से प्राप्त 12-अंकीय UTR / Ref No. दर्ज करें।
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                  पेमेंट प्रूफ स्क्रीनशॉट अपलोड करें (Payment Proof Screenshot) *
                </label>
                <div
                  onClick={() => utrScreenshotInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                    utrScreenshot
                      ? 'border-emerald-400 bg-emerald-50/70'
                      : 'border-slate-300 hover:border-blue-500 bg-slate-50'
                  }`}
                >
                  {utrScreenshot ? (
                    <div className="flex items-center justify-center gap-3">
                      <img
                        src={utrScreenshot}
                        alt="UTR Payment Proof"
                        className="h-20 w-20 object-cover rounded-xl border border-slate-300 shadow-xs"
                      />
                      <div className="text-left">
                        <p className="text-xs font-black text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          प्रूफ स्क्रीनशॉट संलग्न हो गया!
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          बदलने के लिए यहाँ क्लिक करें
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-2">
                      <Upload className="w-7 h-7 text-blue-600 mb-1.5" />
                      <p className="text-xs font-bold text-slate-800">
                        पेमेंट स्क्रीनशॉट अपलोड करें
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        JPG, PNG • सीधे एडमिन Pending वेरिफिकेशन हेतु
                      </p>
                    </div>
                  )}
                  <input
                    ref={utrScreenshotInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUtrScreenshotFile}
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUtrModal(false)}
                  className="flex-1 py-2.5 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingUtr}
                  className="flex-1 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-black text-xs rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50"
                >
                  {isSubmittingUtr ? 'सबमिट हो रहा है...' : 'Admin Pending में भेजें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
