import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  Zap,
  Users,
  Award,
  CreditCard,
  QrCode,
  CheckCircle2,
  Lock,
  Mail,
  Send,
  MessageCircle,
  HelpCircle,
  BookOpen,
  Phone,
  Layers,
  Flame,
  AlertTriangle,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  XCircle,
  MapPin,
  Clock,
  MessageSquare,
  X,
} from 'lucide-react';
import { User, SystemSettings, IncompleteRegistrationRecord } from './types';
import { PLATFORM_OFFICE_DETAILS } from './utils/idCardThemes';
import { EmoLogo } from './components/EmoLogo';
import { Header } from './components/Header';
import { AnnouncementBar } from './components/AnnouncementBar';
import { FooterNav } from './components/FooterNav';
import { PlansSection } from './components/PlansSection';
import { DigitalIdCard } from './components/DigitalIdCard';
import { RegistrationModal } from './components/RegistrationModal';
import { LoginModal } from './components/LoginModal';
import { UserDashboard } from './components/UserDashboard';
import { AdminPanel } from './components/AdminPanel';
import { PromotionKitModal } from './components/PromotionKitModal';
import { FAQSection } from './components/FAQSection';
import { UserGuidelineModal } from './components/UserGuidelineModal';
import { LegalCompanyModal, PolicyTabType } from './components/LegalCompanyModal';
import { HomeSliderPopup } from './components/HomeSliderPopup';
import { SponsorJoinMemberModal } from './components/SponsorJoinMemberModal';
import {
  api,
  resolveWebSocketUrl,
  initRemoteApiFromUrl,
  loadRuntimeApiConfig,
  subscribeCrossTabSync,
} from './services/api';

