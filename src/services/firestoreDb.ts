import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  handleFirestoreError,
  isQuotaExceededError,
  isVerifiedAdminAuthUser,
  OperationType,
} from '../firebase';
import type { FormResponseRecord, User } from '../types';

const ID_CLEAN_RE = /[^a-zA-Z0-9_\-]/g;

function sanitizeDocId(raw: string, fallbackPrefix: string, maxLen: number): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(ID_CLEAN_RE, '')
    .slice(0, maxLen);
  if (cleaned.length >= 4) return cleaned;
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `${fallbackPrefix}-${suffix}`.slice(0, maxLen);
}

function clipStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = String(val ?? '').trim();
  if (!str) return fallback;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function toIsoFromMaybeTimestamp(val: unknown, fallback: string): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    try {
      return (val as Timestamp).toDate().toISOString();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Compresses large base64 data URLs (e.g. phone screenshots or profile avatars)
 * on an offscreen canvas so every Firestore document stays well under both the
 * blueprint maxLength and Firestore's 1 MB hard document size limit.
 */
export async function compactDataUrlForFirestore(
  rawUrl: string | undefined,
  maxChars: number,
  maxDim = 900
): Promise<string | undefined> {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (!trimmed.startsWith('data:image/')) {
    return trimmed.length <= maxChars ? trimmed : undefined;
  }
  if (trimmed.length <= maxChars) return trimmed;
  if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;

  return new Promise<string | undefined>((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const scales = [1, 0.78, 0.58, 0.42];
          const qualities = [0.72, 0.56, 0.42, 0.3];
          for (let i = 0; i < scales.length; i++) {
            const baseScale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const s = baseScale * scales[i];
            const w = Math.max(120, Math.round(img.width * s));
            const h = Math.max(120, Math.round(img.height * s));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) continue;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const candidate = canvas.toDataURL('image/jpeg', qualities[i]);
            if (candidate.length <= maxChars) {
              resolve(candidate);
              return;
            }
          }
          resolve(undefined);
        } catch {
          resolve(undefined);
        }
      };
      img.onerror = () => resolve(undefined);
      img.src = trimmed;
    } catch {
      resolve(undefined);
    }
  });
}

export interface CloudRegistrationInput {
  responseId: string;
  memberId: string;
  submissionType: 'registration' | 'sponsor_join' | 'payment_utr' | 'cloud_sync';
  submittedAt: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  sponsorId: string;
  sponsorName?: string;
  planId: string;
  planName: string;
  planAmount: number;
  paymentAddress: string;
  accountHolderType?: 'self' | 'parent';
  utrNumber?: string;
  hasScreenshot?: boolean;
  paymentScreenshot?: string;
  profilePic?: string;
  personalQrLink?: string;
  avatarFrame?: string;
  securityQuestion?: string;
  deviceSummary?: string;
  sourceHost?: string;
  registeredBySponsor?: boolean;
}

/**
 * Submits a user's registration / sponsor-join / UTR update form to the
 * write-only `registrationInbox/{responseId}` Firestore collection.
 * Works from ANY user device (mobile, tablet, desktop, Cloud Run, GitHub Pages)
 * without storing raw passwords or exposing any PII publicly.
 */
