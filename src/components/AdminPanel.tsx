import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Ban,
  Clock,
  Users,
  FileText,
  MessageSquare,
  Settings,
  Download,
  Bell,
  BellOff,
  AlertCircle,
  Loader2,
  ZoomIn,
  ChevronRight,
  Send,
  Check,
} from 'lucide-react';
import {
  AuditLogEntry,
  ChatMessage,
  ContactInquiry,
  FormResponseRecord,
  SystemSettings,
  User,
} from '../types';
import { api, resolveWebSocketUrl, subscribeCrossTabSync } from '../services/api';
import { playNewResponseChime, showBrowserNotification } from '../utils/notifySound';
import {
  UserProfile360Modal,
  formatDateTimeIN,
  safeImageSrc,
} from './admin/UserProfile360Modal';

export interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  systemSettings: SystemSettings;
  onUpdateSettings: (newSettings: SystemSettings) => void;
}

type AdminTab = 'inbox' | 'members' | 'messages' | 'settings';
type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'banned';
type InboxFilter = 'all' | 'unread' | 'pending' | 'approved' | 'rejected';

const REJECT_PRESETS = [
  'पेमेंट स्क्रीनशॉट साफ नहीं है / अधूरा है।',
  'UTR / Transaction ID गलत या मैच नहीं हुआ।',
  'चुने गए प्लान की पूरी राशि प्राप्त नहीं हुई।',
  'डुप्लीकेट या पुराना पेमेंट स्क्रीनशॉट।',
];

const BAN_PRESETS = [
  'फर्जी पेमेंट प्रूफ / नियम उल्लंघन।',
  'संदिग्ध गतिविधि या स्पैम।',
  'गलत जानकारी व डुप्लीकेट अकाउंट।',
];

