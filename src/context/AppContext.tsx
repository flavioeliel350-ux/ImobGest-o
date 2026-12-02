import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { INITIAL_PROPERTIES, INITIAL_ROOMS } from '../data/mockData';
import {
  firebaseAuth,
  isFirebaseConfigured,
  registerWithEmail,
  reloadCurrentUser,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
} from '../lib/firebaseClient';
import {
  activateVistoriadorInFirestore,
  createContratoAndReservePropertyInFirestore,
  createManutencaoInFirestore,
  createPublicPropertyInFirestore,
  createUserProposalInFirestore,
  deleteUserFileFromFirebase,
  ensureUserAccount,
  type EnsureUserAccountExtra,
  formatFirebaseErrorMessage,
  markMessagesAsReadInFirestore,
  payContratoInFirestore,
  sendDirectMessageInFirestore,
  subscribePublicProperties,
  subscribeUserContratos,
  subscribeUserDirectMessages,
  subscribeUserFavorites,
  subscribeUserFiles,
  subscribeUserManutencoes,
  subscribeUserOwnedPropertyIds,
  subscribeUserProfile,
  subscribeUserProposals,
  subscribeUserWorkspaceRecords,
  toggleUserFavoriteInFirestore,
  updateManutencaoMessagesInFirestore,
  uploadUserFileToFirebase,
  upsertWorkspaceRecord,
} from '../services/firebaseService';
import {
  ActiveViewRole,
  AuditEntry,
  ChatThreadSelection,
  Contract,
  DirectMessage,
  FinancialInvoice,
  FirestoreContract,
  InspectionItemStatus,
  InspectionRoom,
  MaintenanceTicket,
  PayoutItem,
  Property,
  Proposal,
  ScheduledInspection,
  ScreenId,
  TenantInvoice,
  UserFileCategory,
  UserFileRecord,
  UserProfile,
} from '../types/imob';
import { addDaysISODate, getCurrentTimeHHMM, getCurrentTimestampBR } from '../utils/formatters';

interface PersistedState {
  properties: Property[];
  contracts: Contract[];
  contratos: FirestoreContract[];
  scheduledInspections: ScheduledInspection[];
  rooms: InspectionRoom[];
  tickets: MaintenanceTicket[];
  tenantInvoices: TenantInvoice[];
  finInvoices: FinancialInvoice[];
  payouts: PayoutItem[];
  auditLog: AuditEntry[];
  proposals: Proposal[];
  favorites: string[];
  userFiles: UserFileRecord[];
  directMessages: DirectMessage[];
  reportHomologated: boolean;
  user: UserProfile;
}

interface NavigateOptions {
  propertyId?: string;
  contractId?: string;
  inspectionId?: string;
}

interface ToastState {
  message: string;
  type: 'success' | 'info' | 'error';
  visible: boolean;
}

export interface RegisterUserInput {
  nome: string;
  email: string;
  password: string;
  tipoPessoa: 'PF' | 'PJ';
  documento: string;
}