export async function submitRegistrationToCloud(
  input: CloudRegistrationInput
): Promise<{ success: boolean; responseId: string; quotaExceeded?: boolean; error?: string }> {
  const safeResponseId = sanitizeDocId(input.responseId, 'RSP', 120);
  const safeMemberId = sanitizeDocId(input.memberId.toUpperCase(), 'EMO', 64);
  const docPath = `registrationInbox/${safeResponseId}`;

  try {
    const compactShot = await compactDataUrlForFirestore(input.paymentScreenshot, 330000, 960);
    const compactAvatar = await compactDataUrlForFirestore(input.profilePic, 165000, 420);

    const payload: Record<string, unknown> = {
      responseId: safeResponseId,
      memberId: safeMemberId,
      submissionType:
        input.submissionType === 'sponsor_join' ||
        input.submissionType === 'payment_utr' ||
        input.submissionType === 'cloud_sync'
          ? input.submissionType
          : 'registration',
      submittedAt: clipStr(input.submittedAt, 64, new Date().toISOString()),
      name: clipStr(input.name, 120, 'EmoneyO Member'),
      email: clipStr(input.email, 160, 'member@emoneyo.local'),
      phone: clipStr(input.phone, 30, '0000000000'),
      sponsorId: clipStr(input.sponsorId.toUpperCase(), 64, 'EMO10ADMIN01'),
      planId: clipStr(input.planId, 40, 'normal_10'),
      planName: clipStr(input.planName, 120, 'EmoneyO Plan'),
      planAmount: Math.max(0, Math.min(100000, Number(input.planAmount) || 0)),
      paymentAddress: clipStr(input.paymentAddress, 160, 'pending@upi'),
      accountHolderType: input.accountHolderType === 'parent' ? 'parent' : 'self',
      hasScreenshot: Boolean(compactShot || input.hasScreenshot || input.paymentScreenshot),
      verificationStatus: 'pending',
      canShareReferral: false,
      seenByAdmin: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const username = clipStr(input.username, 40);
    if (username) payload.username = username;

    const sponsorName = clipStr(input.sponsorName, 120);
    if (sponsorName) payload.sponsorName = sponsorName;

    const utrNumber = clipStr(input.utrNumber, 80);
    if (utrNumber) payload.utrNumber = utrNumber.toUpperCase();

    if (compactShot) payload.paymentScreenshot = compactShot;
    if (compactAvatar) payload.profilePic = compactAvatar;

    const qrLink = clipStr(input.personalQrLink, 500);
    if (qrLink) payload.personalQrLink = qrLink;

    const frame = clipStr(input.avatarFrame, 60);
    if (frame) payload.avatarFrame = frame;

    const secQ = clipStr(input.securityQuestion, 200);
    if (secQ) payload.securityQuestion = secQ;

    const devSum = clipStr(input.deviceSummary, 400);
    if (devSum) payload.deviceSummary = devSum;

    const sourceHost = clipStr(
      input.sourceHost || (typeof window !== 'undefined' ? window.location.origin : ''),
      200
    );
    if (sourceHost) payload.sourceHost = sourceHost;

    if (typeof input.registeredBySponsor === 'boolean') {
      payload.registeredBySponsor = input.registeredBySponsor;
    }

    if (auth.currentUser?.uid && auth.currentUser.emailVerified) {
      const uid = clipStr(auth.currentUser.uid, 128);
      if (/^[a-zA-Z0-9_\-]+$/.test(uid)) {
        payload.submitterUid = uid;
      }
    }

    await setDoc(doc(db, 'registrationInbox', safeResponseId), payload);
    return { success: true, responseId: safeResponseId };
  } catch (err) {
    const info = buildFirestoreErrorInfo(err, OperationType.CREATE, docPath);
    console.error('Firestore Error: ', JSON.stringify(info));
    return {
      success: false,
      responseId: safeResponseId,
      quotaExceeded: isQuotaExceededError(err),
      error: info.error,
    };
  }
}

export interface CloudInboxDoc extends FormResponseRecord {
  profilePic?: string;
  personalQrLink?: string;
  avatarFrame?: string;
  securityQuestion?: string;
  registeredBySponsor?: boolean;
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: string;
  statusUpdatedAt?: string;
  canShareReferral?: boolean;
}

function mapInboxDocToRecord(raw: Record<string, any>, docId: string): CloudInboxDoc {
  const nowIso = new Date().toISOString();
  const submittedAt =
    typeof raw.submittedAt === 'string' && raw.submittedAt
      ? raw.submittedAt
      : toIsoFromMaybeTimestamp(raw.createdAt, nowIso);
  return {
    responseId: String(raw.responseId || docId),
    memberId: String(raw.memberId || '').toUpperCase(),
    submissionType:
      raw.submissionType === 'sponsor_join' ||
      raw.submissionType === 'payment_utr' ||
      raw.submissionType === 'cloud_sync'
        ? raw.submissionType
        : 'registration',
    submittedAt,
    name: String(raw.name || 'EmoneyO Member'),
    username: raw.username ? String(raw.username) : undefined,
    email: String(raw.email || ''),
    phone: String(raw.phone || ''),
    sponsorId: String(raw.sponsorId || 'EMO10ADMIN01').toUpperCase(),
    sponsorName: raw.sponsorName ? String(raw.sponsorName) : 'EmoneyO Sponsor',
    planId: String(raw.planId || 'normal_10'),
    planName: String(raw.planName || 'EmoneyO Plan'),
    planAmount: Number(raw.planAmount || 0),
    paymentAddress: String(raw.paymentAddress || ''),
    accountHolderType: raw.accountHolderType === 'parent' ? 'parent' : 'self',
    utrNumber: raw.utrNumber ? String(raw.utrNumber) : undefined,
    hasScreenshot: Boolean(raw.hasScreenshot || raw.paymentScreenshot),
    paymentScreenshot: raw.paymentScreenshot ? String(raw.paymentScreenshot) : undefined,
    verificationStatus:
      raw.verificationStatus === 'approved' || raw.verificationStatus === 'rejected'
        ? raw.verificationStatus
        : 'pending',
    rejectionReason: raw.rejectionReason ? String(raw.rejectionReason) : undefined,
    deviceSummary: raw.deviceSummary ? String(raw.deviceSummary) : undefined,
    sourceHost: raw.sourceHost ? String(raw.sourceHost) : undefined,
    seenByAdmin: Boolean(raw.seenByAdmin),
    seenAt: raw.seenAt ? String(raw.seenAt) : undefined,
    profilePic: raw.profilePic ? String(raw.profilePic) : undefined,
    personalQrLink: raw.personalQrLink ? String(raw.personalQrLink) : undefined,
    avatarFrame: raw.avatarFrame ? String(raw.avatarFrame) : undefined,
    securityQuestion: raw.securityQuestion ? String(raw.securityQuestion) : undefined,
    registeredBySponsor: Boolean(raw.registeredBySponsor),
    isBanned: Boolean(raw.isBanned),
    banReason: raw.banReason ? String(raw.banReason) : undefined,
    bannedAt: raw.bannedAt ? String(raw.bannedAt) : undefined,
    statusUpdatedAt: raw.statusUpdatedAt ? String(raw.statusUpdatedAt) : undefined,
    canShareReferral: Boolean(raw.canShareReferral || raw.verificationStatus === 'approved'),
  };
}

export function cloudInboxDocToUser(rec: CloudInboxDoc): User {
  return {
    memberId: rec.memberId.toUpperCase(),
    username: rec.username || rec.memberId.toLowerCase(),
    name: rec.name,
    email: rec.email,
    phone: rec.phone,
    paymentAddress: rec.paymentAddress,
    accountHolderType: rec.accountHolderType || 'self',
    planId: rec.planId,
    planName: rec.planName,
    planAmount: rec.planAmount,
    sponsorId: rec.sponsorId || 'EMO10ADMIN01',
    sponsorName: rec.sponsorName || 'EmoneyO Sponsor',
    profilePic: rec.profilePic || '',
    personalQrLink: rec.personalQrLink || '',
    avatarFrame: (rec.avatarFrame as User['avatarFrame']) || 'rainbow_vortex',
    privacySettings: {
      hidePhone: false,
      hidePayment: false,
      hideEmail: false,
      hideSponsor: false,
    },
    verificationStatus: rec.verificationStatus,
    rejectionReason: rec.verificationStatus === 'rejected' ? rec.rejectionReason : undefined,
    statusUpdatedAt: rec.statusUpdatedAt,
    canShareReferral: rec.verificationStatus === 'approved',
    isBanned: Boolean(rec.isBanned),
    banReason: rec.isBanned ? rec.banReason : undefined,
    bannedAt: rec.isBanned ? rec.bannedAt : undefined,
    paymentScreenshot: rec.paymentScreenshot,
    utrNumber: rec.utrNumber,
    paymentSubmittedAt: rec.paymentScreenshot || rec.utrNumber ? rec.submittedAt : undefined,
    responseId: rec.responseId,
    registrationDate: rec.submittedAt,
    registeredBySponsor: rec.registeredBySponsor,
    securityQuestion: rec.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
    activeDevices: rec.deviceSummary
      ? [
          {
            deviceId: `cloud-${rec.responseId}`,
            deviceName: rec.deviceSummary,
            deviceType: rec.deviceSummary.toLowerCase().includes('mobile') ? 'mobile' : 'desktop',
            browser: rec.sourceHost || 'Web Browser',
            os: 'Cloud Synced',
            lastActive: rec.submittedAt,
            isCurrent: false,
          },
        ]
      : [],
    editHistory: [],
    originalRegistration: {
      name: rec.name,
      email: rec.email,
      phone: rec.phone,
      paymentAddress: rec.paymentAddress,
      planId: rec.planId,
      sponsorId: rec.sponsorId || 'EMO10ADMIN01',
      date: rec.submittedAt,
    },
  };
}

function mapMemberDocToUser(raw: Record<string, any>, docId: string): User {
  const nowIso = new Date().toISOString();
  const regDate =
    typeof raw.registrationDate === 'string' && raw.registrationDate
      ? raw.registrationDate
      : toIsoFromMaybeTimestamp(raw.createdAt, nowIso);
  const memberId = String(raw.memberId || docId).toUpperCase();
  const status: User['verificationStatus'] =
    raw.verificationStatus === 'approved' || raw.verificationStatus === 'rejected'
      ? raw.verificationStatus
      : 'pending';
  return {
    memberId,
    username: raw.username ? String(raw.username) : memberId.toLowerCase(),
    name: String(raw.name || 'EmoneyO Member'),
    email: String(raw.email || ''),
    phone: String(raw.phone || ''),
    bio: raw.bio ? String(raw.bio) : undefined,
    coverTheme: raw.coverTheme ? String(raw.coverTheme) : undefined,
    paymentAddress: String(raw.paymentAddress || ''),
    accountHolderType: raw.accountHolderType === 'parent' ? 'parent' : 'self',
    planId: String(raw.planId || 'normal_10'),
    planName: String(raw.planName || `EmoneyO Plan (₹${Number(raw.planAmount || 0)})`),
    planAmount: Number(raw.planAmount || 0),
    sponsorId: String(raw.sponsorId || 'EMO10ADMIN01').toUpperCase(),
    sponsorName: raw.sponsorName ? String(raw.sponsorName) : 'EmoneyO Sponsor',
    profilePic: raw.profilePic ? String(raw.profilePic) : '',
    personalQrLink: raw.personalQrLink ? String(raw.personalQrLink) : '',
    avatarFrame: (raw.avatarFrame as User['avatarFrame']) || 'rainbow_vortex',
    privacySettings: {
      hidePhone: Boolean(raw.privacyHidePhone),
      hidePayment: Boolean(raw.privacyHidePayment),
      hideEmail: Boolean(raw.privacyHideEmail),
      hideSponsor: Boolean(raw.privacyHideSponsor),
    },
    verificationStatus: status,
    rejectionReason: status === 'rejected' && raw.rejectionReason ? String(raw.rejectionReason) : undefined,
    canShareReferral: Boolean(raw.canShareReferral || status === 'approved'),
    mustUpdatePassword: Boolean(raw.mustUpdatePassword),
    registeredBySponsor: Boolean(raw.registeredBySponsor),
    activeSessionId: raw.activeSessionId ? String(raw.activeSessionId) : undefined,
    profileViewsCount: Number(raw.profileViewsCount || 0),
    utrNumber: raw.utrNumber ? String(raw.utrNumber) : undefined,
    paymentSubmittedAt: raw.paymentSubmittedAt ? String(raw.paymentSubmittedAt) : undefined,
    paymentScreenshot: raw.paymentScreenshot ? String(raw.paymentScreenshot) : undefined,
    responseId: raw.responseId ? String(raw.responseId) : undefined,
    statusUpdatedAt: raw.statusUpdatedAt ? String(raw.statusUpdatedAt) : undefined,
    isBanned: Boolean(raw.isBanned),
    banReason: raw.isBanned && raw.banReason ? String(raw.banReason) : undefined,
    bannedAt: raw.isBanned && raw.bannedAt ? String(raw.bannedAt) : undefined,
    registrationDate: regDate,
    activeDevices: raw.deviceSummary
      ? [
          {
            deviceId: `cloud-${memberId}`,
            deviceName: String(raw.deviceSummary),
            deviceType: String(raw.deviceSummary).toLowerCase().includes('mobile') ? 'mobile' : 'desktop',
            browser: raw.sourceHost ? String(raw.sourceHost) : 'Web Browser',
            os: 'Cloud DB',
            lastActive: regDate,
            isCurrent: false,
          },
        ]
      : [],
    editHistory: [],
    originalRegistration: {
      name: String(raw.name || 'EmoneyO Member'),
      email: String(raw.email || ''),
      phone: String(raw.phone || ''),
      paymentAddress: String(raw.paymentAddress || ''),
      planId: String(raw.planId || 'normal_10'),
      sponsorId: String(raw.sponsorId || 'EMO10ADMIN01').toUpperCase(),
      date: regDate,
    },
  };
}

/**
 * Real-time listener on `registrationInbox` for the verified Admin.
 * Pushes brand-new registrations from ANY user device in < 1 second.
 */
export function subscribeAdminRegistrationInbox(
  onData: (items: CloudInboxDoc[], newlyAdded: CloudInboxDoc[]) => void,
  onError?: (errMessage: string, quotaExceeded: boolean) => void
): () => void {
  if (!isVerifiedAdminAuthUser()) return () => {};
  const path = 'registrationInbox';
  let isFirstSnapshot = true;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudInboxDoc[] = snapshot.docs.map((d) =>
        mapInboxDocToRecord(d.data() as Record<string, any>, d.id)
      );
      const newlyAdded: CloudInboxDoc[] = isFirstSnapshot
        ? []
        : snapshot
            .docChanges()
            .filter((ch) => ch.type === 'added')
            .map((ch) => mapInboxDocToRecord(ch.doc.data() as Record<string, any>, ch.doc.id));
      isFirstSnapshot = false;
      onData(items, newlyAdded);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info.error, isQuotaExceededError(error));
    }
  );
}

