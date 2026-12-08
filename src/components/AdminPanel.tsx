import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Check,
  X,
  Search,
  Filter,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Clock,
  Settings,
  MessageSquare,
  Send,
  ExternalLink,
  Users,
  CreditCard,
  QrCode,
  Image as ImageIcon,
  Lock,
  Plus,
  Trash2,
  Save,
  ArrowUpDown,
  RefreshCw,
  AlertCircle,
  HelpCircle,
  Phone,
  Mail,
  FileText,
  Video,
  Play,
  Calendar,
  Sparkles,
  Paperclip,
  Key,
  Upload,
  Camera,
  Briefcase,
  UserCheck,
  Images,
  MessageCircle,
  Heart,
  Globe,
  Shield,
  Download,
  FileSpreadsheet,
  History,
  Laptop,
  Copy,
  Server,
  WifiOff,
  ClipboardPaste,
  Inbox,
  BellRing,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Ban,
  Cloud,
  Database,
  LogOut,
  Smartphone,
  Zap,
} from 'lucide-react';
import {
  User,
  SystemSettings,
  ChatMessage,
  LeaderProfile,
  AvatarFrameType,
  HomeSliderPhoto,
  DirectMessage,
  SocialGroup,
  GroupMessage,
  SocialPost,
  ContactInquiry,
  AuditLogEntry,
  FormResponseRecord,
} from '../types';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { AdminResponsesView } from './AdminResponsesView';
import {
  api,
  getRemoteApiBaseUrl,
  setRemoteApiBaseUrl,
  subscribeCrossTabSync,
  resolveWebSocketUrl,
} from '../services/api';
import { readFileAsCompressedDataUrl } from '../utils/imageCompress';
import { playNewResponseChime, showBrowserNotification } from '../utils/notifySound';
import type { User as FirebaseAuthUser } from 'firebase/auth';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
  isVerifiedAdminAuthUser,
  signInAdminWithGoogle,
  signOutAdminGoogle,
  subscribeAuthState,
} from '../firebase';
import {
  adminBackfillUsersToCloud,
  adminMarkResponseSeenInCloud,
  adminPersistDecisionToCloud,
  cloudInboxDocToUser,
  subscribeAdminMembers,
  subscribeAdminRegistrationInbox,
  type CloudInboxDoc,
} from '../services/firestoreDb';

// Zero-drop union merge for members across Express server, Cloud Firestore, and local cache
function mergeAdminUserLists(existing: User[], incoming: User[]): User[] {
  const byId = new Map<string, User>();
  const pickBetter = (a: User, b: User): User => {
    const aTs = String(a.statusUpdatedAt || a.registrationDate || '');
    const bTs = String(b.statusUpdatedAt || b.registrationDate || '');
    const bStatusWins =
      (bTs && (!aTs || bTs > aTs)) ||
      (a.verificationStatus === 'pending' &&
        (b.verificationStatus === 'approved' || b.verificationStatus === 'rejected'));
    const chosenStatus = bStatusWins ? b.verificationStatus : a.verificationStatus;
    const chosenBanned = bTs && (!aTs || bTs >= aTs) ? Boolean(b.isBanned) : Boolean(a.isBanned);
    return {
      ...a,
      ...b,
      name: b.name || a.name,
      email: b.email || a.email,
      phone: b.phone || a.phone,
      paymentAddress: b.paymentAddress || a.paymentAddress,
      profilePic: b.profilePic || a.profilePic || '',
      paymentScreenshot: b.paymentScreenshot || a.paymentScreenshot,
      utrNumber: b.utrNumber || a.utrNumber,
      paymentSubmittedAt: b.paymentSubmittedAt || a.paymentSubmittedAt,
      responseId: b.responseId || a.responseId,
      verificationStatus: chosenStatus,
      canShareReferral: chosenStatus === 'approved',
      rejectionReason:
        chosenStatus === 'rejected'
          ? (bStatusWins ? b.rejectionReason : a.rejectionReason) || b.rejectionReason || a.rejectionReason
          : undefined,
      isBanned: chosenBanned,
      banReason: chosenBanned ? b.banReason || a.banReason : undefined,
      bannedAt: chosenBanned ? b.bannedAt || a.bannedAt : undefined,
      statusUpdatedAt: bTs >= aTs ? b.statusUpdatedAt || a.statusUpdatedAt : a.statusUpdatedAt,
      registrationDate: a.registrationDate || b.registrationDate,
      activeDevices:
        (b.activeDevices && b.activeDevices.length > 0 ? b.activeDevices : a.activeDevices) || [],
      editHistory:
        (b.editHistory && b.editHistory.length >= (a.editHistory?.length || 0)
          ? b.editHistory
          : a.editHistory) || [],
    };
  };

  for (const u of existing) {
    if (!u?.memberId) continue;
    byId.set(u.memberId.trim().toUpperCase(), u);
  }
  for (const u of incoming) {
    if (!u?.memberId) continue;
    const key = u.memberId.trim().toUpperCase();
    const prev = byId.get(key);
    byId.set(key, prev ? pickBetter(prev, u) : u);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const ta = new Date(a.registrationDate || 0).getTime();
    const tb = new Date(b.registrationDate || 0).getTime();
    return tb - ta;
  });
}