interface AppContextValue {
  authReady: boolean;
  currentScreen: ScreenId;
  navigateTo: (screen: ScreenId, options?: NavigateOptions) => void;
  selectedPropertyId: string;
  setSelectedPropertyId: (id: string) => void;
  selectedProperty: Property;
  selectedContractId: string | null;
  setSelectedContractId: (id: string | null) => void;
  activeInspectionId: string;
  setActiveInspectionId: (id: string) => void;
  reportHomologated: boolean;
  homologateInspection: () => void;
  properties: Property[];
  addProperty: (prop: Omit<Property, 'id' | 'ref' | 'code'>) => Promise<Property>;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  proposals: Proposal[];
  addProposal: (proposal: Omit<Proposal, 'id' | 'createdAt'>) => void;
  contracts: Contract[];
  addContract: (contract: Omit<Contract, 'id'>) => Contract;
  updateContractStatus: (id: string, status: Contract['status']) => void;
  contratos: FirestoreContract[];
  clientContratos: FirestoreContract[];
  ownerContratos: FirestoreContract[];
  closePropertyContract: (input: {
    property: Property;
    tipo: 'aluguel' | 'compra';
    valor?: number;
    observacoes?: string;
  }) => Promise<FirestoreContract>;
  payContrato: (contratoId: string) => Promise<boolean>;
  scheduledInspections: ScheduledInspection[];
  addInspection: (item: Omit<ScheduledInspection, 'id' | 'reportCode'>) => ScheduledInspection | null;
  rooms: InspectionRoom[];
  updateInspectionItemStatus: (roomId: string, itemId: string, status: InspectionItemStatus) => void;
  updateRoomNotes: (roomId: string, notes: string) => void;
  toggleRoomComplete: (roomId: string) => void;
  addRoomItem: (roomId: string, title: string, spec: string) => void;
  tickets: MaintenanceTicket[];
  addTicket: (ticket: {
    category: MaintenanceTicket['category'];
    room: string;
    urgency: MaintenanceTicket['urgency'];
    description: string;
    photos?: string[];
    fotos?: string[];
  }) => Promise<MaintenanceTicket>;
  sendTicketMessage: (ticketId: string, text: string) => void;
  tenantInvoices: TenantInvoice[];
  payTenantInvoice: (invoiceId: string) => void;
  finInvoices: FinancialInvoice[];
  markFinInvoicePaid: (invoiceId: string, method?: string) => void;
  payouts: PayoutItem[];
  releasePayout: (payoutId: string) => void;
  releaseAllReadyPayouts: () => void;
  auditLog: AuditEntry[];
  addManualFinancialEntry: (entry: { type: string; amount: number; propertyTitle: string }) => void;
  userFiles: UserFileRecord[];
  isUploadingFile: boolean;
  uploadUserFile: (
    file: File,
    category?: UserFileCategory,
    throwOnError?: boolean
  ) => Promise<UserFileRecord | null>;
  deleteUserFile: (fileRecord: UserFileRecord) => Promise<void>;
  directMessages: DirectMessage[];
  unreadMessagesCount: number;
  activeChatThread: ChatThreadSelection | null;
  openChatThread: (thread: ChatThreadSelection) => void;
  closeChatThread: () => void;
  sendDirectMessage: (thread: ChatThreadSelection, texto: string) => Promise<boolean>;
  markThreadMessagesRead: (thread: ChatThreadSelection) => void;
  user: UserProfile;
  activeView: ActiveViewRole;
  isPropertyOwner: boolean;
  canAccessFinancial: boolean;
  becomeInspectorModalOpen: boolean;
  setBecomeInspectorModalOpen: (open: boolean) => void;
  userFilesModalOpen: boolean;
  setUserFilesModalOpen: (open: boolean) => void;
  isActivatingVistoriador: boolean;
  becomeVistoriador: (input: {
    registroProfissional: string;
    areaAtuacao: string;
    file: File;
  }) => Promise<boolean>;
  isVerificationBusy: boolean;
  loginUser: (email: string, name?: string, password?: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<boolean>;
  registerUser: (profile: RegisterUserInput) => Promise<boolean>;
  resendVerificationEmailAction: () => Promise<void>;
  checkEmailVerificationAction: () => Promise<boolean>;
  logoutUser: () => void;
  toast: ToastState;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  hideToast: () => void;
}

const ANONYMOUS_USER: UserProfile = {
  name: 'Visitante',
  nome: 'Visitante',
  email: 'Entrar na conta',
  tipoPessoa: 'PF',
  documento: '',
  isVistoriador: false,
  emailVerified: false,
  role: 'Inquilino',
  unit: '',
  authenticated: false,
};

const INITIAL_STATE: PersistedState = {
  properties: INITIAL_PROPERTIES,
  contracts: [],
  contratos: [],
  scheduledInspections: [],
  rooms: INITIAL_ROOMS,
  tickets: [],
  tenantInvoices: [],
  finInvoices: [],
  payouts: [],
  auditLog: [],
  proposals: [],
  favorites: [],
  userFiles: [],
  directMessages: [],
  reportHomologated: false,
  user: ANONYMOUS_USER,
};

function mapFirebaseAuthError(err: unknown, fallback: string): string {
  const code = (err as { code?: string } | null)?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta cadastrada com este e-mail.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
    case 'auth/operation-not-allowed':
      return 'Provedor E-mail/Senha não habilitado no Firebase Console (Authentication → Sign-in method).';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Autenticação cancelada pelo usuário.';
    case 'auth/popup-blocked':
      return 'Pop-up bloqueado pelo navegador. Habilite pop-ups para continuar.';
    default:
      return err instanceof Error && err.message ? err.message : fallback;
  }
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(INITIAL_STATE);
  const [authReady, setAuthReady] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isActivatingVistoriador, setIsActivatingVistoriador] = useState(false);
  const [isVerificationBusy, setIsVerificationBusy] = useState(false);
  const [ownedPropertyIds, setOwnedPropertyIds] = useState<string[]>([]);
  const [becomeInspectorModalOpen, setBecomeInspectorModalOpen] = useState(false);
  const [userFilesModalOpen, setUserFilesModalOpen] = useState(false);
  const [activeChatThread, setActiveChatThread] = useState<ChatThreadSelection | null>(null);
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('inicio');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(INITIAL_PROPERTIES[0].id);
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [activeInspectionId, setActiveInspectionId] = useState<string>('');
  const [toast, setToast] = useState<ToastState>({
    message: '',
    type: 'success',
    visible: false,
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  const pendingRegistrationMetaRef = useRef<EnsureUserAccountExtra | null>(null);
  const subsCleanupRef = useRef<(() => void) | null>(null);
  const manutencoesTicketsRef = useRef<MaintenanceTicket[]>([]);
  const workspaceTicketsRef = useRef<MaintenanceTicket[]>([]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'info' | 'error' = 'success') => {
      setToast({ message, type, visible: true });
    },
    []
  );

  const hideToast = useCallback(() => {
    setToast((prev) => ({ ...prev, visible: false }));
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const unsubscribe = subscribePublicProperties((firestoreProps) => {
      setState((prev) => {
        const pendingTemp = prev.properties.filter(
          (p) =>
            p.id.startsWith('prop-pending-') &&
            !firestoreProps.some((fp) => fp.title === p.title && fp.ownerId === p.ownerId)
        );
        const merged = [
          ...pendingTemp,
          ...firestoreProps,
          ...INITIAL_PROPERTIES.filter(
            (mockProp) => !firestoreProps.some((fp) => fp.id === mockProp.id)
          ),
        ];
        return { ...prev, properties: merged };
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const attachUserSubscriptions = useCallback((uid: string, emailVerified: boolean) => {
    subsCleanupRef.current?.();

    const unsubProfile = subscribeUserProfile(uid, emailVerified, (profile) => {
      setState((prev) => ({ ...prev, user: profile }));
    });

    if (!emailVerified) {
      subsCleanupRef.current = () => {
        unsubProfile();
      };
      return;
    }

    const unsubOwnedProps = subscribeUserOwnedPropertyIds(uid, (ids) => {
      setOwnedPropertyIds(ids);
    });

    const unsubFiles = subscribeUserFiles(uid, (files) => {
      setState((prev) => ({ ...prev, userFiles: files }));
    });

    const unsubFavs = subscribeUserFavorites(uid, (favIds) => {
      setState((prev) => ({ ...prev, favorites: favIds }));
    });

    const unsubProps = subscribeUserProposals(uid, (proposals) => {
      setState((prev) => ({ ...prev, proposals }));
    });

    const unsubDirectMessages = subscribeUserDirectMessages(uid, (directMessages) => {
      setState((prev) => ({ ...prev, directMessages }));
    });

    const unsubContratos = subscribeUserContratos(uid, (contratos) => {
      const contractedStatusByPropId = new Map<string, 'alugado' | 'vendido'>();
      for (const c of contratos) {
        if (!contractedStatusByPropId.has(c.imovelId)) {
          contractedStatusByPropId.set(c.imovelId, c.tipo === 'compra' ? 'vendido' : 'alugado');
        }
      }
      setState((prev) => ({
        ...prev,
        contratos,
        properties: prev.properties.map((p) => {
          const nextSt = contractedStatusByPropId.get(p.id);
          return nextSt && (!p.status || p.status === 'disponivel')
            ? { ...p, status: nextSt }
            : p;
        }),
      }));
    });

    const mergeTickets = () => {
      const merged = new Map<string, MaintenanceTicket>();
      for (const t of manutencoesTicketsRef.current) {
        merged.set(t.id, t);
      }
      for (const t of workspaceTicketsRef.current) {
        if (!merged.has(t.id)) {
          merged.set(t.id, t);
        }
      }
      return Array.from(merged.values()).sort((a, b) => b.number - a.number);
    };

    const unsubManutencoes = subscribeUserManutencoes(uid, (manutTickets) => {
      manutencoesTicketsRef.current = manutTickets;
      setState((prev) => ({
        ...prev,
        tickets: mergeTickets(),
      }));
    });

    const unsubRecords = subscribeUserWorkspaceRecords(uid, (data) => {
      workspaceTicketsRef.current = data.tickets;
      setState((prev) => ({
        ...prev,
        contracts: data.contracts,
        scheduledInspections: data.scheduledInspections,
        rooms: data.rooms.length > 0 ? data.rooms : INITIAL_ROOMS,
        tickets: mergeTickets(),
        tenantInvoices: data.tenantInvoices,
        finInvoices: data.finInvoices,
        payouts: data.payouts,
        auditLog: data.auditLog,
        reportHomologated: data.scheduledInspections.some((s) => s.status === 'Homologada'),
      }));
      if (data.scheduledInspections.length > 0) {
        setActiveInspectionId((curr) =>
          data.scheduledInspections.some((s) => s.id === curr)
            ? curr
            : data.scheduledInspections[0].id
        );
      }
    });

    subsCleanupRef.current = () => {
      unsubProfile();
      unsubOwnedProps();
      unsubFiles();
      unsubFavs();
      unsubProps();
      unsubDirectMessages();
      unsubContratos();
      unsubManutencoes();
      unsubRecords();
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !firebaseAuth) {
      setAuthReady(true);
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      subsCleanupRef.current?.();
      subsCleanupRef.current = null;

      if (!fbUser) {
        manutencoesTicketsRef.current = [];
        workspaceTicketsRef.current = [];
        setState((prev) => ({
          ...INITIAL_STATE,
          properties: prev.properties,
        }));
        setOwnedPropertyIds([]);
        setActiveChatThread(null);
        setAuthReady(true);
        return;
      }

      try {
        const extra = pendingRegistrationMetaRef.current ?? undefined;
        const account = await ensureUserAccount(fbUser, extra);
        setState((prev) => ({ ...prev, user: account }));
        attachUserSubscriptions(fbUser.uid, fbUser.emailVerified);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Erro ao carregar dados da conta no Firestore.',
          'error'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      subsCleanupRef.current?.();
      subsCleanupRef.current = null;
      unsubscribeAuth();
    };
  }, [attachUserSubscriptions, showToast]);

  useEffect(() => {
    if (!toast.visible) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toast.visible, toast.message]);

  const navigateTo = (screen: ScreenId, options?: NavigateOptions) => {
    if (options?.propertyId) setSelectedPropertyId(options.propertyId);
    if (options?.contractId !== undefined) setSelectedContractId(options.contractId);
    if (options?.inspectionId) setActiveInspectionId(options.inspectionId);
    setCurrentScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedProperty =
    state.properties.find((p) => p.id === selectedPropertyId) ||
    state.properties[0] ||
    INITIAL_PROPERTIES[0];

  const requireUid = (actionMsg: string): string | null => {
    if (!isFirebaseConfigured) {
      showToast(
        'Firebase desconectado. Informe o ID ou as chaves públicas do projeto ImobGestaoBase para conectar.',
        'error'
      );
      return null;
    }
    const uid = firebaseAuth?.currentUser?.uid || stateRef.current.user.uid;
    if (!uid || !stateRef.current.user.authenticated) {
      showToast(actionMsg, 'error');
      return null;
    }
    if (!stateRef.current.user.emailVerified && !firebaseAuth?.currentUser?.emailVerified) {
      showToast('Confirme seu e-mail para liberar os recursos da conta.', 'error');
      return null;
    }
    return uid;
  };

  const requireVistoriador = (actionMsg: string): string | null => {
    const uid = requireUid(actionMsg);
    if (!uid) return null;
    if (stateRef.current.user.tipoPessoa !== 'PF' || !stateRef.current.user.isVistoriador) {
      showToast(
        'Funcionalidade exclusiva para contas Pessoa Física ativadas como Vistoriador.',
        'error'
      );
      return null;
    }
    return uid;
  };

  const clientContratos =
    state.user.authenticated && state.user.uid
      ? state.contratos.filter((c) => c.clienteId === state.user.uid)
      : [];

  const ownerContratos =
    state.user.authenticated && state.user.uid
      ? state.contratos.filter((c) => c.proprietarioId === state.user.uid)
      : [];

  const isPropertyOwner = Boolean(
    state.user.authenticated &&
      state.user.tipoPessoa === 'PF' &&
      (ownedPropertyIds.length > 0 ||
        (state.user.uid ? state.properties.some((p) => p.ownerId === state.user.uid) : false))
  );

  const canAccessFinancial = Boolean(
    state.user.authenticated &&
      (state.user.tipoPessoa === 'PJ' || isPropertyOwner || ownerContratos.length > 0)
  );

  const activeView: ActiveViewRole =
    state.user.tipoPessoa === 'PJ' ? 'empresa' : 'cliente';

  const addProperty = async (
    prop: Omit<Property, 'id' | 'ref' | 'code'>
  ): Promise<Property> => {
    const uid = requireUid('Faça login para cadastrar imóveis no catálogo.');
    if (!uid) {
      throw new Error('Faça login com e-mail verificado para cadastrar imóveis.');
    }

    const propWithDefaults: Omit<Property, 'id' | 'ref' | 'code'> = {
      ...prop,
      status: 'disponivel',
      exclusive: false,
    };

    const created = await createPublicPropertyInFirestore(uid, propWithDefaults);
    setState((prev) => {
      const alreadyExists = prev.properties.some((p) => p.id === created.id);
      return {
        ...prev,
        properties: alreadyExists ? prev.properties : [created, ...prev.properties],
      };
    });
    setSelectedPropertyId(created.id);
    showToast(`Imóvel ${created.ref} publicado no catálogo (imoveis)!`);
    return created;
  };

  const toggleFavorite = (id: string) => {
    const uid = requireUid('Faça login para salvar imóveis nos seus favoritos.');
    if (!uid) return;

    const exists = stateRef.current.favorites.includes(id);
    const optimisticFavs = exists
      ? stateRef.current.favorites.filter((item) => item !== id)
      : [...stateRef.current.favorites, id];

    setState((prev) => ({ ...prev, favorites: optimisticFavs }));
    showToast(
      exists ? 'Imóvel removido dos favoritos.' : 'Imóvel salvo nos seus favoritos!',
      exists ? 'info' : 'success'
    );

    void toggleUserFavoriteInFirestore(uid, id, exists).catch((err) => {
      setState((prev) => ({
        ...prev,
        favorites: exists
          ? [...prev.favorites, id]
          : prev.favorites.filter((item) => item !== id),
      }));
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar favoritos.', 'error');
    });
  };

  const addProposal = (proposal: Omit<Proposal, 'id' | 'createdAt'>) => {
    const uid = requireUid('Faça login para enviar uma proposta.');
    if (!uid) return;
    const label = getCurrentTimestampBR();
    const tempId = `prop-offer-${Date.now()}`;
    const optimistic: Proposal = {
      ...proposal,
      id: tempId,
      createdAt: label,
    };
    setState((prev) => ({
      ...prev,
      proposals: [optimistic, ...prev.proposals],
    }));
    showToast('Proposta salva na sua conta! Retorno em até 24h.');

    void createUserProposalInFirestore(uid, proposal, label).catch((err) => {
      setState((prev) => ({
        ...prev,
        proposals: prev.proposals.filter((p) => p.id !== tempId),
      }));
      showToast(err instanceof Error ? err.message : 'Erro ao registrar proposta.', 'error');
    });
  };

  const addContract = (contract: Omit<Contract, 'id'>): Contract => {
    const uid = requireUid('Faça login para criar contratos.');
    const id = `CT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
    const created: Contract = { ...contract, id };
    if (!uid) return created;

    setState((prev) => ({
      ...prev,
      contracts: [created, ...prev.contracts],
    }));
    void upsertWorkspaceRecord(uid, 'contract', id, created, true)
      .then(() => {
        showToast(`Contrato #${created.id} criado e salvo no Cloud Firestore!`);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Erro ao criar contrato.', 'error');
      });

    return created;
  };

  const updateContractStatus = (id: string, status: Contract['status']) => {
    const uid = requireUid('Faça login para atualizar contratos.');
    if (!uid) return;
    const target = stateRef.current.contracts.find((c) => c.id === id);
    if (!target) return;
    const updated: Contract = { ...target, status };
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) => (c.id === id ? updated : c)),
    }));
    void upsertWorkspaceRecord(uid, 'contract', id, updated, false).catch((err) => {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar contrato.', 'error');
    });
  };

  const closePropertyContract = async (input: {
    property: Property;
    tipo: 'aluguel' | 'compra';
    valor?: number;
    observacoes?: string;
  }): Promise<FirestoreContract> => {
    const uid = requireUid('Faça login com e-mail verificado para fechar o contrato.');
    if (!uid) {
      throw new Error('Faça login com e-mail verificado para contratar este imóvel.');
    }
    if (input.property.ownerId === uid) {
      const msg = 'Você não pode alugar ou comprar um imóvel que pertence à sua própria conta.';
      showToast(msg, 'error');
      throw new Error(msg);
    }
    if (input.property.status && input.property.status !== 'disponivel') {
      const msg = 'Este imóvel não está mais disponível para contratação.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    const currentUser = stateRef.current.user;
    const vencimento = addDaysISODate(new Date(), 5);
    const valor =
      input.valor !== undefined && Number.isFinite(input.valor) && input.valor > 0
        ? input.valor
        : Number(input.property.price || 0);
    const proprietarioId = input.property.ownerId || 'imobgestao-proprietario';

    try {
      const created = await createContratoAndReservePropertyInFirestore(uid, {
        imovelId: input.property.id,
        imovelRef: input.property.ref,
        imovelTitulo: input.property.title,
        imovelLocalizacao: input.property.location,
        imovelImagem: input.property.image,
        proprietarioId,
        proprietarioNome: input.property.brokerName || 'Proprietário',
        clienteNome: currentUser.nome || currentUser.name || 'Cliente',
        clienteEmail: currentUser.email,
        clienteDocumento: currentUser.documento || currentUser.doc,
        tipo: input.tipo,
        valor,
        vencimento,
        observacoes: input.observacoes,
      });

      const nextPropertyStatus = input.tipo === 'compra' ? 'vendido' : 'alugado';
      setState((prev) => ({
        ...prev,
        contratos: prev.contratos.some((c) => c.id === created.id)
          ? prev.contratos
          : [created, ...prev.contratos],
        properties: prev.properties.map((p) =>
          p.id === input.property.id
            ? { ...p, status: nextPropertyStatus, activeContractId: created.id }
            : p
        ),
      }));

      showToast(
        input.tipo === 'compra'
          ? `Compra registrada com sucesso! Fatura pendente gerada em Minhas Faturas.`
          : `Contrato de locação fechado! Fatura pendente gerada em Minhas Faturas.`
      );
      return created;
    } catch (err) {
      const msg = formatFirebaseErrorMessage(err, 'Não foi possível concluir a contratação.');
      showToast(msg, 'error');
      throw new Error(msg);
    }
  };

  const payContrato = async (contratoId: string): Promise<boolean> => {
    const uid = requireUid('Faça login para confirmar o pagamento da fatura.');
    if (!uid) return false;

    const target = stateRef.current.contratos.find((c) => c.id === contratoId);
    if (!target) return false;
    if (target.clienteId !== uid) {
      showToast('Apenas o cliente titular do contrato pode pagar esta fatura.', 'error');
      return false;
    }
    if (target.status === 'pago') {
      showToast('Esta fatura já foi quitada.', 'info');
      return true;
    }

    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      contratos: prev.contratos.map((c) =>
        c.id === contratoId ? { ...c, status: 'pago', pagoEmIso: nowIso } : c
      ),
    }));

    try {
      await payContratoInFirestore(uid, contratoId);
      showToast('Pagamento confirmado com sucesso! O financeiro foi atualizado.');
      return true;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        contratos: prev.contratos.map((c) =>
          c.id === contratoId ? { ...c, status: 'pendente', pagoEmIso: undefined } : c
        ),
      }));
      const msg = formatFirebaseErrorMessage(err, 'Erro ao confirmar pagamento.');
      showToast(msg, 'error');
      return false;
    }
  };

  const addInspection = (
    item: Omit<ScheduledInspection, 'id' | 'reportCode'>
  ): ScheduledInspection | null => {
    const uid = requireUid('Faça login para agendar vistorias.');
    const id = `vst-${Date.now()}`;
    const reportCode = `#VST-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    const created: ScheduledInspection = { ...item, id, reportCode };
    if (!uid) return null;

    const currentUser = stateRef.current.user;
    const isVistoriador = currentUser.tipoPessoa === 'PF' && Boolean(currentUser.isVistoriador);
    const isOwnTargetProperty = stateRef.current.properties.some(
      (p) =>
        p.ownerId === uid &&
        (p.ref === item.contractCode || p.title === item.propertyTitle)
    );

    if (!isVistoriador && !isOwnTargetProperty) {
      showToast(
        'Agendamento disponível apenas para imóveis que pertencem à sua conta (Seu Imóvel) ou para Vistoriadores.',
        'error'
      );
      return null;
    }

    setState((prev) => ({
      ...prev,
      scheduledInspections: [created, ...prev.scheduledInspections],
    }));
    setActiveInspectionId(created.id);

    void upsertWorkspaceRecord(uid, 'inspection', id, created, true)
      .then(() => {
        showToast('Vistoria agendada e salva no Cloud Firestore!');
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Erro ao agendar vistoria.', 'error');
      });

    return created;
  };

  const updateInspectionItemStatus = (
    roomId: string,
    itemId: string,
    status: InspectionItemStatus
  ) => {
    const uid = requireVistoriador('Ative sua conta como Vistoriador para atualizar laudos.');
    if (!uid) return;

    let updatedRoom: InspectionRoom | null = null;
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) => {
        if (room.id !== roomId) return room;
        updatedRoom = {
          ...room,
          items: room.items.map((item) =>
            item.id === itemId ? { ...item, status, critical: status === 'Ruim' } : item
          ),
        };
        return updatedRoom;
      }),
    }));

    if (updatedRoom) {
      void upsertWorkspaceRecord(uid, 'room', roomId, updatedRoom, false).catch((err) => {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar item.', 'error');
      });
    }
  };

  const updateRoomNotes = (roomId: string, notes: string) => {
    const uid = requireVistoriador('Ative sua conta como Vistoriador para salvar parecer técnico.');
    if (!uid) return;

    let updatedRoom: InspectionRoom | null = null;
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) => {
        if (room.id !== roomId) return room;
        updatedRoom = { ...room, expertNotes: notes };
        return updatedRoom;
      }),
    }));
    if (updatedRoom) {
      void upsertWorkspaceRecord(uid, 'room', roomId, updatedRoom, false).catch((err) => {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar parecer.', 'error');
      });
    }
  };

  const toggleRoomComplete = (roomId: string) => {
    const uid = requireVistoriador('Ative sua conta como Vistoriador para atualizar ambientes.');
    if (!uid) return;

    let updatedRoom: InspectionRoom | null = null;
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) => {
        if (room.id !== roomId) return room;
        updatedRoom = { ...room, completed: !room.completed };
        return updatedRoom;
      }),
    }));
    showToast('Status do ambiente atualizado no checklist pericial.');
    if (updatedRoom) {
      void upsertWorkspaceRecord(uid, 'room', roomId, updatedRoom, false).catch((err) => {
        showToast(err instanceof Error ? err.message : 'Erro ao atualizar ambiente.', 'error');
      });
    }
  };

  const addRoomItem = (roomId: string, title: string, spec: string) => {
    const uid = requireVistoriador('Ative sua conta como Vistoriador para editar itens do laudo.');
    if (!uid) return;

    let updatedRoom: InspectionRoom | null = null;
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) => {
        if (room.id !== roomId) return room;
        updatedRoom = {
          ...room,
          items: [
            ...room.items,
            {
              id: `${roomId}-item-${Date.now()}`,
              number: room.items.length + 1,
              title,
              spec,
              status: 'Bom',
            },
          ],
        };
        return updatedRoom;
      }),
    }));
    showToast('Novo elemento adicionado ao checklist do ambiente.');
    if (updatedRoom) {
      void upsertWorkspaceRecord(uid, 'room', roomId, updatedRoom, false).catch((err) => {
        showToast(err instanceof Error ? err.message : 'Erro ao adicionar item.', 'error');
      });
    }
  };

  const homologateInspection = () => {
    const uid = requireVistoriador('Ative sua conta como Vistoriador para homologar laudos.');
    if (!uid) return;
    const targetId = activeInspectionId || stateRef.current.scheduledInspections[0]?.id;
    if (!targetId) {
      showToast('Nenhuma vistoria ativa selecionada.', 'error');
      return;
    }

    const updatedRooms = stateRef.current.rooms.map((r) => ({ ...r, completed: true }));
    const targetInspection = stateRef.current.scheduledInspections.find((s) => s.id === targetId);
    const updatedInspection = targetInspection
      ? { ...targetInspection, status: 'Homologada' as const }
      : null;

    setState((prev) => ({
      ...prev,
      reportHomologated: true,
      rooms: updatedRooms,
      scheduledInspections: prev.scheduledInspections.map((s) =>
        s.id === targetId ? { ...s, status: 'Homologada' } : s
      ),
    }));

    if (updatedInspection) {
      void upsertWorkspaceRecord(uid, 'inspection', targetId, updatedInspection, false);
    }
    updatedRooms.forEach((r) => {
      void upsertWorkspaceRecord(uid, 'room', r.id, r, false);
    });
    showToast('Vistoria homologada com sucesso!');
  };

  const addTicket = async (ticket: {
    category: MaintenanceTicket['category'];
    room: string;
    urgency: MaintenanceTicket['urgency'];
    description: string;
    photos?: string[];
    fotos?: string[];
  }): Promise<MaintenanceTicket> => {
    const uid = requireUid('Faça login para abrir chamados.');
    if (!uid) {
      throw new Error('Faça login com e-mail verificado para abrir chamados.');
    }

    const nextNumber = Math.max(34, ...stateRef.current.tickets.map((t) => t.number)) + 1;
    const id = `ticket-${Date.now()}`;
    const catLabels: Record<MaintenanceTicket['category'], string> = {
      hidraulica: 'Reparo Hidráulico',
      eletrica: 'Manutenção Elétrica',
      estrutural: 'Reparo Estrutural',
      outros: 'Manutenção Geral',
    };
    const fotos = ticket.fotos || ticket.photos || [];
    const created: MaintenanceTicket = {
      id,
      ownerId: uid,
      number: nextNumber,
      title: `${catLabels[ticket.category]} - ${ticket.room || 'Unidade'}`,
      category: ticket.category,
      room: ticket.room || 'Área Social',
      urgency: ticket.urgency,
      unit: stateRef.current.user.unit || 'Unidade Urbana',
      technician: 'Equipe Técnica Credenciada',
      sla: ticket.urgency === 'alta' ? 'SLA: Atendimento em 4h' : 'SLA: Resolução em até 24h',
      openedAt: `Chamado aberto às ${getCurrentTimeHHMM()} por ${stateRef.current.user.name}`,
      status: 'Em Andamento',
      description: ticket.description,
      photos: fotos,
      fotos,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'client',
          senderName: stateRef.current.user.name || 'Você',
          text: ticket.description,
          time: getCurrentTimeHHMM(),
        },
      ],
    };

    const saved = await createManutencaoInFirestore(uid, created);
    setState((prev) => {
      const exists = prev.tickets.some((t) => t.id === saved.id);
      return {
        ...prev,
        tickets: exists ? prev.tickets : [saved, ...prev.tickets],
      };
    });
    showToast(`Chamado #${saved.number} salvo no Cloud Firestore!`);
    return saved;
  };

  const sendTicketMessage = (ticketId: string, text: string) => {
    const uid = requireUid('Faça login para enviar mensagens.');
    if (!uid) return;
    const target = stateRef.current.tickets.find((t) => t.id === ticketId);
    if (!target) return;

    const updated: MaintenanceTicket = {
      ...target,
      messages: [
        ...target.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'client',
          senderName: stateRef.current.user.name || 'Você',
          text,
          time: getCurrentTimeHHMM(),
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.id === ticketId ? updated : t)),
    }));

    const persistPromise =
      target.ownerId === uid
        ? updateManutencaoMessagesInFirestore(uid, ticketId, updated.messages)
        : upsertWorkspaceRecord(uid, 'ticket', ticketId, updated, false);

    void persistPromise.catch((err) => {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar mensagem.', 'error');
    });
  };

  const payTenantInvoice = (invoiceId: string) => {
    const uid = requireUid('Faça login para liquidar faturas.');
    if (!uid) return;
    const target = stateRef.current.tenantInvoices.find((i) => i.id === invoiceId);
    if (!target) return;

    const updated: TenantInvoice = {
      ...target,
      status: 'Pago',
      paidDate: getCurrentTimestampBR(),
    };
    setState((prev) => ({
      ...prev,
      tenantInvoices: prev.tenantInvoices.map((i) => (i.id === invoiceId ? updated : i)),
    }));
    void upsertWorkspaceRecord(uid, 'tenantInvoice', invoiceId, updated, false).then(() => {
      showToast('Pagamento confirmado e registrado na conta!');
    });
  };

  const markFinInvoicePaid = (invoiceId: string, method = 'Pix (Chave Instantânea)') => {
    const uid = requireUid('Faça login para conciliar faturas.');
    if (!uid) return;
    const target = stateRef.current.finInvoices.find((i) => i.id === invoiceId);
    if (!target) return;

    const updated: FinancialInvoice = {
      ...target,
      status: 'PAID',
      dueNote: `Baixado via ${method}`,
    };
    setState((prev) => ({
      ...prev,
      finInvoices: prev.finInvoices.map((i) => (i.id === invoiceId ? updated : i)),
    }));
    void upsertWorkspaceRecord(uid, 'finInvoice', invoiceId, updated, false).then(() => {
      showToast('Baixa confirmada no Cloud Firestore!');
    });
  };

  const releasePayout = (payoutId: string) => {
    const uid = requireUid('Faça login para liberar repasses.');
    if (!uid) return;
    const target = stateRef.current.payouts.find((p) => p.id === payoutId);
    if (!target) return;

    const updated: PayoutItem = {
      ...target,
      status: 'Realizado',
      paidDate: getCurrentTimestampBR(),
    };
    setState((prev) => ({
      ...prev,
      payouts: prev.payouts.map((p) => (p.id === payoutId ? updated : p)),
    }));
    void upsertWorkspaceRecord(uid, 'payout', payoutId, updated, false).then(() => {
      showToast('Repasse liquidado com sucesso!');
    });
  };

  const releaseAllReadyPayouts = () => {
    const uid = requireUid('Faça login para liquidar repasses.');
    if (!uid) return;
    const ready = stateRef.current.payouts.filter((p) => p.status === 'Liberado');
    if (ready.length === 0) {
      showToast('Não há repasses liberados pendentes de transferência no momento.', 'info');
      return;
    }
    const now = getCurrentTimestampBR();
    const updatedList = stateRef.current.payouts.map((p) =>
      p.status === 'Liberado' ? { ...p, status: 'Realizado' as const, paidDate: now } : p
    );
    setState((prev) => ({ ...prev, payouts: updatedList }));
    ready.forEach((p) => {
      void upsertWorkspaceRecord(
        uid,
        'payout',
        p.id,
        { ...p, status: 'Realizado', paidDate: now },
        false
      );
    });
    showToast(`${ready.length} repasse(s) liquidado(s) em lote!`);
  };

  const addManualFinancialEntry = (entry: {
    type: string;
    amount: number;
    propertyTitle: string;
  }) => {
    const uid = requireUid('Faça login para registrar lançamentos.');
    if (!uid) return;
    const id = `AUD-${Date.now()}`;
    const auditEntry: AuditEntry = {
      id,
      timestamp: getCurrentTimestampBR(),
      operatorName: stateRef.current.user.name,
      operatorEmail: stateRef.current.user.email,
      operationType: entry.type,
      documentRef: entry.propertyTitle,
      authCode: `FB-${Math.floor(100000 + Math.random() * 899999)}`,
      amount: entry.amount,
      status: 'Confirmado',
      attachmentLabel: 'Registro Cloud Firestore',
    };
    setState((prev) => ({ ...prev, auditLog: [auditEntry, ...prev.auditLog] }));
    void upsertWorkspaceRecord(uid, 'audit', id, auditEntry, true).then(() => {
      showToast('Entrada manual cadastrada e registrada na trilha de auditoria!');
    });
  };

  const uploadUserFile = async (
    file: File,
    category: UserFileCategory = 'outros',
    throwOnError = false
  ): Promise<UserFileRecord | null> => {
    const uid = requireUid('Faça login para enviar arquivos para a nuvem.');
    if (!uid) {
      if (throwOnError) {
        throw new Error('Faça login com e-mail verificado para enviar arquivos.');
      }
      return null;
    }

    setIsUploadingFile(true);
    try {
      const record = await uploadUserFileToFirebase(uid, file, category);
      if (!throwOnError) {
        showToast(`Arquivo "${record.fileName || record.name}" enviado para o Firebase Storage!`);
      }
      return record;
    } catch (err) {
      console.error('Erro ao enviar arquivo (uploadUserFile):', err);
      if (throwOnError) {
        throw err;
      }
      showToast(err instanceof Error ? err.message : 'Erro ao enviar arquivo.', 'error');
      return null;
    } finally {
      setIsUploadingFile(false);
    }
  };

  const deleteUserFile = async (fileRecord: UserFileRecord): Promise<void> => {
    const uid = requireUid('Faça login para excluir arquivos.');
    if (!uid) return;
    try {
      await deleteUserFileFromFirebase(uid, fileRecord);
      showToast(
        `Arquivo "${fileRecord.fileName || fileRecord.name}" excluído do Storage e Firestore.`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir arquivo.', 'error');
    }
  };

  const unreadMessagesCount = state.user.authenticated && state.user.uid
    ? state.directMessages.filter((m) => !m.lida && m.remetenteId !== state.user.uid).length
    : 0;

  const markThreadMessagesRead = useCallback((thread: ChatThreadSelection) => {
    const uid = firebaseAuth?.currentUser?.uid || stateRef.current.user.uid;
    if (!uid || !stateRef.current.user.authenticated) return;
    const matching = stateRef.current.directMessages.filter(
      (m) =>
        m.imovelId === thread.imovelId &&
        m.donoId === thread.donoId &&
        m.interessadoId === thread.interessadoId &&
        !m.lida &&
        m.remetenteId !== uid
    );
    if (matching.length === 0) return;

    const matchingIds = new Set(matching.map((m) => m.id));
    setState((prev) => ({
      ...prev,
      directMessages: prev.directMessages.map((m) =>
        matchingIds.has(m.id) ? { ...m, lida: true } : m
      ),
    }));

    void markMessagesAsReadInFirestore(uid, matching).catch((err) => {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar leitura.', 'error');
    });
  }, [showToast]);

  const openChatThread = useCallback((thread: ChatThreadSelection) => {
    const uid = firebaseAuth?.currentUser?.uid || stateRef.current.user.uid;
    if (!uid || !stateRef.current.user.authenticated) {
      showToast('Faça login para conversar diretamente com o dono do imóvel.', 'info');
      navigateTo('login');
      return;
    }
    if (!stateRef.current.user.emailVerified && !firebaseAuth?.currentUser?.emailVerified) {
      showToast('Confirme seu e-mail para liberar o envio de mensagens.', 'error');
      return;
    }
    if (thread.donoId === thread.interessadoId) {
      showToast('Este imóvel pertence à sua conta.', 'info');
      return;
    }
    setActiveChatThread(thread);
    markThreadMessagesRead(thread);
  }, [markThreadMessagesRead, showToast]);

  const closeChatThread = useCallback(() => {
    setActiveChatThread(null);
  }, []);

  const sendDirectMessage = useCallback(
    async (thread: ChatThreadSelection, texto: string): Promise<boolean> => {
      const uid = firebaseAuth?.currentUser?.uid || stateRef.current.user.uid;
      if (!uid || !stateRef.current.user.authenticated) {
        showToast('Faça login para enviar mensagens.', 'error');
        return false;
      }
      if (!stateRef.current.user.emailVerified && !firebaseAuth?.currentUser?.emailVerified) {
        showToast('Confirme seu e-mail para liberar o envio de mensagens.', 'error');
        return false;
      }
      try {
        await sendDirectMessageInFirestore(uid, {
          imovelId: thread.imovelId,
          imovelTitulo: thread.imovelTitulo,
          donoId: thread.donoId,
          donoNome: thread.donoNome,
          interessadoId: thread.interessadoId,
          interessadoNome: thread.interessadoNome,
          texto,
        });
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao enviar mensagem.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const becomeVistoriador = async (input: {
    registroProfissional: string;
    areaAtuacao: string;
    file: File;
  }): Promise<boolean> => {
    const uid = requireUid('Faça login para ativar o perfil de Vistoriador.');
    if (!uid) {
      throw new Error('Faça login com e-mail verificado para ativar o perfil de Vistoriador.');
    }

    if (stateRef.current.user.tipoPessoa !== 'PF') {
      throw new Error('Apenas contas Pessoa Física (CPF) podem tornar-se vistoriador.');
    }
    if (stateRef.current.user.isVistoriador) {
      showToast('Sua conta já está ativada como Vistoriador.', 'info');
      return true;
    }

    setIsActivatingVistoriador(true);
    try {
      const result = await activateVistoriadorInFirestore(uid, input);
      setState((prev) => ({
        ...prev,
        user: {
          ...prev.user,
          isVistoriador: true,
          registroProfissional: result.registroProfissional,
          areaAtuacao: result.areaAtuacao,
          creciOrReg: result.registroProfissional,
          role: 'Vistoriador',
        },
      }));
      showToast('Conta ativada como Vistoriador! Funcionalidades de vistoria liberadas.');
      return true;
    } catch (err) {
      console.error('Erro ao ativar Vistoriador:', err);
      throw err;
    } finally {
      setIsActivatingVistoriador(false);
    }
  };

  const loginUser = async (
    email: string,
    _name?: string,
    password?: string
  ): Promise<boolean> => {
    if (!password) {
      showToast('Informe a senha de acesso.', 'error');
      return false;
    }
    try {
      const fbUser = await signInWithEmail(email, password);
      const account = await ensureUserAccount(fbUser);
      setState((prev) => ({ ...prev, user: account }));
      attachUserSubscriptions(fbUser.uid, fbUser.emailVerified);
      if (!fbUser.emailVerified) {
        showToast(
          'Confirme o link enviado para o seu e-mail para liberar o acesso.',
          'info'
        );
      } else {
        showToast('Autenticação realizada com sucesso! Bem-vindo ao ImobGestão.');
      }
      return true;
    } catch (err) {
      showToast(mapFirebaseAuthError(err, 'E-mail ou senha inválidos.'), 'error');
      return false;
    }
  };

  const loginWithGoogle = async (): Promise<boolean> => {
    try {
      const fbUser = await signInWithGooglePopup();
      const account = await ensureUserAccount(fbUser);
      setState((prev) => ({ ...prev, user: account }));
      attachUserSubscriptions(fbUser.uid, fbUser.emailVerified);
      showToast('Autenticação com Google realizada com sucesso!');
      return true;
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const isCancel =
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
      showToast(
        mapFirebaseAuthError(err, 'Não foi possível autenticar com o Google.'),
        isCancel ? 'info' : 'error'
      );
      return false;
    }
  };

  const registerUser = async (profile: RegisterUserInput): Promise<boolean> => {
    if (!profile.nome.trim()) {
      showToast(
        profile.tipoPessoa === 'PJ'
          ? 'Informe a Razão Social / Nome da Empresa.'
          : 'Informe o nome completo.',
        'error'
      );
      return false;
    }
    if (!profile.documento.trim()) {
      showToast(
        profile.tipoPessoa === 'PJ' ? 'Informe o CNPJ da empresa.' : 'Informe o seu CPF.',
        'error'
      );
      return false;
    }
    if (!profile.password || profile.password.length < 6) {
      showToast('A senha deve ter pelo menos 6 caracteres.', 'error');
      return false;
    }

    const regMeta: EnsureUserAccountExtra = {
      nome: profile.nome.trim(),
      tipoPessoa: profile.tipoPessoa,
      documento: profile.documento.trim(),
    };
    pendingRegistrationMetaRef.current = regMeta;

    try {
      const fbUser = await registerWithEmail(profile.email, profile.password, profile.nome.trim());
      const account = await ensureUserAccount(fbUser, regMeta);
      setState((prev) => ({ ...prev, user: account }));
      attachUserSubscriptions(fbUser.uid, fbUser.emailVerified);
      showToast(
        `Conta criada! Enviamos um e-mail de confirmação para ${account.email}.`,
        'info'
      );
      return true;
    } catch (err) {
      showToast(mapFirebaseAuthError(err, 'Erro ao criar conta.'), 'error');
      return false;
    } finally {
      pendingRegistrationMetaRef.current = null;
    }
  };

  const resendVerificationEmailAction = async (): Promise<void> => {
    setIsVerificationBusy(true);
    try {
      await resendVerificationEmail();
      showToast('E-mail de confirmação reenviado! Verifique sua caixa de entrada e spam.');
    } catch (err) {
      showToast(
        mapFirebaseAuthError(err, 'Não foi possível reenviar o e-mail de confirmação.'),
        'error'
      );
    } finally {
      setIsVerificationBusy(false);
    }
  };

  const checkEmailVerificationAction = async (): Promise<boolean> => {
    setIsVerificationBusy(true);
    try {
      const refreshed = await reloadCurrentUser();
      if (refreshed && refreshed.emailVerified) {
        const account = await ensureUserAccount(refreshed);
        setState((prev) => ({ ...prev, user: { ...account, emailVerified: true } }));
        attachUserSubscriptions(refreshed.uid, true);
        navigateTo('inicio');
        showToast('E-mail confirmado com sucesso! Acesso liberado.');
        return true;
      }
      showToast(
        'Seu e-mail ainda não foi confirmado. Clique no link enviado para a sua caixa de entrada e tente novamente.',
        'info'
      );
      return false;
    } catch (err) {
      showToast(
        mapFirebaseAuthError(err, 'Não foi possível verificar o status do e-mail.'),
        'error'
      );
      return false;
    } finally {
      setIsVerificationBusy(false);
    }
  };

  const logoutUser = () => {
    subsCleanupRef.current?.();
    subsCleanupRef.current = null;
    void signOutFirebase().finally(() => {
      setState((prev) => ({
        ...INITIAL_STATE,
        properties: prev.properties,
      }));
      setOwnedPropertyIds([]);
      setBecomeInspectorModalOpen(false);
      setUserFilesModalOpen(false);
      setActiveChatThread(null);
      navigateTo('login');
      showToast('Sessão encerrada com segurança.', 'info');
    });
  };

  return (
    <AppContext.Provider
      value={{
        authReady,
        currentScreen,
        navigateTo,
        selectedPropertyId,
        setSelectedPropertyId,
        selectedProperty,
        selectedContractId,
        setSelectedContractId,
        activeInspectionId,
        setActiveInspectionId,
        reportHomologated: state.reportHomologated,
        homologateInspection,
        properties: state.properties,
        addProperty,
        favorites: state.favorites,
        toggleFavorite,
        proposals: state.proposals,
        addProposal,
        contracts: state.contracts,
        addContract,
        updateContractStatus,
        contratos: state.contratos,
        clientContratos,
        ownerContratos,
        closePropertyContract,
        payContrato,
        scheduledInspections: state.scheduledInspections,
        addInspection,
        rooms: state.rooms,
        updateInspectionItemStatus,
        updateRoomNotes,
        toggleRoomComplete,
        addRoomItem,
        tickets: state.tickets,
        addTicket,
        sendTicketMessage,
        tenantInvoices: state.tenantInvoices,
        payTenantInvoice,
        finInvoices: state.finInvoices,
        markFinInvoicePaid,
        payouts: state.payouts,
        releasePayout,
        releaseAllReadyPayouts,
        auditLog: state.auditLog,
        addManualFinancialEntry,
        userFiles: state.userFiles,
        isUploadingFile,
        uploadUserFile,
        deleteUserFile,
        directMessages: state.directMessages,
        unreadMessagesCount,
        activeChatThread,
        openChatThread,
        closeChatThread,
        sendDirectMessage,
        markThreadMessagesRead,
        user: state.user,
        activeView,
        isPropertyOwner,
        canAccessFinancial,
        becomeInspectorModalOpen,
        setBecomeInspectorModalOpen,
        userFilesModalOpen,
        setUserFilesModalOpen,
        isActivatingVistoriador,
        becomeVistoriador,
        isVerificationBusy,
        loginUser,
        loginWithGoogle,
        registerUser,
        resendVerificationEmailAction,
        checkEmailVerificationAction,
        logoutUser,
        toast,
        showToast,
        hideToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
