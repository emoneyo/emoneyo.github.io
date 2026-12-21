import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
function resolveDataRoot(): string {
  const customDir = process.env.EMO_DATA_DIR ? path.resolve(process.env.EMO_DATA_DIR) : '';
  if (customDir) {
    try {
      if (!fs.existsSync(customDir)) {
        fs.mkdirSync(customDir, { recursive: true });
      }
      fs.accessSync(customDir, fs.constants.W_OK);
      return customDir;
    } catch (err) {
      console.warn(`EMO_DATA_DIR (${customDir}) is not writable, falling back to app directory:`, err);
    }
  }
  try {
    fs.accessSync(__dirname, fs.constants.W_OK);
    return __dirname;
  } catch (err) {
    const tmpDir = path.join(os.tmpdir(), 'emoneyo-data');
    console.warn(`App directory (${__dirname}) is not writable, falling back to ${tmpDir}:`, err);
    try {
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
    } catch (tmpErr) {
      console.warn(`Failed to create fallback directory (${tmpDir}):`, tmpErr);
    }
    return tmpDir;
  }
}
const DATA_ROOT = resolveDataRoot();
const DATA_FILE = path.resolve(DATA_ROOT, 'server-data.json');
const DATA_BACKUP_FILE = path.resolve(DATA_ROOT, 'server-data.backup.json');
const VAULTS_ROOT = path.resolve(DATA_ROOT, 'server-vaults');

function isHashedPassword(val: unknown): val is string {
  return typeof val === 'string' && val.startsWith('scrypt$') && val.split('$').length === 3;
}