// Zero-drop union merge for form responses across Express server and Cloud Firestore inbox
function mergeFormResponseLists(
  existing: FormResponseRecord[],
  incoming: FormResponseRecord[]
): FormResponseRecord[] {
  const byId = new Map<string, FormResponseRecord>();
  const pickResp = (a: FormResponseRecord, b: FormResponseRecord): FormResponseRecord => {
    const seenByAdmin = Boolean(a.seenByAdmin || b.seenByAdmin);
    const statusRank = (s: string) => (s === 'approved' || s === 'rejected' ? 2 : 1);
    const chosenStatus =
      statusRank(b.verificationStatus) >= statusRank(a.verificationStatus)
        ? b.verificationStatus
        : a.verificationStatus;
    return {
      ...a,
      ...b,
      sponsorName: b.sponsorName || a.sponsorName || 'EmoneyO Sponsor',
      paymentScreenshot: b.paymentScreenshot || a.paymentScreenshot,
      hasScreenshot: Boolean(a.hasScreenshot || b.hasScreenshot || a.paymentScreenshot || b.paymentScreenshot),
      utrNumber: b.utrNumber || a.utrNumber,
      deviceSummary: b.deviceSummary || a.deviceSummary,
      sourceHost: b.sourceHost || a.sourceHost,
      seenByAdmin,
      seenAt: b.seenAt || a.seenAt,
      verificationStatus: chosenStatus,
      rejectionReason:
        chosenStatus === 'rejected' ? b.rejectionReason || a.rejectionReason : undefined,
    };
  };
  for (const r of existing) {
    if (!r?.responseId) continue;
    byId.set(r.responseId, r);
  }
  for (const r of incoming) {
    if (!r?.responseId) continue;
    const prev = byId.get(r.responseId);
    byId.set(r.responseId, prev ? pickResp(prev, r) : r);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const ta = new Date(a.submittedAt || 0).getTime();
    const tb = new Date(b.submittedAt || 0).getTime();
    return tb - ta;
  });
}

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  systemSettings: SystemSettings;
  onUpdateSettings: (newSettings: SystemSettings) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  systemSettings,
  onUpdateSettings,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [isVerifyingPassword, setIsVerifyingPassword] = useState<boolean>(false);
  const [needsOfflineSetup, setNeedsOfflineSetup] = useState<boolean>(false);
  const [offlineServerUrlInput, setOfflineServerUrlInput] = useState<string>(() => getRemoteApiBaseUrl());
  const [offlinePasscodeInput, setOfflinePasscodeInput] = useState<string>('');
  const [offlineSetupNotice, setOfflineSetupNotice] = useState<string>('');
  const [showAdminPwd, setShowAdminPwd] = useState<boolean>(false);
  const [showOfflinePwd, setShowOfflinePwd] = useState<boolean>(false);
  const [isCheckingServerUrl, setIsCheckingServerUrl] = useState<boolean>(false);
  const [isSettingOfflinePasscode, setIsSettingOfflinePasscode] = useState<boolean>(false);
  const [hasSavedOfflinePasscode, setHasSavedOfflinePasscode] = useState<boolean>(() => api.hasLocalAdminPasscode());
  const [confirmResetOfflinePwd, setConfirmResetOfflinePwd] = useState<boolean>(false);
  const [showServerSetupGuide, setShowServerSetupGuide] = useState<boolean>(false);
  const [showServerUrlBox, setShowServerUrlBox] = useState<boolean>(false);
  const [showOwnerConfig, setShowOwnerConfig] = useState<boolean>(false);
  const [copiedApiConfigJson, setCopiedApiConfigJson] = useState<boolean>(false);
  const lockTapTimestampsRef = useRef<number[]>([]);

  // Users list & filters
  const [users, setUsers] = useState<User[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'banned'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(false);

  // 360 User Inspector Modal
  const [selectedUserAudit, setSelectedUserAudit] = useState<{
    user: User;
    sponsor: any;
    referralsCount: number;
    approvedReferralsCount: number;
  } | null>(null);
  const [inspectModalOpen, setInspectModalOpen] = useState<boolean>(false);
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(false);

  // Screenshot viewer modal
  const [viewScreenshotUrl, setViewScreenshotUrl] = useState<string | null>(null);

  // Admin CMS Settings Tab (Default: Google-Form-style permanent Responses inbox)
  const [adminActiveTab, setAdminActiveTab] = useState<
    'responses' | 'users' | 'sheets' | 'audit_logs' | 'settings' | 'broadcast' | 'iois_monitor'
  >('responses');

  // Permanent Google-Form-Style Responses & Real-Time Creator Alerts State
  const [formResponses, setFormResponses] = useState<FormResponseRecord[]>([]);
  const [unreadResponsesCount, setUnreadResponsesCount] = useState<number>(0);
  const [isLoadingResponses, setIsLoadingResponses] = useState<boolean>(false);
  const [alertChannels, setAlertChannels] = useState<{
    telegramConfigured: boolean;
    webhookConfigured: boolean;
  }>({ telegramConfigured: false, webhookConfigured: false });
  const [adminWsConnected, setAdminWsConnected] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('emo_admin_sound_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      localStorage.setItem('emo_admin_sound_enabled', soundEnabled ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  // Firebase Cloud Firestore live cross-device database state (private to Admin Panel)
  const [fbAdminUser, setFbAdminUser] = useState<FirebaseAuthUser | null>(null);
  const [fbAuthReady, setFbAuthReady] = useState<boolean>(false);
  const [isConnectingCloud, setIsConnectingCloud] = useState<boolean>(false);
  const [cloudSyncError, setCloudSyncError] = useState<string>('');
  const [cloudQuotaExceeded, setCloudQuotaExceeded] = useState<boolean>(false);
  const [cloudInboxCount, setCloudInboxCount] = useState<number>(0);
  const [cloudMembersCount, setCloudMembersCount] = useState<number>(0);
  const [isBackfillingCloud, setIsBackfillingCloud] = useState<boolean>(false);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<string>('');
  const cloudInboxExtrasRef = useRef<Map<string, CloudInboxDoc>>(new Map());
  const cloudInitialQueuedRef = useRef<boolean>(false);

  // Automatic Incoming Registration Form Modal Queue (ON by default!)
  const [autoOpenNewForms, setAutoOpenNewForms] = useState<boolean>(() => {
    try {
      return localStorage.getItem('emo_admin_auto_open_forms_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const autoOpenNewFormsRef = useRef<boolean>(autoOpenNewForms);
  useEffect(() => {
    autoOpenNewFormsRef.current = autoOpenNewForms;
    try {
      localStorage.setItem('emo_admin_auto_open_forms_v1', autoOpenNewForms ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [autoOpenNewForms]);

  const [incomingFormQueue, setIncomingFormQueue] = useState<CloudInboxDoc[]>([]);
  const [incomingFormIndex, setIncomingFormIndex] = useState<number>(0);
  const [inlineFormRejectOpen, setInlineFormRejectOpen] = useState<boolean>(false);
  const [inlineFormRejectReason, setInlineFormRejectReason] = useState<string>('');
  const [isProcessingFormAction, setIsProcessingFormAction] = useState<boolean>(false);
  const autoOpenedIdsRef = useRef<Set<string>>(new Set());

  const enqueueAutoOpenForms = (recs: Array<FormResponseRecord | CloudInboxDoc>, forceOpen = false) => {
    if (!forceOpen && !autoOpenNewFormsRef.current) return;
    const fresh: CloudInboxDoc[] = [];
    for (const r of recs) {
      if (!r?.responseId) continue;
      if (!forceOpen && autoOpenedIdsRef.current.has(r.responseId)) continue;
      autoOpenedIdsRef.current.add(r.responseId);
      const extra = cloudInboxExtrasRef.current.get(r.responseId);
      fresh.push(extra ? { ...r, ...extra } : (r as CloudInboxDoc));
    }
    if (fresh.length === 0) return;
    setIncomingFormQueue((prev) => {
      const existingIds = new Set(prev.map((x) => x.responseId));
      const additions = fresh.filter((x) => !existingIds.has(x.responseId));
      if (additions.length === 0) {
        if (forceOpen) {
          const idx = prev.findIndex((x) => x.responseId === fresh[0].responseId);
          if (idx >= 0) setIncomingFormIndex(idx);
        }
        return prev;
      }
      const combined = forceOpen ? [...additions, ...prev] : [...prev, ...additions];
      if (forceOpen) setIncomingFormIndex(0);
      return combined;
    });
    setInlineFormRejectOpen(false);
    setInlineFormRejectReason('');
  };

  // Observe Firebase Google Admin auth state silently
  useEffect(() => {
    const unsub = subscribeAuthState((u) => {
      setFbAdminUser(u);
      setFbAuthReady(true);
    });
    return () => unsub();
  }, []);

  const isCloudAdminConnected = fbAuthReady && isVerifiedAdminAuthUser(fbAdminUser);

  // Live bounded Firestore listeners (ONLY when Admin Panel is open, unlocked, and Google-verified)
  useEffect(() => {
    if (!isOpen || !isAuthenticated || !isCloudAdminConnected) {
      cloudInitialQueuedRef.current = false;
      return;
    }
    setCloudSyncError('');
    setCloudQuotaExceeded(false);

    const unsubInbox = subscribeAdminRegistrationInbox(
      (items, newlyAdded) => {
        setCloudInboxCount(items.length);
        items.forEach((item) => {
          cloudInboxExtrasRef.current.set(item.responseId, item);
        });

        const derivedUsers = items.map(cloudInboxDocToUser);
        setFormResponses((prev) => {
          const merged = mergeFormResponseLists(prev, items);
          setUnreadResponsesCount(merged.filter((r) => !r.seenByAdmin).length);
          return merged;
        });
        setUsers((prev) => mergeAdminUserLists(prev, derivedUsers));
        api.mergeCloudRecordsLocally(derivedUsers, items);

        setLastSyncedAt(
          new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          })
        );

        // Live brand-new registrations arriving from ANY device right now -> chime + auto-open modal!
        if (newlyAdded.length > 0) {
          const unseenFresh = newlyAdded.filter(
            (r) => !knownResponseIdsRef.current.has(r.responseId) && !r.seenByAdmin
          );
          newlyAdded.forEach((r) => knownResponseIdsRef.current.add(r.responseId));
          if (unseenFresh.length > 0) {
            triggerCreatorAlertForResponse(unseenFresh[0]);
            if (unseenFresh.length > 1) {
              enqueueAutoOpenForms(unseenFresh.slice(1));
            }
          }
        } else if (!cloudInitialQueuedRef.current) {
          cloudInitialQueuedRef.current = true;
          items.forEach((r) => knownResponseIdsRef.current.add(r.responseId));
          hasSeededKnownResponsesRef.current = true;
          // Auto-open any unseen pending registration forms submitted while Admin was away!
          const unseenPending = items.filter(
            (r) => !r.seenByAdmin && r.verificationStatus === 'pending'
          );
          if (unseenPending.length > 0) {
            enqueueAutoOpenForms(unseenPending.slice(0, 15));
          }
        }
      },
      (errMessage, quotaExceeded) => {
        setCloudSyncError(errMessage);
        if (quotaExceeded) setCloudQuotaExceeded(true);
      }
    );

    const unsubMembers = subscribeAdminMembers(
      (cloudMembers) => {
        setCloudMembersCount(cloudMembers.length);
        setUsers((prev) => mergeAdminUserLists(prev, cloudMembers));
        api.mergeCloudRecordsLocally(cloudMembers, []);
      },
      (errMessage, quotaExceeded) => {
        setCloudSyncError(errMessage);
        if (quotaExceeded) setCloudQuotaExceeded(true);
      }
    );

    return () => {
      unsubInbox();
      unsubMembers();
    };
  }, [isOpen, isAuthenticated, isCloudAdminConnected]);

  const handleConnectAdminCloud = async () => {
    setIsConnectingCloud(true);
    setCloudSyncError('');
    setCloudSyncNotice('');
    try {
      const res = await signInAdminWithGoogle();
      if (res.success) {
        setCloudSyncNotice(
          `✅ लाइव क्लाउड डेटाबेस (${ADMIN_BOOTSTRAP_EMAIL}) जुड़ गया! अब किसी भी डिवाइस से आया नया फॉर्म तुरंत खुलेगा।`
        );
      } else {
        setCloudSyncError(res.message || 'Google Admin लॉगिन पूरा नहीं हुआ।');
      }
    } finally {
      setIsConnectingCloud(false);
    }
  };

  const handleDisconnectAdminCloud = async () => {
    await signOutAdminGoogle();
    setCloudInboxCount(0);
    setCloudMembersCount(0);
    setCloudSyncNotice('Google क्लाउड सेशन लॉगआउट हो गया।');
  };

  const handleBackfillUsersToCloud = async () => {
    if (!isCloudAdminConnected) return;
    setIsBackfillingCloud(true);
    setCloudSyncNotice('');
    try {
      const res = await adminBackfillUsersToCloud(users);
      setCloudSyncNotice(
        `✅ क्लाउड बैकअप पूर्ण: ${res.synced} नए सदस्य अपलोड, ${res.skipped} पहले से सुरक्षित${
          res.failed > 0 ? `, ${res.failed} विफल` : ''
        }।`
      );
    } finally {
      setIsBackfillingCloud(false);
    }
  };

  const [liveAlertBanner, setLiveAlertBanner] = useState<{
    responseId: string;
    name: string;
    memberId: string;
    planAmount: number;
    submissionType: string;
    submittedAt: string;
  } | null>(null);
  const [focusResponseId, setFocusResponseId] = useState<string | null>(null);
  const [isSendingTestAlert, setIsSendingTestAlert] = useState<boolean>(false);
  const [testAlertFeedback, setTestAlertFeedback] = useState<string>('');
  const knownResponseIdsRef = useRef<Set<string>>(new Set());
  const hasSeededKnownResponsesRef = useRef<boolean>(false);

  const [settingsForm, setSettingsForm] = useState<SystemSettings>(systemSettings);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [settingsSuccess, setSettingsSuccess] = useState<string>('');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditFilterType, setAuditFilterType] = useState<'all' | 'registration' | 'login' | 'failed_incomplete' | 'verification' | 'sync_retry'>('all');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [isLoadingAuditLogs, setIsLoadingAuditLogs] = useState<boolean>(false);

  // Built-in Live Sheet Filter & Export Message
  const [sheetStatusFilter, setSheetStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [sheetsMsg, setSheetsMsg] = useState<string>('');

  // 7-Photo Home Popup Slider CMS helpers
  const sliderFileInputRef = useRef<HTMLInputElement | null>(null);
  const [sliderUrlInput, setSliderUrlInput] = useState<string>('');
  const [sliderCaptionInput, setSliderCaptionInput] = useState<string>('');
  const [sliderLinkInput, setSliderLinkInput] = useState<string>('');

  // Stealth IOIS CHAT & HELP Monitor + Contact Us Inquiries
  const [ioisMonitorData, setIoisMonitorData] = useState<{
    dmConversations: Array<{ pairKey: string; userA: any; userB: any; messages: DirectMessage[]; lastTimestamp: string }>;
    groups: Array<SocialGroup & { messages: GroupMessage[] }>;
    posts: SocialPost[];
    totalDmsCount: number;
    totalGroupsCount: number;
  } | null>(null);
  const [contactInquiries, setContactInquiries] = useState<ContactInquiry[]>([]);
  const [isLoadingMonitor, setIsLoadingMonitor] = useState<boolean>(false);
  const [ioisMonitorSubTab, setIoisMonitorSubTab] = useState<'dms' | 'groups' | 'posts' | 'contacts'>('dms');
  const [selectedDmPairKey, setSelectedDmPairKey] = useState<string | null>(null);
  const [selectedMonitorGroupId, setSelectedMonitorGroupId] = useState<string | null>(null);

  // JSON Backup, Cross-Site Sync Code & Server Connection Status
  const [isSyncingBackup, setIsSyncingBackup] = useState<boolean>(false);
  const [backupMsg, setBackupMsg] = useState<string>('');
  const [backupErr, setBackupErr] = useState<string>('');
  const backupJsonInputRef = useRef<HTMLInputElement | null>(null);
  const [backendStatus, setBackendStatus] = useState<{
    checked: boolean;
    connected: boolean;
    mode: 'live_server' | 'static_local_only';
    apiBase: string;
    isStaticHost: boolean;
    serverUsersCount?: number;
    responsesCount?: number;
    unreadResponsesCount?: number;
    telegramConfigured?: boolean;
    webhookConfigured?: boolean;
    hostLabel?: string;
  }>({ checked: false, connected: false, mode: 'static_local_only', apiBase: '', isStaticHost: false });
  const [remoteApiUrlInput, setRemoteApiUrlInput] = useState<string>(() => getRemoteApiBaseUrl());
  const [syncModalMode, setSyncModalMode] = useState<null | 'export' | 'import'>(null);
  const [syncCodeText, setSyncCodeText] = useState<string>('');
  const [isImportingSyncCode, setIsImportingSyncCode] = useState<boolean>(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [isAutoSyncing, setIsAutoSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [mobileSyncBarOpen, setMobileSyncBarOpen] = useState<boolean>(false);
  const syncInFlightRef = useRef<boolean>(false);

  const defaultLeaderProfiles = {
    founder: {
      name: 'विकास कुमार (Vikas Kumar)',
      role: 'संस्थापक एवं मुख्य कार्यकारी (Founder & CEO)',
      bio: 'डिजिटल नेटवर्किंग, फिनटेक समाधान एवं कम्यूनिटी बिल्डिंग में 5+ वर्षों का अनुभव।',
      contact: 'newuserhelpline@gmail.com',
      dp: './emoneyo-logo.png',
    },
    support: {
      name: 'EmoneyO ऑपरेशंस व सपोर्ट टीम',
      role: '24x7 वेरिफिकेशन व तकनीकी सुरक्षा डेस्क',
      bio: 'सदस्यों के पेमेंट स्क्रीनशॉट की पुष्टि, सिंगल-डिवाइस सुरक्षा तथा IOIS CHAT & HELP का निर्वहन।',
      contact: '@NEWUSERHELPLINE (Telegram)',
      dp: './emoneyo-logo.png',
    },
  };

  const founderDpInputRef = useRef<HTMLInputElement | null>(null);
  const supportDpInputRef = useRef<HTMLInputElement | null>(null);
  const founderDpUrlInputRef = useRef<HTMLInputElement | null>(null);
  const supportDpUrlInputRef = useRef<HTMLInputElement | null>(null);
  const [adminToast, setAdminToast] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const showAdminToast = (type: 'error' | 'success', text: string) => {
    setAdminToast({ type, text });
    setTimeout(() => {
      setAdminToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    setSettingsForm(systemSettings);
  }, [systemSettings]);

  const handleSliderPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if ((settingsForm.homeSliderPhotos || []).length >= 7) {
      showAdminToast('error', 'अधिकतम 7 स्लाइडर फोटो ही जोड़े जा सकते हैं।');
      return;
    }
    try {
      const dataUrl = await readFileAsCompressedDataUrl(file, {
        maxDim: 1100,
        quality: 0.8,
        maxChars: 300000,
      });
      const newSlide: HomeSliderPhoto = {
        id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        imageUrl: dataUrl,
        caption: sliderCaptionInput.trim() || undefined,
        linkUrl: sliderLinkInput.trim() || undefined,
      };
      setSettingsForm((prev) => ({
        ...prev,
        homeSliderPhotos: [...(prev.homeSliderPhotos || []), newSlide].slice(0, 7),
      }));
      setSliderCaptionInput('');
      setSliderLinkInput('');
    } catch {
      showAdminToast('error', 'स्लाइडर फोटो पढ़ने में समस्या आई।');
    }
    e.target.value = '';
  };

  const handleAddSliderUrl = () => {
    const cleanUrl = sliderUrlInput.trim();
    if (!cleanUrl) return;
    if ((settingsForm.homeSliderPhotos || []).length >= 7) {
      showAdminToast('error', 'अधिकतम 7 स्लाइडर फोटो ही जोड़े जा सकते हैं।');
      return;
    }
    const newSlide: HomeSliderPhoto = {
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      imageUrl: cleanUrl,
      caption: sliderCaptionInput.trim() || undefined,
      linkUrl: sliderLinkInput.trim() || undefined,
    };
    setSettingsForm((prev) => ({
      ...prev,
      homeSliderPhotos: [...(prev.homeSliderPhotos || []), newSlide].slice(0, 7),
    }));
    setSliderUrlInput('');
    setSliderCaptionInput('');
    setSliderLinkInput('');
  };

  const handleRemoveSliderPhoto = (id: string) => {
    setSettingsForm((prev) => ({
      ...prev,
      homeSliderPhotos: (prev.homeSliderPhotos || []).filter((p) => p.id !== id),
    }));
  };

  const fetchIoisMonitorData = async () => {
    setIsLoadingMonitor(true);
    try {
      const [monRes, cntRes] = await Promise.all([
        api.getAdminIoisMonitor(),
        api.getAdminContacts(),
      ]);
      if (monRes?.success) {
        setIoisMonitorData({
          dmConversations: monRes.dmConversations || [],
          groups: monRes.groups || [],
          posts: monRes.posts || [],
          totalDmsCount: monRes.totalDmsCount || 0,
          totalGroupsCount: monRes.totalGroupsCount || 0,
        });
      }
      if (cntRes?.success) {
        setContactInquiries(cntRes.inquiries || []);
      }
    } catch (err) {
      console.error('Error loading IOIS stealth monitor:', err);
    } finally {
      setIsLoadingMonitor(false);
    }
  };

  const handleFounderDpFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsCompressedDataUrl(file, { maxDim: 600, quality: 0.8, maxChars: 180000 });
      setSettingsForm((prev) => ({
        ...prev,
        leaderProfiles: {
          founder: {
            ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
            dp: dataUrl,
          },
          support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
        },
      }));
    } catch {
      showAdminToast('error', 'फोटो अपलोड में समस्या आई।');
    }
  };

  const handleSupportDpFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsCompressedDataUrl(file, { maxDim: 600, quality: 0.8, maxChars: 180000 });
      setSettingsForm((prev) => ({
        ...prev,
        leaderProfiles: {
          founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
          support: {
            ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
            dp: dataUrl,
          },
        },
      }));
    } catch {
      showAdminToast('error', 'फोटो अपलोड में समस्या आई।');
    }
  };

  // Admin 2-Way Messenger & Unread Badges
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([]);
  const [adminTotalUnread, setAdminTotalUnread] = useState<number>(0);
  const [selectedChatUser, setSelectedChatUser] = useState<User | null>(null);
  const [chatSearchQuery, setChatSearchQuery] = useState<string>('');
  const [targetMemberId, setTargetMemberId] = useState<string>('');
  const [broadcastText, setBroadcastText] = useState<string>('');
  const [broadcastLink, setBroadcastLink] = useState<string>('');
  const [adminChatImage, setAdminChatImage] = useState<string>('');
  const [adminChatVideo, setAdminChatVideo] = useState<string>('');
  const [showAdminLinkInput, setShowAdminLinkInput] = useState<boolean>(false);
  const [isSendingMsg, setIsSendingMsg] = useState<boolean>(false);
  const [msgSuccess, setMsgSuccess] = useState<string>('');
  const adminChatImageRef = useRef<HTMLInputElement | null>(null);
  const adminChatVideoRef = useRef<HTMLInputElement | null>(null);
  const [zoomedChatImage, setZoomedChatImage] = useState<string | null>(null);

  // Admin Direct Password Reset inside 360 Audit
  const [adminResetPasswordInput, setAdminResetPasswordInput] = useState<string>('');
  const [adminResetSuccess, setAdminResetSuccess] = useState<string>('');
  const [isAdminResettingPwd, setIsAdminResettingPwd] = useState<boolean>(false);

  // Rejection & Ban modals
  const [rejectingUser, setRejectingUser] = useState<User | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [banningUser, setBanningUser] = useState<User | null>(null);
  const [banReason, setBanReason] = useState<string>('');
  const [isProcessingBan, setIsProcessingBan] = useState<boolean>(false);

  // Fetch all messages for unread count & thread conversations
  const fetchAllMessages = async () => {
    try {
      const res = await api.getAllMessages();
      if (res.success && res.messages) {
        setAllMessages(res.messages);
        const unreadCount = res.messages.filter((m: ChatMessage) => m.sender === 'user' && !m.read).length;
        setAdminTotalUnread(unreadCount);
      }
    } catch (err) {
      console.error('Error fetching admin messages:', err);
    }
  };

  const fetchAuditLogsData = async (silent = false) => {
    if (!silent) setIsLoadingAuditLogs(true);
    try {
      const res = await api.getAuditLogs();
      if (res?.success && Array.isArray(res.auditLogs)) {
        setAuditLogs(res.auditLogs);
      }
    } catch (err) {
      console.error('Error fetching audit logs:', err);
    } finally {
      if (!silent) setIsLoadingAuditLogs(false);
    }
  };

  const handleDownloadMembersCsv = () => {
    const headers = [
      'Row',
      'Member ID',
      'Username',
      'Name',
      'Phone',
      'Email',
      'Sponsor ID',
      'Sponsor Name',
      'Plan',
      'Amount (INR)',
      'UPI / Payment Address',
      'UTR / Transaction ID',
      'Verification Status',
      'Rejection Reason',
      'Registration Date',
      'Device',
    ];
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvRows = [
      headers.map(escapeCsv).join(','),
      ...users.map((u, idx) =>
        [
          idx + 1,
          u.memberId,
          u.username ? `@${u.username}` : '',
          u.name,
          u.phone,
          u.email,
          u.sponsorId,
          u.sponsorName,
          u.planName,
          u.planAmount,
          u.paymentAddress,
          u.utrNumber || '',
          u.verificationStatus,
          u.rejectionReason || '',
          u.registrationDate,
          u.activeDevices?.[0]?.deviceName || 'Web Browser',
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emoneyo-live-members-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setSheetsMsg(`✅ कुल ${users.length} सदस्यों की लाइव Excel/CSV शीट डाउनलोड हो गई!`);
  };

  const triggerCreatorAlertForResponse = (rec: FormResponseRecord) => {
    if (soundEnabledRef.current) {
      playNewResponseChime();
    }
    const typeLabel =
      rec.submissionType === 'sponsor_join'
        ? 'स्पॉन्सर जॉइन'
        : rec.submissionType === 'payment_utr'
        ? 'पेमेंट UTR अपडेट'
        : 'नया रजिस्ट्रेशन';
    showBrowserNotification(
      `EmoneyO • ${typeLabel}`,
      `${rec.name} (${rec.memberId}) — ₹${rec.planAmount} · ${rec.phone}`,
      rec.responseId
    );
    setLiveAlertBanner({
      responseId: rec.responseId,
      name: rec.name,
      memberId: rec.memberId,
      planAmount: rec.planAmount,
      submissionType: typeLabel,
      submittedAt: rec.submittedAt,
    });
    // Automatically pop open the complete filled registration form in Admin Panel!
    enqueueAutoOpenForms([rec]);
  };

  const fetchAdminResponses = async (silent = false, allowAlert = false, autoOpenUnseen = false) => {
    if (!silent) setIsLoadingResponses(true);
    try {
      const res = await api.getAdminResponses();
      if (res?.unauthorized) {
        setIsAuthenticated(false);
        setLoginError('एडमिन सेशन समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
        return;
      }
      if (res?.success) {
        const list = res.responses || [];
        if (hasSeededKnownResponsesRef.current && allowAlert) {
          const brandNewList = list.filter(
            (r) => !knownResponseIdsRef.current.has(r.responseId) && !r.seenByAdmin
          );
          if (brandNewList.length > 0) {
            triggerCreatorAlertForResponse(brandNewList[0]);
            if (brandNewList.length > 1) {
              enqueueAutoOpenForms(brandNewList.slice(1));
            }
          }
        } else if (autoOpenUnseen) {
          const unseenPending = list.filter(
            (r) => !r.seenByAdmin && r.verificationStatus === 'pending'
          );
          if (unseenPending.length > 0) {
            enqueueAutoOpenForms(unseenPending.slice(0, 15));
          }
        }
        list.forEach((r) => knownResponseIdsRef.current.add(r.responseId));
        hasSeededKnownResponsesRef.current = true;
        setFormResponses((prev) => {
          const merged = mergeFormResponseLists(prev, list);
          setUnreadResponsesCount(merged.filter((r) => !r.seenByAdmin).length);
          return merged;
        });
        setAlertChannels(res.alertChannels);
      }
    } catch {
      // ignore transient error
    } finally {
      if (!silent) setIsLoadingResponses(false);
    }
  };

  const handleMarkResponseSeen = async (responseId: string) => {
    setFormResponses((prev) => {
      const next = prev.map((r) =>
        r.responseId === responseId
          ? { ...r, seenByAdmin: true, seenAt: r.seenAt || new Date().toISOString() }
          : r
      );
      setUnreadResponsesCount(next.filter((r) => !r.seenByAdmin).length);
      return next;
    });
    void adminMarkResponseSeenInCloud(responseId);
    await api.markResponsesSeen({ responseId }).catch(() => {});
    if (liveAlertBanner?.responseId === responseId) {
      setLiveAlertBanner(null);
    }
  };

  const handleMarkAllResponsesSeen = async () => {
    const nowIso = new Date().toISOString();
    const unseenIds = formResponses
      .filter((r) => !r.seenByAdmin)
      .map((r) => r.responseId)
      .slice(0, 40);
    setFormResponses((prev) =>
      prev.map((r) => ({ ...r, seenByAdmin: true, seenAt: r.seenAt || nowIso }))
    );
    setUnreadResponsesCount(0);
    setLiveAlertBanner(null);
    setIncomingFormQueue([]);
    setIncomingFormIndex(0);
    await api.markResponsesSeen({ markAll: true }).catch(() => {});
    if (isVerifiedAdminAuthUser()) {
      for (const rid of unseenIds) {
        void adminMarkResponseSeenInCloud(rid);
      }
    }
  };

  const handleSendTestAlert = async () => {
    setIsSendingTestAlert(true);
    setTestAlertFeedback('');
    if (soundEnabledRef.current) {
      playNewResponseChime();
    }
    showBrowserNotification(
      'EmoneyO • टेस्ट अलर्ट सफल',
      'लाइव एडमिन रिस्पॉन्स अलर्ट ध्वनि व नोटिफिकेशन काम कर रहे हैं।',
      'emoneyo-test-alert'
    );
    try {
      const res = await api.sendTestAdminAlert();
      if (res?.success) {
        const parts = ['WebSocket लाइव अलर्ट सक्रिय'];
        if (res.telegramConfigured) {
          parts.push(res.telegramSent ? 'Telegram मैसेज भेजा गया' : 'Telegram भेजने में त्रुटि');
        }
        if (res.webhookConfigured) {
          parts.push(res.webhookSent ? 'Webhook भेजा गया' : 'Webhook भेजने में त्रुटि');
        }
        setTestAlertFeedback(`टेस्ट अलर्ट सफल: ${parts.join(' · ')}`);
      } else {
        setTestAlertFeedback(
          res?.message || 'लोकल ध्वनि टेस्ट चला — लाइव सर्वर टेस्ट हेतु बैकएंड जोड़ें।'
        );
      }
    } finally {
      setIsSendingTestAlert(false);
    }
  };

  const handleSaveRemoteApiFromResponses = async (url: string) => {
    const saved = setRemoteApiBaseUrl(url);
    setRemoteApiUrlInput(saved);
    await refreshConnectionStatus();
    await fetchAdminUsers(true);
    await fetchAdminResponses(true, false);
    showAdminToast(
      'success',
      saved
        ? `सेंट्रल सर्वर URL अपडेट हुआ: ${saved}`
        : 'कस्टम सर्वर URL हटाया गया (डिफ़ॉल्ट होस्ट सक्रिय)।'
    );
  };

  // Unified non-overlapping live sync across all Admin Panel sections
  const runLiveAdminSync = async (silent = true, allowAlert = true, forceMonitor = false) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setIsAutoSyncing(true);
    try {
      await Promise.allSettled([
        fetchAdminResponses(silent, allowAlert),
        fetchAdminUsers(silent),
        fetchAllMessages(),
        fetchAuditLogsData(true),
        refreshConnectionStatus(),
        ...(forceMonitor || adminActiveTab === 'iois_monitor' ? [fetchIoisMonitorData()] : []),
      ]);
      const now = new Date();
      setLastSyncedAt(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    } finally {
      syncInFlightRef.current = false;
      setIsAutoSyncing(false);
    }
  };

  // Dedicated Real-Time Admin WebSocket with automatic exponential-backoff reconnect + keepalive ping
  useEffect(() => {
    if (!isOpen || !isAuthenticated) {
      setAdminWsConnected(false);
      return;
    }
    const wsUrl = resolveWebSocketUrl();
    const token = api.getAdminToken();
    if (!wsUrl || !token) {
      setAdminWsConnected(false);
      return;
    }

    let cancelled = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let attempt = 0;

    const cleanupSocket = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      if (ws) {
        try {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onclose = null;
          ws.onerror = null;
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer) return;
      const delay = Math.min(2000 * Math.pow(2, attempt), 15000);
      attempt = Math.min(attempt + 1, 5);
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const connect = () => {
      if (cancelled) return;
      const latestToken = api.getAdminToken();
      if (!latestToken) {
        setAdminWsConnected(false);
        return;
      }
      cleanupSocket();
      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
          attempt = 0;
          ws?.send(JSON.stringify({ type: 'admin_auth', token: latestToken }));
          pingTimer = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              try {
                ws.send(JSON.stringify({ type: 'ping' }));
              } catch {
                // ignore
              }
            }
          }, 25000);
        };
        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            if (parsed?.type === 'admin_auth_ack') {
              setAdminWsConnected(true);
              if (typeof parsed.unreadCount === 'number') {
                setUnreadResponsesCount(parsed.unreadCount);
              }
            } else if (parsed?.type === 'new_form_response' && parsed.response) {
              const incoming = parsed.response as FormResponseRecord;
              const isFresh = !knownResponseIdsRef.current.has(incoming.responseId);
              knownResponseIdsRef.current.add(incoming.responseId);
              hasSeededKnownResponsesRef.current = true;
              setFormResponses((prev) => {
                const rest = prev.filter((r) => r.responseId !== incoming.responseId);
                return [incoming, ...rest];
              });
              if (typeof parsed.unreadCount === 'number') {
                setUnreadResponsesCount(parsed.unreadCount);
              } else if (isFresh && !incoming.seenByAdmin) {
                setUnreadResponsesCount((c) => c + 1);
              }
              if (isFresh) {
                triggerCreatorAlertForResponse(incoming);
              }
              void fetchAdminUsers(true);
              void fetchAuditLogsData(true);
              setLastSyncedAt(
                new Date().toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                })
              );
            } else if (parsed?.type === 'admin_sync') {
              if (parsed.reason === 'chat') {
                void fetchAllMessages();
              } else if (parsed.reason === 'contact') {
                void fetchIoisMonitorData();
              } else if (parsed.reason === 'user_verified') {
                void fetchAdminUsers(true);
                void fetchAdminResponses(true, false);
                void fetchAuditLogsData(true);
              } else if (parsed.reason === 'settings') {
                void api.getSettings().then((res) => {
                  if (res?.success && res.settings) onUpdateSettings(res.settings);
                });
              }
              setLastSyncedAt(
                new Date().toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                })
              );
            } else if (parsed?.type === 'test_alert') {
              setTestAlertFeedback(
                parsed.message || 'लाइव एडमिन अलर्ट चैनल सक्रिय है (WebSocket connected)!'
              );
            }
          } catch {
            // ignore malformed packet
          }
        };
        ws.onclose = () => {
          setAdminWsConnected(false);
          scheduleReconnect();
        };
        ws.onerror = () => {
          setAdminWsConnected(false);
        };
      } catch {
        setAdminWsConnected(false);
        scheduleReconnect();
      }
    };

    const handleOnlineReconnect = () => {
      if (!cancelled) {
        attempt = 0;
        connect();
      }
    };

    connect();
    window.addEventListener('online', handleOnlineReconnect);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnlineReconnect);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      setAdminWsConnected(false);
      cleanupSocket();
    };
  }, [isOpen, isAuthenticated, backendStatus.apiBase]);

  // Continuous live auto-refresh + instant sync on tab focus, visibility return & network reconnect
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;

    void runLiveAdminSync(true, false);

    const unsubscribeSync = subscribeCrossTabSync((reason) => {
      if (reason === 'responses' || reason === 'storage') {
        void fetchAdminResponses(true, true);
      }
      if (reason === 'users' || reason === 'storage') {
        void fetchAdminUsers(true);
      }
      if (reason === 'audit' || reason === 'storage') {
        void fetchAuditLogsData(true);
      }
      if (reason === 'messages' || reason === 'storage') {
        void fetchAllMessages();
      }
    });

    const handleInstantSync = () => {
      if (document.visibilityState === 'visible') {
        void runLiveAdminSync(true, true);
      }
    };
    const handleOnline = () => {
      void runLiveAdminSync(true, true);
    };

    document.addEventListener('visibilitychange', handleInstantSync);
    window.addEventListener('focus', handleInstantSync);
    window.addEventListener('online', handleOnline);

    const pollMs = adminWsConnected ? 12000 : 5000;
    const interval = autoSyncEnabled
      ? setInterval(() => {
          if (document.visibilityState === 'visible') {
            void runLiveAdminSync(true, true);
          }
        }, pollMs)
      : null;

    return () => {
      unsubscribeSync();
      document.removeEventListener('visibilitychange', handleInstantSync);
      window.removeEventListener('focus', handleInstantSync);
      window.removeEventListener('online', handleOnline);
      if (interval) clearInterval(interval);
    };
  }, [isOpen, isAuthenticated, selectedChatUser, adminActiveTab, autoSyncEnabled, adminWsConnected]);

  const refreshConnectionStatus = async () => {
    const status = await api.checkServerConnection();
    setBackendStatus({ checked: true, ...status });
    setAlertChannels({
      telegramConfigured: Boolean(status.telegramConfigured),
      webhookConfigured: Boolean(status.webhookConfigured),
    });
  };

  // Download full platform JSON backup
  const handleDownloadJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'EmoneyO',
      sourceHost: typeof window !== 'undefined' ? window.location.origin : '',
      users,
      formResponses,
      settings: settingsForm,
      messages: allMessages,
      directMessages: ioisMonitorData?.dmConversations?.flatMap((c) => c.messages) || [],
      contactInquiries,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emoneyo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg(
      `✅ ${users.length} यूज़र्स, ${formResponses.length} रिस्पॉन्स व ${auditLogs.length} ऑडिट लॉग्स का JSON बैकअप डाउनलोड हो गया!`
    );
  };

  const handleOpenCopySyncCode = async () => {
    setBackupErr('');
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'EmoneyO',
      sourceHost: typeof window !== 'undefined' ? window.location.origin : '',
      users,
      formResponses: formResponses.map((r) => ({ ...r, paymentScreenshot: undefined })),
      settings: settingsForm,
      messages: allMessages,
      auditLogs,
    };
    try {
      const jsonStr = JSON.stringify(payload);
      const bytes = new TextEncoder().encode(jsonStr);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) {
        bin += String.fromCharCode(bytes[i]);
      }
      const token = `EMO-SYNC-V1:${btoa(bin)}`;
      setSyncCodeText(token);
      setSyncModalMode('export');
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(token).catch(() => {});
        setBackupMsg(`✅ ${users.length} यूज़र्स का सिंक कोड तैयार व कॉपी किया गया — दूसरे प्लेटफॉर्म पर 'सिंक कोड पेस्ट' करें!`);
      }
    } catch {
      const rawJson = JSON.stringify(payload);
      setSyncCodeText(rawJson);
      setSyncModalMode('export');
    }
  };

  const handleImportSyncCode = async () => {
    const raw = syncCodeText.trim();
    if (!raw) {
      setBackupErr('कृपया पहले सिंक कोड या JSON टेक्स्ट पेस्ट करें।');
      return;
    }
    setIsImportingSyncCode(true);
    setBackupErr('');
    try {
      let jsonStr = raw;
      if (raw.startsWith('EMO-SYNC-V1:')) {
        const b64 = raw.slice('EMO-SYNC-V1:'.length).trim();
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        jsonStr = new TextDecoder().decode(bytes);
      }
      const parsed = JSON.parse(jsonStr);
      const importedUsers: User[] = Array.isArray(parsed?.users)
        ? parsed.users
        : Array.isArray(parsed)
        ? parsed
        : [];
      const mergeRes = await api.cloudMerge({
        users: importedUsers,
        formResponses: Array.isArray(parsed?.formResponses) ? parsed.formResponses : undefined,
        messages: Array.isArray(parsed?.messages) ? parsed.messages : undefined,
        directMessages: Array.isArray(parsed?.directMessages) ? parsed.directMessages : undefined,
        contactInquiries: Array.isArray(parsed?.contactInquiries) ? parsed.contactInquiries : undefined,
        auditLogs: Array.isArray(parsed?.auditLogs) ? parsed.auditLogs : undefined,
        settings: parsed?.settings || null,
      });
      if (mergeRes.users) setUsers(mergeRes.users);
      await fetchAdminUsers(true);
      await fetchAdminResponses(true, false);
      await fetchAuditLogsData(true);
      setSyncModalMode(null);
      setSyncCodeText('');
      setBackupMsg(
        `✅ सिंक कोड मर्ज सफल! नए जुड़े: ${mergeRes.addedUsers || 0}, अपडेट: ${mergeRes.updatedUsers || 0}, कुल सदस्य: ${mergeRes.totalUsers || users.length}`
      );
    } catch {
      setBackupErr('अमान्य सिंक कोड। कृपया दूसरे प्लेटफॉर्म से कॉपी किया गया पूरा EMO-SYNC-V1 कोड पेस्ट करें।');
    } finally {
      setIsImportingSyncCode(false);
    }
  };

  // Upload & non-destructively restore JSON backup
  const handleUploadJsonBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setIsSyncingBackup(true);
        setBackupErr('');
        const parsed = JSON.parse(reader.result as string);
        const importedUsers: User[] = Array.isArray(parsed?.users)
          ? parsed.users
          : Array.isArray(parsed)
          ? parsed
          : [];
        const mergeRes = await api.cloudMerge({
          users: importedUsers,
          formResponses: Array.isArray(parsed?.formResponses) ? parsed.formResponses : undefined,
          messages: Array.isArray(parsed?.messages) ? parsed.messages : undefined,
          directMessages: Array.isArray(parsed?.directMessages) ? parsed.directMessages : undefined,
          contactInquiries: Array.isArray(parsed?.contactInquiries) ? parsed.contactInquiries : undefined,
          auditLogs: Array.isArray(parsed?.auditLogs) ? parsed.auditLogs : undefined,
          settings: parsed?.settings || null,
        });
        if (mergeRes.users) setUsers(mergeRes.users);
        await fetchAdminResponses(true, false);
        await fetchAuditLogsData(true);
        setBackupMsg(
          `✅ बैकअप रीस्टोर सफल! नए जोड़े गए: ${mergeRes.addedUsers || 0}, कुल यूज़र्स: ${mergeRes.totalUsers || users.length}`
        );
      } catch {
        setBackupErr('अमान्य JSON बैकअप फ़ाइल। कृपया सही बैकअप फ़ाइल चुनें।');
      } finally {
        setIsSyncingBackup(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const completeAdminUnlock = async () => {
    setIsAuthenticated(true);
    setAdminPasswordInput('');
    setNeedsOfflineSetup(false);
    setShowOwnerConfig(false);
    setShowServerUrlBox(false);
    setOfflinePasscodeInput('');
    setOfflineSetupNotice('');
    // First auto-merge any locally cached registrations non-destructively
    const localCached = api.getCachedLocalUsers();
    if (localCached.length > 0) {
      await api.cloudMerge({ users: localCached }).catch(() => {});
    }
    await fetchAdminUsers();
    await fetchAdminResponses(false, false, true);
    await fetchAllMessages();
    await fetchAuditLogsData();
    await refreshConnectionStatus();
  };

  // Handle Admin Password Verification
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setOfflineSetupNotice('');
    setIsVerifyingPassword(true);

    try {
      const data = await api.adminLogin(adminPasswordInput);
      if (data.success) {
        await completeAdminUnlock();
      } else {
        setNeedsOfflineSetup(Boolean(data.needsOfflineSetup));
        // Strict security: Never expose password in error; show server/rate-limit message verbatim
        setLoginError(data.message || 'गलत पासवर्ड! कृपया सही एडमिन सुरक्षा पासवर्ड दर्ज करें।');
      }
    } catch {
      setLoginError('सर्वर से संपर्क करने में समस्या आई।');
    } finally {
      setIsVerifyingPassword(false);
    }
  };

  // Private owner trigger: 5 quick taps on Lock icon opens hidden server/passcode drawer (never advertised publicly)
  const handleSecretLockTap = () => {
    const now = Date.now();
    const recent = lockTapTimestampsRef.current.filter((t) => now - t < 4000);
    recent.push(now);
    lockTapTimestampsRef.current = recent;
    if (recent.length >= 5) {
      lockTapTimestampsRef.current = [];
      setShowOwnerConfig((prev) => !prev);
      setLoginError('');
    }
  };

  // Check backend connectivity silently when Admin Panel opens (never expose backend state publicly)
  useEffect(() => {
    if (!isOpen) {
      setShowOwnerConfig(false);
      setShowServerSetupGuide(false);
      setConfirmResetOfflinePwd(false);
      lockTapTimestampsRef.current = [];
      return;
    }
    if (isAuthenticated) return;
    let active = true;
    const savedLocal = api.hasLocalAdminPasscode();
    setHasSavedOfflinePasscode(savedLocal);
    setConfirmResetOfflinePwd(false);
    setOfflineServerUrlInput(getRemoteApiBaseUrl());

    // Optional private query flag (?control_config=1) for owner setup — stripped immediately from URL bar
    try {
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.get('control_config') === '1') {
        setShowOwnerConfig(true);
        currentUrl.searchParams.delete('control_config');
        window.history.replaceState({}, '', currentUrl.toString());
      }
    } catch {
      // ignore URL parsing errors
    }

    api.checkServerConnection().then((status) => {
      if (!active) return;
      setBackendStatus({ checked: true, ...status });
      if (!status.connected && !savedLocal) {
        setNeedsOfflineSetup(true);
      } else if (status.connected) {
        setNeedsOfflineSetup(false);
      }
    }).catch(() => {
      if (!active) return;
      setBackendStatus((prev) => ({ ...prev, checked: true, connected: false }));
      if (!savedLocal) setNeedsOfflineSetup(true);
    });
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated]);

  const handleSaveOfflineServerUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setOfflineSetupNotice('');
    setLoginError('');
    const saved = setRemoteApiBaseUrl(offlineServerUrlInput);
    setOfflineServerUrlInput(saved);
    setRemoteApiUrlInput(saved);
    if (!saved) {
      setLoginError('कृपया सही लाइव सर्वर URL दर्ज करें (जैसे: https://emoneyo-api.onrender.com)।');
      return;
    }
    setIsCheckingServerUrl(true);
    try {
      const status = await api.checkServerConnection();
      setBackendStatus({ checked: true, ...status });
      if (status.connected) {
        setNeedsOfflineSetup(false);
        setShowServerUrlBox(false);
        setOfflineSetupNotice('✅ लाइव बैकएंड सर्वर जुड़ गया! अब ऊपर अपना एडमिन पासवर्ड दर्ज करके लॉगिन करें।');
      } else {
        setOfflineSetupNotice(
          'URL सेव हो गया है, लेकिन अभी सर्वर से जवाब नहीं मिला (यदि Render Free server सो रहा हो तो 30 सेकंड बाद फिर "सेव व जांचें" दबाएं)। तब तक नीचे ऑफ़लाइन पासकोड से तुरंत खोल सकते हैं।'
        );
      }
    } finally {
      setIsCheckingServerUrl(false);
    }
  };

  const handleCreateOfflinePasscode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setOfflineSetupNotice('');
    setLoginError('');
    if (offlinePasscodeInput.trim().length < 6) {
      setLoginError('ऑफ़लाइन पासकोड कम से कम 6 अक्षरों का होना चाहिए।');
      return;
    }
    setIsSettingOfflinePasscode(true);
    try {
      const res = await api.setLocalAdminPasscode(offlinePasscodeInput);
      if (!res.success) {
        setLoginError(res.message || 'पासकोड कम से कम 6 अक्षरों का होना चाहिए।');
        return;
      }
      setHasSavedOfflinePasscode(true);
      const loginRes = await api.adminLogin(offlinePasscodeInput);
      if (loginRes.success) {
        await completeAdminUnlock();
      } else {
        setLoginError(loginRes.message || 'ऑफ़लाइन पासकोड सेट करने में समस्या आई।');
      }
    } catch {
      setLoginError('ब्राउज़र में पासकोड सेव करते समय समस्या आई। कृपया Private/Incognito मोड के बाहर प्रयास करें।');
    } finally {
      setIsSettingOfflinePasscode(false);
    }
  };

  const handleResetLocalOfflinePasscode = () => {
    api.clearLocalAdminPasscode();
    setHasSavedOfflinePasscode(false);
    setNeedsOfflineSetup(true);
    setConfirmResetOfflinePwd(false);
    setAdminPasswordInput('');
    setOfflinePasscodeInput('');
    setLoginError('');
    setOfflineSetupNotice('पुराना ऑफ़लाइन पासकोड हटा दिया गया है। अब नीचे अपना नया 6+ अक्षरों का पासकोड सेट करें।');
  };

  // Fetch Users (with auto local-cache & missing-snapshot non-destructive merge)
  const fetchAdminUsers = async (silent = false) => {
    if (!silent) setIsLoadingUsers(true);
    try {
      const cached = api.getCachedLocalUsers();
      const cachedIds = new Set(cached.map((u) => u.memberId.trim().toUpperCase()));
      const missingIncompleteSnapshots = api
        .getIncompleteRegistrations()
        .map((r) => r.user)
        .filter((u): u is User => Boolean(u && u.memberId && !cachedIds.has(u.memberId.trim().toUpperCase())));
      const combinedLocal = [...cached, ...missingIncompleteSnapshots];
      if (combinedLocal.length > 0) {
        await api.cloudMerge({ users: combinedLocal }).catch(() => {});
      }

      const data = await api.getAdminUsers();
      if (data?.unauthorized) {
        setIsAuthenticated(false);
        setLoginError('एडमिन सेशन समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
        return;
      }
      const currentUsers: User[] = data.success && data.users ? data.users : [];
      if (currentUsers.length > 0) {
        // Non-destructive union merge across Express + Cloud Firestore + local cache so zero members are missed
        setUsers((prev) => mergeAdminUserLists(prev, currentUsers));
      }
    } catch (err) {
      console.error('Error fetching admin users:', err);
    } finally {
      if (!silent) setIsLoadingUsers(false);
    }
  };

  // Approve or Reject User (self-healing if user was cached locally and wasn't yet on container disk)
  const handleVerifyUser = async (memberId: string, action: 'approve' | 'reject', reason?: string) => {
    try {
      let data = await api.verifyUser(memberId, action, reason);
      if (!data?.success) {
        const targetUser = users.find((u) => u.memberId.toUpperCase() === memberId.toUpperCase());
        if (targetUser) {
          await api.cloudMerge({ users: [targetUser] }).catch(() => {});
          data = await api.verifyUser(memberId, action, reason);
        }
      }
      if (data?.success && data.user) {
        const matchingResponseIds = formResponses
          .filter((r) => r.memberId.toUpperCase() === memberId.toUpperCase())
          .map((r) => r.responseId);
        void adminPersistDecisionToCloud(data.user, matchingResponseIds);

        setUsers((prev) => mergeAdminUserLists(prev, [data.user]));
        setFormResponses((prev) => {
          const next = prev.map((r) =>
            r.memberId.toUpperCase() === memberId.toUpperCase()
              ? {
                  ...r,
                  verificationStatus: data.user.verificationStatus,
                  rejectionReason:
                    data.user.verificationStatus === 'rejected'
                      ? data.user.rejectionReason
                      : undefined,
                  seenByAdmin: true,
                  seenAt: r.seenAt || new Date().toISOString(),
                }
              : r
          );
          setUnreadResponsesCount(next.filter((r) => !r.seenByAdmin).length);
          return next;
        });
        setIncomingFormQueue((prev) => {
          const filtered = prev.filter((r) => r.memberId.toUpperCase() !== memberId.toUpperCase());
          setIncomingFormIndex((idx) => Math.max(0, Math.min(idx, filtered.length - 1)));
          return filtered;
        });
        if (selectedUserAudit && selectedUserAudit.user.memberId.toUpperCase() === memberId.toUpperCase()) {
          setSelectedUserAudit((prev) => (prev ? { ...prev, user: data.user } : null));
        }
        fetchAuditLogsData(true);
        setRejectingUser(null);
        setRejectReason('');
        setInlineFormRejectOpen(false);
        setInlineFormRejectReason('');
        showAdminToast(
          'success',
          action === 'approve'
            ? `${data.user.name} (${data.user.memberId}) को सत्यापित (Approve) कर दिया गया।`
            : `${data.user.name} (${data.user.memberId}) को अस्वीकृत (Reject) किया गया।`
        );
      } else {
        showAdminToast('error', data?.message || 'स्टेटस अपडेट करने में समस्या आई।');
      }
    } catch {
      showAdminToast('error', 'स्टेटस अपडेट करने में समस्या आई।');
    }
  };

  // Ban or Unban Member (revokes session immediately via live WebSocket + persists to Cloud Firestore)
  const handleBanUser = async (memberId: string, banned: boolean, reason?: string) => {
    if (memberId.trim().toUpperCase() === 'EMO10ADMIN01') {
      showAdminToast('error', 'मुख्य एडमिन अकाउंट को बैन नहीं किया जा सकता।');
      return;
    }
    setIsProcessingBan(true);
    try {
      let data = await api.banUser(memberId, banned, reason);
      if (!data?.success) {
        const targetUser = users.find((u) => u.memberId.toUpperCase() === memberId.toUpperCase());
        if (targetUser) {
          await api.cloudMerge({ users: [targetUser] }).catch(() => {});
          data = await api.banUser(memberId, banned, reason);
        }
      }
      if (data?.success && data.user) {
        const matchingResponseIds = formResponses
          .filter((r) => r.memberId.toUpperCase() === memberId.toUpperCase())
          .map((r) => r.responseId);
        void adminPersistDecisionToCloud(data.user, matchingResponseIds);

        setUsers((prev) => mergeAdminUserLists(prev, [data.user!]));
        if (banned) {
          setIncomingFormQueue((prev) => {
            const filtered = prev.filter((r) => r.memberId.toUpperCase() !== memberId.toUpperCase());
            setIncomingFormIndex((idx) => Math.max(0, Math.min(idx, filtered.length - 1)));
            return filtered;
          });
        }
        if (selectedUserAudit && selectedUserAudit.user.memberId.toUpperCase() === memberId.toUpperCase()) {
          setSelectedUserAudit((prev) => (prev ? { ...prev, user: data.user! } : null));
        }
        fetchAuditLogsData(true);
        setBanningUser(null);
        setBanReason('');
        showAdminToast(
          'success',
          data.message ||
            (banned
              ? `${data.user.name} (${data.user.memberId}) को बैन कर दिया गया।`
              : `${data.user.name} (${data.user.memberId}) को अनबैन कर दिया गया।`)
        );
      } else {
        showAdminToast('error', data?.message || 'बैन स्टेटस अपडेट करने में समस्या आई।');
      }
    } catch {
      showAdminToast('error', 'बैन स्टेटस अपडेट करने में समस्या आई।');
    } finally {
      setIsProcessingBan(false);
    }
  };

  // Open 360 User Audit
  const handleOpen360Audit = async (memberId: string) => {
    setIsLoadingAudit(true);
    setInspectModalOpen(true);
    try {
      const data = await api.getUserAudit(memberId);
      if (data.success) {
        setSelectedUserAudit(data);
      }
    } catch (err) {
      console.error('Error fetching audit:', err);
    } finally {
      setIsLoadingAudit(false);
    }
  };

  // Save System Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setSettingsSuccess('');
    try {
      const data = await api.updateSettings(settingsForm);
      if (data.success && data.settings) {
        onUpdateSettings(data.settings);
        setSettingsSuccess('सभी सेटिंग्स सफलतापूर्वक अपडेट हो गईं!');
        setTimeout(() => setSettingsSuccess(''), 2500);
      }
    } catch {
      showAdminToast('error', 'सेटिंग्स सहेजने में समस्या आई।');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Handle Chat Selection for Admin
  const handleSelectChatUser = async (u: User) => {
    setSelectedChatUser(u);
    setTargetMemberId(u.memberId);
    try {
      await api.markChatRead(u.memberId, 'admin');
      fetchAllMessages();
    } catch (e) {
      console.error('Error marking read:', e);
    }
  };

  const handleAdminImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAdminChatImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleAdminVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAdminChatVideo(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Send Direct Message from Admin to User
  const handleSendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveTarget = selectedChatUser ? selectedChatUser.memberId : targetMemberId.trim().toUpperCase();
    if (!effectiveTarget || (!broadcastText.trim() && !adminChatImage && !adminChatVideo && !broadcastLink.trim())) return;

    setIsSendingMsg(true);
    setMsgSuccess('');
    try {
      const data = await api.sendChat({
        memberId: effectiveTarget,
        sender: 'admin',
        text: broadcastText.trim() || (adminChatImage ? '📷 फोटो भेजी गई' : adminChatVideo ? '🎥 वीडियो भेजा गया' : '🔗 लिंक साझा किया'),
        imageUrl: adminChatImage || undefined,
        videoUrl: adminChatVideo || undefined,
        linkUrl: broadcastLink.trim() || undefined,
      });
      if (data.success) {
        setMsgSuccess(`संदेश सदस्य ${effectiveTarget} के डैशबोर्ड पर सफलतापूर्वक भेजा गया!`);
        setBroadcastText('');
        setBroadcastLink('');
        setAdminChatImage('');
        setAdminChatVideo('');
        setShowAdminLinkInput(false);
        fetchAllMessages();
        setTimeout(() => setMsgSuccess(''), 3000);
      }
    } catch {
      showAdminToast('error', 'संदेश भेजने में त्रुटि आई।');
    } finally {
      setIsSendingMsg(false);
    }
  };

  // Admin Direct Password Reset
  const handleAdminResetPassword = async (memberId: string) => {
    if (!adminResetPasswordInput || adminResetPasswordInput.length < 6) {
      showAdminToast('error', 'कृपया न्यूनतम 6 अक्षरों का नया पासवर्ड दर्ज करें।');
      return;
    }
    setIsAdminResettingPwd(true);
    setAdminResetSuccess('');
    try {
      const res = await api.resetPassword({
        mode: 'security_question',
        identifier: memberId,
        securityAnswer: selectedUserAudit?.user.securityAnswer || 'delhi',
        newPassword: adminResetPasswordInput.trim(),
      });
      if (res.success) {
        setAdminResetSuccess('पासवर्ड सफलतापूर्वक अपडेट कर दिया गया!');
        setAdminResetPasswordInput('');
        setTimeout(() => setAdminResetSuccess(''), 3000);
      } else {
        showAdminToast('error', res.message || 'पासवर्ड रीसेट असफल रहा।');
      }
    } catch {
      showAdminToast('error', 'पासवर्ड रीसेट करने में समस्या आई।');
    } finally {
      setIsAdminResettingPwd(false);
    }
  };

  // Filtered Users List (includes Banned filter + @username search)
  const filteredUsers = users.filter((u) => {
    const matchesStatus =
      filterStatus === 'all'
        ? true
        : filterStatus === 'banned'
        ? Boolean(u.isBanned)
        : u.verificationStatus === filterStatus && !u.isBanned;
    const q = searchQuery.toLowerCase().trim().replace(/^@/, '');
    const matchesSearch =
      !q ||
      u.memberId.toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      u.phone.includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.sponsorId.toLowerCase().includes(q) ||
      (u.utrNumber || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-3 md:p-4 bg-slate-950/88">
      <div className="bg-white text-slate-900 rounded-none sm:rounded-3xl shadow-2xl max-w-6xl w-full h-[100dvh] sm:h-auto sm:max-h-[93dvh] overflow-hidden flex flex-col border-0 sm:border sm:border-slate-300 animate-in fade-in">
        {/* Admin Header (Compact & crisp on 320px-420px phones) */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-3 sm:px-5 py-2.5 sm:py-3.5 text-white flex items-center justify-between gap-2 shrink-0 border-b border-white/10">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <EmoLogo variant="badge" size={32} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="font-black text-sm sm:text-lg leading-tight text-white flex items-center gap-1.5 min-w-0">
                  <span className="rainbow-text shrink-0">EmoneyO</span>
                  <span className="truncate">कंट्रोल पैनल</span>
                </h2>
                <span className="hidden sm:inline-flex bg-red-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                  MASTER CONTROL
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-300 font-medium truncate">
                सदस्य सत्यापन, ऑटो लाइव सिंक व संपूर्ण नियंत्रण
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="एडमिन पैनल बंद करें"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {adminToast && (
          <div
            className={`px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 shrink-0 border-b ${
              adminToast.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {adminToast.text}
            </span>
            <button
              type="button"
              onClick={() => setAdminToast(null)}
              className="p-0.5 rounded hover:bg-black/5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Not Logged In View - Strictly Private Password-Only Login (Zero Public Sync/Backend Exposure) */}
        {!isAuthenticated ? (
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:p-8 flex flex-col">
            <div className="max-w-sm mx-auto w-full my-auto text-center">
              <button
                type="button"
                onClick={handleSecretLockTap}
                tabIndex={-1}
                aria-label="Admin Security Lock"
                className="w-12 h-12 sm:w-14 sm:h-14 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-blue-700 shadow-inner cursor-default focus:outline-hidden"
              >
                <Lock className="w-6 h-6 sm:w-7 sm:h-7" />
              </button>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 flex items-center justify-center gap-1.5 flex-wrap">
                <span className="rainbow-text">EmoneyO</span>
                <span>कंट्रोल पैनल लॉगिन</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-5 font-medium">
                केवल अधिकृत एडमिन के लिए सुरक्षित प्रवेश।
              </p>

              {loginError && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2 text-rose-700 text-xs font-bold text-left">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="safe-wrap">{loginError}</span>
                </div>
              )}

              {showOwnerConfig && offlineSetupNotice && (
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 text-xs font-semibold text-left safe-wrap">
                  {offlineSetupNotice}
                </div>
              )}

              {/* Primary Clean Password Form (always shown uniformly to public visitors) */}
              <form onSubmit={handleAdminLogin} className="space-y-3.5 text-left">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    एडमिन सुरक्षा पासवर्ड
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPwd ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={adminPasswordInput}
                      onChange={(e) => setAdminPasswordInput(e.target.value)}
                      className="w-full px-4 py-3 pr-11 rounded-xl border border-slate-300 text-sm font-semibold tracking-wider focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPwd((v) => !v)}
                      aria-label={showAdminPwd ? 'पासवर्ड छुपाएं' : 'पासवर्ड दिखाएं'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
                    >
                      {showAdminPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isVerifyingPassword}
                  className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-blue-500/25 active:scale-95 transition-all disabled:opacity-50"
                >
                  {isVerifyingPassword ? 'जांच की जा रही है...' : 'एडमिन लॉगिन करें'}
                </button>
              </form>

              {/* Hidden Owner-Only Configuration Drawer (Never rendered publicly unless triggered) */}
              {showOwnerConfig && (
                <div className="mt-5 pt-4 border-t border-slate-200 space-y-3.5 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5 text-blue-600" />
                      <span>Owner Server Config</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOwnerConfig(false)}
                      className="text-[11px] font-bold text-slate-400 hover:text-slate-700"
                    >
                      बंद करें
                    </button>
                  </div>

                  {/* Link Live Multi-Device Backend API */}
                  <form
                    onSubmit={handleSaveOfflineServerUrl}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <label className="block text-[11px] font-bold text-slate-800">
                      लाइव API सर्वर URL (HTTPS)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        inputMode="url"
                        placeholder="https://your-api-host.onrender.com"
                        value={offlineServerUrlInput}
                        onChange={(e) => setOfflineServerUrlInput(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                      />
                      <button
                        type="submit"
                        disabled={isCheckingServerUrl}
                        className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-xl whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {isCheckingServerUrl && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                        <span>{isCheckingServerUrl ? 'जांच...' : 'कनेक्ट करें'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Device-Only Passcode Option when backend is temporarily unreachable */}
                  {!backendStatus.connected && (needsOfflineSetup || !hasSavedOfflinePasscode || showServerUrlBox) && !hasSavedOfflinePasscode && (
                    <form
                      onSubmit={handleCreateOfflinePasscode}
                      className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2"
                    >
                      <label className="block text-[11px] font-bold text-emerald-950">
                        इस डिवाइस के लिए नया पासकोड (6+ अक्षर)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1 min-w-0">
                          <input
                            type={showOfflinePwd ? 'text' : 'password'}
                            minLength={6}
                            required
                            autoComplete="new-password"
                            placeholder="नया पासकोड"
                            value={offlinePasscodeInput}
                            onChange={(e) => setOfflinePasscodeInput(e.target.value)}
                            className="w-full px-3 py-2 pr-9 rounded-xl border border-emerald-300 bg-white text-xs font-semibold tracking-wider focus:ring-2 focus:ring-emerald-600 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => setShowOfflinePwd((v) => !v)}
                            aria-label={showOfflinePwd ? 'छुपाएं' : 'दिखाएं'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                          >
                            {showOfflinePwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <button
                          type="submit"
                          disabled={isSettingOfflinePasscode}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {isSettingOfflinePasscode ? 'खुल रहा...' : 'सेट करें'}
                        </button>
                      </div>
                    </form>
                  )}

                  {!backendStatus.connected && hasSavedOfflinePasscode && (
                    <div className="flex items-center justify-end text-[11px]">
                      {!confirmResetOfflinePwd ? (
                        <button
                          type="button"
                          onClick={() => setConfirmResetOfflinePwd(true)}
                          className="font-semibold text-slate-500 hover:text-rose-600"
                        >
                          डिवाइस पासकोड रीसेट करें
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleResetLocalOfflinePasscode}
                            className="font-black text-rose-600 hover:underline"
                          >
                            कन्फर्म रीसेट
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetOfflinePwd(false)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            रद्द
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Authenticated Admin Dashboard */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Live Incoming Response Alert Banner */}
            {liveAlertBanner && (
              <div className="bg-blue-600 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 border-b border-blue-700 animate-in fade-in duration-200">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <BellRing className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="font-bold truncate tabular-nums">
                    नया रिस्पॉन्स ({liveAlertBanner.submissionType}): {liveAlertBanner.name} ·{' '}
                    <span className="font-mono">{liveAlertBanner.memberId}</span> · ₹
                    {liveAlertBanner.planAmount}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const matched = formResponses.find(
                        (r) => r.responseId === liveAlertBanner.responseId
                      );
                      if (matched) {
                        enqueueAutoOpenForms([matched], true);
                      } else {
                        setAdminActiveTab('responses');
                        setFocusResponseId(liveAlertBanner.responseId);
                      }
                      setLiveAlertBanner(null);
                    }}
                    className="px-3 py-1 rounded-lg bg-white text-blue-700 hover:bg-blue-50 text-xs font-extrabold whitespace-nowrap shrink-0"
                  >
                    पूरा फॉर्म खोलें
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveAlertBanner(null)}
                    className="p-1 rounded hover:bg-white/15 text-white shrink-0"
                    title="बंद करें"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Private Cross-Device Cloud Database (Firebase Firestore) Bar — Strictly Admin-Only */}
            <div className="bg-slate-900 text-white px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0 flex-wrap text-[11px] sm:text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-extrabold whitespace-nowrap ${
                    isCloudAdminConnected
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  {isCloudAdminConnected ? 'Cloud DB Live' : 'Cloud DB कनेक्ट करें'}
                </span>
                {isCloudAdminConnected ? (
                  <span className="text-slate-300 font-medium tabular-nums truncate">
                    {cloudMembersCount} सदस्य · {cloudInboxCount} फॉर्म (हर डिवाइस से ऑटो-सिंक चालू)
                  </span>
                ) : (
                  <span className="text-slate-300 font-medium">
                    किसी भी डिवाइस के यूज़र फॉर्म सीधे इस एडमिन पैनल में अपने-आप खोलने के लिए Google Admin जोड़ें
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoOpenNewForms((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors whitespace-nowrap ${
                    autoOpenNewForms
                      ? 'bg-blue-600 text-white border-blue-400 hover:bg-blue-500'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                  title="नया यूज़र रजिस्ट्रेशन आते ही उसका पूरा फॉर्म अपने-आप पॉपअप में खोलें"
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>Auto-Open Form: {autoOpenNewForms ? 'ON' : 'OFF'}</span>
                </button>

                {formResponses.some((r) => !r.seenByAdmin && r.verificationStatus === 'pending') && (
                  <button
                    type="button"
                    onClick={() => {
                      const pendingUnseen = formResponses.filter(
                        (r) => !r.seenByAdmin && r.verificationStatus === 'pending'
                      );
                      enqueueAutoOpenForms(pendingUnseen.slice(0, 15), true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-rose-600 hover:bg-rose-500 text-white whitespace-nowrap tabular-nums"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      नए फॉर्म खोलें (
                      {
                        formResponses.filter(
                          (r) => !r.seenByAdmin && r.verificationStatus === 'pending'
                        ).length
                      }
                      )
                    </span>
                  </button>
                )}

                {!isCloudAdminConnected ? (
                  <button
                    type="button"
                    disabled={isConnectingCloud}
                    onClick={() => void handleConnectAdminCloud()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-extrabold bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 whitespace-nowrap shadow-xs"
                  >
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isConnectingCloud
                        ? 'जुड़ रहा है...'
                        : `Google Admin से जोड़ें (${ADMIN_BOOTSTRAP_EMAIL})`}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isBackfillingCloud || users.length === 0}
                      onClick={() => void handleBackfillUsersToCloud()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 border border-slate-700 whitespace-nowrap"
                      title="मौजूदा लोकल/सर्वर सदस्यों को स्थायी Firestore क्लाउड में सुरक्षित करें"
                    >
                      <Upload className="w-3 h-3 shrink-0" />
                      <span>{isBackfillingCloud ? 'अपलोड...' : 'डेटा क्लाउड पर भेजें'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDisconnectAdminCloud()}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white border border-slate-700 transition-colors"
                      title={`Google क्लाउड डिस्कनेक्ट करें (${fbAdminUser?.email || ''})`}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {(cloudSyncError || cloudSyncNotice || cloudQuotaExceeded) && (
              <div
                className={`px-3 sm:px-4 py-1.5 text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2 border-b shrink-0 ${
                  cloudQuotaExceeded || cloudSyncError
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                <span className="min-w-0 break-words">
                  {cloudQuotaExceeded
                    ? 'Firestore फ़्री टियर दैनिक कोटा पूरा हो गया है। लाइव सिंक जारी रखने के लिए डेटाबेस प्लान अपग्रेड करें।'
                    : cloudSyncError || cloudSyncNotice}
                  {cloudQuotaExceeded && FIREBASE_PROJECT_ID && (
                    <a
                      href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIREBASE_DATABASE_ID}/data?openUpgradeDialog=true`}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-2 underline font-extrabold text-rose-900"
                    >
                      Firebase Console में अपग्रेड करें
                    </a>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCloudSyncError('');
                    setCloudSyncNotice('');
                  }}
                  className="p-0.5 rounded hover:bg-black/10 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Admin Tabs Ribbon + Pinned Auto-Sync / Refresh Controls */}
            <div className="bg-slate-100 border-b border-slate-200 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 shrink-0 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none min-w-0 flex-1 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAdminActiveTab('responses');
                    void fetchAdminResponses(true, false);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 tabular-nums transition-all ${
                    adminActiveTab === 'responses'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <Inbox className="w-3.5 h-3.5 shrink-0" />
                  <span>रिस्पॉन्स ({formResponses.length})</span>
                  {unreadResponsesCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black leading-none">
                      {unreadResponsesCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setAdminActiveTab('users')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 tabular-nums transition-all ${
                    adminActiveTab === 'users'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>सदस्य ({users.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminActiveTab('sheets');
                    void fetchAdminUsers(true);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 tabular-nums transition-all ${
                    adminActiveTab === 'sheets'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>शीट ({users.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminActiveTab('audit_logs');
                    void fetchAuditLogsData();
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 tabular-nums transition-all ${
                    adminActiveTab === 'audit_logs'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5 shrink-0" />
                  <span>ऑडिट ({auditLogs.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminActiveTab('settings')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                    adminActiveTab === 'settings'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>CMS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminActiveTab('broadcast')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                    adminActiveTab === 'broadcast'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>चैट</span>
                  {adminTotalUnread > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black leading-none">
                      {adminTotalUnread}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminActiveTab('iois_monitor');
                    void fetchIoisMonitorData();
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                    adminActiveTab === 'iois_monitor'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>IOIS</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 pl-1 border-l border-slate-200">
                <button
                  type="button"
                  onClick={() => setAutoSyncEnabled((v) => !v)}
                  title={autoSyncEnabled ? 'ऑटो लाइव सिंक चालू है (बंद करने हेतु दबाएं)' : 'ऑटो लाइव सिंक बंद है (चालू करने हेतु दबाएं)'}
                  className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-black border whitespace-nowrap transition-all ${
                    autoSyncEnabled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-white text-slate-500 border-slate-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      autoSyncEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                  <span>{autoSyncEnabled ? 'AUTO LIVE' : 'AUTO OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void runLiveAdminSync(false, false, adminActiveTab === 'iois_monitor')}
                  title="अभी सभी डेटा सिंक करें"
                  className="p-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 shrink-0 active:scale-95"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAutoSyncing ? 'animate-spin text-blue-600' : ''}`} />
                </button>
              </div>
            </div>

            {/* Compact Collapsible Connection & Backup Bar (saves vertical space on phones) */}
            <div className="bg-slate-900 text-white px-3 sm:px-4 py-1.5 sm:py-2 border-b border-slate-800 shrink-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  {backendStatus.connected ? (
                    <Server className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  )}
                  <p className="text-[11px] leading-tight truncate">
                    {backendStatus.connected ? (
                      <span className="font-bold text-emerald-300">
                        लाइव API सक्रिय{adminWsConnected ? ' · Realtime' : ''}
                      </span>
                    ) : (
                      <span className="font-bold text-amber-300">
                        लोकल मोड (बैकएंड जोड़ें)
                      </span>
                    )}
                    {lastSyncedAt && (
                      <span className="text-slate-400 ml-1.5 font-mono text-[10px]">
                        · {lastSyncedAt}
                      </span>
                    )}
                  </p>
                </div>

                {/* Mobile toggle for backup/sync buttons */}
                <button
                  type="button"
                  onClick={() => setMobileSyncBarOpen((v) => !v)}
                  className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white border border-white/15 shrink-0"
                >
                  <span>बैकअप / सिंक</span>
                  {mobileSyncBarOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>

                {/* Desktop inline sync buttons */}
                <div className="hidden md:flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpenCopySyncCode}
                    className="px-2.5 py-1 bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-bold text-[11px] rounded-lg flex items-center gap-1 border border-amber-400/40"
                  >
                    <Copy className="w-3 h-3 text-amber-300" />
                    <span>सिंक कॉपी</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBackupErr('');
                      setSyncCodeText('');
                      setSyncModalMode('import');
                    }}
                    className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-bold text-[11px] rounded-lg flex items-center gap-1 border border-emerald-400/40"
                  >
                    <ClipboardPaste className="w-3 h-3 text-emerald-300" />
                    <span>सिंक पेस्ट</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJsonBackup}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 border border-white/15"
                  >
                    <Download className="w-3 h-3 text-cyan-300" />
                    <span>JSON बैकअप</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => backupJsonInputRef.current?.click()}
                    disabled={isSyncingBackup}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 border border-white/15 disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3 text-amber-300" />
                    <span>{isSyncingBackup ? 'रीस्टोर...' : 'रीस्टोर'}</span>
                  </button>
                </div>
              </div>

              {/* Expanded mobile sync/backup drawer */}
              {mobileSyncBarOpen && (
                <div className="md:hidden grid grid-cols-2 gap-1.5 pt-1.5 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handleOpenCopySyncCode}
                    className="px-2.5 py-1.5 bg-amber-400/20 text-amber-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 border border-amber-400/40"
                  >
                    <Copy className="w-3 h-3 text-amber-300" />
                    <span>सिंक कॉपी</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBackupErr('');
                      setSyncCodeText('');
                      setSyncModalMode('import');
                    }}
                    className="px-2.5 py-1.5 bg-emerald-500/20 text-emerald-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 border border-emerald-400/40"
                  >
                    <ClipboardPaste className="w-3 h-3 text-emerald-300" />
                    <span>सिंक पेस्ट</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJsonBackup}
                    className="px-2.5 py-1.5 bg-white/10 text-white font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 border border-white/15"
                  >
                    <Download className="w-3 h-3 text-cyan-300" />
                    <span>JSON बैकअप</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => backupJsonInputRef.current?.click()}
                    disabled={isSyncingBackup}
                    className="px-2.5 py-1.5 bg-white/10 text-white font-bold text-[11px] rounded-lg flex items-center justify-center gap-1 border border-white/15 disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3 text-amber-300" />
                    <span>{isSyncingBackup ? 'रीस्टोर...' : 'रीस्टोर'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSyncEnabled((v) => !v)}
                    className={`col-span-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1.5 ${
                      autoSyncEnabled
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                        : 'bg-white/10 text-slate-300 border-white/15'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        autoSyncEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                      }`}
                    />
                    <span>ऑटो-रिफ्रेश सिंक: {autoSyncEnabled ? 'चालू (ON)' : 'बंद (OFF)'}</span>
                  </button>
                </div>
              )}

              <input
                ref={backupJsonInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleUploadJsonBackup}
              />

              {backupMsg && (
                <p className="text-[11px] font-bold text-emerald-300">{backupMsg}</p>
              )}
              {backupErr && (
                <p className="text-[11px] font-bold text-rose-300">{backupErr}</p>
              )}
            </div>

            {/* TAB 0 (DEFAULT): GOOGLE-FORM-STYLE PERMANENT RESPONSES INBOX */}
            {adminActiveTab === 'responses' && (
              <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 bg-slate-50">
                <AdminResponsesView
                  responses={formResponses}
                  users={users}
                  unreadCount={unreadResponsesCount}
                  isLoading={isLoadingResponses}
                  serverStatus={backendStatus.checked ? backendStatus : null}
                  alertChannels={alertChannels}
                  wsConnected={adminWsConnected}
                  soundEnabled={soundEnabled}
                  onToggleSound={() => setSoundEnabled((v) => !v)}
                  onRefresh={() => {
                    void fetchAdminResponses(false, false);
                    void fetchAdminUsers(true);
                    void refreshConnectionStatus();
                  }}
                  onMarkSeen={(id) => void handleMarkResponseSeen(id)}
                  onMarkAllSeen={() => void handleMarkAllResponsesSeen()}
                  onSendTestAlert={handleSendTestAlert}
                  isSendingTestAlert={isSendingTestAlert}
                  testAlertFeedback={testAlertFeedback}
                  onApproveMember={(memberId) => void handleVerifyUser(memberId, 'approve')}
                  onRejectMember={(member) => {
                    const full = users.find(
                      (u) => u.memberId.toUpperCase() === member.memberId.toUpperCase()
                    );
                    setRejectingUser(
                      full ||
                        ({
                          memberId: member.memberId,
                          name: member.name,
                        } as User)
                    );
                  }}
                  onOpen360Audit={(memberId) => void handleOpen360Audit(memberId)}
                  onPreviewScreenshot={(src) => setViewScreenshotUrl(src)}
                  onSaveRemoteApiUrl={handleSaveRemoteApiFromResponses}
                  onOpenSyncCodeModal={() => {
                    setBackupErr('');
                    setSyncCodeText('');
                    setSyncModalMode('import');
                  }}
                  onCopyAllSyncCode={() => void handleOpenCopySyncCode()}
                  onExportJsonBackup={handleDownloadJsonBackup}
                  onTriggerJsonRestore={() => backupJsonInputRef.current?.click()}
                  focusResponseId={focusResponseId}
                  onClearFocusResponse={() => setFocusResponseId(null)}
                />
              </div>
            )}

            {/* TAB 1: USERS LIST & VERIFICATION (Responsive Mobile Cards + Desktop Table) */}
            {adminActiveTab === 'users' && (
              <div className="flex-1 flex flex-col p-2.5 sm:p-4 overflow-hidden bg-slate-50">
                {/* Search & Filter Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 mb-3 shrink-0">
                  {/* Status Filter Badges */}
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                    <button
                      type="button"
                      onClick={() => setFilterStatus('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                        filterStatus === 'all'
                          ? 'bg-slate-800 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      सभी ({users.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterStatus('pending')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1 ${
                        filterStatus === 'pending'
                          ? 'bg-amber-500 text-white'
                          : 'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      पेंडिंग ({users.filter((u) => u.verificationStatus === 'pending' && !u.isBanned).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterStatus('approved')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1 ${
                        filterStatus === 'approved'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      वेरिफाइड ({users.filter((u) => u.verificationStatus === 'approved' && !u.isBanned).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterStatus('rejected')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1 ${
                        filterStatus === 'rejected'
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100'
                      }`}
                    >
                      <XCircle className="w-3 h-3" />
                      रिजेक्टेड ({users.filter((u) => u.verificationStatus === 'rejected' && !u.isBanned).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterStatus('banned')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all flex items-center gap-1 ${
                        filterStatus === 'banned'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 border border-slate-300 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      <Ban className="w-3 h-3" />
                      बैन ({users.filter((u) => Boolean(u.isBanned)).length})
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="आईडी, नाम, फोन या UTR खोजें..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 sm:py-1.5 bg-white rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Users List Container */}
                <div className="flex-1 overflow-y-auto overflow-x-auto bg-white border border-slate-200 rounded-2xl">
                  {isLoadingUsers ? (
                    <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                      यूजर डेटा लोड हो रहा है...
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                      कोई यूजर नहीं मिला।
                    </div>
                  ) : (
                    <>
                    {/* Mobile-Optimized Card Stack (<768px) */}
                    <div className="md:hidden divide-y divide-slate-200">
                      {filteredUsers.map((u) => (
                        <div key={`m-${u.memberId}`} className="p-3.5 space-y-2.5 text-left">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center font-black text-slate-700 text-sm">
                                {u.profilePic ? (
                                  <img src={u.profilePic} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  u.name.charAt(0)
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-black text-sm text-slate-900 truncate">{u.name}</p>
                                <p className="font-mono text-[11px] text-blue-700 font-extrabold">{u.memberId}</p>
                                <p className="text-[11px] text-slate-600 font-medium">{u.phone}</p>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                  u.isBanned
                                    ? 'bg-slate-900 text-white'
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
                                  ? 'VERIFIED'
                                  : u.verificationStatus === 'rejected'
                                  ? 'REJECTED'
                                  : 'PENDING'}
                              </span>
                            </div>
                          </div>
                          {u.isBanned && u.banReason && (
                            <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1">
                              बैन कारण: {u.banReason}
                            </p>
                          )}

                          <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-2.5 border border-slate-100 text-[11px]">
                            <div className="min-w-0">
                              <span className="text-slate-500 block text-[10px] font-bold">प्लान / राशि</span>
                              <span className="font-black text-slate-900 tabular-nums">₹{u.planAmount}</span>
                              <span className="block text-[10px] text-slate-600 truncate">{u.planName}</span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-slate-500 block text-[10px] font-bold">स्पॉन्सर</span>
                              <span className="font-mono font-bold text-slate-900 block truncate">{u.sponsorId}</span>
                              <span className="block text-[10px] text-slate-600 truncate">{u.sponsorName}</span>
                            </div>
                            <div className="col-span-2 min-w-0 pt-1 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-mono text-[11px] font-semibold text-slate-800 break-all">
                                UPI: {u.paymentAddress} ({u.accountHolderType === 'parent' ? 'माता-पिता' : 'स्वयं'})
                              </span>
                              {u.utrNumber && (
                                <span className="font-mono text-[10px] font-black bg-indigo-50 text-indigo-800 border border-indigo-200 px-1.5 py-0.5 rounded">
                                  UTR: {u.utrNumber}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {u.paymentScreenshot ? (
                              <button
                                type="button"
                                onClick={() => setViewScreenshotUrl(u.paymentScreenshot!)}
                                className="px-2.5 py-2 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 flex items-center gap-1"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>स्क्रीनशॉट</span>
                              </button>
                            ) : (
                              <span className="text-[10.5px] text-rose-600 font-bold px-2">प्रूफ नहीं</span>
                            )}
                            {u.verificationStatus !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleVerifyUser(u.memberId, 'approve')}
                                className="flex-1 min-w-[82px] py-2 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] rounded-xl flex items-center justify-center gap-1 active:scale-95"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                            )}
                            {u.verificationStatus !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => setRejectingUser(u)}
                                className="flex-1 min-w-[78px] py-2 px-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] rounded-xl flex items-center justify-center gap-1 active:scale-95"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                            {u.memberId.toUpperCase() !== 'EMO10ADMIN01' && (
                              u.isBanned ? (
                                <button
                                  type="button"
                                  disabled={isProcessingBan}
                                  onClick={() => handleBanUser(u.memberId, false)}
                                  className="px-2.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[11px] rounded-xl flex items-center justify-center gap-1 active:scale-95 disabled:opacity-50"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Unban</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isProcessingBan}
                                  onClick={() => {
                                    setBanReason('');
                                    setBanningUser(u);
                                  }}
                                  className="px-2.5 py-2 bg-slate-700 hover:bg-slate-900 text-white font-black text-[11px] rounded-xl flex items-center justify-center gap-1 active:scale-95 disabled:opacity-50"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Ban</span>
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpen360Audit(u.memberId)}
                              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] rounded-xl active:scale-95"
                            >
                              360° ऑडिट
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table (>=768px) */}
                    <table className="hidden md:table w-full min-w-[780px] text-left text-xs">
                      <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600 uppercase font-black text-[10px]">
                        <tr>
                          <th className="py-2.5 px-3">यूजर व आईडी</th>
                          <th className="py-2.5 px-3">प्लान / राशि</th>
                          <th className="py-2.5 px-3">स्पॉन्सर विवरण</th>
                          <th className="py-2.5 px-3">पेमेंट पता</th>
                          <th className="py-2.5 px-3">स्क्रीनशॉट</th>
                          <th className="py-2.5 px-3">स्टेटस</th>
                          <th className="py-2.5 px-3 text-center">एक्शन / 360°</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {filteredUsers.map((u) => (
                          <tr key={u.memberId} className="hover:bg-blue-50/40 transition-colors">
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center font-bold text-slate-700 text-xs">
                                  {u.profilePic ? (
                                    <img src={u.profilePic} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    u.name.charAt(0)
                                  )}
                                </div>
                                <div>
                                  <p className="font-bold text-slate-900 leading-tight">{u.name}</p>
                                  <p className="font-mono text-[10px] text-blue-700 font-black">{u.memberId}</p>
                                  <p className="text-[10px] text-slate-400">{u.phone}</p>
                                </div>
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <p className="font-bold text-slate-800">₹{u.planAmount}</p>
                              <p className="text-[10px] text-slate-500 leading-none">{u.planName}</p>
                            </td>

                            <td className="py-2.5 px-3">
                              <p className="font-mono font-bold text-slate-900">{u.sponsorId}</p>
                              <p className="text-[10px] text-slate-500 leading-none">{u.sponsorName}</p>
                            </td>

                            <td className="py-2.5 px-3">
                              <p className="font-mono text-xs font-semibold text-slate-700 truncate max-w-[130px]">
                                {u.paymentAddress}
                              </p>
                              <p className="text-[9px] text-slate-400">
                                {u.accountHolderType === 'parent' ? 'माता-पिता' : 'स्वयं'}
                              </p>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="space-y-1">
                                {u.utrNumber && (
                                  <span className="inline-block font-mono text-[10px] font-black bg-indigo-50 text-indigo-800 border border-indigo-200 px-1.5 py-0.5 rounded">
                                    UTR: {u.utrNumber}
                                  </span>
                                )}
                                {u.paymentScreenshot ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewScreenshotUrl(u.paymentScreenshot!)}
                                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg border border-blue-200"
                                  >
                                    <ImageIcon className="w-3 h-3" />
                                    देखें
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-rose-500 font-bold block">अनुपलब्ध</span>
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              {u.isBanned ? (
                                <span
                                  title={u.banReason || 'Banned'}
                                  className="text-[10px] font-black bg-slate-900 text-white px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                                >
                                  <Ban className="w-3 h-3" />
                                  BANNED
                                </span>
                              ) : u.verificationStatus === 'approved' ? (
                                <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  VERIFIED
                                </span>
                              ) : u.verificationStatus === 'rejected' ? (
                                <span className="text-[10px] font-black bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                  <X className="w-3 h-3" />
                                  REJECTED
                                </span>
                              ) : (
                                <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  PENDING
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {u.verificationStatus !== 'approved' && !u.isBanned && (
                                  <button
                                    onClick={() => handleVerifyUser(u.memberId, 'approve')}
                                    title="वेरीफाई व अप्रूव करें"
                                    className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-xs"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {u.verificationStatus !== 'rejected' && !u.isBanned && (
                                  <button
                                    onClick={() => setRejectingUser(u)}
                                    title="रिजेक्ट करें"
                                    className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-all shadow-xs"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {u.memberId.toUpperCase() !== 'EMO10ADMIN01' && (
                                  u.isBanned ? (
                                    <button
                                      type="button"
                                      disabled={isProcessingBan}
                                      onClick={() => handleBanUser(u.memberId, false)}
                                      title="अकाउंट अनबैन करें (Unban)"
                                      className="p-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-all shadow-xs disabled:opacity-50"
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isProcessingBan}
                                      onClick={() => {
                                        setBanReason('');
                                        setBanningUser(u);
                                      }}
                                      title="यूजर को बैन करें (Ban)"
                                      className="p-1.5 bg-slate-700 hover:bg-slate-900 text-white rounded-lg transition-all shadow-xs disabled:opacity-50"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                )}
                                <button
                                  onClick={() => handleOpen360Audit(u.memberId)}
                                  title="360° यूजर प्रोफाइल और इतिहास"
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] rounded-lg transition-all"
                                >
                                  360° ऑडिट
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: SYSTEM CMS & HELPLINE SETTINGS */}
            {adminActiveTab === 'settings' && (
              <div className="flex-1 p-3 sm:p-5 overflow-y-auto space-y-4">
                {settingsSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center gap-2 text-emerald-800 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{settingsSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  {/* Helpline & Social Controls */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                      हेल्पलाइन एवं संपर्क बटन सेटिंग्स (HELPLINE & SUPPORT CMS)
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          आधिकारिक हेल्पलाइन ईमेल:
                        </label>
                        <input
                          type="email"
                          required
                          value={settingsForm.helplineEmail}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, helplineEmail: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          टेलीग्राम सपोर्ट चैनल / लिंक:
                        </label>
                        <input
                          type="text"
                          required
                          value={settingsForm.telegramChannel}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, telegramChannel: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {/* WhatsApp Toggle Control as user requested */}
                    <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settingsForm.showWhatsApp}
                            onChange={(e) =>
                              setSettingsForm({ ...settingsForm, showWhatsApp: e.target.checked })
                            }
                            className="w-4 h-4 accent-emerald-600 rounded"
                          />
                          <span>वेबसाइट पर WhatsApp बटन सक्रिय करें (Toggle WhatsApp Button)</span>
                        </label>
                        <p className="text-[11px] text-slate-500">
                          (यूजर निर्देश: डिफ़ॉल्ट रूप से बंद रखें, केवल एडमिन अनुमति पर ही सक्रिय करें)
                        </p>
                      </div>

                      {settingsForm.showWhatsApp && (
                        <div className="sm:w-60">
                          <input
                            type="tel"
                            placeholder="WhatsApp नंबर (उदा. 8877490845)"
                            value={settingsForm.whatsAppNumber}
                            onChange={(e) =>
                              setSettingsForm({ ...settingsForm, whatsAppNumber: e.target.value })
                            }
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment UPI Details */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                      भुगतान प्राप्तकर्ता UPI विवरण (PAYMENT UPI SETTINGS)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          ऑफिशियल UPI आईडी:
                        </label>
                        <input
                          type="text"
                          required
                          value={settingsForm.upiId}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, upiId: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          प्राप्तकर्ता नाम (Account Name):
                        </label>
                        <input
                          type="text"
                          required
                          value={settingsForm.upiName}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, upiName: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Announcement Marquee Setting */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                      लाइव अनाउंसमेंट टेक्स्ट (ANNOUNCEMENT TICKER)
                    </h4>
                    <textarea
                      rows={2}
                      value={settingsForm.announcementText}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, announcementText: e.target.value })
                      }
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                    />
                    <p className="text-[11px] text-slate-500">
                      यह टेक्स्ट मुख्य पेज के शीर्ष पर धीमी गति से स्क्रॉल होता रहेगा।
                    </p>
                  </div>

                  {/* FOUNDER & LEADERSHIP PROFILES CMS */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-blue-600" />
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                          संस्थापक एवं नेतृत्व टीम प्रोफाइल CMS (FOUNDER & TEAM PROFILES)
                        </h4>
                      </div>
                      <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full inline-block self-start sm:self-auto">
                        कंपनी पॉलिसी व अबाउट मॉडल में तुरंत लाइव दिखेगा
                      </span>
                    </div>

                    {/* Hidden file inputs for uploading DP from device */}
                    <input
                      type="file"
                      ref={founderDpInputRef}
                      accept="image/*"
                      onChange={handleFounderDpFile}
                      className="hidden"
                    />
                    <input
                      type="file"
                      ref={supportDpInputRef}
                      accept="image/*"
                      onChange={handleSupportDpFile}
                      className="hidden"
                    />

                    {/* Both Profiles Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* 1. Founder & CEO Profile */}
                      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <span className="text-[11px] font-black text-amber-700 uppercase flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                            <span>प्रोफ़ाइल 1: संस्थापक एवं CEO (Founder)</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">About Modal Card #1</span>
                        </div>

                        {/* DP Avatar preview & upload */}
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 via-blue-600 to-indigo-600 p-0.5 shadow-md">
                              <img
                                src={settingsForm.leaderProfiles?.founder?.dp || defaultLeaderProfiles.founder.dp}
                                alt="Founder DP"
                                className="w-full h-full object-cover rounded-2xl bg-slate-100"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => founderDpInputRef.current?.click()}
                              title="डिवाइस से नई फोटो अपलोड करें"
                              className="absolute -bottom-1 -right-1 bg-blue-600 hover:bg-blue-700 text-white rounded-full p-1 shadow-md transition-all active:scale-95"
                            >
                              <Camera className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => founderDpInputRef.current?.click()}
                                className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-bold border border-blue-200 flex items-center gap-1 transition-all"
                              >
                                <Upload className="w-3 h-3" />
                                <span>फोटो अपलोड करें (DP)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  founderDpUrlInputRef.current?.focus();
                                  founderDpUrlInputRef.current?.select();
                                }}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-all"
                              >
                                URL बदलें
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-500">
                              मोबाइल या गैलरी से अपनी फोटो चुनें या डायरेक्ट लिंक डालें
                            </p>
                          </div>
                        </div>

                        {/* Founder DP URL Direct input */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            फोटो लिंक / Image URL:
                          </label>
                          <input
                            ref={founderDpUrlInputRef}
                            type="text"
                            value={settingsForm.leaderProfiles?.founder?.dp || ''}
                            placeholder="https://... या ऊपर दिए गए बटन से अपलोड करें"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: {
                                    ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
                                    dp: e.target.value,
                                  },
                                  support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-mono"
                          />
                        </div>

                        {/* Founder Name */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            संस्थापक का पूरा नाम (Full Name):
                          </label>
                          <input
                            type="text"
                            value={settingsForm.leaderProfiles?.founder?.name || ''}
                            placeholder="उदा. विकास कुमार (Vikas Kumar)"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: {
                                    ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
                                    name: e.target.value,
                                  },
                                  support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Founder Role */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            पद / डिजिग्नेशन (Role / Designation):
                          </label>
                          <input
                            type="text"
                            value={settingsForm.leaderProfiles?.founder?.role || ''}
                            placeholder="उदा. संस्थापक एवं मुख्य कार्यकारी (Founder & CEO)"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: {
                                    ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
                                    role: e.target.value,
                                  },
                                  support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Founder Bio */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            प्रोफाइल विवरण (Bio / Experience Details):
                          </label>
                          <textarea
                            rows={2}
                            value={settingsForm.leaderProfiles?.founder?.bio || ''}
                            placeholder="अनुभव व उपलब्धियों का संक्षिप्त विवरण..."
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: {
                                    ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
                                    bio: e.target.value,
                                  },
                                  support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium"
                          />
                        </div>

                        {/* Founder Contact / Email */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            ऑफिशियल ईमेल / संपर्क (Contact / Email):
                          </label>
                          <input
                            type="text"
                            value={settingsForm.leaderProfiles?.founder?.contact || ''}
                            placeholder="उदा. newuserhelpline@gmail.com"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: {
                                    ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
                                    contact: e.target.value,
                                  },
                                  support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      {/* 2. Operations & Technical Support Team Profile */}
                      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <span className="text-[11px] font-black text-emerald-700 uppercase flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>प्रोफ़ाइल 2: ऑपरेशंस व सपोर्ट डेस्क (Operations Team)</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">About Modal Card #2</span>
                        </div>

                        {/* Support DP Avatar preview & upload */}
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-400 via-teal-500 to-blue-600 p-0.5 shadow-md">
                              <img
                                src={settingsForm.leaderProfiles?.support?.dp || defaultLeaderProfiles.support.dp}
                                alt="Support DP"
                                className="w-full h-full object-cover rounded-2xl bg-slate-100"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => supportDpInputRef.current?.click()}
                              title="डिवाइस से नई फोटो अपलोड करें"
                              className="absolute -bottom-1 -right-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full p-1 shadow-md transition-all active:scale-95"
                            >
                              <Camera className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => supportDpInputRef.current?.click()}
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-[11px] font-bold border border-emerald-200 flex items-center gap-1 transition-all"
                              >
                                <Upload className="w-3 h-3" />
                                <span>फोटो अपलोड करें (DP)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  supportDpUrlInputRef.current?.focus();
                                  supportDpUrlInputRef.current?.select();
                                }}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-all"
                              >
                                URL बदलें
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-500">
                              सपोर्ट डेस्क टीम की फोटो अपलोड करें या डायरेक्ट लिंक डालें
                            </p>
                          </div>
                        </div>

                        {/* Support DP URL Direct input */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            फोटो लिंक / Image URL:
                          </label>
                          <input
                            ref={supportDpUrlInputRef}
                            type="text"
                            value={settingsForm.leaderProfiles?.support?.dp || ''}
                            placeholder="https://... या ऊपर दिए गए बटन से अपलोड करें"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
                                  support: {
                                    ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
                                    dp: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-mono"
                          />
                        </div>

                        {/* Support Name */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            टीम / विभाग का नाम (Team / Department Name):
                          </label>
                          <input
                            type="text"
                            value={settingsForm.leaderProfiles?.support?.name || ''}
                            placeholder="उदा. EmoneyO ऑपरेशंस व सपोर्ट टीम"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
                                  support: {
                                    ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
                                    name: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Support Role */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            भूमिका / डेसिग्नेशन (Role / Responsibility):
                          </label>
                          <input
                            type="text"
                            value={settingsForm.leaderProfiles?.support?.role || ''}
                            placeholder="उदा. 24x7 वेरिफिकेशन व तकनीकी सुरक्षा डेस्क"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
                                  support: {
                                    ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
                                    role: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Support Bio */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            कार्य विवरण (Responsibilities / Details):
                          </label>
                          <textarea
                            rows={2}
                            value={settingsForm.leaderProfiles?.support?.bio || ''}
                            placeholder="सपोर्ट डेस्क के कार्यों का विवरण..."
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
                                  support: {
                                    ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
                                    bio: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium"
                          />
                        </div>

                        {/* Support Contact */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                            सपोर्ट लिंक / टेलीग्राम / संपर्क (Contact Info):
                          </label>
                          <input
                            type="text"
                            value={settingsForm.leaderProfiles?.support?.contact || ''}
                            placeholder="उदा. @NEWUSERHELPLINE (Telegram)"
                            onChange={(e) =>
                              setSettingsForm((prev) => ({
                                ...prev,
                                leaderProfiles: {
                                  founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
                                  support: {
                                    ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
                                    contact: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 7-PHOTO HOME POPUP SLIDER CMS */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2">
                        <Images className="w-4 h-4 text-indigo-600" />
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">
                          7-फोटो होम पॉप-अप स्लाइडर (HOME POPUP 7-PHOTO SLIDER)
                        </h4>
                      </div>
                      <span className="text-[10px] bg-indigo-100 text-indigo-800 font-black px-2.5 py-0.5 rounded-full">
                        {(settingsForm.homeSliderPhotos || []).length} / 7 फोटो अपलोड
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      यहाँ आप अधिकतम <strong>7 बैनर फोटो</strong> अपलोड कर सकते हैं। जब कोई नया विजिटर (लॉगआउट स्थिति में) होम पेज खोलेगा, तो यह पॉप-अप फोटो के मूल आकार (Auto Size) में Zoom-Out-In इफ़ेक्ट के साथ दिखेगा। यदि कोई फोटो नहीं जोड़ेंगे तो कोई पॉप-अप नहीं दिखेगा।
                    </p>

                    <input
                      type="file"
                      ref={sliderFileInputRef}
                      accept="image/*"
                      onChange={handleSliderPhotoFile}
                      className="hidden"
                    />

                    <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="वैकल्पिक कैप्शन / शीर्षक..."
                          value={sliderCaptionInput}
                          onChange={(e) => setSliderCaptionInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
                        />
                        <input
                          type="url"
                          placeholder="वैकल्पिक क्लिक लिंक (https://...)"
                          value={sliderLinkInput}
                          onChange={(e) => setSliderLinkInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <button
                          type="button"
                          disabled={(settingsForm.homeSliderPhotos || []).length >= 7}
                          onClick={() => sliderFileInputRef.current?.click()}
                          className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>गैलरी से फोटो जोड़ें</span>
                        </button>
                        <div className="flex-1 flex gap-1.5">
                          <input
                            type="url"
                            placeholder="या फोटो URL पेस्ट करें..."
                            value={sliderUrlInput}
                            onChange={(e) => setSliderUrlInput(e.target.value)}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono"
                          />
                          <button
                            type="button"
                            disabled={!sliderUrlInput.trim() || (settingsForm.homeSliderPhotos || []).length >= 7}
                            onClick={handleAddSliderUrl}
                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white rounded-xl text-xs font-bold shrink-0"
                          >
                            URL जोड़ें
                          </button>
                        </div>
                      </div>
                    </div>

                    {(settingsForm.homeSliderPhotos || []).length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {(settingsForm.homeSliderPhotos || []).map((slide, idx) => (
                          <div key={slide.id} className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center gap-2.5 shadow-2xs">
                            <img
                              src={slide.imageUrl}
                              alt={slide.caption || `Slide ${idx + 1}`}
                              className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-black text-slate-800 truncate">
                                स्लाइड #{idx + 1} {slide.caption ? `• ${slide.caption}` : ''}
                              </p>
                              {slide.linkUrl && (
                                <p className="text-[10px] font-mono text-blue-600 truncate">{slide.linkUrl}</p>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveSliderPhoto(slide.id)}
                                className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>हटाएं</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-3 bg-white rounded-xl border border-dashed border-slate-300 text-[11px] text-slate-500 font-semibold">
                        अभी कोई स्लाइडर फोटो अपलोड नहीं है — होम पॉप-अप बंद रहेगा। ऊपर "सेटिंग्स सहेजें" क्लिक करना न भूलें।
                      </div>
                    )}
                  </div>

                  {/* Private Admin-Only Central Live Backend URL Connection */}
                  <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Server className="w-4 h-4 text-blue-700" />
                        <h4 className="text-xs font-black text-blue-950 uppercase tracking-wide">
                          प्राइवेट सेंट्रल लाइव सर्वर URL (Auto-Sync Across All Devices)
                        </h4>
                      </div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          backendStatus.connected
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {backendStatus.connected ? 'LIVE AUTO-SYNC' : 'LOCAL ONLY'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      यह सेक्शन केवल लॉग-इन एडमिन को दिखता है। सभी मोबाइल/डिवाइस से यूज़र रजिस्ट्रेशन व फॉर्म विवरण अपने आप यहाँ लाने के लिए अपना लाइव Backend HTTPS URL जोड़ें:
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        placeholder="https://your-emoneyo-backend.onrender.com"
                        value={remoteApiUrlInput}
                        onChange={(e) => setRemoteApiUrlInput(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-blue-300 bg-white text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const saved = setRemoteApiBaseUrl(remoteApiUrlInput);
                          setRemoteApiUrlInput(saved);
                          await refreshConnectionStatus();
                          await fetchAdminUsers();
                          await fetchAdminResponses(false, false);
                          await fetchAuditLogsData(true);
                          setBackupMsg(
                            saved
                              ? `✅ सेंट्रल सर्वर URL अपडेट: ${saved}`
                              : '✅ सेंट्रल सर्वर URL साफ़ किया गया (डिफ़ॉल्ट होस्ट सक्रिय)।'
                          );
                        }}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shrink-0"
                      >
                        URL कनेक्ट व टेस्ट करें
                      </button>
                    </div>

                    {remoteApiUrlInput.trim() && (
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-blue-200 rounded-xl px-3 py-2">
                        <span className="text-[11px] text-slate-600 font-medium">
                          सभी यूज़र्स के लिए auto-sync हेतु <code className="font-mono text-[10px] bg-slate-100 px-1 rounded">public/api-config.json</code> में पेस्ट करें:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const clean = remoteApiUrlInput.trim().replace(/\/+$/, '');
                            const json = JSON.stringify({ apiBaseUrl: clean }, null, 2);
                            navigator?.clipboard?.writeText(json).catch(() => {});
                            setCopiedApiConfigJson(true);
                            setTimeout(() => setCopiedApiConfigJson(false), 2500);
                          }}
                          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg shrink-0"
                        >
                          {copiedApiConfigJson ? 'कॉपी हो गया!' : 'api-config.json कॉपी करें'}
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowServerSetupGuide((v) => !v)}
                      className="w-full flex items-center justify-between text-[11px] font-bold text-blue-800 pt-0.5 hover:text-blue-950"
                    >
                      <span>ऑटो-सिंक बैकएंड सेटअप गाइड (केवल एडमिन के लिए)</span>
                      {showServerSetupGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    {showServerSetupGuide && (
                      <ol className="text-[11px] text-slate-700 bg-white border border-blue-200 rounded-xl p-3 space-y-1.5 list-decimal list-inside leading-relaxed">
                        <li>
                          <strong>Render Blueprint</strong> (<code className="text-[10px] bg-slate-100 px-1 rounded">render.yaml</code> तैयार है) या <strong>Cloud Run</strong> पर अपना repo एक बार Deploy करें और <code className="text-[10px] bg-slate-100 px-1 rounded">ADMIN_PASSWORD</code> सेट करें।
                        </li>
                        <li>
                          प्राप्त <code className="text-[10px] bg-slate-100 px-1 rounded">https://...</code> URL को ऊपर पेस्ट कर <strong>URL कनेक्ट व टेस्ट करें</strong> दबाएं।
                        </li>
                        <li>
                          स्थायी रूप से हर यूज़र के फ़ोन को auto-connect करने के लिए वही URL repo की <code className="text-[10px] bg-slate-100 px-1 rounded">public/api-config.json</code> (या GitHub variable <code className="text-[10px] bg-slate-100 px-1 rounded">VITE_API_BASE_URL</code>) में सेव करके push कर दें।
                        </li>
                      </ol>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="py-3 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingSettings ? 'सहेज रहे हैं...' : 'सेटिंग्स सहेजें'}</span>
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: 2-WAY USER MESSENGER WITH PHOTOS, VIDEOS, LINKS & UNREAD COUNTS */}
            {adminActiveTab === 'broadcast' && (
              <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-50 min-h-[420px]">
                {/* Left Column: Member Thread List & Search */}
                <div className="w-full md:w-80 bg-white border-r border-slate-200 flex flex-col shrink-0">
                  <div className="p-3 border-b border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                        <span>सदस्य चैट सूची</span>
                      </h3>
                      {adminTotalUnread > 0 && (
                        <span className="text-[10px] bg-rose-500 text-white font-black px-2 py-0.5 rounded-full animate-pulse shadow-xs">
                          {adminTotalUnread} नए
                        </span>
                      )}
                    </div>
                    {/* Search bar */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="नाम, आईडी या फोन खोजें..."
                        value={chatSearchQuery}
                        onChange={(e) => setChatSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Users Thread List */}
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[380px] md:max-h-none">
                    {users
                      .filter((u) => {
                        const q = chatSearchQuery.toLowerCase().trim();
                        if (!q) return true;
                        return (
                          u.name.toLowerCase().includes(q) ||
                          u.memberId.toLowerCase().includes(q) ||
                          u.phone.includes(q)
                        );
                      })
                      .sort((a, b) => {
                        const unreadA = allMessages.filter(
                          (m) => m.memberId.toUpperCase() === a.memberId.toUpperCase() && m.sender === 'user' && !m.read
                        ).length;
                        const unreadB = allMessages.filter(
                          (m) => m.memberId.toUpperCase() === b.memberId.toUpperCase() && m.sender === 'user' && !m.read
                        ).length;
                        return unreadB - unreadA;
                      })
                      .map((u) => {
                        const userUnread = allMessages.filter(
                          (m) => m.memberId.toUpperCase() === u.memberId.toUpperCase() && m.sender === 'user' && !m.read
                        ).length;
                        const isSelected = selectedChatUser?.memberId === u.memberId;
                        const userMsgs = allMessages.filter(
                          (m) => m.memberId.toUpperCase() === u.memberId.toUpperCase()
                        );
                        const lastMsg = userMsgs[userMsgs.length - 1];

                        return (
                          <button
                            key={u.memberId}
                            onClick={() => handleSelectChatUser(u)}
                            className={`w-full p-3 text-left flex items-center justify-between gap-2.5 transition-colors ${
                              isSelected
                                ? 'bg-blue-50/80 border-l-4 border-blue-600'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center shrink-0 overflow-hidden font-black text-xs text-blue-900 border border-blue-200">
                                {u.profilePic || (u as any).avatar ? (
                                  <img src={u.profilePic || (u as any).avatar} alt={u.name} className="w-full h-full object-cover" />
                                ) : (
                                  u.name.slice(0, 1).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0 truncate">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-xs font-bold text-slate-900 truncate">{u.name}</p>
                                  {u.verificationStatus === 'approved' && (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                  )}
                                </div>
                                <p className="text-[10px] font-mono text-slate-500 font-semibold">{u.memberId}</p>
                                {lastMsg && (
                                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                    {lastMsg.sender === 'admin' ? 'आप: ' : ''}
                                    {lastMsg.text}
                                  </p>
                                )}
                              </div>
                            </div>

                            {userUnread > 0 && (
                              <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0 shadow-xs animate-pulse">
                                {userUnread}
                              </span>
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Right Column: 2-Way Active Conversation & Multimedia Composer */}
                <div className="flex-1 flex flex-col bg-white overflow-hidden min-h-[350px]">
                  {selectedChatUser ? (
                    <>
                      {/* Active Chat Header */}
                      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs">
                            {selectedChatUser.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs sm:text-sm font-black text-slate-900">{selectedChatUser.name}</h4>
                              <span
                                className={`text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase ${
                                  selectedChatUser.verificationStatus === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {selectedChatUser.verificationStatus}
                              </span>
                            </div>
                            <p className="text-[10px] font-mono text-slate-500 font-bold">
                              ID: {selectedChatUser.memberId} | फोन: {selectedChatUser.phone}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleOpen360Audit(selectedChatUser.memberId)}
                            className="px-2.5 py-1 text-[11px] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg font-bold text-slate-700 flex items-center gap-1 shadow-2xs"
                          >
                            <FileText className="w-3 h-3 text-blue-600" />
                            <span>360° विवरण</span>
                          </button>
                          <button
                            onClick={() => setSelectedChatUser(null)}
                            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
                            title="बंद करें"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Messages Thread */}
                      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/60 max-h-[340px]">
                        {allMessages.filter(
                          (m) => m.memberId.toUpperCase() === selectedChatUser.memberId.toUpperCase()
                        ).length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                            <MessageSquare className="w-10 h-10 mb-2 text-slate-300" />
                            <p className="text-xs font-bold text-slate-600">इस सदस्य के साथ अभी कोई चैट इतिहास नहीं है।</p>
                            <p className="text-[11px] text-slate-400 mt-1">नीचे से पहला संदेश, फोटो, वीडियो या लिंक भेजें।</p>
                          </div>
                        ) : (
                          allMessages
                            .filter((m) => m.memberId.toUpperCase() === selectedChatUser.memberId.toUpperCase())
                            .map((msg) => {
                              const isAdmin = msg.sender === 'admin';
                              return (
                                <div
                                  key={msg.id}
                                  className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                                >
                                  <div
                                    className={`max-w-[85%] sm:max-w-md p-3 rounded-2xl shadow-xs text-xs ${
                                      isAdmin
                                        ? 'bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-tr-xs'
                                        : 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-3 mb-1 text-[10px] font-black opacity-80">
                                      <span>{isAdmin ? 'आधिकारिक एडमिन (Admin)' : `${selectedChatUser.name} (सदस्य)`}</span>
                                      <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>

                                    {/* Text Content */}
                                    {msg.text && (
                                      <p className="leading-relaxed whitespace-pre-wrap font-medium">{msg.text}</p>
                                    )}

                                    {/* Image Attachment */}
                                    {msg.imageUrl && (
                                      <div className="mt-2">
                                        <img
                                          src={msg.imageUrl}
                                          alt="Chat attachment"
                                          onClick={() => setZoomedChatImage(msg.imageUrl || null)}
                                          className="max-h-52 w-auto rounded-xl object-cover cursor-pointer hover:opacity-90 border border-white/20 transition-all"
                                        />
                                      </div>
                                    )}

                                    {/* Video Attachment */}
                                    {msg.videoUrl && (
                                      <div className="mt-2">
                                        <video
                                          src={msg.videoUrl}
                                          controls
                                          className="max-h-52 w-full rounded-xl bg-black shadow-inner"
                                        />
                                      </div>
                                    )}

                                    {/* Link Attachment */}
                                    {msg.linkUrl && (
                                      <a
                                        href={msg.linkUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg text-[11px] font-bold underline transition-colors ${
                                          isAdmin
                                            ? 'bg-white/15 text-white hover:bg-white/25'
                                            : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                        }`}
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                        <span className="truncate max-w-[200px]">{msg.linkUrl}</span>
                                      </a>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                        )}
                      </div>

                      {/* Multimedia Attachments Previews */}
                      {(adminChatImage || adminChatVideo || showAdminLinkInput) && (
                        <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
                          {adminChatImage && (
                            <div className="relative group">
                              <img
                                src={adminChatImage}
                                alt="Admin preview"
                                className="w-14 h-14 object-cover rounded-xl border border-blue-400 shadow-xs"
                              />
                              <button
                                onClick={() => setAdminChatImage('')}
                                className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white rounded-full p-0.5 shadow-md hover:bg-rose-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {adminChatVideo && (
                            <div className="relative flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-blue-300">
                              <Video className="w-4 h-4 text-blue-600" />
                              <span className="text-[11px] font-bold text-slate-700">वीडियो सेलेक्ट किया गया</span>
                              <button
                                onClick={() => setAdminChatVideo('')}
                                className="p-0.5 text-rose-500 hover:text-rose-700"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {showAdminLinkInput && (
                            <div className="flex-1 flex items-center gap-1.5 min-w-[200px]">
                              <input
                                type="url"
                                placeholder="https:// लिंक यहाँ पेस्ट करें..."
                                value={broadcastLink}
                                onChange={(e) => setBroadcastLink(e.target.value)}
                                className="flex-1 px-3 py-1 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                              />
                              <button
                                onClick={() => {
                                  setShowAdminLinkInput(false);
                                  setBroadcastLink('');
                                }}
                                className="p-1 text-slate-400 hover:text-slate-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Chat Input Bar */}
                      <form
                        onSubmit={handleSendAdminMessage}
                        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
                      >
                        <input
                          type="file"
                          ref={adminChatImageRef}
                          accept="image/*"
                          onChange={handleAdminImageSelect}
                          className="hidden"
                        />
                        <input
                          type="file"
                          ref={adminChatVideoRef}
                          accept="video/*"
                          onChange={handleAdminVideoSelect}
                          className="hidden"
                        />

                        {/* Attachment Buttons */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => adminChatImageRef.current?.click()}
                            title="फोटो जोड़ें"
                            className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-xl transition-colors"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adminChatVideoRef.current?.click()}
                            title="वीडियो जोड़ें"
                            className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-xl transition-colors"
                          >
                            <Video className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAdminLinkInput(!showAdminLinkInput)}
                            title="लिंक जोड़ें"
                            className={`p-2 rounded-xl transition-colors ${
                              showAdminLinkInput
                                ? 'bg-blue-100 text-blue-700'
                                : 'text-slate-500 hover:text-blue-600 hover:bg-slate-100'
                            }`}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Text Input */}
                        <input
                          type="text"
                          placeholder={`${selectedChatUser.name} को संदेश लिखें...`}
                          value={broadcastText}
                          onChange={(e) => setBroadcastText(e.target.value)}
                          className="flex-1 px-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                        />

                        {/* Send Button */}
                        <button
                          type="submit"
                          disabled={
                            isSendingMsg ||
                            (!broadcastText.trim() && !adminChatImage && !adminChatVideo && !broadcastLink.trim())
                          }
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isSendingMsg ? 'भेज रहे...' : 'भेजें'}</span>
                        </button>
                      </form>
                    </>
                  ) : (
                    /* No User Selected Prompt */
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
                      <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                        <MessageSquare className="w-8 h-8" />
                      </div>
                      <h4 className="text-base font-black text-slate-800">2-Way डायरेक्ट चैट सिस्टम</h4>
                      <p className="text-xs text-slate-500 max-w-sm mt-1 mb-5">
                        बाएं पैनल से किसी भी सदस्य का चयन करें या नीचे सीधे मेंबर आईडी दर्ज करके बातचीत प्रारंभ करें।
                      </p>

                      <div className="max-w-xs w-full bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          सीधे मेंबर आईडी दर्ज करें:
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="जैसे EMO10RK01"
                            value={targetMemberId}
                            onChange={(e) => setTargetMemberId(e.target.value.toUpperCase())}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold uppercase"
                          />
                          <button
                            onClick={() => {
                              const found = users.find(
                                (u) => u.memberId.toUpperCase() === targetMemberId.trim().toUpperCase()
                              );
                              if (found) {
                                handleSelectChatUser(found);
                              } else if (targetMemberId.trim()) {
                                setSelectedChatUser({
                                  memberId: targetMemberId.trim().toUpperCase(),
                                  name: targetMemberId.trim().toUpperCase(),
                                  phone: '',
                                  email: '',
                                  sponsorId: '',
                                  verificationStatus: 'pending',
                                  registrationDate: new Date().toISOString(),
                                  paymentAddress: '',
                                  planId: 'normal_10',
                                  planName: 'Normal',
                                  planAmount: 10,
                                  sponsorName: 'Admin',
                                  canShareReferral: true,
                                  privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false },
                                } as unknown as User);
                              }
                            }}
                            className="px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-black"
                          >
                            चैट खोलें
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: STEALTH IOIS CHAT & HELP MONITOR + CONTACT INQUIRIES */}
            {adminActiveTab === 'iois_monitor' && (
              <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
                {/* Stealth Mode Notice */}
                <div className="px-4 py-2.5 bg-indigo-950 text-indigo-100 text-[11px] font-bold flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Stealth Audit Mode: एडमिन बिना किसी यूजर को सूचना दिए या read स्टेटस बदले सभी 1-on-1 चैट, ग्रुप, पोस्ट व संपर्क संदेश पढ़ सकता है।
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setIoisMonitorSubTab('dms')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                        ioisMonitorSubTab === 'dms' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      1-on-1 चैट ({ioisMonitorData?.dmConversations?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setIoisMonitorSubTab('groups')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                        ioisMonitorSubTab === 'groups' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      ग्रुप चैट ({ioisMonitorData?.groups?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setIoisMonitorSubTab('posts')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                        ioisMonitorSubTab === 'posts' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      पोस्ट ({ioisMonitorData?.posts?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setIoisMonitorSubTab('contacts')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                        ioisMonitorSubTab === 'contacts' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      संपर्क फॉर्म ({contactInquiries.filter((c) => c.status === 'new').length}/{contactInquiries.length})
                    </button>
                  </div>
                </div>

                {isLoadingMonitor && !ioisMonitorData ? (
                  <div className="flex-1 flex items-center justify-center p-8 text-xs font-bold text-slate-500">
                    IOIS CHAT & HELP ऑडिट डेटा लोड हो रहा है...
                  </div>
                ) : ioisMonitorSubTab === 'dms' ? (
                  <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-[380px]">
                    {/* Conversation Pairs */}
                    <div className="w-full md:w-72 bg-white border-r border-slate-200 overflow-y-auto divide-y divide-slate-100 shrink-0 max-h-56 md:max-h-none">
                      {!ioisMonitorData || ioisMonitorData.dmConversations.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400 font-semibold">
                          अभी यूज़र्स के बीच कोई 1-on-1 चैट नहीं है।
                        </div>
                      ) : (
                        ioisMonitorData.dmConversations.map((conv) => (
                          <button
                            key={conv.pairKey}
                            onClick={() => setSelectedDmPairKey(conv.pairKey)}
                            className={`w-full p-3 text-left transition-colors ${
                              selectedDmPairKey === conv.pairKey ? 'bg-indigo-50 border-l-4 border-indigo-600' : 'hover:bg-slate-50'
                            }`}
                          >
                            <p className="text-xs font-black text-slate-900 truncate">
                              {conv.userA?.name || conv.pairKey} ↔ {conv.userB?.name || ''}
                            </p>
                            <p className="text-[10px] font-mono text-indigo-700 font-bold truncate">
                              {conv.userA?.memberId} • {conv.userB?.memberId}
                            </p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {conv.messages.length} संदेश
                            </p>
                          </button>
                        ))
                      )}
                    </div>

                    {/* Selected Conversation Read-Only Log */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
                      {(() => {
                        const activeConv = ioisMonitorData?.dmConversations?.find((c) => c.pairKey === selectedDmPairKey);
                        if (!activeConv) {
                          return (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs p-8 text-center">
                              <MessageCircle className="w-10 h-10 mb-2 text-slate-300" />
                              <p className="font-bold text-slate-600">किसी भी 1-on-1 चैट जोड़ी को चुनें</p>
                              <p className="text-[11px] mt-1">यूजर्स के बीच भेजे गए टेक्स्ट, फोटो, वीडियो और लिंक बिना read स्टेटस बदले दिखाई देंगे।</p>
                            </div>
                          );
                        }
                        return activeConv.messages.map((m) => (
                          <div key={m.id} className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs text-xs">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-black text-indigo-700 mb-1">
                              <span>{m.fromMemberId} → {m.toMemberId}</span>
                              <span className="text-slate-400">{new Date(m.timestamp).toLocaleString('hi-IN')}</span>
                            </div>
                            {m.text && <p className="text-slate-800 whitespace-pre-wrap">{m.text}</p>}
                            {m.imageUrl && (
                              <img
                                src={m.imageUrl}
                                alt="DM media"
                                onClick={() => setZoomedChatImage(m.imageUrl || null)}
                                className="mt-2 max-h-44 rounded-xl cursor-pointer border border-slate-200"
                              />
                            )}
                            {m.videoUrl && (
                              <video src={m.videoUrl} controls className="mt-2 max-h-48 rounded-xl bg-black w-full max-w-sm" />
                            )}
                            {m.linkUrl && (
                              <a href={m.linkUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-blue-600 underline font-bold">
                                <ExternalLink className="w-3 h-3" /> {m.linkUrl}
                              </a>
                            )}
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                ) : ioisMonitorSubTab === 'groups' ? (
                  <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-[380px]">
                    <div className="w-full md:w-72 bg-white border-r border-slate-200 overflow-y-auto divide-y divide-slate-100 shrink-0 max-h-56 md:max-h-none">
                      {!ioisMonitorData || ioisMonitorData.groups.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400 font-semibold">अभी कोई ग्रुप नहीं बना है।</div>
                      ) : (
                        ioisMonitorData.groups.map((grp) => (
                          <div
                            key={grp.id}
                            onClick={() => setSelectedMonitorGroupId(grp.id)}
                            className={`p-3 cursor-pointer flex items-center justify-between gap-2 ${
                              selectedMonitorGroupId === grp.id ? 'bg-indigo-50 border-l-4 border-indigo-600' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-black text-slate-900 truncate">
                                {grp.avatarEmoji} {grp.name}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {grp.members.length} सदस्य • {grp.messages.length} संदेश
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                await api.adminDeleteGroup(grp.id);
                                fetchIoisMonitorData();
                              }}
                              title="ग्रुप हटाएं"
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
                      {(() => {
                        const grp = ioisMonitorData?.groups?.find((g) => g.id === selectedMonitorGroupId);
                        if (!grp) {
                          return (
                            <div className="h-full flex items-center justify-center text-xs text-slate-500 font-bold">
                              मैसेज देखने के लिए बाएँ से ग्रुप चुनें
                            </div>
                          );
                        }
                        return grp.messages.length === 0 ? (
                          <p className="text-xs text-slate-500 text-center py-8">इस ग्रुप में अभी कोई संदेश नहीं है।</p>
                        ) : (
                          grp.messages.map((gm) => (
                            <div key={gm.id} className="bg-white p-3 rounded-2xl border border-slate-200 text-xs">
                              <div className="flex items-center justify-between text-[10px] font-black text-indigo-700 mb-1">
                                <span>{gm.senderName} ({gm.senderId})</span>
                                <span className="text-slate-400">{new Date(gm.timestamp).toLocaleString('hi-IN')}</span>
                              </div>
                              {gm.text && <p className="text-slate-800 whitespace-pre-wrap">{gm.text}</p>}
                              {gm.imageUrl && (
                                <img
                                  src={gm.imageUrl}
                                  alt="Group media"
                                  onClick={() => setZoomedChatImage(gm.imageUrl || null)}
                                  className="mt-2 max-h-44 rounded-xl cursor-pointer border border-slate-200"
                                />
                              )}
                              {gm.videoUrl && (
                                <video src={gm.videoUrl} controls className="mt-2 max-h-48 rounded-xl bg-black w-full max-w-sm" />
                              )}
                              {gm.linkUrl && (
                                <a href={gm.linkUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-blue-600 underline font-bold">
                                  <ExternalLink className="w-3 h-3" /> {gm.linkUrl}
                                </a>
                              )}
                            </div>
                          ))
                        );
                      })()}
                    </div>
                  </div>
                ) : ioisMonitorSubTab === 'posts' ? (
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {!ioisMonitorData || ioisMonitorData.posts.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-500 font-bold">अभी कोई कम्युनिटी पोस्ट नहीं है।</div>
                    ) : (
                      ioisMonitorData.posts.map((post) => (
                        <div key={post.id} className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-black text-slate-900">
                                {post.authorName} <span className="text-indigo-700 font-mono text-[10px]">({post.authorId})</span>
                              </p>
                              <p className="text-[10px] text-slate-400">{new Date(post.createdAt).toLocaleString('hi-IN')}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                                <Heart className="w-3 h-3" /> {post.likes.length}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminDeletePost(post.id);
                                  fetchIoisMonitorData();
                                }}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" /> हटाएं
                              </button>
                            </div>
                          </div>
                          {post.text && <p className="text-slate-800 whitespace-pre-wrap">{post.text}</p>}
                          {post.imageUrl && (
                            <img
                              src={post.imageUrl}
                              alt="Post media"
                              onClick={() => setZoomedChatImage(post.imageUrl || null)}
                              className="max-h-48 rounded-xl cursor-pointer border border-slate-200"
                            />
                          )}
                          {post.videoUrl && <video src={post.videoUrl} controls className="max-h-48 rounded-xl bg-black w-full max-w-sm" />}
                          {post.linkUrl && (
                            <a href={post.linkUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-blue-600 underline font-bold">
                              <Globe className="w-3 h-3" /> {post.linkUrl}
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {contactInquiries.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-500 font-bold">कोई संपर्क संदेश (Contact Inquiry) नहीं आया है।</div>
                    ) : (
                      contactInquiries.map((item) => (
                        <div key={item.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-black text-slate-900">{item.name} — <span className="text-blue-700">{item.subject}</span></p>
                              <p className="text-[11px] text-slate-500">
                                {item.email || 'ईमेल नहीं'} | {item.phone || 'फोन नहीं'} | {new Date(item.createdAt).toLocaleString('hi-IN')}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                                  item.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {item.status === 'resolved' ? 'सुलझाया गया' : 'नया संदेश'}
                              </span>
                              {item.status !== 'resolved' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.resolveAdminContact(item.id);
                                    fetchIoisMonitorData();
                                  }}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black"
                                >
                                  सुलझाया मार्क करें
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 whitespace-pre-wrap">
                            {item.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: BUILT-IN LIVE MEMBER SHEET (NO GOOGLE SIGN-IN REQUIRED) */}
            {adminActiveTab === 'sheets' && (
              <div className="flex-1 flex flex-col p-2.5 sm:p-4 overflow-hidden bg-slate-50 space-y-3">
                <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
                      <h3 className="font-black text-sm text-slate-900">
                        ऑटोमेटेड लाइव रजिस्ट्रेशन शीट
                      </h3>
                      <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200 whitespace-nowrap">
                        Auto-Synced • {users.length} Members
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      सभी रजिस्टर्ड सदस्यों, UTR नंबर व पेमेंट प्रूफ का लाइव शीट व्यू — बिना किसी बाहरी साइन-इन के यहीं से सीधे <strong>Approve ✅</strong> या <strong>Reject ❌</strong> करें।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={sheetStatusFilter}
                      onChange={(e) => setSheetStatusFilter(e.target.value as any)}
                      className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden"
                    >
                      <option value="all">सभी ({users.length})</option>
                      <option value="pending">Pending ({users.filter((u) => u.verificationStatus === 'pending').length})</option>
                      <option value="approved">Approved ({users.filter((u) => u.verificationStatus === 'approved').length})</option>
                      <option value="rejected">Rejected ({users.filter((u) => u.verificationStatus === 'rejected').length})</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => fetchAdminUsers()}
                      className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>रीफ्रेश</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMembersCsv}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                    >
                      <Download className="w-4 h-4" />
                      <span>Excel / CSV डाउनलोड ({users.length})</span>
                    </button>
                  </div>
                </div>

                {sheetsMsg && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 shrink-0">
                    {sheetsMsg}
                  </div>
                )}

                <div className="flex-1 overflow-auto bg-white border border-slate-300 rounded-2xl shadow-xs">
                  {(() => {
                    const sheetUsers = users.filter(
                      (u) => sheetStatusFilter === 'all' || u.verificationStatus === sheetStatusFilter
                    );
                    if (sheetUsers.length === 0) {
                      return (
                        <div className="py-12 text-center text-xs text-slate-500 font-bold">
                          इस श्रेणी में कोई सदस्य नहीं मिला।
                        </div>
                      );
                    }

                    return (
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="bg-emerald-50 sticky top-0 border-b border-emerald-200 text-emerald-950 font-black uppercase text-[10px]">
                          <tr>
                            <th className="py-2 px-2.5 border-r border-emerald-200 text-center w-10">#</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">Member ID</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">नाम व यूजरनेम</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">फोन / ईमेल</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">स्पॉन्सर</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">प्लान / राशि</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">UPI / पेमेंट पता</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">UTR व प्रूफ</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">स्टेटस</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">रिजेक्शन कारण</th>
                            <th className="py-2 px-2.5 text-center">सीधे Approve / Reject</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium">
                          {sheetUsers.map((u, idx) => {
                            const statusLower = (u.verificationStatus || 'pending').toLowerCase();
                            return (
                              <tr key={u.memberId} className="hover:bg-emerald-50/30">
                                <td className="py-2 px-2.5 border-r border-slate-200 text-center font-mono text-slate-400">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-black text-blue-700 whitespace-nowrap">
                                  {u.memberId}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <p className="font-bold text-slate-900">{u.name}</p>
                                  {u.username && <p className="text-[10px] text-indigo-600">@{u.username}</p>}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <p className="font-semibold text-slate-800">{u.phone}</p>
                                  <p className="text-[10px] text-slate-500">{u.email}</p>
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 font-mono text-slate-700">
                                  {u.sponsorId}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <span className="font-black text-slate-900">₹{u.planAmount}</span>
                                  <p className="text-[10px] text-slate-500 truncate max-w-[120px]">{u.planName}</p>
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 font-mono text-slate-700">
                                  {u.paymentAddress}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <div className="space-y-1">
                                    {u.utrNumber ? (
                                      <span className="inline-block font-mono text-[10px] font-black bg-indigo-50 text-indigo-800 border border-indigo-200 px-1.5 py-0.5 rounded">
                                        {u.utrNumber}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-slate-400">—</span>
                                    )}
                                    {u.paymentScreenshot && (
                                      <button
                                        type="button"
                                        onClick={() => setViewScreenshotUrl(u.paymentScreenshot!)}
                                        className="block text-[10px] font-bold text-blue-600 hover:underline"
                                      >
                                        📷 स्क्रीनशॉट देखें
                                      </button>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  {statusLower === 'approved' ? (
                                    <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-[10px] font-black">
                                      APPROVED
                                    </span>
                                  ) : statusLower === 'rejected' ? (
                                    <span className="bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full text-[10px] font-black">
                                      REJECTED
                                    </span>
                                  ) : (
                                    <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-[10px] font-black">
                                      PENDING
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 text-rose-700 max-w-[160px] truncate" title={u.rejectionReason}>
                                  {u.rejectionReason || '—'}
                                </td>
                                <td className="py-2 px-2.5 text-center whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5">
                                    {statusLower !== 'approved' && (
                                      <button
                                        type="button"
                                        onClick={() => handleVerifyUser(u.memberId, 'approve')}
                                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 shadow-xs"
                                      >
                                        <Check className="w-3 h-3" />
                                        Approve
                                      </button>
                                    )}
                                    {statusLower !== 'rejected' && (
                                      <button
                                        type="button"
                                        onClick={() => setRejectingUser(u)}
                                        className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 shadow-xs"
                                      >
                                        <X className="w-3 h-3" />
                                        Reject
                                      </button>
                                    )}
                                    {u.memberId.toUpperCase() !== 'EMO10ADMIN01' && (
                                      u.isBanned ? (
                                        <button
                                          type="button"
                                          disabled={isProcessingBan}
                                          onClick={() => handleBanUser(u.memberId, false)}
                                          className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 shadow-xs disabled:opacity-50"
                                        >
                                          <ShieldCheck className="w-3 h-3" />
                                          Unban
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={isProcessingBan}
                                          onClick={() => {
                                            setBanReason('');
                                            setBanningUser(u);
                                          }}
                                          className="px-2 py-1 bg-slate-700 hover:bg-slate-900 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 shadow-xs disabled:opacity-50"
                                        >
                                          <Ban className="w-3 h-3" />
                                          Ban
                                        </button>
                                      )
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleOpen360Audit(u.memberId)}
                                      className="px-2 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-[10px] font-bold"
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
                    );
                  })()}
                </div>
              </div>
            )}

            {/* TAB 6: AUDIT LOGS (REGISTRATION, LOGIN, FAILED, INCOMPLETE & DEVICE INFO) */}
            {adminActiveTab === 'audit_logs' && (
              <div className="flex-1 flex flex-col p-4 overflow-hidden bg-slate-50 space-y-3">
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
                  <div>
                    <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                      <History className="w-4 h-4 text-amber-600" />
                      <span>Registration & Login Audit Logs ({auditLogs.length})</span>
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      प्रत्येक रजिस्ट्रेशन, लॉगिन प्रयास, असफल/अधूरे रजिस्ट्रेशन, और डिवाइस विवरण का पूर्ण रिकॉर्ड — ताकि कोई यूजर डेटा कभी मिस न हो।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="ID, नाम, ईमेल, डिवाइस खोजें..."
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchAuditLogsData()}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAuditLogs ? 'animate-spin' : ''}`} />
                      <span>रिफ्रेश</span>
                    </button>
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto shrink-0 pb-1">
                  {[
                    { id: 'all', label: `सभी (${auditLogs.length})` },
                    { id: 'registration', label: 'रजिस्ट्रेशन' },
                    { id: 'login', label: 'लॉगिन प्रयास' },
                    { id: 'failed_incomplete', label: 'असफल / अधूरे (Failed & Incomplete)' },
                    { id: 'verification', label: 'KYC Approve/Reject' },
                    { id: 'sync_retry', label: 'Sync Retries' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAuditFilterType(tab.id as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        auditFilterType === tab.id
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Audit Logs Table */}
                <div className="flex-1 overflow-auto bg-white border border-slate-200 rounded-2xl">
                  {(() => {
                    const q = auditSearch.trim().toLowerCase();
                    const filteredLogs = auditLogs.filter((log) => {
                      const matchesFilter =
                        auditFilterType === 'all'
                          ? true
                          : auditFilterType === 'failed_incomplete'
                          ? log.status === 'failed' || log.status === 'incomplete' || log.status === 'rejected'
                          : auditFilterType === 'registration'
                          ? log.eventType === 'registration' || log.eventType === 'sponsor_join'
                          : log.eventType === auditFilterType;
                      if (!matchesFilter) return false;
                      if (!q) return true;
                      return (
                        (log.memberId || '').toLowerCase().includes(q) ||
                        (log.memberName || '').toLowerCase().includes(q) ||
                        (log.identifier || '').toLowerCase().includes(q) ||
                        (log.email || '').toLowerCase().includes(q) ||
                        (log.phone || '').includes(q) ||
                        (log.reason || '').toLowerCase().includes(q) ||
                        (log.deviceSummary || '').toLowerCase().includes(q)
                      );
                    });

                    if (filteredLogs.length === 0) {
                      return (
                        <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                          इस फ़िल्टर में कोई ऑडिट लॉग नहीं मिला।
                        </div>
                      );
                    }

                    return (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600 uppercase font-black text-[10px]">
                          <tr>
                            <th className="py-2.5 px-3">समय (Timestamp)</th>
                            <th className="py-2.5 px-3">इवेंट व स्टेटस</th>
                            <th className="py-2.5 px-3">यूजर / पहचान</th>
                            <th className="py-2.5 px-3">डिवाइस जानकारी</th>
                            <th className="py-2.5 px-3">स्रोत</th>
                            <th className="py-2.5 px-3">विवरण / कारण</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-amber-50/30">
                              <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap font-mono">
                                {new Date(log.timestamp).toLocaleString('hi-IN')}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="flex flex-col gap-1 items-start">
                                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                                    {log.eventType}
                                  </span>
                                  <span
                                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                      log.status === 'success'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : log.status === 'incomplete'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {log.status}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <p className="font-bold text-slate-900">
                                  {log.memberName || log.identifier || 'Unknown'}
                                </p>
                                {log.memberId && (
                                  <p className="font-mono text-[10px] font-black text-blue-700">{log.memberId}</p>
                                )}
                                {(log.email || log.phone) && (
                                  <p className="text-[10px] text-slate-500">
                                    {log.phone} {log.email ? `• ${log.email}` : ''}
                                  </p>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-700">
                                <div className="flex items-center gap-1.5">
                                  <Laptop className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="max-w-[180px] truncate" title={log.deviceSummary}>
                                    {log.deviceSummary || 'Web Browser'}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                  {log.source || 'server'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-slate-700 max-w-xs">
                                {log.reason || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 360° USER AUDIT INSPECTOR MODAL */}
      {inspectModalOpen && selectedUserAudit && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85">
          <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col border border-slate-300 max-h-[94dvh] animate-in zoom-in-95">
            <div className="bg-slate-900 px-4 sm:px-5 py-3 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-300" />
                <h3 className="font-black text-sm sm:text-base">
                  360° पूर्ण विवरण: {selectedUserAudit.user.name} ({selectedUserAudit.user.memberId})
                </h3>
              </div>
              <button
                onClick={() => setInspectModalOpen(false)}
                className="p-1 rounded-full hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
              {/* Profile Card Summary */}
              <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <LiveAvatarFrame
                    frame={selectedUserAudit.user.avatarFrame || 'rainbow_vortex'}
                    profilePic={selectedUserAudit.user.profilePic}
                    name={selectedUserAudit.user.name}
                    size="md"
                  />
                  <div>
                    <p className="text-base font-black text-slate-900">{selectedUserAudit.user.name}</p>
                    <p className="font-mono text-xs font-bold text-blue-700">{selectedUserAudit.user.memberId}</p>
                    <p className="text-slate-600 mt-1">
                      ईमेल: {selectedUserAudit.user.email} | मोबाइल: {selectedUserAudit.user.phone}
                    </p>
                    <p className="text-slate-600">
                      पेमेंट पता: <span className="font-mono font-bold">{selectedUserAudit.user.paymentAddress}</span>
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right space-y-1.5">
                  <div className="flex sm:justify-end flex-wrap gap-1.5">
                    <span
                      className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase ${
                        selectedUserAudit.user.isBanned
                          ? 'bg-slate-900 text-white'
                          : selectedUserAudit.user.verificationStatus === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : selectedUserAudit.user.verificationStatus === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {selectedUserAudit.user.isBanned ? 'BANNED' : selectedUserAudit.user.verificationStatus}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-slate-700">
                    डाउनलाइन: {selectedUserAudit.referralsCount} सदस्य (वेरिफाइड: {selectedUserAudit.approvedReferralsCount})
                  </p>
                  {selectedUserAudit.user.memberId.toUpperCase() !== 'EMO10ADMIN01' && (
                    <div className="flex sm:justify-end flex-wrap gap-1.5 pt-1">
                      {!selectedUserAudit.user.isBanned && selectedUserAudit.user.verificationStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleVerifyUser(selectedUserAudit.user.memberId, 'approve')}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          Approve
                        </button>
                      )}
                      {!selectedUserAudit.user.isBanned && selectedUserAudit.user.verificationStatus !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => setRejectingUser(selectedUserAudit.user)}
                          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          Reject
                        </button>
                      )}
                      {selectedUserAudit.user.isBanned ? (
                        <button
                          type="button"
                          disabled={isProcessingBan}
                          onClick={() => handleBanUser(selectedUserAudit.user.memberId, false)}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          Unban
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isProcessingBan}
                          onClick={() => {
                            setBanReason('');
                            setBanningUser(selectedUserAudit.user);
                          }}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-950 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Ban className="w-3 h-3" />
                          Ban User
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Side-by-side: Original Registration vs Current Profile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                  <h4 className="text-[11px] font-black text-slate-700 uppercase mb-2">
                    मूल रजिस्ट्रेशन विवरण (ORIGINAL FORM DATA)
                  </h4>
                  <div className="space-y-1 text-slate-600">
                    <p>
                      <strong>नाम:</strong> {selectedUserAudit.user.originalRegistration?.name || selectedUserAudit.user.name}
                    </p>
                    <p>
                      <strong>ईमेल:</strong> {selectedUserAudit.user.originalRegistration?.email || selectedUserAudit.user.email}
                    </p>
                    <p>
                      <strong>मोबाइल:</strong> {selectedUserAudit.user.originalRegistration?.phone || selectedUserAudit.user.phone}
                    </p>
                    <p>
                      <strong>पेमेंट पता:</strong> {selectedUserAudit.user.originalRegistration?.paymentAddress || selectedUserAudit.user.paymentAddress}
                    </p>
                    <p>
                      <strong>रजिस्ट्रेशन तारीख:</strong>{' '}
                      {new Date(selectedUserAudit.user.registrationDate).toLocaleString('hi-IN')}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                  <h4 className="text-[11px] font-black text-slate-700 uppercase mb-2">
                    वर्तमान अपडेटेड डेटा (CURRENT ACTIVE DATA)
                  </h4>
                  <div className="space-y-1 text-slate-600">
                    <p>
                      <strong>नाम:</strong> {selectedUserAudit.user.name}
                    </p>
                    <p>
                      <strong>ईमेल:</strong> {selectedUserAudit.user.email}
                    </p>
                    <p>
                      <strong>मोबाइल:</strong> {selectedUserAudit.user.phone}
                    </p>
                    <p>
                      <strong>पेमेंट पता:</strong> {selectedUserAudit.user.paymentAddress}
                    </p>
                    <p>
                      <strong>जॉइनिंग दिनांक (Joining Date):</strong>{' '}
                      <span className="font-mono font-bold text-blue-700">
                        {new Date(selectedUserAudit.user.registrationDate).toISOString().slice(0, 10)}
                      </span>
                    </p>
                    <p>
                      <strong>सुरक्षा प्रश्न:</strong>{' '}
                      <span className="text-slate-800">{selectedUserAudit.user.securityQuestion || 'आपका जन्म स्थान कौन सा है?'}</span>
                    </p>
                    <p>
                      <strong>सुरक्षा गुप्त उत्तर:</strong>{' '}
                      <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        {selectedUserAudit.user.securityAnswer || 'delhi'}
                      </span>
                    </p>
                    <p>
                      <strong>सक्रिय फ्रेम:</strong> {selectedUserAudit.user.avatarFrame || 'fire'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Audit Edit History */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <h4 className="text-[11px] font-black text-slate-700 uppercase mb-2">
                  बदलाव इतिहास (USER EDIT AUDIT LOGS)
                </h4>
                {selectedUserAudit.user.editHistory && selectedUserAudit.user.editHistory.length > 0 ? (
                  <div className="space-y-1.5 divide-y divide-slate-200">
                    {selectedUserAudit.user.editHistory.map((h, i) => (
                      <div key={i} className="pt-1.5 flex items-center justify-between text-[11px]">
                        <div>
                          <span className="font-bold text-slate-800 uppercase">{h.field}:</span>{' '}
                          <span className="text-slate-500 line-through">{String(h.oldValue)}</span> ➔{' '}
                          <span className="font-bold text-emerald-700">{String(h.newValue)}</span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {new Date(h.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 text-[11px]">
                    रजिस्ट्रेशन के बाद यूजर ने कोई जानकारी एडिट नहीं की है।
                  </p>
                )}
              </div>

              {/* Payment UTR & Screenshot if exists */}
              {(selectedUserAudit.user.utrNumber || selectedUserAudit.user.paymentScreenshot) && (
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-[11px] font-black text-slate-700 uppercase">
                      अपलोड किया गया पेमेंट UTR व स्क्रीनशॉट
                    </h4>
                    {selectedUserAudit.user.utrNumber && (
                      <span className="font-mono text-xs font-black bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-lg border border-indigo-200">
                        UTR: {selectedUserAudit.user.utrNumber}
                      </span>
                    )}
                  </div>
                  {selectedUserAudit.user.paymentSubmittedAt && (
                    <p className="text-[10px] text-slate-500">
                      सबमिट समय: {new Date(selectedUserAudit.user.paymentSubmittedAt).toLocaleString('hi-IN')}
                    </p>
                  )}
                  {selectedUserAudit.user.paymentScreenshot && (
                    <img
                      src={selectedUserAudit.user.paymentScreenshot}
                      alt="Payment Screenshot"
                      className="max-h-60 rounded-xl border border-slate-300 object-contain mx-auto"
                    />
                  )}
                </div>
              )}

              {/* Admin Direct Password Reset Tool */}
              <div className="bg-indigo-50/80 p-4 rounded-2xl border border-indigo-200 space-y-2">
                <div className="flex items-center gap-1.5">
                  <Key className="w-4 h-4 text-indigo-700" />
                  <h4 className="text-[11px] font-black text-indigo-950 uppercase">
                    एडमिन डायरेक्ट पासवर्ड रीसेट (DIRECT PASSWORD RESET)
                  </h4>
                </div>
                <p className="text-[11px] text-indigo-900/80">
                  यदि सदस्य पासवर्ड भूल गया हो तो एडमिन यहाँ से सीधे नया पासवर्ड सेट कर सकता है:
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="नया पासवर्ड दर्ज करें (कम से कम 6 अक्षर)..."
                    value={adminResetPasswordInput}
                    onChange={(e) => setAdminResetPasswordInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-indigo-300 text-xs font-mono font-bold bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAdminResetPassword(selectedUserAudit.user.memberId)}
                    disabled={isAdminResettingPwd || !adminResetPasswordInput.trim()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-xs transition-all disabled:opacity-40 shrink-0"
                  >
                    {isAdminResettingPwd ? 'रीसेट हो रहा...' : 'पासवर्ड बदलें'}
                  </button>
                </div>
                {adminResetSuccess && (
                  <p className="text-emerald-700 font-bold text-[11px] mt-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{adminResetSuccess}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="p-3 bg-slate-100 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setInspectModalOpen(false)}
                className="px-4 py-2 bg-slate-800 text-white font-bold text-xs rounded-xl"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT SCREENSHOT VIEWER MODAL */}
      {viewScreenshotUrl && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 bg-black/92">
          <div className="relative max-w-xl w-full bg-slate-900 rounded-2xl p-4 flex flex-col items-center">
            <button
              onClick={() => setViewScreenshotUrl(null)}
              className="absolute top-3 right-3 p-1.5 bg-white/20 hover:bg-white/30 text-white rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
            <h4 className="text-white text-xs font-bold uppercase mb-3">पेमेंट स्क्रीनशॉट सत्यापन</h4>
            <img
              src={viewScreenshotUrl}
              alt="Verification Screenshot"
              className="max-h-[75vh] w-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectingUser && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 bg-black/80">
          <div className="bg-white text-slate-900 rounded-2xl p-5 max-w-sm w-full space-y-3">
            <h4 className="font-bold text-sm text-slate-900">
              {rejectingUser.name} का सत्यापन अस्वीकार करें
            </h4>
            <p className="text-xs text-slate-600">
              अस्वीकृति का कारण दर्ज करें ताकि यूजर को स्पष्ट सूचना मिल सके:
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="उदा. अधूरा पेमेंट स्क्रीनशॉट या गलत UTR..."
              className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-900 bg-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectingUser(null)}
                className="flex-1 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={() =>
                  handleVerifyUser(rejectingUser.memberId, 'reject', rejectReason)
                }
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl"
              >
                रिजेक्ट करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BAN USER CONFIRMATION MODAL */}
      {banningUser && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 bg-black/80">
          <div className="bg-white text-slate-900 rounded-2xl p-5 max-w-sm w-full space-y-3 border border-slate-200 shadow-2xl">
            <div className="flex items-center gap-2 text-slate-900">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Ban className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-sm truncate">
                  {banningUser.name} को बैन करें (Ban)
                </h4>
                <p className="font-mono text-[11px] text-slate-500">{banningUser.memberId}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              बैन करने पर यह यूजर तुरंत लॉगआउट हो जाएगा और दोबारा लॉगिन या इसी मोबाइल/ईमेल से नया रजिस्ट्रेशन नहीं कर सकेगा (आप बाद में Unban कर सकते हैं):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                'फर्जी पेमेंट स्क्रीनशॉट',
                'गलत / डुप्लिकेट विवरण',
                'स्पैम / नियम उल्लंघन',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBanReason(preset)}
                  className="text-[10.5px] font-bold px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="बैन करने का कारण लिखें..."
              className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-medium"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isProcessingBan}
                onClick={() => {
                  setBanningUser(null);
                  setBanReason('');
                }}
                className="flex-1 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={isProcessingBan}
                onClick={() => handleBanUser(banningUser.memberId, true, banReason)}
                className="flex-1 py-2 bg-slate-900 hover:bg-black text-white text-xs font-black rounded-xl disabled:opacity-50"
              >
                {isProcessingBan ? 'बैन हो रहा है...' : 'बैन कन्फर्म करें'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ZOOMED CHAT IMAGE MODAL */}
      {zoomedChatImage && (
        <div className="fixed inset-0 z-80 flex items-center justify-center p-3 bg-black/92">
          <div className="relative max-w-2xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setZoomedChatImage(null)}
              className="absolute -top-10 right-0 p-1.5 rounded-full bg-white/20 text-white hover:bg-white/40"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomedChatImage}
              alt="Enlarged chat media"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/20"
            />
          </div>
        </div>
      )}

      {/* 1-CLICK CROSS-SITE SYNC CODE MODAL */}
      {syncModalMode && (
        <div className="fixed inset-0 z-80 flex items-center justify-center p-3 bg-slate-950/88">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in zoom-in-95">
            <div className="bg-gradient-to-r from-indigo-900 to-slate-900 px-5 py-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                {syncModalMode === 'export' ? (
                  <Copy className="w-4 h-4 text-amber-300" />
                ) : (
                  <ClipboardPaste className="w-4 h-4 text-emerald-300" />
                )}
                <h3 className="font-black text-sm">
                  {syncModalMode === 'export'
                    ? 'सिंक कोड कॉपी करें (Export Snapshot)'
                    : 'सिंक कोड पेस्ट कर मर्ज करें (Import Snapshot)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSyncModalMode(null)}
                className="p-1 rounded-full hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 text-xs">
              <p className="text-slate-600 leading-relaxed">
                {syncModalMode === 'export'
                  ? `नीचे दिया गया कोड ${users.length} सदस्यों व ऑडिट लॉग्स का पूरा सुरक्षित स्नैपशॉट है। इसे कॉपी करके दूसरे ब्राउज़र या AI Studio Admin Panel में "सिंक कोड पेस्ट" बटन से तुरंत मर्ज करें:`
                  : 'GitHub Pages या दूसरे डिवाइस के Admin Panel से कॉपी किया गया EMO-SYNC-V1 कोड (या JSON) नीचे पेस्ट करें। कोई भी पुराना डेटा डिलीट नहीं होगा:'}
              </p>

              <textarea
                rows={5}
                readOnly={syncModalMode === 'export'}
                value={syncCodeText}
                onChange={(e) => setSyncCodeText(e.target.value)}
                placeholder="यहाँ EMO-SYNC-V1:... कोड पेस्ट करें"
                className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 font-mono text-[11px] focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSyncModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold"
                >
                  बंद करें
                </button>
                {syncModalMode === 'export' ? (
                  <button
                    type="button"
                    onClick={() => {
                      navigator?.clipboard?.writeText(syncCodeText).catch(() => {});
                      setBackupMsg(`✅ ${users.length} यूज़र्स का सिंक कोड क्लिपबोर्ड में कॉपी हो गया!`);
                      setSyncModalMode(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>पूरा कोड कॉपी करें</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isImportingSyncCode || !syncCodeText.trim()}
                    onClick={handleImportSyncCode}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black flex items-center gap-1.5"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>{isImportingSyncCode ? 'मर्ज हो रहा...' : 'अभी मर्ज व सेव करें'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AUTO-OPENING COMPLETE INCOMING USER REGISTRATION FORM MODAL (Any Device -> Admin Panel) */}
      {isAuthenticated && incomingFormQueue.length > 0 && (() => {
        const safeIdx = Math.max(0, Math.min(incomingFormIndex, incomingFormQueue.length - 1));
        const activeForm = incomingFormQueue[safeIdx];
        if (!activeForm) return null;
        const linkedUser = users.find(
          (u) => u.memberId.toUpperCase() === activeForm.memberId.toUpperCase()
        );
        const mergedShot = activeForm.paymentScreenshot || linkedUser?.paymentScreenshot;
        const mergedAvatar = activeForm.profilePic || linkedUser?.profilePic;
        const mergedSecQ = activeForm.securityQuestion || linkedUser?.securityQuestion;
        const liveStatus = linkedUser?.verificationStatus || activeForm.verificationStatus;
        const isLiveBanned = Boolean(linkedUser?.isBanned || activeForm.isBanned);
        const typeTitle =
          activeForm.submissionType === 'sponsor_join'
            ? 'स्पॉन्सर द्वारा नया मेंबर जॉइन फॉर्म'
            : activeForm.submissionType === 'payment_utr'
            ? 'नया पेमेंट UTR / स्क्रीनशॉट प्रूफ फॉर्म'
            : 'नया यूज़र रजिस्ट्रेशन फॉर्म प्राप्त हुआ!';
        const formattedDate = (() => {
          try {
            return new Date(activeForm.submittedAt).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });
          } catch {
            return activeForm.submittedAt;
          }
        })();
        const copyField = (val: string, label: string) => {
          if (!val) return;
          navigator?.clipboard?.writeText(val).catch(() => {});
          showAdminToast('success', `${label} कॉपी हो गया: ${val}`);
        };
        const dismissCurrentForm = async (markSeen: boolean) => {
          const rid = activeForm.responseId;
          if (markSeen) {
            await handleMarkResponseSeen(rid);
          }
          setIncomingFormQueue((prev) => {
            const next = prev.filter((item) => item.responseId !== rid);
            setIncomingFormIndex((i) => Math.max(0, Math.min(i, next.length - 1)));
            return next;
          });
          setInlineFormRejectOpen(false);
          setInlineFormRejectReason('');
        };

        return (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/88">
            <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden border border-slate-200 shadow-2xl">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-blue-700 via-blue-800 to-slate-900 text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
                    <BellRing className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-sm sm:text-base leading-tight truncate">
                      {typeTitle}
                    </h3>
                    <p className="text-[11px] text-blue-100 font-mono truncate tabular-nums">
                      ID: {activeForm.responseId} · {formattedDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {incomingFormQueue.length > 1 && (
                    <div className="flex items-center gap-1 bg-white/15 rounded-lg px-1.5 py-0.5 text-xs font-extrabold tabular-nums">
                      <button
                        type="button"
                        disabled={safeIdx === 0}
                        onClick={() => {
                          setIncomingFormIndex((i) => Math.max(0, i - 1));
                          setInlineFormRejectOpen(false);
                        }}
                        className="p-0.5 rounded hover:bg-white/20 disabled:opacity-40"
                        title="पिछला फॉर्म"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span>
                        {safeIdx + 1} / {incomingFormQueue.length}
                      </span>
                      <button
                        type="button"
                        disabled={safeIdx >= incomingFormQueue.length - 1}
                        onClick={() => {
                          setIncomingFormIndex((i) =>
                            Math.min(incomingFormQueue.length - 1, i + 1)
                          );
                          setInlineFormRejectOpen(false);
                        }}
                        className="p-0.5 rounded hover:bg-white/20 disabled:opacity-40"
                        title="अगला फॉर्म"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setAutoOpenNewForms((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border ${
                      autoOpenNewForms
                        ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-100'
                        : 'bg-slate-800 border-slate-600 text-slate-300'
                    }`}
                    title="Auto-Open पॉपअप ON/OFF करें"
                  >
                    Auto: {autoOpenNewForms ? 'ON' : 'OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIncomingFormQueue([]);
                      setIncomingFormIndex(0);
                      setInlineFormRejectOpen(false);
                    }}
                    className="p-1.5 rounded-lg bg-white/15 hover:bg-rose-600 text-white transition-colors"
                    title="बंद करें"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Complete Registration Form Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50">
                {/* Identity Summary Row */}
                <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    {mergedAvatar ? (
                      <img
                        src={mergedAvatar}
                        alt={activeForm.name}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-blue-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-black text-lg flex items-center justify-center shrink-0">
                        {(activeForm.name || 'U').trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="font-black text-base sm:text-lg text-slate-900 truncate">
                        {activeForm.name}
                      </h4>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <button
                          type="button"
                          onClick={() => copyField(activeForm.memberId, 'Member ID')}
                          className="inline-flex items-center gap-1 font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100"
                        >
                          <span>{activeForm.memberId}</span>
                          <Copy className="w-3 h-3" />
                        </button>
                        {activeForm.username && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            @{activeForm.username}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black tabular-nums">
                      ₹{activeForm.planAmount}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border ${
                        isLiveBanned
                          ? 'bg-slate-900 text-white border-slate-900'
                          : liveStatus === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : liveStatus === 'rejected'
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      {isLiveBanned
                        ? 'BANNED'
                        : liveStatus === 'approved'
                        ? 'APPROVED'
                        : liveStatus === 'rejected'
                        ? 'REJECTED'
                        : 'PENDING KYC'}
                    </span>
                  </div>
                </div>

                {/* All Submitted Form Fields (2-Column Responsive Sheet) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-blue-600" /> मोबाइल नंबर
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-sm text-slate-900 truncate tabular-nums">
                        {activeForm.phone || '—'}
                      </span>
                      {activeForm.phone && (
                        <button
                          type="button"
                          onClick={() => copyField(activeForm.phone, 'मोबाइल नंबर')}
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <Mail className="w-3 h-3 text-blue-600" /> ईमेल पता
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-bold text-xs sm:text-sm text-slate-900 break-all">
                        {activeForm.email || '—'}
                      </span>
                      {activeForm.email && (
                        <button
                          type="button"
                          onClick={() => copyField(activeForm.email, 'ईमेल')}
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-emerald-600" /> स्पॉन्सर ID व नाम
                    </div>
                    <div className="mt-1 text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                      <span className="font-mono text-blue-700">{activeForm.sponsorId}</span>
                      {activeForm.sponsorName ? ` · ${activeForm.sponsorName}` : ''}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <Briefcase className="w-3 h-3 text-amber-600" /> चुना गया प्लान व राशि
                    </div>
                    <div className="mt-1 text-xs sm:text-sm font-extrabold text-slate-900 truncate tabular-nums">
                      {activeForm.planName} (₹{activeForm.planAmount})
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <CreditCard className="w-3 h-3 text-indigo-600" /> पेमेंट UPI / अकाउंट (
                      {activeForm.accountHolderType === 'parent' ? 'Parent/अभिभावक' : 'Self/स्वयं'})
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs sm:text-sm text-slate-900 break-all">
                        {activeForm.paymentAddress || '—'}
                      </span>
                      {activeForm.paymentAddress && (
                        <button
                          type="button"
                          onClick={() => copyField(activeForm.paymentAddress, 'UPI ID')}
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <FileText className="w-3 h-3 text-rose-600" /> UTR / ट्रांज़ैक्शन नंबर
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-xs sm:text-sm text-slate-900 break-all">
                        {activeForm.utrNumber || 'अभी दर्ज नहीं'}
                      </span>
                      {activeForm.utrNumber && (
                        <button
                          type="button"
                          onClick={() => copyField(activeForm.utrNumber!, 'UTR नंबर')}
                          className="p-1 rounded hover:bg-slate-100 text-slate-500 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {mergedSecQ && (
                    <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0 sm:col-span-2">
                      <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                        <HelpCircle className="w-3 h-3 text-slate-500" /> सुरक्षा प्रश्न (पासवर्ड गोपनीय)
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-800">{mergedSecQ}</div>
                    </div>
                  )}

                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-0 sm:col-span-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Smartphone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate font-semibold">
                        डिवाइस: {activeForm.deviceSummary || 'वेब डिवाइस'}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate font-mono text-[10.5px]">
                        {activeForm.sourceHost || 'EmoneyO Live'}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Payment Screenshot Proof Section */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-blue-600" />
                      पेमेंट प्रूफ स्क्रीनशॉट
                    </span>
                    {mergedShot && (
                      <button
                        type="button"
                        onClick={() => setViewScreenshotUrl(mergedShot)}
                        className="text-[11px] font-extrabold text-blue-700 hover:underline flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> बड़ा देखें
                      </button>
                    )}
                  </div>
                  {mergedShot ? (
                    <button
                      type="button"
                      onClick={() => setViewScreenshotUrl(mergedShot)}
                      className="w-full bg-slate-100 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center max-h-60 hover:opacity-95 transition-opacity"
                    >
                      <img
                        src={mergedShot}
                        alt="Payment Proof Screenshot"
                        className="max-h-60 w-auto object-contain"
                      />
                    </button>
                  ) : (
                    <div className="rounded-xl bg-slate-100 border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 font-semibold">
                      {activeForm.hasScreenshot
                        ? 'स्क्रीनशॉट संलग्न किया गया था (साइज सीमा के कारण 360° ऑडिट या मूल डिवाइस में देखें)।'
                        : 'यूज़र ने अभी पेमेंट स्क्रीनशॉट अपलोड नहीं किया है।'}
                    </div>
                  )}
                </div>

                {/* Inline Rejection Reason Input */}
                {inlineFormRejectOpen && (
                  <div className="bg-rose-50 rounded-2xl p-3.5 border border-rose-200 space-y-2">
                    <label className="block text-xs font-black text-rose-900">
                      अस्वीकृति (Reject) का कारण लिखें:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'गलत / अधूरा UTR नंबर',
                        'पेमेंट स्क्रीनशॉट स्पष्ट नहीं',
                        'पेमेंट प्राप्त नहीं हुआ',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setInlineFormRejectReason(preset)}
                          className="text-[10.5px] font-bold px-2 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-200"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={inlineFormRejectReason}
                      onChange={(e) => setInlineFormRejectReason(e.target.value)}
                      placeholder="कारण दर्ज करें..."
                      className="w-full p-2 rounded-xl border border-rose-300 bg-white text-slate-900 text-xs font-medium"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setInlineFormRejectOpen(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 bg-white text-slate-700"
                      >
                        रद्द
                      </button>
                      <button
                        type="button"
                        disabled={isProcessingFormAction}
                        onClick={async () => {
                          setIsProcessingFormAction(true);
                          try {
                            await handleVerifyUser(
                              activeForm.memberId,
                              'reject',
                              inlineFormRejectReason.trim() || 'पेमेंट सत्यापन में विसंगति।'
                            );
                          } finally {
                            setIsProcessingFormAction(false);
                          }
                        }}
                        className="px-4 py-1.5 rounded-lg text-xs font-black bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white"
                      >
                        {isProcessingFormAction ? 'हो रहा है...' : 'पक्का रिजेक्ट करें'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Instant Action Footer */}
              <div className="bg-white border-t border-slate-200 px-3.5 sm:px-5 py-3 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="col-span-2 grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    disabled={isProcessingFormAction || isLiveBanned}
                    onClick={async () => {
                      setIsProcessingFormAction(true);
                      try {
                        await handleVerifyUser(activeForm.memberId, 'approve');
                      } finally {
                        setIsProcessingFormAction(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black shadow-xs"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Approve</span>
                  </button>

                  <button
                    type="button"
                    disabled={isProcessingFormAction || isLiveBanned}
                    onClick={() => setInlineFormRejectOpen((v) => !v)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black shadow-xs"
                  >
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Reject</span>
                  </button>

                  <button
                    type="button"
                    disabled={isProcessingFormAction}
                    onClick={() => {
                      const target = linkedUser || cloudInboxDocToUser(activeForm);
                      setBanningUser(target);
                      setBanReason('');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-black"
                  >
                    <Ban className="w-3.5 h-3.5 shrink-0" />
                    <span>Ban</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void handleOpen360Audit(activeForm.memberId);
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>360° Audit</span>
                </button>

                <button
                  type="button"
                  onClick={() => void dismissCurrentForm(true)}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-extrabold"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {incomingFormQueue.length > 1 ? 'देखा गया → अगला' : 'देखा गया (Mark Seen)'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
