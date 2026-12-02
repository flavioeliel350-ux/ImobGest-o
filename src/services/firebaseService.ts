import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  db,
  firebaseAuth,
  firebaseStorage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebaseClient';
import type {
  AuditEntry,
  Contract,
  DirectMessage,
  FinancialInvoice,
  FirestoreContract,
  InspectionRoom,
  MaintenanceTicket,
  PayoutItem,
  Property,
  PropertyStatus,
  Proposal,
  ScheduledInspection,
  TenantInvoice,
  UserFileCategory,
  UserFileRecord,
  UserProfile,
} from '../types/imob';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ['image/', 'text/'];
const ALLOWED_EXACT_MIMES = new Set(['application/pdf']);

export type WorkspaceRecordKind =
  | 'contract'
  | 'inspection'
  | 'room'
  | 'ticket'
  | 'tenantInvoice'
  | 'finInvoice'
  | 'payout'
  | 'audit';

export interface WorkspaceSnapshotData {
  contracts: Contract[];
  scheduledInspections: ScheduledInspection[];
  rooms: InspectionRoom[];
  tickets: MaintenanceTicket[];
  tenantInvoices: TenantInvoice[];
  finInvoices: FinancialInvoice[];
  payouts: PayoutItem[];
  auditLog: AuditEntry[];
}

function clampString(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function generateId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  return sanitizeId(`${prefix}-${random}`);
}

function timestampToIso(value: unknown): string | undefined {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return undefined;
}

export interface EnsureUserAccountExtra {
  nome?: string;
  tipoPessoa?: 'PF' | 'PJ';
  documento?: string;
}

function sanitizeTipoPessoa(val?: string): 'PF' | 'PJ' {
  return val === 'PJ' ? 'PJ' : 'PF';
}

const FIREBASE_OP_TIMEOUT_MS = 20000;

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

const STORAGE_BUCKET_CACHE_TTL_MS = 60000;
let storageBucketCache: { bucket: string; available: boolean; checkedAt: number } | null = null;

async function isStorageBucketAvailable(): Promise<boolean> {
  const bucket = firebaseStorage?.app?.options?.storageBucket;
  if (!firebaseStorage || !bucket) return false;

  const now = Date.now();
  if (
    storageBucketCache &&
    storageBucketCache.bucket === bucket &&
    now - storageBucketCache.checkedAt < STORAGE_BUCKET_CACHE_TTL_MS
  ) {
    return storageBucketCache.available;
  }

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4000) : undefined;
    try {
      const res = await fetch(
        `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?maxResults=1`,
        { method: 'GET', signal: controller?.signal }
      );
      const available = res.status !== 404;
      storageBucketCache = { bucket, available, checkedAt: Date.now() };
      return available;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  } catch {
    return true;
  }
}