function hashPassword(plain: string): string {
  const clean = String(plain || '').trim();
  if (!clean) return '';
  if (isHashedPassword(clean)) return clean;
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function safeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPassword(plain: string, stored: string): boolean {
  const cleanPlain = String(plain || '').trim();
  const cleanStored = String(stored || '').trim();
  if (!cleanPlain || !cleanStored) return false;
  if (isHashedPassword(cleanStored)) {
    const [, salt, storedHex] = cleanStored.split('$');
    if (!salt || !storedHex) return false;
    try {
      const derived = crypto.scryptSync(cleanPlain, salt, 64);
      const expected = Buffer.from(storedHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
  return safeStringEqual(cleanPlain, cleanStored);
}

function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function isValidTenDigitPhone(raw: string): boolean {
  return /^\d{10}$/.test(normalizePhone(raw));
}

function sanitizeMemberIdForPath(memberId: string): string | null {
  const clean = String(memberId || '').trim().toUpperCase();
  if (!clean || !/^[A-Z0-9_\-]{3,64}$/.test(clean)) return null;
  return clean;
}

function writeSeparatedMemberVaults(user: UserRecord): void {
  try {
    const safeId = sanitizeMemberIdForPath(user.memberId);
    if (!safeId) return;
    const memberDir = path.resolve(VAULTS_ROOT, safeId);
    if (!memberDir.startsWith(VAULTS_ROOT + path.sep)) return;
    if (!fs.existsSync(memberDir)) {
      fs.mkdirSync(memberDir, { recursive: true });
    }

    const identityPayload = {
      memberId: user.memberId,
      username: user.username || '',
      name: user.name,
      email: user.email,
      phone: user.phone,
      bio: user.bio || '',
      coverTheme: user.coverTheme || '',
      profilePic: user.profilePic || '',
      personalQrLink: user.personalQrLink || '',
      avatarFrame: user.avatarFrame || 'rainbow_vortex',
      sponsorId: user.sponsorId,
      sponsorName: user.sponsorName,
      privacySettings: user.privacySettings,
      friends: user.friends || [],
      profileViewsCount: user.profileViewsCount || 0,
      registrationDate: user.registrationDate,
      updatedAt: new Date().toISOString(),
    };

    const paymentsPayload = {
      memberId: user.memberId,
      paymentAddress: user.paymentAddress,
      accountHolderType: user.accountHolderType || 'self',
      planId: user.planId,
      planName: user.planName,
      planAmount: user.planAmount,
      paymentScreenshot: user.paymentScreenshot || '',
      utrNumber: user.utrNumber || '',
      paymentSubmittedAt: user.paymentSubmittedAt || '',
      verificationStatus: user.verificationStatus,
      rejectionReason: user.rejectionReason || '',
      canShareReferral: user.canShareReferral,
      updatedAt: new Date().toISOString(),
    };

    const securityPayload = {
      memberId: user.memberId,
      password: user.password,
      securityQuestion: user.securityQuestion,
      securityAnswer: user.securityAnswer,
      mustUpdatePassword: Boolean(user.mustUpdatePassword),
      registeredBySponsor: Boolean(user.registeredBySponsor),
      isBanned: Boolean(user.isBanned),
      bannedAt: user.bannedAt || '',
      banReason: user.banReason || '',
      originalRegistration: user.originalRegistration,
      editHistory: user.editHistory || [],
      updatedAt: new Date().toISOString(),
    };

    const devicesPayload = {
      memberId: user.memberId,
      activeSessionId: user.activeSessionId || '',
      activeDevices: user.activeDevices || [],
      updatedAt: new Date().toISOString(),
    };

    fs.writeFileSync(path.join(memberDir, 'identity.json'), JSON.stringify(identityPayload, null, 2), 'utf-8');
    fs.writeFileSync(path.join(memberDir, 'payments.json'), JSON.stringify(paymentsPayload, null, 2), 'utf-8');
    fs.writeFileSync(path.join(memberDir, 'security.json'), JSON.stringify(securityPayload, null, 2), 'utf-8');
    fs.writeFileSync(path.join(memberDir, 'devices.json'), JSON.stringify(devicesPayload, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing separated member vaults:', err);
  }
}

function rehydrateMissingUsersFromVaults(users: UserRecord[]): boolean {
  let added = false;
  try {
    if (!fs.existsSync(VAULTS_ROOT)) return false;
    const dirs = fs
      .readdirSync(VAULTS_ROOT, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('_'));
    const existingIds = new Set(users.map((u) => String(u.memberId || '').toUpperCase()));
    for (const dir of dirs) {
      const upperId = dir.name.toUpperCase();
      if (existingIds.has(upperId)) continue;
      const memberDir = path.resolve(VAULTS_ROOT, dir.name);
      const idPath = path.join(memberDir, 'identity.json');
      if (!fs.existsSync(idPath)) continue;
      try {
        const identity = JSON.parse(fs.readFileSync(idPath, 'utf-8'));
        const payPath = path.join(memberDir, 'payments.json');
        const secPath = path.join(memberDir, 'security.json');
        const devPath = path.join(memberDir, 'devices.json');
        const payments = fs.existsSync(payPath) ? JSON.parse(fs.readFileSync(payPath, 'utf-8')) : {};
        const security = fs.existsSync(secPath) ? JSON.parse(fs.readFileSync(secPath, 'utf-8')) : {};
        const devices = fs.existsSync(devPath) ? JSON.parse(fs.readFileSync(devPath, 'utf-8')) : {};
        const restored: UserRecord = {
          memberId: identity.memberId || upperId,
          username: identity.username || upperId.toLowerCase(),
          name: identity.name || upperId,
          email: identity.email || '',
          phone: identity.phone || '',
          password: security.password || 'Password@123',
          bio: identity.bio || '',
          coverTheme: identity.coverTheme || 'from-blue-700 via-indigo-700 to-purple-800',
          paymentAddress: payments.paymentAddress || '',
          accountHolderType: payments.accountHolderType || 'self',
          planId: payments.planId || 'normal_10',
          planName: payments.planName || 'EmoneyO Normal Starter (₹10)',
          planAmount: payments.planAmount || 10,
          sponsorId: identity.sponsorId || 'EMO10ADMIN01',
          sponsorName: identity.sponsorName || 'EmoneyO Official Head Office',
          profilePic: identity.profilePic || '',
          personalQrLink: identity.personalQrLink || '',
          avatarFrame: identity.avatarFrame || 'rainbow_vortex',
          privacySettings: identity.privacySettings || { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
          activeDevices: Array.isArray(devices.activeDevices) ? devices.activeDevices : [],
          activeSessionId: devices.activeSessionId || '',
          mustUpdatePassword: Boolean(security.mustUpdatePassword),
          registeredBySponsor: Boolean(security.registeredBySponsor),
          friends: Array.isArray(identity.friends) ? identity.friends : [],
          friendRequestsSent: [],
          friendRequestsReceived: [],
          profileViewsCount: typeof identity.profileViewsCount === 'number' ? identity.profileViewsCount : 0,
          profileViewers: [],
          paymentScreenshot: payments.paymentScreenshot || '',
          utrNumber: payments.utrNumber || undefined,
          paymentSubmittedAt: payments.paymentSubmittedAt || undefined,
          verificationStatus: payments.verificationStatus || 'pending',
          rejectionReason: payments.rejectionReason || undefined,
          isBanned: Boolean(security.isBanned),
          bannedAt: security.bannedAt || undefined,
          banReason: security.banReason || undefined,
          canShareReferral: Boolean(payments.canShareReferral) && !security.isBanned,
          registrationDate: identity.registrationDate || new Date().toISOString(),
          securityQuestion: security.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
          securityAnswer: security.securityAnswer || 'delhi',
          editHistory: Array.isArray(security.editHistory) ? security.editHistory : [],
          originalRegistration: security.originalRegistration || {
            name: identity.name || upperId,
            email: identity.email || '',
            phone: identity.phone || '',
            paymentAddress: payments.paymentAddress || '',
            planId: payments.planId || 'normal_10',
            sponsorId: identity.sponsorId || 'EMO10ADMIN01',
            date: identity.registrationDate || new Date().toISOString(),
          },
        };
        users.push(restored);
        existingIds.add(upperId);
        added = true;
      } catch {
        // skip malformed vault dir
      }
    }
  } catch (err) {
    console.error('Error rehydrating vaults:', err);
  }
  return added;
}

export const FORCE_LOGOUT_WARNING =
  'आपके नए डिवाइस में लॉगिन होने की वजह से वर्तमान डिवाइस से लॉग आउट हुआ है। अगर आप ही थे तो कोई बात नहीं, अन्यथा अपना पासवर्ड बदलें और अपना पासवर्ड किसी के साथ भी शेयर न करें — ऑफिशियल टीम, एडमिन या किसी अधिकारी के साथ भी नहीं। अपनी प्राइवेसी अपने हाथ में सुरक्षित रखें। ऑफिशियल हेल्पलाइन (HELP LINE) पर भी कोई OTP, पिन या पासवर्ड बिल्कुल शेयर न करें।';

export interface DeviceSession {
  deviceId: string;
  deviceName: string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
  lastActive: string;
  ipAddress?: string;
  isCurrent?: boolean;
}

interface ProfileViewRecord {
  viewerId: string;
  viewerName: string;
  viewerUsername?: string;
  viewerPic?: string;
  viewerFrame?: string;
  timestamp: string;
}

interface UserRecord {
  memberId: string;
  responseId?: string;
  username?: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  bio?: string;
  coverTheme?: string;
  paymentAddress: string;
  accountHolderType?: 'self' | 'parent';
  planId: string;
  planName: string;
  planAmount: number;
  sponsorId: string;
  sponsorName: string;
  profilePic?: string;
  personalQrLink?: string;
  avatarFrame?: string;
  privacySettings: {
    hidePhone: boolean;
    hidePayment: boolean;
    hideEmail: boolean;
    hideSponsor?: boolean;
  };
  activeDevices?: DeviceSession[];
  activeSessionId?: string;
  mustUpdatePassword?: boolean;
  registeredBySponsor?: boolean;
  friends?: string[];
  friendRequestsSent?: string[];
  friendRequestsReceived?: string[];
  profileViewsCount?: number;
  profileViewers?: ProfileViewRecord[];
  paymentScreenshot?: string;
  utrNumber?: string;
  paymentSubmittedAt?: string;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  statusUpdatedAt?: string;
  rejectionReason?: string;
  isBanned?: boolean;
  bannedAt?: string;
  banReason?: string;
  canShareReferral: boolean;
  canAccessControl?: boolean;
  controlPasswordHash?: string;
  controlAccessUpdatedAt?: string;
  registrationDate: string;
  securityQuestion: string;
  securityAnswer: string;
  editHistory: Array<{
    timestamp: string;
    field: string;
    oldValue: any;
    newValue: any;
  }>;
  originalRegistration: {
    name: string;
    email: string;
    phone: string;
    paymentAddress: string;
    planId: string;
    sponsorId: string;
    date: string;
  };
}

interface ChatMessage {
  id: string;
  memberId: string;
  sender: 'user' | 'admin';
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  timestamp: string;
  read: boolean;
}

interface DirectMessage {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  timestamp: string;
  read: boolean;
}

interface SocialGroup {
  id: string;
  name: string;
  description?: string;
  avatarEmoji?: string;
  createdBy: string;
  members: string[];
  createdAt: string;
}

interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderUsername?: string;
  senderPic?: string;
  senderFrame?: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  timestamp: string;
  readBy: string[];
}

interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPic?: string;
  authorFrame?: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  likes: string[];
  createdAt: string;
}

interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'new' | 'resolved';
}

interface HomeSliderPhoto {
  id: string;
  imageUrl: string;
  caption?: string;
  linkUrl?: string;
}

interface SystemSettings {
  adminPassword: string;
  helplineEmail: string;
  telegramChannel: string;
  showWhatsApp: boolean;
  whatsAppNumber: string;
  upiId: string;
  upiName: string;
  announcementText: string;
  announcementSpeed: 'slow' | 'normal' | 'fast';
  services: Array<{
    id: string;
    category: 'normal' | 'fast';
    title: string;
    price: number;
    benefits: string[];
    levels?: Array<{ level: number; amount: number }>;
    perDownline?: number;
  }>;
  leaderProfiles?: {
    founder: {
      name: string;
      role: string;
      bio: string;
      contact: string;
      dp: string;
    };
    support: {
      name: string;
      role: string;
      bio: string;
      contact: string;
      dp: string;
    };
  };
  homeSliderPhotos?: HomeSliderPhoto[];
  googleSheetId?: string;
  googleSheetTitle?: string;
  googleSheetUpdatedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  eventType: 'registration' | 'sponsor_join' | 'login' | 'session_restore' | 'verification' | 'sync_retry';
  status: 'success' | 'failed' | 'incomplete' | 'rejected' | 'pending';
  memberId?: string;
  identifier?: string;
  memberName?: string;
  email?: string;
  phone?: string;
  reason?: string;
  deviceInfo?: Partial<DeviceSession> & { userAgent?: string };
  deviceSummary?: string;
  source?: 'server' | 'local_fallback' | 'cloud';
}

export interface FormResponseRecord {
  responseId: string;
  memberId: string;
  submissionType: 'registration' | 'sponsor_join' | 'payment_utr' | 'cloud_sync';
  submittedAt: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  sponsorId: string;
  sponsorName: string;
  planId: string;
  planName: string;
  planAmount: number;
  paymentAddress: string;
  accountHolderType?: 'self' | 'parent';
  utrNumber?: string;
  hasScreenshot: boolean;
  paymentScreenshot?: string;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  deviceSummary?: string;
  sourceHost?: string;
  seenByAdmin: boolean;
  seenAt?: string;
  alertSentTelegram?: boolean;
  alertSentWebhook?: boolean;
}

interface DatabaseSchema {
  users: UserRecord[];
  formResponses: FormResponseRecord[];
  messages: ChatMessage[];
  directMessages: DirectMessage[];
  groups: SocialGroup[];
  groupMessages: GroupMessage[];
  socialPosts: SocialPost[];
  contactInquiries: ContactInquiry[];
  auditLogs: AuditLogEntry[];
  settings: SystemSettings;
}

const defaultSettings: SystemSettings = {
  adminPassword: 'EMOADMIN',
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
      benefits: ['प्रत्येक डाउनलाइन पर ₹3 की सीधी कमाई', 'कम इनवेस्टमेंट में सीखने और कमाने का मौका', 'डिजिटल आईडी कार्ड व प्रमोशन किट'],
    },
    {
      id: 'normal_50',
      category: 'normal',
      title: 'EmoneyO Normal Growth (₹50)',
      price: 50,
      perDownline: 20,
      benefits: ['प्रत्येक डाउनलाइन पर ₹20 की सीधी कमाई', 'फास्ट रेफरल लिंक एक्टिवेशन', 'लाइव सपोर्ट व अर्निंग किट'],
    },
    {
      id: 'normal_100',
      category: 'normal',
      title: 'EmoneyO Normal Pro (₹100)',
      price: 100,
      perDownline: 55,
      benefits: ['प्रत्येक डाउनलाइन पर ₹55 की बंपर कमाई (55% रिटर्न)', 'हाई अर्निंग पोटेंशियल', 'प्रीमियम डिजिटल आईडी कार्ड'],
    },
    {
      id: 'fast_100',
      category: 'fast',
      title: 'EmoneyO Fast Income Silver (₹100)',
      price: 100,
      benefits: ['3 लेवल तक कमाई का मौका', 'लेवल 1: ₹30 | लेवल 2: ₹10 | लेवल 3: ₹5', 'ऑटोमेटेड टीम इनकम सिस्टम'],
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
      benefits: ['3 लेवल सुपरफास्ट कमाई', 'लेवल 1: ₹150 | लेवल 2: ₹75 | लेवल 3: ₹25', 'वीआईपी ट्रेनिंग और सोशल मीडिया पोस्टर'],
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
      benefits: ['3 लेवल मैक्सिमम पैसिव इनकम', 'लेवल 1: ₹400 | लेवल 2: ₹150 | लेवल 3: ₹50', 'फुल एडमिन प्रायोरिटी सपोर्ट'],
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
      bio: 'सदस्यों के पेमेंट स्क्रीनशॉट की पुष्टि, सिंगल-डिवाइस सुरक्षा तथा IOIS CHAT & HELP सपोर्ट का निर्वहन।',
      contact: '@NEWUSERHELPLINE (Telegram)',
      dp: './emoneyo-logo.png',
    },
  },
  homeSliderPhotos: [],
};

const defaultAdminUser: UserRecord = {
  memberId: 'EMO10ADMIN01',
  username: 'vikas_admin',
  name: 'Vikas Kumar (Founder)',
  email: 'official-desk@internal',
  phone: '8877490845',
  password: 'Password@123',
  bio: 'Official EmoneyO Founder & IOIS CHAT & HELP Community Lead.',
  coverTheme: 'from-blue-700 via-indigo-700 to-purple-800',
  paymentAddress: '8877490845@spicepay',
  accountHolderType: 'self',
  planId: 'fast_1000',
  planName: 'EmoneyO Fast Income Platinum (₹1000)',
  planAmount: 1000,
  sponsorId: 'SYSTEM',
  sponsorName: 'EmoneyO Official Head Office',
  profilePic: '',
  personalQrLink: 'upi://pay?pa=8877490845@spicepay&pn=Vikas%20Kumar',
  avatarFrame: 'rainbow_vortex',
  privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false },
  friends: [],
  friendRequestsSent: [],
  friendRequestsReceived: [],
  profileViewsCount: 0,
  profileViewers: [],
  verificationStatus: 'approved',
  canShareReferral: true,
  registrationDate: '2025-01-01T10:00:00.000Z',
  securityQuestion: 'पसंदीदा शहर या स्कूल का नाम',
  securityAnswer: 'delhi',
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

function generateUsernameFromUser(users: UserRecord[], name: string, memberId: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 12) || 'member';
  const suffix = memberId.toLowerCase().slice(-4);
  let candidate = `${base}_${suffix}`;
  let idx = 1;
  while (users.some((u) => (u.username || '').toLowerCase() === candidate)) {
    candidate = `${base}_${suffix}${idx++}`;
  }
  return candidate;
}

function writeResponsesVault(responses: FormResponseRecord[]): void {
  try {
    const respDir = path.resolve(VAULTS_ROOT, '_responses');
    if (!fs.existsSync(respDir)) {
      fs.mkdirSync(respDir, { recursive: true });
    }
    const vaultFile = path.resolve(respDir, 'responses.json');
    const tmpFile = `${vaultFile}.tmp`;
    // Store lightweight metadata + screenshot flag plus full copy without blocking crashes
    fs.writeFileSync(tmpFile, JSON.stringify(responses, null, 2), 'utf-8');
    fs.renameSync(tmpFile, vaultFile);
  } catch (err) {
    console.error('Error writing form responses vault:', err);
  }
}

function generateResponseId(responses: FormResponseRecord[], dateIso?: string): string {
  const d = dateIso ? new Date(dateIso) : new Date();
  const safeD = Number.isNaN(d.getTime()) ? new Date() : d;
  const stamp = `${safeD.getUTCFullYear()}${String(safeD.getUTCMonth() + 1).padStart(2, '0')}${String(safeD.getUTCDate()).padStart(2, '0')}`;
  const prefix = `RES-${stamp}-`;
  let seq = responses.length + 1;
  let candidate = `${prefix}${String(seq).padStart(4, '0')}`;
  while (responses.some((r) => r.responseId === candidate)) {
    seq++;
    candidate = `${prefix}${String(seq).padStart(4, '0')}`;
  }
  return candidate;
}

function backfillMissingResponses(db: DatabaseSchema): boolean {
  let changed = false;
  if (!Array.isArray(db.formResponses)) {
    db.formResponses = [];
    changed = true;
  }
  // Recover from dedicated _responses vault file if server-data.json missed any
  try {
    const vaultFile = path.resolve(VAULTS_ROOT, '_responses', 'responses.json');
    if (fs.existsSync(vaultFile)) {
      const vaultList = JSON.parse(fs.readFileSync(vaultFile, 'utf-8'));
      if (Array.isArray(vaultList)) {
        const knownIds = new Set(db.formResponses.map((r) => r.responseId));
        for (const item of vaultList) {
          if (item && item.responseId && !knownIds.has(item.responseId)) {
            db.formResponses.push(item);
            knownIds.add(item.responseId);
            changed = true;
          }
        }
      }
    }
  } catch {
    // ignore malformed vault file
  }

  const coveredMembers = new Set(
    db.formResponses
      .filter((r) => r.submissionType === 'registration' || r.submissionType === 'sponsor_join' || r.submissionType === 'cloud_sync')
      .map((r) => String(r.memberId || '').toUpperCase())
  );

  for (const u of db.users) {
    const upperId = u.memberId.toUpperCase();
    if (!coveredMembers.has(upperId)) {
      const respId = u.responseId || generateResponseId(db.formResponses, u.registrationDate);
      u.responseId = respId;
      const dev = u.activeDevices?.[0];
      db.formResponses.push({
        responseId: respId,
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
        paymentScreenshot: u.paymentScreenshot || undefined,
        verificationStatus: u.verificationStatus,
        rejectionReason: u.rejectionReason,
        deviceSummary: dev ? `${dev.deviceName || dev.os || 'Device'} · ${dev.browser || 'Web'}` : 'Web Browser',
        seenByAdmin: upperId === 'EMO10ADMIN01' || u.verificationStatus !== 'pending',
        seenAt: u.verificationStatus !== 'pending' ? u.statusUpdatedAt || u.registrationDate : undefined,
      });
      coveredMembers.add(upperId);
      changed = true;
    } else if (!u.responseId) {
      const match = db.formResponses.find((r) => r.memberId.toUpperCase() === upperId);
      if (match) {
        u.responseId = match.responseId;
        changed = true;
      }
    }
  }

  if (changed) {
    db.formResponses.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  }
  return changed;
}

function createFormResponse(
  db: DatabaseSchema,
  user: UserRecord,
  options: {
    submissionType: FormResponseRecord['submissionType'];
    deviceInfo?: Partial<DeviceSession>;
    sourceHost?: string;
    submittedAt?: string;
    seenByAdmin?: boolean;
  }
): FormResponseRecord {
  if (!Array.isArray(db.formResponses)) db.formResponses = [];
  const submittedAt = options.submittedAt || new Date().toISOString();
  const responseId = generateResponseId(db.formResponses, submittedAt);
  const dev = options.deviceInfo || user.activeDevices?.[0];
  const deviceSummary = dev
    ? `${dev.deviceName || dev.os || 'Device'} · ${dev.browser || 'Web'}`
    : 'Web Browser';

  const record: FormResponseRecord = {
    responseId,
    memberId: user.memberId,
    submissionType: options.submissionType,
    submittedAt,
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    sponsorId: user.sponsorId,
    sponsorName: user.sponsorName,
    planId: user.planId,
    planName: user.planName,
    planAmount: user.planAmount,
    paymentAddress: user.paymentAddress,
    accountHolderType: user.accountHolderType || 'self',
    utrNumber: user.utrNumber,
    hasScreenshot: Boolean(user.paymentScreenshot),
    paymentScreenshot: user.paymentScreenshot || undefined,
    verificationStatus: user.verificationStatus,
    rejectionReason: user.rejectionReason,
    deviceSummary,
    sourceHost: options.sourceHost || '',
    seenByAdmin: Boolean(options.seenByAdmin),
  };

  if (options.submissionType === 'registration' || options.submissionType === 'sponsor_join' || !user.responseId) {
    user.responseId = responseId;
  }
  db.formResponses.unshift(record);
  return record;
}

function getAlertChannelConfig() {
  const telegramToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const telegramChatId = String(process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
  const webhookUrl = String(process.env.ADMIN_ALERT_WEBHOOK_URL || '').trim();
  const isSafeWebhook =
    webhookUrl.startsWith('https://') ||
    webhookUrl.startsWith('http://localhost:') ||
    webhookUrl.startsWith('http://127.0.0.1:');
  return {
    telegramConfigured: Boolean(telegramToken && telegramChatId),
    webhookConfigured: Boolean(webhookUrl && isSafeWebhook),
    telegramToken,
    telegramChatId,
    webhookUrl: isSafeWebhook ? webhookUrl : '',
  };
}

async function dispatchExternalAdminAlert(record: FormResponseRecord): Promise<{
  telegramSent: boolean;
  webhookSent: boolean;
}> {
  const cfg = getAlertChannelConfig();
  let telegramSent = false;
  let webhookSent = false;

  const typeLabel =
    record.submissionType === 'payment_utr'
      ? 'Payment UTR / Proof Updated'
      : record.submissionType === 'sponsor_join'
      ? 'Sponsor Added New Member'
      : record.submissionType === 'cloud_sync'
      ? 'Synced Form Response'
      : 'New Registration Form Response';

  const summaryText = [
    `🔔 EmoneyO — ${typeLabel}`,
    `Response ID: ${record.responseId}`,
    `Member ID: ${record.memberId}`,
    `Name: ${record.name}`,
    `Phone: ${record.phone}`,
    `Email: ${record.email}`,
    `Plan: ${record.planName} (₹${record.planAmount})`,
    `Sponsor: ${record.sponsorId} (${record.sponsorName})`,
    `Payment UPI: ${record.paymentAddress}`,
    record.utrNumber ? `UTR: ${record.utrNumber}` : null,
    `Screenshot: ${record.hasScreenshot ? 'Attached ✅' : 'Missing ❌'}`,
    `Device: ${record.deviceSummary || 'Web'}`,
    `Time: ${new Date(record.submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
  ]
    .filter(Boolean)
    .join('\n');

  if (cfg.telegramConfigured) {
    try {
      const resp = await fetch(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cfg.telegramChatId,
          text: summaryText,
        }),
        signal: AbortSignal.timeout(8000),
      });
      telegramSent = resp.ok;
    } catch {
      telegramSent = false;
    }
  }

  if (cfg.webhookConfigured) {
    try {
      const resp = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'emoneyo_form_response',
          text: summaryText,
          content: summaryText,
          response: {
            ...record,
            paymentScreenshot: undefined, // keep webhook payloads fast & compact
          },
        }),
        signal: AbortSignal.timeout(8000),
      });
      webhookSent = resp.ok;
    } catch {
      webhookSent = false;
    }
  }

  return { telegramSent, webhookSent };
}

function readDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      if (fs.existsSync(DATA_BACKUP_FILE)) {
        try {
          fs.copyFileSync(DATA_BACKUP_FILE, DATA_FILE);
        } catch {
          // continue to fresh init + vault rehydration below
        }
      }
    }
    if (!fs.existsSync(DATA_FILE)) {
      const initData: DatabaseSchema = {
        users: [defaultAdminUser],
        formResponses: [],
        messages: [],
        directMessages: [],
        groups: [],
        groupMessages: [],
        socialPosts: [],
        contactInquiries: [],
        auditLogs: [],
        settings: defaultSettings,
      };
      rehydrateMissingUsersFromVaults(initData.users);
      backfillMissingResponses(initData);
      writeDb(initData);
      writeResponsesVault(initData.formResponses);
      return initData;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch (parseErr) {
      if (fs.existsSync(DATA_BACKUP_FILE)) {
        parsed = JSON.parse(fs.readFileSync(DATA_BACKUP_FILE, 'utf-8'));
      } else {
        throw parseErr;
      }
    }
    if (!parsed.settings) {
      parsed.settings = defaultSettings;
    } else {
      if (!parsed.settings.leaderProfiles) {
        parsed.settings.leaderProfiles = defaultSettings.leaderProfiles;
      }
      if (!Array.isArray(parsed.settings.homeSliderPhotos)) {
        parsed.settings.homeSliderPhotos = [];
      }
    }
    if (!Array.isArray(parsed.users) || parsed.users.length === 0) parsed.users = [defaultAdminUser];
    if (!Array.isArray(parsed.formResponses)) parsed.formResponses = [];
    if (!Array.isArray(parsed.messages)) parsed.messages = [];
    if (!Array.isArray(parsed.directMessages)) parsed.directMessages = [];
    if (!Array.isArray(parsed.groups)) parsed.groups = [];
    if (!Array.isArray(parsed.groupMessages)) parsed.groupMessages = [];
    if (!Array.isArray(parsed.socialPosts)) parsed.socialPosts = [];
    if (!Array.isArray(parsed.contactInquiries)) parsed.contactInquiries = [];
    if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = [];

    // Ensure every user has social defaults & username
    let mutated = false;
    parsed.users.forEach((u: UserRecord) => {
      if (!u.username) {
        u.username = generateUsernameFromUser(parsed.users, u.name, u.memberId);
        mutated = true;
      }
      if (!Array.isArray(u.friends)) u.friends = [];
      if (!Array.isArray(u.friendRequestsSent)) u.friendRequestsSent = [];
      if (!Array.isArray(u.friendRequestsReceived)) u.friendRequestsReceived = [];
      if (typeof u.profileViewsCount !== 'number') u.profileViewsCount = 0;
      if (!Array.isArray(u.profileViewers)) u.profileViewers = [];
      if (u.password && !isHashedPassword(u.password)) {
        u.password = hashPassword(u.password);
        writeSeparatedMemberVaults(u);
        mutated = true;
      }
    });
    if (parsed.settings?.adminPassword && !isHashedPassword(parsed.settings.adminPassword)) {
      parsed.settings.adminPassword = hashPassword(parsed.settings.adminPassword);
      mutated = true;
    }
    if (rehydrateMissingUsersFromVaults(parsed.users)) {
      mutated = true;
    }
    if (backfillMissingResponses(parsed)) {
      mutated = true;
    }
    if (mutated) {
      writeDb(parsed);
      writeResponsesVault(parsed.formResponses);
    }
    return parsed;
  } catch (err) {
    console.error('Error reading DB, recovering from vaults:', err);
    const recovered: DatabaseSchema = {
      users: [defaultAdminUser],
      formResponses: [],
      messages: [],
      directMessages: [],
      groups: [],
      groupMessages: [],
      socialPosts: [],
      contactInquiries: [],
      auditLogs: [],
      settings: defaultSettings,
    };
    rehydrateMissingUsersFromVaults(recovered.users);
    backfillMissingResponses(recovered);
    return recovered;
  }
}

function appendAuditLog(
  db: DatabaseSchema,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): AuditLogEntry {
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
  const dev = entry.deviceInfo;
  const deviceSummary =
    entry.deviceSummary ||
    (dev
      ? `${dev.deviceName || dev.os || 'Device'} • ${dev.browser || 'Web'} • ${dev.deviceId || 'N/A'}`
      : 'Web Browser');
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
    deviceSummary,
    source: entry.source || 'server',
  };
  db.auditLogs.unshift(fullEntry);
  if (db.auditLogs.length > 1000) {
    db.auditLogs = db.auditLogs.slice(0, 1000);
  }
  return fullEntry;
}

function writeDb(data: DatabaseSchema): void {
  try {
    const serialized = JSON.stringify(data, null, 2);
    if (fs.existsSync(DATA_FILE) && Array.isArray(data.users) && data.users.length > 0) {
      try {
        const backupTmp = `${DATA_BACKUP_FILE}.tmp`;
        fs.copyFileSync(DATA_FILE, backupTmp);
        fs.renameSync(backupTmp, DATA_BACKUP_FILE);
      } catch {
        // non-fatal backup snapshot error
      }
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, serialized, 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Error writing DB:', err);
  }
}

function generateMemberId(users: UserRecord[], name: string, planAmount: number): string {
  const cleanName = name.trim().toUpperCase().replace(/[^A-Z]/g, '');
  const parts = name.trim().split(/\s+/);
  let initials = 'XX';
  if (parts.length >= 2) {
    initials = (parts[0][0] || 'X') + (parts[parts.length - 1][0] || 'X');
  } else if (cleanName.length >= 2) {
    initials = cleanName.slice(0, 2);
  } else if (cleanName.length === 1) {
    initials = cleanName + 'X';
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

function sanitizeUser(u: UserRecord) {
  const {
    password: _,
    securityAnswer: __,
    controlPasswordHash: ___,
    ...safeUser
  } = u;
  return {
    ...safeUser,
    canAccessControl: Boolean(u.canAccessControl),
    hasControlPassword: Boolean(u.controlPasswordHash),
  };
}

// Active WebSocket client registry & verified Admin/Control session tokens
interface ConnectedWsClient {
  ws: WebSocket;
  memberId: string;
  sessionId: string;
  deviceId: string;
  role: 'member' | 'admin';
}

interface AdminSessionEntry {
  exp: number;
  role: 'master' | 'delegated';
  actorId: string;
  actorName: string;
}

const wsClients = new Set<ConnectedWsClient>();
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const activeAdminTokens = new Map<string, AdminSessionEntry>();

function issueAdminToken(meta: Omit<AdminSessionEntry, 'exp'>): string {
  const now = Date.now();
  for (const [k, v] of activeAdminTokens.entries()) {
    if (v.exp <= now) activeAdminTokens.delete(k);
  }
  const token = `emo-adm-${crypto.randomBytes(24).toString('hex')}`;
  activeAdminTokens.set(token, {
    exp: now + ADMIN_TOKEN_TTL_MS,
    role: meta.role,
    actorId: meta.actorId,
    actorName: meta.actorName,
  });
  if (activeAdminTokens.size > 50) {
    const first = activeAdminTokens.keys().next().value;
    if (first) activeAdminTokens.delete(first);
  }
  return token;
}

function getAdminSession(token: unknown): AdminSessionEntry | null {
  if (typeof token !== 'string' || !token.trim()) return null;
  const clean = token.trim();
  const entry = activeAdminTokens.get(clean);
  if (!entry) return null;
  if (entry.exp <= Date.now()) {
    activeAdminTokens.delete(clean);
    return null;
  }
  return entry;
}

function revokeDelegatedTokensForMember(memberId: string): void {
  const target = String(memberId || '').trim().toUpperCase();
  for (const [token, entry] of activeAdminTokens.entries()) {
    if (entry.role === 'delegated' && entry.actorId.toUpperCase() === target) {
      activeAdminTokens.delete(token);
    }
  }
}

function isValidAdminToken(token: unknown): boolean {
  return Boolean(getAdminSession(token));
}

function extractAdminToken(req: Request): string {
  const authHeader = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (authHeader) return authHeader;
  const headerToken = String(req.headers['x-admin-token'] || '').trim();
  if (headerToken) return headerToken;
  return String((req.body as any)?.token || '').trim();
}

function requireAdminAuth(req: Request, res: Response, next: () => void) {
  const token = extractAdminToken(req);
  const session = getAdminSession(token);
  if (!session) {
    return res.status(401).json({
      success: false,
      unauthorized: true,
      message: 'कंट्रोल सेशन अमान्य या समाप्त हो गया है। कृपया पुनः लॉगिन करें।',
    });
  }
  (req as any).adminSession = session;
  next();
}

function requireMasterAuth(req: Request, res: Response, next: () => void) {
  const token = extractAdminToken(req);
  const session = getAdminSession(token);
  if (!session) {
    return res.status(401).json({
      success: false,
      unauthorized: true,
      message: 'कंट्रोल सेशन अमान्य या समाप्त हो गया है। कृपया पुनः लॉगिन करें।',
    });
  }
  if (session.role !== 'master') {
    return res.status(403).json({
      success: false,
      forbidden: true,
      message: 'यह कार्रवाई केवल Master Control ID के लिए सुरक्षित है।',
    });
  }
  (req as any).adminSession = session;
  next();
}

function createRateLimiter(opts: { windowMs: number; max: number; message: string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: () => void) => {
    const now = Date.now();
    if (hits.size > 2000) {
      for (const [k, v] of hits.entries()) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const ip = forwarded || req.ip || req.socket.remoteAddress || 'unknown';
    const cur = hits.get(ip);
    if (!cur || cur.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + opts.windowMs });
      return next();
    }
    cur.count += 1;
    if (cur.count > opts.max) {
      const retrySec = Math.max(1, Math.ceil((cur.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        success: false,
        rateLimited: true,
        message: opts.message,
      });
    }
    next();
  };
}

function sendToMemberSockets(
  memberId: string,
  payload: any,
  excludeSessionId?: string
) {
  const targetId = memberId.trim().toUpperCase();
  const data = JSON.stringify(payload);
  wsClients.forEach((client) => {
    if (
      client.role === 'member' &&
      client.memberId.toUpperCase() === targetId &&
      (!excludeSessionId || client.sessionId !== excludeSessionId) &&
      client.ws.readyState === WebSocket.OPEN
    ) {
      try {
        client.ws.send(data);
      } catch {
        // ignore closed sockets
      }
    }
  });
}

function broadcastToAdminSockets(payload: any) {
  const data = JSON.stringify(payload);
  wsClients.forEach((client) => {
    if (client.role === 'admin' && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(data);
      } catch {
        // ignore closed sockets
      }
    }
  });
}

function notifyAdminsOfNewResponse(db: DatabaseSchema, record: FormResponseRecord) {
  const unreadCount = (db.formResponses || []).filter((r) => !r.seenByAdmin).length;
  // Send compact copy (include thumbnail/screenshot flag; admin panel fetches full proof on demand or already has it)
  broadcastToAdminSockets({
    type: 'new_form_response',
    response: record,
    unreadCount,
    totalResponses: db.formResponses.length,
    totalUsers: db.users.length,
  });

  // Fire optional external Telegram/Webhook notification asynchronously without slowing user response
  dispatchExternalAdminAlert(record)
    .then(({ telegramSent, webhookSent }) => {
      if (!telegramSent && !webhookSent) return;
      const latestDb = readDb();
      const target = (latestDb.formResponses || []).find((r) => r.responseId === record.responseId);
      if (target) {
        target.alertSentTelegram = telegramSent;
        target.alertSentWebhook = webhookSent;
        writeDb(latestDb);
        writeResponsesVault(latestDb.formResponses);
      }
    })
    .catch(() => {});
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let clientMeta: ConnectedWsClient | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'auth' && msg.memberId && msg.sessionId) {
          const cleanId = String(msg.memberId).trim().toUpperCase();
          const db = readDb();
          const user = db.users.find((u) => u.memberId.toUpperCase() === cleanId);

          if (user && user.activeSessionId && user.activeSessionId !== msg.sessionId) {
            ws.send(
              JSON.stringify({
                type: 'force_logout',
                reason: 'new_device_login',
                message: FORCE_LOGOUT_WARNING,
              })
            );
            return;
          }

          if (clientMeta) wsClients.delete(clientMeta);
          clientMeta = {
            ws,
            memberId: cleanId,
            sessionId: String(msg.sessionId),
            deviceId: String(msg.deviceId || ''),
            role: 'member',
          };
          wsClients.add(clientMeta);
          ws.send(JSON.stringify({ type: 'auth_ack', ok: true }));
        } else if (msg.type === 'admin_auth' && isValidAdminToken(msg.token)) {
          if (clientMeta) wsClients.delete(clientMeta);
          clientMeta = {
            ws,
            memberId: 'ADMIN',
            sessionId: String(msg.token),
            deviceId: String(msg.deviceId || 'admin-console'),
            role: 'admin',
          };
          wsClients.add(clientMeta);
          const db = readDb();
          const unreadCount = (db.formResponses || []).filter((r) => !r.seenByAdmin).length;
          ws.send(
            JSON.stringify({
              type: 'admin_auth_ack',
              ok: true,
              unreadCount,
              totalResponses: (db.formResponses || []).length,
            })
          );
        } else if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // ignore invalid frames
      }
    });

    ws.on('close', () => {
      if (clientMeta) wsClients.delete(clientMeta);
    });
  });

  const allowedOrigins = new Set<string>([
    'https://emoneyo.github.io',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.APP_URL) {
    try {
      allowedOrigins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  if (process.env.ALLOWED_CORS_ORIGINS) {
    process.env.ALLOWED_CORS_ORIGINS.split(',').forEach((o) => {
      const clean = o.trim();
      if (clean) allowedOrigins.add(clean);
    });
  }

  app.use((req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const isAllowed =
        allowedOrigins.has(origin) ||
        /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.github\.io$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin);
      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Admin-Token, X-Requested-With'
        );
      }
      if (req.method === 'OPTIONS') {
        return res.status(isAllowed ? 204 : 403).end();
      }
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '30mb' }));
  app.use(express.urlencoded({ extended: true, limit: '30mb' }));

  const adminLoginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 12,
    message: 'बहुत अधिक असफल एडमिन लॉगिन प्रयास। कृपया 15 मिनट बाद पुनः प्रयास करें।',
  });
  const memberLoginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'बहुत अधिक लॉगिन प्रयास। कृपया कुछ मिनट बाद पुनः प्रयास करें।',
  });
  const registerLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'बहुत अधिक रजिस्ट्रेशन अनुरोध। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
  });
  const recoveryLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: 'बहुत अधिक रिकवरी प्रयास। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
  });

  // ==================== HEALTH CHECK ====================
  app.get('/api/health', (req: Request, res: Response) => {
    const db = readDb();
    const cfg = getAlertChannelConfig();
    const responses = db.formResponses || [];
    res.json({
      success: true,
      mode: 'live_express_server',
      timestamp: new Date().toISOString(),
      usersCount: db.users.length,
      responsesCount: responses.length,
      unreadResponsesCount: responses.filter((r) => !r.seenByAdmin).length,
      auditLogsCount: (db.auditLogs || []).length,
      telegramConfigured: cfg.telegramConfigured,
      webhookConfigured: cfg.webhookConfigured,
      adminPasswordEnvConfigured: Boolean(process.env.ADMIN_PASSWORD?.trim()),
      masterIdEnvConfigured: Boolean(process.env.CONTROL_MASTER_ID?.trim()),
      host: req.headers.host || '',
    });
  });

  // ==================== SETTINGS & ADMIN LOGIN ====================
  app.get('/api/settings', (_req: Request, res: Response) => {
    const db = readDb();
    const { adminPassword: _, ...safeSettings } = db.settings;
    // Never expose personal or platform email addresses in public settings
    const publicEmail =
      safeSettings.helplineEmail && !safeSettings.helplineEmail.includes('@')
        ? safeSettings.helplineEmail
        : 'In-App Support Desk';
    const founderContact =
      safeSettings.leaderProfiles?.founder?.contact &&
      !safeSettings.leaderProfiles.founder.contact.includes('@')
        ? safeSettings.leaderProfiles.founder.contact
        : 'आधिकारिक इन-ऐप सपोर्ट डेस्क';
    res.json({
      success: true,
      settings: {
        ...safeSettings,
        helplineEmail: publicEmail,
        leaderProfiles: safeSettings.leaderProfiles
          ? {
              ...safeSettings.leaderProfiles,
              founder: {
                ...safeSettings.leaderProfiles.founder,
                contact: founderContact,
              },
            }
          : safeSettings.leaderProfiles,
      },
    });
  });

  app.post('/api/admin/login', adminLoginLimiter, (req: Request, res: Response) => {
    const { controlId, password } = req.body || {};
    const db = readDb();
    const envMasterId = String(process.env.CONTROL_MASTER_ID || '').trim().toUpperCase();
    const envAdminPwd = String(process.env.ADMIN_PASSWORD || '').trim();
    const inputId = typeof controlId === 'string' ? controlId.trim().toUpperCase().replace(/^@/, '') : '';
    const inputPwd = typeof password === 'string' ? password.trim() : '';

    if (!inputPwd) {
      return res.status(400).json({
        success: false,
        adminPasswordEnvConfigured: Boolean(envAdminPwd),
        masterIdEnvConfigured: Boolean(envMasterId),
        message: 'कृपया Security Key / Control Password दर्ज करें।',
      });
    }

    // 1. Master Control Login (verified exclusively against server env secrets or hashed DB setting)
    const masterPwdMatch = envAdminPwd
      ? safeStringEqual(inputPwd, envAdminPwd)
      : verifyPassword(inputPwd, db.settings.adminPassword);
    const masterIdMatch = envMasterId
      ? Boolean(inputId) && safeStringEqual(inputId, envMasterId)
      : true;

    if (masterPwdMatch && masterIdMatch) {
      const token = issueAdminToken({
        role: 'master',
        actorId: envMasterId || inputId || 'MASTER',
        actorName: 'Master Controller',
      });
      return res.json({
        success: true,
        token,
        role: 'master',
        actorId: envMasterId || 'MASTER',
        actorName: 'Master Controller',
        adminPasswordEnvConfigured: Boolean(envAdminPwd),
        masterIdEnvConfigured: Boolean(envMasterId),
      });
    }

    // 2. Delegated Per-User Control Login (requires explicit Master grant + per-user scrypt Control Password)
    if (inputId) {
      const member = db.users.find(
        (u) =>
          u.memberId.toUpperCase() === inputId ||
          (u.username && u.username.toUpperCase() === inputId)
      );
      if (
        member &&
        member.canAccessControl === true &&
        !member.isBanned &&
        typeof member.controlPasswordHash === 'string' &&
        member.controlPasswordHash.length > 0 &&
        verifyPassword(inputPwd, member.controlPasswordHash)
      ) {
        const token = issueAdminToken({
          role: 'delegated',
          actorId: member.memberId,
          actorName: member.name,
        });
        return res.json({
          success: true,
          token,
          role: 'delegated',
          actorId: member.memberId,
          actorName: member.name,
          adminPasswordEnvConfigured: Boolean(envAdminPwd),
          masterIdEnvConfigured: Boolean(envMasterId),
        });
      }
    }

    return res.status(401).json({
      success: false,
      adminPasswordEnvConfigured: Boolean(envAdminPwd),
      masterIdEnvConfigured: Boolean(envMasterId),
      message: 'गलत Control ID या Security Key / Password! कृपया सही जानकारी दर्ज करें।',
    });
  });

  app.get('/api/admin/me', requireAdminAuth, (req: Request, res: Response) => {
    const session = (req as any).adminSession as AdminSessionEntry;
    res.json({
      success: true,
      role: session.role,
      actorId: session.actorId,
      actorName: session.actorName,
    });
  });

  // ==================== SPONSOR CHECK ====================
  app.get('/api/sponsor/check/:sponsorId', (req: Request, res: Response) => {
    const { sponsorId } = req.params;
    const db = readDb();
    const trimmed = sponsorId.trim().toUpperCase();

    if (trimmed === 'SYSTEM' || trimmed === 'EMO' || trimmed === 'EMOADMIN' || trimmed === 'EMO10ADMIN01') {
      const admin = db.users.find((u) => u.memberId === 'EMO10ADMIN01');
      return res.json({
        success: true,
        sponsor: {
          memberId: 'EMO10ADMIN01',
          username: admin?.username || 'vikas_admin',
          name: admin?.name || 'EmoneyO Official Head Office',
          status: 'approved',
          planId: 'official',
          planName: 'Platform Official (Head Office)',
          planAmount: admin?.planAmount || 1000,
          profilePic: admin?.profilePic || '',
          avatarFrame: admin?.avatarFrame || 'royal_gold_wings',
          registrationDate: admin?.registrationDate || '2025-01-01T00:00:00.000Z',
        },
      });
    }

    const found = db.users.find(
      (u) =>
        u.memberId.toUpperCase() === trimmed ||
        (u.username && u.username.toUpperCase() === trimmed.replace(/^@/, ''))
    );
    if (!found) {
      return res.status(404).json({
        success: false,
        message: 'यह स्पॉन्सर आईडी मान्य नहीं है। कृपया सही स्पॉन्सर आईडी दर्ज करें या खुद रजिस्टर करके अपना आईडी कार्ड बनाएं।',
      });
    }

    res.json({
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
    });
  });

  // ==================== AUTH: REGISTER & SPONSOR-ASSISTED JOIN ====================
  app.post('/api/auth/register', registerLimiter, (req: Request, res: Response) => {
    try {
      const {
        name,
        email,
        phone,
        password,
        paymentAddress,
        accountHolderType,
        planId,
        sponsorId,
        securityQuestion,
        securityAnswer,
        profilePic,
        personalQrLink,
        avatarFrame,
        paymentScreenshot,
        utrNumber,
        username,
      } = req.body;

      const reqDevice = req.body.deviceInfo || {
        deviceName: req.headers['user-agent']?.slice(0, 60) || 'Web Browser',
        browser: req.headers['user-agent']?.includes('Chrome') ? 'Chrome' : 'Web',
        os: 'Unknown OS',
      };

      if (!name || !email || !phone || !password || !paymentAddress || !planId) {
        const dbErr = readDb();
        appendAuditLog(dbErr, {
          eventType: 'registration',
          status: 'incomplete',
          memberName: name || undefined,
          email: email || undefined,
          phone: phone || undefined,
          reason: 'आवश्यक फ़ील्ड अधूरे छोड़े गए (Missing required fields)',
          deviceInfo: reqDevice,
          source: 'server',
        });
        writeDb(dbErr);
        return res.status(400).json({ success: false, message: 'कृपया सभी आवश्यक फ़ील्ड भरें।' });
      }

      if (!paymentScreenshot) {
        const dbErr = readDb();
        appendAuditLog(dbErr, {
          eventType: 'registration',
          status: 'incomplete',
          memberName: name,
          email,
          phone,
          reason: 'पेमेंट स्क्रीनशॉट अपलोड नहीं किया गया',
          deviceInfo: reqDevice,
          source: 'server',
        });
        writeDb(dbErr);
        return res.status(400).json({
          success: false,
          message: 'पेमेंट स्क्रीनशॉट अपलोड करना अनिवार्य है। बिना स्क्रीनशॉट रजिस्ट्रेशन अधूरा है।',
        });
      }

      const db = readDb();
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedPhone = normalizePhone(phone);

      if (!isValidTenDigitPhone(normalizedPhone)) {
        return res.status(400).json({
          success: false,
          message: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।',
        });
      }

      const existingEmailUser = db.users.find((u) => u.email.trim().toLowerCase() === normalizedEmail);
      if (existingEmailUser) {
        appendAuditLog(db, {
          eventType: 'registration',
          status: 'failed',
          memberName: name.trim(),
          email: normalizedEmail,
          phone: normalizedPhone,
          reason: existingEmailUser.isBanned
            ? 'बैन किए गए ईमेल से पुनः रजिस्ट्रेशन प्रयास अवरुद्ध'
            : 'डुप्लिकेट ईमेल: यह ईमेल पहले से रजिस्टर्ड है',
          deviceInfo: reqDevice,
          source: 'server',
        });
        writeDb(db);
        return res.status(existingEmailUser.isBanned ? 403 : 400).json({
          success: false,
          message: existingEmailUser.isBanned
            ? 'यह ईमेल नियम उल्लंघन के कारण निलंबित (Banned) है। सहायता के लिए हेल्प डेस्क से संपर्क करें।'
            : 'यह ईमेल पहले से रजिस्टर्ड है। कृपया दूसरा ईमेल उपयोग करें या लॉगिन करें।',
        });
      }

      const existingPhoneUser = db.users.find((u) => normalizePhone(u.phone) === normalizedPhone);
      if (existingPhoneUser) {
        appendAuditLog(db, {
          eventType: 'registration',
          status: 'failed',
          memberName: name.trim(),
          email: normalizedEmail,
          phone: normalizedPhone,
          reason: existingPhoneUser.isBanned
            ? 'बैन किए गए मोबाइल नंबर से पुनः रजिस्ट्रेशन प्रयास अवरुद्ध'
            : 'डुप्लिकेट मोबाइल नंबर: यह नंबर पहले से रजिस्टर्ड है',
          deviceInfo: reqDevice,
          source: 'server',
        });
        writeDb(db);
        return res.status(existingPhoneUser.isBanned ? 403 : 400).json({
          success: false,
          message: existingPhoneUser.isBanned
            ? 'यह मोबाइल नंबर नियम उल्लंघन के कारण निलंबित (Banned) है। सहायता के लिए हेल्प डेस्क से संपर्क करें।'
            : 'यह मोबाइल नंबर पहले से रजिस्टर्ड है! एक नंबर से केवल एक बार रजिस्ट्रेशन मान्य है। कृपया अपनी पुरानी आईडी से लॉगिन करें।',
        });
      }

      let cleanUsername = '';
      if (username && String(username).trim()) {
        cleanUsername = String(username)
          .trim()
          .toLowerCase()
          .replace(/^@/, '')
          .replace(/[^a-z0-9_]/g, '');
        if (cleanUsername.length < 3) {
          return res.status(400).json({ success: false, message: 'यूजरनेम कम से कम 3 अक्षरों का होना चाहिए (केवल a-z, 0-9, _)' });
        }
        if (db.users.some((u) => (u.username || '').toLowerCase() === cleanUsername)) {
          return res.status(400).json({ success: false, message: `यूजरनेम @${cleanUsername} पहले से किसी अन्य सदस्य द्वारा उपयोग में है।` });
        }
      }

      let resolvedSponsorId = 'EMO10ADMIN01';
      let resolvedSponsorName = 'EmoneyO Official Head Office';
      if (sponsorId) {
        const trimmedSponsor = sponsorId.trim().toUpperCase();
        if (trimmedSponsor !== 'SYSTEM' && trimmedSponsor !== 'EMO' && trimmedSponsor !== 'EMOADMIN') {
          const sponsorUser = db.users.find((u) => u.memberId.toUpperCase() === trimmedSponsor);
          if (sponsorUser) {
            resolvedSponsorId = sponsorUser.memberId;
            resolvedSponsorName = sponsorUser.name;
          }
        }
      }

      const plan = db.settings.services.find((s) => s.id === planId) || db.settings.services[0];
      const memberId = generateMemberId(db.users, name, plan.price);
      const assignedUsername = cleanUsername || generateUsernameFromUser(db.users, name, memberId);
      const sessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const newUser: UserRecord = {
        memberId,
        username: assignedUsername,
        name: name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        password: hashPassword(password.trim()),
        bio: `EmoneyO सदस्य • IOIS CHAT & HELP पर सक्रिय`,
        coverTheme: 'from-blue-700 via-indigo-700 to-purple-800',
        paymentAddress: paymentAddress.trim(),
        accountHolderType: accountHolderType || 'self',
        planId: plan.id,
        planName: plan.title,
        planAmount: plan.price,
        sponsorId: resolvedSponsorId,
        sponsorName: resolvedSponsorName,
        profilePic: profilePic || '',
        personalQrLink: personalQrLink || '',
        avatarFrame: avatarFrame || 'rainbow_vortex',
        privacySettings: {
          hidePhone: false,
          hidePayment: false,
          hideEmail: false,
          hideSponsor: false,
        },
        activeSessionId: sessionId,
        mustUpdatePassword: false,
        registeredBySponsor: false,
        friends: [],
        friendRequestsSent: [],
        friendRequestsReceived: [],
        profileViewsCount: 0,
        profileViewers: [],
        activeDevices: [
          req.body.deviceInfo || {
            deviceId: `dev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            deviceName: 'Primary Mobile Device',
            deviceType: 'mobile',
            browser: 'Chrome Mobile',
            os: 'Android / iOS',
            lastActive: new Date().toISOString(),
            isCurrent: true,
          },
        ],
        paymentScreenshot,
        utrNumber: utrNumber ? String(utrNumber).trim().toUpperCase() : undefined,
        paymentSubmittedAt: paymentScreenshot || utrNumber ? new Date().toISOString() : undefined,
        verificationStatus: 'pending',
        canShareReferral: false,
        registrationDate: new Date().toISOString(),
        securityQuestion: securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
        securityAnswer: (securityAnswer || '').trim().toLowerCase(),
        editHistory: [],
        originalRegistration: {
          name: name.trim(),
          email: normalizedEmail,
          phone: normalizedPhone,
          paymentAddress: paymentAddress.trim(),
          planId: plan.id,
          sponsorId: resolvedSponsorId,
          date: new Date().toISOString(),
        },
      };

      db.users.push(newUser);
      db.messages.push({
        id: `msg-${Date.now()}`,
        memberId: newUser.memberId,
        sender: 'admin',
        text: `नमस्ते ${newUser.name}! EmoneyO एवं IOIS CHAT & HELP में आपका स्वागत है। आपका मेंबर आईडी: ${newUser.memberId} (@${newUser.username}) है। एडमिन वेरिफिकेशन के बाद आपका रेफरल लिंक एक्टिवेट हो जाएगा। सुरक्षा चेतावनी: कभी भी अपना पासवर्ड, OTP या PIN किसी के साथ साझा न करें।`,
        timestamp: new Date().toISOString(),
        read: false,
      });

      appendAuditLog(db, {
        eventType: 'registration',
        status: 'success',
        memberId: newUser.memberId,
        memberName: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        reason: `नया रजिस्ट्रेशन (${newUser.planName}) सफलतापूर्वक सेव`,
        deviceInfo: newUser.activeDevices?.[0],
        source: 'server',
      });

      const responseRecord = createFormResponse(db, newUser, {
        submissionType: 'registration',
        deviceInfo: newUser.activeDevices?.[0],
        sourceHost: String(req.headers.origin || req.headers.host || ''),
        submittedAt: newUser.registrationDate,
      });

      writeDb(db);
      writeSeparatedMemberVaults(newUser);
      writeResponsesVault(db.formResponses);
      notifyAdminsOfNewResponse(db, responseRecord);

      res.json({
        success: true,
        message: 'रजिस्ट्रेशन सफलतापूर्वक पूरा हुआ!',
        sessionId,
        responseId: responseRecord.responseId,
        deliveryStatus: 'server_synced',
        user: sanitizeUser(newUser),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'रजिस्ट्रेशन में त्रुटि आई: ' + err.message });
    }
  });

  // Logged-in Sponsor registers a new member under themselves WITHOUT switching their own session!
  // New member gets mustUpdatePassword: true so on their first login they MUST change password, keeping sponsor locked out.
  app.post('/api/sponsor/join-member', registerLimiter, (req: Request, res: Response) => {
    try {
      const {
        sponsorId,
        sponsorMemberId,
        name,
        email,
        phone,
        tempPassword,
        password,
        paymentAddress,
        accountHolderType,
        planId,
        securityQuestion,
        securityAnswer,
        profilePic,
        avatarFrame,
        paymentScreenshot,
        utrNumber,
      } = req.body;

      const resolvedSponsorInput = sponsorId || sponsorMemberId;
      const resolvedTempPwd = tempPassword || password;

      if (!resolvedSponsorInput || !name || !email || !phone || !resolvedTempPwd || !paymentAddress || !planId) {
        return res.status(400).json({ success: false, message: 'कृपया सभी आवश्यक फ़ील्ड भरें।' });
      }

      const db = readDb();
      const sponsorUser = db.users.find((u) => u.memberId.toUpperCase() === String(resolvedSponsorInput).trim().toUpperCase());
      if (!sponsorUser) {
        return res.status(404).json({ success: false, message: 'स्पॉन्सर आईडी अमान्य है।' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const normalizedPhone = normalizePhone(phone);

      if (!isValidTenDigitPhone(normalizedPhone)) {
        return res.status(400).json({ success: false, message: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।' });
      }
      if (db.users.some((u) => u.email.trim().toLowerCase() === normalizedEmail)) {
        return res.status(400).json({ success: false, message: 'यह ईमेल पहले से रजिस्टर्ड है।' });
      }
      if (db.users.some((u) => normalizePhone(u.phone) === normalizedPhone)) {
        return res.status(400).json({ success: false, message: 'यह मोबाइल नंबर पहले से रजिस्टर्ड है। एक नंबर से केवल 1 बार रजिस्ट्रेशन मान्य है।' });
      }

      const plan = db.settings.services.find((s) => s.id === planId) || db.settings.services[0];
      const memberId = generateMemberId(db.users, name, plan.price);
      const assignedUsername = generateUsernameFromUser(db.users, name, memberId);

      const newUser: UserRecord = {
        memberId,
        username: assignedUsername,
        name: name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        password: hashPassword(String(resolvedTempPwd).trim()),
        bio: `EmoneyO सदस्य • स्पॉन्सर ${sponsorUser.memberId} द्वारा आमंत्रित`,
        coverTheme: 'from-blue-700 via-indigo-700 to-purple-800',
        paymentAddress: paymentAddress.trim(),
        accountHolderType: accountHolderType || 'self',
        planId: plan.id,
        planName: plan.title,
        planAmount: plan.price,
        sponsorId: sponsorUser.memberId,
        sponsorName: sponsorUser.name,
        profilePic: profilePic || '',
        avatarFrame: avatarFrame || 'rainbow_vortex',
        privacySettings: { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
        mustUpdatePassword: true,
        registeredBySponsor: true,
        friends: [sponsorUser.memberId],
        friendRequestsSent: [],
        friendRequestsReceived: [],
        profileViewsCount: 0,
        profileViewers: [],
        activeDevices: [],
        paymentScreenshot: paymentScreenshot || '',
        utrNumber: utrNumber ? String(utrNumber).trim().toUpperCase() : undefined,
        paymentSubmittedAt: paymentScreenshot || utrNumber ? new Date().toISOString() : undefined,
        verificationStatus: 'pending',
        canShareReferral: false,
        registrationDate: new Date().toISOString(),
        securityQuestion: securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
        securityAnswer: (securityAnswer || 'india').trim().toLowerCase(),
        editHistory: [],
        originalRegistration: {
          name: name.trim(),
          email: normalizedEmail,
          phone: normalizedPhone,
          paymentAddress: paymentAddress.trim(),
          planId: plan.id,
          sponsorId: sponsorUser.memberId,
          date: new Date().toISOString(),
        },
      };

      // Auto-connect sponsor & new member as friends on IOIS CHAT & HELP
      if (!Array.isArray(sponsorUser.friends)) sponsorUser.friends = [];
      if (!sponsorUser.friends.includes(memberId)) {
        sponsorUser.friends.push(memberId);
      }

      db.users.push(newUser);
      db.messages.push({
        id: `msg-${Date.now()}`,
        memberId: newUser.memberId,
        sender: 'admin',
        text: `नमस्ते ${newUser.name}! आपके स्पॉन्सर (${sponsorUser.memberId}) ने आपका अकाउंट बनाया है। सुरक्षा के लिए पहली बार लॉगिन करते ही अपना नया पासवर्ड ज़रूर बदलें ताकि कोई दूसरा (स्पॉन्सर भी नहीं) आपकी आईडी लॉगिन न कर सके!`,
        timestamp: new Date().toISOString(),
        read: false,
      });

      appendAuditLog(db, {
        eventType: 'sponsor_join',
        status: 'success',
        memberId: newUser.memberId,
        memberName: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        reason: `स्पॉन्सर ${sponsorUser.memberId} द्वारा नया मेंबर जोड़ा गया`,
        deviceInfo: req.body.deviceInfo,
        source: 'server',
      });

      const responseRecord = createFormResponse(db, newUser, {
        submissionType: 'sponsor_join',
        deviceInfo: req.body.deviceInfo,
        sourceHost: String(req.headers.origin || req.headers.host || ''),
        submittedAt: newUser.registrationDate,
      });

      writeDb(db);
      writeSeparatedMemberVaults(newUser);
      writeSeparatedMemberVaults(sponsorUser);
      writeResponsesVault(db.formResponses);
      notifyAdminsOfNewResponse(db, responseRecord);

      res.json({
        success: true,
        message: 'नया मेंबर सफलतापूर्वक आपके स्पॉन्सर आईडी के नीचे जुड़ गया!',
        responseId: responseRecord.responseId,
        member: {
          memberId: newUser.memberId,
          responseId: responseRecord.responseId,
          username: newUser.username,
          name: newUser.name,
          planName: newUser.planName,
          planAmount: newUser.planAmount,
          sponsorId: newUser.sponsorId,
          mustUpdatePassword: true,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'मेंबर जोड़ने में त्रुटि: ' + err.message });
    }
  });

  // ==================== LIVE PHONE & EMAIL AVAILABILITY GUARD ====================
  app.get('/api/auth/check-availability', (req: Request, res: Response) => {
    const db = readDb();
    const rawPhone = String(req.query.phone || '').trim();
    const rawEmail = String(req.query.email || '').trim().toLowerCase();
    const excludeMemberId = String(req.query.excludeMemberId || '').trim().toUpperCase();

    const normPhone = normalizePhone(rawPhone);
    const phoneExists = isValidTenDigitPhone(normPhone)
      ? db.users.some(
          (u) =>
            u.memberId.toUpperCase() !== excludeMemberId &&
            normalizePhone(u.phone) === normPhone
        )
      : false;

    const emailExists =
      rawEmail && rawEmail.includes('@')
        ? db.users.some(
            (u) =>
              u.memberId.toUpperCase() !== excludeMemberId &&
              u.email.trim().toLowerCase() === rawEmail
          )
        : false;

    res.json({ success: true, phoneExists, emailExists, hasServer: true });
  });

  // ==================== LOGIN WITH SINGLE-DEVICE FORCE-LOGOUT ====================
  app.post('/api/auth/login', memberLoginLimiter, (req: Request, res: Response) => {
    try {
      const { identifier, password, deviceInfo } = req.body;
      if (!identifier || !password) {
        return res.status(400).json({ success: false, message: 'कृपया यूजर आईडी/ईमेल और पासवर्ड दर्ज करें।' });
      }

      const db = readDb();
      const cleanIdent = identifier.trim().toLowerCase().replace(/^@/, '');
      const cleanPhoneIdent = normalizePhone(identifier);

      const user = db.users.find(
        (u) =>
          u.memberId.toLowerCase() === cleanIdent ||
          (u.username && u.username.toLowerCase() === cleanIdent) ||
          u.email.toLowerCase() === cleanIdent ||
          u.phone === identifier.trim() ||
          (isValidTenDigitPhone(cleanPhoneIdent) && normalizePhone(u.phone) === cleanPhoneIdent)
      );

      if (!user) {
        appendAuditLog(db, {
          eventType: 'login',
          status: 'failed',
          identifier: identifier.trim(),
          reason: 'यूजर सर्वर डेटा में मौजूद नहीं है (User not found)',
          deviceInfo,
          source: 'server',
        });
        writeDb(db);
        return res.status(404).json({ success: false, message: 'यूजर आईडी या पासवर्ड गलत है।' });
      }

      if (!verifyPassword(String(password).trim(), user.password)) {
        appendAuditLog(db, {
          eventType: 'login',
          status: 'failed',
          memberId: user.memberId,
          memberName: user.name,
          identifier: identifier.trim(),
          reason: 'गलत पासवर्ड दर्ज किया गया',
          deviceInfo,
          source: 'server',
        });
        writeDb(db);
        return res.status(401).json({ success: false, message: 'पासवर्ड अमान्य है। कृपया पुनः प्रयास करें।' });
      }
      if (!isHashedPassword(user.password)) {
        user.password = hashPassword(String(password).trim());
      }

      if (user.isBanned) {
        appendAuditLog(db, {
          eventType: 'login',
          status: 'rejected',
          memberId: user.memberId,
          memberName: user.name,
          identifier: identifier.trim(),
          reason: `बैन अकाउंट लॉगिन अवरुद्ध: ${user.banReason || 'नियम उल्लंघन'}`,
          deviceInfo,
          source: 'server',
        });
        writeDb(db);
        return res.status(403).json({
          success: false,
          banned: true,
          message: `आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है।${user.banReason ? ` कारण: ${user.banReason}` : ''}`,
        });
      }

      // Generate authoritative single active sessionId
      const newSessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const previousSessionId = user.activeSessionId;

      const incomingDev: DeviceSession = deviceInfo || {
        deviceId: `dev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        deviceName: 'Mobile Web Browser',
        deviceType: 'mobile',
        browser: 'Chrome Mobile',
        os: 'Android / iOS',
        lastActive: new Date().toISOString(),
        isCurrent: true,
      };

      if (!user.activeDevices) user.activeDevices = [];
      user.activeDevices.forEach((d) => {
        d.isCurrent = d.deviceId === incomingDev.deviceId;
      });
      const devIndex = user.activeDevices.findIndex((d) => d.deviceId === incomingDev.deviceId);
      if (devIndex !== -1) {
        user.activeDevices[devIndex].lastActive = new Date().toISOString();
        user.activeDevices[devIndex].isCurrent = true;
        if (incomingDev.deviceName) user.activeDevices[devIndex].deviceName = incomingDev.deviceName;
      } else {
        user.activeDevices.unshift({ ...incomingDev, lastActive: new Date().toISOString(), isCurrent: true });
        if (user.activeDevices.length > 8) {
          user.activeDevices = user.activeDevices.slice(0, 8);
        }
      }

      user.activeSessionId = newSessionId;

      appendAuditLog(db, {
        eventType: 'login',
        status: user.verificationStatus === 'rejected' ? 'rejected' : 'success',
        memberId: user.memberId,
        memberName: user.name,
        identifier: identifier.trim(),
        email: user.email,
        phone: user.phone,
        reason:
          user.verificationStatus === 'rejected'
            ? `अस्वीकृत सदस्य लॉगिन — कारण: ${user.rejectionReason || 'पेमेंट सत्यापन अस्वीकृत'}`
            : 'सफल लॉगिन',
        deviceInfo: incomingDev,
        source: 'server',
      });

      writeDb(db);
      writeSeparatedMemberVaults(user);

      // Push instant WebSocket Force Logout notification to any OLD active device/session!
      if (previousSessionId && previousSessionId !== newSessionId) {
        sendToMemberSockets(
          user.memberId,
          {
            type: 'force_logout',
            reason: 'new_device_login',
            newDeviceName: incomingDev.deviceName,
            timestamp: new Date().toISOString(),
            message: FORCE_LOGOUT_WARNING,
          },
          newSessionId
        );
      }

      res.json({
        success: true,
        message: 'लॉगिन सफल रहा!',
        sessionId: newSessionId,
        user: sanitizeUser(user),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'लॉगिन में त्रुटि: ' + err.message });
    }
  });

  // Authoritative Session Validation Polling Backup
  app.post('/api/auth/session/validate', (req: Request, res: Response) => {
    const { memberId, sessionId } = req.body;
    if (!memberId) return res.status(400).json({ valid: false });
    const db = readDb();
    const user = db.users.find((u) => u.memberId.toUpperCase() === String(memberId).trim().toUpperCase());
    if (!user) return res.json({ valid: false, reason: 'not_found' });

    if (user.isBanned) {
      return res.json({
        valid: false,
        reason: 'account_banned',
        message: `आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है।${user.banReason ? ` कारण: ${user.banReason}` : ''}`,
      });
    }

    if (user.activeSessionId && sessionId && user.activeSessionId !== sessionId) {
      return res.json({
        valid: false,
        reason: 'new_device_login',
        message: FORCE_LOGOUT_WARNING,
      });
    }

    res.json({ valid: true, user: sanitizeUser(user) });
  });

  // Clean Logout (clears activeSessionId on server so user can cleanly re-login on any device)
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    try {
      const { memberId, deviceId, sessionId } = req.body || {};
      if (!memberId) return res.json({ success: true });
      const db = readDb();
      const user = db.users.find((u) => u.memberId.toUpperCase() === String(memberId).trim().toUpperCase());
      if (user) {
        if (!sessionId || !user.activeSessionId || user.activeSessionId === sessionId) {
          user.activeSessionId = '';
        }
        if (deviceId && Array.isArray(user.activeDevices)) {
          user.activeDevices.forEach((d) => {
            if (d.deviceId === deviceId) d.isCurrent = false;
          });
        }
        appendAuditLog(db, {
          eventType: 'login',
          status: 'success',
          memberId: user.memberId,
          memberName: user.name,
          reason: 'यूजर ने सेशन से सुरक्षित लॉगआउट किया',
          source: 'server',
        });
        writeDb(db);
        writeSeparatedMemberVaults(user);
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // Mandatory First-Login Password Update (for Sponsor-Joined Members)
  app.post('/api/auth/force-update-password', (req: Request, res: Response) => {
    try {
      const { memberId, newPassword, securityAnswer } = req.body;
      if (!memberId || !newPassword || String(newPassword).trim().length < 6) {
        return res.status(400).json({ success: false, message: 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' });
      }
      const db = readDb();
      const user = db.users.find((u) => u.memberId.toUpperCase() === String(memberId).trim().toUpperCase());
      if (!user) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

      user.password = hashPassword(String(newPassword).trim());
      if (securityAnswer && String(securityAnswer).trim()) {
        user.securityAnswer = String(securityAnswer).trim().toLowerCase();
      }
      user.mustUpdatePassword = false;
      const rotatedSessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      user.activeSessionId = rotatedSessionId;
      user.editHistory = user.editHistory || [];
      user.editHistory.push({
        timestamp: new Date().toISOString(),
        field: 'password',
        oldValue: 'Temp Sponsor Password',
        newValue: 'Private Member Password Updated',
      });
      writeDb(db);
      writeSeparatedMemberVaults(user);

      res.json({
        success: true,
        message: 'आपका निजी पासवर्ड सफलतापूर्वक सुरक्षित सेट हो गया! अब केवल आप ही अपनी आईडी खोल सकते हैं।',
        sessionId: rotatedSessionId,
        user: sanitizeUser(user),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/user/devices/revoke', (req: Request, res: Response) => {
    try {
      const { memberId, deviceId, revokeAllOthers } = req.body;
      if (!memberId) return res.status(400).json({ success: false, message: 'मेंबर आईडी आवश्यक है।' });
      const db = readDb();
      const user = db.users.find((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (!user) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

      if (revokeAllOthers && deviceId) {
        user.activeDevices = (user.activeDevices || []).filter((d) => d.deviceId === deviceId);
      } else if (deviceId) {
        user.activeDevices = (user.activeDevices || []).filter((d) => d.deviceId !== deviceId);
      }

      const newSessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const prevSession = user.activeSessionId;
      user.activeSessionId = newSessionId;
      writeDb(db);
      writeSeparatedMemberVaults(user);

      if (prevSession) {
        sendToMemberSockets(user.memberId, {
          type: 'force_logout',
          reason: 'revoked_by_owner',
          message: FORCE_LOGOUT_WARNING,
        });
      }

      res.json({
        success: true,
        message: 'डिवाइस सेशन सफलतापूर्वक समाप्त किया गया।',
        sessionId: newSessionId,
        activeDevices: user.activeDevices,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'डिवाइस प्रबंधन में त्रुटि: ' + err.message });
    }
  });

  // ==================== ID & PASSWORD RECOVERY ====================
  app.post('/api/auth/recover', recoveryLimiter, (req: Request, res: Response) => {
    try {
      const { identifier, securityAnswer } = req.body || {};
      if (!identifier || !securityAnswer) {
        return res.status(400).json({ success: false, message: 'कृपया यूजर आईडी/मोबाइल/ईमेल और सुरक्षा उत्तर दर्ज करें।' });
      }
      const db = readDb();
      const cleanIdent = String(identifier).trim().toLowerCase().replace(/^@/, '');
      const cleanPhoneIdent = normalizePhone(identifier);
      const user = db.users.find(
        (u) =>
          u.memberId.toLowerCase() === cleanIdent ||
          (u.username && u.username.toLowerCase() === cleanIdent) ||
          u.email.trim().toLowerCase() === cleanIdent ||
          u.phone.trim() === String(identifier).trim() ||
          (isValidTenDigitPhone(cleanPhoneIdent) && normalizePhone(u.phone) === cleanPhoneIdent)
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'इस जानकारी से कोई अकाउंट नहीं मिला।' });
      }
      if ((user.securityAnswer || 'delhi').trim().toLowerCase() !== String(securityAnswer).trim().toLowerCase()) {
        return res.status(400).json({ success: false, message: 'सुरक्षा उत्तर मेल नहीं खाया। कृपया सही उत्तर दर्ज करें।' });
      }
      return res.json({
        success: true,
        message: 'अकाउंट सत्यापन सफल!',
        recoveredInfo: {
          memberId: user.memberId,
          username: user.username,
          name: user.name,
          email: user.email,
          registrationDate: user.registrationDate,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: 'अकाउंट रिकवरी में त्रुटि: ' + err.message });
    }
  });

  app.post('/api/auth/recover-id', recoveryLimiter, (req: Request, res: Response) => {
    try {
      const { phone, email, securityAnswer } = req.body;
      if (!phone || !email || !securityAnswer) {
        return res.status(400).json({ success: false, message: 'कृपया रजिस्टर्ड मोबाइल नंबर, ईमेल और सुरक्षा उत्तर दर्ज करें।' });
      }
      const db = readDb();
      const normInputPhone = normalizePhone(phone);
      const user = db.users.find(
        (u) => normalizePhone(u.phone) === normInputPhone && u.email.trim().toLowerCase() === email.trim().toLowerCase()
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'इस मोबाइल नंबर और ईमेल से कोई पंजीकृत सदस्य नहीं मिला।' });
      }
      if ((user.securityAnswer || 'delhi').trim().toLowerCase() !== securityAnswer.trim().toLowerCase()) {
        return res.status(400).json({ success: false, message: 'सुरक्षा प्रश्न का उत्तर मेल नहीं खाया।' });
      }
      res.json({
        success: true,
        message: 'मेंबर आईडी सफलतापूर्वक मिल गई!',
        memberId: user.memberId,
        username: user.username,
        name: user.name,
        email: user.email,
        phone: user.phone,
        joiningDate: user.registrationDate,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'आईडी रिकवरी में त्रुटि: ' + err.message });
    }
  });

  app.post('/api/auth/reset-password', recoveryLimiter, (req: Request, res: Response) => {
    try {
      const { mode, identifier, securityAnswer, phone, email, joiningDate, newPassword } = req.body;
      if (!newPassword || newPassword.trim().length < 6) {
        return res.status(400).json({ success: false, message: 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' });
      }
      const db = readDb();

      if (mode === 'joining_date') {
        if (!phone || !email || !joiningDate) {
          return res.status(400).json({ success: false, message: 'कृपया मोबाइल नंबर, ईमेल और जॉइनिंग तारीख दर्ज करें।' });
        }
        const normInputPhone = normalizePhone(phone);
        const user = db.users.find(
          (u) => normalizePhone(u.phone) === normInputPhone && u.email.trim().toLowerCase() === email.trim().toLowerCase()
        );
        if (!user) return res.status(404).json({ success: false, message: 'कोई अकाउंट नहीं मिला।' });

        const userDateStr = (user.registrationDate || '').slice(0, 10);
        const inputDateStr = joiningDate.trim().replace(/\//g, '-');
        let matched = userDateStr === inputDateStr;
        if (!matched) {
          const parts = inputDateStr.split('-');
          if (parts.length === 3) {
            matched = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}` === userDateStr;
          }
        }
        if (!matched) return res.status(400).json({ success: false, message: 'जॉइनिंग तारीख मेल नहीं खाई।' });

        user.password = hashPassword(newPassword.trim());
        user.mustUpdatePassword = false;
        user.activeSessionId = `sess-${Date.now()}`;
        writeDb(db);
        writeSeparatedMemberVaults(user);
        return res.json({ success: true, message: 'नया पासवर्ड सफलतापूर्वक सेट हो गया है!', memberId: user.memberId });
      } else {
        if (!identifier || !securityAnswer) {
          return res.status(400).json({ success: false, message: 'कृपया यूजर आईडी और सुरक्षा उत्तर दर्ज करें।' });
        }
        const cleanIdent = identifier.trim().toLowerCase().replace(/^@/, '');
        const cleanPhoneIdent = normalizePhone(identifier);
        const user = db.users.find(
          (u) =>
            u.memberId.toLowerCase() === cleanIdent ||
            (u.username && u.username.toLowerCase() === cleanIdent) ||
            u.email.toLowerCase() === cleanIdent ||
            u.phone.trim() === identifier.trim() ||
            (isValidTenDigitPhone(cleanPhoneIdent) && normalizePhone(u.phone) === cleanPhoneIdent)
        );
        if (!user) return res.status(404).json({ success: false, message: 'कोई अकाउंट नहीं मिला।' });

        if ((user.securityAnswer || 'delhi').trim().toLowerCase() !== securityAnswer.trim().toLowerCase()) {
          return res.status(400).json({ success: false, message: 'सुरक्षा उत्तर मेल नहीं खाया।' });
        }
        user.password = hashPassword(newPassword.trim());
        user.mustUpdatePassword = false;
        user.activeSessionId = `sess-${Date.now()}`;
        writeDb(db);
        writeSeparatedMemberVaults(user);
        return res.json({ success: true, message: 'आपका नया पासवर्ड सेट हो गया है!', memberId: user.memberId });
      }
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'पासवर्ड रीसेट में त्रुटि: ' + err.message });
    }
  });

  // ==================== USER PROFILE & USERNAME ====================
  app.get('/api/user/profile/:memberId', (req: Request, res: Response) => {
    const { memberId } = req.params;
    const db = readDb();
    const user = db.users.find((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
    if (!user) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });
    res.json({ success: true, user: sanitizeUser(user) });
  });

  app.post('/api/user/username', (req: Request, res: Response) => {
    try {
      const { memberId, username } = req.body;
      if (!memberId || !username) {
        return res.status(400).json({ success: false, message: 'यूजरनेम आवश्यक है।' });
      }
      const clean = String(username).trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '');
      if (clean.length < 3 || clean.length > 24) {
        return res.status(400).json({ success: false, message: 'यूजरनेम 3 से 24 अक्षरों का (केवल a-z, 0-9, _) होना चाहिए।' });
      }
      const db = readDb();
      const idx = db.users.findIndex((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (idx === -1) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

      const taken = db.users.some(
        (u) => u.memberId.toUpperCase() !== memberId.trim().toUpperCase() && (u.username || '').toLowerCase() === clean
      );
      if (taken) {
        return res.status(400).json({ success: false, message: `@${clean} पहले से उपयोग में है। कृपया कोई अन्य यूजरनेम चुनें।` });
      }

      const oldU = db.users[idx].username;
      db.users[idx].username = clean;
      db.users[idx].editHistory = db.users[idx].editHistory || [];
      db.users[idx].editHistory.push({
        timestamp: new Date().toISOString(),
        field: 'username',
        oldValue: oldU,
        newValue: clean,
      });
      writeDb(db);
      writeSeparatedMemberVaults(db.users[idx]);
      res.json({ success: true, message: `यूजरनेम @${clean} सफलतापूर्वक सेट हो गया!`, user: sanitizeUser(db.users[idx]) });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.put('/api/user/profile/:memberId', (req: Request, res: Response) => {
    try {
      const { memberId } = req.params;
      const {
        name,
        username,
        bio,
        coverTheme,
        email,
        phone,
        paymentAddress,
        profilePic,
        personalQrLink,
        avatarFrame,
        privacySettings,
        password,
      } = req.body;

      const db = readDb();
      const userIndex = db.users.findIndex((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (userIndex === -1) {
        return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });
      }

      const user = db.users[userIndex];
      const editHistory = user.editHistory || [];
      const recordEdit = (field: string, oldVal: any, newVal: any) => {
        if (newVal !== undefined && newVal !== oldVal) {
          editHistory.push({ timestamp: new Date().toISOString(), field, oldValue: oldVal, newValue: newVal });
        }
      };

      if (username !== undefined) {
        const cleanU = String(username).trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '');
        if (cleanU.length >= 3) {
          const exists = db.users.some(
            (u) => u.memberId !== user.memberId && (u.username || '').toLowerCase() === cleanU
          );
          if (exists) {
            return res.status(400).json({ success: false, message: `@${cleanU} पहले से किसी अन्य सदस्य के पास है।` });
          }
          if (cleanU !== user.username) {
            recordEdit('username', user.username, cleanU);
            user.username = cleanU;
          }
        }
      }

      if (name && name.trim() !== user.name) {
        recordEdit('name', user.name, name.trim());
        user.name = name.trim();
      }
      if (bio !== undefined && bio !== user.bio) {
        user.bio = String(bio).trim();
      }
      if (coverTheme) {
        user.coverTheme = coverTheme;
      }
      if (email && email.trim().toLowerCase() !== user.email) {
        const nextEmail = email.trim().toLowerCase();
        if (db.users.some((u) => u.memberId !== user.memberId && u.email.trim().toLowerCase() === nextEmail)) {
          return res.status(400).json({ success: false, message: 'यह ईमेल पहले से किसी अन्य सदस्य द्वारा उपयोग में है।' });
        }
        recordEdit('email', user.email, nextEmail);
        user.email = nextEmail;
      }
      if (phone && normalizePhone(phone) !== normalizePhone(user.phone)) {
        const nextPhone = normalizePhone(phone);
        if (!isValidTenDigitPhone(nextPhone)) {
          return res.status(400).json({ success: false, message: 'कृपया मान्य 10 अंकों का मोबाइल नंबर दर्ज करें।' });
        }
        if (db.users.some((u) => u.memberId !== user.memberId && normalizePhone(u.phone) === nextPhone)) {
          return res.status(400).json({ success: false, message: 'यह मोबाइल नंबर पहले से किसी अन्य सदस्य के पास रजिस्टर्ड है।' });
        }
        recordEdit('phone', user.phone, nextPhone);
        user.phone = nextPhone;
      }
      if (paymentAddress && paymentAddress.trim() !== user.paymentAddress) {
        recordEdit('paymentAddress', user.paymentAddress, paymentAddress.trim());
        user.paymentAddress = paymentAddress.trim();
      }
      if (profilePic !== undefined && profilePic !== user.profilePic) {
        recordEdit('profilePic', 'Old Image', 'Updated Image');
        user.profilePic = profilePic;
      }
      if (personalQrLink !== undefined && personalQrLink !== user.personalQrLink) {
        recordEdit('personalQrLink', user.personalQrLink, personalQrLink);
        user.personalQrLink = personalQrLink;
      }
      if (avatarFrame && avatarFrame !== user.avatarFrame) {
        recordEdit('avatarFrame', user.avatarFrame, avatarFrame);
        user.avatarFrame = avatarFrame;
      }
      if (privacySettings) {
        user.privacySettings = { ...user.privacySettings, ...privacySettings };
      }
      if (password && password.trim() && !verifyPassword(password.trim(), user.password)) {
        recordEdit('password', '***', 'Updated Password');
        user.password = hashPassword(password.trim());
        user.mustUpdatePassword = false;
      }

      user.editHistory = editHistory;
      db.users[userIndex] = user;
      writeDb(db);
      writeSeparatedMemberVaults(user);

      res.json({ success: true, message: 'प्रोफ़ाइल सफलतापूर्वक अपडेट हो गई!', user: sanitizeUser(user) });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'प्रोफ़ाइल अपडेट त्रुटि: ' + err.message });
    }
  });

  // ==================== SUBMIT PAYMENT UTR & PROOF (DIRECT TO ADMIN PENDING) ====================
  app.post('/api/user/submit-payment-utr', (req: Request, res: Response) => {
    try {
      const { memberId, utrNumber, paymentScreenshot } = req.body || {};
      if (!memberId) {
        return res.status(400).json({ success: false, message: 'मेंबर आईडी आवश्यक है।' });
      }
      const cleanUtr = String(utrNumber || '').trim().toUpperCase().replace(/\s+/g, '');
      if (cleanUtr.length < 6 || !/^[A-Z0-9_-]{6,40}$/.test(cleanUtr)) {
        return res.status(400).json({
          success: false,
          message: 'कृपया कम से कम 6 अक्षरों/अंकों का मान्य UTR या ट्रांजैक्शन आईडी दर्ज करें।',
        });
      }
      if (!paymentScreenshot || typeof paymentScreenshot !== 'string' || !paymentScreenshot.startsWith('data:image/')) {
        return res.status(400).json({
          success: false,
          message: 'पेमेंट प्रूफ स्क्रीनशॉट अपलोड करना अनिवार्य है।',
        });
      }

      const db = readDb();
      const userIndex = db.users.findIndex((u) => u.memberId.toUpperCase() === String(memberId).trim().toUpperCase());
      if (userIndex === -1) {
        return res.status(404).json({ success: false, message: 'यूजर सर्वर पर नहीं मिला।' });
      }

      const user = db.users[userIndex];
      const prevUtr = user.utrNumber || 'None';
      const nowIso = new Date().toISOString();

      user.utrNumber = cleanUtr;
      user.paymentScreenshot = paymentScreenshot;
      user.paymentSubmittedAt = nowIso;
      if (user.verificationStatus !== 'approved') {
        user.verificationStatus = 'pending';
        user.canShareReferral = false;
        user.rejectionReason = undefined;
        user.statusUpdatedAt = nowIso;
      }
      user.editHistory = user.editHistory || [];
      user.editHistory.push({
        timestamp: nowIso,
        field: 'paymentUtrSubmission',
        oldValue: prevUtr,
        newValue: `${cleanUtr} (Screenshot Attached)`,
      });

      db.users[userIndex] = user;
      db.messages.push({
        id: `msg-${Date.now()}`,
        memberId: user.memberId,
        sender: 'admin',
        text: `✅ आपका पेमेंट UTR (${cleanUtr}) और पेमेंट प्रूफ स्क्रीनशॉट सफलतापूर्वक प्राप्त हो गया है और सीधे एडमिन Pending Verification लिस्ट में भेज दिया गया है।`,
        timestamp: nowIso,
        read: false,
      });

      appendAuditLog(db, {
        eventType: 'verification',
        status: 'pending',
        memberId: user.memberId,
        memberName: user.name,
        email: user.email,
        phone: user.phone,
        reason: `यूजर ने Payment UTR (${cleanUtr}) व प्रूफ स्क्रीनशॉट एडमिन Pending में सबमिट किया`,
        source: 'server',
      });

      const responseRecord = createFormResponse(db, user, {
        submissionType: 'payment_utr',
        sourceHost: String(req.headers.origin || req.headers.host || ''),
        submittedAt: nowIso,
      });

      writeDb(db);
      writeSeparatedMemberVaults(user);
      writeResponsesVault(db.formResponses);
      notifyAdminsOfNewResponse(db, responseRecord);

      res.json({
        success: true,
        responseId: responseRecord.responseId,
        message: 'आपका पेमेंट UTR और स्क्रीनशॉट सीधे एडमिन के Pending Registrations व रिस्पॉन्स इनबॉक्स में भेज दिया गया है!',
        user: sanitizeUser(user),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'UTR सबमिट करने में त्रुटि: ' + err.message });
    }
  });

  // ==================== SECURE REGISTRATION AUTO-SAVE DRAFT VAULT ====================
  // Never persists raw password or securityAnswer in draft vault.
  app.post('/api/auth/register-draft', (req: Request, res: Response) => {
    try {
      const {
        draftId,
        sponsorId,
        name,
        email,
        phone,
        paymentAddress,
        accountHolderType,
        planId,
        utrNumber,
        securityQuestion,
        avatarFrame,
        updatedAt,
      } = req.body || {};

      const cleanDraftId = String(draftId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      if (!cleanDraftId) {
        return res.status(400).json({ success: false, message: 'Invalid draft ID' });
      }
      const draftsDir = path.resolve(VAULTS_ROOT, '_drafts');
      if (!fs.existsSync(draftsDir)) {
        fs.mkdirSync(draftsDir, { recursive: true });
      }
      const filePath = path.resolve(draftsDir, `${cleanDraftId}.json`);
      if (!filePath.startsWith(draftsDir + path.sep)) {
        return res.status(400).json({ success: false, message: 'Invalid path' });
      }
      const safeDraft = {
        draftId: cleanDraftId,
        sponsorId: String(sponsorId || '').trim().toUpperCase(),
        name: String(name || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        phone: String(phone || '').trim(),
        paymentAddress: String(paymentAddress || '').trim(),
        accountHolderType: accountHolderType === 'parent' ? 'parent' : 'self',
        planId: String(planId || ''),
        utrNumber: String(utrNumber || '').trim().toUpperCase(),
        securityQuestion: String(securityQuestion || ''),
        avatarFrame: String(avatarFrame || 'rainbow_vortex'),
        updatedAt: updatedAt || new Date().toISOString(),
      };
      fs.writeFileSync(filePath, JSON.stringify(safeDraft, null, 2), 'utf-8');
      res.json({ success: true, savedAt: safeDraft.updatedAt });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.delete('/api/auth/register-draft/:draftId', (req: Request, res: Response) => {
    try {
      const cleanDraftId = String(req.params.draftId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      if (!cleanDraftId) return res.json({ success: true });
      const draftsDir = path.resolve(VAULTS_ROOT, '_drafts');
      const filePath = path.resolve(draftsDir, `${cleanDraftId}.json`);
      if (filePath.startsWith(draftsDir + path.sep) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      res.json({ success: true });
    } catch {
      res.json({ success: true });
    }
  });

  // ==================== REFERRALS ====================
  app.get('/api/user/referrals/:memberId', (req: Request, res: Response) => {
    const { memberId } = req.params;
    const db = readDb();
    const cleanId = memberId.trim().toUpperCase();

    const directTeam = db.users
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

    const directIds = directTeam.map((t) => t.memberId.toUpperCase());
    const level2Team = db.users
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

    const level2Ids = level2Team.map((t) => t.memberId.toUpperCase());
    const level3Team = db.users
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
    const currentUser = db.users.find((u) => u.memberId.toUpperCase() === cleanId);
    const isFastPlan = currentUser?.planId.startsWith('fast_');

    if (!isFastPlan) {
      directTeam.filter((d) => d.status === 'approved').forEach((d) => {
        if (d.planAmount === 10) calculatedEarnings += 3;
        else if (d.planAmount === 50) calculatedEarnings += 20;
        else if (d.planAmount === 100) calculatedEarnings += 55;
      });
    } else {
      directTeam.filter((d) => d.status === 'approved').forEach((d) => {
        if (d.planAmount === 100) calculatedEarnings += 30;
        else if (d.planAmount === 500) calculatedEarnings += 150;
        else if (d.planAmount === 1000) calculatedEarnings += 400;
      });
      level2Team.filter((d) => d.status === 'approved').forEach((d) => {
        if (d.planAmount === 100) calculatedEarnings += 10;
        else if (d.planAmount === 500) calculatedEarnings += 75;
        else if (d.planAmount === 1000) calculatedEarnings += 150;
      });
      level3Team.filter((d) => d.status === 'approved').forEach((d) => {
        if (d.planAmount === 100) calculatedEarnings += 5;
        else if (d.planAmount === 500) calculatedEarnings += 25;
        else if (d.planAmount === 1000) calculatedEarnings += 50;
      });
    }

    res.json({
      success: true,
      stats: {
        totalTeam: directTeam.length + level2Team.length + level3Team.length,
        directCount: directTeam.length,
        level2Count: level2Team.length,
        level3Count: level3Team.length,
        approvedDirectCount: directTeam.filter((d) => d.status === 'approved').length,
        earningsEstimate: calculatedEarnings,
      },
      directMembers: directTeam,
      level2Members: level2Team,
      level3Members: level3Team,
    });
  });

  // ==================== IOIS CHAT & HELP: SOCIAL SEARCH, PROFILES & FRIENDS ====================
  app.get('/api/social/search', (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase().replace(/^@/, '');
    const currentId = String(req.query.currentMemberId || '').trim().toUpperCase();
    const db = readDb();

    const matches = db.users
      .filter((u) => {
        if (!q) return u.memberId.toUpperCase() !== currentId;
        return (
          u.memberId.toLowerCase().includes(q) ||
          (u.username && u.username.toLowerCase().includes(q)) ||
          u.name.toLowerCase().includes(q) ||
          u.sponsorId.toLowerCase().includes(q)
        );
      })
      .slice(0, 30)
      .map((u) => ({
        memberId: u.memberId,
        username: u.username,
        name: u.name,
        profilePic: u.profilePic || '',
        avatarFrame: u.avatarFrame || 'rainbow_vortex',
        planName: u.planName,
        verificationStatus: u.verificationStatus,
        bio: u.bio || '',
        sponsorId: u.privacySettings?.hideSponsor ? 'PROTECTED' : u.sponsorId,
        profileViewsCount: u.profileViewsCount || 0,
        friendsCount: (u.friends || []).length,
      }));

    res.json({ success: true, users: matches });
  });

  app.get('/api/social/profile/:identifier', (req: Request, res: Response) => {
    const rawIdent = decodeURIComponent(req.params.identifier).trim().toLowerCase().replace(/^@/, '');
    const viewerId = String(req.query.viewerId || '').trim().toUpperCase();
    const db = readDb();

    const target = db.users.find(
      (u) => u.memberId.toLowerCase() === rawIdent || (u.username && u.username.toLowerCase() === rawIdent)
    );
    if (!target) {
      return res.status(404).json({ success: false, message: 'इस यूजरनेम या मेंबर आईडी से कोई प्रोफ़ाइल नहीं मिली।' });
    }

    // Track profile view when someone else visits
    if (viewerId && viewerId !== target.memberId.toUpperCase()) {
      const viewer = db.users.find((u) => u.memberId.toUpperCase() === viewerId);
      target.profileViewsCount = (target.profileViewsCount || 0) + 1;
      if (!Array.isArray(target.profileViewers)) target.profileViewers = [];
      if (viewer) {
        // Put latest visit on top
        target.profileViewers.unshift({
          viewerId: viewer.memberId,
          viewerName: viewer.name,
          viewerUsername: viewer.username,
          viewerPic: viewer.profilePic,
          viewerFrame: viewer.avatarFrame || 'rainbow_vortex',
          timestamp: new Date().toISOString(),
        });
        if (target.profileViewers.length > 50) {
          target.profileViewers = target.profileViewers.slice(0, 50);
        }
      }
      writeDb(db);
    }

    const isSelf = viewerId === target.memberId.toUpperCase();
    const viewerUser = viewerId ? db.users.find((u) => u.memberId.toUpperCase() === viewerId) : null;
    let friendStatus: 'self' | 'friend' | 'request_sent' | 'request_received' | 'none' = 'none';
    if (isSelf) {
      friendStatus = 'self';
    } else if (viewerUser) {
      if ((viewerUser.friends || []).includes(target.memberId)) friendStatus = 'friend';
      else if ((viewerUser.friendRequestsSent || []).includes(target.memberId)) friendStatus = 'request_sent';
      else if ((viewerUser.friendRequestsReceived || []).includes(target.memberId)) friendStatus = 'request_received';
    }

    const posts = db.socialPosts
      .filter((p) => p.authorId.toUpperCase() === target.memberId.toUpperCase())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const friendUsers = (target.friends || [])
      .map((fId) => db.users.find((u) => u.memberId === fId))
      .filter(Boolean)
      .map((f) => ({
        memberId: f!.memberId,
        username: f!.username,
        name: f!.name,
        profilePic: f!.profilePic || '',
        avatarFrame: f!.avatarFrame || 'rainbow_vortex',
      }));

    res.json({
      success: true,
      profile: {
        memberId: target.memberId,
        username: target.username,
        name: target.name,
        bio: target.bio || '',
        coverTheme: target.coverTheme || 'from-blue-700 via-indigo-700 to-purple-800',
        profilePic: target.profilePic || '',
        avatarFrame: target.avatarFrame || 'rainbow_vortex',
        planName: target.planName,
        verificationStatus: target.verificationStatus,
        registrationDate: target.registrationDate,
        sponsorId: isSelf || !target.privacySettings?.hideSponsor ? target.sponsorId : 'PROTECTED',
        sponsorName: isSelf || !target.privacySettings?.hideSponsor ? target.sponsorName : 'Protected Sponsor',
        email:
          isSelf
            ? target.email
            : target.memberId.toUpperCase() === 'EMO10ADMIN01' || target.privacySettings?.hideEmail
              ? 'गोपनीय (सुरक्षित)'
              : target.email,
        phone: isSelf || !target.privacySettings?.hidePhone ? target.phone : 'प्राइवेसी से सुरक्षित',
        profileViewsCount: target.profileViewsCount || 0,
        profileViewers: isSelf ? target.profileViewers || [] : [],
        friendsCount: friendUsers.length,
        friends: friendUsers,
      },
      friendStatus,
      posts,
    });
  });

  app.post('/api/social/friend-request', (req: Request, res: Response) => {
    try {
      const { fromMemberId, toMemberId } = req.body;
      const db = readDb();
      const fromUser = db.users.find((u) => u.memberId.toUpperCase() === String(fromMemberId).toUpperCase());
      const toUser = db.users.find((u) => u.memberId.toUpperCase() === String(toMemberId).toUpperCase());
      if (!fromUser || !toUser) return res.status(404).json({ success: false, message: 'सदस्य नहीं मिला।' });
      if (fromUser.memberId === toUser.memberId) return res.status(400).json({ success: false, message: 'स्वयं को फ्रेंड रिक्वेस्ट नहीं भेज सकते।' });

      fromUser.friends = fromUser.friends || [];
      toUser.friends = toUser.friends || [];
      fromUser.friendRequestsSent = fromUser.friendRequestsSent || [];
      toUser.friendRequestsReceived = toUser.friendRequestsReceived || [];

      if (fromUser.friends.includes(toUser.memberId)) {
        return res.json({ success: true, message: 'आप पहले से ही मित्र हैं।' });
      }
      if (!fromUser.friendRequestsSent.includes(toUser.memberId)) {
        fromUser.friendRequestsSent.push(toUser.memberId);
      }
      if (!toUser.friendRequestsReceived.includes(fromUser.memberId)) {
        toUser.friendRequestsReceived.push(fromUser.memberId);
      }
      writeDb(db);

      sendToMemberSockets(toUser.memberId, {
        type: 'friend_event',
        action: 'request_received',
        fromMemberId: fromUser.memberId,
        fromName: fromUser.name,
      });

      res.json({ success: true, message: 'फ्रेंड रिक्वेस्ट भेज दी गई!' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/social/friend-respond', (req: Request, res: Response) => {
    try {
      const { memberId, requesterId, action } = req.body; // action: 'accept' | 'reject' | 'cancel'
      const db = readDb();
      const user = db.users.find((u) => u.memberId.toUpperCase() === String(memberId).toUpperCase());
      const other = db.users.find((u) => u.memberId.toUpperCase() === String(requesterId).toUpperCase());
      if (!user || !other) return res.status(404).json({ success: false, message: 'सदस्य नहीं मिला।' });

      user.friends = user.friends || [];
      other.friends = other.friends || [];
      user.friendRequestsReceived = (user.friendRequestsReceived || []).filter((id) => id !== other.memberId);
      user.friendRequestsSent = (user.friendRequestsSent || []).filter((id) => id !== other.memberId);
      other.friendRequestsSent = (other.friendRequestsSent || []).filter((id) => id !== user.memberId);
      other.friendRequestsReceived = (other.friendRequestsReceived || []).filter((id) => id !== user.memberId);

      if (action === 'accept') {
        if (!user.friends.includes(other.memberId)) user.friends.push(other.memberId);
        if (!other.friends.includes(user.memberId)) other.friends.push(user.memberId);
        sendToMemberSockets(other.memberId, {
          type: 'friend_event',
          action: 'request_accepted',
          fromMemberId: user.memberId,
          fromName: user.name,
        });
      }

      writeDb(db);
      res.json({
        success: true,
        message: action === 'accept' ? 'फ्रेंड रिक्वेस्ट स्वीकार की गई!' : 'अनुरोध हटाया गया।',
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/social/friend-remove', (req: Request, res: Response) => {
    try {
      const { memberId, friendId } = req.body;
      const db = readDb();
      const user = db.users.find((u) => u.memberId.toUpperCase() === String(memberId).toUpperCase());
      const friend = db.users.find((u) => u.memberId.toUpperCase() === String(friendId).toUpperCase());
      if (!user || !friend) return res.status(404).json({ success: false, message: 'सदस्य नहीं मिला।' });

      user.friends = (user.friends || []).filter((id) => id !== friend.memberId);
      friend.friends = (friend.friends || []).filter((id) => id !== user.memberId);
      writeDb(db);
      res.json({ success: true, message: 'फ्रेंड लिस्ट से हटाया गया।' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/social/friends/:memberId', (req: Request, res: Response) => {
    const db = readDb();
    const user = db.users.find((u) => u.memberId.toUpperCase() === req.params.memberId.trim().toUpperCase());
    if (!user) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

    const mapCompact = (ids: string[] = []) =>
      ids
        .map((id) => db.users.find((u) => u.memberId === id))
        .filter(Boolean)
        .map((u) => ({
          memberId: u!.memberId,
          username: u!.username,
          name: u!.name,
          profilePic: u!.profilePic || '',
          avatarFrame: u!.avatarFrame || 'rainbow_vortex',
          planName: u!.planName,
          verificationStatus: u!.verificationStatus,
        }));

    res.json({
      success: true,
      friends: mapCompact(user.friends),
      incomingRequests: mapCompact(user.friendRequestsReceived),
      outgoingRequests: mapCompact(user.friendRequestsSent),
    });
  });

  // ==================== IOIS CHAT & HELP: POSTS & LIKES ====================
  app.get('/api/social/posts', (req: Request, res: Response) => {
    const db = readDb();
    const authorId = req.query.authorId ? String(req.query.authorId).trim().toUpperCase() : '';
    let list = [...db.socialPosts];
    if (authorId) {
      list = list.filter((p) => p.authorId.toUpperCase() === authorId);
    }
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    // Sync latest author profile photo/frame/username
    const enriched = list.map((p) => {
      const author = db.users.find((u) => u.memberId === p.authorId);
      return author
        ? {
            ...p,
            authorName: author.name,
            authorUsername: author.username,
            authorPic: author.profilePic || '',
            authorFrame: author.avatarFrame || 'rainbow_vortex',
          }
        : p;
    });
    res.json({ success: true, posts: enriched });
  });

  app.post('/api/social/posts', (req: Request, res: Response) => {
    try {
      const { authorId, text, imageUrl, videoUrl, linkUrl } = req.body;
      if (!authorId || (!text && !imageUrl && !videoUrl && !linkUrl)) {
        return res.status(400).json({ success: false, message: 'पोस्ट लिखें या फोटो/वीडियो चुनें।' });
      }
      const db = readDb();
      const author = db.users.find((u) => u.memberId.toUpperCase() === String(authorId).toUpperCase());
      if (!author) return res.status(404).json({ success: false, message: 'लेखक नहीं मिला।' });

      const newPost: SocialPost = {
        id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: author.memberId,
        authorName: author.name,
        authorUsername: author.username,
        authorPic: author.profilePic || '',
        authorFrame: author.avatarFrame || 'rainbow_vortex',
        text: (text || '').trim(),
        imageUrl: imageUrl || undefined,
        videoUrl: videoUrl || undefined,
        linkUrl: linkUrl || undefined,
        likes: [],
        createdAt: new Date().toISOString(),
      };
      db.socialPosts.unshift(newPost);
      writeDb(db);
      res.json({ success: true, post: newPost });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/social/posts/:postId/like', (req: Request, res: Response) => {
    try {
      const { memberId } = req.body;
      const db = readDb();
      const post = db.socialPosts.find((p) => p.id === req.params.postId);
      if (!post) return res.status(404).json({ success: false, message: 'पोस्ट नहीं मिली।' });

      const cleanId = String(memberId).trim().toUpperCase();
      if (post.likes.includes(cleanId)) {
        post.likes = post.likes.filter((id) => id !== cleanId);
      } else {
        post.likes.push(cleanId);
      }
      writeDb(db);
      res.json({ success: true, likes: post.likes });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ==================== IOIS CHAT & HELP: 1-ON-1 DIRECT MESSAGES ====================
  app.get('/api/iois/dm/:memberA/:memberB', (req: Request, res: Response) => {
    const a = req.params.memberA.trim().toUpperCase();
    const b = req.params.memberB.trim().toUpperCase();
    const db = readDb();
    const thread = db.directMessages.filter(
      (m) =>
        (m.fromMemberId.toUpperCase() === a && m.toMemberId.toUpperCase() === b) ||
        (m.fromMemberId.toUpperCase() === b && m.toMemberId.toUpperCase() === a)
    );
    res.json({ success: true, messages: thread });
  });

  app.post('/api/iois/dm', (req: Request, res: Response) => {
    try {
      const { fromMemberId, toMemberId, text, imageUrl, videoUrl, linkUrl } = req.body;
      if (!fromMemberId || !toMemberId || (!text && !imageUrl && !videoUrl && !linkUrl)) {
        return res.status(400).json({ success: false, message: 'संदेश या मीडिया आवश्यक है।' });
      }
      const db = readDb();
      const fromUser = db.users.find((u) => u.memberId.toUpperCase() === String(fromMemberId).trim().toUpperCase());
      const toUser = db.users.find((u) => u.memberId.toUpperCase() === String(toMemberId).trim().toUpperCase());
      if (!fromUser || !toUser) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

      const msg: DirectMessage = {
        id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fromMemberId: fromUser.memberId,
        toMemberId: toUser.memberId,
        text: (text || '').trim(),
        imageUrl: imageUrl || undefined,
        videoUrl: videoUrl || undefined,
        linkUrl: linkUrl || undefined,
        timestamp: new Date().toISOString(),
        read: false,
      };
      db.directMessages.push(msg);
      writeDb(db);

      sendToMemberSockets(toUser.memberId, {
        type: 'new_dm',
        message: msg,
        fromName: fromUser.name,
        fromUsername: fromUser.username,
      });

      res.json({ success: true, message: msg });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/iois/dm/read', (req: Request, res: Response) => {
    const { readerId, senderId } = req.body;
    const r = String(readerId || '').trim().toUpperCase();
    const s = String(senderId || '').trim().toUpperCase();
    const db = readDb();
    let changed = false;
    db.directMessages.forEach((m) => {
      if (m.toMemberId.toUpperCase() === r && m.fromMemberId.toUpperCase() === s && !m.read) {
        m.read = true;
        changed = true;
      }
    });
    if (changed) writeDb(db);
    res.json({ success: true });
  });

  // ==================== IOIS CHAT & HELP: GROUP CHATS ====================
  app.get('/api/iois/groups/:memberId', (req: Request, res: Response) => {
    const cleanId = req.params.memberId.trim().toUpperCase();
    const db = readDb();
    const myGroups = db.groups
      .filter((g) => g.members.some((m) => m.toUpperCase() === cleanId))
      .map((g) => {
        const msgs = db.groupMessages.filter((m) => m.groupId === g.id);
        const lastMsg = msgs[msgs.length - 1];
        const unread = msgs.filter(
          (m) => m.senderId.toUpperCase() !== cleanId && !(m.readBy || []).includes(cleanId)
        ).length;
        return {
          ...g,
          lastMessage: lastMsg ? lastMsg.text || 'मीडिया संदेश' : 'ग्रुप बनाया गया',
          lastTimestamp: lastMsg ? lastMsg.timestamp : g.createdAt,
          unreadCount: unread,
        };
      });
    res.json({ success: true, groups: myGroups });
  });

  app.post('/api/iois/groups', (req: Request, res: Response) => {
    try {
      const { name, description, avatarEmoji, createdBy, members } = req.body;
      if (!name || !createdBy) {
        return res.status(400).json({ success: false, message: 'ग्रुप का नाम आवश्यक है।' });
      }
      const db = readDb();
      const uniqueMembers = Array.from(
        new Set([String(createdBy).trim().toUpperCase(), ...(Array.isArray(members) ? members.map((m: string) => String(m).trim().toUpperCase()) : [])])
      ).filter((id) => db.users.some((u) => u.memberId.toUpperCase() === id));

      const group: SocialGroup = {
        id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: String(name).trim(),
        description: (description || '').trim(),
        avatarEmoji: avatarEmoji || '💬',
        createdBy: String(createdBy).trim().toUpperCase(),
        members: uniqueMembers,
        createdAt: new Date().toISOString(),
      };
      db.groups.push(group);
      writeDb(db);
      res.json({ success: true, group });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/iois/groups/:groupId/members', (req: Request, res: Response) => {
    const { memberId, action } = req.body; // 'add' | 'remove'
    const db = readDb();
    const grp = db.groups.find((g) => g.id === req.params.groupId);
    if (!grp) return res.status(404).json({ success: false, message: 'ग्रुप नहीं मिला।' });

    const cleanId = String(memberId).trim().toUpperCase();
    if (action === 'remove') {
      grp.members = grp.members.filter((m) => m.toUpperCase() !== cleanId);
    } else if (!grp.members.includes(cleanId) && db.users.some((u) => u.memberId.toUpperCase() === cleanId)) {
      grp.members.push(cleanId);
    }
    writeDb(db);
    res.json({ success: true, group: grp });
  });

  app.get('/api/iois/groups/:groupId/messages', (req: Request, res: Response) => {
    const db = readDb();
    const msgs = db.groupMessages.filter((m) => m.groupId === req.params.groupId);
    res.json({ success: true, messages: msgs });
  });

  app.post('/api/iois/groups/:groupId/messages', (req: Request, res: Response) => {
    try {
      const { senderId, text, imageUrl, videoUrl, linkUrl } = req.body;
      const db = readDb();
      const grp = db.groups.find((g) => g.id === req.params.groupId);
      if (!grp) return res.status(404).json({ success: false, message: 'ग्रुप नहीं मिला।' });
      const sender = db.users.find((u) => u.memberId.toUpperCase() === String(senderId).trim().toUpperCase());
      if (!sender) return res.status(404).json({ success: false, message: 'सदस्य नहीं मिला।' });

      const msg: GroupMessage = {
        id: `gmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: grp.id,
        senderId: sender.memberId,
        senderName: sender.name,
        senderUsername: sender.username,
        senderPic: sender.profilePic || '',
        senderFrame: sender.avatarFrame || 'rainbow_vortex',
        text: (text || '').trim(),
        imageUrl: imageUrl || undefined,
        videoUrl: videoUrl || undefined,
        linkUrl: linkUrl || undefined,
        timestamp: new Date().toISOString(),
        readBy: [sender.memberId],
      };
      db.groupMessages.push(msg);
      writeDb(db);

      grp.members.forEach((mId) => {
        if (mId.toUpperCase() !== sender.memberId.toUpperCase()) {
          sendToMemberSockets(mId, { type: 'new_group_msg', groupId: grp.id, groupName: grp.name, message: msg });
        }
      });

      res.json({ success: true, message: msg });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/iois/groups/:groupId/read', (req: Request, res: Response) => {
    const cleanId = String(req.body.memberId || '').trim().toUpperCase();
    const db = readDb();
    let changed = false;
    db.groupMessages.forEach((m) => {
      if (m.groupId === req.params.groupId) {
        m.readBy = m.readBy || [];
        if (!m.readBy.includes(cleanId)) {
          m.readBy.push(cleanId);
          changed = true;
        }
      }
    });
    if (changed) writeDb(db);
    res.json({ success: true });
  });

  // ==================== DASHBOARD NOTIFICATIONS CENTER ====================
  app.get('/api/iois/notifications/:memberId', (req: Request, res: Response) => {
    const cleanId = req.params.memberId.trim().toUpperCase();
    const db = readDb();
    const user = db.users.find((u) => u.memberId.toUpperCase() === cleanId);
    if (!user) return res.status(404).json({ success: false });

    // Unread DMs grouped by sender
    const unreadDms = db.directMessages.filter((m) => m.toMemberId.toUpperCase() === cleanId && !m.read);
    const senderMap = new Map<string, { count: number; lastMessage: string; lastTimestamp: string }>();
    unreadDms.forEach((m) => {
      const prev = senderMap.get(m.fromMemberId) || { count: 0, lastMessage: '', lastTimestamp: '' };
      senderMap.set(m.fromMemberId, {
        count: prev.count + 1,
        lastMessage: m.text || (m.imageUrl ? '📷 फोटो' : m.videoUrl ? '🎥 वीडियो' : '🔗 लिंक'),
        lastTimestamp: m.timestamp,
      });
    });

    const dmSenders = Array.from(senderMap.entries()).map(([senderId, info]) => {
      const s = db.users.find((u) => u.memberId === senderId);
      return {
        senderId,
        senderName: s?.name || senderId,
        senderUsername: s?.username,
        senderPic: s?.profilePic || '',
        senderFrame: s?.avatarFrame || 'rainbow_vortex',
        ...info,
      };
    });

    // Unread Group Messages
    const myGroups = db.groups.filter((g) => g.members.some((m) => m.toUpperCase() === cleanId));
    const groupUnreads = myGroups
      .map((g) => {
        const unreadMsgs = db.groupMessages.filter(
          (m) => m.groupId === g.id && m.senderId.toUpperCase() !== cleanId && !(m.readBy || []).includes(cleanId)
        );
        if (unreadMsgs.length === 0) return null;
        const last = unreadMsgs[unreadMsgs.length - 1];
        return {
          groupId: g.id,
          groupName: g.name,
          avatarEmoji: g.avatarEmoji || '💬',
          count: unreadMsgs.length,
          lastMessage: `${last.senderName}: ${last.text || 'मीडिया'}`,
          lastTimestamp: last.timestamp,
        };
      })
      .filter(Boolean);

    const friendRequests = (user.friendRequestsReceived || [])
      .map((id) => db.users.find((u) => u.memberId === id))
      .filter(Boolean)
      .map((u) => ({
        memberId: u!.memberId,
        username: u!.username,
        name: u!.name,
        profilePic: u!.profilePic || '',
        avatarFrame: u!.avatarFrame || 'rainbow_vortex',
      }));

    res.json({
      success: true,
      totalUnreadDms: unreadDms.length,
      totalUnreadGroups: groupUnreads.reduce((sum: number, g: any) => sum + g.count, 0),
      pendingFriendRequests: friendRequests.length,
      dmSenders,
      groupUnreads,
      friendRequests,
    });
  });

  // ==================== CONTACT US INQUIRIES ====================
  app.post('/api/contact', (req: Request, res: Response) => {
    try {
      const { name, email, phone, subject, message } = req.body;
      if (!name || !message) {
        return res.status(400).json({ success: false, message: 'कृपया नाम और संदेश लिखें।' });
      }
      const db = readDb();
      const inquiry: ContactInquiry = {
        id: `cnt-${Date.now()}`,
        name: String(name).trim(),
        email: String(email || '').trim(),
        phone: String(phone || '').trim(),
        subject: String(subject || 'सामान्य सहायता').trim(),
        message: String(message).trim(),
        createdAt: new Date().toISOString(),
        status: 'new',
      };
      db.contactInquiries.unshift(inquiry);
      writeDb(db);
      broadcastToAdminSockets({ type: 'admin_sync', reason: 'contact', id: inquiry.id });
      res.json({ success: true, inquiry });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/admin/contacts', requireAdminAuth, (_req: Request, res: Response) => {
    const db = readDb();
    res.json({ success: true, inquiries: db.contactInquiries });
  });

  app.post('/api/admin/contacts/:id/resolve', requireAdminAuth, (req: Request, res: Response) => {
    const db = readDb();
    const item = db.contactInquiries.find((c) => c.id === req.params.id);
    if (item) {
      item.status = 'resolved';
      writeDb(db);
    }
    res.json({ success: true });
  });

  // ==================== ADMIN ROUTES & STEALTH IOIS MONITOR ====================
  app.get('/api/admin/users', requireAdminAuth, (_req: Request, res: Response) => {
    const db = readDb();
    const sorted = [...db.users]
      .sort((a, b) => new Date(b.registrationDate).getTime() - new Date(a.registrationDate).getTime())
      .map(sanitizeUser);
    res.json({ success: true, users: sorted });
  });

  // STEALTH MONITOR: Read-only inspection of ALL 1-on-1 DMs, ALL Groups, ALL Group Messages, Posts
  // Strictly NEVER modifies `read` or `readBy` flags and emits NO notifications!
  app.get('/api/admin/iois/monitor', requireAdminAuth, (_req: Request, res: Response) => {
    const db = readDb();
    const userLookup = new Map(db.users.map((u) => [u.memberId.toUpperCase(), u]));

    // Build DM conversation threads
    const dmPairs = new Map<string, { pairKey: string; userA: any; userB: any; messages: DirectMessage[]; lastTimestamp: string }>();
    db.directMessages.forEach((m) => {
      const a = m.fromMemberId.toUpperCase();
      const b = m.toMemberId.toUpperCase();
      const sortedKey = a < b ? `${a}__${b}` : `${b}__${a}`;
      if (!dmPairs.has(sortedKey)) {
        const ua = userLookup.get(a < b ? a : b);
        const ub = userLookup.get(a < b ? b : a);
        dmPairs.set(sortedKey, {
          pairKey: sortedKey,
          userA: { memberId: ua?.memberId || (a < b ? a : b), name: ua?.name || a, username: ua?.username },
          userB: { memberId: ub?.memberId || (a < b ? b : a), name: ub?.name || b, username: ub?.username },
          messages: [],
          lastTimestamp: m.timestamp,
        });
      }
      const entry = dmPairs.get(sortedKey)!;
      entry.messages.push(m);
      entry.lastTimestamp = m.timestamp;
    });

    const dmConversations = Array.from(dmPairs.values()).sort(
      (x, y) => new Date(y.lastTimestamp).getTime() - new Date(x.lastTimestamp).getTime()
    );

    const groupsWithMessages = db.groups.map((g) => ({
      ...g,
      messages: db.groupMessages.filter((m) => m.groupId === g.id),
    }));

    res.json({
      success: true,
      dmConversations,
      groups: groupsWithMessages,
      posts: db.socialPosts,
      totalDmsCount: db.directMessages.length,
      totalGroupsCount: db.groups.length,
    });
  });

  app.delete('/api/admin/iois/post/:postId', requireAdminAuth, (req: Request, res: Response) => {
    const db = readDb();
    db.socialPosts = db.socialPosts.filter((p) => p.id !== req.params.postId);
    writeDb(db);
    res.json({ success: true });
  });

  app.delete('/api/admin/iois/group/:groupId', requireAdminAuth, (req: Request, res: Response) => {
    const db = readDb();
    db.groups = db.groups.filter((g) => g.id !== req.params.groupId);
    db.groupMessages = db.groupMessages.filter((m) => m.groupId !== req.params.groupId);
    writeDb(db);
    res.json({ success: true });
  });

  app.post('/api/admin/user/:memberId/verify', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const { memberId } = req.params;
      const { action, reason } = req.body;
      const db = readDb();

      const userIndex = db.users.findIndex((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
      if (userIndex === -1) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

      const user = db.users[userIndex];
      const nowIso = new Date().toISOString();
      if (action === 'approve') {
        user.verificationStatus = 'approved';
        user.canShareReferral = !user.isBanned;
        user.rejectionReason = undefined;
        user.statusUpdatedAt = nowIso;
        db.messages.push({
          id: `msg-${Date.now()}`,
          memberId: user.memberId,
          sender: 'admin',
          text: `🎉 बधाई हो ${user.name}! आपका अकाउंट एडमिन द्वारा VERIFY व APPROVE कर दिया गया है। आपका डिजिटल आईडी कार्ड और रेफरल लिंक एक्टिवेट हो चुके हैं।`,
          timestamp: nowIso,
          read: false,
        });
      } else if (action === 'reject') {
        user.verificationStatus = 'rejected';
        user.canShareReferral = false;
        user.rejectionReason = reason || 'पेमेंट सत्यापन में विसंगति या अधूरा स्क्रीनशॉट।';
        user.statusUpdatedAt = nowIso;
        db.messages.push({
          id: `msg-${Date.now()}`,
          memberId: user.memberId,
          sender: 'admin',
          text: `⚠️ सूचना: आपका वेरिफिकेशन अस्वीकार किया गया है। कारण: ${user.rejectionReason}। कृपया हेल्प डेस्क पर सही पेमेंट स्क्रीनशॉट भेजें।`,
          timestamp: nowIso,
          read: false,
        });
      }

      db.users[userIndex] = user;
      appendAuditLog(db, {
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
        source: 'server',
      });
      // Keep permanent formResponses status synchronized with Admin's decision
      (db.formResponses || []).forEach((r) => {
        if (r.memberId.toUpperCase() === user.memberId.toUpperCase()) {
          r.verificationStatus = user.verificationStatus;
          r.rejectionReason = user.rejectionReason;
          r.seenByAdmin = true;
          r.seenAt = r.seenAt || nowIso;
        }
      });

      writeDb(db);
      writeSeparatedMemberVaults(user);
      writeResponsesVault(db.formResponses);

      // Push instant live status update to the member's active device over WebSocket
      sendToMemberSockets(user.memberId, {
        type: 'verification_updated',
        user: sanitizeUser(user),
      });
      broadcastToAdminSockets({
        type: 'admin_sync',
        reason: 'user_verified',
        memberId: user.memberId,
        status: user.verificationStatus,
      });

      res.json({ success: true, message: `यूजर स्टेटस को ${action} किया गया।`, user: sanitizeUser(user) });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'सत्यापन में त्रुटि: ' + err.message });
    }
  });

  // Ban / Unban Member (Instantly revokes active session & pushes real-time logout over WebSocket)
  app.post('/api/admin/user/:memberId/ban', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const cleanId = String(req.params.memberId || '').trim().toUpperCase();
      if (cleanId === 'EMO10ADMIN01') {
        return res.status(403).json({ success: false, message: 'मुख्य एडमिन अकाउंट को बैन नहीं किया जा सकता।' });
      }
      const banned = Boolean(req.body?.banned);
      const rawReason = String(req.body?.reason || '').trim().slice(0, 300);
      const db = readDb();
      const userIndex = db.users.findIndex((u) => u.memberId.toUpperCase() === cleanId);
      if (userIndex === -1) {
        return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });
      }

      const user = db.users[userIndex];
      const nowIso = new Date().toISOString();
      user.isBanned = banned;
      user.statusUpdatedAt = nowIso;

      if (banned) {
        user.bannedAt = nowIso;
        user.banReason = rawReason || 'नियम उल्लंघन / संदिग्ध गतिविधि।';
        user.canShareReferral = false;
        user.activeSessionId = '';
        if (Array.isArray(user.activeDevices)) {
          user.activeDevices.forEach((d) => {
            d.isCurrent = false;
          });
        }
        db.messages.push({
          id: `msg-${Date.now()}`,
          memberId: user.memberId,
          sender: 'admin',
          text: `🚫 आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है। कारण: ${user.banReason}`,
          timestamp: nowIso,
          read: false,
        });
      } else {
        user.bannedAt = undefined;
        user.banReason = undefined;
        user.canShareReferral = user.verificationStatus === 'approved';
        db.messages.push({
          id: `msg-${Date.now()}`,
          memberId: user.memberId,
          sender: 'admin',
          text: `✅ आपका अकाउंट पुनः सक्रिय (Unbanned) कर दिया गया है। अब आप अपनी आईडी से लॉगिन कर सकते हैं।`,
          timestamp: nowIso,
          read: false,
        });
      }

      db.users[userIndex] = user;
      appendAuditLog(db, {
        eventType: 'verification',
        status: banned ? 'rejected' : 'success',
        memberId: user.memberId,
        memberName: user.name,
        email: user.email,
        phone: user.phone,
        reason: banned
          ? `एडमिन द्वारा अकाउंट बैन (Banned): ${user.banReason}`
          : 'एडमिन द्वारा अकाउंट अनबैन (Unbanned) किया गया',
        source: 'server',
      });

      writeDb(db);
      writeSeparatedMemberVaults(user);

      if (banned) {
        sendToMemberSockets(user.memberId, {
          type: 'force_logout',
          reason: 'account_banned',
          message: `आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है। कारण: ${user.banReason}`,
        });
      }
      broadcastToAdminSockets({
        type: 'admin_sync',
        reason: banned ? 'user_banned' : 'user_unbanned',
        memberId: user.memberId,
      });

      res.json({
        success: true,
        message: banned
          ? `${user.name} (${user.memberId}) को बैन कर दिया गया।`
          : `${user.name} (${user.memberId}) को अनबैन कर दिया गया।`,
        user: sanitizeUser(user),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'बैन स्टेटस अपडेट करने में त्रुटि: ' + err.message });
    }
  });

  // ==================== MASTER-ONLY PER-USER CONTROL ACCESS & PASSWORD ====================
  app.post('/api/admin/user/:memberId/control-access', requireMasterAuth, (req: Request, res: Response) => {
    try {
      const targetId = String(req.params.memberId || '').trim().toUpperCase();
      const { canAccessControl, controlPassword, clearControlPassword } = req.body || {};
      const db = readDb();
      const user = db.users.find((u) => u.memberId.toUpperCase() === targetId);
      if (!user) {
        return res.status(404).json({ success: false, message: 'यूज़र नहीं मिला।' });
      }

      if (typeof canAccessControl === 'boolean') {
        user.canAccessControl = canAccessControl;
      }

      if (clearControlPassword === true) {
        delete user.controlPasswordHash;
        revokeDelegatedTokensForMember(user.memberId);
      } else if (typeof controlPassword === 'string' && controlPassword.trim().length > 0) {
        const cleanPwd = controlPassword.trim();
        if (cleanPwd.length < 4 || cleanPwd.length > 100) {
          return res.status(400).json({
            success: false,
            message: 'Control Password कम से कम 4 अक्षरों का होना चाहिए।',
          });
        }
        // Store strictly as salted scrypt hash — NEVER plaintext anywhere
        user.controlPasswordHash = hashPassword(cleanPwd);
        revokeDelegatedTokensForMember(user.memberId);
      }

      if (!user.canAccessControl) {
        revokeDelegatedTokensForMember(user.memberId);
      }

      user.controlAccessUpdatedAt = new Date().toISOString();
      writeDb(db);

      // Push live user update so the member's Header shows/hides Control button automatically
      sendToMemberSockets(user.memberId, {
        type: 'user_updated',
        user: sanitizeUser(user),
      });
      broadcastToAdminSockets({
        type: 'admin_sync',
        reason: 'control_access_updated',
        memberId: user.memberId,
      });

      appendAuditLog(db, {
        eventType: 'verification',
        status: 'success',
        memberId: user.memberId,
        memberName: user.name,
        reason: `Master updated Control Access — Button: ${user.canAccessControl ? 'ON' : 'OFF'} | Password: ${user.controlPasswordHash ? 'SET (Encrypted)' : 'NONE'}`,
        source: 'server',
      });
      writeDb(db);

      res.json({
        success: true,
        message: `${user.name} (${user.memberId}) की Control Access सेटिंग अपडेट हो गई।`,
        user: sanitizeUser(user),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        message: 'Control Access अपडेट में त्रुटि: ' + err.message,
      });
    }
  });

  // ==================== GOOGLE-FORM-STYLE PERMANENT RESPONSES INBOX ====================
  app.get('/api/admin/responses', requireAdminAuth, (_req: Request, res: Response) => {
    const db = readDb();
    const cfg = getAlertChannelConfig();
    const userMap = new Map(db.users.map((u) => [u.memberId.toUpperCase(), u]));
    const enriched = [...(db.formResponses || [])]
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .map((r) => {
        const liveUser = userMap.get(r.memberId.toUpperCase());
        return {
          ...r,
          verificationStatus: liveUser?.verificationStatus || r.verificationStatus,
          rejectionReason: liveUser?.verificationStatus === 'rejected' ? liveUser.rejectionReason || r.rejectionReason : undefined,
          paymentScreenshot: r.paymentScreenshot || liveUser?.paymentScreenshot || undefined,
          hasScreenshot: Boolean(r.paymentScreenshot || liveUser?.paymentScreenshot || r.hasScreenshot),
          utrNumber: r.utrNumber || liveUser?.utrNumber || undefined,
        };
      });

    res.json({
      success: true,
      responses: enriched,
      totalCount: enriched.length,
      unreadCount: enriched.filter((r) => !r.seenByAdmin).length,
      alertChannels: {
        telegramConfigured: cfg.telegramConfigured,
        webhookConfigured: cfg.webhookConfigured,
      },
    });
  });

  app.post('/api/admin/responses/mark-seen', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const { responseId, markAll } = req.body || {};
      const db = readDb();
      const nowIso = new Date().toISOString();
      let updated = 0;

      (db.formResponses || []).forEach((r) => {
        if (markAll || (responseId && r.responseId === responseId)) {
          if (!r.seenByAdmin) {
            r.seenByAdmin = true;
            r.seenAt = nowIso;
            updated++;
          }
        }
      });

      if (updated > 0) {
        writeDb(db);
        writeResponsesVault(db.formResponses);
      }

      res.json({
        success: true,
        updated,
        unreadCount: (db.formResponses || []).filter((r) => !r.seenByAdmin).length,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/admin/test-alert', async (req: Request, res: Response) => {
    try {
      const authHeader = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
      const token = authHeader || String(req.body?.token || '').trim();
      if (!isValidAdminToken(token)) {
        return res.status(401).json({ success: false, message: 'एडमिन सेशन अमान्य है। कृपया पुनः लॉगिन करें।' });
      }
      const cfg = getAlertChannelConfig();
      const sample: FormResponseRecord = {
        responseId: `TEST-${Date.now().toString().slice(-6)}`,
        memberId: 'EMO10ADMIN01',
        submissionType: 'registration',
        submittedAt: new Date().toISOString(),
        name: 'Test Alert Check (EmoneyO)',
        email: 'In-App Support Desk',
        phone: '8877490845',
        sponsorId: 'EMO10ADMIN01',
        sponsorName: 'EmoneyO Official Head Office',
        planId: 'normal_10',
        planName: 'EmoneyO Normal Starter (₹10)',
        planAmount: 10,
        paymentAddress: '8877490845@spicepay',
        hasScreenshot: true,
        verificationStatus: 'pending',
        deviceSummary: 'Admin Control Panel · Test Ping',
        seenByAdmin: true,
      };
      const ext = await dispatchExternalAdminAlert(sample);
      broadcastToAdminSockets({
        type: 'test_alert',
        message: 'लाइव एडमिन अलर्ट चैनल सक्रिय है (WebSocket connected)!',
        timestamp: sample.submittedAt,
      });
      res.json({
        success: true,
        realtimeWs: true,
        telegramConfigured: cfg.telegramConfigured,
        telegramSent: ext.telegramSent,
        webhookConfigured: cfg.webhookConfigured,
        webhookSent: ext.webhookSent,
        message:
          ext.telegramSent || ext.webhookSent
            ? 'टेस्ट अलर्ट लाइव पैनल व आपके कॉन्फ़िगर किए गए बाहरी चैनल पर सफलतापूर्वक भेजा गया!'
            : 'इन-ऐप लाइव अलर्ट सक्रिय है। फ़ोन पर Telegram अलर्ट के लिए सर्वर Env में TELEGRAM_BOT_TOKEN व TELEGRAM_ADMIN_CHAT_ID जोड़ें।',
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // Audit Logs Read & Append Endpoints
  app.get('/api/admin/audit-logs', requireAdminAuth, (_req: Request, res: Response) => {
    const db = readDb();
    const sorted = [...(db.auditLogs || [])].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    res.json({ success: true, auditLogs: sorted });
  });

  app.post('/api/audit-logs', (req: Request, res: Response) => {
    try {
      const incoming = req.body;
      if (!incoming || !incoming.eventType) {
        return res.status(400).json({ success: false, message: 'अमान्य ऑडिट लॉग डेटा।' });
      }
      const db = readDb();
      if (incoming.id && (db.auditLogs || []).some((l) => l.id === incoming.id)) {
        return res.json({ success: true, duplicate: true });
      }
      const saved = appendAuditLog(db, incoming);
      writeDb(db);
      res.json({ success: true, entry: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/admin/user-audit/:memberId', requireAdminAuth, (req: Request, res: Response) => {
    const { memberId } = req.params;
    const db = readDb();
    const user = db.users.find((u) => u.memberId.toUpperCase() === memberId.trim().toUpperCase());
    if (!user) return res.status(404).json({ success: false, message: 'यूजर नहीं मिला।' });

    const userReferrals = db.users.filter((u) => u.sponsorId.toUpperCase() === user.memberId.toUpperCase());
    const userSponsor = db.users.find((u) => u.memberId.toUpperCase() === user.sponsorId.toUpperCase());

    res.json({
      success: true,
      user: sanitizeUser(user),
      sponsor: userSponsor
        ? {
            memberId: userSponsor.memberId,
            name: userSponsor.name,
            phone: userSponsor.phone,
            email: userSponsor.email,
          }
        : null,
      referralsCount: userReferrals.length,
      approvedReferralsCount: userReferrals.filter((r) => r.verificationStatus === 'approved').length,
    });
  });

  app.put('/api/admin/settings', requireMasterAuth, (req: Request, res: Response) => {
    try {
      const updates = { ...(req.body || {}) };
      const db = readDb();
      if (Array.isArray(updates.homeSliderPhotos) && updates.homeSliderPhotos.length > 7) {
        updates.homeSliderPhotos = updates.homeSliderPhotos.slice(0, 7);
      }
      if (typeof updates.adminPassword === 'string' && updates.adminPassword.trim().length > 0) {
        updates.adminPassword = hashPassword(updates.adminPassword.trim());
      } else {
        delete updates.adminPassword;
      }
      db.settings = {
        ...db.settings,
        ...updates,
      };
      writeDb(db);
      const { adminPassword: _, ...safeSettings } = db.settings;
      broadcastToAdminSockets({ type: 'admin_sync', reason: 'settings' });
      res.json({ success: true, message: 'सेटिंग्स सफलतापूर्वक सहेजी गईं!', settings: safeSettings });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'सेटिंग्स अपडेट में त्रुटि: ' + err.message });
    }
  });

  // Non-destructive UNION MERGE from Firebase Firestore / JSON backup (NEVER deletes existing users)
  app.post('/api/admin/cloud-merge', requireMasterAuth, (req: Request, res: Response) => {
    try {
      const {
        users: incomingUsers,
        messages: incomingMsgs,
        directMessages: incomingDms,
        contactInquiries: incomingContacts,
        auditLogs: incomingAuditLogs,
        settings: incomingSettings,
      } = req.body || {};
      const db = readDb();
      let addedUsers = 0;
      let updatedUsers = 0;

      if (Array.isArray(incomingUsers)) {
        for (const inc of incomingUsers) {
          if (!inc || !inc.memberId) continue;
          const cleanId = String(inc.memberId).trim().toUpperCase();
          const incPhone = normalizePhone(inc.phone || '');
          const incEmail = String(inc.email || '').trim().toLowerCase();
          const idx = db.users.findIndex(
            (u) =>
              u.memberId.toUpperCase() === cleanId ||
              (isValidTenDigitPhone(incPhone) && normalizePhone(u.phone) === incPhone && u.email.trim().toLowerCase() === incEmail)
          );
          if (idx === -1) {
            const newRec: UserRecord = {
              ...inc,
              memberId: cleanId,
              password: hashPassword(inc.password || crypto.randomBytes(12).toString('hex')),
              securityQuestion: inc.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
              securityAnswer: inc.securityAnswer || 'delhi',
              privacySettings: inc.privacySettings || { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
              friends: Array.isArray(inc.friends) ? inc.friends : [],
              friendRequestsSent: Array.isArray(inc.friendRequestsSent) ? inc.friendRequestsSent : [],
              friendRequestsReceived: Array.isArray(inc.friendRequestsReceived) ? inc.friendRequestsReceived : [],
              profileViewsCount: typeof inc.profileViewsCount === 'number' ? inc.profileViewsCount : 0,
              profileViewers: Array.isArray(inc.profileViewers) ? inc.profileViewers : [],
              editHistory: Array.isArray(inc.editHistory) ? inc.editHistory : [],
              originalRegistration: inc.originalRegistration || {
                name: inc.name || cleanId,
                email: inc.email || '',
                phone: inc.phone || '',
                paymentAddress: inc.paymentAddress || '',
                planId: inc.planId || 'normal_10',
                sponsorId: inc.sponsorId || 'EMO10ADMIN01',
                date: inc.registrationDate || new Date().toISOString(),
              },
            };
            db.users.push(newRec);
            writeSeparatedMemberVaults(newRec);
            addedUsers++;
          } else {
            const existing = db.users[idx];
            // Non-destructive enrichment: fill missing fields & protect verification status monotonically
            if (!existing.profilePic && inc.profilePic) existing.profilePic = inc.profilePic;
            if (!existing.paymentScreenshot && inc.paymentScreenshot) existing.paymentScreenshot = inc.paymentScreenshot;
            const incPayTs = String(inc.paymentSubmittedAt || '');
            const existingPayTs = String(existing.paymentSubmittedAt || '');
            const existingStatusTs = String(existing.statusUpdatedAt || '');
            if (inc.utrNumber && (!existing.utrNumber || (incPayTs && (!existingPayTs || incPayTs > existingPayTs)))) {
              existing.utrNumber = inc.utrNumber;
              if (inc.paymentScreenshot) existing.paymentScreenshot = inc.paymentScreenshot;
              if (inc.paymentSubmittedAt) existing.paymentSubmittedAt = inc.paymentSubmittedAt;
              if (existing.verificationStatus === 'rejected' && (!existingStatusTs || incPayTs > existingStatusTs)) {
                existing.verificationStatus = 'pending';
                existing.canShareReferral = false;
                existing.rejectionReason = undefined;
                existing.statusUpdatedAt = incPayTs || new Date().toISOString();
              }
            }
            if (!existing.bio && inc.bio) existing.bio = inc.bio;

            // Monotonic status precedence: stale 'pending' snapshots must never downgrade an approved/rejected account
            const incStatusTs = String(inc.statusUpdatedAt || '');
            const incStatus = inc.verificationStatus;
            if (existing.verificationStatus === 'approved') {
              if (incStatus === 'rejected' && incStatusTs && (!existingStatusTs || incStatusTs > existingStatusTs)) {
                existing.verificationStatus = 'rejected';
                existing.canShareReferral = false;
                existing.rejectionReason = inc.rejectionReason || existing.rejectionReason;
                existing.statusUpdatedAt = incStatusTs;
              }
            } else if (incStatusTs && (!existingStatusTs || incStatusTs > existingStatusTs)) {
              if (incStatus === 'approved' || incStatus === 'rejected') {
                existing.verificationStatus = incStatus;
                existing.canShareReferral = incStatus === 'approved';
                existing.rejectionReason =
                  incStatus === 'rejected' ? inc.rejectionReason || existing.rejectionReason : undefined;
                existing.statusUpdatedAt = incStatusTs;
              }
            } else if (!existingStatusTs) {
              if (existing.verificationStatus === 'pending' && (incStatus === 'approved' || incStatus === 'rejected')) {
                existing.verificationStatus = incStatus;
                existing.canShareReferral = incStatus === 'approved';
                existing.rejectionReason = incStatus === 'rejected' ? inc.rejectionReason : undefined;
              } else if (existing.verificationStatus === 'rejected' && incStatus === 'approved') {
                existing.verificationStatus = 'approved';
                existing.canShareReferral = true;
                existing.rejectionReason = undefined;
              }
            }
            if (existing.verificationStatus === 'approved') {
              existing.canShareReferral = true;
              existing.rejectionReason = undefined;
            } else if (!existing.rejectionReason && existing.verificationStatus === 'rejected' && inc.rejectionReason) {
              existing.rejectionReason = inc.rejectionReason;
            }
            if (inc.password && (!existing.password || verifyPassword('Password@123', existing.password))) {
              existing.password = hashPassword(inc.password);
            }
            db.users[idx] = existing;
            writeSeparatedMemberVaults(existing);
            updatedUsers++;
          }
        }
      }

      if (Array.isArray(incomingMsgs)) {
        const existingIds = new Set(db.messages.map((m) => m.id));
        for (const m of incomingMsgs) {
          if (m && m.id && !existingIds.has(m.id)) {
            db.messages.push(m);
            existingIds.add(m.id);
          }
        }
      }

      if (Array.isArray(incomingDms)) {
        const existingDmIds = new Set(db.directMessages.map((m) => m.id));
        for (const m of incomingDms) {
          if (m && m.id && !existingDmIds.has(m.id)) {
            db.directMessages.push(m);
            existingDmIds.add(m.id);
          }
        }
      }

      if (Array.isArray(incomingContacts)) {
        const existingCntIds = new Set(db.contactInquiries.map((c) => c.id));
        for (const c of incomingContacts) {
          if (c && c.id && !existingCntIds.has(c.id)) {
            db.contactInquiries.push(c);
            existingCntIds.add(c.id);
          }
        }
      }

      if (Array.isArray(incomingAuditLogs)) {
        if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
        const existingAuditIds = new Set(db.auditLogs.map((a) => a.id));
        for (const a of incomingAuditLogs) {
          if (a && a.id && !existingAuditIds.has(a.id)) {
            db.auditLogs.push(a);
            existingAuditIds.add(a.id);
          }
        }
        db.auditLogs.sort((x, y) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime());
        if (db.auditLogs.length > 1000) db.auditLogs = db.auditLogs.slice(0, 1000);
      }

      if (incomingSettings && typeof incomingSettings === 'object') {
        const { adminPassword: _, ...safeIncoming } = incomingSettings;
        db.settings = {
          ...db.settings,
          ...safeIncoming,
        };
      }

      // Non-destructively merge any incoming formResponses and backfill newly merged users
      const newlyAddedResponses: FormResponseRecord[] = [];
      if (Array.isArray(req.body?.formResponses)) {
        const knownRespIds = new Set((db.formResponses || []).map((r) => r.responseId));
        for (const incResp of req.body.formResponses) {
          if (incResp && incResp.responseId && !knownRespIds.has(incResp.responseId)) {
            db.formResponses.push(incResp);
            knownRespIds.add(incResp.responseId);
            newlyAddedResponses.push(incResp);
          }
        }
      }
      const prevRespCount = (db.formResponses || []).length;
      if (backfillMissingResponses(db) || newlyAddedResponses.length > 0) {
        writeResponsesVault(db.formResponses);
      }
      if (addedUsers > 0 && db.formResponses.length > prevRespCount) {
        const latestSynced = db.formResponses[0];
        if (latestSynced) {
          notifyAdminsOfNewResponse(db, latestSynced);
        }
      }

      writeDb(db);
      if (addedUsers > 0 || updatedUsers > 0 || newlyAddedResponses.length > 0) {
        broadcastToAdminSockets({ type: 'admin_sync', reason: 'cloud_merge', addedUsers, updatedUsers });
      }
      res.json({
        success: true,
        addedUsers,
        updatedUsers,
        totalUsers: db.users.length,
        totalResponses: (db.formResponses || []).length,
        users: db.users.map(sanitizeUser),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'क्लाउड मर्ज में त्रुटि: ' + err.message });
    }
  });

  // Restore a single cloud-verified member into container cache and issue active session
  app.post('/api/auth/cloud-restore', (req: Request, res: Response) => {
    try {
      const { user: incUser, deviceInfo, preserveSessionId } = req.body || {};
      if (!incUser || !incUser.memberId) {
        return res.status(400).json({ success: false, message: 'क्लाउड यूजर डेटा अमान्य है।' });
      }
      const db = readDb();
      const cleanId = String(incUser.memberId).trim().toUpperCase();
      let idx = db.users.findIndex((u) => u.memberId.toUpperCase() === cleanId);
      const newSessionId =
        preserveSessionId && incUser.activeSessionId
          ? String(incUser.activeSessionId)
          : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      let createdNewUser = false;
      let mergedNewPaymentProof = false;

      if (idx === -1) {
        const isOfficialAdminSeed = cleanId === 'EMO10ADMIN01';
        if (isOfficialAdminSeed) {
          return res.status(403).json({ success: false, message: 'यह आईडी आरक्षित है।' });
        }
        const restored: UserRecord = {
          ...incUser,
          memberId: cleanId,
          password: hashPassword(incUser.password || crypto.randomBytes(12).toString('hex')),
          // Security: never trust client-provided approval or ban flag on unauthenticated auto-sync restore
          verificationStatus: 'pending',
          isBanned: false,
          bannedAt: undefined,
          banReason: undefined,
          canShareReferral: false,
          securityQuestion: incUser.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
          securityAnswer: incUser.securityAnswer || 'delhi',
          privacySettings: incUser.privacySettings || { hidePhone: false, hidePayment: false, hideEmail: false, hideSponsor: false },
          friends: Array.isArray(incUser.friends) ? incUser.friends : [],
          friendRequestsSent: Array.isArray(incUser.friendRequestsSent) ? incUser.friendRequestsSent : [],
          friendRequestsReceived: Array.isArray(incUser.friendRequestsReceived) ? incUser.friendRequestsReceived : [],
          profileViewsCount: typeof incUser.profileViewsCount === 'number' ? incUser.profileViewsCount : 0,
          profileViewers: Array.isArray(incUser.profileViewers) ? incUser.profileViewers : [],
          editHistory: Array.isArray(incUser.editHistory) ? incUser.editHistory : [],
          activeDevices: deviceInfo ? [{ ...deviceInfo, lastActive: new Date().toISOString(), isCurrent: true }] : (incUser.activeDevices || []),
          activeSessionId: newSessionId,
          originalRegistration: incUser.originalRegistration || {
            name: incUser.name || cleanId,
            email: incUser.email || '',
            phone: incUser.phone || '',
            paymentAddress: incUser.paymentAddress || '',
            planId: incUser.planId || 'normal_10',
            sponsorId: incUser.sponsorId || 'EMO10ADMIN01',
            date: incUser.registrationDate || new Date().toISOString(),
          },
        };
        db.users.push(restored);
        idx = db.users.length - 1;
        createdNewUser = true;
      } else {
        if (db.users[idx].isBanned) {
          return res.status(403).json({
            success: false,
            banned: true,
            message: `आपका अकाउंट एडमिन द्वारा निलंबित (Banned) कर दिया गया है।${db.users[idx].banReason ? ` कारण: ${db.users[idx].banReason}` : ''}`,
          });
        }
        db.users[idx].activeSessionId = newSessionId;
        const incomingUtr = typeof incUser.utrNumber === 'string' ? incUser.utrNumber.trim().toUpperCase() : '';
        const incomingSs = typeof incUser.paymentScreenshot === 'string' ? incUser.paymentScreenshot : '';
        if (incomingUtr && incomingUtr !== (db.users[idx].utrNumber || '')) {
          db.users[idx].utrNumber = incomingUtr;
          db.users[idx].paymentSubmittedAt = incUser.paymentSubmittedAt || new Date().toISOString();
          mergedNewPaymentProof = true;
        }
        if (incomingSs && !db.users[idx].paymentScreenshot) {
          db.users[idx].paymentScreenshot = incomingSs;
          db.users[idx].paymentSubmittedAt = incUser.paymentSubmittedAt || new Date().toISOString();
          mergedNewPaymentProof = true;
        }
        if (deviceInfo) {
          if (!db.users[idx].activeDevices) db.users[idx].activeDevices = [];
          db.users[idx].activeDevices!.forEach((d) => { d.isCurrent = d.deviceId === deviceInfo.deviceId; });
          if (!db.users[idx].activeDevices!.some((d) => d.deviceId === deviceInfo.deviceId)) {
            db.users[idx].activeDevices!.unshift({ ...deviceInfo, lastActive: new Date().toISOString(), isCurrent: true });
          }
        }
      }

      let syncedResponseRecord: FormResponseRecord | null = null;
      if (createdNewUser) {
        const alreadyHasResponse = (db.formResponses || []).some(
          (r) => r.memberId.toUpperCase() === cleanId && r.submissionType === 'registration'
        );
        if (!alreadyHasResponse) {
          syncedResponseRecord = createFormResponse(db, db.users[idx], {
            submissionType: 'registration',
            deviceInfo,
            sourceHost: String(req.headers.origin || req.headers.host || ''),
            submittedAt: db.users[idx].registrationDate || new Date().toISOString(),
          });
        }
      } else if (mergedNewPaymentProof) {
        syncedResponseRecord = createFormResponse(db, db.users[idx], {
          submissionType: 'payment_utr',
          deviceInfo,
          sourceHost: String(req.headers.origin || req.headers.host || ''),
          submittedAt: db.users[idx].paymentSubmittedAt || new Date().toISOString(),
        });
      }

      appendAuditLog(db, {
        eventType: createdNewUser ? 'registration' : 'session_restore',
        status: db.users[idx].verificationStatus === 'rejected' ? 'rejected' : 'success',
        memberId: db.users[idx].memberId,
        memberName: db.users[idx].name,
        email: db.users[idx].email,
        phone: db.users[idx].phone,
        reason: createdNewUser
          ? 'ऑटो-सिंक द्वारा नया रजिस्ट्रेशन सर्वर व एडमिन पैनल में दर्ज हुआ'
          : mergedNewPaymentProof
          ? 'ऑटो-सिंक द्वारा पेमेंट UTR/स्क्रीनशॉट एडमिन पैनल में अपडेट हुआ'
          : 'क्लाउड / लोकल कैश से सेशन रीस्टोर किया गया',
        deviceInfo,
        source: 'server',
      });
      writeDb(db);
      writeSeparatedMemberVaults(db.users[idx]);
      if (syncedResponseRecord) {
        writeResponsesVault(db.formResponses);
        notifyAdminsOfNewResponse(db, syncedResponseRecord);
      }
      if (createdNewUser || mergedNewPaymentProof) {
        broadcastToAdminSockets({
          type: 'admin_sync',
          reason: createdNewUser ? 'auto_sync_registration' : 'auto_sync_payment_utr',
          memberId: cleanId,
        });
      }
      res.json({
        success: true,
        sessionId: newSessionId,
        responseId: syncedResponseRecord?.responseId,
        user: sanitizeUser(db.users[idx]),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'क्लाउड रिस्टोर त्रुटि: ' + err.message });
    }
  });

  // ==================== ADMIN-USER SUPPORT CHAT ====================
  app.get('/api/chat/all', (_req: Request, res: Response) => {
    const db = readDb();
    res.json({ success: true, messages: db.messages });
  });

  app.get('/api/chat/:memberId', (req: Request, res: Response) => {
    const { memberId } = req.params;
    const db = readDb();
    const chat = db.messages.filter((m) => m.memberId.toUpperCase() === memberId.trim().toUpperCase());
    res.json({ success: true, messages: chat });
  });

  app.post('/api/chat/read', (req: Request, res: Response) => {
    try {
      const { memberId, reader } = req.body;
      const db = readDb();
      let updatedCount = 0;
      db.messages.forEach((m) => {
        if (m.memberId.toUpperCase() === memberId.trim().toUpperCase()) {
          if ((reader === 'admin' && m.sender === 'user') || (reader === 'user' && m.sender === 'admin')) {
            if (!m.read) {
              m.read = true;
              updatedCount++;
            }
          }
        }
      });
      if (updatedCount > 0) writeDb(db);
      res.json({ success: true, updatedCount });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/chat', (req: Request, res: Response) => {
    try {
      const { memberId, sender, text, imageUrl, videoUrl, linkUrl } = req.body;
      if (!memberId || (!text && !imageUrl && !videoUrl && !linkUrl)) {
        return res.status(400).json({ success: false, message: 'मेसेज, फोटो अथवा वीडियो अनिवार्य है।' });
      }
      const db = readDb();
      const newMessage: ChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        memberId: memberId.trim().toUpperCase(),
        sender: sender === 'admin' ? 'admin' : 'user',
        text: (text || '').trim(),
        imageUrl: imageUrl || undefined,
        videoUrl: videoUrl || undefined,
        linkUrl: linkUrl || undefined,
        timestamp: new Date().toISOString(),
        read: false,
      };
      db.messages.push(newMessage);
      writeDb(db);
      broadcastToAdminSockets({
        type: 'admin_sync',
        reason: 'chat',
        memberId: newMessage.memberId,
      });
      res.json({ success: true, message: newMessage });
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'मेसेज भेजने में त्रुटि: ' + err.message });
    }
  });

  // Ensure unmatched /api/* endpoints return JSON 404 instead of SPA index.html
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ success: false, message: 'API endpoint not found.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const docsDir = path.resolve(__dirname, 'docs');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
  const hasBuiltDocs = fs.existsSync(path.join(docsDir, 'index.html'));
  const isRunningUnderTsx =
    process.execArgv.some((arg) => arg.includes('tsx')) ||
    process.argv.some((arg) => arg.includes('tsx'));
  const shouldServeStatic =
    hasBuiltDist &&
    (process.env.NODE_ENV === 'production' ||
      (process.env.NODE_ENV !== 'development' && !isRunningUnderTsx));

  const mountStaticDir = (dir: string) => {
    app.use(express.static(dir, { maxAge: '1h' }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(dir, 'index.html'));
    });
  };

  if (shouldServeStatic) {
    mountStaticDir(distDir);
  } else {
    try {
      // Dynamic import so production runtime avoids loading Vite dev server in memory
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      if (hasBuiltDist) {
        console.warn('Vite dev server unavailable, serving built dist/ instead:', viteErr);
        mountStaticDir(distDir);
      } else if (hasBuiltDocs) {
        console.warn('Vite dev server unavailable, serving built docs/ instead:', viteErr);
        mountStaticDir(docsDir);
      } else {
        throw viteErr;
      }
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`EMO Platform Server + WebSocket running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down server cleanly...`);
    try {
      wss.close();
    } catch {
      // ignore WebSocket close errors during shutdown
    }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