const DEFAULT_FORCE_LOGOUT_WARNING =
  'आपका अकाउंट किसी नए डिवाइस पर लॉगिन होने के कारण इस डिवाइस से सुरक्षित रूप से लॉगआउट कर दिया गया है। यदि यह लॉगिन आपने ही किया है तो चिंता की कोई बात नहीं है; अन्यथा तुरंत अपना पासवर्ड बदलें। अपना पासवर्ड, OTP या PIN किसी के साथ साझा न करें — आधिकारिक टीम Admin या किसी भी अधिकारी या आधिकारिक HELP LINE पर भी नहीं। अपनी गोपनीयता अपने हाथ में सुरक्षित रखें।';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [systemSettings, setSystemSettings] = useState<SystemSettings>({
    helplineEmail: 'newuserhelpline@gmail.com',
    telegramChannel: 'https://t.me/NEWUSERHELPLINE',
    showWhatsApp: false,
    whatsAppNumber: '8877490845',
    upiId: '8877490845@spicepay',
    upiName: 'Vikas Kumar',
    announcementText:
      '🚨🚨🚨 Attention Everybody 🚨🚨🚨 आ गया पैसा कमाने के लिए ऑनलाइन का बेस्ट तरीका! अब कोई भी कमा सकता है कम समय में ज्यादा से ज्यादा पैसा। EmoneyO NORMAL & FAST INCOME SERVICE से अभी जुड़ें!',
    announcementSpeed: 'slow',
    services: [
      {
        id: 'normal_10',
        category: 'normal',
        title: 'EmoneyO Normal Starter (₹10)',
        price: 10,
        perDownline: 3,
        benefits: [
          'प्रत्येक डाउनलाइन पर ₹3 की सीधी कमाई',
          'कम इनवेस्टमेंट में सीखने और कमाने का मौका',
          '3D डिजिटल आईडी कार्ड व अर्निंग किट',
        ],
      },
      {
        id: 'normal_50',
        category: 'normal',
        title: 'EmoneyO Normal Growth (₹50)',
        price: 50,
        perDownline: 20,
        benefits: [
          'प्रत्येक डाउनलाइन पर ₹20 की सीधी कमाई',
          'फास्ट रेफरल लिंक एक्टिवेशन',
          'लाइव सपोर्ट व अर्निंग किट',
        ],
      },
      {
        id: 'normal_100',
        category: 'normal',
        title: 'EmoneyO Normal Pro (₹100)',
        price: 100,
        perDownline: 55,
        benefits: [
          'प्रत्येक डाउनलाइन पर ₹55 की बंपर कमाई (55% रिटर्न)',
          'हाई अर्निंग पोटेंशियल',
          'प्रीमियम डिजिटल आईडी कार्ड',
        ],
      },
      {
        id: 'fast_100',
        category: 'fast',
        title: 'EmoneyO Fast Income Silver (₹100)',
        price: 100,
        benefits: [
          '3 लेवल तक कमाई का मौका',
          'लेवल 1: ₹30 | लेवल 2: ₹10 | लेवल 3: ₹5',
          'ऑटोमेटेड टीम इनकम सिस्टम',
        ],
        levels: [
          { level: 1, amount: 30 },
          { level: 2, amount: 10 },
          { level: 3, amount: 5 },
        ],
      },
      {
        id: 'fast_500',
        category: 'fast',
        title: 'EmoneyO Fast Income Gold (₹500)',
        price: 500,
        benefits: [
          '3 लेवल सुपरफास्ट कमाई',
          'लेवल 1: ₹150 | लेवल 2: ₹75 | लेवल 3: ₹25',
          'वीआईपी ट्रेनिंग और सोशल मीडिया पोस्टर',
        ],
        levels: [
          { level: 1, amount: 150 },
          { level: 2, amount: 75 },
          { level: 3, amount: 25 },
        ],
      },
      {
        id: 'fast_1000',
        category: 'fast',
        title: 'EmoneyO Fast Income Platinum (₹1000)',
        price: 1000,
        benefits: [
          '3 लेवल मैक्सिमम पैसिव इनकम',
          'लेवल 1: ₹400 | लेवल 2: ₹150 | लेवल 3: ₹50',
          'फुल एडमिन प्रायोरिटी सपोर्ट',
        ],
        levels: [
          { level: 1, amount: 400 },
          { level: 2, amount: 150 },
          { level: 3, amount: 50 },
        ],
      },
    ],
    leaderProfiles: {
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
    },
    homeSliderPhotos: [],
  });

  // Modals state
  const [registerModalOpen, setRegisterModalOpen] = useState<boolean>(false);
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [idCardModalOpen, setIdCardModalOpen] = useState<boolean>(false);
  const [idCardModalMode, setIdCardModalMode] = useState<'owner' | 'sponsor'>('owner');
  const [adminPanelOpen, setAdminPanelOpen] = useState<boolean>(false);
  const [promoKitOpen, setPromoKitOpen] = useState<boolean>(false);
  const [guidelinesOpen, setGuidelinesOpen] = useState<boolean>(false);
  const [legalModalOpen, setLegalModalOpen] = useState<boolean>(false);
  const [legalModalTab, setLegalModalTab] = useState<PolicyTabType>('about');

  // Logged-in Sponsor Join Modal & Dashboard Tab Deep-Link
  const [sponsorJoinOpen, setSponsorJoinOpen] = useState<boolean>(false);
  const [sponsorJoinPlanId, setSponsorJoinPlanId] = useState<string>('normal_10');
  const [dashboardTabReq, setDashboardTabReq] = useState<{
    tab: 'pay_overview' | 'team' | 'devices' | 'chat' | 'iois';
    nonce: number;
  }>({ tab: 'pay_overview', nonce: 0 });

  // Single-Active-Device Force-Logout Warning Modal
  const [forceLogoutMessage, setForceLogoutMessage] = useState<string | null>(null);

  // Incomplete / Un-synced Registration Retry Prompt & Rejected User Popup
  const [pendingSyncPrompt, setPendingSyncPrompt] = useState<{
    items: IncompleteRegistrationRecord[];
    cachedUser?: User | null;
  } | null>(null);
  const [isRetryingSync, setIsRetryingSync] = useState<boolean>(false);
  const [syncRetryStatus, setSyncRetryStatus] = useState<string>('');
  const [rejectionPopupUser, setRejectionPopupUser] = useState<User | null>(null);

  // Mandatory First-Login Password Update Modal (for sponsor-joined users)
  const [newPwd, setNewPwd] = useState<string>('');
  const [confirmPwd, setConfirmPwd] = useState<string>('');
  const [secAnswerPwd, setSecAnswerPwd] = useState<string>('');
  const [showNewPwd, setShowNewPwd] = useState<boolean>(false);
  const [pwdUpdateError, setPwdUpdateError] = useState<string>('');
  const [isUpdatingPwd, setIsUpdatingPwd] = useState<boolean>(false);

  const openLegalModal = (tab: PolicyTabType) => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  };

  // Pre-selected parameters
  const [preSelectedPlanId, setPreSelectedPlanId] = useState<string>('normal_10');
  const [preFilledSponsorId, setPreFilledSponsorId] = useState<string>('EMO10ADMIN01');
  // Explicit referral sponsor ID ONLY when visitor arrived via ?ref=CODE link
  const [arrivedSponsorId, setArrivedSponsorId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref')?.trim().toUpperCase();
      if (ref) return ref;
      return localStorage.getItem('emo_referred_sponsor_id') || null;
    } catch {
      return null;
    }
  });

  const openIdCardModal = (mode: 'owner' | 'sponsor' = 'owner') => {
    setIdCardModalMode(mode);
    setIdCardModalOpen(true);
  };

  const handleForceLoggedOut = (msg?: string) => {
    setCurrentUser(null);
    localStorage.removeItem('emo_active_member_id');
    localStorage.removeItem('emo_active_session_id');
    setIdCardModalOpen(false);
    setRegisterModalOpen(false);
    setLoginModalOpen(false);
    setPromoKitOpen(false);
    setSponsorJoinOpen(false);
    setForceLogoutMessage(msg || DEFAULT_FORCE_LOGOUT_WARNING);
  };

  // Load public system settings and check URL referral params + active session on mount
  useEffect(() => {
    let cancelled = false;
    initRemoteApiFromUrl();

    const savedMemberId = localStorage.getItem('emo_active_member_id');
    const savedSessionId = localStorage.getItem('emo_active_session_id') || '';

    // Check for referral query param immediately: ?ref=EMO10RK01
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('ref');
    if (refCode) {
      const cleanRef = refCode.trim().toUpperCase();
      setPreFilledSponsorId(cleanRef);
      setArrivedSponsorId(cleanRef);
      try {
        localStorage.setItem('emo_referred_sponsor_id', cleanRef);
      } catch {
        // ignore storage quota errors
      }
      if (!savedMemberId) {
        setRegisterModalOpen(true);
      }
    }

    const bootstrap = async () => {
      // Load ./api-config.json on static hosts (GitHub Pages) before first network call
      await loadRuntimeApiConfig().catch(() => '');
      if (cancelled) return;

      api.getSettings()
        .then((data) => {
          if (!cancelled && data.success && data.settings) {
            setSystemSettings((prev) => ({ ...prev, ...data.settings }));
          }
        })
        .catch((err) => console.error('Error fetching settings:', err));

      const cachedUsers = api.getCachedLocalUsers();

      // 1. Ensure any locally saved snapshots are safely preserved inside local users list
      api.ensureIncompleteUsersCached();
      let incompleteItems = api.getIncompleteRegistrations(savedMemberId || undefined);

      // 2. Check if live backend server is reachable and auto-sync silently
      const health = await api.checkServerConnection();
      if (cancelled) return;
      if (health.connected) {
        if (cachedUsers.length > 0 && api.getAdminToken()) {
          await api.cloudMerge({ users: cachedUsers }).catch(() => {});
        }
        if (incompleteItems.length > 0) {
          await api.retryIncompleteRegistrations().catch(() => {});
          incompleteItems = api.getIncompleteRegistrations(savedMemberId || undefined);
        }
      }

      const unsavedRawItems = incompleteItems.filter((i) => !i.user || !i.user.memberId);
      const dismissedThisSession = sessionStorage.getItem('emo_sync_prompt_dismissed') === '1';

      if (savedMemberId) {
        if (savedSessionId) {
          const check = await api.validateSession(savedMemberId, savedSessionId);
          if (cancelled) return;
          if (check && check.valid === false && check.reason === 'new_device_login') {
            handleForceLoggedOut(check.message);
            return;
          }
        }
        try {
          const data = await api.getProfile(savedMemberId);
          if (cancelled) return;
          if (data.success && data.user) {
            setCurrentUser(data.user);
            if (data.user.verificationStatus === 'rejected') {
              setRejectionPopupUser(data.user);
            }
            if (unsavedRawItems.length > 0 && !dismissedThisSession) {
              setPendingSyncPrompt({ items: unsavedRawItems, cachedUser: data.user });
            }
          } else {
            // Do NOT silently log out if local cache or incomplete registration exists — keep user signed in & prompt retry
            const cachedMatch = cachedUsers.find(
              (u) => u.memberId.toUpperCase() === savedMemberId.toUpperCase()
            );
            if (cachedMatch || incompleteItems.length > 0) {
              if (cachedMatch) {
                setCurrentUser(cachedMatch);
                if (cachedMatch.verificationStatus === 'rejected') {
                  setRejectionPopupUser(cachedMatch);
                }
              }
              if (!dismissedThisSession && (unsavedRawItems.length > 0 || !cachedMatch)) {
                setPendingSyncPrompt({ items: incompleteItems, cachedUser: cachedMatch || null });
              }
            } else {
              localStorage.removeItem('emo_active_member_id');
              localStorage.removeItem('emo_active_session_id');
            }
          }
        } catch {
          if (cancelled) return;
          // On network error keep user from cache & show retry sync prompt only if unsaved raw items remain
          const cachedMatch = cachedUsers.find(
            (u) => u.memberId.toUpperCase() === savedMemberId.toUpperCase()
          );
          if (cachedMatch) {
            setCurrentUser(cachedMatch);
            if (cachedMatch.verificationStatus === 'rejected') {
              setRejectionPopupUser(cachedMatch);
            }
          }
          if (!dismissedThisSession && unsavedRawItems.length > 0) {
            setPendingSyncPrompt({ items: unsavedRawItems, cachedUser: cachedMatch || null });
          }
        }
      } else if (!dismissedThisSession && unsavedRawItems.length > 0) {
        setPendingSyncPrompt({ items: unsavedRawItems, cachedUser: null });
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  // Single-Active-Device Realtime WebSocket Push (Auto-Reconnect + Ping) & Polling Fallback
  useEffect(() => {
    if (!currentUser) return;

    const memberId = currentUser.memberId;
    const sessionId = localStorage.getItem('emo_active_session_id') || currentUser.activeSessionId || '';
    const deviceId = localStorage.getItem('emo_device_id') || '';

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let attempt = 0;

    const clearPing = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer) return;
      const delays = [2000, 4000, 8000, 15000];
      const delay = delays[Math.min(attempt, delays.length - 1)];
      attempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectWs();
      }, delay);
    };

    const connectWs = () => {
      if (disposed) return;
      try {
        const wsUrl = resolveWebSocketUrl();
        if (!wsUrl) return;
        const socket = new WebSocket(wsUrl);
        ws = socket;
        socket.onopen = () => {
          attempt = 0;
          const latestSessionId = localStorage.getItem('emo_active_session_id') || sessionId;
          socket.send(
            JSON.stringify({
              type: 'auth',
              memberId,
              sessionId: latestSessionId,
              deviceId,
            })
          );
          clearPing();
          pingTimer = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              try {
                socket.send(JSON.stringify({ type: 'ping' }));
              } catch {
                // ignore
              }
            }
          }, 25000);
        };
        socket.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            if (parsed?.type === 'force_logout') {
              handleForceLoggedOut(parsed.message);
            } else if (parsed?.type === 'verification_updated' && parsed.user) {
              setCurrentUser(parsed.user);
              if (parsed.user.verificationStatus === 'rejected') {
                setRejectionPopupUser(parsed.user);
              } else if (parsed.user.verificationStatus === 'approved') {
                setRejectionPopupUser(null);
              }
            }
          } catch {
            // ignore malformed packets
          }
        };
        socket.onerror = () => {
          // onclose handles reconnect
        };
        socket.onclose = () => {
          clearPing();
          if (ws === socket) ws = null;
          scheduleReconnect();
        };
      } catch {
        scheduleReconnect();
      }
    };

    connectWs();

    const handleOnlineReconnect = () => {
      if (disposed) return;
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        attempt = 0;
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        connectWs();
      }
    };
    window.addEventListener('online', handleOnlineReconnect);

    const pollInterval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const latestSessionId = localStorage.getItem('emo_active_session_id') || sessionId;
      if (!latestSessionId) return;
      const res = await api.validateSession(memberId, latestSessionId);
      if (res && res.valid === false && res.reason === 'new_device_login') {
        handleForceLoggedOut(res.message);
      } else if (res && res.valid === false && res.reason === 'not_found' && currentUser) {
        // Silently re-hydrate active container without logging out the user
        api.cloudRestoreLogin(currentUser, undefined, true).catch(() => {});
      }
    }, 6000);

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnlineReconnect);
      clearInterval(pollInterval);
      clearPing();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [currentUser?.memberId]);

  // Global Auto-Sync on network reconnect / tab return (retries pending registrations + refreshes live settings & profile)
  useEffect(() => {
    let lastAutoSyncMs = 0;

    const runGlobalSync = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastAutoSyncMs < 10000) return;
      lastAutoSyncMs = now;

      const health = await api.checkServerConnection().catch(() => ({ connected: false }));
      if (!health.connected) return;

      const pending = api.getIncompleteRegistrations();
      if (pending.length > 0) {
        await api.retryIncompleteRegistrations().catch(() => {});
      }

      api.getSettings()
        .then((res) => {
          if (res?.success && res.settings) {
            setSystemSettings((prev) => ({ ...prev, ...res.settings }));
          }
        })
        .catch(() => {});

      const activeId = localStorage.getItem('emo_active_member_id');
      if (activeId) {
        api.getProfile(activeId)
          .then((res) => {
            if (res?.success && res.user) {
              setCurrentUser((prev) => (prev && prev.memberId === res.user!.memberId ? res.user! : prev));
            }
          })
          .catch(() => {});
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runGlobalSync();
      }
    };
    const handleOnline = () => {
      lastAutoSyncMs = 0;
      void runGlobalSync();
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Real-time Cross-Tab Auto-Sync (settings + current user verification status across browser tabs)
  useEffect(() => {
    return subscribeCrossTabSync((reason) => {
      if (reason === 'settings' || reason === 'storage') {
        api.getSettings().then((res) => {
          if (res?.success && res.settings) {
            setSystemSettings((prev) => ({ ...prev, ...res.settings }));
          }
        }).catch(() => {});
      }
      if ((reason === 'users' || reason === 'storage') && currentUser?.memberId) {
        api.getProfile(currentUser.memberId).then((res) => {
          if (res?.success && res.user) {
            setCurrentUser(res.user);
            if (res.user.verificationStatus === 'rejected') {
              setRejectionPopupUser(res.user);
            }
          }
        }).catch(() => {});
      }
    });
  }, [currentUser?.memberId]);

  // Handle successful login
  const handleLoginSuccess = (user: User) => {
    setForceLogoutMessage(null);
    setCurrentUser(user);
    localStorage.setItem('emo_active_member_id', user.memberId);
    if (user.activeSessionId) {
      localStorage.setItem('emo_active_session_id', user.activeSessionId);
    }
    setRegisterModalOpen(false);
    setLoginModalOpen(false);
    if (user.verificationStatus === 'rejected') {
      setRejectionPopupUser(user);
    }
  };

  // Handle retry sync for incomplete or un-synced registrations
  const handleRetryIncompleteSync = async () => {
    setIsRetryingSync(true);
    setSyncRetryStatus('');
    try {
      const res = await api.retryIncompleteRegistrations(pendingSyncPrompt?.cachedUser);
      setSyncRetryStatus(res.message);
      if (res.restoredUser) {
        setCurrentUser(res.restoredUser);
        localStorage.setItem('emo_active_member_id', res.restoredUser.memberId);
        if (res.restoredUser.activeSessionId) {
          localStorage.setItem('emo_active_session_id', res.restoredUser.activeSessionId);
        }
        if (res.restoredUser.verificationStatus === 'rejected') {
          setRejectionPopupUser(res.restoredUser);
        }
      }
      if (res.failedCount === 0 && res.syncedCount > 0) {
        setTimeout(() => {
          setPendingSyncPrompt(null);
          setSyncRetryStatus('');
        }, 1600);
      }
    } catch {
      setSyncRetryStatus('सिंक रीट्राई के दौरान त्रुटि आई। कृपया इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें।');
    } finally {
      setIsRetryingSync(false);
    }
  };

  // Handle successful registration
  const handleRegisterSuccess = (newUser: User) => {
    setForceLogoutMessage(null);
    setCurrentUser(newUser);
    localStorage.setItem('emo_active_member_id', newUser.memberId);
    if (newUser.activeSessionId) {
      localStorage.setItem('emo_active_session_id', newUser.activeSessionId);
    }
    setRegisterModalOpen(false);
    setLoginModalOpen(false);
    openIdCardModal('owner');
  };

  // Handle logout: clean server & client session purge and view reset
  const handleLogout = () => {
    const loggedOutMemberId = currentUser?.memberId;
    const savedSessionId = localStorage.getItem('emo_active_session_id') || currentUser?.activeSessionId;
    const devId = localStorage.getItem('emo_device_id') || undefined;
    if (loggedOutMemberId) {
      api.logout(loggedOutMemberId, devId, savedSessionId).catch(() => {});
    }
    setCurrentUser(null);
    setRejectionPopupUser(null);
    localStorage.removeItem('emo_active_member_id');
    localStorage.removeItem('emo_active_session_id');
    setIdCardModalOpen(false);
    setRegisterModalOpen(false);
    setLoginModalOpen(false);
    setPromoKitOpen(false);
    setSponsorJoinOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle Mandatory First-Login Password Update
  const handleMandatoryPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setPwdUpdateError('');
    if (newPwd.trim().length < 6) {
      setPwdUpdateError('कम से कम 6 अक्षरों का सुरक्षित नया पासवर्ड दर्ज करें।');
      return;
    }
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdUpdateError('दोनों पासवर्ड आपस में मेल नहीं खाते। कृपया सही जांचें।');
      return;
    }
    setIsUpdatingPwd(true);
    try {
      const res = await api.forceUpdatePassword({
        memberId: currentUser.memberId,
        newPassword: newPwd.trim(),
        securityAnswer: secAnswerPwd.trim() || undefined,
      });
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setNewPwd('');
        setConfirmPwd('');
        setSecAnswerPwd('');
      } else {
        setPwdUpdateError(res.message || 'पासवर्ड अपडेट करने में समस्या आई।');
      }
    } catch {
      setPwdUpdateError('सर्वर से संपर्क करने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setIsUpdatingPwd(false);
    }
  };

  // Scroll to section helper
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f3f6] text-slate-900 flex flex-col antialiased pb-20">
      {/* 1. Locked Compact Header */}
      <Header
        user={currentUser}
        onOpenRegister={() => {
          setPreSelectedPlanId('normal_10');
          setRegisterModalOpen(true);
        }}
        onOpenLogin={() => setLoginModalOpen(true)}
        onOpenDashboard={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAdmin={() => setAdminPanelOpen(true)}
        onOpenIdCard={() => openIdCardModal(currentUser ? 'owner' : 'sponsor')}
        onOpenGuidelines={() => setGuidelinesOpen(true)}
        onOpenFaq={() => scrollToSection('faq')}
        onOpenLegalCompany={(tab) => openLegalModal(tab)}
        onLogout={handleLogout}
        settings={systemSettings}
        hasActiveSponsor={Boolean(arrivedSponsorId)}
      />

      {/* 2. Slow Readable Marquee Announcement Bar */}
      <AnnouncementBar text={systemSettings.announcementText} />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-2.5 sm:px-6 safe-wrap">
        {/* If user is logged in, show their personal User Dashboard */}
        {currentUser ? (
          <div className="py-3 sm:py-4">
            <UserDashboard
              user={currentUser}
              onUpdateUser={(updated) => setCurrentUser(updated)}
              onLogout={handleLogout}
              onOpenIdCard={() => openIdCardModal('owner')}
              onOpenPromotionKit={() => setPromoKitOpen(true)}
              onOpenSponsorJoin={() => {
                setSponsorJoinPlanId('normal_10');
                setSponsorJoinOpen(true);
              }}
              requestedTab={dashboardTabReq}
              telegramLink={systemSettings.telegramChannel}
            />
          </div>
        ) : (
          /* Guest Hero Banner - Flipkart & Student Friendly Theme */
          <section className="pt-6 sm:pt-10 pb-6 sm:pb-8">
            <div className="bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 rounded-3xl p-6 sm:p-10 text-white shadow-2xl relative overflow-hidden border border-blue-600">
              {/* Background Watermark Logo */}
              <div className="absolute -right-10 -bottom-10 opacity-10 pointer-events-none">
                <EmoLogo variant="badge" size={320} />
              </div>

              <div className="relative z-10 max-w-3xl">
                {/* Badge ribbon */}
                <div className="inline-flex items-center gap-2 bg-amber-400 text-slate-950 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-md mb-4">
                  <Sparkles className="w-3.5 h-3.5" />
                  आ गया पैसा कमाने के लिए ऑनलाइन का बेस्ट तरीका
                </div>

                <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-tight">
                  EARN MONEY ONLINE <span className="rainbow-text block sm:inline">(EmoneyO)</span>
                </h1>

                <p className="text-xs sm:text-sm md:text-base text-blue-100 mt-3 font-medium leading-relaxed">
                  आज के आधुनिक दुनिया में लगभग सबके पास मोबाइल फोन और इंटरनेट उपलब्ध है। इसके जरिए लोग मनोरंजन और बातचीत करते हैं, कुछ लोग पैसा भी कमाते हैं। <strong className="text-white underline">जब गिने चुने लोग पैसा कमा सकते हैं तो आप क्यों नहीं!</strong>
                </p>

                <p className="text-xs sm:text-sm text-amber-200 mt-2 font-bold leading-relaxed">
                  इसी बात से प्रेरित होकर हमने EmoneyO को DESIGN किया है, जो SOCIAL MEDIA PLATFORM के माध्यम से SOCIAL NETWORKING द्वारा पैसा कमाने में सहायता करता है। सबसे बड़ी बात ये है कि ARTIFICIALLY INTELLIGENT (AI) के कारण ये और भी आसान हो गया है।
                </p>

                {/* Call to Actions */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => {
                      setPreSelectedPlanId('normal_10');
                      setRegisterModalOpen(true);
                    }}
                    className="py-3 px-5 sm:px-6 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-amber-500/25 active:scale-95 transition-all flex items-center gap-2"
                  >
                    <span>अभी ₹10 से शुरू करें</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => openIdCardModal(currentUser ? 'owner' : 'sponsor')}
                    className="py-3 px-4 sm:px-5 bg-white/15 hover:bg-white/25 text-white font-black text-xs sm:text-sm rounded-xl border border-white/25 active:scale-95 transition-all flex items-center gap-2"
                  >
                    <QrCode className="w-4 h-4 text-amber-300" />
                    <span>{arrivedSponsorId ? 'स्पॉन्सर ID कार्ड देखें' : 'डिजिटल आईडी कार्ड देखें'}</span>
                  </button>

                  <button
                    onClick={() => setLoginModalOpen(true)}
                    className="py-3 px-4 bg-transparent hover:bg-white/10 text-blue-200 hover:text-white font-bold text-xs sm:text-sm rounded-xl transition-all"
                  >
                    आईडी लॉगिन करें
                  </button>
                </div>

                {/* Trust Badges */}
                <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] font-semibold text-blue-100">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>100% सुरक्षित सिस्टम</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>माता-पिता का UPI मान्य</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>3D फायर आईडी कार्ड</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>3-लेवल पैसिव इनकम</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 3. Services & Plans Section */}
        <PlansSection
          services={systemSettings.services}
          currentUser={currentUser}
          onSelectPlan={(planId) => {
            if (currentUser) {
              setSponsorJoinPlanId(planId);
              setSponsorJoinOpen(true);
            } else {
              setPreSelectedPlanId(planId);
              setRegisterModalOpen(true);
            }
          }}
          onOpenSponsorJoin={(planId) => {
            setSponsorJoinPlanId(planId);
            setSponsorJoinOpen(true);
          }}
        />

        {/* 4. Digital ID Card Preview / Lookup Section */}
        <section id="idcard-preview" className="py-6 sm:py-8 max-w-xl mx-auto">
          <div className="text-center mb-5 px-2">
            <span className="bg-amber-100 text-amber-900 font-extrabold text-[11px] sm:text-xs px-3 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1 border border-amber-200">
              <QrCode className="w-3.5 h-3.5 text-amber-700" />
              आधिकारिक डिजिटल पहचान पत्र
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
              {currentUser
                ? 'आपका प्लान-आधारित डिजिटल आईडी कार्ड'
                : arrivedSponsorId
                ? 'स्पॉन्सर का डिजिटल आईडी कार्ड'
                : 'प्लान-आधारित 3D डिजिटल आईडी कार्ड'}
            </h2>
            <p className="text-xs text-slate-600 mt-1 font-medium leading-relaxed">
              हर प्लान (₹10 से ₹1000) के लिए अलग प्रीमियम कार्ड डिज़ाइन — स्पॉन्सर ID से कार्ड देखें या खुद रजिस्टर कर तुरंत अपना कार्ड पाएं
            </p>
          </div>

          <DigitalIdCard
            user={currentUser}
            referralSponsorId={arrivedSponsorId}
            isOwner={true}
            helplineEmail={systemSettings.helplineEmail}
            onOpenRegister={(planId, sponsorId) => {
              if (!currentUser) {
                if (planId) setPreSelectedPlanId(planId);
                if (sponsorId) setPreFilledSponsorId(sponsorId);
                setRegisterModalOpen(true);
              }
            }}
            onOpenLogin={() => {
              if (!currentUser) setLoginModalOpen(true);
            }}
            onSelectSponsor={(sId) => {
              if (currentUser) {
                setSponsorJoinPlanId('normal_10');
                setSponsorJoinOpen(true);
              } else {
                setPreFilledSponsorId(sId);
                setRegisterModalOpen(true);
              }
            }}
            onUpdateUser={(updated) => setCurrentUser(updated)}
          />
        </section>

        {/* 5. Common FAQs Section */}
        <FAQSection />

        {/* 6. Mobile-Clear Footer: Platform Name, Contact, Registered Address & Complaint Desk */}
        <footer className="mt-10 mb-24 sm:mb-10 bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-slate-200 shadow-md text-left">
          {/* Top Brand Identity Header (Clear stacking on narrow mobile viewports) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <EmoLogo variant="badge" size={50} className="shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-tight flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="rainbow-text">{PLATFORM_OFFICE_DETAILS.brandName}</span>
                  <span className="text-slate-900 text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                    {PLATFORM_OFFICE_DETAILS.tagline}
                  </span>
                </h3>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                  {PLATFORM_OFFICE_DETAILS.legalName}
                </p>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  Social Media Networking & Digital Income Platform
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openLegalModal('contact')}
              className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2 shrink-0"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>शिकायत / संपर्क करें (Complaint)</span>
            </button>
          </div>

          {/* Dedicated High-Contrast 3-Column Strip: Contact | Address | Complaint Desk */}
          <div className="py-5 border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* 1. Platform Contact */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
              <p className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span>प्लेटफॉर्म संपर्क (Contact)</span>
              </p>
              <div className="space-y-2 text-xs sm:text-[13px]">
                <a
                  href={`mailto:${systemSettings.helplineEmail}`}
                  className="block font-bold text-blue-700 hover:underline break-all leading-snug"
                >
                  ईमेल: {systemSettings.helplineEmail}
                </a>
                {systemSettings.telegramChannel && (
                  <a
                    href={systemSettings.telegramChannel}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-bold text-sky-700 hover:underline"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>टेलीग्राम: {PLATFORM_OFFICE_DETAILS.telegramHandle}</span>
                  </a>
                )}
                {systemSettings.showWhatsApp && systemSettings.whatsAppNumber && (
                  <a
                    href={`https://wa.me/${systemSettings.whatsAppNumber.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 font-bold text-emerald-700 hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>WhatsApp: +91 {systemSettings.whatsAppNumber}</span>
                  </a>
                )}
                <p className="flex items-center gap-1.5 text-slate-700 font-medium pt-0.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>{PLATFORM_OFFICE_DETAILS.supportHours}</span>
                </p>
              </div>
            </div>

            {/* 2. Registered Office Address */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <p className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                <span>कार्यालय पता (Office Address)</span>
              </p>
              <p className="text-xs sm:text-[13px] font-extrabold text-slate-900">
                {PLATFORM_OFFICE_DETAILS.legalName}
              </p>
              <p className="text-xs sm:text-[13px] text-slate-800 font-medium leading-relaxed">
                {PLATFORM_OFFICE_DETAILS.fullAddress}
              </p>
            </div>

            {/* 3. Complaint & Grievance Desk */}
            <div className="rounded-2xl bg-rose-50/70 border border-rose-200 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-black text-rose-900 uppercase tracking-wide flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>शिकायत डेस्क (Complaint / Support)</span>
                </p>
                <p className="text-xs sm:text-[13px] text-slate-800 font-medium leading-relaxed">
                  पेमेंट, आईडी वेरिफिकेशन या अकाउंट से जुड़ी किसी भी शिकायत के लिए सीधा मैसेज भेजें — 24 घंटे के भीतर समाधान।
                </p>
                <p className="text-xs font-bold text-rose-800 break-all">
                  शिकायत ईमेल: {systemSettings.helplineEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openLegalModal('contact')}
                className="w-full py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl active:scale-95 transition-all text-center"
              >
                ऑनलाइन शिकायत दर्ज करें →
              </button>
            </div>
          </div>

          {/* Quick Nav Grid (Clear readable contrast & comfortable mobile tap spacing) */}
          <div className="py-5 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5 text-xs sm:text-[13px] font-semibold text-slate-800">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wide text-slate-900 mb-2.5">
                कंपनी व सेवाएं
              </p>
              <ul className="space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => openLegalModal('about')}
                    className="hover:text-blue-700 text-left leading-snug"
                  >
                    हमारे बारे में (About)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openLegalModal('services')}
                    className="hover:text-blue-700 text-left leading-snug"
                  >
                    प्लान व सेवाएं (Plans)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openLegalModal('contact')}
                    className="hover:text-blue-700 text-left leading-snug"
                  >
                    संपर्क व शिकायत पेज
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-black uppercase tracking-wide text-slate-900 mb-2.5">
                सहायता व कार्ड
              </p>
              <ul className="space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('faq')}
                    className="hover:text-blue-700 text-left leading-snug"
                  >
                    सामान्य सवाल (FAQ)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setGuidelinesOpen(true)}
                    className="hover:text-blue-700 text-left leading-snug"
                  >
                    उपयोगकर्ता गाइड
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openIdCardModal(currentUser ? 'owner' : 'sponsor')}
                    className="hover:text-blue-700 font-bold text-blue-700 text-left leading-snug"
                  >
                    डिजिटल ID कार्ड देखें
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-black uppercase tracking-wide text-slate-900 mb-2.5">
                कानूनी व नीतियां
              </p>
              <ul className="space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => openLegalModal('privacy')}
                    className="hover:text-emerald-700 font-bold text-left leading-snug"
                  >
                    गोपनीयता नीति (Privacy)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openLegalModal('terms')}
                    className="hover:text-blue-700 text-left leading-snug"
                  >
                    नियम व शर्तें (Terms)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openLegalModal('disclaimer')}
                    className="hover:text-rose-700 text-left leading-snug"
                  >
                    अस्वीकरण (Disclaimer)
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-black uppercase tracking-wide text-slate-900 mb-2.5">
                तुरंत एक्शन
              </p>
              <ul className="space-y-2.5">
                {systemSettings.telegramChannel && (
                  <li>
                    <a
                      href={systemSettings.telegramChannel}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-lg border border-sky-200"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>टेलीग्राम चैनल</span>
                    </a>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={() => setAdminPanelOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-rose-700 hover:bg-rose-100 bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200"
                  >
                    <span>एडमिन पैनल लॉगिन</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Copyright Row (Safe right padding on mobile so floating Telegram icon never hides text) */}
          <div className="pt-4 pr-12 sm:pr-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs text-slate-700 font-medium">
            <p className="leading-relaxed">
              © {new Date().getFullYear()}{' '}
              <strong className="text-slate-900">EmoneyO (EARN MONEY ONLINE)</strong> •{' '}
              {PLATFORM_OFFICE_DETAILS.legalName}. सर्वाधिकार सुरक्षित।
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-800 font-bold">
              <button type="button" onClick={() => openLegalModal('privacy')} className="hover:underline">
                Privacy
              </button>
              <span className="text-slate-400">•</span>
              <button type="button" onClick={() => openLegalModal('terms')} className="hover:underline">
                Terms
              </button>
              <span className="text-slate-400">•</span>
              <button type="button" onClick={() => openLegalModal('disclaimer')} className="hover:underline">
                Disclaimer
              </button>
              <span className="text-slate-400">•</span>
              <button type="button" onClick={() => openLegalModal('contact')} className="hover:underline text-rose-700">
                Complaint
              </button>
            </div>
          </div>
        </footer>
      </main>

      {/* 7. Locked Bottom Navigation */}
      <FooterNav
        user={currentUser}
        onNavigateHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onNavigatePlans={() => scrollToSection('plans')}
        onOpenIdCard={() => openIdCardModal(currentUser ? 'owner' : 'sponsor')}
        onOpenRegister={() => {
          if (!currentUser) {
            setPreSelectedPlanId('normal_10');
            setRegisterModalOpen(true);
          }
        }}
        onOpenSponsorJoin={() => {
          setSponsorJoinPlanId('normal_10');
          setSponsorJoinOpen(true);
        }}
        onOpenSocialChat={() => {
          setDashboardTabReq((p) => ({ tab: 'iois', nonce: p.nonce + 1 }));
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenDashboard={() => {
          if (currentUser) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            setLoginModalOpen(true);
          }
        }}
        onOpenAdmin={() => setAdminPanelOpen(true)}
        onOpenPromotionKit={() => setPromoKitOpen(true)}
        telegramLink={systemSettings.telegramChannel}
      />

      {/* MODALS */}
      {/* 0. Home Page 7-Photo Slider Popup (ONLY on home view when NOT logged in & photos exist) */}
      <HomeSliderPopup
        photos={systemSettings.homeSliderPhotos || []}
        isHomeVisible={!currentUser}
      />

      {/* 1 & 2. Registration & Login Modals (STRICTLY hidden whenever a user is logged in) */}
      {!currentUser && (
        <>
          <RegistrationModal
            isOpen={registerModalOpen}
            onClose={() => setRegisterModalOpen(false)}
            services={systemSettings.services}
            preSelectedPlanId={preSelectedPlanId}
            preFilledSponsorId={preFilledSponsorId}
            onRegisterSuccess={handleRegisterSuccess}
            upiId={systemSettings.upiId}
            upiName={systemSettings.upiName}
          />

          <LoginModal
            isOpen={loginModalOpen}
            onClose={() => setLoginModalOpen(false)}
            onLoginSuccess={handleLoginSuccess}
            onSwitchToRegister={() => {
              setRegisterModalOpen(true);
            }}
          />
        </>
      )}

      {/* Sponsor-Assisted Join Modal (Logged-in users add new members under their sponsor ID) */}
      {currentUser && (
        <SponsorJoinMemberModal
          key={sponsorJoinOpen ? `sj-${sponsorJoinPlanId}` : 'sj-closed'}
          isOpen={sponsorJoinOpen}
          onClose={() => setSponsorJoinOpen(false)}
          sponsor={currentUser}
          services={systemSettings.services}
          upiId={systemSettings.upiId}
          upiName={systemSettings.upiName}
          preSelectedPlanId={sponsorJoinPlanId}
        />
      )}

      {/* 3. Digital ID Card Popup Modal */}
      {idCardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in overflow-y-auto"
          onClick={() => setIdCardModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-md w-full p-3.5 sm:p-5 relative my-auto border border-slate-200 max-h-[92dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 mb-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5" />
                <span>
                  {currentUser
                    ? 'EmoneyO डिजिटल ID कार्ड'
                    : arrivedSponsorId
                    ? 'स्पॉन्सर डिजिटल ID कार्ड'
                    : 'डिजिटल ID कार्ड केंद्र'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setIdCardModalOpen(false)}
                aria-label="बंद करें"
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <DigitalIdCard
                user={currentUser}
                referralSponsorId={arrivedSponsorId}
                initialMode={idCardModalMode}
                isOwner={true}
                isModal={true}
                helplineEmail={systemSettings.helplineEmail}
                onOpenRegister={(planId, sponsorId) => {
                  setIdCardModalOpen(false);
                  if (!currentUser) {
                    if (planId) setPreSelectedPlanId(planId);
                    if (sponsorId) setPreFilledSponsorId(sponsorId);
                    setRegisterModalOpen(true);
                  }
                }}
                onOpenLogin={() => {
                  setIdCardModalOpen(false);
                  if (!currentUser) setLoginModalOpen(true);
                }}
                onSelectSponsor={(sId) => {
                  setIdCardModalOpen(false);
                  if (currentUser) {
                    setSponsorJoinPlanId('normal_10');
                    setSponsorJoinOpen(true);
                  } else {
                    setPreFilledSponsorId(sId);
                    setRegisterModalOpen(true);
                  }
                }}
                onUpdateUser={(updated) => setCurrentUser(updated)}
              />
            </div>
          </div>
        </div>
      )}

      {/* 4. Admin Panel Modal */}
      <AdminPanel
        isOpen={adminPanelOpen}
        onClose={() => setAdminPanelOpen(false)}
        systemSettings={systemSettings}
        onUpdateSettings={(newSettings) => setSystemSettings(newSettings)}
      />

      {/* 5. Promotion Kit Modal */}
      <PromotionKitModal
        isOpen={promoKitOpen}
        onClose={() => setPromoKitOpen(false)}
        user={currentUser}
      />

      {/* 6. User Guideline Modal */}
      <UserGuidelineModal
        isOpen={guidelinesOpen}
        onClose={() => setGuidelinesOpen(false)}
        isLoggedIn={Boolean(currentUser)}
        onOpenRegister={() => {
          if (!currentUser) setRegisterModalOpen(true);
        }}
      />

      {/* 7. Comprehensive Legal & Company Modal */}
      <LegalCompanyModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={legalModalTab}
        systemSettings={systemSettings}
        isLoggedIn={Boolean(currentUser)}
        onSelectPlan={(planId) => {
          if (currentUser) {
            setSponsorJoinPlanId(planId);
            setSponsorJoinOpen(true);
          } else {
            setPreSelectedPlanId(planId);
            setRegisterModalOpen(true);
          }
        }}
        onOpenSponsorJoin={(planId) => {
          setSponsorJoinPlanId(planId || 'normal_10');
          setSponsorJoinOpen(true);
        }}
      />

      {/* 8. MANDATORY PASSWORD UPDATE POPUP (Sponsor-created account first login) */}
      {currentUser?.mustUpdatePassword && (
        <div className="fixed inset-0 z-80 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-amber-400 animate-zoom-out-in">
            <div className="bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 p-4 text-white">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-6 h-6 shrink-0" />
                <div>
                  <h3 className="text-sm sm:text-base font-black">नया सुरक्षित पासवर्ड सेट करें (अनिवार्य)</h3>
                  <p className="text-[11px] text-amber-100">
                    आपका अकाउंट स्पॉन्सर द्वारा जोड़ा गया है — सुरक्षा के लिए अभी अपना निजी पासवर्ड अपडेट करें।
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleMandatoryPasswordSubmit} className="p-4 sm:p-5 space-y-3.5 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 font-semibold leading-relaxed">
                ताकि आपका स्पॉन्सर या कोई अन्य व्यक्ति आपकी ID में लॉगिन न कर सके, कृपया तुरंत नया पासवर्ड बदलें और इसे किसी (Admin / Helpline सहित) से साझा न करें।
              </div>

              {pwdUpdateError && (
                <div className="p-2.5 bg-rose-50 border border-rose-300 rounded-xl text-rose-700 font-bold">
                  {pwdUpdateError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">नया पासवर्ड (कम से कम 6 अक्षर) *</label>
                <div className="relative">
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="नया सुरक्षित पासवर्ड दर्ज करें"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">पासवर्ड की पुष्टि करें *</label>
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="वही नया पासवर्ड दोबारा लिखें"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  नया गुप्त सुरक्षा उत्तर (पासवर्ड रिकवरी हेतु, वैकल्पिक):
                </label>
                <input
                  type="text"
                  value={secAnswerPwd}
                  onChange={(e) => setSecAnswerPwd(e.target.value)}
                  placeholder="जैसे आपका जन्म स्थान या पसंदीदा शहर"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingPwd}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg active:scale-95 transition-all disabled:opacity-50"
              >
                {isUpdatingPwd ? 'अपडेट हो रहा है...' : 'नया पासवर्ड सुरक्षित करें व डैशबोर्ड खोलें'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 9. SINGLE-ACTIVE-DEVICE FORCE LOGOUT SECURITY WARNING MODAL */}
      {forceLogoutMessage && (
        <div className="fixed inset-0 z-90 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-rose-500 animate-zoom-out-in">
            <div className="bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 p-4 text-white flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black">नए डिवाइस पर लॉगिन सुरक्षा सूचना</h3>
                <p className="text-[11px] text-rose-100 font-semibold">Single-Active-Device Security Alert</p>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs">
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-950 font-bold leading-relaxed whitespace-pre-wrap">
                {forceLogoutMessage}
              </div>

              <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-amber-950 space-y-1">
                <p className="font-black text-[11px] text-rose-700 uppercase">जरूरी गोपनीयता नियम:</p>
                <p className="text-[11px] font-semibold leading-relaxed">
                  अपना पासवर्ड, OTP या PIN किसी के साथ साझा न करें — न आधिकारिक टीम Admin के साथ, न किसी अधिकारी के साथ और न ही आधिकारिक HELP LINE पर। अपनी गोपनीयता अपने हाथ में सुरक्षित रखें।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setForceLogoutMessage(null)}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm rounded-xl shadow-md active:scale-95 transition-all"
              >
                ठीक है, मैं समझ गया
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. INCOMPLETE / UN-SYNCED REGISTRATION RETRY POPUP */}
      {pendingSyncPrompt && (
        <div className="fixed inset-0 z-90 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-amber-500 animate-zoom-out-in">
            <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 p-4 text-white flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <RefreshCw className={`w-5 h-5 ${isRetryingSync ? 'animate-spin' : ''}`} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black">अधूरा रजिस्ट्रेशन / सर्वर सिंक रीट्राई</h3>
                <p className="text-[11px] text-amber-100 font-semibold">
                  आपका डेटा लोकल स्टोरेज में सुरक्षित है — सर्वर से सिंक करें
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-950 font-semibold leading-relaxed">
                पिछला रजिस्ट्रेशन या सेशन डेटा अभी सर्वर से पूरी तरह सिंक नहीं हो पाया था। लॉगआउट करने के बजाय आपका डेटा सुरक्षित रखा गया है:
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto">
                {pendingSyncPrompt.items.map((item) => (
                  <div key={item.tempId} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-black text-slate-900">
                      {item.user?.name || item.payload?.name || 'Pending User'}{' '}
                      {item.user?.memberId && (
                        <span className="font-mono text-blue-700">({item.user.memberId})</span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {item.user?.email || item.payload?.email || ''} • {item.reason}
                    </p>
                  </div>
                ))}
                {pendingSyncPrompt.items.length === 0 && pendingSyncPrompt.cachedUser && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-black text-slate-900">
                      {pendingSyncPrompt.cachedUser.name} ({pendingSyncPrompt.cachedUser.memberId})
                    </p>
                    <p className="text-[11px] text-slate-600">
                      लोकल कैश प्रोफ़ाइल सर्वर के साथ सिंक के लिए तैयार है।
                    </p>
                  </div>
                )}
              </div>

              {syncRetryStatus && (
                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 font-bold">
                  {syncRetryStatus}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleRetryIncompleteSync}
                  disabled={isRetryingSync}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black rounded-xl shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isRetryingSync ? 'animate-spin' : ''}`} />
                  <span>{isRetryingSync ? 'सिंक हो रहा है...' : 'अभी सर्वर से सिंक रीट्राई करें'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.setItem('emo_sync_prompt_dismissed', '1');
                    setPendingSyncPrompt(null);
                  }}
                  className="py-2.5 px-4 border border-slate-300 text-slate-700 font-bold rounded-xl hover:bg-slate-50"
                >
                  बाद में
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 11. REJECTED ACCOUNT REASON POPUP (Shown on EVERY login / refresh for rejected members) */}
      {rejectionPopupUser && (
        <div className="fixed inset-0 z-90 flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-rose-600 animate-zoom-out-in">
            <div className="bg-gradient-to-r from-rose-700 via-red-600 to-rose-700 p-4 text-white flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <XCircle className="w-6 h-6 text-amber-200" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black">अकाउंट सत्यापन अस्वीकृत (KYC Rejected)</h3>
                <p className="text-[11px] text-rose-100 font-mono font-bold">
                  ID: {rejectionPopupUser.memberId} • {rejectionPopupUser.name}
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 text-xs">
              <div className="p-3.5 bg-rose-50 border-2 border-rose-200 rounded-2xl space-y-1.5">
                <p className="text-[11px] font-black uppercase text-rose-700 tracking-wide">
                  रिजेक्ट करने की वजह (Rejection Reason):
                </p>
                <p className="text-sm font-black text-rose-950 leading-relaxed whitespace-pre-wrap">
                  {rejectionPopupUser.rejectionReason ||
                    'पेमेंट सत्यापन में विसंगति या अधूरा स्क्रीनशॉट पाया गया है।'}
                </p>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 font-semibold leading-relaxed">
                आपका पूरा डेटा सुरक्षित है (डिलीट नहीं किया गया है)। कृपया सही पेमेंट स्क्रीनशॉट व UTR नंबर सीधे Admin Support Chat में भेजकर दोबारा सत्यापन करवाएं।
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRejectionPopupUser(null);
                    setDashboardTabReq((prev) => ({ tab: 'chat', nonce: prev.nonce + 1 }));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black rounded-xl shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>📩 Admin Support Chat पर जाएं</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRejectionPopupUser(null)}
                  className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl"
                >
                  बंद करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
