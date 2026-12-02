import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import fallbackConfig from '../../firebase-applet-config.json';

const DISCONNECTED_PROJECT_IDS = new Set(['groovy-heading-9w1rw', 'remixed-project-id']);

function readEnvVar(key: keyof ImportMetaEnv): string {
  const val = import.meta.env?.[key];
  return typeof val === 'string' ? val.trim() : '';
}

const envProjectId = readEnvVar('VITE_FIREBASE_PROJECT_ID');
const envApiKey = readEnvVar('VITE_FIREBASE_API_KEY');
const envAuthDomain = readEnvVar('VITE_FIREBASE_AUTH_DOMAIN');
const envStorageBucket = readEnvVar('VITE_FIREBASE_STORAGE_BUCKET');
const envMessagingSenderId = readEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID');
const envAppId = readEnvVar('VITE_FIREBASE_APP_ID');

const useFallbackConfig =
  !envProjectId &&
  Boolean(fallbackConfig.projectId) &&
  !DISCONNECTED_PROJECT_IDS.has(fallbackConfig.projectId);

const configuredProjectId = envProjectId || (useFallbackConfig ? fallbackConfig.projectId : '');

const firebaseConfig: FirebaseOptions = {
  apiKey: envApiKey || (useFallbackConfig ? fallbackConfig.apiKey : ''),
  authDomain: envAuthDomain || (useFallbackConfig ? fallbackConfig.authDomain : ''),
  projectId: configuredProjectId,
  storageBucket: envStorageBucket || (useFallbackConfig ? fallbackConfig.storageBucket : ''),
  messagingSenderId:
    envMessagingSenderId || (useFallbackConfig ? fallbackConfig.messagingSenderId : ''),
  appId: envAppId || (useFallbackConfig ? fallbackConfig.appId : ''),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.authDomain &&
    firebaseConfig.appId
);

const app = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

const firestoreDatabaseId =
  useFallbackConfig &&
  configuredProjectId === fallbackConfig.projectId &&
  fallbackConfig.firestoreDatabaseId
    ? fallbackConfig.firestoreDatabaseId
    : undefined;

export const firebaseAuth: Auth = app ? getAuth(app) : (null as unknown as Auth);
export const db: Firestore = app
  ? firestoreDatabaseId
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app)
  : (null as unknown as Firestore);
export const firebaseStorage: FirebaseStorage = (() => {
  if (!app) return null as unknown as FirebaseStorage;
  const storage = getStorage(app);
  storage.maxUploadRetryTime = 5000;
  storage.maxOperationRetryTime = 5000;
  return storage;
})();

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
  const currentUser = firebaseAuth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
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

async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  void testConnection();
}

function assertFirebaseConfigured(): void {
  if (!isFirebaseConfigured || !firebaseAuth) {
    throw new Error(
      'Firebase desconectado. Configure as variáveis VITE_FIREBASE_* do projeto ImobGestaoBase.'
    );
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  assertFirebaseConfigured();
  const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
  return credential.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  assertFirebaseConfigured();
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(credential.user, { displayName: displayName.trim() });
  }
  await sendEmailVerification(credential.user);
  return credential.user;
}

export async function resendVerificationEmail(): Promise<void> {
  assertFirebaseConfigured();
  const currentUser = firebaseAuth.currentUser;
  if (!currentUser) {
    throw new Error('Nenhuma sessão ativa encontrada para reenviar a confirmação.');
  }
  await sendEmailVerification(currentUser);
}

export async function reloadCurrentUser(): Promise<User | null> {
  assertFirebaseConfigured();
  const currentUser = firebaseAuth.currentUser;
  if (!currentUser) return null;
  await reload(currentUser);
  if (currentUser.emailVerified) {
    await currentUser.getIdToken(true);
  }
  return firebaseAuth.currentUser;
}

export async function signInWithGooglePopup(): Promise<User> {
  assertFirebaseConfigured();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(firebaseAuth, provider);
  return credential.user;
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  assertFirebaseConfigured();
  await sendPasswordResetEmail(firebaseAuth, email.trim());
}

export async function signOutFirebase(): Promise<void> {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}
