import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { SystemSettings, User, ChatMessage, DirectMessage, ContactInquiry, AuditLogEntry } from '../types';

const ADMIN_EMAIL = 'newuserhelpline@gmail.com';

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_');
  return cleaned.slice(0, 64) || `ID_${Date.now()}`;
}

function clampStr(val: unknown, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : val == null ? fallback : String(val);
  return s.length > max ? s.slice(0, max) : s;
}

export function isCurrentAuthAdmin(): boolean {
  const u = auth.currentUser;
  return Boolean(u && u.emailVerified && u.email?.toLowerCase() === ADMIN_EMAIL);
}

/**
 * Fetches public platform configuration (settings, plans, helpline, leader profiles, 7-photo slider)
 */
export async function fetchCloudSettings(): Promise<Partial<SystemSettings> | null> {
  const path = 'appConfig/public';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'public'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const parsed: Partial<SystemSettings> = {
      helplineEmail: d.helplineEmail,
      telegramChannel: d.telegramChannel,
      showWhatsApp: Boolean(d.showWhatsApp),
      whatsAppNumber: d.whatsAppNumber,
      upiId: d.upiId,
      upiName: d.upiName,
      announcementText: d.announcementText,
      announcementSpeed: d.announcementSpeed || 'slow',
      googleSheetId: d.googleSheetId || undefined,
      googleSheetTitle: d.googleSheetTitle || undefined,
      googleSheetUpdatedAt: d.googleSheetUpdatedAt || undefined,
    };
    if (typeof d.servicesJson === 'string' && d.servicesJson) {
      try {
        parsed.services = JSON.parse(d.servicesJson);
      } catch {
        // ignore malformed json
      }
    }
    if (typeof d.leaderProfilesJson === 'string' && d.leaderProfilesJson) {
      try {
        parsed.leaderProfiles = JSON.parse(d.leaderProfilesJson);
      } catch {
        // ignore
      }
    }
    if (typeof d.homeSliderPhotosJson === 'string' && d.homeSliderPhotosJson) {
      try {
        parsed.homeSliderPhotos = JSON.parse(d.homeSliderPhotosJson);
      } catch {
        // ignore
      }
    }
    return parsed;
  } catch (err) {
    // Public config might not exist yet before first admin save; only throw on permission errors
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}

/**
 * Saves public platform settings to Firestore (Admin only per firestore.rules)
 */
