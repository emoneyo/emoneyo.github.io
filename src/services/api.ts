import {
  User,
  SystemSettings,
  ReferralMember,
  ChatMessage,
  DeviceSession,
  DirectMessage,
  SocialGroup,
  GroupMessage,
  SocialPost,
  ContactInquiry,
  AuditLogEntry,
  IncompleteRegistrationRecord,
  AvatarFrameType,
  FormResponseRecord,
} from '../types';
import {
  submitRegistrationToCloud,
  fetchPublicMemberProfileFromCloud,
  type CloudRegistrationInput,
} from './firestoreDb';

async function pushCloudRegistrationSafe(
  input: CloudRegistrationInput,
  timeoutMs = 5500
): Promise<{ success: boolean; responseId: string; quotaExceeded?: boolean; error?: string }> {
  const submitPromise = submitRegistrationToCloud(input).catch((err) => ({
    success: false,
    responseId: input.responseId,
    error: err instanceof Error ? err.message : String(err),
  }));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<{
    success: boolean;
    responseId: string;
    error: string;
  }>((resolve) => {
    timer = setTimeout(
      () => resolve({ success: false, responseId: input.responseId, error: 'cloud_timeout' }),
      timeoutMs
    );
  });
  try {
    return await Promise.race([submitPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mergePublicCloudStatus(user: User, cloudPub: Awaited<ReturnType<typeof fetchPublicMemberProfileFromCloud>>): User {
  if (!cloudPub) return user;
  const localTs = String(user.statusUpdatedAt || user.registrationDate || '');
  const cloudTs = String(cloudPub.statusUpdatedAt || '');
  const statusDiffers =
    cloudPub.verificationStatus !== user.verificationStatus ||
    Boolean(cloudPub.isBanned) !== Boolean(user.isBanned);
  if (!statusDiffers) return user;
  const cloudIsNewer =
    (cloudTs && (!localTs || cloudTs >= localTs)) ||
    (user.verificationStatus === 'pending' &&
      (cloudPub.verificationStatus === 'approved' || cloudPub.verificationStatus === 'rejected')) ||
    (cloudPub.isBanned && !user.isBanned);
  if (!cloudIsNewer) return user;
  return {
    ...user,
    verificationStatus: cloudPub.verificationStatus,
    canShareReferral: cloudPub.verificationStatus === 'approved',
    isBanned: Boolean(cloudPub.isBanned),
    statusUpdatedAt: cloudPub.statusUpdatedAt || user.statusUpdatedAt,
    rejectionReason: cloudPub.verificationStatus === 'rejected' ? user.rejectionReason : undefined,
  };
}

// Default EmoneyO Settings
const defaultSettings: SystemSettings = {
  helplineEmail: 'In-App Support Desk',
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
        'डिजिटल आईडी कार्ड व प्रमोशन किट',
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
      contact: 'आधिकारिक इन-ऐप सपोर्ट डेस्क',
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
};

const defaultAdminUser: User = {
  memberId: 'EMO10ADMIN01',
  username: 'vikas_admin',
  name: 'Vikas Kumar (Founder)',
  email: 'official-desk@internal',
  phone: '8877490845',
  bio: 'Founder & Managing Head at EmoneyO (EARN MONEY ONLINE). Help & Official Updates via IOIS CHAT & HELP.',
  paymentAddress: '8877490845@spicepay',
  accountHolderType: 'self',
  planId: 'fast_1000',
  planName: 'EmoneyO Fast Income Platinum (₹1000)',
  planAmount: 1000,
  sponsorId: 'SYSTEM',
  sponsorName: 'EmoneyO Official Head Office',
  profilePic: './emoneyo-logo.png',
  personalQrLink: 'upi://pay?pa=8877490845@spicepay&pn=Vikas%20Kumar',
  avatarFrame: 'royal_gold_wings',
  privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
  verificationStatus: 'approved',
  canShareReferral: true,
  registrationDate: '2025-01-01T10:00:00.000Z',
  friends: [],
  friendRequestsSent: [],
  friendRequestsReceived: [],
  profileViewsCount: 0,
  profileViewers: [],
  activeDevices: [
    {
      deviceId: 'admin-dev-01',
      deviceName: 'Master Device',
      deviceType: 'desktop',
      browser: 'Chrome Desktop',
      os: 'Admin OS',
      lastActive: new Date().toISOString(),
      isCurrent: true,
    },
  ],
  editHistory: [],
  originalRegistration: {
    name: 'Vikas Kumar (Founder)',
    email: 'official-desk@internal',
    phone: '8877490845',
    paymentAddress: '8877490845@spicepay',
    planId: 'fast_1000',
    sponsorId: 'SYSTEM',
    date: '2025-01-01T10:00:00.000Z',
  },
};

// In-memory runtime cache only (localStorage database system disabled — central Express server is source of truth)
const _memStoreMap = new Map<string, string>();
const runtimeCache = {
  getItem(key: string): string | null {
    return _memStoreMap.has(key) ? (_memStoreMap.get(key) as string) : null;
  },
  setItem(key: string, value: string): void {
    _memStoreMap.set(key, String(value));
  },
  removeItem(key: string): void {
    _memStoreMap.delete(key);
  },
};

const STORAGE_KEYS = {
  USERS: 'emo_db_users_v2',
  SETTINGS: 'emo_db_settings_v2',
  MESSAGES: 'emo_db_messages_v2',
  CONTACTS: 'emo_db_contacts_v2',
  AUDIT_LOGS: 'emo_db_audit_logs_v1',
  INCOMPLETE_REGS: 'emo_pending_registrations_v1',
  SECURE_REG_DRAFT: 'emo_secure_reg_draft_v1',
  SECURE_DRAFT_ID: 'emo_secure_draft_id_v1',
  REMOTE_API_URL: 'emo_remote_api_url_v1',
  RESPONSES: 'emo_db_responses_v1',
  ADMIN_TOKEN: 'emo_admin_session_token_v1',
  LOCAL_ADMIN_HASH: 'emo_local_admin_hash_v1',
};

export interface SecureRegistrationDraft {
  draftId: string;
  sponsorId: string;
  name: string;
  email: string;
  phone: string;
  paymentAddress: string;
  accountHolderType: 'self' | 'parent';
  planId: string;
  utrNumber?: string;
  profilePic?: string;
  personalQrLink?: string;
  avatarFrame?: string;
  paymentScreenshot?: string;
  securityQuestion?: string;
  updatedAt: string;
}

function getOrCreateDraftId(): string {
  try {
    let id = runtimeCache.getItem(STORAGE_KEYS.SECURE_DRAFT_ID);
    if (!id) {
      id = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      runtimeCache.setItem(STORAGE_KEYS.SECURE_DRAFT_ID, id);
    }
    return id;
  } catch {
    return `draft-${Date.now()}`;
  }
}

function computeDraftIntegritySignature(payloadStr: string): string {
  const deviceKey =
    (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('emo_device_id')) || 'emo-vault-key';
  let h1 = 0x811c9dc5;
  const combined = `${deviceKey}|${payloadStr}`;
  for (let i = 0; i < combined.length; i++) {
    h1 ^= combined.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

function encodeSecureEnvelope(data: SecureRegistrationDraft): string {
  const json = JSON.stringify(data);
  const sig = computeDraftIntegritySignature(json);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return JSON.stringify({ v: 1, sig, p: btoa(bin), ts: data.updatedAt });
}

function decodeSecureEnvelope(raw: string): SecureRegistrationDraft | null {
  try {
    const env = JSON.parse(raw);
    if (!env || env.v !== 1 || !env.p || !env.sig) return null;
    const bin = atob(env.p);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const expected = computeDraftIntegritySignature(json);
    if (expected !== env.sig) return null;
    return JSON.parse(json) as SecureRegistrationDraft;
  } catch {
    return null;
  }
}

export function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidTenDigitPhone(raw: string): boolean {
  return /^\d{10}$/.test(normalizePhone(raw));
}

const SYNC_CHANNEL_NAME = 'emo_platform_sync_v1';

export function notifyCrossTabSync(
  reason: 'users' | 'settings' | 'audit' | 'messages' | 'responses' = 'users'
) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: 'sync', reason, ts: Date.now() });
      ch.close();
    }
  } catch {
    // ignore unsupported BroadcastChannel
  }
}

export function subscribeCrossTabSync(onSync: (reason?: string) => void): () => void {
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.onmessage = (ev) => {
        onSync(ev?.data?.reason);
      };
    }
  } catch {
    // ignore
  }
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === STORAGE_KEYS.USERS ||
      e.key === STORAGE_KEYS.SETTINGS ||
      e.key === STORAGE_KEYS.AUDIT_LOGS ||
      e.key === STORAGE_KEYS.MESSAGES ||
      e.key === STORAGE_KEYS.INCOMPLETE_REGS ||
      e.key === STORAGE_KEYS.RESPONSES
    ) {
      onSync(e.key === STORAGE_KEYS.RESPONSES ? 'responses' : 'storage');
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    try {
      ch?.close();
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function generateLocalResponseId(existing: FormResponseRecord[]): string {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const prefix = `RES-${ymd}-`;
  let maxSeq = 0;
  for (const r of existing) {
    if (r.responseId?.startsWith(prefix)) {
      const n = parseInt(r.responseId.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function getLocalResponses(): FormResponseRecord[] {
  try {
    const raw = runtimeCache.getItem(STORAGE_KEYS.RESPONSES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalResponses(list: FormResponseRecord[], notify = true): void {
  const dedupMap = new Map<string, FormResponseRecord>();
  for (const r of list) {
    if (!r?.responseId) continue;
    const prev = dedupMap.get(r.responseId);
    if (!prev) {
      dedupMap.set(r.responseId, r);
    } else {
      dedupMap.set(r.responseId, {
        ...prev,
        ...r,
        seenByAdmin: Boolean(prev.seenByAdmin || r.seenByAdmin),
        seenAt: r.seenAt || prev.seenAt,
        paymentScreenshot: r.paymentScreenshot || prev.paymentScreenshot,
        hasScreenshot: Boolean(r.hasScreenshot || prev.hasScreenshot || r.paymentScreenshot || prev.paymentScreenshot),
      });
    }
  }
  const sorted = Array.from(dedupMap.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
  try {
    runtimeCache.setItem(STORAGE_KEYS.RESPONSES, JSON.stringify(sorted));
  } catch {
    // Strip heavy base64 screenshots from responses cache on quota pressure (users store keeps them)
    try {
      const compact = sorted.map((r) => ({
        ...r,
        hasScreenshot: Boolean(r.hasScreenshot || r.paymentScreenshot),
        paymentScreenshot: undefined,
      }));
      runtimeCache.setItem(STORAGE_KEYS.RESPONSES, JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
  if (notify) notifyCrossTabSync('responses');
}

function upsertLocalResponse(record: FormResponseRecord): FormResponseRecord {
  const list = getLocalResponses();
  const idx = list.findIndex((r) => r.responseId === record.responseId);
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      ...record,
      seenByAdmin: Boolean(list[idx].seenByAdmin || record.seenByAdmin),
      seenAt: record.seenAt || list[idx].seenAt,
      paymentScreenshot: record.paymentScreenshot || list[idx].paymentScreenshot,
      hasScreenshot: Boolean(
        record.hasScreenshot || list[idx].hasScreenshot || record.paymentScreenshot || list[idx].paymentScreenshot
      ),
    };
  } else {
    list.unshift(record);
  }
  saveLocalResponses(list, true);
  return record;
}

function buildLocalResponsesFromUsers(): FormResponseRecord[] {
  const users = getLocalUsers();
  const existing = getLocalResponses();
  const byMember = new Set(existing.map((r) => r.memberId.toUpperCase()));
  const merged = [...existing];
  let added = false;

  for (const u of users) {
    const upper = String(u.memberId || '').toUpperCase();
    if (!upper || upper === 'EMO10ADMIN01') continue;
    if (!byMember.has(upper)) {
      const responseId = u.responseId || generateLocalResponseId(merged);
      merged.push({
        responseId,
        memberId: u.memberId,
        submissionType: u.registeredBySponsor ? 'sponsor_join' : 'registration',
        submittedAt: u.registrationDate || new Date().toISOString(),
        name: u.name,
        username: u.username,
        email: u.email,
        phone: u.phone,
        sponsorId: u.sponsorId,
        sponsorName: u.sponsorName,
        planId: u.planId,
        planName: u.planName,
        planAmount: u.planAmount,
        paymentAddress: u.paymentAddress,
        accountHolderType: u.accountHolderType || 'self',
        utrNumber: u.utrNumber,
        hasScreenshot: Boolean(u.paymentScreenshot),
        paymentScreenshot: u.paymentScreenshot,
        verificationStatus: u.verificationStatus,
        rejectionReason: u.rejectionReason,
        deviceSummary: u.activeDevices?.[0]
          ? `${u.activeDevices[0].browser || 'Browser'} · ${u.activeDevices[0].os || 'OS'}`
          : undefined,
        sourceHost: typeof window !== 'undefined' ? window.location.origin : undefined,
        seenByAdmin: u.verificationStatus !== 'pending',
      });
      byMember.add(upper);
      added = true;
    }
  }

  if (added) {
    saveLocalResponses(merged, false);
  }

  const userMap = new Map(users.map((u) => [u.memberId.toUpperCase(), u]));
  return merged
    .map((r) => {
      const liveUser = userMap.get(r.memberId.toUpperCase());
      return {
        ...r,
        verificationStatus: liveUser?.verificationStatus || r.verificationStatus,
        rejectionReason:
          liveUser?.verificationStatus === 'rejected'
            ? liveUser.rejectionReason || r.rejectionReason
            : r.verificationStatus === 'rejected'
            ? r.rejectionReason
            : undefined,
        paymentScreenshot: r.paymentScreenshot || liveUser?.paymentScreenshot || undefined,
        hasScreenshot: Boolean(r.paymentScreenshot || liveUser?.paymentScreenshot || r.hasScreenshot),
        utrNumber: r.utrNumber || liveUser?.utrNumber || undefined,
      };
    })
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
}

function syncVerificationToLocalResponses(
  memberId: string,
  action: 'approve' | 'reject',
  reason?: string
): void {
  const upper = memberId.trim().toUpperCase();
  const list = getLocalResponses();
  const nowIso = new Date().toISOString();
  let changed = false;
  for (const r of list) {
    if (r.memberId.toUpperCase() === upper) {
      r.verificationStatus = action === 'approve' ? 'approved' : 'rejected';
      r.rejectionReason = action === 'reject' ? reason || 'पेमेंट सत्यापन में विसंगति।' : undefined;
      r.seenByAdmin = true;
      r.seenAt = r.seenAt || nowIso;
      changed = true;
    }
  }
  if (changed) {
    saveLocalResponses(list, true);
  }
}

function getLocalAuditLogs(): AuditLogEntry[] {
  try {
    const raw = runtimeCache.getItem(STORAGE_KEYS.AUDIT_LOGS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAuditEntryLocally(entry: AuditLogEntry) {
  try {
    const logs = getLocalAuditLogs();
    if (!logs.some((l) => l.id === entry.id)) {
      logs.unshift(entry);
      runtimeCache.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs.slice(0, 400)));
      notifyCrossTabSync('audit');
    }
  } catch {
    // ignore quota issues
  }
}

function readIncompleteRegs(): IncompleteRegistrationRecord[] {
  try {
    const raw = runtimeCache.getItem(STORAGE_KEYS.INCOMPLETE_REGS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeIncompleteRegs(items: IncompleteRegistrationRecord[]) {
  try {
    if (items.length === 0) {
      runtimeCache.removeItem(STORAGE_KEYS.INCOMPLETE_REGS);
    } else {
      runtimeCache.setItem(STORAGE_KEYS.INCOMPLETE_REGS, JSON.stringify(items.slice(0, 20)));
    }
  } catch {
    // ignore
  }
}

function addIncompleteReg(rec: IncompleteRegistrationRecord) {
  const existing = readIncompleteRegs().filter((r) => r.tempId !== rec.tempId);
  existing.unshift(rec);
  writeIncompleteRegs(existing);
}

function removeIncompleteReg(tempIdOrMemberId: string) {
  const clean = String(tempIdOrMemberId || '').trim().toUpperCase();
  const next = readIncompleteRegs().filter(
    (r) => r.tempId.toUpperCase() !== clean && (r.user?.memberId || '').toUpperCase() !== clean
  );
  writeIncompleteRegs(next);
}

function getLocalUsers(): User[] {
  try {
    const raw = runtimeCache.getItem(STORAGE_KEYS.USERS);
    if (!raw) {
      const init = [defaultAdminUser];
      runtimeCache.setItem(STORAGE_KEYS.USERS, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw);
  } catch {
    return [defaultAdminUser];
  }
}

function saveLocalUsers(users: User[], protectMemberId?: string) {
  try {
    runtimeCache.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    notifyCrossTabSync('users');
  } catch (e) {
    try {
      // Auto-compact heavy screenshots from non-active records if browser quota is tight
      const activeId = (protectMemberId || sessionStorage.getItem('emo_active_member_id') || '').toUpperCase();
      const compacted = users.map((u) => {
        if (u.memberId.toUpperCase() === activeId) return u;
        return {
          ...u,
          paymentScreenshot: u.paymentScreenshot && u.paymentScreenshot.length > 60000 ? undefined : u.paymentScreenshot,
        };
      });
      runtimeCache.setItem(STORAGE_KEYS.USERS, JSON.stringify(compacted));
      notifyCrossTabSync('users');
    } catch {
      try {
        // Emergency pass: keep every member's identity/status/UTR intact even under tight 5MB quota
        const minimal = users.map((u) => ({
          ...u,
          paymentScreenshot: undefined,
          profilePic: u.profilePic && u.profilePic.length > 20000 ? '' : u.profilePic,
        }));
        runtimeCache.setItem(STORAGE_KEYS.USERS, JSON.stringify(minimal));
        notifyCrossTabSync('users');
      } catch (e2) {
        console.error('Local save error', e, e2);
      }
    }
  }
}

function syncUserToIncompleteRegs(user: User) {
  if (!user || !user.memberId) return;
  const cleanId = user.memberId.trim().toUpperCase();
  const items = readIncompleteRegs();
  let changed = false;
  const next = items.map((rec) => {
    if (rec.user?.memberId && rec.user.memberId.trim().toUpperCase() === cleanId) {
      changed = true;
      return { ...rec, user: { ...rec.user, ...user } };
    }
    return rec;
  });
  if (changed) {
    writeIncompleteRegs(next);
  }
}

function mergeVerificationAndFields(existing: any, inc: any, cleanId: string, extras?: { password?: string; securityAnswer?: string; paymentScreenshot?: string }): any {
  const merged: any = {
    ...existing,
    ...inc,
    memberId: existing?.memberId || cleanId,
    password:
      extras?.password ||
      ((inc as any)?.password && (inc as any).password !== 'Password@123'
        ? (inc as any).password
        : existing?.password || (inc as any)?.password),
    securityAnswer: extras?.securityAnswer || (inc as any)?.securityAnswer || existing?.securityAnswer,
    paymentScreenshot: extras?.paymentScreenshot || inc?.paymentScreenshot || existing?.paymentScreenshot,
    utrNumber: inc?.utrNumber || existing?.utrNumber,
    paymentSubmittedAt: inc?.paymentSubmittedAt || existing?.paymentSubmittedAt,
  };

  const exStatus = existing?.verificationStatus as 'pending' | 'approved' | 'rejected' | undefined;
  const inStatus = inc?.verificationStatus as 'pending' | 'approved' | 'rejected' | undefined;
  const exStatusTs = String(existing?.statusUpdatedAt || '');
  const inStatusTs = String(inc?.statusUpdatedAt || '');
  const inPayTs = String(inc?.paymentSubmittedAt || '');

  let resolvedStatus: 'pending' | 'approved' | 'rejected' = inStatus || exStatus || 'pending';
  let resolvedReason: string | undefined = inc?.rejectionReason || existing?.rejectionReason;
  let resolvedStatusTs: string | undefined = inStatusTs || exStatusTs || undefined;

  if (exStatus) {
    if (exStatus === 'approved') {
      if (inStatus === 'rejected' && inStatusTs && (!exStatusTs || inStatusTs > exStatusTs)) {
        resolvedStatus = 'rejected';
        resolvedReason = inc?.rejectionReason || existing?.rejectionReason;
        resolvedStatusTs = inStatusTs;
      } else {
        resolvedStatus = 'approved';
        resolvedReason = undefined;
        resolvedStatusTs = exStatusTs || inStatusTs || undefined;
      }
    } else if (inStatusTs && exStatusTs) {
      if (inStatusTs >= exStatusTs && (inStatus === 'approved' || inStatus === 'rejected')) {
        resolvedStatus = inStatus;
        resolvedReason = resolvedStatus === 'rejected' ? inc?.rejectionReason || existing?.rejectionReason : undefined;
        resolvedStatusTs = inStatusTs;
      } else if (exStatus === 'rejected' && inStatus === 'pending' && inc?.utrNumber && inPayTs && inPayTs > exStatusTs) {
        resolvedStatus = 'pending';
        resolvedReason = undefined;
        resolvedStatusTs = inPayTs;
      } else {
        resolvedStatus = exStatus;
        resolvedReason = resolvedStatus === 'rejected' ? existing?.rejectionReason : undefined;
        resolvedStatusTs = exStatusTs;
      }
    } else if (exStatusTs && !inStatusTs) {
      // Explicit stamped local admin decision beats unstamped snapshot unless user submitted a newer UTR while rejected
      if (inStatus === 'pending' && inc?.utrNumber && inPayTs && inPayTs > exStatusTs) {
        resolvedStatus = 'pending';
        resolvedReason = undefined;
        resolvedStatusTs = inPayTs;
      } else {
        resolvedStatus = exStatus;
        resolvedReason = resolvedStatus === 'rejected' ? existing?.rejectionReason : undefined;
        resolvedStatusTs = exStatusTs;
      }
    } else if (inStatusTs && !exStatusTs) {
      resolvedStatus = inStatus || exStatus;
      resolvedReason = resolvedStatus === 'rejected' ? inc?.rejectionReason || existing?.rejectionReason : undefined;
      resolvedStatusTs = inStatusTs;
    } else {
      // Neither is timestamped: approved > rejected > pending (except newer UTR moves rejected -> pending)
      if (exStatus === 'rejected') {
        if (inStatus === 'approved') {
          resolvedStatus = 'approved';
          resolvedReason = undefined;
        } else if (inStatus === 'pending' && inc?.utrNumber && inPayTs > String(existing?.paymentSubmittedAt || '')) {
          resolvedStatus = 'pending';
          resolvedReason = undefined;
        } else {
          resolvedStatus = 'rejected';
          resolvedReason = existing?.rejectionReason || inc?.rejectionReason;
        }
      } else {
        resolvedStatus = inStatus || 'pending';
        resolvedReason = resolvedStatus === 'rejected' ? inc?.rejectionReason || existing?.rejectionReason : undefined;
      }
    }
  }

  merged.verificationStatus = resolvedStatus;
  merged.canShareReferral = resolvedStatus === 'approved';
  merged.rejectionReason = resolvedStatus === 'rejected' ? resolvedReason : undefined;
  if (resolvedStatusTs) merged.statusUpdatedAt = resolvedStatusTs;

  return merged;
}

function upsertLocalUser(user: User, extras?: { password?: string; securityAnswer?: string; paymentScreenshot?: string }) {
  if (!user || !user.memberId) return;
  const users = getLocalUsers();
  const cleanId = user.memberId.trim().toUpperCase();
  const idx = users.findIndex((u) => u.memberId.toUpperCase() === cleanId);
  const existing: any = idx !== -1 ? users[idx] : {};
  const merged = idx !== -1 ? mergeVerificationAndFields(existing, user, cleanId, extras) : { ...user, ...extras };
  if (idx !== -1) {
    users[idx] = merged;
  } else {
    users.push(merged);
  }
  syncUserToIncompleteRegs(merged);
  saveLocalUsers(users, merged.memberId);
}

function upsertLocalUsersBatch(incomingUsers: User[]): { addedUsers: number; updatedUsers: number; users: User[] } {
  const users = getLocalUsers();
  let addedUsers = 0;
  let updatedUsers = 0;

  for (const inc of incomingUsers) {
    if (!inc || !inc.memberId) continue;
    const cleanId = String(inc.memberId).trim().toUpperCase();
    const incPhone = normalizePhone(inc.phone || '');
    const incEmail = String(inc.email || '').trim().toLowerCase();
    const idx = users.findIndex(
      (u) =>
        u.memberId.toUpperCase() === cleanId ||
        (isValidTenDigitPhone(incPhone) && normalizePhone(u.phone) === incPhone && u.email.trim().toLowerCase() === incEmail)
    );
    if (idx === -1) {
      users.push({ ...inc, memberId: cleanId });
      addedUsers++;
    } else {
      const merged = mergeVerificationAndFields(users[idx], inc, cleanId);
      users[idx] = merged;
      updatedUsers++;
    }
  }
  saveLocalUsers(users);
  return { addedUsers, updatedUsers, users };
}

function getLocalSettings(): SystemSettings {
  try {
    const raw = runtimeCache.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) {
      runtimeCache.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(defaultSettings));
      return defaultSettings;
    }
    const parsed = JSON.parse(raw);
    if (!parsed.leaderProfiles) {
      parsed.leaderProfiles = defaultSettings.leaderProfiles;
    }
    if (!Array.isArray(parsed.homeSliderPhotos)) {
      parsed.homeSliderPhotos = [];
    }
    return parsed;
  } catch {
    return defaultSettings;
  }
}

function saveLocalSettings(settings: SystemSettings) {
  try {
    runtimeCache.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    notifyCrossTabSync('settings');
  } catch (e) {
    console.error('Local save error', e);
  }
}

function getLocalMessages(): ChatMessage[] {
  try {
    const raw = runtimeCache.getItem(STORAGE_KEYS.MESSAGES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalMessages(msgs: ChatMessage[]) {
  try {
    runtimeCache.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(msgs));
    notifyCrossTabSync('messages');
  } catch (e) {
    console.error('Local save error', e);
  }
}

function generateMemberIdLocal(users: User[], name: string, planAmount: number): string {
  const parts = name.trim().split(/\s+/);
  let initials = 'XX';
  if (parts.length >= 2) {
    initials = (parts[0][0] || 'X') + (parts[parts.length - 1][0] || 'X');
  } else if (name.length >= 2) {
    initials = name.slice(0, 2);
  }
  initials = initials.toUpperCase();
  const prefix = `EMO${planAmount}${initials}`;
  const existingMatches = users.filter((u) => u.memberId.startsWith(prefix));
  let counter = existingMatches.length + 1;
  let candidate = `${prefix}${String(counter).padStart(2, '0')}`;
  while (users.some((u) => u.memberId === candidate)) {
    counter++;
    candidate = `${prefix}${String(counter).padStart(2, '0')}`;
  }
  return candidate;
}

export const isStaticHost =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('github.io') ||
    (window.location.hostname === 'localhost' && window.location.port !== '3000'));

export function sanitizeBaseUrl(rawUrl: string): string {
  let trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  // Allow users to paste bare hostnames like "emoneyo-api.onrender.com" without "https://"
  if (!/^https?:\/\//i.test(trimmed)) {
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed);
    trimmed = `${isLocalHost ? 'http' : 'https'}://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

let runtimeConfigApiBase = '';
let runtimeConfigLoaded = false;
let inMemoryAdminToken = '';

export function getRemoteApiBaseUrl(): string {
  try {
    const saved = true ? runtimeCache.getItem(STORAGE_KEYS.REMOTE_API_URL) || '' : '';
    if (saved) {
      const cleanSaved = sanitizeBaseUrl(saved);
      if (cleanSaved) return cleanSaved;
    }
  } catch {
    // ignore
  }
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL || '';
  const cleanEnv = sanitizeBaseUrl(envUrl);
  if (cleanEnv) return cleanEnv;
  return runtimeConfigApiBase;
}

export async function loadRuntimeApiConfig(): Promise<string> {
  if (runtimeConfigLoaded || typeof window === 'undefined') {
    return getRemoteApiBaseUrl();
  }
  runtimeConfigLoaded = true;
  const existing = getRemoteApiBaseUrl();
  if (existing || !isStaticHost) return existing;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch('./api-config.json', { cache: 'no-store', signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return '';
    const json = await res.json();
    const clean = sanitizeBaseUrl(json?.apiBaseUrl || '');
    if (clean) {
      runtimeConfigApiBase = clean;
      return clean;
    }
  } catch {
    // optional file unavailable or offline
  }
  return '';
}

export function setRemoteApiBaseUrl(url: string): string {
  const clean = sanitizeBaseUrl(url);
  try {
    if (clean) {
      runtimeCache.setItem(STORAGE_KEYS.REMOTE_API_URL, clean);
    } else {
      runtimeCache.removeItem(STORAGE_KEYS.REMOTE_API_URL);
    }
  } catch {
    // ignore
  }
  return clean;
}

export function initRemoteApiFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const apiParam = url.searchParams.get('api');
    if (apiParam) {
      const clean = setRemoteApiBaseUrl(apiParam);
      if (clean) {
        url.searchParams.delete('api');
        window.history.replaceState({}, '', url.toString());
      }
    }
  } catch {
    // ignore
  }
}

export function resolveApiUrl(path: string): string {
  if (!path.startsWith('/')) return path;
  const base = getRemoteApiBaseUrl();
  return base ? `${base}${path}` : path;
}

export function buildReferralLink(memberId: string): string {
  if (typeof window === 'undefined') return `?ref=${encodeURIComponent(memberId)}`;
  const url = new URL(`${window.location.origin}${window.location.pathname}`);
  url.searchParams.set('ref', memberId);
  return url.toString();
}

export function buildGitHubSyncLink(apiBase?: string): string {
  const candidate = sanitizeBaseUrl(
    apiBase ||
      getRemoteApiBaseUrl() ||
      (typeof window !== 'undefined' && !isStaticHost ? window.location.origin : '')
  );
  if (!candidate) return 'https://emoneyo.github.io/';
  const url = new URL('https://emoneyo.github.io/');
  url.searchParams.set('api', candidate);
  return url.toString();
}

export function encodeSingleUserSyncCode(user: User): string {
  const cachedMatch = getLocalUsers().find(
    (u) => u.memberId.toUpperCase() === user.memberId.trim().toUpperCase()
  );
  const mergedRecord: any = cachedMatch
    ? mergeVerificationAndFields(cachedMatch, user, user.memberId.trim().toUpperCase())
    : { ...user };
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'EmoneyO',
    singleUserSync: true,
    sourceHost: typeof window !== 'undefined' ? window.location.origin : '',
    users: [mergedRecord],
  };
  const jsonStr = JSON.stringify(payload);
  try {
    const bytes = new TextEncoder().encode(jsonStr);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return `EMO-SYNC-V1:${btoa(bin)}`;
  } catch {
    return jsonStr;
  }
}

export function resolveWebSocketUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const base = getRemoteApiBaseUrl();
  if (base) {
    try {
      const parsed = new URL(base);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}/ws`;
    } catch {
      return null;
    }
  }
  if (isStaticHost) return null;
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${window.location.host}/ws`;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest only when SubtleCrypto is unavailable (non-HTTPS localhost)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] + ((h2 << 6) + (h2 >> 2));
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

// Safe fetch: routes through configured central backend URL if set, auto-attaches admin Bearer token,
// adds clean abort timeout, and performs 1 safe retry on transient 502/503/504 errors for idempotent GET requests.
async function safeFetch(url: string, options?: RequestInit): Promise<any> {
  if (url.startsWith('/api/') && isStaticHost && !getRemoteApiBaseUrl()) {
    throw new Error('Static host without remote API URL');
  }
  const method = String(options?.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 2 : 1;
  const headers = new Headers(options?.headers || undefined);
  if (url.startsWith('/api/admin/') && url !== '/api/admin/login' && !headers.has('Authorization')) {
    if (inMemoryAdminToken) {
      headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
    }
  }

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = options?.signal ? null : new AbortController();
    const timeoutMs = method === 'GET' ? 16000 : 28000;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const isRemoteCall = url.startsWith('/api/') && Boolean(getRemoteApiBaseUrl());
      const res = await fetch(resolveApiUrl(url), {
        ...options,
        mode: isRemoteCall ? 'cors' : options?.mode,
        headers,
        signal: options?.signal || controller?.signal,
      });
      if (timer) clearTimeout(timer);

      if (attempt < maxAttempts && (res.status === 502 || res.status === 503 || res.status === 504)) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }

      const contentType = res.headers.get('content-type') || '';
      if (res.status === 401 && url.startsWith('/api/admin/') && url !== '/api/admin/login') {
        inMemoryAdminToken = '';
      }
      if (contentType.includes('application/json')) {
        return await res.json();
      }
      if (!res.ok || contentType.includes('text/html')) {
        const nonRetryable = new Error(`Endpoint unavailable (${res.status})`);
        (nonRetryable as any).__noRetry = res.status >= 400 && res.status < 500;
        throw nonRetryable;
      }
      return await res.json();
    } catch (err: any) {
      if (timer) clearTimeout(timer);
      lastError = err;
      if (err?.__noRetry) break;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

export const api = {
  // 1. System Settings (Express + localStorage)
  async getSettings(): Promise<{ success: boolean; settings: SystemSettings }> {
    try {
      const res = await safeFetch('/api/settings');
      if (res?.success && res.settings) {
        saveLocalSettings(res.settings);
        return { success: true, settings: res.settings };
      }
    } catch {
      // static fallback below
    }

    return { success: true, settings: getLocalSettings() };
  },

  // 2. Check Sponsor ID (Express -> localStorage)
  async checkSponsor(sponsorId: string): Promise<{ success: boolean; sponsor?: any; message?: string }> {
    const trimmed = sponsorId.trim().toUpperCase();
    try {
      const serverRes = await safeFetch(`/api/sponsor/check/${encodeURIComponent(trimmed)}`);
      if (serverRes?.success) return serverRes;
    } catch {
      // fallback below
    }

    if (trimmed === 'SYSTEM' || trimmed === 'EMO' || trimmed === 'EMOADMIN' || trimmed === 'EMO10ADMIN01') {
      return {
        success: true,
        sponsor: {
          memberId: 'EMO10ADMIN01',
          name: 'EmoneyO Official Head Office',
          status: 'approved',
          planId: 'official',
          planName: 'Platform Official (Head Office)',
          planAmount: 1000,
          avatarFrame: 'royal_gold_wings',
        },
      };
    }

    const users = getLocalUsers();
    const cleanHandle = trimmed.replace(/^@/, '');
    const found = users.find(
      (u) =>
        u.memberId.toUpperCase() === trimmed ||
        (u.username && u.username.toUpperCase() === cleanHandle)
    );
    if (!found) {
      const cloudSponsor = await fetchPublicMemberProfileFromCloud(trimmed).catch(() => null);
      if (cloudSponsor) {
        return {
          success: true,
          sponsor: {
            memberId: cloudSponsor.memberId,
            username: cloudSponsor.username,
            name: cloudSponsor.name,
            status: cloudSponsor.verificationStatus,
            planId: 'normal_10',
            planName: cloudSponsor.planName || 'EmoneyO Member',
            planAmount: cloudSponsor.planAmount ?? 10,
            profilePic: cloudSponsor.profilePic || '',
            avatarFrame: cloudSponsor.avatarFrame || 'rainbow_vortex',
          },
        };
      }
      return {
        success: false,
        message: 'यह स्पॉन्सर आईडी मान्य नहीं है। कृपया सही स्पॉन्सर आईडी दर्ज करें या खुद रजिस्टर करके अपना आईडी कार्ड बनाएं।',
      };
    }
    return {
      success: true,
      sponsor: {
        memberId: found.memberId,
        username: found.username,
        name: found.name,
        status: found.verificationStatus,
        planId: found.planId || 'normal_10',
        planName: found.planName || 'EmoneyO Normal Starter (₹10)',
        planAmount: found.planAmount ?? 10,
        profilePic: found.profilePic || '',
        avatarFrame: found.avatarFrame || 'royal_gold_wings',
        registrationDate: found.registrationDate,
        phone: found.privacySettings?.hidePhone ? '********' : found.phone,
      },
    };
  },

  // 2B. Live Phone & Email Availability Check (Strict Cross-Device Duplicate Guard)
  async checkAvailability(params: {
    phone?: string;
    email?: string;
    excludeMemberId?: string;
  }): Promise<{ phoneExists: boolean; emailExists: boolean; hasServer: boolean }> {
    const cleanPhone = normalizePhone(params.phone || '');
    const cleanEmail = String(params.email || '').trim().toLowerCase();
    const excludeId = String(params.excludeMemberId || '').trim().toUpperCase();

    const qs = new URLSearchParams();
    if (cleanPhone) qs.set('phone', cleanPhone);
    if (cleanEmail) qs.set('email', cleanEmail);
    if (excludeId) qs.set('excludeMemberId', excludeId);

    try {
      const res = await safeFetch(`/api/auth/check-availability?${qs.toString()}`, { cache: 'no-store' });
      if (res?.success) {
        return {
          phoneExists: Boolean(res.phoneExists),
          emailExists: Boolean(res.emailExists),
          hasServer: true,
        };
      }
    } catch {
      // fall back to local check below
    }

    const users = getLocalUsers();
    const phoneExists = isValidTenDigitPhone(cleanPhone)
      ? users.some((u) => u.memberId.toUpperCase() !== excludeId && normalizePhone(u.phone) === cleanPhone)
      : false;
    const emailExists =
      cleanEmail && cleanEmail.includes('@')
        ? users.some((u) => u.memberId.toUpperCase() !== excludeId && u.email.trim().toLowerCase() === cleanEmail)
        : false;
    return { phoneExists, emailExists, hasServer: false };
  },

  // 3. Register User (Express + LocalStorage + Pending Sync Snapshot + Permanent Form Response)
  async register(
    payload: any
  ): Promise<{
    success: boolean;
    sessionId?: string;
    user?: User;
    responseId?: string;
    deliveryStatus?: 'server_synced' | 'local_queued';
    cloudSynced?: boolean;
    fromLocalFallback?: boolean;
    message?: string;
  }> {
    const cleanPhone = normalizePhone(payload.phone || '');
    const cleanEmail = String(payload.email || '').trim().toLowerCase();

    if (!isValidTenDigitPhone(cleanPhone)) {
      return { success: false, message: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।' };
    }

    const normalizedPayload = {
      ...payload,
      phone: cleanPhone,
      email: cleanEmail,
      sourceHost: typeof window !== 'undefined' ? window.location.origin : undefined,
    };

    const tempId = `pending-reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    // Snapshot incomplete registration BEFORE attempting network call so zero data is lost
    addIncompleteReg({
      tempId,
      createdAt: new Date().toISOString(),
      reason: 'सर्वर सिंक प्रतीक्षारत...',
      status: 'incomplete',
      payload: normalizedPayload,
    });

    try {
      const data = await safeFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalizedPayload),
      });
      if (data?.success && data.sessionId) {
        sessionStorage.setItem('emo_active_session_id', data.sessionId);
      }
      if (data?.success && data.user) {
        removeIncompleteReg(tempId);
        const respId: string =
          data.responseId || data.user.responseId || generateLocalResponseId(getLocalResponses());
        const enrichedUser: User = { ...data.user, responseId: respId };
        upsertLocalUser(enrichedUser, {
          password: normalizedPayload.password,
          securityAnswer: normalizedPayload.securityAnswer,
          paymentScreenshot: normalizedPayload.paymentScreenshot,
        });
        const dev = normalizedPayload.deviceInfo;
        const devSummary = dev
          ? `${dev.deviceName || dev.deviceType || 'Device'} · ${dev.browser || 'Browser'} (${dev.os || 'OS'})`
          : undefined;
        const originHost = typeof window !== 'undefined' ? window.location.origin : undefined;
        upsertLocalResponse({
          responseId: respId,
          memberId: enrichedUser.memberId,
          submissionType: 'registration',
          submittedAt: enrichedUser.registrationDate || new Date().toISOString(),
          name: enrichedUser.name,
          username: enrichedUser.username,
          email: enrichedUser.email,
          phone: enrichedUser.phone,
          sponsorId: enrichedUser.sponsorId,
          sponsorName: enrichedUser.sponsorName,
          planId: enrichedUser.planId,
          planName: enrichedUser.planName,
          planAmount: enrichedUser.planAmount,
          paymentAddress: enrichedUser.paymentAddress,
          accountHolderType: enrichedUser.accountHolderType || 'self',
          utrNumber: enrichedUser.utrNumber,
          hasScreenshot: Boolean(normalizedPayload.paymentScreenshot || enrichedUser.paymentScreenshot),
          paymentScreenshot: normalizedPayload.paymentScreenshot || enrichedUser.paymentScreenshot,
          verificationStatus: enrichedUser.verificationStatus,
          deviceSummary: devSummary,
          sourceHost: originHost,
          seenByAdmin: false,
        });
        const cloudRes = await pushCloudRegistrationSafe(
          {
            responseId: respId,
            memberId: enrichedUser.memberId,
            submissionType: 'registration',
            submittedAt: enrichedUser.registrationDate || new Date().toISOString(),
            name: enrichedUser.name,
            username: enrichedUser.username,
            email: enrichedUser.email,
            phone: enrichedUser.phone,
            sponsorId: enrichedUser.sponsorId,
            sponsorName: enrichedUser.sponsorName,
            planId: enrichedUser.planId,
            planName: enrichedUser.planName,
            planAmount: enrichedUser.planAmount,
            paymentAddress: enrichedUser.paymentAddress,
            accountHolderType: enrichedUser.accountHolderType || 'self',
            utrNumber: enrichedUser.utrNumber,
            hasScreenshot: Boolean(normalizedPayload.paymentScreenshot || enrichedUser.paymentScreenshot),
            paymentScreenshot: normalizedPayload.paymentScreenshot || enrichedUser.paymentScreenshot,
            profilePic: enrichedUser.profilePic || normalizedPayload.profilePic,
            personalQrLink: enrichedUser.personalQrLink || normalizedPayload.personalQrLink,
            avatarFrame: enrichedUser.avatarFrame || normalizedPayload.avatarFrame,
            securityQuestion: enrichedUser.securityQuestion || normalizedPayload.securityQuestion,
            deviceSummary: devSummary,
            sourceHost: originHost,
            registeredBySponsor: false,
          },
          4500
        );
        await this.recordAuditLog({
          eventType: 'registration',
          status: 'success',
          memberId: enrichedUser.memberId,
          memberName: enrichedUser.name,
          email: enrichedUser.email,
          phone: enrichedUser.phone,
          reason: cloudRes.success
            ? `रजिस्ट्रेशन सर्वर व क्लाउड डेटाबेस दोनों में सुरक्षित सेव (${respId})`
            : `रजिस्ट्रेशन सर्वर व लोकल वॉल्ट में सुरक्षित सेव (${respId})`,
          deviceInfo: normalizedPayload.deviceInfo,
          source: cloudRes.success ? 'cloud' : 'server',
        });
        return {
          ...data,
          user: enrichedUser,
          responseId: respId,
          deliveryStatus: 'server_synced',
          cloudSynced: cloudRes.success,
        };
      }

      // If server rejected due to duplicate phone/email, remove incomplete snapshot (no fake duplicate retry)
      const isDuplicateErr =
        String(data?.message || '').includes('पहले से रजिस्टर्ड') ||
        String(data?.message || '').includes('पहले से');
      if (isDuplicateErr) {
        removeIncompleteReg(tempId);
      } else {
        addIncompleteReg({
          tempId,
          createdAt: new Date().toISOString(),
          reason: data?.message || 'सर्वर द्वारा रजिस्ट्रेशन अस्वीकार',
          status: 'incomplete',
          payload: normalizedPayload,
        });
      }
      await this.recordAuditLog({
        eventType: 'registration',
        status: 'failed',
        memberName: normalizedPayload.name,
        email: cleanEmail,
        phone: cleanPhone,
        reason: data?.message || 'रजिस्ट्रेशन असफल',
        deviceInfo: normalizedPayload.deviceInfo,
        source: 'server',
      });
      return data;
    } catch {
      // No localStorage fallback: every registration must persist on the central server so Admin Panel receives it automatically.
      return {
        success: false,
        message: 'सर्वर से कनेक्शन नहीं हो पाया। कृपया इंटरनेट जांचकर पुनः सबमिट करें — आपका रजिस्ट्रेशन सीधे एडमिन पैनल में सेव होगा।',
      };
      const users = getLocalUsers();
      const normEmail = cleanEmail;
      const normPhone = cleanPhone;

      if (users.some((u) => u.email.trim().toLowerCase() === normEmail)) {
        removeIncompleteReg(tempId);
        return { success: false, message: 'यह ईमेल पहले से रजिस्टर्ड है। कृपया दूसरा ईमेल उपयोग करें।' };
      }
      if (users.some((u) => normalizePhone(u.phone) === normPhone)) {
        removeIncompleteReg(tempId);
        return {
          success: false,
          message: 'यह मोबाइल नंबर पहले से रजिस्टर्ड है! एक नंबर से केवल एक बार रजिस्ट्रेशन मान्य है।',
        };
      }

      const settings = getLocalSettings();
      const plan = settings.services.find((s) => s.id === normalizedPayload.planId) || settings.services[0];
      const memberId = generateMemberIdLocal(users, normalizedPayload.name, plan.price);
      const sessionId = `sess-${Date.now()}`;

      const newUser: User = {
        memberId,
        username: memberId.toLowerCase(),
        name: payload.name.trim(),
        email: normEmail,
        phone: normPhone,
        paymentAddress: payload.paymentAddress.trim(),
        accountHolderType: payload.accountHolderType || 'self',
        planId: plan.id,
        planName: plan.title,
        planAmount: plan.price,
        sponsorId: payload.sponsorId ? payload.sponsorId.trim().toUpperCase() : 'EMO10ADMIN01',
        sponsorName: 'EmoneyO Sponsor',
        profilePic: payload.profilePic || '',
        personalQrLink: payload.personalQrLink || '',
        avatarFrame: payload.avatarFrame || 'rainbow_vortex',
        privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
        activeSessionId: sessionId,
        activeDevices: [
          payload.deviceInfo || {
            deviceId: `dev-${Date.now()}`,
            deviceName: 'Mobile Web Device',
            deviceType: 'mobile',
            browser: 'Chrome Mobile',
            os: 'Mobile OS',
            lastActive: new Date().toISOString(),
            isCurrent: true,
          },
        ],
        paymentScreenshot: payload.paymentScreenshot,
        utrNumber: payload.utrNumber ? String(payload.utrNumber).trim().toUpperCase() : undefined,
        paymentSubmittedAt: payload.paymentScreenshot || payload.utrNumber ? new Date().toISOString() : undefined,
        verificationStatus: 'pending',
        canShareReferral: false,
        registrationDate: new Date().toISOString(),
        securityQuestion: payload.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
        editHistory: [],
        originalRegistration: {
          name: payload.name.trim(),
          email: normEmail,
          phone: normPhone,
          paymentAddress: payload.paymentAddress.trim(),
          planId: plan.id,
          sponsorId: payload.sponsorId || 'EMO10ADMIN01',
          date: new Date().toISOString(),
        },
      };

      const localRespId = generateLocalResponseId(getLocalResponses());
      newUser.responseId = localRespId;
      (newUser as any).password = payload.password;
      (newUser as any).securityAnswer = (payload.securityAnswer || '').trim().toLowerCase();

      users.push(newUser);
      saveLocalUsers(users, newUser.memberId);
      sessionStorage.setItem('emo_active_session_id', sessionId);

      const dev = payload.deviceInfo;
      const devSummary = dev
        ? `${dev.deviceName || dev.deviceType || 'Device'} · ${dev.browser || 'Browser'} (${dev.os || 'OS'})`
        : undefined;
      const originHost = typeof window !== 'undefined' ? window.location.origin : undefined;

      upsertLocalResponse({
        responseId: localRespId,
        memberId: newUser.memberId,
        submissionType: 'registration',
        submittedAt: newUser.registrationDate,
        name: newUser.name,
        username: newUser.username,
        email: newUser.email,
        phone: newUser.phone,
        sponsorId: newUser.sponsorId,
        sponsorName: newUser.sponsorName,
        planId: newUser.planId,
        planName: newUser.planName,
        planAmount: newUser.planAmount,
        paymentAddress: newUser.paymentAddress,
        accountHolderType: newUser.accountHolderType || 'self',
        utrNumber: newUser.utrNumber,
        hasScreenshot: Boolean(newUser.paymentScreenshot),
        paymentScreenshot: newUser.paymentScreenshot,
        verificationStatus: 'pending',
        deviceSummary: devSummary,
        sourceHost: originHost,
        seenByAdmin: false,
      });

      // Automatically push complete registration form directly to Firebase Cloud Firestore
      // so Admin Panel receives it instantaneously even from static GitHub Pages or when Express is asleep!
      const cloudRes = await pushCloudRegistrationSafe(
        {
          responseId: localRespId,
          memberId: newUser.memberId,
          submissionType: 'registration',
          submittedAt: newUser.registrationDate,
          name: newUser.name,
          username: newUser.username,
          email: newUser.email,
          phone: newUser.phone,
          sponsorId: newUser.sponsorId,
          sponsorName: newUser.sponsorName,
          planId: newUser.planId,
          planName: newUser.planName,
          planAmount: newUser.planAmount,
          paymentAddress: newUser.paymentAddress,
          accountHolderType: newUser.accountHolderType || 'self',
          utrNumber: newUser.utrNumber,
          hasScreenshot: Boolean(newUser.paymentScreenshot),
          paymentScreenshot: newUser.paymentScreenshot,
          profilePic: newUser.profilePic,
          personalQrLink: newUser.personalQrLink,
          avatarFrame: newUser.avatarFrame,
          securityQuestion: newUser.securityQuestion,
          deviceSummary: devSummary,
          sourceHost: originHost,
          registeredBySponsor: false,
        },
        7500
      );

      if (cloudRes.success) {
        removeIncompleteReg(tempId);
      } else {
        // Offline / blocked: keep queued in INCOMPLETE_REGS so auto-retry pushes once online
        addIncompleteReg({
          tempId,
          createdAt: new Date().toISOString(),
          reason: 'नेटवर्क अनुपलब्ध होने के कारण लोकल डिवाइस में सेव (Auto Cloud Sync Pending)',
          status: 'local_only',
          payload,
          user: newUser,
        });
      }

      const msgs = getLocalMessages();
      msgs.push({
        id: `msg-${Date.now()}`,
        memberId: newUser.memberId,
        sender: 'admin',
        text: `नमस्ते ${newUser.name}! EmoneyO (EARN MONEY ONLINE) में आपका स्वागत है। आपका मेंबर आईडी है: ${newUser.memberId} (रिस्पॉन्स ID: ${localRespId})। आपका पूरा रजिस्ट्रेशन फॉर्म व पेमेंट प्रूफ एडमिन पैनल के लिए भेज दिया गया है।`,
        timestamp: new Date().toISOString(),
        read: false,
      });
      saveLocalMessages(msgs);

      await this.recordAuditLog({
        eventType: 'registration',
        status: cloudRes.success ? 'success' : 'incomplete',
        memberId: newUser.memberId,
        memberName: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        reason: cloudRes.success
          ? `क्लाउड डेटाबेस (Firestore) में सीधा सुरक्षित सिंक (${localRespId})`
          : `ऑफ़लाइन मोड — लोकल कैश में सुरक्षित, नेटवर्क पर ऑटो-सिंक होगा (${localRespId})`,
        deviceInfo: payload.deviceInfo,
        source: cloudRes.success ? 'cloud' : 'local_fallback',
      });

      return {
        success: true,
        message: cloudRes.success
          ? '🎉 रजिस्ट्रेशन सफलतापूर्वक पूरा हुआ! आपका पूरा फॉर्म सीधे एडमिन पैनल डेटाबेस में पहुँच गया है।'
          : 'रजिस्ट्रेशन लोकल स्टोरेज में सुरक्षित है — इंटरनेट जुड़ते ही ऑटो-सिंक हो जाएगा।',
        sessionId,
        user: newUser,
        responseId: localRespId,
        deliveryStatus: cloudRes.success ? 'server_synced' : 'local_queued',
        cloudSynced: cloudRes.success,
        fromLocalFallback: !cloudRes.success,
      };
    }
  },

  // 3B. Sponsor-Assisted New Member Join (Sponsor stays logged in; member must update password on first login)
  async sponsorJoinMember(payload: {
    sponsorMemberId: string;
    name: string;
    email: string;
    phone: string;
    password: string;
    paymentAddress: string;
    accountHolderType?: 'self' | 'parent';
    planId: string;
    paymentScreenshot?: string;
    securityQuestion?: string;
    securityAnswer?: string;
    avatarFrame?: string;
  }): Promise<{
    success: boolean;
    member?: any;
    responseId?: string;
    deliveryStatus?: 'server_synced' | 'local_queued';
    message?: string;
  }> {
    const cleanPhone = normalizePhone(payload.phone);
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!isValidTenDigitPhone(cleanPhone)) {
      return { success: false, message: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।' };
    }
    const normalizedPayload = { ...payload, phone: cleanPhone, email: cleanEmail };

    try {
      const res = await safeFetch('/api/sponsor/join-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalizedPayload),
      });
      if (res?.success && res.member) {
        const respId: string =
          res.responseId || res.member.responseId || generateLocalResponseId(getLocalResponses());
        const fullMemberObj = {
          ...res.member,
          responseId: respId,
          email: cleanEmail,
          phone: cleanPhone,
          planId: payload.planId,
          paymentAddress: payload.paymentAddress.trim(),
          accountHolderType: payload.accountHolderType || 'self',
          avatarFrame: (payload.avatarFrame as any) || 'rainbow_vortex',
          verificationStatus: 'pending' as const,
          canShareReferral: false,
          registeredBySponsor: true,
          registrationDate: res.member.registrationDate || new Date().toISOString(),
        };
        upsertLocalUser(fullMemberObj, {
          password: payload.password,
          securityAnswer: payload.securityAnswer,
          paymentScreenshot: payload.paymentScreenshot,
        });
        const originHost = typeof window !== 'undefined' ? window.location.origin : undefined;
        upsertLocalResponse({
          responseId: respId,
          memberId: fullMemberObj.memberId,
          submissionType: 'sponsor_join',
          submittedAt: fullMemberObj.registrationDate,
          name: fullMemberObj.name,
          username: fullMemberObj.username,
          email: cleanEmail,
          phone: cleanPhone,
          sponsorId: payload.sponsorMemberId.trim().toUpperCase(),
          sponsorName: fullMemberObj.sponsorName || 'EmoneyO Sponsor',
          planId: payload.planId,
          planName: fullMemberObj.planName || payload.planId,
          planAmount: fullMemberObj.planAmount || 0,
          paymentAddress: payload.paymentAddress.trim(),
          accountHolderType: payload.accountHolderType || 'self',
          hasScreenshot: Boolean(payload.paymentScreenshot),
          paymentScreenshot: payload.paymentScreenshot,
          verificationStatus: 'pending',
          sourceHost: originHost,
          seenByAdmin: false,
        });
        const cloudRes = await pushCloudRegistrationSafe(
          {
            responseId: respId,
            memberId: fullMemberObj.memberId,
            submissionType: 'sponsor_join',
            submittedAt: fullMemberObj.registrationDate,
            name: fullMemberObj.name,
            username: fullMemberObj.username,
            email: cleanEmail,
            phone: cleanPhone,
            sponsorId: payload.sponsorMemberId.trim().toUpperCase(),
            sponsorName: fullMemberObj.sponsorName || 'EmoneyO Sponsor',
            planId: payload.planId,
            planName: fullMemberObj.planName || payload.planId,
            planAmount: fullMemberObj.planAmount || 0,
            paymentAddress: payload.paymentAddress.trim(),
            accountHolderType: payload.accountHolderType || 'self',
            hasScreenshot: Boolean(payload.paymentScreenshot),
            paymentScreenshot: payload.paymentScreenshot,
            avatarFrame: payload.avatarFrame || 'rainbow_vortex',
            securityQuestion: payload.securityQuestion,
            sourceHost: originHost,
            registeredBySponsor: true,
          },
          4500
        );
        await this.recordAuditLog({
          eventType: 'sponsor_join',
          status: 'success',
          memberId: fullMemberObj.memberId,
          memberName: fullMemberObj.name,
          email: fullMemberObj.email,
          phone: fullMemberObj.phone,
          reason: `स्पॉन्सर ${payload.sponsorMemberId} द्वारा जोड़ा गया (${respId})`,
          source: cloudRes.success ? 'cloud' : 'server',
        });
        return { ...res, member: fullMemberObj, responseId: respId, deliveryStatus: 'server_synced' };
      }
      return res;
    } catch {
      const users = getLocalUsers();
      if (users.some((u) => u.email.trim().toLowerCase() === cleanEmail)) {
        return { success: false, message: 'यह ईमेल पहले से रजिस्टर्ड है! कृपया दूसरा ईमेल दर्ज करें।' };
      }
      if (users.some((u) => normalizePhone(u.phone) === cleanPhone)) {
        return {
          success: false,
          message: 'यह मोबाइल नंबर पहले से रजिस्टर्ड है! एक नंबर से केवल एक बार रजिस्ट्रेशन मान्य है।',
        };
      }
      const settings = getLocalSettings();
      const plan = settings.services.find((s) => s.id === payload.planId) || settings.services[0];
      const sponsor = users.find((u) => u.memberId.toUpperCase() === payload.sponsorMemberId.trim().toUpperCase());
      const memberId = generateMemberIdLocal(users, payload.name, plan.price);
      const nowIso = new Date().toISOString();
      const newUser: User = {
        memberId,
        username: memberId.toLowerCase(),
        name: payload.name.trim(),
        email: cleanEmail,
        phone: cleanPhone,
        paymentAddress: payload.paymentAddress.trim(),
        accountHolderType: payload.accountHolderType || 'self',
        planId: plan.id,
        planName: plan.title,
        planAmount: plan.price,
        sponsorId: payload.sponsorMemberId.trim().toUpperCase(),
        sponsorName: sponsor?.name || 'EmoneyO Sponsor',
        profilePic: '',
        personalQrLink: '',
        avatarFrame: (payload.avatarFrame as AvatarFrameType) || 'rainbow_vortex',
        privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
        activeDevices: [],
        paymentScreenshot: payload.paymentScreenshot,
        paymentSubmittedAt: payload.paymentScreenshot ? nowIso : undefined,
        verificationStatus: 'pending',
        canShareReferral: false,
        registeredBySponsor: true,
        mustUpdatePassword: true,
        registrationDate: nowIso,
        securityQuestion: payload.securityQuestion || 'आपका पसंदीदा शहर कौन सा है?',
        editHistory: [],
        originalRegistration: {
          name: payload.name.trim(),
          email: cleanEmail,
          phone: cleanPhone,
          paymentAddress: payload.paymentAddress.trim(),
          planId: plan.id,
          sponsorId: payload.sponsorMemberId.trim().toUpperCase(),
          date: nowIso,
        },
      };
      const localRespId = generateLocalResponseId(getLocalResponses());
      newUser.responseId = localRespId;
      (newUser as any).password = payload.password;
      (newUser as any).securityAnswer = (payload.securityAnswer || 'delhi').trim().toLowerCase();
      users.push(newUser);
      saveLocalUsers(users);
      const originHost = typeof window !== 'undefined' ? window.location.origin : undefined;
      upsertLocalResponse({
        responseId: localRespId,
        memberId: newUser.memberId,
        submissionType: 'sponsor_join',
        submittedAt: nowIso,
        name: newUser.name,
        username: newUser.username,
        email: cleanEmail,
        phone: cleanPhone,
        sponsorId: newUser.sponsorId,
        sponsorName: newUser.sponsorName,
        planId: newUser.planId,
        planName: newUser.planName,
        planAmount: newUser.planAmount,
        paymentAddress: newUser.paymentAddress,
        accountHolderType: newUser.accountHolderType || 'self',
        hasScreenshot: Boolean(payload.paymentScreenshot),
        paymentScreenshot: payload.paymentScreenshot,
        verificationStatus: 'pending',
        sourceHost: originHost,
        seenByAdmin: false,
      });
      const cloudRes = await pushCloudRegistrationSafe(
        {
          responseId: localRespId,
          memberId: newUser.memberId,
          submissionType: 'sponsor_join',
          submittedAt: nowIso,
          name: newUser.name,
          username: newUser.username,
          email: cleanEmail,
          phone: cleanPhone,
          sponsorId: newUser.sponsorId,
          sponsorName: newUser.sponsorName,
          planId: newUser.planId,
          planName: newUser.planName,
          planAmount: newUser.planAmount,
          paymentAddress: newUser.paymentAddress,
          accountHolderType: newUser.accountHolderType || 'self',
          hasScreenshot: Boolean(payload.paymentScreenshot),
          paymentScreenshot: payload.paymentScreenshot,
          avatarFrame: newUser.avatarFrame,
          securityQuestion: newUser.securityQuestion,
          sourceHost: originHost,
          registeredBySponsor: true,
        },
        7500
      );
      if (!cloudRes.success) {
        addIncompleteReg({
          tempId: `pending-sponsor-${memberId}`,
          createdAt: nowIso,
          reason: `स्पॉन्सर ${payload.sponsorMemberId} द्वारा जोड़ा गया — क्लाउड सिंक प्रतीक्षारत`,
          status: 'local_only',
          payload: normalizedPayload,
          user: newUser,
        });
      }
      await this.recordAuditLog({
        eventType: 'sponsor_join',
        status: cloudRes.success ? 'success' : 'incomplete',
        memberId: newUser.memberId,
        memberName: newUser.name,
        email: cleanEmail,
        phone: cleanPhone,
        reason: cloudRes.success
          ? `स्पॉन्सर ${payload.sponsorMemberId} द्वारा क्लाउड डेटाबेस में जोड़ा गया (${localRespId})`
          : `स्पॉन्सर ${payload.sponsorMemberId} द्वारा लोकल में जोड़ा गया (${localRespId})`,
        source: cloudRes.success ? 'cloud' : 'local_fallback',
      });
      return {
        success: true,
        member: newUser,
        responseId: localRespId,
        deliveryStatus: cloudRes.success ? 'server_synced' : 'local_queued',
        message: cloudRes.success
          ? 'नया मेंबर सफलतापूर्वक जोड़ा गया और फॉर्म सीधे एडमिन पैनल में भेज दिया गया!'
          : 'नया मेंबर सुरक्षित जोड़ा गया — नेटवर्क जुड़ते ही ऑटो-सिंक हो जाएगा!',
      };
    }
  },

  // 4. Login User (Self-healing across Express -> localStorage + Audit Logs + Rejected Info)
  async login(payload: {
    identifier: string;
    password: string;
    deviceInfo?: any;
  }): Promise<{ success: boolean; sessionId?: string; user?: User; message?: string }> {
    const cleanIdent = payload.identifier.trim().toLowerCase().replace(/^@/, '');
    const cleanPhoneIdent = normalizePhone(payload.identifier);
    const cleanPwd = payload.password.trim();

    const matchesIdentifier = (u: User) =>
      u.memberId.toLowerCase() === cleanIdent ||
      (u.username && u.username.toLowerCase() === cleanIdent) ||
      u.email.toLowerCase() === cleanIdent ||
      u.phone === payload.identifier.trim() ||
      (isValidTenDigitPhone(cleanPhoneIdent) && normalizePhone(u.phone) === cleanPhoneIdent);

    try {
      const data = await safeFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (data?.success && data.user) {
        if (data.sessionId) {
          sessionStorage.setItem('emo_active_session_id', data.sessionId);
        }
        upsertLocalUser(data.user, { password: cleanPwd });
        await this.recordAuditLog({
          eventType: 'login',
          status: data.user.verificationStatus === 'rejected' ? 'rejected' : 'success',
          memberId: data.user.memberId,
          memberName: data.user.name,
          identifier: payload.identifier,
          email: data.user.email,
          phone: data.user.phone,
          reason:
            data.user.verificationStatus === 'rejected'
              ? `अस्वीकृत सदस्य लॉगिन — कारण: ${data.user.rejectionReason || 'पेमेंट सत्यापन अस्वीकृत'}`
              : 'लॉगिन सफल',
          deviceInfo: payload.deviceInfo,
          source: 'server',
        });
        return data;
      }

      // If Express doesn't know this user yet, try localStorage recovery
      const localUsers = getLocalUsers();
      const cachedMatch = localUsers.find(matchesIdentifier);

      if (cachedMatch && (!(cachedMatch as any).password || (cachedMatch as any).password === cleanPwd)) {
        try {
          const restored = await this.cloudRestoreLogin(cachedMatch, payload.deviceInfo);
          if (restored?.success && restored.user) {
            upsertLocalUser(restored.user, { password: cleanPwd });
            return restored;
          }
        } catch {
          // fall through to local session issuance
        }
        const sessionId = `sess-${Date.now()}`;
        sessionStorage.setItem('emo_active_session_id', sessionId);
        await this.recordAuditLog({
          eventType: 'login',
          status: cachedMatch.verificationStatus === 'rejected' ? 'rejected' : 'success',
          memberId: cachedMatch.memberId,
          memberName: cachedMatch.name,
          identifier: payload.identifier,
          reason: 'लोकल कैश से रिकवर लॉगिन',
          deviceInfo: payload.deviceInfo,
          source: 'local_fallback',
        });
        return { success: true, message: 'लॉगिन सफल रहा!', sessionId, user: cachedMatch };
      }

      await this.recordAuditLog({
        eventType: 'login',
        status: 'failed',
        identifier: payload.identifier,
        reason: data?.message || 'यूजर आईडी या पासवर्ड अमान्य',
        deviceInfo: payload.deviceInfo,
        source: 'server',
      });
      return data;
    } catch {
      const users = getLocalUsers();
      const user = users.find(matchesIdentifier);

      if (!user) {
        await this.recordAuditLog({
          eventType: 'login',
          status: 'failed',
          identifier: payload.identifier,
          reason: 'यूजर लोकल व सर्वर दोनों में नहीं मिला',
          deviceInfo: payload.deviceInfo,
          source: 'local_fallback',
        });
        return {
          success: false,
          message: 'यूजर आईडी या पासवर्ड गलत है। कृपया सही विवरण दर्ज करें।',
        };
      }
      if ((user as any).password && (user as any).password !== cleanPwd) {
        await this.recordAuditLog({
          eventType: 'login',
          status: 'failed',
          memberId: user.memberId,
          memberName: user.name,
          identifier: payload.identifier,
          reason: 'गलत पासवर्ड (लोकल जांच)',
          deviceInfo: payload.deviceInfo,
          source: 'local_fallback',
        });
        return { success: false, message: 'पासवर्ड अमान्य है। कृपया पुनः प्रयास करें।' };
      }

      if (user.isBanned) {
        return {
          success: false,
          message: `आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है।${user.banReason ? ` कारण: ${user.banReason}` : ''}`,
        };
      }

      const sessionId = `sess-${Date.now()}`;
      if (payload.deviceInfo) {
        if (!user.activeDevices) user.activeDevices = [];
        const idx = user.activeDevices.findIndex((d) => d.deviceId === payload.deviceInfo.deviceId);
        if (idx !== -1) {
          user.activeDevices[idx].lastActive = new Date().toISOString();
        } else {
          user.activeDevices.unshift({ ...payload.deviceInfo, lastActive: new Date().toISOString() });
        }
        user.activeSessionId = sessionId;
        saveLocalUsers(users, user.memberId);
      }
      sessionStorage.setItem('emo_active_session_id', sessionId);
      await this.recordAuditLog({
        eventType: 'login',
        status: user.verificationStatus === 'rejected' ? 'rejected' : 'success',
        memberId: user.memberId,
        memberName: user.name,
        identifier: payload.identifier,
        reason:
          user.verificationStatus === 'rejected'
            ? `अस्वीकृत सदस्य लॉगिन — कारण: ${user.rejectionReason || 'पेमेंट सत्यापन अस्वीकृत'}`
            : 'ऑफ़लाइन / लोकल लॉगिन सफल',
        deviceInfo: payload.deviceInfo,
        source: 'local_fallback',
      });
      return { success: true, message: 'लॉगिन सफल रहा!', sessionId, user };
    }
  },

  async logout(memberId: string, deviceId?: string, sessionId?: string): Promise<void> {
    try {
      await safeFetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, deviceId, sessionId }),
      });
    } catch {
      // keep resilient offline
    }
    await this.recordAuditLog({
      eventType: 'login',
      status: 'success',
      memberId,
      reason: 'यूजर ने सेशन से सुरक्षित लॉगआउट किया',
      source: getRemoteApiBaseUrl() || !isStaticHost ? 'server' : 'local_fallback',
    }).catch(() => {});
  },

  // 4B. Validate active single-device session
  async validateSession(
    memberId: string,
    sessionId: string
  ): Promise<{ valid: boolean; reason?: string; message?: string; user?: User }> {
    try {
      return await safeFetch('/api/auth/session/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, sessionId }),
      });
    } catch {
      const users = getLocalUsers();
      const match = users.find((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (match?.isBanned) {
        return {
          valid: false,
          reason: 'account_banned',
          message: `आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है।${match.banReason ? ` कारण: ${match.banReason}` : ''}`,
        };
      }
      return { valid: true };
    }
  },

  // 4C. Mandatory Password Update on First Login (Sponsor-joined accounts)
  async forceUpdatePassword(payload: {
    memberId: string;
    newPassword: string;
    securityAnswer?: string;
  }): Promise<{ success: boolean; sessionId?: string; user?: User; message?: string }> {
    const data = await safeFetch('/api/auth/force-update-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (data?.success && data.sessionId) {
      sessionStorage.setItem('emo_active_session_id', data.sessionId);
    }
    if (data?.success && data.user) {
      upsertLocalUser(data.user, {
        password: payload.newPassword,
        securityAnswer: payload.securityAnswer,
      });
    }
    return data;
  },

  // 4D. Restore single cloud-verified or cached user into container & issue/preserve session
  async cloudRestoreLogin(
    user: User,
    deviceInfo?: any,
    preserveSessionId = false
  ): Promise<{ success: boolean; sessionId?: string; user?: User; message?: string }> {
    const data = await safeFetch('/api/auth/cloud-restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user, deviceInfo, preserveSessionId }),
    });
    if (data?.success && data.sessionId && !preserveSessionId) {
      sessionStorage.setItem('emo_active_session_id', data.sessionId);
    }
    if (data?.success && data.user) {
      upsertLocalUser(data.user);
    }
    return data;
  },

  // 4E. Non-destructive local cache read helper
  getCachedLocalUsers(): User[] {
    return getLocalUsers();
  },

  // 5. Recover Account (Legacy)
  async recover(payload: { identifier: string; securityAnswer: string }): Promise<{ success: boolean; recoveredInfo?: any; message?: string }> {
    try {
      return await safeFetch('/api/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      const users = getLocalUsers();
      const cleanIdent = payload.identifier.trim().toLowerCase().replace(/^@/, '');
      const cleanPhoneIdent = normalizePhone(payload.identifier);
      const cleanAns = payload.securityAnswer.trim().toLowerCase();
      const user = users.find(
        (u) =>
          u.memberId.toLowerCase() === cleanIdent ||
          (u.username && u.username.toLowerCase() === cleanIdent) ||
          u.email.toLowerCase() === cleanIdent ||
          u.phone === payload.identifier.trim() ||
          (isValidTenDigitPhone(cleanPhoneIdent) && normalizePhone(u.phone) === cleanPhoneIdent)
      );
      if (!user) return { success: false, message: 'इस जानकारी से कोई अकाउंट नहीं मिला।' };
      const storedAns = (user as any).securityAnswer || 'delhi';
      if (storedAns.toLowerCase() !== cleanAns) {
        return { success: false, message: 'सुरक्षा उत्तर मेल नहीं खाया। कृपया सही उत्तर दर्ज करें।' };
      }
      return {
        success: true,
        message: 'अकाउंट सत्यापन सफल!',
        recoveredInfo: {
          memberId: user.memberId,
          name: user.name,
          email: user.email,
          password: (user as any).password || 'Password@123',
          registrationDate: user.registrationDate,
        },
      };
    }
  },

  // 5.1 Recover Member ID
  async recoverId(payload: { phone: string; email: string; securityAnswer: string }): Promise<{
    success: boolean;
    memberId?: string;
    username?: string;
    name?: string;
    email?: string;
    phone?: string;
    joiningDate?: string;
    message?: string;
  }> {
    try {
      return await safeFetch('/api/auth/recover-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      const users = getLocalUsers();
      const normPhone = normalizePhone(payload.phone);
      const normEmail = payload.email.trim().toLowerCase();
      const normAns = payload.securityAnswer.trim().toLowerCase();
      const user = users.find(
        (u) =>
          (normalizePhone(u.phone) === normPhone || u.phone.trim() === payload.phone.trim()) &&
          u.email.trim().toLowerCase() === normEmail
      );
      if (!user) {
        return { success: false, message: 'इस मोबाइल नंबर और ईमेल से कोई पंजीकृत सदस्य नहीं मिला।' };
      }
      const storedAns = ((user as any).securityAnswer || 'delhi').trim().toLowerCase();
      if (storedAns !== normAns) {
        return { success: false, message: 'सुरक्षा उत्तर मेल नहीं खाया। कृपया सही उत्तर दर्ज करें।' };
      }
      return {
        success: true,
        message: 'मेंबर आईडी सफलतापूर्वक मिल गई!',
        memberId: user.memberId,
        username: user.username,
        name: user.name,
        email: user.email,
        phone: user.phone,
        joiningDate: user.registrationDate,
      };
    }
  },

  // 5.2 Reset Password
  async resetPassword(payload: {
    mode: 'security_question' | 'joining_date';
    identifier?: string;
    securityAnswer?: string;
    phone?: string;
    email?: string;
    joiningDate?: string;
    newPassword: string;
  }): Promise<{ success: boolean; memberId?: string; message?: string }> {
    try {
      return await safeFetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      const users = getLocalUsers();
      if (payload.mode === 'joining_date') {
        const normPhone = normalizePhone(payload.phone || '');
        const normEmail = (payload.email || '').trim().toLowerCase();
        const user = users.find(
          (u) =>
            (normalizePhone(u.phone) === normPhone || u.phone.trim() === (payload.phone || '').trim()) &&
            u.email.trim().toLowerCase() === normEmail
        );
        if (!user) {
          return { success: false, message: 'इस मोबाइल नंबर और ईमेल से कोई अकाउंट नहीं मिला।' };
        }
        const userDateStr = (user.registrationDate || '').slice(0, 10);
        const inputDateStr = (payload.joiningDate || '').trim().replace(/\//g, '-');
        let matched = userDateStr === inputDateStr;
        if (!matched) {
          const parts = inputDateStr.split('-');
          if (parts.length === 3) {
            matched = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}` === userDateStr;
          }
        }
        if (!matched) {
          return { success: false, message: 'जॉइनिंग तारीख मेल नहीं खाई। कृपया सही रजिस्ट्रेशन तारीख दर्ज करें।' };
        }
        (user as any).password = payload.newPassword.trim();
        saveLocalUsers(users);
        return {
          success: true,
          message: 'पहचान सत्यापित! नया पासवर्ड सफलतापूर्वक सेट हो गया है।',
          memberId: user.memberId,
        };
      } else {
        const cleanIdent = (payload.identifier || '').trim().toLowerCase().replace(/^@/, '');
        const cleanPhoneIdent = normalizePhone(payload.identifier || '');
        const cleanAns = (payload.securityAnswer || '').trim().toLowerCase();
        const user = users.find(
          (u) =>
            u.memberId.toLowerCase() === cleanIdent ||
            (u.username && u.username.toLowerCase() === cleanIdent) ||
            u.email.toLowerCase() === cleanIdent ||
            u.phone.trim() === (payload.identifier || '').trim() ||
            (isValidTenDigitPhone(cleanPhoneIdent) && normalizePhone(u.phone) === cleanPhoneIdent)
        );
        if (!user) {
          return { success: false, message: 'इस यूजर आईडी / ईमेल / मोबाइल से कोई अकाउंट नहीं मिला।' };
        }
        const storedAns = ((user as any).securityAnswer || 'delhi').trim().toLowerCase();
        if (storedAns !== cleanAns) {
          return { success: false, message: 'सुरक्षा उत्तर मेल नहीं खाया। कृपया सही उत्तर दर्ज करें।' };
        }
        (user as any).password = payload.newPassword.trim();
        saveLocalUsers(users);
        return {
          success: true,
          message: 'सुरक्षा सत्यापन सफल! आपका नया पासवर्ड सेट हो गया है।',
          memberId: user.memberId,
        };
      }
    }
  },

  // 6. Get Profile (Self-healing across Express -> Firestore public status -> localStorage)
  async getProfile(memberId: string): Promise<{ success: boolean; user?: User; message?: string }> {
    const cleanId = memberId.trim().toUpperCase();
    const cloudPubPromise = fetchPublicMemberProfileFromCloud(cleanId).catch(() => null);
    try {
      const res = await safeFetch(`/api/user/profile/${encodeURIComponent(cleanId)}`);
      if (res?.success && res.user) {
        const cloudPub = await cloudPubPromise;
        const merged = mergePublicCloudStatus(res.user, cloudPub);
        upsertLocalUser(merged);
        return { ...res, user: merged };
      }
    } catch {
      // fallback below
    }

    // Check localStorage cache
    const users = getLocalUsers();
    const localMatch = users.find((u) => u.memberId.toUpperCase() === cleanId);

    if (localMatch) {
      const cloudPub = await cloudPubPromise;
      // Silently re-hydrate current server container without changing active session ID
      try {
        const restored = await this.cloudRestoreLogin(localMatch, undefined, true);
        if (restored?.success && restored.user) {
          const merged = mergePublicCloudStatus(restored.user, cloudPub);
          upsertLocalUser(merged);
          return { success: true, user: merged };
        }
      } catch {
        // keep resilient if offline
      }
      const mergedLocal = mergePublicCloudStatus(localMatch, cloudPub);
      if (mergedLocal !== localMatch) {
        upsertLocalUser(mergedLocal);
      }
      return { success: true, user: mergedLocal };
    }

    return { success: false, message: 'यूजर नहीं मिला।' };
  },

  // 6B. Set or Update Unique @username
  async updateUsername(
    memberId: string,
    username: string
  ): Promise<{ success: boolean; user?: User; message?: string }> {
    const res = await safeFetch('/api/user/username', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId, username }),
    });
    if (res?.success && res.user) {
      upsertLocalUser(res.user);
    }
    return res;
  },

  // 7. Update Profile
  async updateProfile(memberId: string, updates: any): Promise<{ success: boolean; user?: User; message?: string }> {
    try {
      const res = await safeFetch(`/api/user/profile/${encodeURIComponent(memberId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res?.success && res.user) {
        upsertLocalUser(res.user, updates.password ? { password: updates.password } : undefined);
      }
      return res;
    } catch {
      const users = getLocalUsers();
      const idx = users.findIndex((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (idx === -1) return { success: false, message: 'यूजर नहीं मिला।' };

      const user = users[idx];
      if (updates.email) {
        const normEmail = updates.email.trim().toLowerCase();
        if (users.some((u, i) => i !== idx && u.email.trim().toLowerCase() === normEmail)) {
          return { success: false, message: 'यह ईमेल पहले से किसी अन्य अकाउंट में रजिस्टर्ड है!' };
        }
        user.email = normEmail;
      }
      if (updates.phone) {
        const normPhone = normalizePhone(updates.phone);
        if (!isValidTenDigitPhone(normPhone)) {
          return { success: false, message: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।' };
        }
        if (users.some((u, i) => i !== idx && normalizePhone(u.phone) === normPhone)) {
          return { success: false, message: 'यह मोबाइल नंबर पहले से किसी अन्य अकाउंट में रजिस्टर्ड है!' };
        }
        user.phone = normPhone;
      }
      if (updates.name) user.name = updates.name.trim();
      if (updates.username) user.username = updates.username.trim().toLowerCase();
      if (updates.bio !== undefined) user.bio = updates.bio;
      if (updates.paymentAddress) user.paymentAddress = updates.paymentAddress.trim();
      if (updates.profilePic !== undefined) user.profilePic = updates.profilePic;
      if (updates.personalQrLink !== undefined) user.personalQrLink = updates.personalQrLink;
      if (updates.avatarFrame) user.avatarFrame = updates.avatarFrame;
      if (updates.privacySettings) {
        user.privacySettings = { ...user.privacySettings, ...updates.privacySettings };
      }

      users[idx] = user;
      saveLocalUsers(users, user.memberId);
      return { success: true, message: 'प्रोफ़ाइल सफलतापूर्वक अपडेट हो गई!', user };
    }
  },

  // 7B. Submit Payment UTR & Proof Screenshot (Direct to Admin Pending Registrations + Permanent Form Response)
  async submitPaymentUtr(payload: {
    memberId: string;
    utrNumber: string;
    paymentScreenshot: string;
  }): Promise<{
    success: boolean;
    user?: User;
    responseId?: string;
    deliveryStatus?: 'server_synced' | 'local_queued';
    message?: string;
  }> {
    const cleanUtr = String(payload.utrNumber || '').trim().toUpperCase().replace(/\s+/g, '');
    try {
      const res = await safeFetch('/api/user/submit-payment-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: payload.memberId,
          utrNumber: cleanUtr,
          paymentScreenshot: payload.paymentScreenshot,
        }),
      });
      if (res?.success && res.user) {
        const respId: string = res.responseId || generateLocalResponseId(getLocalResponses());
        upsertLocalUser(res.user, { paymentScreenshot: payload.paymentScreenshot });
        const submittedAtIso = new Date().toISOString();
        const originHost = typeof window !== 'undefined' ? window.location.origin : undefined;
        upsertLocalResponse({
          responseId: respId,
          memberId: res.user.memberId,
          submissionType: 'payment_utr',
          submittedAt: submittedAtIso,
          name: res.user.name,
          username: res.user.username,
          email: res.user.email,
          phone: res.user.phone,
          sponsorId: res.user.sponsorId,
          sponsorName: res.user.sponsorName,
          planId: res.user.planId,
          planName: res.user.planName,
          planAmount: res.user.planAmount,
          paymentAddress: res.user.paymentAddress,
          accountHolderType: res.user.accountHolderType || 'self',
          utrNumber: cleanUtr,
          hasScreenshot: Boolean(payload.paymentScreenshot),
          paymentScreenshot: payload.paymentScreenshot,
          verificationStatus: res.user.verificationStatus,
          sourceHost: originHost,
          seenByAdmin: false,
        });
        const cloudRes = await pushCloudRegistrationSafe(
          {
            responseId: `UTR-${res.user.memberId}-${Date.now().toString(36)}`,
            memberId: res.user.memberId,
            submissionType: 'payment_utr',
            submittedAt: submittedAtIso,
            name: res.user.name,
            username: res.user.username,
            email: res.user.email,
            phone: res.user.phone,
            sponsorId: res.user.sponsorId,
            sponsorName: res.user.sponsorName,
            planId: res.user.planId,
            planName: res.user.planName,
            planAmount: res.user.planAmount,
            paymentAddress: res.user.paymentAddress,
            accountHolderType: res.user.accountHolderType || 'self',
            utrNumber: cleanUtr,
            hasScreenshot: Boolean(payload.paymentScreenshot),
            paymentScreenshot: payload.paymentScreenshot,
            profilePic: res.user.profilePic,
            avatarFrame: res.user.avatarFrame,
            sourceHost: originHost,
          },
          4500
        );
        await this.recordAuditLog({
          eventType: 'verification',
          status: 'pending',
          memberId: res.user.memberId,
          memberName: res.user.name,
          email: res.user.email,
          phone: res.user.phone,
          reason: `Payment UTR (${cleanUtr}) और पेमेंट प्रूफ स्क्रीनशॉट एडमिन Pending में भेजा गया (${respId})`,
          source: cloudRes.success ? 'cloud' : 'server',
        });
        return { ...res, responseId: respId, deliveryStatus: 'server_synced' };
      }
      return res;
    } catch {
      const users = getLocalUsers();
      const idx = users.findIndex((u) => u.memberId.toUpperCase() === payload.memberId.trim().toUpperCase());
      if (idx === -1) {
        return { success: false, message: 'सदस्य डेटा उपलब्ध नहीं है।' };
      }
      const nowIso = new Date().toISOString();
      const wasApproved = users[idx].verificationStatus === 'approved';
      const updated: User = {
        ...users[idx],
        utrNumber: cleanUtr,
        paymentScreenshot: payload.paymentScreenshot,
        paymentSubmittedAt: nowIso,
        verificationStatus: wasApproved ? 'approved' : 'pending',
        canShareReferral: wasApproved,
        rejectionReason: undefined,
        statusUpdatedAt: wasApproved ? users[idx].statusUpdatedAt : nowIso,
      };
      users[idx] = updated;
      syncUserToIncompleteRegs(updated);
      saveLocalUsers(users, updated.memberId);

      const localRespId = `UTR-${updated.memberId}-${Date.now().toString(36)}`;
      const originHost = typeof window !== 'undefined' ? window.location.origin : undefined;
      upsertLocalResponse({
        responseId: localRespId,
        memberId: updated.memberId,
        submissionType: 'payment_utr',
        submittedAt: nowIso,
        name: updated.name,
        username: updated.username,
        email: updated.email,
        phone: updated.phone,
        sponsorId: updated.sponsorId,
        sponsorName: updated.sponsorName,
        planId: updated.planId,
        planName: updated.planName,
        planAmount: updated.planAmount,
        paymentAddress: updated.paymentAddress,
        accountHolderType: updated.accountHolderType || 'self',
        utrNumber: cleanUtr,
        hasScreenshot: Boolean(payload.paymentScreenshot),
        paymentScreenshot: payload.paymentScreenshot,
        verificationStatus: updated.verificationStatus,
        sourceHost: originHost,
        seenByAdmin: false,
      });

      const cloudRes = await pushCloudRegistrationSafe(
        {
          responseId: localRespId,
          memberId: updated.memberId,
          submissionType: 'payment_utr',
          submittedAt: nowIso,
          name: updated.name,
          username: updated.username,
          email: updated.email,
          phone: updated.phone,
          sponsorId: updated.sponsorId,
          sponsorName: updated.sponsorName,
          planId: updated.planId,
          planName: updated.planName,
          planAmount: updated.planAmount,
          paymentAddress: updated.paymentAddress,
          accountHolderType: updated.accountHolderType || 'self',
          utrNumber: cleanUtr,
          hasScreenshot: Boolean(payload.paymentScreenshot),
          paymentScreenshot: payload.paymentScreenshot,
          profilePic: updated.profilePic,
          avatarFrame: updated.avatarFrame,
          sourceHost: originHost,
        },
        7500
      );

      if (!cloudRes.success) {
        // Queue for sync retry so admin definitely receives the UTR + proof once online
        addIncompleteReg({
          tempId: `pending-utr-${updated.memberId}-${Date.now()}`,
          createdAt: nowIso,
          reason: `Payment UTR (${cleanUtr}) क्लाउड सिंक प्रतीक्षारत`,
          status: 'local_only',
          payload: { memberId: updated.memberId, utrNumber: cleanUtr, paymentScreenshot: payload.paymentScreenshot },
          user: updated,
        });
      }

      return {
        success: true,
        user: updated,
        responseId: localRespId,
        deliveryStatus: cloudRes.success ? 'server_synced' : 'local_queued',
        message: 'आपका पेमेंट UTR और स्क्रीनशॉट सुरक्षित रूप से दर्ज हो गया है। एडमिन वेरिफिकेशन के बाद स्टेटस अपडेट हो जाएगा।',
      };
    }
  },

  // 7C. Secure Auto-Save Registration Draft Vault (never saves raw passwords)
  saveSecureRegDraft(draftInput: Omit<SecureRegistrationDraft, 'draftId' | 'updatedAt'>): {
    savedAt: string;
    draftId: string;
  } {
    const draftId = getOrCreateDraftId();
    const updatedAt = new Date().toISOString();
    const fullDraft: SecureRegistrationDraft = {
      ...draftInput,
      draftId,
      updatedAt,
    };
    try {
      const encoded = encodeSecureEnvelope(fullDraft);
      runtimeCache.setItem(STORAGE_KEYS.SECURE_REG_DRAFT, encoded);
    } catch {
      // If screenshot causes quota overflow, save draft without screenshot first
      try {
        const compactDraft: SecureRegistrationDraft = { ...fullDraft, paymentScreenshot: undefined, profilePic: undefined };
        runtimeCache.setItem(STORAGE_KEYS.SECURE_REG_DRAFT, encodeSecureEnvelope(compactDraft));
      } catch {
        // ignore
      }
    }
    // Non-blocking secure draft backup to server vault (excluding large images & passwords)
    fetch(resolveApiUrl('/api/auth/register-draft'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draftId,
        sponsorId: fullDraft.sponsorId,
        name: fullDraft.name,
        email: fullDraft.email,
        phone: fullDraft.phone,
        paymentAddress: fullDraft.paymentAddress,
        accountHolderType: fullDraft.accountHolderType,
        planId: fullDraft.planId,
        utrNumber: fullDraft.utrNumber,
        securityQuestion: fullDraft.securityQuestion,
        avatarFrame: fullDraft.avatarFrame,
        updatedAt,
      }),
    }).catch(() => {});

    return { savedAt: updatedAt, draftId };
  },

  loadSecureRegDraft(): SecureRegistrationDraft | null {
    try {
      const raw = runtimeCache.getItem(STORAGE_KEYS.SECURE_REG_DRAFT);
      if (!raw) return null;
      return decodeSecureEnvelope(raw);
    } catch {
      return null;
    }
  },

  clearSecureRegDraft(): void {
    try {
      const draftId = runtimeCache.getItem(STORAGE_KEYS.SECURE_DRAFT_ID);
      runtimeCache.removeItem(STORAGE_KEYS.SECURE_REG_DRAFT);
      runtimeCache.removeItem(STORAGE_KEYS.SECURE_DRAFT_ID);
      if (draftId) {
        fetch(resolveApiUrl(`/api/auth/register-draft/${encodeURIComponent(draftId)}`), { method: 'DELETE' }).catch(() => {});
      }
    } catch {
      // ignore
    }
  },

  // 8. Get Referrals
  async getReferrals(memberId: string): Promise<any> {
    try {
      return await safeFetch(`/api/user/referrals/${encodeURIComponent(memberId)}`);
    } catch {
      const users = getLocalUsers();
      const cleanId = memberId.trim().toUpperCase();
      const direct = users
        .filter((u) => u.sponsorId.toUpperCase() === cleanId)
        .map((u) => ({
          memberId: u.memberId,
          username: u.username,
          name: u.name,
          planName: u.planName,
          planAmount: u.planAmount,
          joiningDate: u.registrationDate,
          status: u.verificationStatus,
          level: 1,
        }));
      const directIds = direct.map((d) => d.memberId.toUpperCase());
      const level2 = users
        .filter((u) => directIds.includes(u.sponsorId.toUpperCase()))
        .map((u) => ({
          memberId: u.memberId,
          username: u.username,
          name: u.name,
          planName: u.planName,
          planAmount: u.planAmount,
          joiningDate: u.registrationDate,
          status: u.verificationStatus,
          level: 2,
        }));
      const level2Ids = level2.map((d) => d.memberId.toUpperCase());
      const level3 = users
        .filter((u) => level2Ids.includes(u.sponsorId.toUpperCase()))
        .map((u) => ({
          memberId: u.memberId,
          username: u.username,
          name: u.name,
          planName: u.planName,
          planAmount: u.planAmount,
          joiningDate: u.registrationDate,
          status: u.verificationStatus,
          level: 3,
        }));

      let calculatedEarnings = 0;
      direct.filter((d) => d.status === 'approved').forEach((d) => {
        if (d.planAmount === 10) calculatedEarnings += 3;
        else if (d.planAmount === 50) calculatedEarnings += 20;
        else if (d.planAmount === 100) calculatedEarnings += 55;
        else if (d.planAmount === 500) calculatedEarnings += 150;
        else if (d.planAmount === 1000) calculatedEarnings += 400;
      });

      return {
        success: true,
        stats: {
          totalTeam: direct.length + level2.length + level3.length,
          directCount: direct.length,
          level2Count: level2.length,
          level3Count: level3.length,
          approvedDirectCount: direct.filter((d) => d.status === 'approved').length,
          earningsEstimate: calculatedEarnings,
        },
        directMembers: direct,
        level2Members: level2,
        level3Members: level3,
      };
    }
  },

  // 9. Revoke Device
  async revokeDevice(
    param: string | { memberId: string; deviceId?: string; revokeAllOthers?: boolean },
    deviceId?: string,
    revokeAllOthers = false
  ): Promise<any> {
    const payload =
      typeof param === 'string'
        ? { memberId: param, deviceId, revokeAllOthers }
        : { memberId: param.memberId, deviceId: param.deviceId, revokeAllOthers: param.revokeAllOthers || false };

    try {
      const res = await safeFetch('/api/user/devices/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res?.success && res.sessionId) {
        sessionStorage.setItem('emo_active_session_id', res.sessionId);
      }
      return res;
    } catch {
      const users = getLocalUsers();
      const user = users.find((u) => u.memberId.toUpperCase() === payload.memberId.trim().toUpperCase());
      if (!user) return { success: false, message: 'यूजर नहीं मिला।' };
      if (payload.revokeAllOthers && payload.deviceId) {
        user.activeDevices = (user.activeDevices || []).filter((d) => d.deviceId === payload.deviceId);
      } else if (payload.deviceId) {
        user.activeDevices = (user.activeDevices || []).filter((d) => d.deviceId !== payload.deviceId);
      }
      saveLocalUsers(users);
      return { success: true, activeDevices: user.activeDevices };
    }
  },

  // ==================== IOIS CHAT & HELP: SOCIAL PROFILE, SEARCH, FRIENDS, POSTS ====================
  async searchSocialUsers(q: string, currentMemberId: string): Promise<{ success: boolean; users: any[] }> {
    return await safeFetch(
      `/api/social/search?q=${encodeURIComponent(q)}&currentMemberId=${encodeURIComponent(currentMemberId)}`
    );
  },

  async getSocialProfile(
    identifier: string,
    viewerId: string
  ): Promise<{ success: boolean; profile?: any; friendStatus?: string; posts?: SocialPost[]; message?: string }> {
    return await safeFetch(
      `/api/social/profile/${encodeURIComponent(identifier)}?viewerId=${encodeURIComponent(viewerId)}`
    );
  },

  async sendFriendRequest(fromMemberId: string, toMemberId: string): Promise<{ success: boolean; message?: string }> {
    return await safeFetch('/api/social/friend-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromMemberId, toMemberId }),
    });
  },

  async respondFriendRequest(
    memberId: string,
    requesterId: string,
    action: 'accept' | 'reject' | 'cancel'
  ): Promise<{ success: boolean; message?: string }> {
    return await safeFetch('/api/social/friend-respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId, requesterId, action }),
    });
  },

  async removeFriend(memberId: string, friendId: string): Promise<{ success: boolean; message?: string }> {
    return await safeFetch('/api/social/friend-remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId, friendId }),
    });
  },

  async getFriends(memberId: string): Promise<{
    success: boolean;
    friends: any[];
    incomingRequests: any[];
    outgoingRequests: any[];
  }> {
    return await safeFetch(`/api/social/friends/${encodeURIComponent(memberId)}`);
  },

  async getSocialPosts(authorId?: string): Promise<{ success: boolean; posts: SocialPost[] }> {
    const qs = authorId ? `?authorId=${encodeURIComponent(authorId)}` : '';
    return await safeFetch(`/api/social/posts${qs}`);
  },

  async createSocialPost(payload: {
    authorId: string;
    text: string;
    imageUrl?: string;
    videoUrl?: string;
    linkUrl?: string;
  }): Promise<{ success: boolean; post?: SocialPost; message?: string }> {
    return await safeFetch('/api/social/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async togglePostLike(postId: string, memberId: string): Promise<{ success: boolean; likes: string[] }> {
    return await safeFetch(`/api/social/posts/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId }),
    });
  },

  // ==================== IOIS CHAT & HELP: 1-ON-1 DMs & GROUP CHATS ====================
  async getDirectMessages(memberA: string, memberB: string): Promise<{ success: boolean; messages: DirectMessage[] }> {
    return await safeFetch(`/api/iois/dm/${encodeURIComponent(memberA)}/${encodeURIComponent(memberB)}`);
  },

  async sendDirectMessage(payload: {
    fromMemberId: string;
    toMemberId: string;
    text: string;
    imageUrl?: string;
    videoUrl?: string;
    linkUrl?: string;
  }): Promise<{ success: boolean; message?: DirectMessage }> {
    return await safeFetch('/api/iois/dm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async markDmRead(readerId: string, senderId: string): Promise<{ success: boolean }> {
    return await safeFetch('/api/iois/dm/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ readerId, senderId }),
    });
  },

  async getGroups(memberId: string): Promise<{ success: boolean; groups: Array<SocialGroup & { lastMessage?: string; lastTimestamp?: string; unreadCount?: number }> }> {
    return await safeFetch(`/api/iois/groups/${encodeURIComponent(memberId)}`);
  },

  async createGroup(payload: {
    name: string;
    description?: string;
    avatarEmoji?: string;
    createdBy: string;
    members: string[];
  }): Promise<{ success: boolean; group?: SocialGroup; message?: string }> {
    return await safeFetch('/api/iois/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async updateGroupMember(
    groupId: string,
    memberId: string,
    action: 'add' | 'remove'
  ): Promise<{ success: boolean; group?: SocialGroup }> {
    return await safeFetch(`/api/iois/groups/${encodeURIComponent(groupId)}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId, action }),
    });
  },

  async getGroupMessages(groupId: string): Promise<{ success: boolean; messages: GroupMessage[] }> {
    return await safeFetch(`/api/iois/groups/${encodeURIComponent(groupId)}/messages`);
  },

  async sendGroupMessage(
    groupId: string,
    payload: {
      senderId: string;
      text: string;
      imageUrl?: string;
      videoUrl?: string;
      linkUrl?: string;
    }
  ): Promise<{ success: boolean; message?: GroupMessage }> {
    return await safeFetch(`/api/iois/groups/${encodeURIComponent(groupId)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async markGroupRead(groupId: string, memberId: string): Promise<{ success: boolean }> {
    return await safeFetch(`/api/iois/groups/${encodeURIComponent(groupId)}/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId }),
    });
  },

  async getSocialNotifications(memberId: string): Promise<{
    success: boolean;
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
  }> {
    return await safeFetch(`/api/iois/notifications/${encodeURIComponent(memberId)}`);
  },

  // ==================== CONTACT US ====================
  async submitContact(payload: {
    name: string;
    email?: string;
    phone?: string;
    subject?: string;
    message: string;
  }): Promise<{ success: boolean; inquiry?: ContactInquiry; message?: string }> {
    try {
      const res = await safeFetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res;
    } catch {
      const existing: ContactInquiry[] = JSON.parse(runtimeCache.getItem(STORAGE_KEYS.CONTACTS) || '[]');
      const item: ContactInquiry = {
        id: `cnt-${Date.now()}`,
        name: payload.name,
        email: payload.email || '',
        phone: payload.phone || '',
        subject: payload.subject || 'सामान्य सहायता',
        message: payload.message,
        createdAt: new Date().toISOString(),
        status: 'new',
      };
      existing.unshift(item);
      runtimeCache.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(existing));
      return { success: true, inquiry: item };
    }
  },

  // ==================== ADMIN ROUTES (Password-Only Live Server Auth) ====================
  getAdminToken(): string {
    return inMemoryAdminToken;
  },

  clearAdminToken(): void {
    inMemoryAdminToken = '';
  },

  async adminLogin(
    password: string,
    controlId?: string
  ): Promise<{
    success: boolean;
    token?: string;
    role?: 'master' | 'delegated';
    actorId?: string;
    actorName?: string;
    adminPasswordEnvConfigured?: boolean;
    masterIdEnvConfigured?: boolean;
    message?: string;
  }> {
    const cleanPwd = String(password || '').trim();
    const cleanId = String(controlId || '').trim();
    if (!cleanPwd) {
      return { success: false, message: 'कृपया Security Key / Control Password दर्ज करें।' };
    }
    try {
      const res = await safeFetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ controlId: cleanId, password: cleanPwd }),
      });
      if (res?.success && res.token) {
        inMemoryAdminToken = String(res.token);
        return {
          success: true,
          token: inMemoryAdminToken,
          role: res.role === 'delegated' ? 'delegated' : 'master',
          actorId: res.actorId,
          actorName: res.actorName,
          adminPasswordEnvConfigured: Boolean(res.adminPasswordEnvConfigured),
          masterIdEnvConfigured: Boolean(res.masterIdEnvConfigured),
        };
      }
      return {
        success: false,
        adminPasswordEnvConfigured: Boolean(res?.adminPasswordEnvConfigured),
        masterIdEnvConfigured: Boolean(res?.masterIdEnvConfigured),
        message: res?.message || 'गलत Control ID या Security Key / Password!',
      };
    } catch {
      return {
        success: false,
        message: isStaticHost
          ? 'लाइव बैकएंड सर्वर अभी कनेक्ट नहीं है। कृपया VITE_API_BASE_URL सेट करें।'
          : 'सर्वर अभी उपलब्ध नहीं है। कृपया कुछ क्षण बाद पुनः प्रयास करें।',
      };
    }
  },

  async getAdminMe(): Promise<{
    success: boolean;
    role?: 'master' | 'delegated';
    actorId?: string;
    actorName?: string;
  }> {
    if (!inMemoryAdminToken) return { success: false };
    try {
      const res = await safeFetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${inMemoryAdminToken}` },
      });
      if (res?.success) return res;
    } catch {
      // ignore
    }
    return { success: false };
  },

  async updateUserControlAccess(
    memberId: string,
    payload: {
      canAccessControl: boolean;
      controlPassword?: string;
      clearControlPassword?: boolean;
    }
  ): Promise<{ success: boolean; user?: User; message?: string }> {
    const cleanId = String(memberId || '').trim().toUpperCase();
    try {
      const res = await safeFetch(`/api/admin/user/${encodeURIComponent(cleanId)}/control-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(inMemoryAdminToken ? { Authorization: `Bearer ${inMemoryAdminToken}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (res?.success) return res;
      return {
        success: false,
        message: res?.message || 'Control Access अपडेट नहीं हो सका।',
      };
    } catch {
      return {
        success: false,
        message: 'सर्वर से कनेक्शन नहीं हो सका। कृपया पुनः प्रयास करें।',
      };
    }
  },

  async checkServerConnection(): Promise<{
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
  }> {
    const apiBase = getRemoteApiBaseUrl();
    try {
      const res = await safeFetch('/api/health', { cache: 'no-store' });
      if (res?.success && res.mode === 'live_express_server') {
        return {
          connected: true,
          mode: 'live_server',
          apiBase,
          isStaticHost,
          serverUsersCount: res.usersCount,
          responsesCount: res.responsesCount,
          unreadResponsesCount: res.unreadResponsesCount,
          telegramConfigured: Boolean(res.telegramConfigured),
          webhookConfigured: Boolean(res.webhookConfigured),
          hostLabel: apiBase || res.host || (typeof window !== 'undefined' ? window.location.origin : ''),
        };
      }
    } catch {
      // static host or unreachable server
    }
    const localResponses = buildLocalResponsesFromUsers();
    return {
      connected: false,
      mode: 'static_local_only',
      apiBase,
      isStaticHost,
      responsesCount: localResponses.length,
      unreadResponsesCount: localResponses.filter((r) => !r.seenByAdmin).length,
      telegramConfigured: false,
      webhookConfigured: false,
      hostLabel: typeof window !== 'undefined' ? window.location.hostname : '',
    };
  },

  async getAdminUsers(): Promise<{ success: boolean; users?: User[]; fromServer?: boolean; unauthorized?: boolean }> {
    try {
      const res = await safeFetch('/api/admin/users', { cache: 'no-store' });
      if (res?.success && Array.isArray(res.users)) {
        upsertLocalUsersBatch(res.users);
        return { ...res, fromServer: true };
      }
      return res || { success: false, users: [], fromServer: true };
    } catch {
      return { success: false, users: [], fromServer: false };
    }
  },

  async getAdminResponses(): Promise<{
    success: boolean;
    responses: FormResponseRecord[];
    totalCount: number;
    unreadCount: number;
    fromServer: boolean;
    unauthorized?: boolean;
    alertChannels: { telegramConfigured: boolean; webhookConfigured: boolean };
  }> {
    try {
      const res = await safeFetch('/api/admin/responses', { cache: 'no-store' });
      if (res?.success && Array.isArray(res.responses)) {
        saveLocalResponses(res.responses, false);
        return {
          success: true,
          responses: res.responses,
          totalCount: res.totalCount ?? res.responses.length,
          unreadCount: res.unreadCount ?? res.responses.filter((r: FormResponseRecord) => !r.seenByAdmin).length,
          fromServer: true,
          alertChannels: {
            telegramConfigured: Boolean(res.alertChannels?.telegramConfigured),
            webhookConfigured: Boolean(res.alertChannels?.webhookConfigured),
          },
        };
      }
      if (res?.unauthorized) {
        return {
          success: false,
          unauthorized: true,
          responses: [],
          totalCount: 0,
          unreadCount: 0,
          fromServer: true,
          alertChannels: { telegramConfigured: false, webhookConfigured: false },
        };
      }
    } catch {
      // server unavailable
    }
    return {
      success: false,
      responses: [],
      totalCount: 0,
      unreadCount: 0,
      fromServer: false,
      alertChannels: { telegramConfigured: false, webhookConfigured: false },
    };
  },

  async markResponsesSeen(opts: { responseId?: string; markAll?: boolean }): Promise<{
    success: boolean;
    updated?: number;
    unreadCount: number;
  }> {
    // Always update local cache immediately for crisp UI responsiveness
    const list = getLocalResponses();
    const nowIso = new Date().toISOString();
    let localUpdated = 0;
    for (const r of list) {
      if (opts.markAll || (opts.responseId && r.responseId === opts.responseId)) {
        if (!r.seenByAdmin) {
          r.seenByAdmin = true;
          r.seenAt = nowIso;
          localUpdated++;
        }
      }
    }
    if (localUpdated > 0) saveLocalResponses(list, true);

    try {
      const res = await safeFetch('/api/admin/responses/mark-seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      });
      if (res?.success) {
        return {
          success: true,
          updated: res.updated ?? localUpdated,
          unreadCount: res.unreadCount ?? list.filter((r) => !r.seenByAdmin).length,
        };
      }
    } catch {
      // local cache already updated
    }
    return {
      success: true,
      updated: localUpdated,
      unreadCount: list.filter((r) => !r.seenByAdmin).length,
    };
  },

  async sendTestAdminAlert(): Promise<{
    success: boolean;
    realtimeWs?: boolean;
    telegramConfigured?: boolean;
    telegramSent?: boolean;
    webhookConfigured?: boolean;
    webhookSent?: boolean;
    message?: string;
  }> {
    const token = this.getAdminToken();
    try {
      return await safeFetch('/api/admin/test-alert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ token }),
      });
    } catch {
      return {
        success: false,
        realtimeWs: false,
        telegramConfigured: false,
        webhookConfigured: false,
        message: 'लाइव बैकएंड सर्वर कनेक्ट नहीं है — केवल लोकल अलर्ट/ध्वनि काम कर रही है।',
      };
    }
  },

  async verifyUser(memberId: string, action: 'approve' | 'reject', reason?: string): Promise<any> {
    try {
      const res = await safeFetch(`/api/admin/user/${encodeURIComponent(memberId)}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      });
      if (res?.success && res.user) {
        upsertLocalUser(res.user);
        syncVerificationToLocalResponses(res.user.memberId, action, res.user.rejectionReason || reason);
        await this.recordAuditLog({
          eventType: 'verification',
          status: action === 'approve' ? 'success' : 'rejected',
          memberId: res.user.memberId,
          memberName: res.user.name,
          reason:
            action === 'approve'
              ? 'एडमिन द्वारा KYC अप्रूव'
              : `अस्वीकृत: ${res.user.rejectionReason || reason || ''}`,
          source: 'server',
        });
      }
      return res;
    } catch {
      return { success: false, message: 'सर्वर कनेक्शन उपलब्ध नहीं है — निर्णय सेव नहीं हो सका।' };
      const users = getLocalUsers();
      const idx = users.findIndex((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (idx === -1) return { success: false, message: 'यूजर नहीं मिला।' };
      const nowIso = new Date().toISOString();
      const user = { ...users[idx] };
      if (action === 'approve') {
        user.verificationStatus = 'approved';
        user.canShareReferral = true;
        user.rejectionReason = undefined;
        user.statusUpdatedAt = nowIso;
      } else {
        user.verificationStatus = 'rejected';
        user.canShareReferral = false;
        user.rejectionReason = reason || 'पेमेंट सत्यापन में विसंगति।';
        user.statusUpdatedAt = nowIso;
      }
      users[idx] = user;
      syncUserToIncompleteRegs(user);
      saveLocalUsers(users, user.memberId);
      syncVerificationToLocalResponses(user.memberId, action, user.rejectionReason);
      await this.recordAuditLog({
        eventType: 'verification',
        status: action === 'approve' ? 'success' : 'rejected',
        memberId: user.memberId,
        memberName: user.name,
        email: user.email,
        phone: user.phone,
        reason:
          action === 'approve'
            ? 'एडमिन द्वारा KYC अप्रूव किया गया'
            : `एडमिन द्वारा अस्वीकृत: ${user.rejectionReason}`,
        source: 'local_fallback',
      });
      return { success: true, user };
    }
  },

  async banUser(memberId: string, banned: boolean, reason?: string): Promise<{
    success: boolean;
    user?: User;
    message?: string;
  }> {
    const cleanId = memberId.trim().toUpperCase();
    if (cleanId === 'EMO10ADMIN01') {
      return { success: false, message: 'मुख्य एडमिन अकाउंट को बैन नहीं किया जा सकता।' };
    }
    try {
      const res = await safeFetch(`/api/admin/user/${encodeURIComponent(cleanId)}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ banned, reason }),
      });
      if (res?.success && res.user) {
        upsertLocalUser(res.user);
        await this.recordAuditLog({
          eventType: 'verification',
          status: banned ? 'rejected' : 'success',
          memberId: res.user.memberId,
          memberName: res.user.name,
          reason: banned
            ? `अकाउंट बैन (Banned): ${res.user.banReason || reason || 'नियम उल्लंघन'}`
            : 'अकाउंट अनबैन (Unbanned)',
          source: 'server',
        });
      }
      return res;
    } catch {
      return { success: false, message: 'सर्वर कनेक्शन उपलब्ध नहीं है — बैन स्टेटस अपडेट नहीं हो सका।' };
      const users = getLocalUsers();
      const idx = users.findIndex((u) => u.memberId.toUpperCase() === cleanId);
      if (idx === -1) return { success: false, message: 'यूजर नहीं मिला।' };
      const nowIso = new Date().toISOString();
      const user: User = { ...users[idx] };
      user.isBanned = banned;
      user.statusUpdatedAt = nowIso;
      if (banned) {
        user.bannedAt = nowIso;
        user.banReason = (reason || '').trim() || 'नियम उल्लंघन / संदिग्ध गतिविधि।';
        user.canShareReferral = false;
        user.activeSessionId = '';
      } else {
        user.bannedAt = undefined;
        user.banReason = undefined;
        user.canShareReferral = user.verificationStatus === 'approved';
      }
      users[idx] = user;
      syncUserToIncompleteRegs(user);
      saveLocalUsers(users, user.memberId);
      await this.recordAuditLog({
        eventType: 'verification',
        status: banned ? 'rejected' : 'success',
        memberId: user.memberId,
        memberName: user.name,
        email: user.email,
        phone: user.phone,
        reason: banned
          ? `एडमिन द्वारा अकाउंट बैन (Banned): ${user.banReason}`
          : 'एडमिन द्वारा अकाउंट अनबैन (Unbanned) किया गया',
        source: 'local_fallback',
      });
      return {
        success: true,
        user,
        message: banned
          ? `${user.name} (${user.memberId}) को बैन कर दिया गया।`
          : `${user.name} (${user.memberId}) को अनबैन कर दिया गया।`,
      };
    }
  },

  async getUserAudit(memberId: string): Promise<any> {
    try {
      return await safeFetch(`/api/admin/user-audit/${encodeURIComponent(memberId)}`);
    } catch {
      const users = getLocalUsers();
      const user = users.find((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (!user) return { success: false, message: 'यूजर नहीं मिला।' };
      const sponsor = users.find((u) => u.memberId.toUpperCase() === user.sponsorId.toUpperCase());
      const referrals = users.filter((u) => u.sponsorId.toUpperCase() === user.memberId.toUpperCase());
      return {
        success: true,
        user,
        sponsor: sponsor ? { memberId: sponsor.memberId, name: sponsor.name, phone: sponsor.phone, email: sponsor.email } : null,
        referralsCount: referrals.length,
        approvedReferralsCount: referrals.filter((r) => r.verificationStatus === 'approved').length,
      };
    }
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<any> {
    try {
      const res = await safeFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (res?.success && res.settings) {
        saveLocalSettings(res.settings);
      }
      return res;
    } catch {
      return { success: false, message: 'सर्वर कनेक्शन उपलब्ध नहीं है — सेटिंग्स सेव नहीं हो सकीं।' };
    }
  },

  async cloudMerge(payload: {
    users?: User[];
    formResponses?: FormResponseRecord[];
    messages?: ChatMessage[];
    directMessages?: DirectMessage[];
    contactInquiries?: ContactInquiry[];
    auditLogs?: AuditLogEntry[];
    settings?: Partial<SystemSettings> | null;
  }): Promise<{
    success: boolean;
    addedUsers?: number;
    updatedUsers?: number;
    totalUsers?: number;
    totalResponses?: number;
    users?: User[];
    message?: string;
    localOnly?: boolean;
  }> {
    try {
      const res = await safeFetch('/api/admin/cloud-merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res?.success && Array.isArray(res.users)) {
        upsertLocalUsersBatch(res.users);
      }
      if (res?.success && Array.isArray(payload.formResponses) && payload.formResponses.length > 0) {
        saveLocalResponses([...getLocalResponses(), ...payload.formResponses], true);
      }
      return res;
    } catch {
      let addedUsers = 0;
      let updatedUsers = 0;
      let finalUsers = getLocalUsers();

      if (Array.isArray(payload.users)) {
        const resLocal = upsertLocalUsersBatch(payload.users);
        addedUsers = resLocal.addedUsers;
        updatedUsers = resLocal.updatedUsers;
        finalUsers = resLocal.users;
      }
      if (Array.isArray(payload.formResponses) && payload.formResponses.length > 0) {
        saveLocalResponses([...getLocalResponses(), ...payload.formResponses], true);
      }
      const allResponses = buildLocalResponsesFromUsers();
      if (Array.isArray(payload.messages)) {
        const msgs = getLocalMessages();
        const ids = new Set(msgs.map((m) => m.id));
        payload.messages.forEach((m) => {
          if (m?.id && !ids.has(m.id)) {
            msgs.push(m);
            ids.add(m.id);
          }
        });
        saveLocalMessages(msgs);
      }
      if (Array.isArray(payload.auditLogs)) {
        payload.auditLogs.forEach((a) => {
          if (a?.id) saveAuditEntryLocally(a);
        });
      }
      if (payload.settings && typeof payload.settings === 'object') {
        const { adminPassword: _, ...safeSettings } = payload.settings as any;
        saveLocalSettings({ ...getLocalSettings(), ...safeSettings });
      }
      return {
        success: true,
        addedUsers,
        updatedUsers,
        totalUsers: finalUsers.length,
        totalResponses: allResponses.length,
        users: finalUsers,
        localOnly: true,
      };
    }
  },

  // ==================== AUDIT LOGS & INCOMPLETE REGISTRATION RECOVERY ====================
  async recordAuditLog(
    entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
  ): Promise<void> {
    const dev = entry.deviceInfo;
    const fullEntry: AuditLogEntry = {
      id: entry.id || `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: entry.timestamp || new Date().toISOString(),
      eventType: entry.eventType,
      status: entry.status,
      memberId: entry.memberId,
      identifier: entry.identifier,
      memberName: entry.memberName,
      email: entry.email,
      phone: entry.phone,
      reason: entry.reason,
      deviceInfo: dev,
      deviceSummary:
        entry.deviceSummary ||
        (dev
          ? `${dev.deviceName || dev.os || 'Device'} • ${dev.browser || 'Web'} • ${dev.deviceId || 'N/A'}`
          : typeof navigator !== 'undefined'
          ? `${/Mobile|Android|iPhone/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop'} Web`
          : 'Web'),
      source: entry.source || 'server',
    };

    saveAuditEntryLocally(fullEntry);

    safeFetch('/api/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fullEntry),
    }).catch(() => {});
  },

  async getAuditLogs(): Promise<{ success: boolean; auditLogs: AuditLogEntry[] }> {
    const map = new Map<string, AuditLogEntry>();
    const local = getLocalAuditLogs();
    local.forEach((l) => map.set(l.id, l));

    try {
      const serverRes = await safeFetch('/api/admin/audit-logs');
      if (serverRes?.success && Array.isArray(serverRes.auditLogs)) {
        serverRes.auditLogs.forEach((l: AuditLogEntry) => {
          map.set(l.id, l);
          saveAuditEntryLocally(l);
        });
      }
    } catch {
      // ignore if offline
    }

    const combined = Array.from(map.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    return { success: true, auditLogs: combined };
  },

  getIncompleteRegistrations(activeMemberId?: string): IncompleteRegistrationRecord[] {
    const items = readIncompleteRegs();
    if (!activeMemberId) return items;
    const clean = activeMemberId.trim().toUpperCase();
    // Ensure if activeMemberId is already tracked, it appears cleanly
    return items.filter(
      (i) => !i.user?.memberId || i.user.memberId.toUpperCase() === clean || i.status === 'incomplete' || i.status === 'local_only'
    );
  },

  ensureIncompleteUsersCached(): void {
    const items = readIncompleteRegs();
    const userSnapshots = items
      .map((i) => i.user)
      .filter((u): u is User => Boolean(u && u.memberId));
    if (userSnapshots.length > 0) {
      upsertLocalUsersBatch(userSnapshots);
    }
  },

  markRegistrationSynced(tempId: string, memberId?: string): void {
    removeIncompleteReg(tempId);
    if (memberId) removeIncompleteReg(memberId);
  },

  async retryIncompleteRegistrations(cachedFallbackUser?: User | null): Promise<{
    syncedCount: number;
    failedCount: number;
    serverConnected: boolean;
    restoredUser?: User;
    message: string;
  }> {
    this.ensureIncompleteUsersCached();
    const pending = readIncompleteRegs();
    const health = await this.checkServerConnection();

    if (!health.connected) {
      // Even without Express server (e.g. static GitHub Pages), push queued records straight to Cloud Firestore!
      let cloudSyncedCount = 0;
      let cloudFailedCount = 0;
      let cloudRestoredUser: User | undefined;
      for (const rec of pending) {
        if (rec.user && rec.user.memberId) {
          const isUtr = rec.tempId.startsWith('pending-utr-');
          const isSponsor = rec.tempId.startsWith('pending-sponsor-');
          const cRes = await pushCloudRegistrationSafe(
            {
              responseId:
                (isUtr ? `UTR-${rec.user.memberId}-${Date.now().toString(36)}` : rec.user.responseId) ||
                `SYNC-${rec.user.memberId}-${Date.now().toString(36)}`,
              memberId: rec.user.memberId,
              submissionType: isUtr ? 'payment_utr' : isSponsor ? 'sponsor_join' : 'registration',
              submittedAt: rec.user.paymentSubmittedAt || rec.user.registrationDate || rec.createdAt,
              name: rec.user.name,
              username: rec.user.username,
              email: rec.user.email,
              phone: rec.user.phone,
              sponsorId: rec.user.sponsorId,
              sponsorName: rec.user.sponsorName,
              planId: rec.user.planId,
              planName: rec.user.planName,
              planAmount: rec.user.planAmount,
              paymentAddress: rec.user.paymentAddress,
              accountHolderType: rec.user.accountHolderType || 'self',
              utrNumber: rec.payload?.utrNumber || rec.user.utrNumber,
              hasScreenshot: Boolean(rec.payload?.paymentScreenshot || rec.user.paymentScreenshot),
              paymentScreenshot: rec.payload?.paymentScreenshot || rec.user.paymentScreenshot,
              profilePic: rec.user.profilePic,
              avatarFrame: rec.user.avatarFrame,
              securityQuestion: rec.user.securityQuestion,
              registeredBySponsor: rec.user.registeredBySponsor,
            },
            6500
          );
          if (cRes.success) {
            removeIncompleteReg(rec.tempId);
            cloudSyncedCount++;
            cloudRestoredUser = rec.user;
          } else {
            cloudFailedCount++;
          }
        } else {
          cloudFailedCount++;
        }
      }
      return {
        syncedCount: cloudSyncedCount,
        failedCount: cloudFailedCount,
        serverConnected: cloudSyncedCount > 0,
        restoredUser: cloudRestoredUser,
        message:
          cloudSyncedCount > 0
            ? `✅ ${cloudSyncedCount} रिकॉर्ड सीधे क्लाउड डेटाबेस में सुरक्षित सिंक हो गए!`
            : 'आपका विवरण सुरक्षित है — नेटवर्क उपलब्ध होते ही अपने आप अपडेट हो जाएगा।',
      };
    }

    let syncedCount = 0;
    let failedCount = 0;
    let restoredUser: User | undefined;

    for (const rec of pending) {
      try {
        if (rec.user && rec.user.memberId) {
          const mergeRes = this.getAdminToken()
            ? await this.cloudMerge({ users: [rec.user] }).catch(() => null)
            : null;
          const restoreRes = await this.cloudRestoreLogin(rec.user, rec.payload?.deviceInfo, true).catch(() => null);
          if ((mergeRes?.success && !mergeRes?.localOnly) || restoreRes?.success) {
            const finalUser = restoreRes?.user || rec.user;
            upsertLocalUser(finalUser, {
              password: rec.payload?.password,
              securityAnswer: rec.payload?.securityAnswer,
              paymentScreenshot: rec.payload?.paymentScreenshot,
            });
            removeIncompleteReg(rec.tempId);
            restoredUser = finalUser;
            syncedCount++;
            await this.recordAuditLog({
              eventType: 'sync_retry',
              status: 'success',
              memberId: finalUser.memberId,
              memberName: finalUser.name,
              reason: 'अधूरा/लोकल रजिस्ट्रेशन सफलतापूर्वक सेंट्रल सर्वर पर सिंक हुआ',
              source: 'server',
            });
          } else {
            failedCount++;
          }
        } else if (rec.payload) {
          const regRes = await safeFetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(rec.payload),
          });
          if (regRes?.success && regRes.user) {
            upsertLocalUser(regRes.user, {
              password: rec.payload.password,
              securityAnswer: rec.payload.securityAnswer,
              paymentScreenshot: rec.payload.paymentScreenshot,
            });
            if (regRes.sessionId) {
              sessionStorage.setItem('emo_active_session_id', regRes.sessionId);
            }
            removeIncompleteReg(rec.tempId);
            restoredUser = regRes.user;
            syncedCount++;
            await this.recordAuditLog({
              eventType: 'sync_retry',
              status: 'success',
              memberId: regRes.user.memberId,
              memberName: regRes.user.name,
              reason: 'अधूरा रजिस्ट्रेशन री-सिंक करके सर्वर पर सेव किया गया',
              source: 'server',
            });
          } else if (
            String(regRes?.message || '').includes('पहले से रजिस्टर्ड') ||
            String(regRes?.message || '').includes('पहले से')
          ) {
            // Already exists on server — clean up stale pending flag cleanly
            removeIncompleteReg(rec.tempId);
            syncedCount++;
          } else {
            failedCount++;
          }
        }
      } catch {
        failedCount++;
      }
    }

    if (cachedFallbackUser && cachedFallbackUser.memberId) {
      try {
        const res = await this.cloudRestoreLogin(cachedFallbackUser, undefined, true);
        if (res?.success && res.user) {
          upsertLocalUser(res.user);
          restoredUser = res.user;
          syncedCount++;
          await this.recordAuditLog({
            eventType: 'sync_retry',
            status: 'success',
            memberId: res.user.memberId,
            memberName: res.user.name,
            reason: 'सेशन रिस्टोर के दौरान लोकल प्रोफ़ाइल सर्वर पर सिंक हुई',
            source: 'server',
          });
        }
      } catch {
        failedCount++;
      }
    }

    return {
      syncedCount,
      failedCount,
      serverConnected: true,
      restoredUser,
      message:
        syncedCount > 0
          ? `✅ ${syncedCount} रिकॉर्ड सेंट्रल सर्वर से सफलतापूर्वक हमेशा के लिए सिंक हो गए!`
          : 'अभी सर्वर सिंक में समस्या आई। कृपया पुनः प्रयास करें।',
    };
  },

  async getAdminContacts(): Promise<{ success: boolean; inquiries: ContactInquiry[] }> {
    return await safeFetch('/api/admin/contacts');
  },

  async resolveAdminContact(id: string): Promise<{ success: boolean }> {
    return await safeFetch(`/api/admin/contacts/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
    });
  },

  async getAdminIoisMonitor(): Promise<{
    success: boolean;
    dmConversations: Array<{ pairKey: string; userA: any; userB: any; messages: DirectMessage[]; lastTimestamp: string }>;
    groups: Array<SocialGroup & { messages: GroupMessage[] }>;
    posts: SocialPost[];
    totalDmsCount: number;
    totalGroupsCount: number;
  }> {
    return await safeFetch('/api/admin/iois/monitor');
  },

  async adminDeletePost(postId: string): Promise<{ success: boolean }> {
    return await safeFetch(`/api/admin/iois/post/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    });
  },

  async adminDeleteGroup(groupId: string): Promise<{ success: boolean }> {
    return await safeFetch(`/api/admin/iois/group/${encodeURIComponent(groupId)}`, {
      method: 'DELETE',
    });
  },

  // 15. Support Chat Messages
  async getChat(memberId: string): Promise<{ success: boolean; messages: ChatMessage[] }> {
    try {
      return await safeFetch(`/api/chat/${encodeURIComponent(memberId)}`);
    } catch {
      const msgs = getLocalMessages();
      const filtered = msgs.filter((m) => m.memberId.toUpperCase() === memberId.trim().toUpperCase());
      return { success: true, messages: filtered };
    }
  },

  // 16. Get All Support Messages (uses live /api/chat/all first!)
  async getAllMessages(): Promise<{ success: boolean; messages: ChatMessage[] }> {
    try {
      return await safeFetch('/api/chat/all');
    } catch {
      const msgs = getLocalMessages();
      return { success: true, messages: msgs };
    }
  },

  // 17. Mark Support Chat Read
  async markChatRead(memberId: string, reader: 'admin' | 'user'): Promise<any> {
    try {
      await safeFetch('/api/chat/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, reader }),
      });
    } catch {
      // Static fallback
    }
    const msgs = getLocalMessages();
    let changed = false;
    msgs.forEach((m) => {
      if (m.memberId.toUpperCase() === memberId.trim().toUpperCase()) {
        if ((reader === 'admin' && m.sender === 'user') || (reader === 'user' && m.sender === 'admin')) {
          if (!m.read) {
            m.read = true;
            changed = true;
          }
        }
      }
    });
    if (changed) saveLocalMessages(msgs);
    return { success: true };
  },

  // 18. Send Support Chat Message
  async sendChat(payload: {
    memberId: string;
    sender: 'user' | 'admin';
    text: string;
    linkUrl?: string;
    imageUrl?: string;
    videoUrl?: string;
  }): Promise<any> {
    try {
      return await safeFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      const msgs = getLocalMessages();
      const newMsg: ChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        memberId: payload.memberId.trim().toUpperCase(),
        sender: payload.sender,
        text: (payload.text || '').trim(),
        linkUrl: payload.linkUrl,
        imageUrl: payload.imageUrl,
        videoUrl: payload.videoUrl,
        timestamp: new Date().toISOString(),
        read: false,
      };
      msgs.push(newMsg);
      saveLocalMessages(msgs);
      return { success: true, message: newMsg };
    }
  },

  // 19. Cache Cloud Firestore records locally inside Admin device without overwriting newer state
  mergeCloudRecordsLocally(incomingUsers: User[], incomingResponses: FormResponseRecord[]): void {
    try {
      if (Array.isArray(incomingUsers) && incomingUsers.length > 0) {
        upsertLocalUsersBatch(incomingUsers);
      }
      if (Array.isArray(incomingResponses) && incomingResponses.length > 0) {
        for (const rec of incomingResponses) {
          if (rec && rec.responseId && rec.memberId) {
            upsertLocalResponse(rec);
          }
        }
      }
    } catch {
      // ignore storage quota errors
    }
  },
};
