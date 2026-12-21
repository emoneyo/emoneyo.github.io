import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, type User as FirebaseAuthUser } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Explicitly target the provisioned Firestore database ID (never fall back silently to wrong DB)
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

export const auth = getAuth(app);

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
  const user: FirebaseAuthUser | null = auth.currentUser;
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid,
      email: user?.email,
      emailVerified: user?.emailVerified,
      isAnonymous: user?.isAnonymous,
      tenantId: user?.tenantId,
      providerInfo:
        user?.providerData?.map((provider) => ({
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
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('permission-denied') && !msg.includes('PERMISSION_DENIED')) {
      lastConnectionOk = true;
    }
    return lastConnectionOk;
  }
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}
