import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Ban,
  ShieldCheck,
  Copy,
  Check,
  Phone,
  Mail,
  CreditCard,
  Users,
  Smartphone,
  Clock,
  FileText,
  ExternalLink,
  MessageSquare,
  Send,
  ZoomIn,
  AlertTriangle,
  History,
  UserCheck,
  Award,
  Box,
  Lock,
  Eye,
  EyeOff,
  Sliders,
} from 'lucide-react';
import {
  AuditLogEntry,
  ChatMessage,
  FormResponseRecord,
  SystemSettings,
  User,
} from '../../types';
import { api } from '../../services/api';
import { InteractiveIdCard3DViewer, type CardMetalFinishId } from '../three/InteractiveIdCard3DViewer';

export function safeImageSrc(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '';
}

export function safeExternalHref(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  return '';
}

export function formatDateTimeIN(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function getCardFinishForPlan(planId: string): CardMetalFinishId {
  switch (planId) {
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
      return 'rose';
    default:
      return 'gold';
  }
}

interface UserProfile360ModalProps {
  user: User;
  allUsers: User[];
  allResponses: FormResponseRecord[];
  auditLogs: AuditLogEntry[];
  systemSettings: SystemSettings;
  isBusy?: boolean;
  isMaster?: boolean;
  onClose: () => void;
  onSelectUser: (nextUser: User) => void;
  onApprove: (user: User) => void;
  onRequestReject: (user: User) => void;
  onRequestBanToggle: (user: User) => void;
  onUpdateControlAccess?: (
    user: User,
    payload: {
      canAccessControl: boolean;
      controlPassword?: string;
      clearControlPassword?: boolean;
    }
  ) => Promise<{ success: boolean; message?: string }>;
}

type ProfileTabId = 'form' | 'network' | 'activity' | 'chat_card';

export const UserProfile360Modal: React.FC<UserProfile360ModalProps> = ({
  user,
  allUsers,
  allResponses,
  auditLogs,
  systemSettings,
  isBusy = false,
  isMaster = false,
  onClose,
  onSelectUser,
  onApprove,
  onRequestReject,
  onRequestBanToggle,
  onUpdateControlAccess,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTabId>('form');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [zoomedShot, setZoomedShot] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [chatSending, setChatSending] = useState<boolean>(false);
  const [show3DCard, setShow3DCard] = useState<boolean>(false);
  const [ctrlPwdInput, setCtrlPwdInput] = useState<string>('');
  const [showCtrlPwd, setShowCtrlPwd] = useState<boolean>(false);
  const [ctrlBusy, setCtrlBusy] = useState<boolean>(false);
  const [ctrlFeedback, setCtrlFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const memberIdUpper = user.memberId.toUpperCase();

  // Escape key closes modal or lightbox
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedShot) setZoomedShot('');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomedShot, onClose]);

  // Reset tab scroll, 3D card toggle, and write-only control password input when switching member
  useEffect(() => {
    setShow3DCard(false);
    setCtrlPwdInput('');
    setShowCtrlPwd(false);
    setCtrlFeedback(null);
    setZoomedShot('');
  }, [user.memberId]);

  // Load direct support chat when opening the chat tab
  useEffect(() => {
    if (activeTab !== 'chat_card') return;
    let alive = true;
    setChatLoading(true);
    api
      .getChat(user.memberId)
      .then((res) => {
        if (!alive) return;
        setChatMessages(Array.isArray(res?.messages) ? res.messages : []);
        void api.markChatRead(user.memberId, 'admin');
      })
      .catch(() => {
        if (alive) setChatMessages([]);
      })
      .finally(() => {
        if (alive) setChatLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeTab, user.memberId]);

  const copyValue = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1600);
  };

  // All submitted form records belonging to this member
  const userResponses = useMemo(() => {
    return allResponses
      .filter((r) => (r.memberId || '').toUpperCase() === memberIdUpper)
      .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
  }, [allResponses, memberIdUpper]);

  // Best available payment screenshot (user profile or latest response)
  const paymentShot = useMemo(() => {
    const fromUser = safeImageSrc(user.paymentScreenshot);
    if (fromUser) return fromUser;
    for (const r of userResponses) {
      const s = safeImageSrc(r.paymentScreenshot);
      if (s) return s;
    }
    return '';
  }, [user.paymentScreenshot, userResponses]);

  const avatarSrc = safeImageSrc(user.profilePic || user.avatar);
  const effectiveUtr =
    user.utrNumber || userResponses.find((r) => r.utrNumber)?.utrNumber || '';
  const latestDevice =
    userResponses.find((r) => r.deviceSummary)?.deviceSummary ||
    user.activeDevices?.[0]?.deviceName ||
    '';
  const latestSourceHost =
    userResponses.find((r) => r.sourceHost)?.sourceHost ||
    user.activeDevices?.[0]?.browser ||
    '';

  // Sponsor + 3-Level downline computation
  const network = useMemo(() => {
    const sponsor = allUsers.find(
      (u) => u.memberId.toUpperCase() === (user.sponsorId || '').toUpperCase()
    );
    const l1 = allUsers.filter(
      (u) =>
        u.memberId.toUpperCase() !== memberIdUpper &&
        (u.sponsorId || '').toUpperCase() === memberIdUpper
    );
    const l1Ids = new Set(l1.map((u) => u.memberId.toUpperCase()));
    const l2 = allUsers.filter(
      (u) =>
        u.memberId.toUpperCase() !== memberIdUpper &&
        !l1Ids.has(u.memberId.toUpperCase()) &&
        l1Ids.has((u.sponsorId || '').toUpperCase())
    );
    const l2Ids = new Set(l2.map((u) => u.memberId.toUpperCase()));
    const l3 = allUsers.filter(
      (u) =>
        u.memberId.toUpperCase() !== memberIdUpper &&
        !l1Ids.has(u.memberId.toUpperCase()) &&
        !l2Ids.has(u.memberId.toUpperCase()) &&
        l2Ids.has((u.sponsorId || '').toUpperCase())
    );

    const plan = systemSettings.services.find((s) => s.id === user.planId);
    const approvedL1 = l1.filter((u) => u.verificationStatus === 'approved' && !u.isBanned);
    const approvedL2 = l2.filter((u) => u.verificationStatus === 'approved' && !u.isBanned);
    const approvedL3 = l3.filter((u) => u.verificationStatus === 'approved' && !u.isBanned);

    let estIncome = 0;
    if (plan?.category === 'fast' && plan.levels) {
      estIncome =
        approvedL1.length * (plan.levels[0]?.amount || 0) +
        approvedL2.length * (plan.levels[1]?.amount || 0) +
        approvedL3.length * (plan.levels[2]?.amount || 0);
    } else if (plan?.perDownline) {
      estIncome = approvedL1.length * plan.perDownline;
    }

    return {
      sponsor,
      l1,
      l2,
      l3,
      approvedL1Count: approvedL1.length,
      approvedL2Count: approvedL2.length,
      approvedL3Count: approvedL3.length,
      estIncome,
    };
  }, [allUsers, memberIdUpper, systemSettings.services, user.planId, user.sponsorId]);

  const userLogs = useMemo(() => {
    return auditLogs
      .filter((log) => (log.memberId || '').toUpperCase() === memberIdUpper)
      .slice(0, 40);
  }, [auditLogs, memberIdUpper]);

  const cleanPhoneDigits = (user.phone || '').replace(/\D/g, '');
  const whatsappUrl =
    cleanPhoneDigits.length >= 10
      ? `https://wa.me/91${cleanPhoneDigits.slice(-10)}?text=${encodeURIComponent(
          `नमस्ते ${user.name}, EmoneyO Admin टीम की ओर से आपके Member ID (${user.memberId}) के संबंध में संदेश।`
        )}`
      : '';

  const isMainAdmin = memberIdUpper === 'EMO10ADMIN01';

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatSending) return;
    setChatSending(true);
    try {
      const res = await api.sendChat({
        memberId: user.memberId,
        sender: 'admin',
        text,
      });
      const newMsg: ChatMessage = res?.message || {
        id: `msg-${Date.now()}`,
        memberId: user.memberId,
        sender: 'admin',
        text,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setChatMessages((prev) => [...prev, newMsg]);
      setChatInput('');
    } finally {
      setChatSending(false);
    }
  };

  const statusBadge = user.isBanned ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 text-rose-300 border border-rose-500/40 px-2.5 py-0.5 text-[11px] font-bold">
      <Ban className="w-3 h-3" /> BANNED
    </span>
  ) : user.verificationStatus === 'approved' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-bold">
      <CheckCircle2 className="w-3 h-3" /> APPROVED
    </span>
  ) : user.verificationStatus === 'rejected' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 px-2.5 py-0.5 text-[11px] font-bold">
      <XCircle className="w-3 h-3" /> REJECTED
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold">
      <Clock className="w-3 h-3" /> PENDING REVIEW
    </span>
  );

  const initials = (user.name || 'M')
    .trim()
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/75 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[94dvh] bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top 360° Identity Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-slate-800 border-2 border-amber-400/70 shrink-0 flex items-center justify-center text-xl font-black text-amber-300">
              {avatarSrc ? (
                <img src={avatarSrc} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-xl font-black tracking-tight truncate">
                  {user.name}
                </h3>
                {statusBadge}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => copyValue('id', user.memberId)}
                  className="inline-flex items-center gap-1 font-mono font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                  title="Copy Member ID"
                >
                  <span>{user.memberId}</span>
                  {copiedKey === 'id' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 opacity-75" />
                  )}
                </button>
                {user.username && <span className="text-sky-300">@{user.username}</span>}
                <span className="text-slate-400">•</span>
                <span className="font-semibold text-white">
                  {user.planName || user.planId} (₹{user.planAmount || 0})
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Registered: {formatDateTimeIN(user.registrationDate)}
                {user.registeredBySponsor ? ' · Added by Sponsor' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 360 profile"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Instant Decision & Contact Action Strip */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {user.verificationStatus !== 'approved' && !user.isBanned && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onApprove(user)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Approve करें</span>
              </button>
            )}
            {user.verificationStatus !== 'rejected' && !isMainAdmin && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRequestReject(user)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject करें</span>
              </button>
            )}
            {!isMainAdmin && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRequestBanToggle(user)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold border transition-colors cursor-pointer disabled:opacity-60 ${
                  user.isBanned
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{user.isBanned ? 'Unban करें' : 'Ban User'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {cleanPhoneDigits.length >= 10 && (
              <a
                href={`tel:+91${cleanPhoneDigits.slice(-10)}`}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 text-[11px] font-bold"
              >
                <Phone className="w-3.5 h-3.5 text-blue-600" />
                <span>Call</span>
              </a>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-800 px-2.5 py-1.5 text-[11px] font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
            {user.email && (
              <a
                href={`mailto:${user.email}`}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 text-[11px] font-bold"
              >
                <Mail className="w-3.5 h-3.5 text-indigo-600" />
                <span>Email</span>
              </a>
            )}
          </div>
        </div>

        {/* Rejection / Ban Notice Banner if active */}
        {(user.isBanned || (user.verificationStatus === 'rejected' && user.rejectionReason)) && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-2 flex items-start gap-2 text-xs text-rose-900 shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              {user.isBanned ? (
                <p>
                  <strong>Ban Reason:</strong> {user.banReason || 'नियम उल्लंघन'}
                  {user.bannedAt ? ` · ${formatDateTimeIN(user.bannedAt)}` : ''}
                </p>
              ) : (
                <p>
                  <strong>Rejection Reason:</strong> {user.rejectionReason}
                </p>
              )}
            </div>
          </div>
        )}

        {/* 360° Sub-Navigation Tabs */}
        <div className="border-b border-slate-200 px-4 sm:px-6 bg-white flex items-center gap-1 overflow-x-auto scrollbar-none shrink-0">
          {[
            { id: 'form' as const, label: 'भरा हुआ फॉर्म & पेमेंट', icon: FileText },
            {
              id: 'network' as const,
              label: `टीम 360° (${network.l1.length + network.l2.length + network.l3.length})`,
              icon: Users,
            },
            { id: 'activity' as const, label: 'डिवाइस & हिस्ट्री', icon: History },
            { id: 'chat_card' as const, label: 'चैट & 3D ID कार्ड', icon: MessageSquare },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs font-extrabold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/70 space-y-5">
          {activeTab === 'form' && (
            <>
              {/* Quick 4-Metric Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-3">
                  <p className="text-[10.5px] font-bold text-slate-500 uppercase">प्लान शुल्क</p>
                  <p className="text-lg font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    ₹{user.planAmount || 0}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-3">
                  <p className="text-[10.5px] font-bold text-slate-500 uppercase">डायरेक्ट टीम (L1)</p>
                  <p className="text-lg font-black text-emerald-700 font-mono tabular-nums mt-0.5">
                    {network.l1.length}
                    <span className="text-[11px] font-semibold text-slate-400 ml-1">
                      ({network.approvedL1Count} ok)
                    </span>
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-3">
                  <p className="text-[10.5px] font-bold text-slate-500 uppercase">अनुमानित कमाई</p>
                  <p className="text-lg font-black text-blue-700 font-mono tabular-nums mt-0.5">
                    ₹{network.estIncome.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-3">
                  <p className="text-[10.5px] font-bold text-slate-500 uppercase">फॉर्म सबमिशन</p>
                  <p className="text-lg font-black text-slate-900 font-mono tabular-nums mt-0.5">
                    {Math.max(1, userResponses.length)}
                  </p>
                </div>
              </div>

              {/* Complete Submitted Registration Form + Payment Screenshot */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left: Every Form Field */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-blue-600" />
                      <span>यूज़र द्वारा भरा गया पूरा फॉर्म</span>
                    </h4>
                    <span className="text-[10.5px] font-semibold text-slate-400">
                      Live Record
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-xs">
                    {[
                      { k: 'name', label: 'पूरा नाम (Full Name)', val: user.name },
                      { k: 'phone', label: 'मोबाइल नंबर (Phone)', val: user.phone, copy: true },
                      { k: 'email', label: 'ईमेल पता (Email)', val: user.email, copy: true },
                      { k: 'memberId', label: 'Member ID', val: user.memberId, mono: true, copy: true },
                      {
                        k: 'plan',
                        label: 'चुना गया प्लान (Plan)',
                        val: `${user.planName || user.planId} (₹${user.planAmount || 0})`,
                      },
                      {
                        k: 'upi',
                        label: 'यूज़र UPI / पेमेंट पता',
                        val: user.paymentAddress || '—',
                        mono: true,
                        copy: Boolean(user.paymentAddress),
                      },
                      {
                        k: 'holder',
                        label: 'खाता प्रकार (Account Holder)',
                        val: user.accountHolderType === 'parent' ? 'Parent / अभिभावक का UPI' : 'Self / स्वयं का UPI',
                      },
                      {
                        k: 'utr',
                        label: 'UTR / Transaction ID',
                        val: effectiveUtr || 'अभी अपलोड नहीं',
                        mono: true,
                        highlight: Boolean(effectiveUtr),
                        copy: Boolean(effectiveUtr),
                      },
                      {
                        k: 'sponsor',
                        label: 'Sponsor ID / नाम',
                        val: `${user.sponsorId || 'DIRECT'}${user.sponsorName ? ` (${user.sponsorName})` : ''}`,
                      },
                      {
                        k: 'regDate',
                        label: 'रजिस्ट्रेशन समय',
                        val: formatDateTimeIN(user.registrationDate),
                      },
                      {
                        k: 'payTime',
                        label: 'पेमेंट सबमिट समय',
                        val: formatDateTimeIN(user.paymentSubmittedAt),
                      },
                      {
                        k: 'device',
                        label: 'डिवाइस / सोर्स',
                        val: [latestDevice, latestSourceHost].filter(Boolean).join(' · ') || '—',
                      },
                    ].map((row) => (
                      <div
                        key={row.k}
                        className={`rounded-xl p-2.5 border ${
                          row.highlight
                            ? 'bg-amber-50 border-amber-300'
                            : 'bg-slate-50 border-slate-100'
                        }`}
                      >
                        <dt className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                          {row.label}
                        </dt>
                        <dd className="mt-0.5 flex items-center justify-between gap-1.5">
                          <span
                            className={`text-xs font-extrabold break-all ${
                              row.mono ? 'font-mono' : ''
                            } ${row.highlight ? 'text-amber-900' : 'text-slate-900'}`}
                          >
                            {row.val}
                          </span>
                          {row.copy && (
                            <button
                              type="button"
                              onClick={() => copyValue(row.k, row.val)}
                              className="p-1 rounded hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
                              title="Copy"
                            >
                              {copiedKey === row.k ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {user.bio && (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs">
                      <p className="text-[10px] font-bold text-slate-500 uppercase">Bio / परिचय</p>
                      <p className="text-slate-800 mt-1 leading-relaxed">{user.bio}</p>
                    </div>
                  )}

                  {safeExternalHref(user.personalQrLink) && (
                    <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5 text-xs flex items-center justify-between gap-2">
                      <span className="font-bold text-blue-900 truncate">
                        Personal QR Link: {user.personalQrLink}
                      </span>
                      <a
                        href={safeExternalHref(user.personalQrLink)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-700 hover:underline font-bold shrink-0 inline-flex items-center gap-1"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Right: Payment Proof Screenshot */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-emerald-600" />
                      <span>पेमेंट स्क्रीनशॉट (Proof)</span>
                    </h4>
                    {paymentShot && (
                      <button
                        type="button"
                        onClick={() => setZoomedShot(paymentShot)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        <ZoomIn className="w-3.5 h-3.5" /> Zoom
                      </button>
                    )}
                  </div>

                  {paymentShot ? (
                    <button
                      type="button"
                      onClick={() => setZoomedShot(paymentShot)}
                      className="group relative flex-1 min-h-[220px] max-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-zoom-in"
                    >
                      <img
                        src={paymentShot}
                        alt={`Payment proof of ${user.name}`}
                        className="w-full h-full object-contain"
                      />
                      <span className="absolute bottom-2 right-2 rounded-lg bg-slate-900/85 text-white text-[10px] font-bold px-2 py-1 inline-flex items-center gap-1">
                        <ZoomIn className="w-3 h-3" /> बड़ा करके देखें
                      </span>
                    </button>
                  ) : (
                    <div className="flex-1 min-h-[200px] rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-4">
                      <CreditCard className="w-8 h-8 text-slate-300 mb-2" />
                      <p className="text-xs font-bold text-slate-500">
                        पेमेंट स्क्रीनशॉट अपलोड नहीं किया गया है
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        UTR नंबर: {effectiveUtr || 'उपलब्ध नहीं'}
                      </p>
                    </div>
                  )}

                  {/* Original Registration Snapshot check */}
                  {user.originalRegistration && (
                    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-1">
                      <p className="font-extrabold text-slate-700 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                        <span>ओरिजिनल फॉर्म स्नैपशॉट (पहली बार भरा गया)</span>
                      </p>
                      <p className="text-slate-600">
                        नाम: <strong>{user.originalRegistration.name}</strong> · फोन:{' '}
                        <strong className="font-mono">{user.originalRegistration.phone}</strong>
                      </p>
                      <p className="text-slate-600 break-all">
                        UPI:{' '}
                        <strong className="font-mono">
                          {user.originalRegistration.paymentAddress || '—'}
                        </strong>
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* All Submitted Form Logs (Multiple submissions if user re-uploaded UTR) */}
              {userResponses.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-3">
                    सभी फॉर्म / पेमेंट सबमिशन रिकॉर्ड ({userResponses.length})
                  </h4>
                  <div className="space-y-2">
                    {userResponses.map((r) => (
                      <div
                        key={r.responseId}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-slate-900">
                            {r.submissionType === 'payment_utr'
                              ? 'Payment UTR Update'
                              : r.submissionType === 'sponsor_join'
                                ? 'Sponsor Join Form'
                                : 'New Registration Form'}{' '}
                            <span className="font-mono text-[10.5px] font-semibold text-slate-500">
                              #{r.responseId}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {formatDateTimeIN(r.submittedAt)} · Plan: ₹{r.planAmount}
                            {r.utrNumber ? ` · UTR: ${r.utrNumber}` : ''}
                            {r.deviceSummary ? ` · ${r.deviceSummary}` : ''}
                          </p>
                        </div>
                        {safeImageSrc(r.paymentScreenshot) && (
                          <button
                            type="button"
                            onClick={() => setZoomedShot(safeImageSrc(r.paymentScreenshot))}
                            className="rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-blue-700 cursor-pointer"
                          >
                            Proof देखें
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'network' && (
            <div className="space-y-4">
              {/* Upline Sponsor */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-[11px] font-extrabold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-500" />
                  <span>Upline Sponsor (जिन्होंने जोड़ा)</span>
                </p>
                {network.sponsor ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black text-slate-900">{network.sponsor.name}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {network.sponsor.memberId} · {network.sponsor.phone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectUser(network.sponsor!)}
                      className="rounded-xl bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      Sponsor 360° खोलें →
                    </button>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-slate-600">
                    Sponsor ID: <span className="font-mono font-bold">{user.sponsorId || 'DIRECT'}</span>{' '}
                    {user.sponsorName ? `(${user.sponsorName})` : ''}
                  </p>
                )}
              </div>

              {/* 3-Level Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-center">
                  <p className="text-[10.5px] font-extrabold text-emerald-700">LEVEL 1 (Direct)</p>
                  <p className="text-2xl font-black text-emerald-900 tabular-nums mt-0.5">
                    {network.l1.length}
                  </p>
                  <p className="text-[10.5px] text-emerald-700 font-semibold">
                    {network.approvedL1Count} Approved
                  </p>
                </div>
                <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 text-center">
                  <p className="text-[10.5px] font-extrabold text-sky-700">LEVEL 2</p>
                  <p className="text-2xl font-black text-sky-900 tabular-nums mt-0.5">
                    {network.l2.length}
                  </p>
                  <p className="text-[10.5px] text-sky-700 font-semibold">
                    {network.approvedL2Count} Approved
                  </p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-center">
                  <p className="text-[10.5px] font-extrabold text-amber-700">LEVEL 3</p>
                  <p className="text-2xl font-black text-amber-900 tabular-nums mt-0.5">
                    {network.l3.length}
                  </p>
                  <p className="text-[10.5px] text-amber-700 font-semibold">
                    {network.approvedL3Count} Approved
                  </p>
                </div>
              </div>

              {/* Direct L1 Members List */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-3 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>Direct Referrals लिस्ट ({network.l1.length})</span>
                </h4>
                {network.l1.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    अभी तक इस यूज़र के कोई डायरेक्ट रेफरल नहीं जुड़े हैं।
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {network.l1.map((ref) => (
                      <div
                        key={ref.memberId}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-extrabold text-slate-900">{ref.name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {ref.memberId} · ₹{ref.planAmount} · {ref.phone}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ref.isBanned
                                ? 'bg-slate-900 text-rose-300'
                                : ref.verificationStatus === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : ref.verificationStatus === 'rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ref.isBanned ? 'BANNED' : ref.verificationStatus.toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectUser(ref)}
                            className="text-blue-600 hover:underline font-bold cursor-pointer"
                          >
                            360° →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="space-y-4">
              {/* Devices */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-3 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span>डिवाइस सेशन जानकारी</span>
                </h4>
                {user.activeDevices && user.activeDevices.length > 0 ? (
                  <div className="space-y-2">
                    {user.activeDevices.map((dev, i) => (
                      <div
                        key={dev.deviceId || i}
                        className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-extrabold text-slate-900">{dev.deviceName}</p>
                          <p className="text-[11px] text-slate-500">
                            {dev.browser} · {dev.os} ({dev.deviceType})
                          </p>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {formatDateTimeIN(dev.lastActive)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    {latestDevice || 'कोई अतिरिक्त डिवाइस सेशन दर्ज नहीं है।'}
                  </p>
                )}
              </div>

              {/* Edit History */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-3">
                  प्रोफ़ाइल बदलाव हिस्ट्री ({user.editHistory?.length || 0})
                </h4>
                {user.editHistory && user.editHistory.length > 0 ? (
                  <div className="space-y-2">
                    {user.editHistory.map((eh, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs"
                      >
                        <p className="font-bold text-slate-800">
                          Field: <span className="font-mono text-blue-700">{eh.field}</span>
                          <span className="text-[10.5px] font-normal text-slate-400 ml-2">
                            {formatDateTimeIN(eh.timestamp)}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5 break-all">
                          {String(eh.oldValue ?? '—')} →{' '}
                          <strong className="text-slate-900">{String(eh.newValue ?? '—')}</strong>
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">अभी तक कोई प्रोफ़ाइल बदलाव नहीं हुआ।</p>
                )}
              </div>

              {/* Audit Logs */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-3">
                  ऑडिट लॉग्स ({userLogs.length})
                </h4>
                {userLogs.length > 0 ? (
                  <div className="space-y-1.5">
                    {userLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-slate-800 font-semibold">
                          [{log.eventType}] {log.reason || log.status}
                        </span>
                        <span className="text-slate-400">{formatDateTimeIN(log.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">इस यूज़र का कोई अलग ऑडिट लॉग नहीं है।</p>
                )}
              </div>

              {/* Master-only Per-User Control Access & Custom Control Password */}
              {isMaster && onUpdateControlAccess && (
                <div className="bg-slate-900 text-white rounded-2xl border border-slate-700 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs sm:text-sm font-black flex items-center gap-1.5 text-amber-300">
                        <Sliders className="w-4 h-4" />
                        <span>कंट्रोल बटन व व्यक्तिगत पासवर्ड (केवल Master के लिए)</span>
                      </h4>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        चुनें कि इस यूज़र को लॉगिन करने के बाद Control बटन दिखे या नहीं और इसका अलग एन्क्रिप्टेड पासवर्ड सेट करें।
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={ctrlBusy}
                      onClick={async () => {
                        setCtrlBusy(true);
                        setCtrlFeedback(null);
                        const nextVal = !Boolean(user.canAccessControl);
                        const res = await onUpdateControlAccess(user, { canAccessControl: nextVal });
                        setCtrlBusy(false);
                        setCtrlFeedback({
                          type: res.success ? 'ok' : 'err',
                          text:
                            res.message ||
                            (nextVal
                              ? 'इस यूज़र के लिए Control बटन चालू किया गया।'
                              : 'इस यूज़र से Control बटन हटा दिया गया।'),
                        });
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-colors cursor-pointer disabled:opacity-60 ${
                        user.canAccessControl
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                      }`}
                    >
                      {user.canAccessControl ? 'Control Button: ON' : 'Control Button: OFF'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${
                        user.hasControlPassword
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      {user.hasControlPassword
                        ? 'पासवर्ड सेट है (एन्क्रिप्टेड — किसी को नहीं दिखता)'
                        : 'अभी कोई Control Password सेट नहीं है'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showCtrlPwd ? 'text' : 'password'}
                        value={ctrlPwdInput}
                        onChange={(e) => setCtrlPwdInput(e.target.value)}
                        placeholder="इस यूज़र के लिए नया Control Password (कम से कम 4 अक्षर)"
                        autoComplete="new-password"
                        className="w-full rounded-xl bg-slate-800 border border-slate-600 px-3.5 py-2.5 pr-10 text-xs font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCtrlPwd((s) => !s)}
                        aria-label={showCtrlPwd ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showCtrlPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={ctrlBusy || ctrlPwdInput.trim().length < 4}
                      onClick={async () => {
                        setCtrlBusy(true);
                        setCtrlFeedback(null);
                        const res = await onUpdateControlAccess(user, {
                          canAccessControl: true,
                          controlPassword: ctrlPwdInput.trim(),
                        });
                        setCtrlBusy(false);
                        if (res.success) setCtrlPwdInput('');
                        setCtrlFeedback({
                          type: res.success ? 'ok' : 'err',
                          text: res.message || 'Control Password सुरक्षित रूप से सेव हो गया।',
                        });
                      }}
                      className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black text-xs px-4 py-2.5 whitespace-nowrap cursor-pointer"
                    >
                      पासवर्ड सेव करें व ON करें
                    </button>
                    {user.hasControlPassword && (
                      <button
                        type="button"
                        disabled={ctrlBusy}
                        onClick={async () => {
                          setCtrlBusy(true);
                          setCtrlFeedback(null);
                          const res = await onUpdateControlAccess(user, {
                            canAccessControl: false,
                            clearControlPassword: true,
                          });
                          setCtrlBusy(false);
                          setCtrlFeedback({
                            type: res.success ? 'ok' : 'err',
                            text: res.message || 'पासवर्ड व एक्सेस हटा दिया गया।',
                          });
                        }}
                        className="rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold text-xs px-3 py-2.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        एक्सेस हटाएं
                      </button>
                    )}
                  </div>

                  {ctrlFeedback && (
                    <p
                      className={`text-[11px] font-bold ${
                        ctrlFeedback.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {ctrlFeedback.text}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'chat_card' && (
            <div className="space-y-4">
              {/* Toggleable 3D Smart ID Card Viewer */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
                      <Box className="w-4 h-4 text-amber-600" />
                      <span>आधिकारिक 3D Smart ID Card प्रीव्यू</span>
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      यूज़र का लाइव 360° 3D डिजिटल पहचान पत्र जांचें
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShow3DCard((s) => !s)}
                    className="rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 px-3.5 py-2 text-xs font-bold cursor-pointer"
                  >
                    {show3DCard ? '3D कार्ड छुपाएं' : '3D ID कार्ड खोलें'}
                  </button>
                </div>
                {show3DCard && (
                  <div className="mt-4">
                    <InteractiveIdCard3DViewer
                      name={user.name}
                      memberId={user.memberId}
                      planTitle={user.planName || user.planId}
                      priceLabel={`₹${user.planAmount || 0}`}
                      categoryLabel={user.planId.startsWith('fast') ? 'FAST 3-LEVEL' : 'NORMAL PLAN'}
                      statusLabel={
                        user.isBanned
                          ? 'BANNED'
                          : user.verificationStatus === 'approved'
                            ? 'VERIFIED ACTIVE'
                            : user.verificationStatus === 'rejected'
                              ? 'REJECTED'
                              : 'PENDING'
                      }
                      sponsorId={user.sponsorId || 'DIRECT'}
                      email={user.email || 'In-App Support Desk'}
                      officeLine="Earn Money Online • Verified In-App Support Desk"
                      avatarUrl={avatarSrc || undefined}
                      initialFinish={getCardFinishForPlan(user.planId)}
                      compact
                    />
                  </div>
                )}
              </div>

              {/* Direct Support Chat */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-3 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-blue-600" />
                  <span>डायरेक्ट सपोर्ट चैट ({user.name})</span>
                </h4>
                <div className="h-56 overflow-y-auto rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                  {chatLoading ? (
                    <p className="text-xs text-slate-400 text-center py-8">लोड हो रहा है…</p>
                  ) : chatMessages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      अभी कोई संदेश नहीं है। नीचे से सीधा मैसेज भेजें।
                    </p>
                  ) : (
                    chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.sender === 'admin' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs ${
                            m.sender === 'admin'
                              ? 'bg-blue-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                          <p
                            className={`text-[9.5px] mt-1 ${
                              m.sender === 'admin' ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            {formatDateTimeIN(m.timestamp)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSendChat} className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="यूज़र को सीधा संदेश लिखें…"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || !chatInput.trim()}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>भेजें</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Payment Screenshot Lightbox */}
      {zoomedShot && (
        <div
          className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomedShot('')}
        >
          <button
            type="button"
            onClick={() => setZoomedShot('')}
            aria-label="Close zoom"
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomedShot}
            alt="Payment screenshot enlarged"
            className="max-w-full max-h-[90dvh] object-contain rounded-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
