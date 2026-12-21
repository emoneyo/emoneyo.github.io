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

export type AvatarFrameType =
  | 'rainbow_vortex'
  | 'eclipse_halo'
  | 'cyber_storm'
  | 'royal_gold_wings'
  | 'arcana_portal'
  | 'elemental_ice'
  | 'mixed_neon'
  | 'celestial_wings'
  | 'phoenix_flame'
  | 'ruby_empress'
  | 'sapphire_thunder'
  | 'holographic_3d'
  | 'rose_gold_luxe'
  | 'jade_dragon'
  | 'auric_aurora'
  | 'obsidian_prism'
  | 'fire'
  | 'gold'
  | 'water'
  | 'cyber'
  | 'diamond'
  | 'galaxy'
  | 'emerald'
  | 'rainbow'
  | 'classic';

export interface ProfileViewRecord {
  viewerId: string;
  viewerName: string;
  viewerUsername?: string;
  viewerPic?: string;
  viewerFrame?: AvatarFrameType;
  timestamp: string;
}

export interface User {
  memberId: string;
  responseId?: string;
  username?: string;
  name: string;
  email: string;
  phone: string;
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
  avatar?: string;
  personalQrLink?: string;
  avatarFrame?: AvatarFrameType;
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
  hasControlPassword?: boolean;
  controlAccessUpdatedAt?: string;
  registrationDate: string;
  securityQuestion?: string;
  securityAnswer?: string;
  editHistory?: Array<{
    timestamp: string;
    field: string;
    oldValue: any;
    newValue: any;
  }>;
  originalRegistration?: {
    name: string;
    email: string;
    phone: string;
    paymentAddress: string;
    planId: string;
    sponsorId: string;
    date: string;
  };
}

export interface PlanService {
  id: string;
  category: 'normal' | 'fast';
  title: string;
  price: number;
  benefits: string[];
  perDownline?: number;
  levels?: Array<{ level: number; amount: number }>;
}

export interface LeaderProfile {
  name: string;
  role: string;
  bio: string;
  contact: string;
  dp: string;
}

export interface HomeSliderPhoto {
  id: string;
  imageUrl: string;
  caption?: string;
  linkUrl?: string;
}

export interface SystemSettings {
  helplineEmail: string;
  telegramChannel: string;
  showWhatsApp: boolean;
  whatsAppNumber: string;
  upiId: string;
  upiName: string;
  announcementText: string;
  announcementSpeed: 'slow' | 'normal' | 'fast';
  services: PlanService[];
  leaderProfiles?: {
    founder: LeaderProfile;
    support: LeaderProfile;
  };
  homeSliderPhotos?: HomeSliderPhoto[];
  googleSheetId?: string;
  googleSheetTitle?: string;
  googleSheetUpdatedAt?: string;
}

export interface ChatMessage {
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

export interface DirectMessage {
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

export interface SocialGroup {
  id: string;
  name: string;
  description?: string;
  avatarEmoji?: string;
  createdBy: string;
  members: string[];
  createdAt: string;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderUsername?: string;
  senderPic?: string;
  senderFrame?: AvatarFrameType;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  timestamp: string;
  readBy?: string[];
}

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorPic?: string;
  authorFrame?: AvatarFrameType;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  likes: string[]; // memberIds who liked
  commentsCount?: number;
  createdAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'new' | 'resolved';
}

export interface ReferralMember {
  memberId: string;
  name: string;
  username?: string;
  planName: string;
  planAmount: number;
  joiningDate: string;
  status: 'pending' | 'approved' | 'rejected';
  level: number;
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

export interface IncompleteRegistrationRecord {
  tempId: string;
  createdAt: string;
  reason: string;
  status: 'incomplete' | 'local_only';
  payload: any;
  user?: User;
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

