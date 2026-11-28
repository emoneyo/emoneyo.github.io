import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Check,
  X,
  Search,
  Filter,
  Eye,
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
  Cloud,
  Download,
  FileSpreadsheet,
  History,
  Laptop,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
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
} from '../types';
import { EmoLogo, EmoneyOSpan } from './EmoLogo';
import { LiveAvatarFrame, ALL_AVATAR_FRAMES } from './LiveAvatarFrame';
import { api } from '../services/api';
import { auth, signInWithGoogle, connectGoogleSheets, getSheetsAccessToken } from '../firebase';
import {
  fetchAllCloudDataForAdmin,
  pushAllUsersToCloudAdmin,
  isCurrentAuthAdmin,
} from '../services/firebaseSync';
import {
  syncAllMembersToGoogleSheet,
  readGoogleSheetRows,
  upsertSingleMemberInGoogleSheet,
  SheetRowView,
} from '../services/googleSheets';
import { readFileAsCompressedDataUrl } from '../utils/imageCompress';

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

  // Users list & filters
  const [users, setUsers] = useState<User[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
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

  // Admin CMS Settings Tab
  const [adminActiveTab, setAdminActiveTab] = useState<'users' | 'sheets' | 'audit_logs' | 'settings' | 'broadcast' | 'iois_monitor'>('users');
  const [settingsForm, setSettingsForm] = useState<SystemSettings>(systemSettings);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [settingsSuccess, setSettingsSuccess] = useState<string>('');

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditFilterType, setAuditFilterType] = useState<'all' | 'registration' | 'login' | 'failed_incomplete' | 'verification' | 'sync_retry'>('all');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [isLoadingAuditLogs, setIsLoadingAuditLogs] = useState<boolean>(false);

  // Google Sheets Live Integration State (OAuth access token stays strictly in memory)
  const [sheetsToken, setSheetsToken] = useState<string | null>(() => getSheetsAccessToken());
  const [sheetRows, setSheetRows] = useState<SheetRowView[]>([]);
  const [sheetTabName, setSheetTabName] = useState<string>('Members');
  const [sheetUrl, setSheetUrl] = useState<string>('');
  const [isSyncingSheets, setIsSyncingSheets] = useState<boolean>(false);
  const [sheetsMsg, setSheetsMsg] = useState<string>('');
  const [sheetsErr, setSheetsErr] = useState<string>('');
  const [confirmSheetOverwriteOpen, setConfirmSheetOverwriteOpen] = useState<boolean>(false);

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

  // Firebase Cloud 2-Way Union Sync & JSON Backup State
  const [cloudAdminEmail, setCloudAdminEmail] = useState<string>(
    isCurrentAuthAdmin() ? auth.currentUser?.email || 'newuserhelpline@gmail.com' : ''
  );
  const [isSyncingFirebase, setIsSyncingFirebase] = useState<boolean>(false);
  const [firebaseSyncMsg, setFirebaseSyncMsg] = useState<string>('');
  const [firebaseSyncErr, setFirebaseSyncErr] = useState<string>('');
  const backupJsonInputRef = useRef<HTMLInputElement | null>(null);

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

  useEffect(() => {
    setSettingsForm(systemSettings);
  }, [systemSettings]);

  const handleSliderPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if ((settingsForm.homeSliderPhotos || []).length >= 7) {
      alert('अधिकतम 7 स्लाइडर फोटो ही जोड़े जा सकते हैं।');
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
      alert('स्लाइडर फोटो पढ़ने में समस्या आई।');
    }
    e.target.value = '';
  };

  const handleAddSliderUrl = () => {
    const cleanUrl = sliderUrlInput.trim();
    if (!cleanUrl) return;
    if ((settingsForm.homeSliderPhotos || []).length >= 7) {
      alert('अधिकतम 7 स्लाइडर फोटो ही जोड़े जा सकते हैं।');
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
      alert('फोटो अपलोड में समस्या आई।');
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
      alert('फोटो अपलोड में समस्या आई।');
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

  // Rejection modal
  const [rejectingUser, setRejectingUser] = useState<User | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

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

  const isAutoSyncingRef = useRef<boolean>(false);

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

  const handleRefreshSheetRows = async (tokenOverride?: string, sheetIdOverride?: string) => {
    const token = tokenOverride || sheetsToken || getSheetsAccessToken();
    const sheetId = sheetIdOverride || settingsForm.googleSheetId || systemSettings.googleSheetId;
    if (!token || !sheetId) return;
    setIsSyncingSheets(true);
    setSheetsErr('');
    try {
      const res = await readGoogleSheetRows(token, sheetId);
      setSheetRows(res.rows);
      setSheetTabName(res.tabName);
      setSheetUrl(res.spreadsheetUrl);
    } catch (err: any) {
      setSheetsErr(`Sheet डेटा पढ़ने में त्रुटि: ${err?.message || 'कृपया पुनः कनेक्ट करें'}`);
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const handleConnectGoogleSheets = async () => {
    setSheetsErr('');
    setSheetsMsg('');
    setIsSyncingSheets(true);
    try {
      const { accessToken } = await connectGoogleSheets();
      setSheetsToken(accessToken);
      const existingSheetId = settingsForm.googleSheetId || systemSettings.googleSheetId;
      if (existingSheetId) {
        await handleRefreshSheetRows(accessToken, existingSheetId);
        setSheetsMsg('✅ Google Sheets सुरक्षित रूप से कनेक्ट हो गया!');
      } else {
        setSheetsMsg('✅ Google Sheets कनेक्ट हो गया! अब "Auto-Generate & Sync Google Sheet" पर क्लिक करें।');
      }
    } catch (err: any) {
      setSheetsErr(
        err?.message?.includes('popup-closed-by-user')
          ? 'Google साइन-इन पॉपअप बंद हो गया। कृपया पुनः प्रयास करें।'
          : `Google Sheets कनेक्शन त्रुटि: ${err?.message || 'कृपया पुनः प्रयास करें'}`
      );
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const handleExecuteSheetSync = async () => {
    const token = sheetsToken || getSheetsAccessToken();
    if (!token) {
      setConfirmSheetOverwriteOpen(false);
      await handleConnectGoogleSheets();
      return;
    }
    setConfirmSheetOverwriteOpen(false);
    setIsSyncingSheets(true);
    setSheetsErr('');
    setSheetsMsg('');
    try {
      const existingSheetId = settingsForm.googleSheetId || systemSettings.googleSheetId;
      const result = await syncAllMembersToGoogleSheet(token, users, existingSheetId);
      setSheetUrl(result.spreadsheetUrl);
      setSheetTabName(result.tabName);

      const updatedSettings: SystemSettings = {
        ...settingsForm,
        googleSheetId: result.spreadsheetId,
        googleSheetTitle: result.spreadsheetTitle,
        googleSheetUpdatedAt: result.updatedAt,
      };
      setSettingsForm(updatedSettings);
      const saveRes = await api.updateSettings({
        googleSheetId: result.spreadsheetId,
        googleSheetTitle: result.spreadsheetTitle,
        googleSheetUpdatedAt: result.updatedAt,
      });
      if (saveRes?.settings) {
        onUpdateSettings(saveRes.settings);
      } else {
        onUpdateSettings(updatedSettings);
      }

      await handleRefreshSheetRows(token, result.spreadsheetId);
      setSheetsMsg(
        `✅ Google Sheet सफलतापूर्वक सिंक हुई! कुल ${result.rowsCount} सदस्य "${result.spreadsheetTitle}" में अपडेट किए गए।`
      );
    } catch (err: any) {
      setSheetsErr(`Google Sheet सिंक विफल: ${err?.message || 'कृपया पुनः Google साइन-इन करें'}`);
    } finally {
      setIsSyncingSheets(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      fetchAllMessages();
      fetchAuditLogsData(true);
      const interval = setInterval(() => {
        fetchAllMessages();
        if (adminActiveTab === 'users') {
          fetchAdminUsers(true);
        } else if (adminActiveTab === 'iois_monitor') {
          fetchIoisMonitorData();
        } else if (adminActiveTab === 'audit_logs') {
          fetchAuditLogsData(true);
        }
      }, 6000);
      return () => clearInterval(interval);
    }
  }, [isOpen, isAuthenticated, selectedChatUser, adminActiveTab]);

  // Listen for Firebase Admin Auth state & keep sheets token synced in memory
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser?.emailVerified && fbUser.email?.toLowerCase() === 'newuserhelpline@gmail.com') {
        setCloudAdminEmail(fbUser.email || 'newuserhelpline@gmail.com');
      } else {
        setCloudAdminEmail('');
      }
      setSheetsToken(getSheetsAccessToken());
    });
    return () => unsub();
  }, []);

  // Full 2-Way Non-Destructive Union Sync between Server + LocalStorage + Firebase Firestore
  const handleFirebaseAdminSync = async (interactive = true) => {
    setFirebaseSyncErr('');
    setFirebaseSyncMsg('');
    setIsSyncingFirebase(true);
    try {
      if (!isCurrentAuthAdmin()) {
        if (!interactive) {
          setIsSyncingFirebase(false);
          return;
        }
        const fbUser = await signInWithGoogle();
        if (!fbUser.emailVerified || fbUser.email?.toLowerCase() !== 'newuserhelpline@gmail.com') {
          setFirebaseSyncErr(
            `केवल एडमिन Google खाता (newuserhelpline@gmail.com) ही सभी डेटा सिंक कर सकता है। वर्तमान ईमेल: ${fbUser.email || 'अज्ञात'}`
          );
          return;
        }
        setCloudAdminEmail(fbUser.email);
      }

      // 1. Pull all durable records from Firebase Firestore
      const cloudData = await fetchAllCloudDataForAdmin();

      // 2. Collect any locally cached users from browser localStorage
      const cachedLocalUsers = api.getCachedLocalUsers();

      // 3. Merge everything non-destructively into server DB
      const mergeRes = await api.cloudMerge({
        users: [...cloudData.users, ...cachedLocalUsers],
        messages: cloudData.messages,
        directMessages: cloudData.directMessages,
        contactInquiries: cloudData.contactInquiries,
        settings: cloudData.settings,
      });

      const unifiedUsers = mergeRes.users || [];
      if (mergeRes.users) {
        setUsers(mergeRes.users);
      } else {
        await fetchAdminUsers();
      }

      // 4. Push union of all users & current settings back up to Firebase Firestore
      const effectiveSettings = {
        ...systemSettings,
        ...(cloudData.settings || {}),
        ...settingsForm,
      };
      const pushedCount = await pushAllUsersToCloudAdmin(unifiedUsers, effectiveSettings);

      if (cloudData.settings) {
        setSettingsForm((prev) => ({ ...prev, ...cloudData.settings }));
        onUpdateSettings(effectiveSettings);
      }

      await fetchAllMessages();
      setFirebaseSyncMsg(
        `✅ Firebase सिंक पूरा! कुल ${unifiedUsers.length} यूज़र्स सुरक्षित (Cloud से प्राप्त: ${cloudData.users.length}, Cloud पर अपडेट: ${pushedCount})।`
      );
    } catch (err: any) {
      setFirebaseSyncErr(
        err?.message?.includes('popup-closed-by-user')
          ? 'Google साइन-इन विंडो बंद हो गई। कृपया पुनः प्रयास करें।'
          : `Firebase सिंक में त्रुटि: ${err?.message || 'कृपया पुनः प्रयास करें'}`
      );
    } finally {
      setIsSyncingFirebase(false);
    }
  };

  // Download full platform JSON backup
  const handleDownloadJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'EmoneyO',
      users,
      settings: settingsForm,
      messages: allMessages,
      directMessages: ioisMonitorData?.dmConversations?.flatMap((c) => c.messages) || [],
      contactInquiries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emoneyo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFirebaseSyncMsg(`✅ ${users.length} यूज़र्स का JSON बैकअप डाउनलोड हो गया!`);
  };

  // Upload & non-destructively restore JSON backup
  const handleUploadJsonBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setIsSyncingFirebase(true);
        setFirebaseSyncErr('');
        const parsed = JSON.parse(reader.result as string);
        const importedUsers: User[] = Array.isArray(parsed?.users)
          ? parsed.users
          : Array.isArray(parsed)
          ? parsed
          : [];
        const mergeRes = await api.cloudMerge({
          users: importedUsers,
          messages: Array.isArray(parsed?.messages) ? parsed.messages : undefined,
          directMessages: Array.isArray(parsed?.directMessages) ? parsed.directMessages : undefined,
          contactInquiries: Array.isArray(parsed?.contactInquiries) ? parsed.contactInquiries : undefined,
          settings: parsed?.settings || null,
        });
        if (mergeRes.users) setUsers(mergeRes.users);
        if (isCurrentAuthAdmin() && mergeRes.users) {
          await pushAllUsersToCloudAdmin(mergeRes.users, parsed?.settings || settingsForm);
        }
        setFirebaseSyncMsg(
          `✅ बैकअप रीस्टोर सफल! नए जोड़े गए: ${mergeRes.addedUsers || 0}, कुल यूज़र्स: ${mergeRes.totalUsers || users.length}`
        );
      } catch {
        setFirebaseSyncErr('अमान्य JSON बैकअप फ़ाइल। कृपया सही बैकअप फ़ाइल चुनें।');
      } finally {
        setIsSyncingFirebase(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Handle Admin Password Verification
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsVerifyingPassword(true);

    try {
      const data = await api.adminLogin(adminPasswordInput);
      if (data.success) {
        setIsAuthenticated(true);
        setAdminPasswordInput('');
        // First auto-merge any locally cached registrations non-destructively
        const localCached = api.getCachedLocalUsers();
        if (localCached.length > 0) {
          await api.cloudMerge({ users: localCached }).catch(() => {});
        }
        await fetchAdminUsers();
        await fetchAllMessages();
        await fetchAuditLogsData();
        // If Admin Google is already signed in, auto-sync from Firebase Firestore
        if (isCurrentAuthAdmin()) {
          handleFirebaseAdminSync(false);
        }
      } else {
        // Strict security: Never expose password in error!
        setLoginError('गलत पासवर्ड! कृपया सही एडमिन सुरक्षा पासवर्ड दर्ज करें।');
      }
    } catch (err) {
      setLoginError('सर्वर से संपर्क करने में समस्या आई।');
    } finally {
      setIsVerifyingPassword(false);
    }
  };

  // Fetch Users (with auto local-cache merge & live Firebase Firestore 2-way sync if Admin Google signed in)
  const fetchAdminUsers = async (silent = false) => {
    if (!silent) setIsLoadingUsers(true);
    try {
      const cached = api.getCachedLocalUsers();
      if (cached.length > 0) {
        await api.cloudMerge({ users: cached }).catch(() => {});
      }

      const data = await api.getAdminUsers();
      let currentUsers: User[] = data.success && data.users ? data.users : [];
      if (currentUsers.length > 0) {
        setUsers(currentUsers);
      }

      if (isCurrentAuthAdmin() && !isAutoSyncingRef.current) {
        isAutoSyncingRef.current = true;
        try {
          const cloudData = await fetchAllCloudDataForAdmin();
          if (cloudData.users.length > 0 || cached.length > 0) {
            const mergeRes = await api.cloudMerge({
              users: [...cloudData.users, ...cached],
              messages: cloudData.messages,
              directMessages: cloudData.directMessages,
              contactInquiries: cloudData.contactInquiries,
              auditLogs: cloudData.auditLogs,
              settings: cloudData.settings,
            });
            if (mergeRes?.users) {
              currentUsers = mergeRes.users;
              setUsers(mergeRes.users);
            }
          }
          // Push any newly registered server users back to Firestore if needed
          if (currentUsers.length > cloudData.users.length) {
            await pushAllUsersToCloudAdmin(currentUsers, settingsForm);
          }
        } catch {
          // keep server list if offline
        } finally {
          isAutoSyncingRef.current = false;
        }
      }
    } catch (err) {
      console.error('Error fetching admin users:', err);
    } finally {
      if (!silent) setIsLoadingUsers(false);
    }
  };

  // Approve or Reject User (self-healing if user came from Firestore/cache and wasn't yet on container disk)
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
        setUsers((prev) =>
          prev.map((u) => (u.memberId === memberId ? data.user : u))
        );
        if (selectedUserAudit && selectedUserAudit.user.memberId === memberId) {
          setSelectedUserAudit((prev) => (prev ? { ...prev, user: data.user } : null));
        }
        if (isCurrentAuthAdmin()) {
          pushAllUsersToCloudAdmin([data.user], settingsForm).catch(() => {});
        }
        // Live update in-app Google Sheet row view & remote Google Sheet
        const token = sheetsToken || getSheetsAccessToken();
        const activeSheetId = settingsForm.googleSheetId || systemSettings.googleSheetId;
        if (token && activeSheetId) {
          upsertSingleMemberInGoogleSheet(token, activeSheetId, data.user).then(() => {
            if (adminActiveTab === 'sheets') {
              handleRefreshSheetRows(token, activeSheetId);
            }
          }).catch(() => {});
        }
        setSheetRows((prev) =>
          prev.map((r) =>
            r.memberId.toUpperCase() === memberId.toUpperCase()
              ? {
                  ...r,
                  verificationStatus: data.user.verificationStatus,
                  rejectionReason: data.user.rejectionReason || '',
                }
              : r
          )
        );
        fetchAuditLogsData(true);
        setRejectingUser(null);
        setRejectReason('');
      } else {
        alert(data?.message || 'स्टेटस अपडेट करने में समस्या आई।');
      }
    } catch {
      alert('स्टेटस अपडेट करने में समस्या आई।');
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
    } catch (err) {
      alert('सेटिंग्स सहेजने में समस्या आई।');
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
    } catch (err) {
      alert('संदेश भेजने में त्रुटि आई।');
    } finally {
      setIsSendingMsg(false);
    }
  };

  // Admin Direct Password Reset
  const handleAdminResetPassword = async (memberId: string) => {
    if (!adminResetPasswordInput || adminResetPasswordInput.length < 6) {
      alert('कृपया न्यूनतम 6 अक्षरों का नया पासवर्ड दर्ज करें।');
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
        alert(res.message || 'पासवर्ड रीसेट असफल रहा।');
      }
    } catch (e) {
      alert('पासवर्ड रीसेट करने में समस्या आई।');
    } finally {
      setIsAdminResettingPwd(false);
    }
  };

  // Filtered Users List
  const filteredUsers = users.filter((u) => {
    const matchesStatus = filterStatus === 'all' || u.verificationStatus === filterStatus;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      u.memberId.toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      u.phone.includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.sponsorId.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full my-auto overflow-hidden flex flex-col border border-slate-300 max-h-[94vh] animate-in fade-in">
        {/* Admin Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-5 py-4 text-white flex items-center justify-between shrink-0 border-b border-white/10">
          <div className="flex items-center gap-3">
            <EmoLogo variant="badge" size={36} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-black text-base sm:text-lg leading-tight text-white flex items-center gap-1.5">
                  <span className="rainbow-text">EmoneyO</span>
                  <span>कंट्रोल पैनल (Control Panel)</span>
                </h2>
                <span className="bg-red-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider">
                  MASTER CONTROL
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                वेबसाइट डिज़ाइन, सदस्य सत्यापन, 360° ऑडिट एवं संपूर्ण प्लेटफॉर्म नियंत्रण
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Not Logged In View - Masked Security Password Prompt */}
        {!isAuthenticated ? (
          <div className="p-6 sm:p-10 max-w-md mx-auto w-full my-auto text-center">
            <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-blue-700 shadow-inner">
              <Lock className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-black text-slate-900 flex items-center justify-center gap-1.5">
              <span className="rainbow-text">EmoneyO</span>
              <span>कंट्रोल पैनल प्रमाणीकरण</span>
            </h3>
            <p className="text-xs text-slate-600 mt-1 mb-5">
              EmoneyO कंट्रोल पैनल में प्रवेश करने के लिए सुरक्षा पासवर्ड दर्ज करें।
            </p>

            <form onSubmit={handleAdminLogin} className="space-y-4 text-left">
              {loginError && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded-2xl flex items-center gap-2 text-rose-700 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  एडमिन सुरक्षा पासवर्ड (Secure)
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="••••••••"
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold tracking-widest focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isVerifyingPassword}
                className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-blue-500/25 active:scale-95 transition-all disabled:opacity-50"
              >
                {isVerifyingPassword ? 'जांच की जा रही है...' : 'एडमिन लॉगिन करें'}
              </button>
            </form>
          </div>
        ) : (
          /* Authenticated Admin Dashboard */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Admin Tabs */}
            <div className="bg-slate-100 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setAdminActiveTab('users')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    adminActiveTab === 'users'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  सदस्य सत्यापन ({users.length})
                </button>
                <button
                  onClick={() => {
                    setAdminActiveTab('sheets');
                    const token = sheetsToken || getSheetsAccessToken();
                    const sId = settingsForm.googleSheetId || systemSettings.googleSheetId;
                    if (token && sId) {
                      handleRefreshSheetRows(token, sId);
                    }
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    adminActiveTab === 'sheets'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Google Sheets</span>
                </button>
                <button
                  onClick={() => {
                    setAdminActiveTab('audit_logs');
                    fetchAuditLogsData();
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    adminActiveTab === 'audit_logs'
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Audit Logs ({auditLogs.length})</span>
                </button>
                <button
                  onClick={() => setAdminActiveTab('settings')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    adminActiveTab === 'settings'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  प्लेटफॉर्म CMS
                </button>
                <button
                  onClick={() => setAdminActiveTab('broadcast')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    adminActiveTab === 'broadcast'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>यूजर चैट</span>
                  {adminTotalUnread > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black shadow-xs">
                      {adminTotalUnread}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => {
                    setAdminActiveTab('iois_monitor');
                    fetchIoisMonitorData();
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    adminActiveTab === 'iois_monitor'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>IOIS ऑडिट</span>
                </button>
              </div>

              <button
                onClick={() => {
                  fetchAdminUsers();
                  fetchAllMessages();
                  fetchAuditLogsData(true);
                  if (adminActiveTab === 'iois_monitor') fetchIoisMonitorData();
                  if (adminActiveTab === 'sheets') handleRefreshSheetRows();
                }}
                title="रिफ्रेश"
                className="p-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Firebase Cloud Zero-Data-Loss Sync & JSON Backup Bar */}
            <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-blue-950 text-white px-4 py-2.5 border-b border-slate-800 shrink-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud
                    className={`w-4 h-4 shrink-0 ${
                      cloudAdminEmail ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  />
                  <div className="text-[11px] leading-tight">
                    <span className="font-black text-amber-300">
                      Firebase Cloud डेटा सुरक्षा (Zero Delete Lock)
                    </span>
                    <span className="text-slate-300 ml-1.5 hidden sm:inline">
                      {cloudAdminEmail
                        ? `• कनेक्टेड: ${cloudAdminEmail}`
                        : '• लाइव क्लाउड बैकअप के लिए Google (newuserhelpline@gmail.com) से सिंक करें'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleFirebaseAdminSync(true)}
                    disabled={isSyncingFirebase}
                    className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>
                      {isSyncingFirebase
                        ? 'सिंक हो रहा है...'
                        : cloudAdminEmail
                        ? 'अभी 2-Way Cloud Sync करें'
                        : 'Google से Firebase सिंक करें'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadJsonBackup}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 border border-white/15"
                    title="पूरे डेटा का JSON बैकअप डाउनलोड करें"
                  >
                    <Download className="w-3 h-3 text-cyan-300" />
                    <span>JSON बैकअप</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => backupJsonInputRef.current?.click()}
                    disabled={isSyncingFirebase}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 border border-white/15 disabled:opacity-50"
                    title="पुराना JSON बैकअप मर्ज व रीस्टोर करें"
                  >
                    <Upload className="w-3 h-3 text-amber-300" />
                    <span>रीस्टोर</span>
                  </button>
                  <input
                    ref={backupJsonInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={handleUploadJsonBackup}
                  />
                </div>
              </div>

              {firebaseSyncMsg && (
                <p className="text-[11px] font-bold text-emerald-300">{firebaseSyncMsg}</p>
              )}
              {firebaseSyncErr && (
                <p className="text-[11px] font-bold text-rose-300">{firebaseSyncErr}</p>
              )}
            </div>

            {/* TAB 1: USERS LIST & VERIFICATION */}
            {adminActiveTab === 'users' && (
              <div className="flex-1 flex flex-col p-4 overflow-hidden">
                {!cloudAdminEmail && (
                  <div className="mb-3 bg-amber-50 border border-amber-300 rounded-2xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
                    <p className="text-[11px] font-bold text-amber-950 leading-snug">
                      ☁️ Shared URL / दूसरे फोन के नए रजिस्ट्रेशन देखने के लिए <strong>Google (newuserhelpline@gmail.com) से Firebase सिंक करें</strong> पर क्लिक करें।
                    </p>
                    <button
                      type="button"
                      onClick={() => handleFirebaseAdminSync(true)}
                      disabled={isSyncingFirebase}
                      className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black rounded-xl shrink-0"
                    >
                      {isSyncingFirebase ? 'सिंक हो रहा...' : 'अभी सिंक करें'}
                    </button>
                  </div>
                )}

                {/* Search & Filter Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 mb-3 shrink-0">
                  {/* Status Filter Badges */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                    <button
                      onClick={() => setFilterStatus('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        filterStatus === 'all'
                          ? 'bg-slate-800 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      सभी ({users.length})
                    </button>
                    <button
                      onClick={() => setFilterStatus('pending')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                        filterStatus === 'pending'
                          ? 'bg-amber-500 text-white'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      पेंडिंग (
                      {users.filter((u) => u.verificationStatus === 'pending').length})
                    </button>
                    <button
                      onClick={() => setFilterStatus('approved')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                        filterStatus === 'approved'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      वेरिफाइड (
                      {users.filter((u) => u.verificationStatus === 'approved').length})
                    </button>
                    <button
                      onClick={() => setFilterStatus('rejected')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                        filterStatus === 'rejected'
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      }`}
                    >
                      <XCircle className="w-3 h-3" />
                      रिजेक्टेड (
                      {users.filter((u) => u.verificationStatus === 'rejected').length})
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="आईडी, नाम या मोबाइल खोजें..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Users Table */}
                <div className="flex-1 overflow-y-auto border border-slate-200 rounded-2xl">
                  {isLoadingUsers ? (
                    <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                      यूजर डेटा लोड हो रहा है...
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                      कोई यूजर नहीं मिला।
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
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
                                <span className="text-[10px] text-rose-500 font-bold">अनुपलब्ध</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              {u.verificationStatus === 'approved' ? (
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
                                {u.verificationStatus !== 'approved' && (
                                  <button
                                    onClick={() => handleVerifyUser(u.memberId, 'approve')}
                                    title="वेरीफाई व अप्रूव करें"
                                    className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-xs"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {u.verificationStatus !== 'rejected' && (
                                  <button
                                    onClick={() => setRejectingUser(u)}
                                    title="रिजेक्ट करें"
                                    className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-all shadow-xs"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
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
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: SYSTEM CMS & HELPLINE SETTINGS */}
            {adminActiveTab === 'settings' && (
              <div className="flex-1 p-5 overflow-y-auto space-y-4">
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
                                  const url = prompt('फोटो URL दर्ज करें:', settingsForm.leaderProfiles?.founder?.dp || '');
                                  if (url !== null) {
                                    setSettingsForm((prev) => ({
                                      ...prev,
                                      leaderProfiles: {
                                        founder: {
                                          ...(prev.leaderProfiles?.founder || defaultLeaderProfiles.founder),
                                          dp: url.trim(),
                                        },
                                        support: prev.leaderProfiles?.support || defaultLeaderProfiles.support,
                                      },
                                    }));
                                  }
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
                                  const url = prompt('फोटो URL दर्ज करें:', settingsForm.leaderProfiles?.support?.dp || '');
                                  if (url !== null) {
                                    setSettingsForm((prev) => ({
                                      ...prev,
                                      leaderProfiles: {
                                        founder: prev.leaderProfiles?.founder || defaultLeaderProfiles.founder,
                                        support: {
                                          ...(prev.leaderProfiles?.support || defaultLeaderProfiles.support),
                                          dp: url.trim(),
                                        },
                                      },
                                    }));
                                  }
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

            {/* TAB 5: LIVE GOOGLE SHEETS INTEGRATION + INLINE APPROVE / REJECT */}
            {adminActiveTab === 'sheets' && (
              <div className="flex-1 flex flex-col p-4 overflow-hidden bg-slate-50 space-y-3">
                {/* Google Sheets Toolbar */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-black text-sm text-slate-900">
                        लाइव Google Sheets रजिस्ट्रेशन मैनेजर
                      </h3>
                      {(settingsForm.googleSheetId || systemSettings.googleSheetId) && (
                        <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                          {sheetTabName} • {(settingsForm.googleSheetId || systemSettings.googleSheetId || '').slice(0, 14)}...
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      सभी रजिस्टर्ड सदस्यों का ऑटोमेटेड Google Sheet व्यू — आप यहीं से सीधे <strong>Approve ✅</strong> या <strong>Reject ❌</strong> कर सकते हैं।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!sheetsToken ? (
                      <button
                        type="button"
                        onClick={handleConnectGoogleSheets}
                        disabled={isSyncingSheets}
                        className="inline-flex items-center gap-2.5 px-4 py-2 bg-white hover:bg-slate-50 text-[#1f1f1f] border border-[#747775] rounded-full font-semibold text-xs shadow-xs transition-all active:scale-95 disabled:opacity-50"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                        </svg>
                        <span>{isSyncingSheets ? 'कनेक्ट हो रहा है...' : 'Sign in with Google (Sheets)'}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmSheetOverwriteOpen(true)}
                          disabled={isSyncingSheets}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-50"
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                          <span>
                            {isSyncingSheets
                              ? 'Sheet अपडेट हो रही है...'
                              : `Auto-Generate / Sync (${users.length} Users)`}
                          </span>
                        </button>
                        {(settingsForm.googleSheetId || systemSettings.googleSheetId) && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRefreshSheetRows()}
                              disabled={isSyncingSheets}
                              className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />
                              <span>Sheet रीफ्रेश</span>
                            </button>
                            <a
                              href={
                                sheetUrl ||
                                `https://docs.google.com/spreadsheets/d/${settingsForm.googleSheetId || systemSettings.googleSheetId}/edit`
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs rounded-xl flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Google Sheets में खोलें</span>
                            </a>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {sheetsMsg && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 shrink-0">
                    {sheetsMsg}
                  </div>
                )}
                {sheetsErr && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 shrink-0">
                    {sheetsErr}
                  </div>
                )}

                {/* Interactive Live Google Sheet Table View with Direct Approve / Reject Controls */}
                <div className="flex-1 overflow-auto bg-white border border-slate-300 rounded-2xl shadow-xs">
                  {(() => {
                    // Show live Google Sheet rows if fetched, otherwise fall back to live mirror table of registered users so Admin can always inspect & verify directly in sheet view
                    const displayRows: SheetRowView[] =
                      sheetRows.length > 0
                        ? sheetRows
                        : users.map((u, idx) => ({
                            rowNumber: idx + 2,
                            memberId: u.memberId,
                            username: u.username ? `@${u.username}` : '',
                            name: u.name,
                            email: u.email,
                            phone: u.phone,
                            sponsorId: u.sponsorId,
                            sponsorName: u.sponsorName,
                            planName: u.planName,
                            planAmount: String(u.planAmount),
                            paymentAddress: u.paymentAddress,
                            verificationStatus: u.verificationStatus,
                            rejectionReason: u.rejectionReason || '',
                            registrationDate: u.registrationDate,
                            device: u.activeDevices?.[0]?.deviceName || 'Web Browser',
                          }));

                    if (displayRows.length === 0) {
                      return (
                        <div className="py-12 text-center text-xs text-slate-500 font-bold">
                          कोई रजिस्टर्ड सदस्य नहीं मिला।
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
                            <th className="py-2 px-2.5 border-r border-emerald-200">स्टेटस</th>
                            <th className="py-2 px-2.5 border-r border-emerald-200">रिजेक्शन कारण</th>
                            <th className="py-2 px-2.5 text-center">सीधे Approve / Reject</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium">
                          {displayRows.map((row) => {
                            const matchedUser = users.find(
                              (u) => u.memberId.toUpperCase() === row.memberId.trim().toUpperCase()
                            );
                            const statusLower = (row.verificationStatus || 'pending').toLowerCase();
                            return (
                              <tr key={`${row.rowNumber}-${row.memberId}`} className="hover:bg-emerald-50/30">
                                <td className="py-2 px-2.5 border-r border-slate-200 text-center font-mono text-slate-400">
                                  {row.rowNumber}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 font-mono font-black text-blue-700 whitespace-nowrap">
                                  {row.memberId}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <p className="font-bold text-slate-900">{row.name}</p>
                                  {row.username && <p className="text-[10px] text-indigo-600">{row.username}</p>}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <p className="font-semibold text-slate-800">{row.phone}</p>
                                  <p className="text-[10px] text-slate-500">{row.email}</p>
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 font-mono text-slate-700">
                                  {row.sponsorId}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200">
                                  <span className="font-black text-slate-900">₹{row.planAmount}</span>
                                  <p className="text-[10px] text-slate-500 truncate max-w-[120px]">{row.planName}</p>
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-200 font-mono text-slate-700">
                                  {row.paymentAddress}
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
                                <td className="py-2 px-2.5 border-r border-slate-200 text-rose-700 max-w-[160px] truncate" title={row.rejectionReason}>
                                  {row.rejectionReason || '—'}
                                </td>
                                <td className="py-2 px-2.5 text-center whitespace-nowrap">
                                  <div className="flex items-center justify-center gap-1.5">
                                    {statusLower !== 'approved' && (
                                      <button
                                        type="button"
                                        onClick={() => handleVerifyUser(row.memberId, 'approve')}
                                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 shadow-xs"
                                      >
                                        <Check className="w-3 h-3" />
                                        Approve
                                      </button>
                                    )}
                                    {statusLower !== 'rejected' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRejectingUser(
                                            matchedUser ||
                                              ({
                                                memberId: row.memberId,
                                                name: row.name,
                                                email: row.email,
                                                phone: row.phone,
                                                paymentAddress: row.paymentAddress,
                                                planId: 'normal_10',
                                                planName: row.planName,
                                                planAmount: Number(row.planAmount) || 10,
                                                sponsorId: row.sponsorId,
                                                sponsorName: row.sponsorName,
                                                privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false },
                                                verificationStatus: 'pending',
                                                canShareReferral: false,
                                                registrationDate: row.registrationDate,
                                              } as User)
                                          )
                                        }
                                        className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black inline-flex items-center gap-1 shadow-xs"
                                      >
                                        <X className="w-3 h-3" />
                                        Reject
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleOpen360Audit(row.memberId)}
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

      {/* CONFIRM GOOGLE SHEET CREATE / OVERWRITE MODAL (Workspace Integration Safeguard) */}
      {confirmSheetOverwriteOpen && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-3 bg-slate-950/85 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full space-y-3 border border-emerald-200 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h4 className="font-black text-sm text-slate-900">
                Google Sheet सिंक / अपडेट की पुष्टि करें
              </h4>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {settingsForm.googleSheetId || systemSettings.googleSheetId
                ? `क्या आप सभी ${users.length} सदस्यों का नवीनतम डेटा अपनी मौजूद Google Sheet (${settingsForm.googleSheetId || systemSettings.googleSheetId}) में अपडेट करना चाहते हैं?`
                : `क्या आप सभी ${users.length} सदस्यों के लिए एक नई Google Sheet ("EmoneyO Registered Members Live Sheet") बनाना और सिंक करना चाहते हैं?`}
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmSheetOverwriteOpen(false)}
                className="flex-1 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleExecuteSheetSync}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl"
              >
                हाँ, Sheet सिंक करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 360° USER AUDIT INSPECTOR MODAL */}
      {inspectModalOpen && selectedUserAudit && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col border border-slate-300 max-h-[90vh] animate-in zoom-in-95">
            <div className="bg-slate-900 px-5 py-3.5 text-white flex items-center justify-between shrink-0">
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
                <div className="text-left sm:text-right">
                  <span
                    className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase ${
                      selectedUserAudit.user.verificationStatus === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : selectedUserAudit.user.verificationStatus === 'rejected'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {selectedUserAudit.user.verificationStatus}
                  </span>
                  <p className="text-[11px] font-bold text-slate-700 mt-1">
                    डाउनलाइन: {selectedUserAudit.referralsCount} सदस्य (वेरिफाइड: {selectedUserAudit.approvedReferralsCount})
                  </p>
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

              {/* Payment Screenshot if exists */}
              {selectedUserAudit.user.paymentScreenshot && (
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                  <h4 className="text-[11px] font-black text-slate-700 uppercase mb-2">
                    अपलोड किया गया पेमेंट स्क्रीनशॉट
                  </h4>
                  <img
                    src={selectedUserAudit.user.paymentScreenshot}
                    alt="Payment Screenshot"
                    className="max-h-60 rounded-xl border border-slate-300 object-contain mx-auto"
                  />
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
        <div className="fixed inset-0 z-70 flex items-center justify-center p-3 bg-black/90 backdrop-blur-sm">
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
        <div className="fixed inset-0 z-70 flex items-center justify-center p-3 bg-black/80">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-3">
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
              className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-medium"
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

      {/* ZOOMED CHAT IMAGE MODAL */}
      {zoomedChatImage && (
        <div className="fixed inset-0 z-80 flex items-center justify-center p-3 bg-black/90 backdrop-blur-sm">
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
    </div>
  );
};
