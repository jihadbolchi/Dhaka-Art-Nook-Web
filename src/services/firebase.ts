import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const user = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface AdminAuthResult {
  ok: boolean;
  uid: string | null;
  needsConsoleEnable: boolean;
  message?: string;
}

let pendingAnonSignIn: Promise<AdminAuthResult> | null = null;

export async function ensureAnonymousAdminAuth(): Promise<AdminAuthResult> {
  if (pendingAnonSignIn) {
    return pendingAnonSignIn;
  }

  pendingAnonSignIn = (async () => {
    try {
      await auth.authStateReady();
      if (auth.currentUser) {
        return {
          ok: true,
          uid: auth.currentUser.uid,
          needsConsoleEnable: false,
        };
      }

      const cred = await signInAnonymously(auth);
      return {
        ok: true,
        uid: cred.user.uid,
        needsConsoleEnable: false,
      };
    } catch (error: unknown) {
      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof (error as { code?: unknown }).code === 'string'
          ? (error as { code: string }).code
          : '';
      const needsConsoleEnable =
        code === 'auth/admin-restricted-operation' ||
        code === 'auth/operation-not-allowed';

      return {
        ok: false,
        uid: null,
        needsConsoleEnable,
        message: needsConsoleEnable
          ? 'Anonymous Authentication is currently disabled in Firebase Console. Enable Anonymous sign-in under Authentication > Sign-in method (or connect with Google below) to load protected admin records and save edits.'
          : error instanceof Error
            ? error.message
            : 'Unable to establish Firebase session.',
      };
    } finally {
      pendingAnonSignIn = null;
    }
  })();

  return pendingAnonSignIn;
}

export async function signInWithGoogleAdminFallback(): Promise<AdminAuthResult> {
  try {
    await auth.authStateReady();
    if (auth.currentUser && !auth.currentUser.isAnonymous) {
      return {
        ok: true,
        uid: auth.currentUser.uid,
        needsConsoleEnable: false,
      };
    }
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    return {
      ok: true,
      uid: cred.user.uid,
      needsConsoleEnable: false,
    };
  } catch (error: unknown) {
    return {
      ok: false,
      uid: null,
      needsConsoleEnable: false,
      message:
        error instanceof Error
          ? error.message
          : 'Google sign-in could not be completed.',
    };
  }
}

export async function signOutAdminAuth(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore sign-out errors on lock
  }
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
