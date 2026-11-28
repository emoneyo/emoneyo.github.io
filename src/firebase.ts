import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Google Sheets Workspace Provider (strict least-privilege scope, in-memory token ONLY)
export const sheetsProvider = new GoogleAuthProvider();
sheetsProvider.addScope('https://www.googleapis.com/auth/spreadsheets');

let cachedSheetsAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedSheetsAccessToken = null;
  }
});

export async function connectGoogleSheets(): Promise<{ user: FirebaseUser; accessToken: string }> {
  sheetsProvider.setCustomParameters({ prompt: 'select_account consent' });
  const result = await signInWithPopup(auth, sheetsProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google Sheets एक्सेस टोकन प्राप्त नहीं हो सका। कृपया पुनः प्रयास करें।');
  }
  cachedSheetsAccessToken = credential.accessToken;
  return { user: result.user, accessToken: cachedSheetsAccessToken };
}

export function getSheetsAccessToken(): string | null {
  return cachedSheetsAccessToken;
}

export function clearSheetsAccessToken(): void {
  cachedSheetsAccessToken = null;
}

export async function signOutFirebase(): Promise<void> {
  cachedSheetsAccessToken = null;
  await signOut(auth);
}