/**
 * Real-time listener on the permanent `members` master collection for the verified Admin.
 */
export function subscribeAdminMembers(
  onData: (members: User[]) => void,
  onError?: (errMessage: string, quotaExceeded: boolean) => void
): () => void {
  if (!isVerifiedAdminAuthUser()) return () => {};
  const path = 'members';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: User[] = snapshot.docs.map((d) =>
        mapMemberDocToUser(d.data() as Record<string, any>, d.id)
      );
      onData(list);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, path);
      console.error('Firestore Error: ', JSON.stringify(info));
      onError?.(info.error, isQuotaExceededError(error));
    }
  );
}

/**
 * Upserts a complete member record into `members/{memberId}` and its non-PII mirror
 * into `publicProfiles/{memberId}` (for sponsor card lookup & live approval/ban sync).
 * Admin-only write — validates strictly against `firebase-blueprint.json`.
 */
export async function adminSyncMemberToCloud(
  user: User,
  extras?: { deviceSummary?: string; sourceHost?: string }
): Promise<{ success: boolean; error?: string }> {
  if (!isVerifiedAdminAuthUser() || !auth.currentUser?.uid) {
    return { success: false, error: 'Admin Google session not active.' };
  }
  const safeMemberId = sanitizeDocId(user.memberId.toUpperCase(), 'EMO', 64);
  const memberPath = `members/${safeMemberId}`;
  const publicPath = `publicProfiles/${safeMemberId}`;
  const adminUid = auth.currentUser.uid;

  try {
    const memberRef = doc(db, 'members', safeMemberId);
    const existingSnap = await getDoc(memberRef);
    const existingData = existingSnap.exists() ? (existingSnap.data() as Record<string, any>) : null;

    const compactAvatar = await compactDataUrlForFirestore(user.profilePic, 165000, 420);
    const compactShot = await compactDataUrlForFirestore(user.paymentScreenshot, 330000, 960);

    const status: 'pending' | 'approved' | 'rejected' =
      user.verificationStatus === 'approved' || user.verificationStatus === 'rejected'
        ? user.verificationStatus
        : 'pending';

    const memberPayload: Record<string, unknown> = {
      memberId: safeMemberId,
      ownerUid: existingData?.ownerUid || adminUid,
      name: clipStr(user.name, 120, 'EmoneyO Member'),
      email: clipStr(user.email, 160, 'member@emoneyo.local'),
      phone: clipStr(user.phone, 30, '0000000000'),
      planId: clipStr(user.planId, 40, 'normal_10'),
      planAmount: Math.max(0, Math.min(100000, Number(user.planAmount) || 0)),
      sponsorId: clipStr((user.sponsorId || 'EMO10ADMIN01').toUpperCase(), 64, 'EMO10ADMIN01'),
      verificationStatus: status,
      canShareReferral: status === 'approved',
      isBanned: Boolean(user.isBanned),
      privacyHidePhone: Boolean(user.privacySettings?.hidePhone),
      privacyHidePayment: Boolean(user.privacySettings?.hidePayment),
      privacyHideEmail: Boolean(user.privacySettings?.hideEmail),
      privacyHideSponsor: Boolean(user.privacySettings?.hideSponsor),
      registrationDate: clipStr(user.registrationDate, 64, new Date().toISOString()),
      createdAt: existingData?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const optStr = (key: string, val: unknown, max: number) => {
      const s = clipStr(val, max);
      if (s) memberPayload[key] = s;
    };

    optStr('username', user.username, 40);
    optStr('paymentAddress', user.paymentAddress, 160);
    memberPayload.accountHolderType = user.accountHolderType === 'parent' ? 'parent' : 'self';
    optStr('planName', user.planName, 120);
    optStr('sponsorName', user.sponsorName, 120);
    optStr('bio', user.bio, 600);
    optStr('coverTheme', user.coverTheme, 120);
    if (compactAvatar) memberPayload.profilePic = compactAvatar;
    else if (existingData?.profilePic) memberPayload.profilePic = existingData.profilePic;
    optStr('personalQrLink', user.personalQrLink, 500);
    optStr('avatarFrame', user.avatarFrame, 60);
    if (status === 'rejected') {
      optStr('rejectionReason', user.rejectionReason, 400);
    }
    optStr('utrNumber', user.utrNumber || existingData?.utrNumber, 80);
    optStr('paymentSubmittedAt', user.paymentSubmittedAt || existingData?.paymentSubmittedAt, 64);
    if (compactShot) memberPayload.paymentScreenshot = compactShot;
    else if (existingData?.paymentScreenshot) memberPayload.paymentScreenshot = existingData.paymentScreenshot;
    optStr('responseId', user.responseId || existingData?.responseId, 128);
    optStr('statusUpdatedAt', user.statusUpdatedAt || new Date().toISOString(), 64);
    if (user.isBanned) {
      optStr('banReason', user.banReason, 400);
      optStr('bannedAt', user.bannedAt || new Date().toISOString(), 64);
    }
    optStr(
      'deviceSummary',
      extras?.deviceSummary || user.activeDevices?.[0]?.deviceName || existingData?.deviceSummary,
      400
    );
    optStr('sourceHost', extras?.sourceHost || existingData?.sourceHost, 200);
    if (typeof user.mustUpdatePassword === 'boolean') {
      memberPayload.mustUpdatePassword = user.mustUpdatePassword;
    }
    if (typeof user.registeredBySponsor === 'boolean') {
      memberPayload.registeredBySponsor = user.registeredBySponsor;
    }
    if (typeof user.profileViewsCount === 'number' && user.profileViewsCount >= 0) {
      memberPayload.profileViewsCount = user.profileViewsCount;
    }

    await setDoc(memberRef, memberPayload);

    // Non-PII public profile mirror (zero email/phone/UPI stored here)
    const pubRef = doc(db, 'publicProfiles', safeMemberId);
    const pubSnap = await getDoc(pubRef);
    const pubExisting = pubSnap.exists() ? (pubSnap.data() as Record<string, any>) : null;
    const pubPayload: Record<string, unknown> = {
      memberId: safeMemberId,
      ownerUid: pubExisting?.ownerUid || existingData?.ownerUid || adminUid,
      name: clipStr(user.name, 120, 'EmoneyO Member'),
      verificationStatus: status,
      canShareReferral: status === 'approved',
      isBanned: Boolean(user.isBanned),
      statusUpdatedAt: clipStr(user.statusUpdatedAt, 64, new Date().toISOString()),
      createdAt: pubExisting?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const pubUsername = clipStr(user.username, 40);
    if (pubUsername) pubPayload.username = pubUsername;
    const pubPlanName = clipStr(user.planName, 120);
    if (pubPlanName) pubPayload.planName = pubPlanName;
    pubPayload.planAmount = Math.max(0, Math.min(100000, Number(user.planAmount) || 0));
    const pubFrame = clipStr(user.avatarFrame, 60);
    if (pubFrame) pubPayload.avatarFrame = pubFrame;
    if (compactAvatar) pubPayload.profilePic = compactAvatar;
    else if (pubExisting?.profilePic) pubPayload.profilePic = pubExisting.profilePic;
    const pubBio = clipStr(user.bio, 600);
    if (pubBio) pubPayload.bio = pubBio;
    const pubSponsor = clipStr((user.sponsorId || 'EMO10ADMIN01').toUpperCase(), 64);
    if (pubSponsor) pubPayload.sponsorId = pubSponsor;

    try {
      await setDoc(pubRef, pubPayload);
    } catch (pubErr) {
      handleFirestoreError(pubErr, OperationType.WRITE, publicPath);
    }

    return { success: true };
  } catch (err) {
    const info = buildFirestoreErrorInfo(err, OperationType.WRITE, memberPath);
    console.error('Firestore Error: ', JSON.stringify(info));
    return { success: false, error: info.error };
  }
}

/**
 * Marks a registrationInbox document as seen by the Admin.
 */
export async function adminMarkResponseSeenInCloud(responseId: string): Promise<void> {
  if (!isVerifiedAdminAuthUser()) return;
  const safeId = sanitizeDocId(responseId, 'RSP', 120);
  const path = `registrationInbox/${safeId}`;
  try {
    const ref = doc(db, 'registrationInbox', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as Record<string, any>;
    if (data.seenByAdmin) return;
    await updateDoc(ref, {
      seenByAdmin: true,
      seenAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const info = buildFirestoreErrorInfo(err, OperationType.UPDATE, path);
    console.error('Firestore Error: ', JSON.stringify(info));
  }
}

/**
 * Updates approval / rejection / ban state on matching `registrationInbox` docs AND
 * updates the master `members/{memberId}` + `publicProfiles/{memberId}` documents.
 */
export async function adminPersistDecisionToCloud(
  user: User,
  matchingResponseIds: string[] = []
): Promise<void> {
  if (!isVerifiedAdminAuthUser()) return;
  await adminSyncMemberToCloud(user);

  const nowIso = new Date().toISOString();
  const status: 'pending' | 'approved' | 'rejected' =
    user.verificationStatus === 'approved' || user.verificationStatus === 'rejected'
      ? user.verificationStatus
      : 'pending';

  const uniqueIds = Array.from(
    new Set(
      [...matchingResponseIds, ...(user.responseId ? [user.responseId] : [])]
        .map((id) => String(id || '').trim())
        .filter((id) => id.length >= 4 && /^[a-zA-Z0-9_\-]+$/.test(id))
    )
  ).slice(0, 12);

  for (const rid of uniqueIds) {
    const path = `registrationInbox/${rid}`;
    try {
      const ref = doc(db, 'registrationInbox', rid);
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      const patch: Record<string, unknown> = {
        verificationStatus: status,
        canShareReferral: status === 'approved',
        isBanned: Boolean(user.isBanned),
        seenByAdmin: true,
        seenAt: (snap.data() as Record<string, any>).seenAt || nowIso,
        statusUpdatedAt: clipStr(user.statusUpdatedAt, 64, nowIso),
        updatedAt: serverTimestamp(),
      };
      if (status === 'rejected') {
        patch.rejectionReason = clipStr(
          user.rejectionReason,
          400,
          'पेमेंट सत्यापन में विसंगति।'
        );
      } else {
        patch.rejectionReason = '';
      }
      if (user.isBanned) {
        patch.banReason = clipStr(user.banReason, 400, 'नियम उल्लंघन के कारण प्रतिबंधित।');
        patch.bannedAt = clipStr(user.bannedAt, 64, nowIso);
      } else {
        patch.banReason = '';
        patch.bannedAt = '';
      }
      await updateDoc(ref, patch);
    } catch (err) {
      const info = buildFirestoreErrorInfo(err, OperationType.UPDATE, path);
      console.error('Firestore Error: ', JSON.stringify(info));
    }
  }
}

/**
 * One-time manual backfill: uploads any local/server members not yet in Firestore `members`.
 */
export async function adminBackfillUsersToCloud(
  users: User[]
): Promise<{ synced: number; skipped: number; failed: number }> {
  if (!isVerifiedAdminAuthUser()) return { synced: 0, skipped: 0, failed: 0 };
  let synced = 0;
  let skipped = 0;
  let failed = 0;

  try {
    const existingSnap = await getDocs(query(collection(db, 'members'), limit(300)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id.toUpperCase()));

    for (const u of users) {
      if (!u?.memberId) continue;
      const id = sanitizeDocId(u.memberId.toUpperCase(), 'EMO', 64);
      if (existingIds.has(id)) {
        skipped++;
        continue;
      }
      const res = await adminSyncMemberToCloud(u);
      if (res.success) synced++;
      else failed++;
    }
  } catch (err) {
    const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'members');
    console.error('Firestore Error: ', JSON.stringify(info));
  }

  return { synced, skipped, failed };
}

export interface PublicCloudProfile {
  memberId: string;
  username?: string;
  name: string;
  planName?: string;
  planAmount?: number;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  canShareReferral: boolean;
  isBanned: boolean;
  statusUpdatedAt?: string;
  avatarFrame?: string;
  profilePic?: string;
  bio?: string;
  sponsorId?: string;
}

/**
 * Non-PII single-document lookup for live Sponsor Digital ID Cards and cross-device
 * approval/ban status syncing on the user's own device (never reads email/phone/UPI).
 */
export async function fetchPublicMemberProfileFromCloud(
  memberId: string
): Promise<PublicCloudProfile | null> {
  const clean = String(memberId || '')
    .trim()
    .toUpperCase();
  if (!clean || clean.length < 4 || clean.length > 64 || !/^[a-zA-Z0-9_\-]+$/.test(clean)) {
    return null;
  }
  const path = `publicProfiles/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', clean));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, any>;
    const status: 'pending' | 'approved' | 'rejected' =
      raw.verificationStatus === 'approved' || raw.verificationStatus === 'rejected'
        ? raw.verificationStatus
        : 'pending';
    return {
      memberId: String(raw.memberId || clean).toUpperCase(),
      username: raw.username ? String(raw.username) : undefined,
      name: String(raw.name || 'EmoneyO Member'),
      planName: raw.planName ? String(raw.planName) : undefined,
      planAmount: typeof raw.planAmount === 'number' ? raw.planAmount : undefined,
      verificationStatus: status,
      canShareReferral: Boolean(raw.canShareReferral || status === 'approved'),
      isBanned: Boolean(raw.isBanned),
      statusUpdatedAt: raw.statusUpdatedAt ? String(raw.statusUpdatedAt) : undefined,
      avatarFrame: raw.avatarFrame ? String(raw.avatarFrame) : undefined,
      profilePic: raw.profilePic ? String(raw.profilePic) : undefined,
      bio: raw.bio ? String(raw.bio) : undefined,
      sponsorId: raw.sponsorId ? String(raw.sponsorId) : undefined,
    };
  } catch (err) {
    const info = buildFirestoreErrorInfo(err, OperationType.GET, path);
    console.warn('Public cloud profile lookup skipped:', info.error);
    return null;
  }
}