function parseTs(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/**
 * Merges member records from Firestore `members`, Firestore `registrationInbox`,
 * and Express server/local sources without ever dropping any member or payment proof.
 */
function mergeUsersDedup(sources: User[][]): User[] {
  const map = new Map<string, User>();
  for (const list of sources) {
    for (const u of list) {
      if (!u?.memberId) continue;
      const key = u.memberId.trim().toUpperCase();
      const prev = map.get(key);
      if (!prev) {
        map.set(key, { ...u, memberId: key });
        continue;
      }
      const prevStatusTs = parseTs(prev.statusUpdatedAt || prev.registrationDate);
      const nextStatusTs = parseTs(u.statusUpdatedAt || u.registrationDate);
      const preferNextStatus =
        nextStatusTs > prevStatusTs ||
        (nextStatusTs === prevStatusTs &&
          prev.verificationStatus === 'pending' &&
          u.verificationStatus !== 'pending');

      map.set(key, {
        ...prev,
        ...u,
        memberId: key,
        name: u.name && u.name !== 'EmoneyO Member' ? u.name : prev.name,
        email: u.email && !u.email.endsWith('.local') ? u.email : prev.email || u.email,
        phone: u.phone && u.phone !== '0000000000' ? u.phone : prev.phone || u.phone,
        paymentAddress: u.paymentAddress || prev.paymentAddress || '',
        planName: u.planName || prev.planName,
        planAmount: u.planAmount || prev.planAmount,
        sponsorId: u.sponsorId || prev.sponsorId,
        sponsorName: u.sponsorName || prev.sponsorName,
        profilePic: u.profilePic || prev.profilePic,
        paymentScreenshot: u.paymentScreenshot || prev.paymentScreenshot,
        utrNumber: u.utrNumber || prev.utrNumber,
        paymentSubmittedAt: u.paymentSubmittedAt || prev.paymentSubmittedAt,
        responseId: u.responseId || prev.responseId,
        activeDevices:
          (u.activeDevices?.length || 0) >= (prev.activeDevices?.length || 0)
            ? u.activeDevices
            : prev.activeDevices,
        editHistory:
          (u.editHistory?.length || 0) >= (prev.editHistory?.length || 0)
            ? u.editHistory
            : prev.editHistory,
        originalRegistration: prev.originalRegistration || u.originalRegistration,
        verificationStatus: preferNextStatus ? u.verificationStatus : prev.verificationStatus,
        canShareReferral: preferNextStatus ? u.canShareReferral : prev.canShareReferral,
        rejectionReason: preferNextStatus ? u.rejectionReason : prev.rejectionReason,
        isBanned: preferNextStatus ? Boolean(u.isBanned) : Boolean(prev.isBanned),
        banReason: preferNextStatus ? u.banReason : prev.banReason,
        bannedAt: preferNextStatus ? u.bannedAt : prev.bannedAt,
        statusUpdatedAt: preferNextStatus
          ? u.statusUpdatedAt || prev.statusUpdatedAt
          : prev.statusUpdatedAt || u.statusUpdatedAt,
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => parseTs(b.registrationDate) - parseTs(a.registrationDate)
  );
}

function responseToFallbackUser(r: FormResponseRecord): User {
  return {
    memberId: r.memberId.toUpperCase(),
    username: r.username || r.memberId.toLowerCase(),
    name: r.name,
    email: r.email,
    phone: r.phone,
    paymentAddress: r.paymentAddress,
    accountHolderType: r.accountHolderType || 'self',
    planId: r.planId,
    planName: r.planName,
    planAmount: r.planAmount,
    sponsorId: r.sponsorId || 'EMO10ADMIN01',
    sponsorName: r.sponsorName || 'EmoneyO Sponsor',
    profilePic: '',
    personalQrLink: '',
    avatarFrame: 'rainbow_vortex',
    privacySettings: {
      hidePhone: false,
      hidePayment: false,
      hideEmail: false,
      hideSponsor: false,
    },
    verificationStatus: r.verificationStatus,
    rejectionReason: r.verificationStatus === 'rejected' ? r.rejectionReason : undefined,
    statusUpdatedAt: r.submittedAt,
    canShareReferral: r.verificationStatus === 'approved',
    isBanned: false,
    paymentScreenshot: r.paymentScreenshot,
    utrNumber: r.utrNumber,
    paymentSubmittedAt: r.paymentScreenshot || r.utrNumber ? r.submittedAt : undefined,
    responseId: r.responseId,
    registrationDate: r.submittedAt,
    securityQuestion: 'पसंदीदा शहर या स्कूल का नाम',
    activeDevices: r.deviceSummary
      ? [
          {
            deviceId: `srv-${r.responseId}`,
            deviceName: r.deviceSummary,
            deviceType: r.deviceSummary.toLowerCase().includes('mobile') ? 'mobile' : 'desktop',
            browser: r.sourceHost || 'Web Browser',
            os: 'Server Synced',
            lastActive: r.submittedAt,
            isCurrent: false,
          },
        ]
      : [],
    editHistory: [],
    originalRegistration: {
      name: r.name,
      email: r.email,
      phone: r.phone,
      paymentAddress: r.paymentAddress,
      planId: r.planId,
      sponsorId: r.sponsorId || 'EMO10ADMIN01',
      date: r.submittedAt,
    },
  };
}

function mergeResponsesDedup(
  serverResponses: FormResponseRecord[]
): FormResponseRecord[] {
  const byId = new Map<string, FormResponseRecord>();
  for (const r of serverResponses) {
    if (!r?.responseId) continue;
    const key = r.responseId.trim();
    const prev = byId.get(key);
    if (!prev) {
      byId.set(key, r);
      continue;
    }
    byId.set(key, {
      ...prev,
      ...r,
      paymentScreenshot: r.paymentScreenshot || prev.paymentScreenshot,
      hasScreenshot: Boolean(r.hasScreenshot || prev.hasScreenshot || r.paymentScreenshot || prev.paymentScreenshot),
      utrNumber: r.utrNumber || prev.utrNumber,
      seenByAdmin: Boolean(prev.seenByAdmin || r.seenByAdmin),
      seenAt: prev.seenAt || r.seenAt,
      deviceSummary: r.deviceSummary || prev.deviceSummary,
      sourceHost: r.sourceHost || prev.sourceHost,
    });
  }
  return Array.from(byId.values()).sort(
    (a, b) => parseTs(b.submittedAt) - parseTs(a.submittedAt)
  );
}

function csvEscape(v: unknown): string {
  const s = String(v ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  systemSettings,
  onUpdateSettings,
}) => {
  // Authentication state (server-verified Control ID + Security Key / per-user Control Password)
  const [isPasswordAuthed, setIsPasswordAuthed] = useState<boolean>(false);
  const [controlIdInput, setControlIdInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [envPasswordActive, setEnvPasswordActive] = useState<boolean>(false);
  const [adminRole, setAdminRole] = useState<'master' | 'delegated'>('master');
  const [adminActorName, setAdminActorName] = useState<string>('Master Controller');

  const isAuthenticated = isPasswordAuthed;
  const isMaster = adminRole === 'master';

  // Live server data sources (zero localStorage DB)
  const [serverUsers, setServerUsers] = useState<User[]>([]);
  const [serverResponses, setServerResponses] = useState<FormResponseRecord[]>([]);
  const [optimisticUsers, setOptimisticUsers] = useState<Record<string, User>>({});
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [syncError, setSyncError] = useState<string>('');
  const [wsLive, setWsLive] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  // UI & navigation state
  const [activeTab, setActiveTab] = useState<AdminTab>('inbox');
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoOpenForms, setAutoOpenForms] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Active modals & action dialogs
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [incomingPopup, setIncomingPopup] = useState<FormResponseRecord | null>(null);
  const [zoomedShot, setZoomedShot] = useState<string>('');
  const [actionBusyId, setActionBusyId] = useState<string>('');
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  // Reject / Ban custom reason dialog (replaces window.prompt/confirm)
  const [decisionDialog, setDecisionDialog] = useState<{
    mode: 'reject' | 'ban' | 'unban';
    user: User;
    reason: string;
  } | null>(null);

  // Messages tab sub-state
  const [msgSubTab, setMsgSubTab] = useState<'chats' | 'inquiries'>('chats');
  const [activeChatMemberId, setActiveChatMemberId] = useState<string>('');
  const [replyText, setReplyText] = useState<string>('');
  const [replySending, setReplySending] = useState<boolean>(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<SystemSettings>(systemSettings);
  const [newAdminPassword, setNewAdminPassword] = useState<string>('');
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  const autoOpenRef = useRef(autoOpenForms);
  const soundRef = useRef(soundEnabled);
  const toastTimerRef = useRef<number | null>(null);
  const seenResponseIdsRef = useRef<Set<string>>(new Set());
  const initialLoadedRef = useRef<boolean>(false);

  useEffect(() => {
    autoOpenRef.current = autoOpenForms;
  }, [autoOpenForms]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    setSettingsDraft(systemSettings);
  }, [systemSettings]);

  const showToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  // Check if in-memory session token is still valid when re-opening panel
  useEffect(() => {
    if (isOpen && api.getAdminToken() && !isPasswordAuthed) {
      setIsPasswordAuthed(true);
    }
  }, [isOpen, isPasswordAuthed]);

  // Check health once when login screen opens to show clean env-password hint
  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d) {
          setEnvPasswordActive(Boolean(d.adminPasswordEnvConfigured));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isOpen]);

  // Load authoritative Express server datasets (zero localStorage DB)
  const loadBackendData = useCallback(async (quiet = false) => {
    if (!quiet) setIsRefreshing(true);
    try {
      const [uRes, rRes] = await Promise.all([api.getAdminUsers(), api.getAdminResponses()]);
      if (uRes?.unauthorized || rRes?.unauthorized) {
        api.clearAdminToken();
        setIsPasswordAuthed(false);
        setAuthError('एडमिन सेशन समाप्त हो गया है। कृपया पुनः पासवर्ड डालकर लॉगिन करें।');
        return;
      }
      if (uRes?.success && Array.isArray(uRes.users)) {
        setServerUsers(uRes.users);
        setSyncError('');
      } else if (!uRes?.success) {
        setSyncError('सर्वर से लाइव डेटा लोड नहीं हो सका। कुछ क्षण में पुनः प्रयास होगा।');
      }
      if (rRes?.success && Array.isArray(rRes.responses)) {
        setServerResponses(rRes.responses);
        if (!initialLoadedRef.current) {
          rRes.responses.forEach((item) => seenResponseIdsRef.current.add(item.responseId));
          initialLoadedRef.current = true;
        } else {
          const fresh = rRes.responses.filter((item) => !seenResponseIdsRef.current.has(item.responseId));
          if (fresh.length > 0) {
            fresh.forEach((item) => seenResponseIdsRef.current.add(item.responseId));
            const latest = fresh[0];
            if (soundRef.current) {
              try {
                playNewResponseChime();
              } catch {
                // ignore autoplay block
              }
            }
            try {
              showBrowserNotification(
                `नया रजिस्ट्रेशन: ${latest.name}`,
                `ID: ${latest.memberId} • ₹${latest.planAmount} • ${latest.phone}`,
                latest.responseId
              );
            } catch {
              // ignore
            }
            if (autoOpenRef.current) {
              setIncomingPopup(latest);
            }
            showToast('info', `नया फॉर्म आया: ${latest.name} (${latest.memberId})`);
          }
        }
      }
      if (api.getAdminToken()) {
        const [cRes, mRes, aRes] = await Promise.allSettled([
          api.getAdminContacts(),
          api.getAllMessages(),
          api.getAuditLogs(),
        ]);
        if (cRes.status === 'fulfilled' && Array.isArray(cRes.value?.inquiries)) {
          setInquiries(cRes.value.inquiries);
        }
        if (mRes.status === 'fulfilled' && Array.isArray(mRes.value?.messages)) {
          setAllMessages(mRes.value.messages);
        }
        if (aRes.status === 'fulfilled' && Array.isArray(aRes.value?.auditLogs)) {
          setAuditLogs(aRes.value.auditLogs);
        }
      }
      setLastSyncedAt(new Date().toISOString());
    } finally {
      if (!quiet) setIsRefreshing(false);
    }
  }, [showToast]);

  // Load live server data on unlock + automatic 10-second polling fallback + cross-tab sync
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    void loadBackendData(false);
    const unsubTab = subscribeCrossTabSync(() => {
      void loadBackendData(true);
    });
    const autoRefreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadBackendData(true);
      }
    }, 10000);
    return () => {
      unsubTab();
      window.clearInterval(autoRefreshTimer);
    };
  }, [isOpen, isAuthenticated, loadBackendData]);

  // Real-time WebSocket push (authenticates properly via `admin_auth` message frame on open)
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    const wsUrl = resolveWebSocketUrl();
    const token = api.getAdminToken();
    if (!wsUrl || !token) return;
    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      try {
        const socket = new WebSocket(wsUrl);
        ws = socket;
        socket.onopen = () => {
          socket.send(JSON.stringify({ type: 'admin_auth', token }));
          if (pingTimer) window.clearInterval(pingTimer);
          pingTimer = window.setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              try {
                socket.send(JSON.stringify({ type: 'ping' }));
              } catch {
                // ignore
              }
            }
          }, 25000);
        };
        socket.onmessage = (ev) => {
          try {
            const data = JSON.parse(String(ev.data || '{}'));
            if (data?.type === 'admin_auth_ack' && data.ok) {
              setWsLive(true);
              return;
            }
            if (
              data?.type === 'new_form_response' ||
              data?.type === 'new_registration' ||
              data?.type === 'payment_utr' ||
              data?.type === 'admin_sync' ||
              data?.type === 'user_updated'
            ) {
              void loadBackendData(true);
              if (data.response && data.response.responseId) {
                seenResponseIdsRef.current.add(data.response.responseId);
                if (autoOpenRef.current) {
                  setIncomingPopup(data.response as FormResponseRecord);
                }
                if (soundRef.current) {
                  try {
                    playNewResponseChime();
                  } catch {
                    // ignore
                  }
                }
                showToast('info', `नया लाइव फॉर्म: ${data.response.name} (${data.response.memberId})`);
              }
            }
          } catch {
            // ignore malformed frame
          }
        };
        socket.onclose = () => {
          setWsLive(false);
          if (pingTimer) {
            window.clearInterval(pingTimer);
            pingTimer = null;
          }
          if (!disposed) {
            reconnectTimer = window.setTimeout(connect, 3500);
          }
        };
        socket.onerror = () => {
          setWsLive(false);
        };
      } catch {
        setWsLive(false);
      }
    };

    connect();

    return () => {
      disposed = true;
      setWsLive(false);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [isOpen, isAuthenticated, loadBackendData, showToast]);

  // Unified deduplicated master lists (Live Server Users + Optimistic instant updates)
  const mergedUsers = useMemo(() => {
    const optList = Object.values(optimisticUsers);
    return mergeUsersDedup([serverUsers, optList]);
  }, [serverUsers, optimisticUsers]);

  const mergedResponses = useMemo(() => {
    const base = mergeResponsesDedup(serverResponses);
    const userById = new Map(mergedUsers.map((u) => [u.memberId.toUpperCase(), u]));
    return base.map((r) => {
      const u = userById.get((r.memberId || '').toUpperCase());
      if (!u) return r;
      return {
        ...r,
        verificationStatus: u.verificationStatus,
        rejectionReason: u.rejectionReason || r.rejectionReason,
      };
    });
  }, [serverResponses, mergedUsers]);

  const selectedUser = useMemo(() => {
    if (!selectedUserId) return null;
    return mergedUsers.find((u) => u.memberId.toUpperCase() === selectedUserId.toUpperCase()) || null;
  }, [mergedUsers, selectedUserId]);

  // KPI metrics
  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let banned = 0;
    for (const u of mergedUsers) {
      if (u.isBanned) banned++;
      else if (u.verificationStatus === 'approved') approved++;
      else if (u.verificationStatus === 'rejected') rejected++;
      else pending++;
    }
    const unreadForms = mergedResponses.filter((r) => !r.seenByAdmin).length;
    const unreadChats = allMessages.filter((m) => m.sender === 'user' && !m.read).length;
    const newInquiries = inquiries.filter((i) => i.status === 'new').length;
    return {
      total: mergedUsers.length,
      pending,
      approved,
      rejected,
      banned,
      unreadForms,
      unreadSupport: unreadChats + newInquiries,
    };
  }, [mergedUsers, mergedResponses, allMessages, inquiries]);

  // Filtered members list
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedUsers.filter((u) => {
      if (statusFilter === 'banned' && !u.isBanned) return false;
      if (statusFilter === 'pending' && (u.isBanned || u.verificationStatus !== 'pending')) return false;
      if (statusFilter === 'approved' && (u.isBanned || u.verificationStatus !== 'approved')) return false;
      if (statusFilter === 'rejected' && (u.isBanned || u.verificationStatus !== 'rejected')) return false;
      if (planFilter !== 'all' && u.planId !== planFilter) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.memberId || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.utrNumber || '').toLowerCase().includes(q) ||
        (u.sponsorId || '').toLowerCase().includes(q) ||
        (u.paymentAddress || '').toLowerCase().includes(q)
      );
    });
  }, [mergedUsers, searchQuery, statusFilter, planFilter]);

  // Filtered forms inbox
  const filteredResponses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedResponses.filter((r) => {
      if (inboxFilter === 'unread' && r.seenByAdmin) return false;
      if (inboxFilter === 'pending' && r.verificationStatus !== 'pending') return false;
      if (inboxFilter === 'approved' && r.verificationStatus !== 'approved') return false;
      if (inboxFilter === 'rejected' && r.verificationStatus !== 'rejected') return false;
      if (!q) return true;
      return (
        (r.name || '').toLowerCase().includes(q) ||
        (r.memberId || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.utrNumber || '').toLowerCase().includes(q) ||
        (r.responseId || '').toLowerCase().includes(q)
      );
    });
  }, [mergedResponses, inboxFilter, searchQuery]);

  // Grouped support chats by memberId
  const chatThreads = useMemo(() => {
    const map = new Map<string, ChatMessage[]>();
    for (const m of allMessages) {
      const key = (m.memberId || '').toUpperCase();
      if (!key) continue;
      const arr = map.get(key) || [];
      arr.push(m);
      map.set(key, arr);
    }
    const userById = new Map(mergedUsers.map((u) => [u.memberId.toUpperCase(), u]));
    return Array.from(map.entries())
      .map(([memberId, msgs]) => {
        const sorted = [...msgs].sort((a, b) => parseTs(a.timestamp) - parseTs(b.timestamp));
        const last = sorted[sorted.length - 1];
        const unread = sorted.filter((m) => m.sender === 'user' && !m.read).length;
        const u = userById.get(memberId);
        return {
          memberId,
          name: u?.name || memberId,
          phone: u?.phone || '',
          messages: sorted,
          last,
          unread,
        };
      })
      .sort((a, b) => parseTs(b.last?.timestamp) - parseTs(a.last?.timestamp));
  }, [allMessages, mergedUsers]);

  // ---- AUTH HANDLERS (Control ID + Security Key / Per-User Control Password) ----
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cid = controlIdInput.trim();
    const pwd = passwordInput.trim();
    if (!cid) {
      setAuthError('कृपया अपना Control ID / Member ID दर्ज करें।');
      return;
    }
    if (!pwd) {
      setAuthError('कृपया Security Key / Control Password दर्ज करें।');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.adminLogin(pwd, cid);
      if (typeof res.adminPasswordEnvConfigured === 'boolean') {
        setEnvPasswordActive(res.adminPasswordEnvConfigured);
      }
      if (res.success) {
        initialLoadedRef.current = false;
        seenResponseIdsRef.current.clear();
        const role = res.role === 'delegated' ? 'delegated' : 'master';
        setAdminRole(role);
        setAdminActorName(res.actorName || (role === 'master' ? 'Master Controller' : cid));
        if (role !== 'master' && activeTab === 'settings') {
          setActiveTab('inbox');
        }
        setIsPasswordAuthed(true);
        setPasswordInput('');
        setControlIdInput('');
        showToast(
          'success',
          role === 'master'
            ? 'Master Control Panel लाइव सर्वर से जुड़ गया।'
            : 'Control Panel लाइव सर्वर से जुड़ गया।'
        );
      } else {
        setAuthError(res.message || 'गलत Control ID या Security Key / Password!');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    api.clearAdminToken();
    setIsPasswordAuthed(false);
    setAdminRole('master');
    setAdminActorName('Master Controller');
    setWsLive(false);
    setSelectedUserId(null);
    setIncomingPopup(null);
    setServerUsers([]);
    setServerResponses([]);
    setOptimisticUsers({});
    initialLoadedRef.current = false;
    seenResponseIdsRef.current.clear();
  };

  const handleUpdateControlAccess = useCallback(
    async (
      targetUser: User,
      payload: {
        canAccessControl: boolean;
        controlPassword?: string;
        clearControlPassword?: boolean;
      }
    ): Promise<{ success: boolean; message?: string }> => {
      const res = await api.updateUserControlAccess(targetUser.memberId, payload);
      if (res.success && res.user) {
        const key = targetUser.memberId.trim().toUpperCase();
        setOptimisticUsers((prev) => ({ ...prev, [key]: res.user! }));
        setServerUsers((prev) =>
          prev.map((u) => (u.memberId.toUpperCase() === key ? res.user! : u))
        );
        showToast('success', res.message || 'Control Access अपडेट हो गया।');
        return { success: true, message: res.message };
      }
      showToast('error', res.message || 'Control Access अपडेट नहीं हो सका।');
      return { success: false, message: res.message };
    },
    [showToast]
  );

  // ---- MEMBER DECISION HANDLERS (Live Server Authoritative) ----
  const handleApproveUser = async (target: User) => {
    const key = target.memberId.toUpperCase();
    setActionBusyId(key);
    const nowIso = new Date().toISOString();
    const updated: User = {
      ...target,
      memberId: key,
      verificationStatus: 'approved',
      canShareReferral: !target.isBanned,
      rejectionReason: undefined,
      statusUpdatedAt: nowIso,
    };
    setOptimisticUsers((prev) => ({ ...prev, [key]: updated }));
    try {
      const res = await api.verifyUser(key, 'approve');
      if (res?.success) {
        if (incomingPopup?.memberId.toUpperCase() === key) setIncomingPopup(null);
        showToast('success', `${target.name} (${key}) APPROVE हो गए!`);
        void loadBackendData(true);
      } else {
        setOptimisticUsers((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        showToast('error', res?.message || 'Approve सेव करने में समस्या आई।');
      }
    } catch {
      showToast('error', 'Approve सेव करने में समस्या आई।');
    } finally {
      setActionBusyId('');
    }
  };

  const handleConfirmDecisionDialog = async () => {
    if (!decisionDialog) return;
    const { mode, user: target, reason } = decisionDialog;
    const key = target.memberId.toUpperCase();
    const cleanReason = reason.trim();
    setActionBusyId(key);
    setDecisionDialog(null);
    const nowIso = new Date().toISOString();

    let updated: User;
    if (mode === 'reject') {
      updated = {
        ...target,
        memberId: key,
        verificationStatus: 'rejected',
        canShareReferral: false,
        rejectionReason: cleanReason || 'पेमेंट सत्यापन में विसंगति।',
        statusUpdatedAt: nowIso,
      };
    } else if (mode === 'ban') {
      updated = {
        ...target,
        memberId: key,
        isBanned: true,
        banReason: cleanReason || 'नियम उल्लंघन के कारण प्रतिबंधित।',
        bannedAt: nowIso,
        canShareReferral: false,
        statusUpdatedAt: nowIso,
      };
    } else {
      updated = {
        ...target,
        memberId: key,
        isBanned: false,
        banReason: undefined,
        bannedAt: undefined,
        canShareReferral: target.verificationStatus === 'approved',
        statusUpdatedAt: nowIso,
      };
    }

    setOptimisticUsers((prev) => ({ ...prev, [key]: updated }));
    try {
      const res =
        mode === 'reject'
          ? await api.verifyUser(key, 'reject', updated.rejectionReason)
          : await api.banUser(key, mode === 'ban', updated.banReason);
      if (res?.success) {
        if (incomingPopup?.memberId.toUpperCase() === key) setIncomingPopup(null);
        showToast(
          'success',
          mode === 'reject'
            ? `${target.name} (${key}) REJECT किए गए।`
            : mode === 'ban'
              ? `${target.name} (${key}) को BAN कर दिया गया।`
              : `${target.name} (${key}) को UNBAN कर दिया गया।`
        );
        void loadBackendData(true);
      } else {
        setOptimisticUsers((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        showToast('error', res?.message || 'स्टेटस अपडेट करने में समस्या आई।');
      }
    } catch {
      showToast('error', 'स्टेटस अपडेट करने में समस्या आई।');
    } finally {
      setActionBusyId('');
    }
  };

  const openProfileFromResponse = (resp: FormResponseRecord) => {
    const key = resp.memberId.toUpperCase();
    const existing = mergedUsers.find((u) => u.memberId.toUpperCase() === key);
    if (!existing) {
      setOptimisticUsers((prev) => ({
        ...prev,
        [key]: responseToFallbackUser(resp),
      }));
    }
    setSelectedUserId(key);
    if (!resp.seenByAdmin) {
      void api.markResponsesSeen({ responseId: resp.responseId }).then(() => {
        void loadBackendData(true);
      });
    }
  };

  const handleMarkAllSeen = async () => {
    await api.markResponsesSeen({ markAll: true });
    void loadBackendData(true);
    showToast('info', 'सभी फॉर्म पढ़े गए (Seen) मार्क हो गए।');
  };

  const handleExportCsv = () => {
    const headers = [
      'Member ID',
      'Name',
      'Phone',
      'Email',
      'Plan',
      'Amount',
      'UTR',
      'UPI Address',
      'Sponsor ID',
      'Status',
      'Banned',
      'Registration Date',
    ];
    const rows = filteredUsers.map((u) => [
      u.memberId,
      u.name,
      u.phone,
      u.email,
      u.planName || u.planId,
      u.planAmount,
      u.utrNumber || '',
      u.paymentAddress || '',
      u.sponsorId || '',
      u.verificationStatus,
      u.isBanned ? 'YES' : 'NO',
      u.registrationDate,
    ]);
    const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join(
      '\n'
    );
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emoneyo-members-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendThreadReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!activeChatMemberId || !text || replySending) return;
    setReplySending(true);
    try {
      const res = await api.sendChat({
        memberId: activeChatMemberId,
        sender: 'admin',
        text,
      });
      const added: ChatMessage = res?.message || {
        id: `msg-${Date.now()}`,
        memberId: activeChatMemberId,
        sender: 'admin',
        text,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setAllMessages((prev) => [...prev, added]);
      setReplyText('');
    } finally {
      setReplySending(false);
    }
  };

  const handleResolveInquiry = async (id: string) => {
    try {
      await api.resolveAdminContact(id);
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'resolved' } : item))
      );
      showToast('success', 'शिकायत / संदेश Resolved मार्क किया गया।');
    } catch {
      showToast('error', 'स्टेटस अपडेट नहीं हो सका।');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload: Partial<SystemSettings> & { adminPassword?: string } = {
        helplineEmail: settingsDraft.helplineEmail.trim(),
        telegramChannel: settingsDraft.telegramChannel.trim(),
        showWhatsApp: Boolean(settingsDraft.showWhatsApp),
        whatsAppNumber: settingsDraft.whatsAppNumber.trim(),
        upiId: settingsDraft.upiId.trim(),
        upiName: settingsDraft.upiName.trim(),
        announcementText: settingsDraft.announcementText.trim(),
        announcementSpeed: settingsDraft.announcementSpeed,
      };
      if (newAdminPassword.trim().length >= 6) {
        payload.adminPassword = newAdminPassword.trim();
      }
      const res = await api.updateSettings(payload);
      if (res?.success) {
        const nextSettings = res.settings || { ...systemSettings, ...payload };
        onUpdateSettings(nextSettings);
        setNewAdminPassword('');
        showToast('success', 'प्लेटफ़ॉर्म सेटिंग्स सुरक्षित रूप से सेव हो गईं!');
      } else {
        showToast('error', res?.message || 'सेटिंग्स सेव नहीं हो सकीं।');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  if (!isOpen) return null;

  // ===========================================================================
  // 1. CLEAN PASSWORD-ONLY ADMIN LOGIN GATE (Zero Google Sign-In)
  // ===========================================================================
  if (!isAuthenticated) {
    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight">
                  EmoneyO Admin Panel
                </h2>
                <p className="text-[11px] text-slate-300">
                  पासवर्ड सुरक्षित • लाइव ऑटो-सिंक डेटाबेस
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin login"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handlePasswordLogin} className="p-6 space-y-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 leading-relaxed">
              <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-blue-600 shrink-0" />
                <span>सुरक्षित Control ID व Security Key लॉगिन</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                यह पैनल केवल सर्वर-सत्यापित Master ID या अधिकृत मेंबर के व्यक्तिगत Control Password से खुलता है। कोई भी पासवर्ड ब्राउज़र या Inspect में सेव नहीं होता।
              </p>
            </div>

            <div>
              <label
                htmlFor="admin-control-id"
                className="block text-xs font-extrabold text-slate-700 mb-1.5"
              >
                Control ID / Member ID
              </label>
              <input
                id="admin-control-id"
                type="text"
                value={controlIdInput}
                onChange={(e) => {
                  setControlIdInput(e.target.value);
                  if (authError) setAuthError('');
                }}
                placeholder="अपनी Control ID दर्ज करें"
                autoComplete="username"
                autoFocus
                className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-3 text-sm font-semibold text-slate-900 uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-security-pwd"
                className="block text-xs font-extrabold text-slate-700 mb-1.5"
              >
                Security Key / Control Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-security-pwd"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  placeholder="Security Key / पासवर्ड दर्ज करें"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white pl-10 pr-10 py-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {envPasswordActive && (
                <p className="text-[11px] text-slate-500 mt-1.5">
                  सर्वर पर एन्क्रिप्टेड सुरक्षा वेरिफिकेशन सक्रिय है।
                </p>
              )}
            </div>

            {authError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{authLoading ? 'जांच हो रही है…' : 'कंट्रोल पैनल खोलें'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeThread = chatThreads.find((t) => t.memberId === activeChatMemberId) || chatThreads[0];

  // ===========================================================================
  // 2. MAIN AUTHENTICATED ADMIN CONTROL WORKSPACE
  // ===========================================================================
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-0 sm:p-3 lg:p-4">
      <div className="w-full h-full sm:h-[95dvh] sm:max-w-[1340px] bg-[#f4f7fb] text-slate-900 sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Executive Header */}
        <header className="bg-slate-900 text-white px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black tracking-tight truncate">
                  EmoneyO Control Panel
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-400/20 text-amber-200 border border-amber-400/40">
                  {isMaster ? 'Master Controller' : adminActorName}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {wsLive ? 'Live Server Auto-Sync' : 'Auto-Refresh ON'}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-400 truncate">
                {lastSyncedAt
                  ? `अंतिम अपडेट: ${formatDateTimeIN(lastSyncedAt)}`
                  : 'डेटा सिंक हो रहा है…'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setAutoOpenForms((v) => !v)}
              title="नया फॉर्म आते ही अपने आप पॉपअप खोलें"
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                autoOpenForms
                  ? 'bg-emerald-600/25 text-emerald-200 border-emerald-400/40'
                  : 'bg-white/5 text-slate-300 border-white/15'
              }`}
            >
              <span>Auto-Open: {autoOpenForms ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'अलर्ट ध्वनि चालू' : 'अलर्ट ध्वनि बंद'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            >
              {soundEnabled ? <Bell className="w-4 h-4 text-amber-300" /> : <BellOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void loadBackendData(false)}
              title="डेटा रीफ्रेश करें"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="लॉगआउट"
              className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {syncError && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">{syncError}</span>
          </div>
        )}

        {/* Toast feedback */}
        {toast && (
          <div
            className={`px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 shrink-0 ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white'
                : toast.type === 'error'
                  ? 'bg-rose-600 text-white'
                  : 'bg-indigo-600 text-white'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Navigation Tabs + KPI Bar */}
        <div className="bg-white border-b border-slate-200 px-3 sm:px-5 pt-3 shrink-0">
          {/* 4 Clickable KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab('members');
                setStatusFilter('all');
              }}
              className="text-left rounded-2xl border border-slate-200 bg-slate-50 hover:border-blue-300 px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <p className="text-[10.5px] font-bold text-slate-500 uppercase">कुल मेंबर</p>
              <p className="text-xl font-black text-slate-900 tabular-nums">{stats.total}</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('inbox');
                setInboxFilter('pending');
              }}
              className="text-left rounded-2xl border border-amber-200 bg-amber-50 hover:border-amber-400 px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <p className="text-[10.5px] font-bold text-amber-800 uppercase">पेंडिंग अप्रूवल</p>
              <p className="text-xl font-black text-amber-900 tabular-nums">{stats.pending}</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('members');
                setStatusFilter('approved');
              }}
              className="text-left rounded-2xl border border-emerald-200 bg-emerald-50 hover:border-emerald-400 px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <p className="text-[10.5px] font-bold text-emerald-800 uppercase">अप्रूव्ड एक्टिव</p>
              <p className="text-xl font-black text-emerald-900 tabular-nums">{stats.approved}</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('members');
                setStatusFilter(stats.banned > 0 ? 'banned' : 'rejected');
              }}
              className="text-left rounded-2xl border border-rose-200 bg-rose-50 hover:border-rose-400 px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <p className="text-[10.5px] font-bold text-rose-800 uppercase">रिजेक्ट / बैन</p>
              <p className="text-xl font-black text-rose-900 tabular-nums">
                {stats.rejected} / {stats.banned}
              </p>
            </button>
          </div>

          {/* Primary Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto scrollbar-none">
            {[
              {
                id: 'inbox' as const,
                label: 'नए फॉर्म (Forms)',
                icon: FileText,
                badge: stats.unreadForms > 0 ? stats.unreadForms : stats.pending,
                badgeColor: stats.unreadForms > 0 ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-800',
              },
              {
                id: 'members' as const,
                label: 'सभी मेंबर (360°)',
                icon: Users,
                badge: stats.total,
                badgeColor: 'bg-slate-200 text-slate-800',
              },
              {
                id: 'messages' as const,
                label: 'चैट व शिकायत',
                icon: MessageSquare,
                badge: stats.unreadSupport,
                badgeColor: stats.unreadSupport > 0 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700',
              },
              ...(isMaster
                ? [
                    {
                      id: 'settings' as const,
                      label: 'सेटिंग्स',
                      icon: Settings,
                      badge: 0,
                      badgeColor: '',
                    },
                  ]
                : []),
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-extrabold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 text-blue-700'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${tab.badgeColor}`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Main Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
          {/* =============================================================== */}
          {/* TAB 1: LIVE SUBMITTED FORMS INBOX (Every user form from ANY device) */}
          {/* =============================================================== */}
          {activeTab === 'inbox' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `सभी (${mergedResponses.length})` },
                      { id: 'pending', label: `पेंडिंग (${mergedResponses.filter((r) => r.verificationStatus === 'pending').length})` },
                      { id: 'unread', label: `नए / Unread (${stats.unreadForms})` },
                      { id: 'approved', label: 'अप्रूव्ड' },
                      { id: 'rejected', label: 'रिजेक्टेड' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setInboxFilter(f.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                        inboxFilter === f.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="नाम, ID, फोन, UTR खोजें…"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  {stats.unreadForms > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllSeen}
                      className="rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 whitespace-nowrap cursor-pointer"
                    >
                      Mark All Seen
                    </button>
                  )}
                </div>
              </div>

              {filteredResponses.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
                  <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-extrabold text-slate-700">
                    कोई फॉर्म रिकॉर्ड नहीं मिला
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    जब भी कोई नया यूज़र किसी भी मोबाइल से रजिस्ट्रेशन करेगा, उसका पूरा फॉर्म यहाँ अपने आप आ जाएगा।
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {filteredResponses.map((r) => {
                    const matchedUser =
                      mergedUsers.find((u) => u.memberId.toUpperCase() === r.memberId.toUpperCase()) ||
                      responseToFallbackUser(r);
                    const shot = safeImageSrc(r.paymentScreenshot || matchedUser.paymentScreenshot);
                    const busy = actionBusyId === r.memberId.toUpperCase();
                    const isMainAdmin = r.memberId.toUpperCase() === 'EMO10ADMIN01';

                    return (
                      <article
                        key={r.responseId}
                        className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-3 ${
                          !r.seenByAdmin
                            ? 'border-blue-400 ring-1 ring-blue-100'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Top identity + status */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {!r.seenByAdmin && (
                                  <span className="rounded bg-blue-600 text-white px-1.5 py-0.5 text-[9.5px] font-black uppercase">
                                    NEW
                                  </span>
                                )}
                                <h3 className="text-sm font-black text-slate-900 truncate">
                                  {r.name}
                                </h3>
                              </div>
                              <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                {r.memberId} · {formatDateTimeIN(r.submittedAt)}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold shrink-0 ${
                                matchedUser.isBanned
                                  ? 'bg-slate-900 text-rose-300'
                                  : r.verificationStatus === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : r.verificationStatus === 'rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {matchedUser.isBanned
                                ? 'BANNED'
                                : r.verificationStatus === 'approved'
                                  ? 'APPROVED'
                                  : r.verificationStatus === 'rejected'
                                    ? 'REJECTED'
                                    : 'PENDING'}
                            </span>
                          </div>

                          {/* Crisp Key-Value Grid of Submitted Form + Thumbnail */}
                          <div className="flex gap-3 items-start">
                            <div className="flex-1 grid grid-cols-2 gap-2 text-xs min-w-0">
                              <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                                <span className="block text-[9.5px] font-bold text-slate-400 uppercase">
                                  फोन / मोबाइल
                                </span>
                                <span className="font-mono font-bold text-slate-900 break-all">
                                  {r.phone || '—'}
                                </span>
                              </div>
                              <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                                <span className="block text-[9.5px] font-bold text-slate-400 uppercase">
                                  प्लान / शुल्क
                                </span>
                                <span className="font-extrabold text-blue-800">
                                  ₹{r.planAmount} ({r.planId.startsWith('fast') ? 'Fast' : 'Normal'})
                                </span>
                              </div>
                              <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 col-span-2">
                                <span className="block text-[9.5px] font-bold text-amber-700 uppercase">
                                  UTR / Transaction ID
                                </span>
                                <span className="font-mono font-black text-amber-950 break-all">
                                  {r.utrNumber || 'अभी UTR दर्ज नहीं'}
                                </span>
                              </div>
                              <div className="rounded-xl bg-slate-50 px-2.5 py-1.5 col-span-2">
                                <span className="block text-[9.5px] font-bold text-slate-400 uppercase">
                                  ईमेल · UPI · स्पॉन्सर
                                </span>
                                <span className="text-[11px] font-semibold text-slate-700 break-all">
                                  {r.email || '—'} · UPI: {r.paymentAddress || '—'} · Sponsor:{' '}
                                  <strong className="font-mono">{r.sponsorId || 'DIRECT'}</strong>
                                </span>
                              </div>
                            </div>

                            {shot && (
                              <button
                                type="button"
                                onClick={() => setZoomedShot(shot)}
                                className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 relative group cursor-zoom-in"
                                title="पेमेंट स्क्रीनशॉट देखें"
                              >
                                <img
                                  src={shot}
                                  alt="Payment proof"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                  <ZoomIn className="w-4 h-4" />
                                </span>
                              </button>
                            )}
                          </div>

                          {r.deviceSummary && (
                            <p className="text-[10.5px] text-slate-400 truncate">
                              डिवाइस: {r.deviceSummary}
                              {r.sourceHost ? ` · ${r.sourceHost}` : ''}
                            </p>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {r.verificationStatus !== 'approved' && !matchedUser.isBanned && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApproveUser(matchedUser)}
                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                            )}
                            {r.verificationStatus !== 'rejected' && !isMainAdmin && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setDecisionDialog({
                                    mode: 'reject',
                                    user: matchedUser,
                                    reason: REJECT_PRESETS[0],
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openProfileFromResponse(r)}
                            className="inline-flex items-center gap-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                          >
                            <span>360° प्रोफ़ाइल</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 2: COMPLETE MEMBERS DATABASE WITH 360° PROFILE INSPECTOR    */}
          {/* =============================================================== */}
          {activeTab === 'members' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `सभी (${stats.total})` },
                      { id: 'pending', label: `पेंडिंग (${stats.pending})` },
                      { id: 'approved', label: `अप्रूव्ड (${stats.approved})` },
                      { id: 'rejected', label: `रिजेक्ट (${stats.rejected})` },
                      { id: 'banned', label: `बैन (${stats.banned})` },
                    ] as const
                  ).map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => setStatusFilter(sf.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                        statusFilter === sf.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="नाम, ID, फोन, UTR, स्पॉन्सर…"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <select
                    value={planFilter}
                    onChange={(e) => setPlanFilter(e.target.value)}
                    aria-label="Filter by plan"
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">सभी प्लान</option>
                    {systemSettings.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        ₹{s.price} ({s.category === 'fast' ? 'Fast' : 'Normal'})
                      </option>
                    ))}
                  </select>



                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
                  <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-extrabold text-slate-700">कोई मेंबर नहीं मिला</p>
                  <p className="text-xs text-slate-500 mt-1">
                    फ़िल्टर या सर्च शब्द बदलकर देखें।
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Clean High-Density Table */}
                  <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold text-slate-500 uppercase tracking-wide">
                          <th className="py-3 px-4">मेंबर / ID</th>
                          <th className="py-3 px-3">संपर्क (Phone / Email)</th>
                          <th className="py-3 px-3">प्लान व UTR</th>
                          <th className="py-3 px-3">स्पॉन्सर</th>
                          <th className="py-3 px-3">स्टेटस</th>
                          <th className="py-3 px-4 text-right">एक्शन</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((u) => {
                          const avatar = safeImageSrc(u.profilePic || u.avatar);
                          const shot = safeImageSrc(u.paymentScreenshot);
                          const isMainAdmin = u.memberId.toUpperCase() === 'EMO10ADMIN01';
                          const busy = actionBusyId === u.memberId.toUpperCase();
                          return (
                            <tr
                              key={u.memberId}
                              className="hover:bg-blue-50/40 transition-colors"
                            >
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUserId(u.memberId)}
                                  className="flex items-center gap-2.5 text-left group cursor-pointer"
                                >
                                  <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 font-black text-xs flex items-center justify-center overflow-hidden shrink-0">
                                    {avatar ? (
                                      <img
                                        src={avatar}
                                        alt={u.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      (u.name || 'M').slice(0, 2).toUpperCase()
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-extrabold text-slate-900 group-hover:text-blue-700 truncate max-w-[180px]">
                                      {u.name}
                                    </p>
                                    <p className="font-mono text-[10.5px] text-slate-500 flex items-center gap-1.5">
                                      <span>{u.memberId}</span>
                                      {isMaster && u.canAccessControl && (
                                        <span className="rounded bg-slate-900 text-amber-300 px-1.5 py-0.2 text-[9px] font-black">
                                          Control ON
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </button>
                              </td>
                              <td className="py-3 px-3">
                                <p className="font-mono font-bold text-slate-800">{u.phone || '—'}</p>
                                <p className="text-[11px] text-slate-500 truncate max-w-[190px]">
                                  {u.email || '—'}
                                </p>
                              </td>
                              <td className="py-3 px-3">
                                <p className="font-extrabold text-slate-900 tabular-nums">
                                  ₹{u.planAmount || 0}{' '}
                                  <span className="font-semibold text-slate-500 text-[10.5px]">
                                    ({u.planId.startsWith('fast') ? 'Fast' : 'Normal'})
                                  </span>
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="font-mono text-[10.5px] text-amber-800 truncate max-w-[130px]">
                                    {u.utrNumber ? `UTR: ${u.utrNumber}` : 'No UTR'}
                                  </span>
                                  {shot && (
                                    <button
                                      type="button"
                                      onClick={() => setZoomedShot(shot)}
                                      className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                                    >
                                      [Proof]
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <p className="font-mono font-semibold text-slate-700 text-[11px]">
                                  {u.sponsorId || 'DIRECT'}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {formatDateTimeIN(u.registrationDate)}
                                </p>
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                                    u.isBanned
                                      ? 'bg-slate-900 text-rose-300'
                                      : u.verificationStatus === 'approved'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : u.verificationStatus === 'rejected'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {u.isBanned
                                    ? 'BANNED'
                                    : u.verificationStatus === 'approved'
                                      ? 'APPROVED'
                                      : u.verificationStatus === 'rejected'
                                        ? 'REJECTED'
                                        : 'PENDING'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {u.verificationStatus !== 'approved' && !u.isBanned && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleApproveUser(u)}
                                      title="Approve"
                                      className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {u.verificationStatus !== 'rejected' && !isMainAdmin && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        setDecisionDialog({
                                          mode: 'reject',
                                          user: u,
                                          reason: REJECT_PRESETS[0],
                                        })
                                      }
                                      title="Reject"
                                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer disabled:opacity-50"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {!isMainAdmin && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        setDecisionDialog({
                                          mode: u.isBanned ? 'unban' : 'ban',
                                          user: u,
                                          reason: u.isBanned ? '' : BAN_PRESETS[0],
                                        })
                                      }
                                      title={u.isBanned ? 'Unban' : 'Ban'}
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer disabled:opacity-50"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedUserId(u.memberId)}
                                    className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                                  >
                                    360°
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Responsive Card List */}
                  <div className="md:hidden space-y-2.5">
                    {filteredUsers.map((u) => {
                      const isMainAdmin = u.memberId.toUpperCase() === 'EMO10ADMIN01';
                      const busy = actionBusyId === u.memberId.toUpperCase();
                      return (
                        <div
                          key={u.memberId}
                          className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-black text-slate-900 truncate">{u.name}</p>
                              <p className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 flex-wrap">
                                <span>{u.memberId} · {u.phone}</span>
                                {isMaster && u.canAccessControl && (
                                  <span className="rounded bg-slate-900 text-amber-300 px-1.5 py-0.2 text-[9px] font-black">
                                    Control ON
                                  </span>
                                )}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold shrink-0 ${
                                u.isBanned
                                  ? 'bg-slate-900 text-rose-300'
                                  : u.verificationStatus === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : u.verificationStatus === 'rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {u.isBanned ? 'BANNED' : u.verificationStatus.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            Plan: <strong>₹{u.planAmount}</strong>
                            {u.utrNumber ? ` · UTR: ${u.utrNumber}` : ''} · Sponsor:{' '}
                            <span className="font-mono">{u.sponsorId}</span>
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                            {u.verificationStatus !== 'approved' && !u.isBanned && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApproveUser(u)}
                                className="rounded-lg bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {u.verificationStatus !== 'rejected' && !isMainAdmin && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setDecisionDialog({
                                    mode: 'reject',
                                    user: u,
                                    reason: REJECT_PRESETS[0],
                                  })
                                }
                                className="rounded-lg bg-rose-600 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            {!isMainAdmin && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setDecisionDialog({
                                    mode: u.isBanned ? 'unban' : 'ban',
                                    user: u,
                                    reason: u.isBanned ? '' : BAN_PRESETS[0],
                                  })
                                }
                                className="rounded-lg bg-slate-800 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                {u.isBanned ? 'Unban' : 'Ban'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(u.memberId)}
                              className="ml-auto rounded-lg bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 text-[11px] font-extrabold cursor-pointer"
                            >
                              360° प्रोफ़ाइल →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* =============================================================== */}
          {/* TAB 3: SUPPORT CHATS & COMPLAINT INQUIRIES                      */}
          {/* =============================================================== */}
          {activeTab === 'messages' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMsgSubTab('chats')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                    msgSubTab === 'chats'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  मेंबर चैट ({chatThreads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMsgSubTab('inquiries')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                    msgSubTab === 'inquiries'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  शिकायत / संपर्क फॉर्म ({inquiries.length})
                </button>
              </div>

              {msgSubTab === 'chats' ? (
                chatThreads.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    अभी कोई सपोर्ट चैट संदेश नहीं आया है। किसी भी मेंबर के 360° प्रोफ़ाइल से सीधा मैसेज भेज सकते हैं।
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white rounded-2xl border border-slate-200 overflow-hidden min-h-[420px]">
                    <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 overflow-y-auto max-h-[240px] md:max-h-[480px] divide-y divide-slate-100">
                      {chatThreads.map((t) => {
                        const selected = activeThread?.memberId === t.memberId;
                        return (
                          <button
                            key={t.memberId}
                            type="button"
                            onClick={() => {
                              setActiveChatMemberId(t.memberId);
                              void api.markChatRead(t.memberId, 'admin');
                            }}
                            className={`w-full text-left p-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                              selected ? 'bg-blue-50' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-slate-900 truncate">
                                {t.name}
                              </span>
                              {t.unread > 0 && (
                                <span className="rounded-full bg-blue-600 text-white px-1.5 py-0.5 text-[10px] font-black">
                                  {t.unread}
                                </span>
                              )}
                            </div>
                            <p className="text-[10.5px] text-slate-400 font-mono">{t.memberId}</p>
                            <p className="text-[11px] text-slate-600 truncate mt-1">
                              {t.last?.text}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="md:col-span-8 flex flex-col p-3 sm:p-4">
                      {activeThread && (
                        <>
                          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                            <div>
                              <p className="text-sm font-black text-slate-900">
                                {activeThread.name}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono">
                                {activeThread.memberId} {activeThread.phone ? `· ${activeThread.phone}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(activeThread.memberId)}
                              className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                            >
                              360° प्रोफ़ाइल →
                            </button>
                          </div>

                          <div className="flex-1 overflow-y-auto max-h-[300px] py-3 space-y-2">
                            {activeThread.messages.map((m) => (
                              <div
                                key={m.id}
                                className={`flex ${m.sender === 'admin' ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs ${
                                    m.sender === 'admin'
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-100 text-slate-900'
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
                            ))}
                          </div>

                          <form
                            onSubmit={(e) => {
                              if (!activeChatMemberId && activeThread) {
                                setActiveChatMemberId(activeThread.memberId);
                              }
                              void handleSendThreadReply(e);
                            }}
                            className="pt-2 border-t border-slate-100 flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => {
                                if (!activeChatMemberId && activeThread) {
                                  setActiveChatMemberId(activeThread.memberId);
                                }
                                setReplyText(e.target.value);
                              }}
                              placeholder="जवाब लिखें…"
                              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <button
                              type="submit"
                              disabled={replySending || !replyText.trim()}
                              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>भेजें</span>
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  </div>
                )
              ) : inquiries.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  कोई शिकायत या संपर्क संदेश दर्ज नहीं है।
                </div>
              ) : (
                <div className="space-y-2.5">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-slate-900">{inq.subject}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              inq.status === 'resolved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {inq.status === 'resolved' ? 'RESOLVED' : 'NEW'}
                          </span>
                        </div>
                        <p className="text-slate-700 whitespace-pre-wrap">{inq.message}</p>
                        <p className="text-[11px] text-slate-500">
                          {inq.name} · {inq.phone} · {inq.email} · {formatDateTimeIN(inq.createdAt)}
                        </p>
                      </div>
                      {inq.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => void handleResolveInquiry(inq.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" /> Resolve
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: PLATFORM SETTINGS (UPI, Helpline, Marquee, Password)     */}
          {/* =============================================================== */}
          {isMaster && activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  प्लेटफ़ॉर्म सेटिंग्स (UPI, हेल्पलाइन व घोषणा)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  बदलाव तुरंत लाइव वेबसाइट और रजिस्ट्रेशन फॉर्म पर लागू हो जाएंगे।
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <label className="block">
                  <span className="font-bold text-slate-700">आधिकारिक UPI ID</span>
                  <input
                    type="text"
                    value={settingsDraft.upiId}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, upiId: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-slate-700">UPI रिसीवर नाम</span>
                  <input
                    type="text"
                    value={settingsDraft.upiName}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, upiName: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-slate-700">सार्वजनिक सपोर्ट लेबल (ईमेल छिपा रहेगा)</span>
                  <input
                    type="text"
                    value={settingsDraft.helplineEmail}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, helplineEmail: e.target.value })
                    }
                    placeholder="In-App Support Desk"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    गोपनीयता सुरक्षा: असली @ ईमेल पब्लिक वेबसाइट पर कभी नहीं दिखेगा।
                  </span>
                </label>

                <label className="block">
                  <span className="font-bold text-slate-700">टेलीग्राम चैनल लिंक</span>
                  <input
                    type="url"
                    value={settingsDraft.telegramChannel}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, telegramChannel: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-slate-700">WhatsApp नंबर (10 अंक)</span>
                  <input
                    type="text"
                    value={settingsDraft.whatsAppNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, whatsAppNumber: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </label>

                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsDraft.showWhatsApp)}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, showWhatsApp: e.target.checked })
                    }
                    className="w-4 h-4 accent-blue-600"
                  />
                  <span className="font-bold text-slate-700">वेबसाइट पर WhatsApp बटन दिखाएं</span>
                </label>
              </div>

              <label className="block text-xs">
                <span className="font-bold text-slate-700">घोषणा पट्टी (Announcement Text)</span>
                <textarea
                  rows={3}
                  value={settingsDraft.announcementText}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-2">
                <p className="font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                  <span>नया एडमिन पासवर्ड बदलें (वैकल्पिक)</span>
                </p>
                {envPasswordActive ? (
                  <p className="text-[11px] text-slate-600">
                    आपका पासवर्ड AI Studio Environment Variable (<code className="font-mono font-bold">ADMIN_PASSWORD</code>) से नियंत्रित है। पासवर्ड बदलने के लिए AI Studio Settings → Secrets अपडेट करें।
                  </p>
                ) : (
                  <input
                    type="password"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    placeholder="नया पासवर्ड (कम से कम 6 अक्षर) — न बदलना हो तो खाली छोड़ें"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer"
                >
                  {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{savingSettings ? 'सेव हो रहा है…' : 'सेटिंग्स सेव करें'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* AUTO-OPEN INCOMING LIVE REGISTRATION FORM POPUP (Cross-Device)    */}
      {/* ================================================================= */}
      {incomingPopup && (
        <div className="fixed inset-0 z-[65] bg-slate-950/75 flex items-center justify-center p-3">
          <div className="w-full max-w-lg bg-white text-slate-900 rounded-3xl shadow-2xl border-2 border-blue-500 overflow-hidden">
            <div className="bg-blue-600 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-300" />
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-100">
                    नया लाइव रजिस्ट्रेशन फॉर्म आया!
                  </p>
                  <p className="text-sm font-black">{incomingPopup.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomingPopup(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Member ID</span>
                  <span className="font-mono font-black text-slate-900">{incomingPopup.memberId}</span>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">फोन नंबर</span>
                  <span className="font-mono font-black text-slate-900">{incomingPopup.phone}</span>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">प्लान</span>
                  <span className="font-extrabold text-blue-800">
                    ₹{incomingPopup.planAmount} ({incomingPopup.planName || incomingPopup.planId})
                  </span>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                  <span className="text-[10px] font-bold text-amber-700 uppercase block">UTR नंबर</span>
                  <span className="font-mono font-black text-amber-950 break-all">
                    {incomingPopup.utrNumber || '—'}
                  </span>
                </div>
              </div>
              <p className="text-slate-600 break-all">
                ईमेल: <strong>{incomingPopup.email}</strong> · UPI:{' '}
                <strong className="font-mono">{incomingPopup.paymentAddress || '—'}</strong> · Sponsor:{' '}
                <strong className="font-mono">{incomingPopup.sponsorId}</strong>
              </p>
              {safeImageSrc(incomingPopup.paymentScreenshot) && (
                <img
                  src={safeImageSrc(incomingPopup.paymentScreenshot)}
                  alt="Incoming payment proof"
                  className="w-full max-h-52 object-contain rounded-xl border border-slate-200 bg-slate-50 cursor-zoom-in"
                  onClick={() => setZoomedShot(safeImageSrc(incomingPopup.paymentScreenshot))}
                />
              )}
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = incomingPopup;
                    setIncomingPopup(null);
                    openProfileFromResponse(target);
                  }}
                  className="rounded-xl bg-blue-50 text-blue-700 border border-blue-200 px-3.5 py-2 font-extrabold cursor-pointer"
                >
                  पूरा 360° प्रोफ़ाइल
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const u =
                      mergedUsers.find(
                        (x) => x.memberId.toUpperCase() === incomingPopup.memberId.toUpperCase()
                      ) || responseToFallbackUser(incomingPopup);
                    setDecisionDialog({ mode: 'reject', user: u, reason: REJECT_PRESETS[0] });
                  }}
                  className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 font-extrabold cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const u =
                      mergedUsers.find(
                        (x) => x.memberId.toUpperCase() === incomingPopup.memberId.toUpperCase()
                      ) || responseToFallbackUser(incomingPopup);
                    void handleApproveUser(u);
                  }}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 font-extrabold cursor-pointer"
                >
                  Approve ✓
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* REJECT / BAN / UNBAN REASON MODAL (Zero window.prompt/confirm)    */}
      {/* ================================================================= */}
      {decisionDialog && (
        <div className="fixed inset-0 z-[75] bg-slate-950/75 flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">
                {decisionDialog.mode === 'reject'
                  ? `Reject करें: ${decisionDialog.user.name}`
                  : decisionDialog.mode === 'ban'
                    ? `Ban करें: ${decisionDialog.user.name}`
                    : `Unban करें: ${decisionDialog.user.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setDecisionDialog(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {decisionDialog.mode === 'unban' ? (
              <p className="text-xs text-slate-600">
                क्या आप <strong>{decisionDialog.user.name}</strong> ({decisionDialog.user.memberId}) का अकाउंट फिर से अनबैन (Unban) करना चाहते हैं?
              </p>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-slate-600">कारण चुनें या लिखें:</p>
                <div className="flex flex-wrap gap-1.5">
                  {(decisionDialog.mode === 'reject' ? REJECT_PRESETS : BAN_PRESETS).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDecisionDialog({ ...decisionDialog, reason: p })}
                      className={`text-left rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                        decisionDialog.reason === p
                          ? 'bg-rose-50 border-rose-400 text-rose-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={decisionDialog.reason}
                  onChange={(e) => setDecisionDialog({ ...decisionDialog, reason: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                  placeholder="कारण लिखें…"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDecisionDialog(null)}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDecisionDialog()}
                className={`rounded-xl text-white px-4 py-2 text-xs font-extrabold cursor-pointer ${
                  decisionDialog.mode === 'unban'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : decisionDialog.mode === 'ban'
                      ? 'bg-slate-900 hover:bg-slate-800'
                      : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {decisionDialog.mode === 'reject'
                  ? 'Confirm Reject'
                  : decisionDialog.mode === 'ban'
                    ? 'Confirm Ban'
                    : 'Confirm Unban'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* FULL 360° USER PROFILE INSPECTOR MODAL                            */}
      {/* ================================================================= */}
      {selectedUser && (
        <UserProfile360Modal
          user={selectedUser}
          allUsers={mergedUsers}
          allResponses={mergedResponses}
          auditLogs={auditLogs}
          systemSettings={systemSettings}
          isBusy={actionBusyId === selectedUser.memberId.toUpperCase()}
          isMaster={isMaster}
          onClose={() => setSelectedUserId(null)}
          onSelectUser={(next) => setSelectedUserId(next.memberId)}
          onApprove={(u) => void handleApproveUser(u)}
          onRequestReject={(u) =>
            setDecisionDialog({ mode: 'reject', user: u, reason: REJECT_PRESETS[0] })
          }
          onRequestBanToggle={(u) =>
            setDecisionDialog({
              mode: u.isBanned ? 'unban' : 'ban',
              user: u,
              reason: u.isBanned ? '' : BAN_PRESETS[0],
            })
          }
          onUpdateControlAccess={isMaster ? handleUpdateControlAccess : undefined}
        />
      )}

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