async function compressImageToDataUrl(file: File, maxChars = 1900): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width || 120;
    const srcH = img.naturalHeight || img.height || 90;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const maxDims = [160, 120, 96, 72, 56, 40];
    const qualities = [0.65, 0.48, 0.32, 0.2];

    for (const maxDim of maxDims) {
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const w = Math.max(16, Math.round(srcW * scale));
      const h = Math.max(16, Math.round(srcH * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const q of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        if (dataUrl.length <= maxChars) {
          return dataUrl;
        }
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function buildFallbackDownloadUrl(file: File): Promise<string> {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) {
    const compressed = await compressImageToDataUrl(file, 1900);
    if (compressed) return compressed;
    const label = clampString(file.name, 40) || 'Imagem';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="100%" height="100%" fill="#eef2f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#1e293b" font-family="sans-serif" font-size="14">${label.replace(/[<>&"']/g, '')}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`.slice(0, 2000);
  }

  const summary = `Comprovante registrado no ImobGestao\nArquivo: ${clampString(file.name, 100)}\nTipo: ${clampString(file.type || 'application/octet-stream', 60)}\nTamanho: ${file.size} bytes`;
  return `data:text/plain;charset=utf-8,${encodeURIComponent(summary)}`.slice(0, 2000);
}

export function formatFirebaseErrorMessage(
  error: unknown,
  fallback = 'Ocorreu um erro na operação com o Firebase.'
): string {
  const code = (error as { code?: string } | null)?.code || '';
  if (code === 'storage/unauthorized') {
    return 'Permissão negada no Firebase Storage. Verifique se as regras do Storage permitem escrita em user_uploads/{uid}.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return 'Tempo limite excedido no Firebase Storage. Verifique sua conexão ou se o Storage está ativado no projeto.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Bucket do Firebase Storage não encontrado neste projeto.';
  }
  if (code === 'storage/canceled') {
    return 'Envio do arquivo cancelado.';
  }
  if (code === 'storage/unknown') {
    return 'Erro inesperado no Firebase Storage ao enviar o arquivo. Verifique o console para detalhes.';
  }

  if (error instanceof Error && error.message) {
    const raw = error.message;
    if (raw.startsWith('{') && raw.includes('"error"')) {
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed.error) {
          if (parsed.error.toLowerCase().includes('insufficient permissions')) {
            return 'Permissão negada no Cloud Firestore. Verifique se seu e-mail foi confirmado e se os dados estão válidos.';
          }
          return parsed.error;
        }
      } catch {
        // ignore JSON parse failure and fall through
      }
    }
    return raw;
  }
  return fallback;
}

const BLOCKED_MIMES = new Set([
  'application/x-msdownload',
  'application/x-dosexec',
  'application/x-executable',
  'application/x-sh',
]);
const BLOCKED_EXTENSIONS = ['.exe', '.bat', '.cmd', '.sh', '.msi'];

export function validateUploadFile(file: File): void {
  if (!file) {
    throw new Error('Selecione um arquivo válido.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('O arquivo excede o limite máximo de 10 MB.');
  }
  const mime = (file.type || '').toLowerCase();
  const fileNameLower = (file.name || '').toLowerCase();
  const hasBlockedExtension = BLOCKED_EXTENSIONS.some((ext) => fileNameLower.endsWith(ext));
  if (BLOCKED_MIMES.has(mime) || hasBlockedExtension) {
    throw new Error('Formato não suportado. Envie imagens, PDF ou documentos.');
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

const keyQueues = new Map<string, Promise<unknown>>();

function serializeByKey<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = keyQueues.get(key) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  const tracked = next.finally(() => {
    if (keyQueues.get(key) === tracked) {
      keyQueues.delete(key);
    }
  });
  keyQueues.set(key, tracked);
  return next;
}

export async function ensureUserAccount(
  firebaseUser: User,
  extra?: EnsureUserAccountExtra
): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  return serializeByKey(`user:${firebaseUser.uid}`, async () => {
    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        if (snap.exists()) {
          const data = snap.data();
          const existingNome = (data.nome as string) || (data.name as string) || '';
          const nextNome =
            clampString(extra?.nome || existingNome || firebaseUser.displayName, 120) ||
            'Usuário';
          const existingTipo = sanitizeTipoPessoa(data.tipoPessoa as string);
          const nextTipo = extra?.tipoPessoa ? sanitizeTipoPessoa(extra.tipoPessoa) : existingTipo;
          const existingDocumento =
            typeof data.documento === 'string'
              ? data.documento
              : typeof data.doc === 'string'
                ? data.doc
                : '';
          const nextDocumento =
            extra?.documento !== undefined
              ? clampString(extra.documento, 32)
              : clampString(existingDocumento, 32);
          const isVistoriador = Boolean(data.isVistoriador);

          const needsUpdate =
            Boolean(extra) &&
            ((extra?.nome && nextNome !== existingNome) ||
              (extra?.tipoPessoa && nextTipo !== existingTipo) ||
              (extra?.documento !== undefined && nextDocumento !== existingDocumento));

          if (needsUpdate) {
            tx.update(userRef, {
              nome: nextNome,
              tipoPessoa: nextTipo,
              documento: nextDocumento,
              updatedAt: serverTimestamp(),
            });
          }

          const registroProfissional =
            typeof data.registroProfissional === 'string' ? data.registroProfissional : '';
          const areaAtuacao = typeof data.areaAtuacao === 'string' ? data.areaAtuacao : '';

          return {
            uid: firebaseUser.uid,
            name: nextNome,
            nome: nextNome,
            email: clampString((data.email as string) || firebaseUser.email, 180),
            tipoPessoa: nextTipo,
            documento: nextDocumento,
            doc: nextDocumento || undefined,
            isVistoriador,
            registroProfissional: registroProfissional || undefined,
            areaAtuacao: areaAtuacao || undefined,
            creciOrReg: registroProfissional || undefined,
            emailVerified: firebaseUser.emailVerified,
            role:
              nextTipo === 'PJ'
                ? 'Gestor Operacional'
                : isVistoriador
                  ? 'Vistoriador'
                  : 'Inquilino',
            unit: 'Unidade Urbana',
            authenticated: true,
          };
        }

        const email =
          clampString(firebaseUser.email || `${firebaseUser.uid}@firebase.local`, 180) ||
          `${firebaseUser.uid}@firebase.local`;
        const nome =
          clampString(extra?.nome || firebaseUser.displayName || email.split('@')[0], 120) ||
          'Usuário ImobGestão';
        const tipoPessoa = sanitizeTipoPessoa(extra?.tipoPessoa);
        const documento = clampString(extra?.documento ?? '', 32);

        const payload = {
          uid: firebaseUser.uid,
          nome,
          email,
          tipoPessoa,
          documento,
          isVistoriador: false,
          createdAt: serverTimestamp(),
        };

        tx.set(userRef, payload);

        return {
          uid: firebaseUser.uid,
          name: nome,
          nome,
          email,
          tipoPessoa,
          documento,
          doc: documento || undefined,
          isVistoriador: false,
          emailVerified: firebaseUser.emailVerified,
          role: tipoPessoa === 'PJ' ? 'Gestor Operacional' : 'Inquilino',
          unit: 'Unidade Urbana',
          authenticated: true,
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export function subscribeUserProfile(
  uid: string,
  emailVerified: boolean,
  onProfile: (profile: UserProfile) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const tipoPessoa = sanitizeTipoPessoa(data.tipoPessoa as string);
      const isVistoriador = tipoPessoa === 'PF' && Boolean(data.isVistoriador);
      const nome =
        clampString((data.nome as string) || (data.name as string), 120) || 'Usuário';
      const documento =
        typeof data.documento === 'string'
          ? data.documento
          : typeof data.doc === 'string'
            ? data.doc
            : '';
      const registroProfissional =
        typeof data.registroProfissional === 'string' ? data.registroProfissional : '';
      const areaAtuacao = typeof data.areaAtuacao === 'string' ? data.areaAtuacao : '';

      onProfile({
        uid,
        name: nome,
        nome,
        email: clampString(data.email as string, 180),
        tipoPessoa,
        documento,
        doc: documento || undefined,
        isVistoriador,
        registroProfissional: registroProfissional || undefined,
        areaAtuacao: areaAtuacao || undefined,
        creciOrReg: registroProfissional || undefined,
        emailVerified,
        role:
          tipoPessoa === 'PJ'
            ? 'Gestor Operacional'
            : isVistoriador
              ? 'Vistoriador'
              : 'Inquilino',
        unit: 'Unidade Urbana',
        authenticated: true,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeUserOwnedPropertyIds(
  uid: string,
  onOwnedIds: (ids: string[]) => void
): Unsubscribe {
  const path = 'imoveis';
  const q = query(collection(db, 'imoveis'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      onOwnedIds(snapshot.docs.map((d) => (d.data().id as string) || d.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateUserAccountProfile(
  uid: string,
  updates: {
    nome: string;
    tipoPessoa?: 'PF' | 'PJ';
    documento?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const patch: Record<string, unknown> = {
      nome: clampString(updates.nome, 120) || 'Usuário',
      updatedAt: serverTimestamp(),
    };
    if (updates.tipoPessoa !== undefined) patch.tipoPessoa = sanitizeTipoPessoa(updates.tipoPessoa);
    if (updates.documento !== undefined) patch.documento = clampString(updates.documento, 32);
    await updateDoc(doc(db, 'users', uid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function activateVistoriadorInFirestore(
  uid: string,
  input: {
    registroProfissional: string;
    areaAtuacao?: string;
    file: File;
  }
): Promise<{
  fileRecord: UserFileRecord;
  registroProfissional: string;
  areaAtuacao?: string;
}> {
  const cleanReg = clampString(input.registroProfissional, 64);
  if (!cleanReg) {
    throw new Error('Informe seu número de registro profissional.');
  }
  const cleanArea = clampString(input.areaAtuacao, 240);

  const fileRecord = await uploadUserFileToFirebase(
    uid,
    input.file,
    'documento_vistoriador',
    'vistoria'
  );

  const path = `users/${uid}`;
  const patch: Record<string, unknown> = {
    isVistoriador: true,
    registroProfissional: cleanReg,
    updatedAt: serverTimestamp(),
  };
  if (cleanArea) {
    patch.areaAtuacao = cleanArea;
  }

  try {
    await withTimeout(
      updateDoc(doc(db, 'users', uid), patch),
      FIREBASE_OP_TIMEOUT_MS,
      'Tempo limite excedido ao atualizar o perfil de Vistoriador no Cloud Firestore.'
    );
  } catch (error) {
    console.error('Erro ao atualizar users/{uid} para Vistoriador:', error);
    await deleteUserFileFromFirebase(uid, fileRecord).catch(() => {});
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    fileRecord,
    registroProfissional: cleanReg,
    areaAtuacao: cleanArea || undefined,
  };
}

export async function uploadUserFileToFirebase(
  uid: string,
  file: File,
  category: UserFileCategory = 'outros',
  prefixMode: 'standard' | 'vistoria' = 'standard'
): Promise<UserFileRecord> {
  validateUploadFile(file);
  if (!firebaseStorage) {
    throw new Error('Firebase Storage não inicializado.');
  }

  const fileId = generateId('file');
  const safeFileName = (file.name || 'arquivo')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  const storagePath =
    prefixMode === 'vistoria'
      ? `user_uploads/${uid}/vistoria_${Date.now()}_${safeFileName}`
      : `user_uploads/${uid}/${fileId}_${safeFileName}`;
  const storageRef = ref(firebaseStorage, storagePath);
  const contentType = clampString(file.type || 'application/octet-stream', 120);

  let downloadUrl = '';
  const storageAvailable = await isStorageBucketAvailable();
  if (storageAvailable) {
    try {
      await withTimeout(
        uploadBytes(storageRef, file, { contentType }),
        FIREBASE_OP_TIMEOUT_MS,
        'Tempo limite excedido ao enviar arquivo para o Firebase Storage.'
      );
      downloadUrl = await withTimeout(
        getDownloadURL(storageRef),
        FIREBASE_OP_TIMEOUT_MS,
        'Tempo limite excedido ao obter URL de download do Firebase Storage.'
      );
    } catch (error) {
      const code = (error as { code?: string } | null)?.code || '';
      if (code === 'storage/unauthorized') {
        console.error('Erro no Firebase Storage (uploadBytes/getDownloadURL):', error);
        throw new Error(
          formatFirebaseErrorMessage(error, 'Falha ao enviar arquivo para o Firebase Storage.')
        );
      }
      const bucket = firebaseStorage?.app?.options?.storageBucket || '';
      if (bucket) {
        storageBucketCache = { bucket, available: false, checkedAt: Date.now() };
      }
      console.warn(
        'Firebase Storage indisponível; salvando comprovante/miniatura diretamente no Cloud Firestore:',
        error
      );
      downloadUrl = await buildFallbackDownloadUrl(file);
    }
  } else {
    downloadUrl = await buildFallbackDownloadUrl(file);
  }

  const fileName = clampString(file.name, 200) || safeFileName;
  const firestorePath = `users/${uid}/files/${fileId}`;
  const metadata = {
    id: fileId,
    ownerId: uid,
    fileName,
    contentType,
    size: file.size,
    storagePath: clampString(storagePath, 500),
    downloadUrl: clampString(downloadUrl, 2048),
    category,
    uploadedAt: serverTimestamp(),
  };

  try {
    await withTimeout(
      setDoc(doc(db, 'users', uid, 'files', fileId), metadata),
      FIREBASE_OP_TIMEOUT_MS,
      'Tempo limite excedido ao salvar metadados do arquivo no Cloud Firestore.'
    );
  } catch (error) {
    console.error('Erro ao salvar metadados em users/{uid}/files:', error);
    await deleteObject(storageRef).catch(() => {});
    handleFirestoreError(error, OperationType.CREATE, firestorePath);
  }

  const nowIso = new Date().toISOString();
  return {
    id: fileId,
    ownerId: uid,
    userId: uid,
    fileName,
    name: fileName,
    contentType,
    size: file.size,
    storagePath,
    downloadUrl,
    category,
    uploadedAtIso: nowIso,
    createdAtIso: nowIso,
  };
}

export function subscribeUserFiles(
  uid: string,
  onFiles: (files: UserFileRecord[]) => void
): Unsubscribe {
  const path = `users/${uid}/files`;
  const q = query(
    collection(db, 'users', uid, 'files'),
    where('ownerId', '==', uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: UserFileRecord[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          const fileName = (data.fileName as string) || (data.name as string) || 'Arquivo';
          const ownerId = (data.ownerId as string) || (data.userId as string) || uid;
          const uploadedAtIso = timestampToIso(data.uploadedAt) || timestampToIso(data.createdAt);
          return {
            id: (data.id as string) || d.id,
            ownerId,
            userId: ownerId,
            fileName,
            name: fileName,
            contentType: (data.contentType as string) || 'application/octet-stream',
            size: Number(data.size || 0),
            storagePath: (data.storagePath as string) || '',
            downloadUrl: (data.downloadUrl as string) || '',
            category: (data.category as UserFileCategory) || 'outros',
            uploadedAtIso,
            createdAtIso: uploadedAtIso,
          };
        })
        .sort((a, b) => (b.uploadedAtIso || '').localeCompare(a.uploadedAtIso || ''));
      onFiles(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function resolveUserFileDownloadUrl(fileRecord: UserFileRecord): Promise<string> {
  if (fileRecord.downloadUrl?.startsWith('data:')) {
    return fileRecord.downloadUrl;
  }
  if (fileRecord.storagePath && (await isStorageBucketAvailable())) {
    try {
      return await getDownloadURL(ref(firebaseStorage, fileRecord.storagePath));
    } catch {
      if (fileRecord.downloadUrl) return fileRecord.downloadUrl;
      throw new Error('Não foi possível obter a URL de visualização deste arquivo.');
    }
  }
  if (fileRecord.downloadUrl) return fileRecord.downloadUrl;
  throw new Error('Arquivo sem URL disponível para visualização.');
}

export async function deleteUserFileFromFirebase(
  uid: string,
  fileRecord: UserFileRecord
): Promise<void> {
  const recordOwner = fileRecord.ownerId || fileRecord.userId;
  if (recordOwner && recordOwner !== uid) {
    throw new Error('Acesso negado: você só pode eliminar seus próprios arquivos.');
  }

  const isInlineFallback = Boolean(fileRecord.downloadUrl?.startsWith('data:'));
  if (fileRecord.storagePath && !isInlineFallback && (await isStorageBucketAvailable())) {
    try {
      await deleteObject(ref(firebaseStorage, fileRecord.storagePath));
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const ignorable = new Set([
        'storage/object-not-found',
        'storage/bucket-not-found',
        'storage/project-not-found',
        'storage/retry-limit-exceeded',
      ]);
      if (!code || !ignorable.has(code)) {
        throw err;
      }
    }
  }

  const path = `users/${uid}/files/${fileRecord.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'files', fileRecord.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapImovelDoc(docId: string, data: Record<string, unknown>): {
  property: Property;
  sortKey: string;
} {
  const status = (data.status as PropertyStatus | undefined) || 'disponivel';
  const fotos = Array.isArray(data.fotos)
    ? (data.fotos.filter((item): item is string => typeof item === 'string' && item.length > 0))
    : undefined;
  const rawGallery = Array.isArray(data.gallery) ? data.gallery : [];
  const gallery =
    rawGallery.length > 0
      ? rawGallery
      : (fotos || []).slice(0, 4).map((img, idx) => ({
          label: idx === 0 ? 'Fachada / Sala' : `Foto ${idx + 1}`,
          image: img,
        }));
  const primaryImage = (data.image as string) || (fotos && fotos[0]) || '';

  return {
    property: {
      id: (data.id as string) || docId,
      ownerId: (data.ownerId as string | undefined) || undefined,
      status,
      activeContractId: (data.activeContractId as string | undefined) || undefined,
      ref: (data.ref as string) || '#REF-0000',
      code: (data.code as string) || 'IMP-000',
      title: (data.title as string) || 'Imóvel',
      category: (data.category as Property['category']) || 'Apartamento',
      purpose: (data.purpose as Property['purpose']) || 'Alugar',
      price: Number(data.price || 0),
      iptu: Number(data.iptu || 0),
      condo: Number(data.condo || 0),
      condoIncluded: Boolean(data.condoIncluded),
      location: (data.location as string) || '',
      neighborhood: (data.neighborhood as string) || '',
      city: (data.city as string) || '',
      state: (data.state as string) || '',
      bedrooms: Number(data.bedrooms || 0),
      bedroomsNote: (data.bedroomsNote as string) || '',
      bathrooms: Number(data.bathrooms || 0),
      bathroomsNote: (data.bathroomsNote as string) || '',
      area: Number(data.area || 0),
      areaNote: (data.areaNote as string) || 'Útil',
      parking: Number(data.parking || 0),
      parkingNote: (data.parkingNote as string) || '',
      photoCount: Number(data.photoCount ?? (fotos ? fotos.length : 0)),
      image: primaryImage,
      fotos,
      gallery,
      exclusive: false,
      guaranteeTag: (data.guaranteeTag as string | undefined) || undefined,
      highlightNote: (data.highlightNote as string | undefined) || undefined,
      features: Array.isArray(data.features) ? data.features : [],
      description: (data.description as string) || '',
      furnished: Boolean(data.furnished),
      brokerName: (data.brokerName as string) || 'ImobGestão',
      brokerCreci: (data.brokerCreci as string) || 'CRECI-SP',
      coordinates: (data.coordinates as { x: number; y: number }) || { x: 50, y: 50 },
    },
    sortKey: timestampToIso(data.createdAt) || '',
  };
}

export function subscribePublicProperties(
  onProperties: (properties: Property[]) => void
): Unsubscribe {
  const path = 'imoveis';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapImovelDoc(d.id, d.data()))
        .filter((entry) => !entry.property.status || entry.property.status === 'disponivel')
        .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
        .map((entry) => entry.property);
      onProperties(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function listPublicPropertiesFromFirestore(): Promise<Property[]> {
  const path = 'imoveis';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => mapImovelDoc(d.id, d.data()))
      .filter((entry) => !entry.property.status || entry.property.status === 'disponivel')
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .map((entry) => entry.property);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPublicPropertyInFirestore(
  uid: string,
  prop: Omit<Property, 'id' | 'ref' | 'code'>
): Promise<Property> {
  const id = generateId('prop');
  const suffix = Math.floor(1000 + Math.random() * 8999);
  const refCode = `#REF-${suffix}`;
  const code = `IMP-${suffix}`;
  const path = `imoveis/${id}`;
  const status: PropertyStatus = prop.status || 'disponivel';
  const fotos = (prop.fotos || [])
    .map((url) => clampString(url, 2048))
    .filter(Boolean)
    .slice(0, 20);
  const primaryImage =
    fotos[0] ||
    clampString(prop.image, 2048) ||
    '/src/assets/images/apartamento_faria_lima_1796003412274.jpg';

  const docPayload: Record<string, unknown> = {
    id,
    ownerId: uid,
    status,
    ref: refCode,
    code,
    title: clampString(prop.title, 180) || 'Imóvel',
    category: clampString(prop.category, 60) || 'Apartamento',
    purpose: prop.purpose,
    price: Number(prop.price || 0),
    iptu: Number(prop.iptu || 0),
    condo: Number(prop.condo || 0),
    condoIncluded: Boolean(prop.condoIncluded),
    location: clampString(prop.location, 240) || 'Endereço não informado',
    neighborhood: clampString(prop.neighborhood, 100) || 'Centro',
    city: clampString(prop.city, 100) || 'São Paulo',
    state: clampString(prop.state, 10) || 'SP',
    bedrooms: Number(prop.bedrooms || 0),
    bedroomsNote: clampString(prop.bedroomsNote, 80),
    bathrooms: Number(prop.bathrooms || 0),
    bathroomsNote: clampString(prop.bathroomsNote, 80),
    area: Number(prop.area || 0),
    areaNote: clampString(prop.areaNote, 80),
    parking: Number(prop.parking || 0),
    parkingNote: clampString(prop.parkingNote, 80),
    photoCount: Number(prop.photoCount ?? fotos.length),
    image: primaryImage,
    fotos,
    gallery: (prop.gallery || []).slice(0, 20),
    exclusive: false,
    features: (prop.features || []).slice(0, 30).map((f) => clampString(f, 80)).filter(Boolean),
    description: clampString(prop.description, 4000) || 'Imóvel cadastrado.',
    furnished: Boolean(prop.furnished),
    brokerName: clampString(prop.brokerName, 120) || 'ImobGestão',
    brokerCreci: clampString(prop.brokerCreci, 60) || 'CRECI',
    coordinates: prop.coordinates || { x: 50, y: 50 },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (prop.guaranteeTag) docPayload.guaranteeTag = clampString(prop.guaranteeTag, 60);
  if (prop.highlightNote) docPayload.highlightNote = clampString(prop.highlightNote, 240);

  try {
    await withTimeout(
      setDoc(doc(db, 'imoveis', id), docPayload),
      FIREBASE_OP_TIMEOUT_MS,
      'Tempo limite excedido ao salvar o imóvel no Cloud Firestore.'
    );
    return {
      ...prop,
      id,
      ownerId: uid,
      status,
      exclusive: false,
      image: primaryImage,
      fotos,
      ref: refCode,
      code,
    };
  } catch (error) {
    console.error('Erro ao salvar imóvel no Cloud Firestore:', error);
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserFavorites(
  uid: string,
  onFavorites: (ids: string[]) => void
): Unsubscribe {
  const path = `users/${uid}/favorites`;
  const q = query(collection(db, 'users', uid, 'favorites'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      onFavorites(snapshot.docs.map((d) => (d.data().propertyId as string) || d.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function toggleUserFavoriteInFirestore(
  uid: string,
  propertyId: string,
  currentlyFavorited: boolean
): Promise<void> {
  const safePropId = sanitizeId(propertyId);
  const path = `users/${uid}/favorites/${safePropId}`;
  const favRef = doc(db, 'users', uid, 'favorites', safePropId);
  try {
    if (currentlyFavorited) {
      await deleteDoc(favRef);
    } else {
      await setDoc(favRef, {
        propertyId: safePropId,
        userId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      currentlyFavorited ? OperationType.DELETE : OperationType.CREATE,
      path
    );
  }
}

export function subscribeUserProposals(
  uid: string,
  onProposals: (proposals: Proposal[]) => void
): Unsubscribe {
  const path = `users/${uid}/proposals`;
  const q = query(
    collection(db, 'users', uid, 'proposals'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const sorted = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            item: {
              id: (data.id as string) || d.id,
              propertyRef: (data.propertyRef as string) || '',
              propertyTitle: (data.propertyTitle as string) || '',
              type: (data.type as Proposal['type']) || 'aluguel',
              amount: (data.amount as string) || '',
              notes: (data.notes as string) || '',
              createdAt: (data.createdAtLabel as string) || '',
            },
            sortKey: timestampToIso(data.createdAt) || (data.createdAtLabel as string) || '',
          };
        })
        .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
        .map((entry) => entry.item);
      onProposals(sorted);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createUserProposalInFirestore(
  uid: string,
  proposal: Omit<Proposal, 'id' | 'createdAt'>,
  createdAtLabel: string
): Promise<Proposal> {
  const id = generateId('prop-offer');
  const path = `users/${uid}/proposals/${id}`;
  const docData = {
    id,
    userId: uid,
    propertyRef: clampString(proposal.propertyRef, 40) || '#REF-0000',
    propertyTitle: clampString(proposal.propertyTitle, 180) || 'Imóvel',
    type: proposal.type,
    amount: clampString(proposal.amount, 60) || 'A combinar',
    notes: clampString(proposal.notes, 1000),
    createdAtLabel: clampString(createdAtLabel, 40) || new Date().toLocaleDateString('pt-BR'),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'proposals', id), docData);
    return {
      ...proposal,
      id,
      createdAt: createdAtLabel,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserWorkspaceRecords(
  uid: string,
  onData: (data: WorkspaceSnapshotData) => void
): Unsubscribe {
  const path = `users/${uid}/records`;
  const q = query(collection(db, 'users', uid, 'records'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const grouped: WorkspaceSnapshotData = {
        contracts: [],
        scheduledInspections: [],
        rooms: [],
        tickets: [],
        tenantInvoices: [],
        finInvoices: [],
        payouts: [],
        auditLog: [],
      };
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        const kind = data.kind as WorkspaceRecordKind;
        const payload = data.payload;
        if (!payload || typeof payload !== 'object') continue;
        switch (kind) {
          case 'contract':
            grouped.contracts.push(payload as Contract);
            break;
          case 'inspection':
            grouped.scheduledInspections.push(payload as ScheduledInspection);
            break;
          case 'room':
            grouped.rooms.push(payload as InspectionRoom);
            break;
          case 'ticket':
            grouped.tickets.push(payload as MaintenanceTicket);
            break;
          case 'tenantInvoice':
            grouped.tenantInvoices.push(payload as TenantInvoice);
            break;
          case 'finInvoice':
            grouped.finInvoices.push(payload as FinancialInvoice);
            break;
          case 'payout':
            grouped.payouts.push(payload as PayoutItem);
            break;
          case 'audit':
            grouped.auditLog.push(payload as AuditEntry);
            break;
        }
      }
      onData(grouped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertWorkspaceRecord(
  uid: string,
  kind: WorkspaceRecordKind,
  rawId: string,
  payload: object,
  isNew: boolean
): Promise<void> {
  const recordId = sanitizeId(`${kind}-${rawId}`);
  const path = `users/${uid}/records/${recordId}`;
  const docRef = doc(db, 'users', uid, 'records', recordId);
  const cleanPayload = stripUndefinedDeep(payload);

  return serializeByKey(`record:${uid}:${recordId}`, async () => {
    try {
      await runTransaction(db, async (tx) => {
        const existingSnap = await tx.get(docRef);
        if (existingSnap.exists()) {
          tx.update(docRef, {
            payload: cleanPayload,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(docRef, {
            id: recordId,
            userId: uid,
            kind,
            payload: cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  });
}

function mapMensagemDoc(docId: string, data: Record<string, unknown>, hasPendingWrites: boolean): DirectMessage {
  return {
    id: (data.id as string) || docId,
    imovelId: (data.imovelId as string) || '',
    imovelTitulo: (data.imovelTitulo as string) || 'Imóvel',
    donoId: (data.donoId as string) || '',
    donoNome: (data.donoNome as string | undefined) || undefined,
    interessadoId: (data.interessadoId as string) || '',
    interessadoNome: (data.interessadoNome as string) || 'Interessado',
    remetenteId: (data.remetenteId as string) || '',
    texto: (data.texto as string) || '',
    lida: Boolean(data.lida),
    createdAtIso:
      timestampToIso(data.createdAt) || (hasPendingWrites ? new Date().toISOString() : undefined),
  };
}

export function subscribeUserDirectMessages(
  uid: string,
  onMessages: (messages: DirectMessage[]) => void
): Unsubscribe {
  const path = 'mensagens';
  const donoMap = new Map<string, DirectMessage>();
  const interessadoMap = new Map<string, DirectMessage>();

  const emitMerged = () => {
    const merged = new Map<string, DirectMessage>();
    donoMap.forEach((v, k) => merged.set(k, v));
    interessadoMap.forEach((v, k) => merged.set(k, v));
    const sorted = Array.from(merged.values()).sort((a, b) =>
      (a.createdAtIso || '').localeCompare(b.createdAtIso || '')
    );
    onMessages(sorted);
  };

  const qDono = query(collection(db, path), where('donoId', '==', uid));
  const qInteressado = query(collection(db, path), where('interessadoId', '==', uid));

  const unsubDono = onSnapshot(
    qDono,
    (snapshot) => {
      donoMap.clear();
      snapshot.docs.forEach((d) => {
        const msg = mapMensagemDoc(d.id, d.data(), snapshot.metadata.hasPendingWrites);
        donoMap.set(msg.id, msg);
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  const unsubInteressado = onSnapshot(
    qInteressado,
    (snapshot) => {
      interessadoMap.clear();
      snapshot.docs.forEach((d) => {
        const msg = mapMensagemDoc(d.id, d.data(), snapshot.metadata.hasPendingWrites);
        interessadoMap.set(msg.id, msg);
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  return () => {
    unsubDono();
    unsubInteressado();
  };
}

export async function sendDirectMessageInFirestore(
  uid: string,
  input: {
    imovelId: string;
    imovelTitulo: string;
    donoId: string;
    donoNome?: string;
    interessadoId: string;
    interessadoNome: string;
    texto: string;
  }
): Promise<DirectMessage> {
  const safeImovelId = sanitizeId(input.imovelId);
  const safeDonoId = sanitizeId(input.donoId);
  const safeInteressadoId = sanitizeId(input.interessadoId);

  if (safeDonoId === safeInteressadoId) {
    throw new Error('Não é possível enviar uma mensagem direta para você mesmo neste imóvel.');
  }
  if (uid !== safeDonoId && uid !== safeInteressadoId) {
    throw new Error('Apenas o dono do imóvel ou o interessado podem enviar mensagens nesta conversa.');
  }

  const cleanTexto = clampString(input.texto, 2000);
  if (!cleanTexto) {
    throw new Error('Digite uma mensagem antes de enviar.');
  }

  const id = generateId('msg');
  const path = `mensagens/${id}`;
  const cleanImovelTitulo = clampString(input.imovelTitulo, 180) || 'Imóvel';
  const cleanInteressadoNome = clampString(input.interessadoNome, 120) || 'Interessado';
  const cleanDonoNome = clampString(input.donoNome, 120);

  const docPayload: Record<string, unknown> = {
    id,
    imovelId: safeImovelId,
    imovelTitulo: cleanImovelTitulo,
    donoId: safeDonoId,
    interessadoId: safeInteressadoId,
    interessadoNome: cleanInteressadoNome,
    remetenteId: uid,
    texto: cleanTexto,
    lida: false,
    createdAt: serverTimestamp(),
  };

  if (cleanDonoNome) {
    docPayload.donoNome = cleanDonoNome;
  }

  try {
    await setDoc(doc(db, 'mensagens', id), docPayload);
    return {
      id,
      imovelId: safeImovelId,
      imovelTitulo: cleanImovelTitulo,
      donoId: safeDonoId,
      donoNome: cleanDonoNome || undefined,
      interessadoId: safeInteressadoId,
      interessadoNome: cleanInteressadoNome,
      remetenteId: uid,
      texto: cleanTexto,
      lida: false,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markMessagesAsReadInFirestore(
  uid: string,
  messages: DirectMessage[]
): Promise<void> {
  const unreadIncoming = messages.filter(
    (m) => !m.lida && m.remetenteId !== uid && (m.donoId === uid || m.interessadoId === uid)
  );
  if (unreadIncoming.length === 0) return;

  await Promise.all(
    unreadIncoming.map(async (m) => {
      const path = `mensagens/${m.id}`;
      try {
        await updateDoc(doc(db, 'mensagens', m.id), { lida: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    })
  );
}

export function subscribeUserManutencoes(
  uid: string,
  onTickets: (tickets: MaintenanceTicket[]) => void
): Unsubscribe {
  const path = 'manutencoes';
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MaintenanceTicket[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          const fotos = Array.isArray(data.fotos)
            ? data.fotos.filter((u): u is string => typeof u === 'string' && u.length > 0)
            : [];
          return {
            id: (data.id as string) || d.id,
            ownerId: (data.ownerId as string) || uid,
            number: Number(data.number || 1),
            title: (data.title as string) || 'Chamado de Manutenção',
            category: (data.category as MaintenanceTicket['category']) || 'outros',
            room: (data.room as string) || 'Área Social',
            urgency: (data.urgency as MaintenanceTicket['urgency']) || 'media',
            unit: (data.unit as string) || 'Unidade Urbana',
            technician: (data.technician as string) || 'Equipe Técnica Credenciada',
            sla: (data.sla as string) || 'SLA: Resolução em até 24h',
            openedAt: (data.openedAt as string) || '',
            status: (data.status as MaintenanceTicket['status']) || 'Em Andamento',
            description: (data.description as string) || '',
            photos: fotos,
            fotos,
            messages: Array.isArray(data.messages) ? (data.messages as MaintenanceTicket['messages']) : [],
          };
        })
        .sort((a, b) => b.number - a.number);
      onTickets(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createManutencaoInFirestore(
  uid: string,
  ticket: MaintenanceTicket
): Promise<MaintenanceTicket> {
  const safeId = sanitizeId(ticket.id);
  const path = `manutencoes/${safeId}`;
  const fotos = (ticket.fotos || ticket.photos || [])
    .map((u) => clampString(u, 2048))
    .filter(Boolean)
    .slice(0, 20);
  const cleanMessages = stripUndefinedDeep(ticket.messages || []).slice(0, 200);

  const docPayload = {
    id: safeId,
    ownerId: uid,
    number: Math.max(1, Number(ticket.number || 1)),
    title: clampString(ticket.title, 180) || 'Chamado de Manutenção',
    category: ticket.category,
    room: clampString(ticket.room, 120) || 'Área Social',
    urgency: ticket.urgency,
    unit: clampString(ticket.unit, 120) || 'Unidade Urbana',
    technician: clampString(ticket.technician, 120) || 'Equipe Técnica Credenciada',
    sla: clampString(ticket.sla, 120) || 'SLA: Resolução em até 24h',
    openedAt: clampString(ticket.openedAt, 160),
    status: ticket.status || 'Em Andamento',
    description: clampString(ticket.description, 2000) || 'Manutenção solicitada.',
    fotos,
    messages: cleanMessages,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'manutencoes', safeId), docPayload);
    return {
      ...ticket,
      id: safeId,
      ownerId: uid,
      photos: fotos,
      fotos,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateManutencaoMessagesInFirestore(
  uid: string,
  ticketId: string,
  messages: MaintenanceTicket['messages']
): Promise<void> {
  const safeId = sanitizeId(ticketId);
  const path = `manutencoes/${safeId}`;
  try {
    const cleanMessages = stripUndefinedDeep(messages || []).slice(0, 200);
    await updateDoc(doc(db, 'manutencoes', safeId), {
      messages: cleanMessages,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapContratoDoc(
  docId: string,
  data: Record<string, unknown>,
  hasPendingWrites: boolean
): FirestoreContract {
  const nowIso = new Date().toISOString();
  return {
    id: (data.id as string) || docId,
    imovelId: (data.imovelId as string) || '',
    imovelRef: (data.imovelRef as string | undefined) || undefined,
    imovelTitulo: (data.imovelTitulo as string) || 'Imóvel',
    imovelLocalizacao: (data.imovelLocalizacao as string | undefined) || undefined,
    imovelImagem: (data.imovelImagem as string | undefined) || undefined,
    proprietarioId: (data.proprietarioId as string) || '',
    proprietarioNome: (data.proprietarioNome as string | undefined) || undefined,
    clienteId: (data.clienteId as string) || '',
    clienteNome: (data.clienteNome as string) || 'Cliente',
    clienteEmail: (data.clienteEmail as string | undefined) || undefined,
    clienteDocumento: (data.clienteDocumento as string | undefined) || undefined,
    tipo: data.tipo === 'compra' ? 'compra' : 'aluguel',
    valor: Number(data.valor || 0),
    observacoes: (data.observacoes as string | undefined) || undefined,
    status: data.status === 'pago' ? 'pago' : 'pendente',
    vencimento: (data.vencimento as string) || '',
    createdAtIso: timestampToIso(data.createdAt) || (hasPendingWrites ? nowIso : undefined),
    pagoEmIso:
      timestampToIso(data.pagoEm) ||
      (hasPendingWrites && data.status === 'pago' ? nowIso : undefined),
    updatedAtIso: timestampToIso(data.updatedAt) || (hasPendingWrites ? nowIso : undefined),
  };
}

export function subscribeUserContratos(
  uid: string,
  onContratos: (contratos: FirestoreContract[]) => void
): Unsubscribe {
  const path = 'contratos';
  const clienteMap = new Map<string, FirestoreContract>();
  const proprietarioMap = new Map<string, FirestoreContract>();

  const emitMerged = () => {
    const merged = new Map<string, FirestoreContract>();
    clienteMap.forEach((v, k) => merged.set(k, v));
    proprietarioMap.forEach((v, k) => merged.set(k, v));
    const sorted = Array.from(merged.values()).sort((a, b) =>
      (b.createdAtIso || '').localeCompare(a.createdAtIso || '')
    );
    onContratos(sorted);
  };

  const qCliente = query(collection(db, path), where('clienteId', '==', uid));
  const qProprietario = query(collection(db, path), where('proprietarioId', '==', uid));

  const unsubCliente = onSnapshot(
    qCliente,
    (snapshot) => {
      clienteMap.clear();
      snapshot.docs.forEach((d) => {
        const c = mapContratoDoc(d.id, d.data(), snapshot.metadata.hasPendingWrites);
        clienteMap.set(c.id, c);
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  const unsubProprietario = onSnapshot(
    qProprietario,
    (snapshot) => {
      proprietarioMap.clear();
      snapshot.docs.forEach((d) => {
        const c = mapContratoDoc(d.id, d.data(), snapshot.metadata.hasPendingWrites);
        proprietarioMap.set(c.id, c);
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  return () => {
    unsubCliente();
    unsubProprietario();
  };
}

export async function createContratoAndReservePropertyInFirestore(
  uid: string,
  input: {
    imovelId: string;
    imovelRef?: string;
    imovelTitulo: string;
    imovelLocalizacao?: string;
    imovelImagem?: string;
    proprietarioId: string;
    proprietarioNome?: string;
    clienteNome: string;
    clienteEmail?: string;
    clienteDocumento?: string;
    tipo: 'aluguel' | 'compra';
    valor: number;
    vencimento: string;
    observacoes?: string;
  }
): Promise<FirestoreContract> {
  const safeImovelId = sanitizeId(input.imovelId);
  const safeProprietarioId = sanitizeId(input.proprietarioId);
  if (safeProprietarioId === uid) {
    throw new Error('Não é possível alugar ou comprar um imóvel que pertence à sua própria conta.');
  }

  const contratoId = generateId('ct');
  const path = `contratos/${contratoId}`;
  const cleanImovelTitulo = clampString(input.imovelTitulo, 180) || 'Imóvel';
  const cleanImovelRef = clampString(input.imovelRef, 40);
  const cleanImovelLocalizacao = clampString(input.imovelLocalizacao, 240);
  const cleanImovelImagem = clampString(input.imovelImagem, 2048);
  const cleanProprietarioNome = clampString(input.proprietarioNome, 120);
  const cleanClienteNome = clampString(input.clienteNome, 120) || 'Cliente';
  const cleanClienteEmail = clampString(input.clienteEmail, 180);
  const cleanClienteDocumento = clampString(input.clienteDocumento, 32);
  const cleanObservacoes = clampString(input.observacoes, 1000);
  const cleanVencimento = clampString(input.vencimento, 40) || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const parsedValor = Number(input.valor);
  const numericValor = Number.isFinite(parsedValor) ? Math.max(0, parsedValor) : 0;

  const docPayload: Record<string, unknown> = {
    id: contratoId,
    imovelId: safeImovelId,
    imovelTitulo: cleanImovelTitulo,
    proprietarioId: safeProprietarioId,
    clienteId: uid,
    clienteNome: cleanClienteNome,
    tipo: input.tipo,
    valor: numericValor,
    status: 'pendente',
    vencimento: cleanVencimento,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanImovelRef) docPayload.imovelRef = cleanImovelRef;
  if (cleanImovelLocalizacao) docPayload.imovelLocalizacao = cleanImovelLocalizacao;
  if (cleanImovelImagem) docPayload.imovelImagem = cleanImovelImagem;
  if (cleanProprietarioNome) docPayload.proprietarioNome = cleanProprietarioNome;
  if (cleanClienteEmail) docPayload.clienteEmail = cleanClienteEmail;
  if (cleanClienteDocumento) docPayload.clienteDocumento = cleanClienteDocumento;
  if (cleanObservacoes) docPayload.observacoes = cleanObservacoes;

  const propertyRef = doc(db, 'imoveis', safeImovelId);
  const contratoRef = doc(db, 'contratos', contratoId);

  if (firebaseAuth?.currentUser?.uid === uid) {
    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (!userSnap.exists()) {
        await ensureUserAccount(firebaseAuth.currentUser);
      }
    } catch {
      // ignore non-critical profile pre-check; contract creation rule validates auth directly
    }
  }

  let propSnap;
  try {
    propSnap = await getDoc(propertyRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `imoveis/${safeImovelId}`);
  }

  if (propSnap.exists()) {
    const propData = propSnap.data();
    const existingOwnerId =
      typeof propData.ownerId === 'string' && propData.ownerId.trim()
        ? sanitizeId(propData.ownerId)
        : safeProprietarioId;
    const existingStatus = propData.status as string | undefined;
    if (existingOwnerId === uid) {
      throw new Error('Você não pode contratar um imóvel cadastrado na sua própria conta.');
    }
    if (existingStatus && existingStatus !== 'disponivel') {
      throw new Error('Este imóvel já foi contratado e não está mais disponível.');
    }

    docPayload.proprietarioId = existingOwnerId;
    const nextPropertyStatus: PropertyStatus = input.tipo === 'compra' ? 'vendido' : 'alugado';
    const batch = writeBatch(db);
    batch.set(contratoRef, docPayload);
    batch.update(propertyRef, {
      status: nextPropertyStatus,
      activeContractId: contratoId,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${path} + imoveis/${safeImovelId}`);
    }
  } else {
    try {
      await setDoc(contratoRef, docPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const nowIso = new Date().toISOString();
  return {
    id: contratoId,
    imovelId: safeImovelId,
    imovelRef: cleanImovelRef || undefined,
    imovelTitulo: cleanImovelTitulo,
    imovelLocalizacao: cleanImovelLocalizacao || undefined,
    imovelImagem: cleanImovelImagem || undefined,
    proprietarioId: (docPayload.proprietarioId as string) || safeProprietarioId,
    proprietarioNome: cleanProprietarioNome || undefined,
    clienteId: uid,
    clienteNome: cleanClienteNome,
    clienteEmail: cleanClienteEmail || undefined,
    clienteDocumento: cleanClienteDocumento || undefined,
    tipo: input.tipo,
    valor: numericValor,
    observacoes: cleanObservacoes || undefined,
    status: 'pendente',
    vencimento: cleanVencimento,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export async function payContratoInFirestore(uid: string, contratoId: string): Promise<void> {
  const safeId = sanitizeId(contratoId);
  const path = `contratos/${safeId}`;
  try {
    await updateDoc(doc(db, 'contratos', safeId), {
      status: 'pago',
      pagoEm: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}