export async function saveCloudSettings(settings: SystemSettings): Promise<boolean> {
  if (!isCurrentAuthAdmin()) return false;
  const path = 'appConfig/public';
  try {
    const payload: Record<string, any> = {
      helplineEmail: clampStr(settings.helplineEmail, 160, 'newuserhelpline@gmail.com'),
      telegramChannel: clampStr(settings.telegramChannel, 300, ''),
      showWhatsApp: Boolean(settings.showWhatsApp),
      whatsAppNumber: clampStr(settings.whatsAppNumber, 30, ''),
      upiId: clampStr(settings.upiId, 120, '8877490845@spicepay'),
      upiName: clampStr(settings.upiName, 120, 'Vikas Kumar'),
      announcementText: clampStr(settings.announcementText, 1500, 'EmoneyO'),
      announcementSpeed: settings.announcementSpeed || 'slow',
      servicesJson: clampStr(JSON.stringify(settings.services || []), 50000),
      leaderProfilesJson: clampStr(JSON.stringify(settings.leaderProfiles || {}), 300000),
      homeSliderPhotosJson: clampStr(JSON.stringify((settings.homeSliderPhotos || []).slice(0, 7)), 500000),
      updatedAt: serverTimestamp(),
    };
    if (settings.googleSheetId) {
      payload.googleSheetId = clampStr(settings.googleSheetId, 200);
    }
    if (settings.googleSheetTitle) {
      payload.googleSheetTitle = clampStr(settings.googleSheetTitle, 200);
    }
    if (settings.googleSheetUpdatedAt) {
      payload.googleSheetUpdatedAt = clampStr(settings.googleSheetUpdatedAt, 64);
    }
    await setDoc(doc(db, 'appConfig', 'public'), payload, { merge: false });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Saves or updates a single member record + private vault + public profile in Firebase Firestore.
 * Safe against update gaps and enforces schema bounds.
 */
export async function saveMemberToCloud(
  user: User,
  privateExtras?: {
    password?: string;
    securityQuestion?: string;
    securityAnswer?: string;
    paymentScreenshot?: string;
  }
): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return false;

  const memberId = sanitizeId(user.memberId);
  const memberPath = `members/${memberId}`;
  const publicPath = `publicProfiles/${memberId}`;
  const privatePath = `members/${memberId}/private/credentials`;

  const adminMode = isCurrentAuthAdmin();
  const memberRef = doc(db, 'members', memberId);
  const publicRef = doc(db, 'publicProfiles', memberId);
  const privateRef = doc(db, 'members', memberId, 'private', 'credentials');

  let existingMemberSnap;
  try {
    existingMemberSnap = await getDoc(memberRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, memberPath);
  }

  const ownerUid =
    existingMemberSnap.exists() && existingMemberSnap.data()?.ownerUid
      ? String(existingMemberSnap.data().ownerUid)
      : sanitizeId((user as any).ownerUid || currentUser.uid);

  const safeProfilePic = clampStr(user.profilePic, 400000, '');

  if (!existingMemberSnap.exists()) {
    const createPayload = {
      memberId,
      ownerUid: adminMode ? ownerUid : currentUser.uid,
      username: clampStr(user.username || memberId.toLowerCase(), 40),
      name: clampStr(user.name || memberId, 120, 'EmoneyO Member'),
      email: clampStr(user.email || currentUser.email || '', 160),
      phone: clampStr(user.phone || '', 30),
      paymentAddress: clampStr(user.paymentAddress || '', 160),
      accountHolderType: user.accountHolderType === 'parent' ? 'parent' : 'self',
      planId: clampStr(user.planId || 'normal_10', 40),
      planName: clampStr(user.planName || 'EmoneyO Plan', 120),
      planAmount: Number(user.planAmount) || 0,
      sponsorId: clampStr(user.sponsorId || 'EMO10ADMIN01', 64),
      sponsorName: clampStr(user.sponsorName || 'EmoneyO Official', 120),
      bio: clampStr(user.bio || '', 600),
      coverTheme: clampStr(user.coverTheme || 'from-blue-700 via-indigo-700 to-purple-800', 120),
      profilePic: safeProfilePic,
      personalQrLink: clampStr(user.personalQrLink || '', 500),
      avatarFrame: clampStr(user.avatarFrame || 'rainbow_vortex', 60),
      verificationStatus: adminMode
        ? user.verificationStatus || 'pending'
        : 'pending',
      rejectionReason: clampStr(user.rejectionReason || '', 400),
      canShareReferral: adminMode ? Boolean(user.canShareReferral) : false,
      mustUpdatePassword: Boolean(user.mustUpdatePassword),
      registeredBySponsor: Boolean(user.registeredBySponsor),
      activeSessionId: clampStr(user.activeSessionId || '', 120),
      profileViewsCount: Math.max(0, Number(user.profileViewsCount) || 0),
      privacyHidePhone: Boolean(user.privacySettings?.hidePhone),
      privacyHidePayment: Boolean(user.privacySettings?.hidePayment),
      privacyHideEmail: Boolean(user.privacySettings?.hideEmail),
      privacyHideSponsor: Boolean(user.privacySettings?.hideSponsor),
      registrationDate: clampStr(user.registrationDate || new Date().toISOString(), 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(memberRef, createPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, memberPath);
    }
  } else {
    const updatePayload: Record<string, any> = {
      username: clampStr(user.username || memberId.toLowerCase(), 40),
      name: clampStr(user.name || memberId, 120, 'EmoneyO Member'),
      email: clampStr(user.email || '', 160),
      phone: clampStr(user.phone || '', 30),
      paymentAddress: clampStr(user.paymentAddress || '', 160),
      bio: clampStr(user.bio || '', 600),
      coverTheme: clampStr(user.coverTheme || 'from-blue-700 via-indigo-700 to-purple-800', 120),
      profilePic: safeProfilePic,
      personalQrLink: clampStr(user.personalQrLink || '', 500),
      avatarFrame: clampStr(user.avatarFrame || 'rainbow_vortex', 60),
      mustUpdatePassword: Boolean(user.mustUpdatePassword),
      activeSessionId: clampStr(user.activeSessionId || '', 120),
      profileViewsCount: Math.max(0, Number(user.profileViewsCount) || 0),
      privacyHidePhone: Boolean(user.privacySettings?.hidePhone),
      privacyHidePayment: Boolean(user.privacySettings?.hidePayment),
      privacyHideEmail: Boolean(user.privacySettings?.hideEmail),
      privacyHideSponsor: Boolean(user.privacySettings?.hideSponsor),
      updatedAt: serverTimestamp(),
    };

    if (adminMode) {
      updatePayload.verificationStatus = user.verificationStatus || 'pending';
      updatePayload.canShareReferral = Boolean(user.canShareReferral);
      if (user.rejectionReason) {
        updatePayload.rejectionReason = clampStr(user.rejectionReason, 400);
      }
      updatePayload.planId = clampStr(user.planId || 'normal_10', 40);
      updatePayload.planName = clampStr(user.planName || 'EmoneyO Plan', 120);
      updatePayload.planAmount = Number(user.planAmount) || 0;
    }

    try {
      await updateDoc(memberRef, updatePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, memberPath);
    }
  }

  // Sync Public Non-PII Profile
  let existingPublicSnap;
  try {
    existingPublicSnap = await getDoc(publicRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, publicPath);
  }

  if (!existingPublicSnap.exists()) {
    try {
      await setDoc(publicRef, {
        memberId,
        ownerUid: adminMode ? ownerUid : currentUser.uid,
        username: clampStr(user.username || memberId.toLowerCase(), 40),
        name: clampStr(user.name || memberId, 120),
        planName: clampStr(user.planName || 'EmoneyO Plan', 120),
        planAmount: Number(user.planAmount) || 0,
        verificationStatus: adminMode ? user.verificationStatus || 'pending' : 'pending',
        avatarFrame: clampStr(user.avatarFrame || 'rainbow_vortex', 60),
        profilePic: safeProfilePic,
        bio: clampStr(user.bio || '', 600),
        sponsorId: clampStr(user.sponsorId || 'EMO10ADMIN01', 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, publicPath);
    }
  } else {
    const pubUpdates: Record<string, any> = {
      username: clampStr(user.username || memberId.toLowerCase(), 40),
      name: clampStr(user.name || memberId, 120),
      avatarFrame: clampStr(user.avatarFrame || 'rainbow_vortex', 60),
      profilePic: safeProfilePic,
      bio: clampStr(user.bio || '', 600),
      updatedAt: serverTimestamp(),
    };
    if (adminMode) {
      pubUpdates.verificationStatus = user.verificationStatus || 'pending';
      pubUpdates.planName = clampStr(user.planName || 'EmoneyO Plan', 120);
      pubUpdates.planAmount = Number(user.planAmount) || 0;
    }
    try {
      await updateDoc(publicRef, pubUpdates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, publicPath);
    }
  }

  // Sync Private Vault
  let existingPrivSnap;
  try {
    existingPrivSnap = await getDoc(privateRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  const effectivePwd = privateExtras?.password || (user as any).password || '';
  const effectiveSecQ = privateExtras?.securityQuestion || user.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम';
  const effectiveSecA = privateExtras?.securityAnswer || user.securityAnswer || '';
  const effectiveShot = privateExtras?.paymentScreenshot || user.paymentScreenshot || '';

  if (!existingPrivSnap.exists()) {
    try {
      await setDoc(privateRef, {
        memberId,
        ownerUid: adminMode ? ownerUid : currentUser.uid,
        password: clampStr(effectivePwd, 200),
        securityQuestion: clampStr(effectiveSecQ, 200),
        securityAnswer: clampStr(effectiveSecA, 200),
        paymentScreenshot: clampStr(effectiveShot, 500000),
        editHistoryJson: clampStr(JSON.stringify(user.editHistory || []), 50000),
        originalRegistrationJson: clampStr(JSON.stringify(user.originalRegistration || {}), 10000),
        activeDevicesJson: clampStr(JSON.stringify(user.activeDevices || []), 20000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, privatePath);
    }
  } else {
    const privUpdates: Record<string, any> = {
      securityQuestion: clampStr(effectiveSecQ, 200),
      editHistoryJson: clampStr(JSON.stringify(user.editHistory || []), 50000),
      activeDevicesJson: clampStr(JSON.stringify(user.activeDevices || []), 20000),
      updatedAt: serverTimestamp(),
    };
    if (effectivePwd) privUpdates.password = clampStr(effectivePwd, 200);
    if (effectiveSecA) privUpdates.securityAnswer = clampStr(effectiveSecA, 200);
    if (adminMode && effectiveShot) {
      privUpdates.paymentScreenshot = clampStr(effectiveShot, 500000);
    }
    try {
      await updateDoc(privateRef, privUpdates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, privatePath);
    }
  }

  // Separated System Vault 2: Payment & Verification Ledger (`members/{memberId}/private/payments`)
  const paymentVaultPath = `members/${memberId}/private/payments`;
  const paymentVaultRef = doc(db, 'members', memberId, 'private', 'payments');
  try {
    const paySnap = await getDoc(paymentVaultRef);
    const effectiveOwnerUid = adminMode ? ownerUid : currentUser.uid;
    if (!paySnap.exists()) {
      await setDoc(paymentVaultRef, {
        memberId,
        ownerUid: effectiveOwnerUid,
        paymentAddress: clampStr(user.paymentAddress || '', 160),
        accountHolderType: user.accountHolderType === 'parent' ? 'parent' : 'self',
        planId: clampStr(user.planId || 'normal_10', 40),
        planName: clampStr(user.planName || 'EmoneyO Plan', 120),
        planAmount: Number(user.planAmount) || 0,
        paymentScreenshot: clampStr(effectiveShot, 500000),
        verificationStatus: adminMode ? user.verificationStatus || 'pending' : 'pending',
        rejectionReason: clampStr(user.rejectionReason || '', 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (adminMode) {
      const payUpdates: Record<string, any> = {
        paymentAddress: clampStr(user.paymentAddress || '', 160),
        accountHolderType: user.accountHolderType === 'parent' ? 'parent' : 'self',
        planId: clampStr(user.planId || 'normal_10', 40),
        planName: clampStr(user.planName || 'EmoneyO Plan', 120),
        planAmount: Number(user.planAmount) || 0,
        verificationStatus: user.verificationStatus || 'pending',
        rejectionReason: clampStr(user.rejectionReason || '', 400),
        updatedAt: serverTimestamp(),
      };
      if (effectiveShot) payUpdates.paymentScreenshot = clampStr(effectiveShot, 500000);
      if (user.verificationStatus === 'approved' || user.verificationStatus === 'rejected') {
        payUpdates.verifiedAt = new Date().toISOString();
      }
      await updateDoc(paymentVaultRef, payUpdates);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, paymentVaultPath);
  }

  // Separated System Vault 3: Devices & Session History (`members/{memberId}/private/devices`)
  const deviceVaultPath = `members/${memberId}/private/devices`;
  const deviceVaultRef = doc(db, 'members', memberId, 'private', 'devices');
  try {
    const devSnap = await getDoc(deviceVaultRef);
    const effectiveOwnerUid = adminMode ? ownerUid : currentUser.uid;
    if (!devSnap.exists()) {
      await setDoc(deviceVaultRef, {
        memberId,
        ownerUid: effectiveOwnerUid,
        activeDevicesJson: clampStr(JSON.stringify(user.activeDevices || []), 20000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(deviceVaultRef, {
        activeDevicesJson: clampStr(JSON.stringify(user.activeDevices || []), 20000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, deviceVaultPath);
  }

  return true;
}

function hydrateUserFromDocs(memberData: any, privateData?: any, paymentData?: any, deviceData?: any): User {
  let editHistory: any[] = [];
  let originalRegistration: any = undefined;
  let activeDevices: any[] = [];

  if (privateData?.editHistoryJson) {
    try {
      editHistory = JSON.parse(privateData.editHistoryJson);
    } catch {
      editHistory = [];
    }
  }
  if (privateData?.originalRegistrationJson) {
    try {
      originalRegistration = JSON.parse(privateData.originalRegistrationJson);
    } catch {
      originalRegistration = undefined;
    }
  }
  const rawDevicesJson = deviceData?.activeDevicesJson || privateData?.activeDevicesJson;
  if (rawDevicesJson) {
    try {
      activeDevices = JSON.parse(rawDevicesJson);
    } catch {
      activeDevices = [];
    }
  }

  const hydrated: any = {
    memberId: memberData.memberId,
    ownerUid: memberData.ownerUid,
    username: memberData.username,
    name: memberData.name,
    email: memberData.email,
    phone: memberData.phone,
    paymentAddress: memberData.paymentAddress || paymentData?.paymentAddress || '',
    accountHolderType: memberData.accountHolderType || paymentData?.accountHolderType || 'self',
    planId: memberData.planId || paymentData?.planId,
    planName: memberData.planName || paymentData?.planName,
    planAmount: Number(memberData.planAmount || paymentData?.planAmount) || 0,
    sponsorId: memberData.sponsorId || 'EMO10ADMIN01',
    sponsorName: memberData.sponsorName || 'EmoneyO Official',
    bio: memberData.bio || '',
    coverTheme: memberData.coverTheme || 'from-blue-700 via-indigo-700 to-purple-800',
    profilePic: memberData.profilePic || '',
    personalQrLink: memberData.personalQrLink || '',
    avatarFrame: memberData.avatarFrame || 'rainbow_vortex',
    verificationStatus: memberData.verificationStatus || paymentData?.verificationStatus || 'pending',
    rejectionReason: memberData.rejectionReason || paymentData?.rejectionReason || undefined,
    canShareReferral: Boolean(memberData.canShareReferral),
    mustUpdatePassword: Boolean(memberData.mustUpdatePassword),
    registeredBySponsor: Boolean(memberData.registeredBySponsor),
    activeSessionId: memberData.activeSessionId || undefined,
    profileViewsCount: Number(memberData.profileViewsCount) || 0,
    privacySettings: {
      hidePhone: Boolean(memberData.privacyHidePhone),
      hidePayment: Boolean(memberData.privacyHidePayment),
      hideEmail: Boolean(memberData.privacyHideEmail),
      hideSponsor: Boolean(memberData.privacyHideSponsor),
    },
    registrationDate: memberData.registrationDate || new Date().toISOString(),
    securityQuestion: privateData?.securityQuestion || 'पसंदीदा शहर या स्कूल का नाम',
    paymentScreenshot: paymentData?.paymentScreenshot || privateData?.paymentScreenshot || undefined,
    editHistory,
    originalRegistration,
    activeDevices,
  };

  if (privateData?.password) hydrated.password = privateData.password;
  if (privateData?.securityAnswer) hydrated.securityAnswer = privateData.securityAnswer;

  return hydrated as User;
}

/**
 * Fetches all member accounts owned by the currently signed-in Google user (ownerUid == uid)
 */
export async function fetchOwnedCloudMembers(): Promise<User[]> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return [];

  const path = 'members';
  try {
    const q = query(collection(db, 'members'), where('ownerUid', '==', currentUser.uid));
    const snap = await getDocs(q);
    const out: User[] = [];
    for (const d of snap.docs) {
      const mData = d.data();
      let pData: any = undefined;
      let payData: any = undefined;
      let devData: any = undefined;
      try {
        const [privSnap, paySnap, devSnap] = await Promise.all([
          getDoc(doc(db, 'members', d.id, 'private', 'credentials')),
          getDoc(doc(db, 'members', d.id, 'private', 'payments')),
          getDoc(doc(db, 'members', d.id, 'private', 'devices')),
        ]);
        if (privSnap.exists()) pData = privSnap.data();
        if (paySnap.exists()) payData = paySnap.data();
        if (devSnap.exists()) devData = devSnap.data();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `members/${d.id}/private/credentials`);
      }
      out.push(hydrateUserFromDocs(mData, pData, payData, devData));
    }
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Admin-only: Reads ALL registered members, settings, support messages, DMs, and contact inquiries from Firebase Firestore.
 */
export async function fetchAllCloudDataForAdmin(): Promise<{
  users: User[];
  settings: Partial<SystemSettings> | null;
  messages: ChatMessage[];
  directMessages: DirectMessage[];
  contactInquiries: ContactInquiry[];
  auditLogs: AuditLogEntry[];
}> {
  if (!isCurrentAuthAdmin()) {
    throw new Error('Admin Google account (newuserhelpline@gmail.com) से साइन इन आवश्यक है।');
  }

  let membersSnap;
  try {
    membersSnap = await getDocs(collection(db, 'members'));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'members');
  }

  const users: User[] = [];
  for (const d of membersSnap.docs) {
    let privData: any = undefined;
    let payData: any = undefined;
    let devData: any = undefined;
    try {
      const [privSnap, paySnap, devSnap] = await Promise.all([
        getDoc(doc(db, 'members', d.id, 'private', 'credentials')),
        getDoc(doc(db, 'members', d.id, 'private', 'payments')),
        getDoc(doc(db, 'members', d.id, 'private', 'devices')),
      ]);
      if (privSnap.exists()) privData = privSnap.data();
      if (paySnap.exists()) payData = paySnap.data();
      if (devSnap.exists()) devData = devSnap.data();
    } catch {
      // Optional private subdoc if legacy
    }
    users.push(hydrateUserFromDocs(d.data(), privData, payData, devData));
  }

  const settings = await fetchCloudSettings();

  let messages: ChatMessage[] = [];
  try {
    const msgSnap = await getDocs(collection(db, 'supportMessages'));
    messages = msgSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        memberId: x.memberId,
        sender: x.sender,
        text: x.text,
        imageUrl: x.imageUrl,
        videoUrl: x.videoUrl,
        linkUrl: x.linkUrl,
        timestamp: x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : new Date().toISOString(),
        read: Boolean(x.read),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'supportMessages');
  }

  let directMessages: DirectMessage[] = [];
  try {
    const dmSnap = await getDocs(collection(db, 'directMessages'));
    directMessages = dmSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        fromMemberId: x.fromMemberId,
        toMemberId: x.toMemberId,
        text: x.text,
        imageUrl: x.imageUrl,
        videoUrl: x.videoUrl,
        linkUrl: x.linkUrl,
        timestamp: x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : new Date().toISOString(),
        read: Boolean(x.read),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'directMessages');
  }

  let contactInquiries: ContactInquiry[] = [];
  try {
    const cntSnap = await getDocs(collection(db, 'contactInquiries'));
    contactInquiries = cntSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        name: x.name,
        email: x.email || '',
        phone: x.phone || '',
        subject: x.subject || 'सामान्य सहायता',
        message: x.message,
        status: x.status || 'new',
        createdAt: x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'contactInquiries');
  }

  let auditLogs: AuditLogEntry[] = [];
  try {
    const auditSnap = await getDocs(collection(db, 'auditLogs'));
    auditLogs = auditSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id,
        timestamp: x.timestamp || (x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : new Date().toISOString()),
        eventType: x.eventType || 'login',
        status: x.status || 'success',
        memberId: x.memberId || undefined,
        identifier: x.identifier || undefined,
        memberName: x.memberName || undefined,
        email: x.email || undefined,
        phone: x.phone || undefined,
        reason: x.reason || undefined,
        deviceSummary: x.deviceSummary || undefined,
        source: x.source || 'cloud',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }

  return { users, settings, messages, directMessages, contactInquiries, auditLogs };
}

/**
 * Admin-only: Pushes all users & settings from local server/browser to Firebase Firestore (never deletes any doc).
 */
export async function pushAllUsersToCloudAdmin(users: User[], settings?: SystemSettings): Promise<number> {
  if (!isCurrentAuthAdmin()) return 0;

  let synced = 0;
  for (const u of users) {
    const ok = await saveMemberToCloud(u);
    if (ok) synced++;
  }
  if (settings) {
    await saveCloudSettings(settings);
  }
  return synced;
}

/**
 * Saves an immutable Audit Log entry into Firestore `/auditLogs/{logId}` when Firebase Auth user is signed in.
 */
export async function saveAuditLogToCloud(entry: AuditLogEntry): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const id = sanitizeId(entry.id || `log-${Date.now()}`);
  const path = `auditLogs/${id}`;
  const deviceSummary = clampStr(
    entry.deviceSummary ||
      (entry.deviceInfo
        ? `${entry.deviceInfo.deviceName || entry.deviceInfo.os || 'Device'} | ${entry.deviceInfo.browser || 'Web'} | ${entry.deviceInfo.deviceId || ''}`
        : 'Web Browser'),
    400
  );
  const payload: Record<string, any> = {
    id,
    ownerUid: currentUser.uid,
    eventType: entry.eventType,
    status: entry.status,
    source: entry.source || 'server',
    timestamp: clampStr(entry.timestamp || new Date().toISOString(), 64),
    deviceSummary,
    createdAt: serverTimestamp(),
  };
  if (entry.memberId) payload.memberId = clampStr(entry.memberId, 64);
  if (entry.identifier) payload.identifier = clampStr(entry.identifier, 160);
  if (entry.memberName) payload.memberName = clampStr(entry.memberName, 120);
  if (entry.email) payload.email = clampStr(entry.email, 160);
  if (entry.phone) payload.phone = clampStr(entry.phone, 30);
  if (entry.reason) payload.reason = clampStr(entry.reason, 400);

  try {
    await setDoc(doc(db, 'auditLogs', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Saves a Contact Us inquiry to Firestore when verified Firebase Auth user is signed in.
 */
export async function saveContactInquiryToCloud(inquiry: ContactInquiry): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const id = sanitizeId(inquiry.id);
  const path = `contactInquiries/${id}`;
  try {
    await setDoc(doc(db, 'contactInquiries', id), {
      id,
      submitterUid: currentUser.uid,
      name: clampStr(inquiry.name, 120, 'User'),
      email: clampStr(inquiry.email || '', 160),
      phone: clampStr(inquiry.phone || '', 30),
      subject: clampStr(inquiry.subject || 'सामान्य सहायता', 160),
      message: clampStr(inquiry.message, 4000),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Looks up a public non-PII profile by memberId from Firestore.
 */
export async function getCloudPublicProfile(memberId: string): Promise<any | null> {
  const clean = sanitizeId(memberId.toUpperCase());
  const path = `publicProfiles/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', clean));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}
