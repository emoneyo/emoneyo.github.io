import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseAuthUser,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const ADMIN_BOOTSTRAP_EMAIL = 'newuserhelpline@gmail.com';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Explicitly target the provisioned Firestore database ID (never fall back silently to wrong DB)
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId || '';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isQuotaExceededError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    msg.includes('Quota exceeded') ||
    msg.includes('resource-exhausted') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

export function isVerifiedAdminAuthUser(user: FirebaseAuthUser | null = auth.currentUser): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
}

export function subscribeAuthState(
  callback: (user: FirebaseAuthUser | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInAdminWithGoogle(): Promise<{
  success: boolean;
  user?: FirebaseAuthUser;
  message?: string;
}> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    if (!fbUser.emailVerified) {
      await signOut(auth).catch(() => {});
      return {
        success: false,
        message: 'Google अकाउंट का ईमेल सत्यापित (verified) नहीं है।',
      };
    }
    if ((fbUser.email || '').trim().toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL) {
      await signOut(auth).catch(() => {});
      return {
        success: false,
        message: `केवल अधिकृत एडमिन ईमेल (${ADMIN_BOOTSTRAP_EMAIL}) से ही क्लाउड डेटाबेस जुड़ सकता है।`,
      };
    }
    return { success: true, user: fbUser };
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { success: false, message: 'Google लॉगिन पॉपअप बंद कर दिया गया।' };
    }
    if (code === 'auth/popup-blocked') {
      return {
        success: false,
        message: 'ब्राउज़र ने पॉपअप ब्लॉक कर दिया है। कृपया Pop-ups allow करके पुनः प्रयास करें।',
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        success: false,
        message:
          'यह डोमेन Firebase Authorized Domains में जुड़ा नहीं है। Firebase Console > Authentication > Settings > Authorized domains में यह डोमेन जोड़ें।',
      };
    }
    return {
      success: false,
      message: err?.message || 'Google क्लाउड लॉगिन में त्रुटि आई।',
    };
  }
}

export async function signOutAdminGoogle(): Promise<void> {
  await signOut(auth).catch(() => {});
}

let connectionTested = false;
let lastConnectionOk = false;

export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return lastConnectionOk;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    lastConnectionOk = true;
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      lastConnectionOk = false;
      return false;
    }
    // Missing document / non-offline response still confirms reachable Firestore backend
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('permission-denied') && !msg.includes('PERMISSION_DENIED')) {
      lastConnectionOk = true;
    }
    return lastConnectionOk;
  }
}

// Validate connectivity once on boot in browser contexts
if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}
