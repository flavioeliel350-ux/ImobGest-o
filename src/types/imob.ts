export type ScreenId =
  | 'inicio'
  | 'detalhes'
  | 'manutencao'
  | 'faturas'
  | 'agendamento'
  | 'cadastro-imovel'
  | 'recuperacao-senha'
  | 'contratos'
  | 'login'
  | 'laudo'
  | 'financeiro';

export type PropertyCategory = 'Casa Residencial' | 'Apartamento' | 'Cobertura Duplex' | 'Sala Comercial' | 'Terreno / Lote';
export type PropertyPurpose = 'Alugar' | 'Comprar' | 'Temporada';
export type PropertyStatus = 'disponivel' | 'indisponivel' | 'alugado' | 'vendido';

export interface Property {
  id: string;
  ownerId?: string;
  status?: PropertyStatus;
  activeContractId?: string;
  ref: string;
  code: string;
  title: string;
  category: PropertyCategory;
  purpose: PropertyPurpose;
  price: number;
  iptu: number;
  condo: number;
  condoIncluded?: boolean;
  location: string;
  neighborhood: string;
  city: string;
  state: string;
  bedrooms: number;
  bedroomsNote: string;
  bathrooms: number;
  bathroomsNote: string;
  area: number;
  areaNote: string;
  parking: number;
  parkingNote: string;
  photoCount: number;
  image: string;
  fotos?: string[];
  gallery: { label: string; image: string }[];
  exclusive?: boolean;
  guaranteeTag?: string;
  highlightNote?: string;
  features: string[];
  description: string;
  furnished?: boolean;
  brokerName: string;
  brokerCreci: string;
  coordinates: { x: number; y: number };
}

export interface Contract {
  id: string;
  guarantee: string;
  guaranteeType: 'seguro' | 'caucao' | 'capitalizacao' | 'sem_fiador';
  propertyRef: string;
  propertyTitle: string;
  propertyLocation: string;
  propertyImage: string;
  propertySpecs: string;
  tenantName: string;
  tenantDoc: string;
  tenantEmail: string;
  ownerName: string;
  ownerPhone: string;
  ownerDoc: string;
  ownerEmail: string;
  totalMonthly: number;
  netRent: number;
  condoFee: number;
  iptuFee: number;
  breakdownNote: string;
  startDate: string;
  endDate: string;
  periodLabel: string;
  remainingLabel: string;
  inspectionCode: string | null;
  inspectionDate?: string;
  status: 'Vigente / Ativo' | 'Em Renovação' | 'Aguardando Vistoria' | 'Notificação de Rescisão';
  adjustmentIndex: string;
  nextAdjustment: string;
  policyNote: string;
}

export interface FirestoreContract {
  id: string;
  imovelId: string;
  imovelRef?: string;
  imovelTitulo: string;
  imovelLocalizacao?: string;
  imovelImagem?: string;
  proprietarioId: string;
  proprietarioNome?: string;
  clienteId: string;
  clienteNome: string;
  clienteEmail?: string;
  clienteDocumento?: string;
  tipo: 'aluguel' | 'compra';
  valor: number;
  observacoes?: string;
  status: 'pendente' | 'pago';
  vencimento: string;
  createdAtIso?: string;
  pagoEmIso?: string;
  updatedAtIso?: string;
}

export type InspectionItemStatus = 'Bom' | 'Regular' | 'Ruim' | 'N/A';

export interface InspectionItem {
  id: string;
  number: number;
  title: string;
  spec: string;
  note?: string;
  status: InspectionItemStatus;
  hasPhoto?: boolean;
  critical?: boolean;
}

export interface InspectionRoom {
  id: string;
  order: string;
  name: string;
  shortName: string;
  floor: string;
  description: string;
  photoCount: number;
  completed: boolean;
  expertNotes: string;
  items: InspectionItem[];
}

export interface ScheduledInspection {
  id: string;
  reportCode: string;
  propertyTitle: string;
  propertyType: 'apartment' | 'house' | 'storefront';
  contractCode: string;
  tenantName: string;
  inspectorName: string;
  day: number;
  month: number; // 10, 11, 12
  year: number;
  time: string;
  dateLabel: string;
  type: 'entrada' | 'saida' | 'periodica';
  status: 'Confirmada' | 'Em Andamento' | 'Homologada';
  observations?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'client' | 'tech';
  senderName: string;
  text: string;
  time: string;
  image?: string;
  read?: boolean;
}

export interface MaintenanceTicket {
  id: string;
  ownerId?: string;
  number: number;
  title: string;
  category: 'hidraulica' | 'eletrica' | 'estrutural' | 'outros';
  room: string;
  urgency: 'alta' | 'media' | 'baixa';
  unit: string;
  technician: string;
  sla: string;
  openedAt: string;
  status: 'Em Andamento' | 'Aberto' | 'Concluído';
  description: string;
  photos: string[];
  fotos?: string[];
  messages: ChatMessage[];
}

export interface TenantInvoice {
  id: string;
  reference: string;
  dueDate: string;
  amount: number;
  netRent: number;
  condoFee: number;
  iptuFee: number;
  method: string;
  status: 'Aberta / Pendente' | 'Pago';
  paidDate?: string;
  pixCode: string;
}

export interface FinancialInvoice {
  id: string;
  tenantName: string;
  tenantDoc: string;
  propertyTitle: string;
  propertyRef: string;
  neighborhood: string;
  amount: number;
  dueDate: string;
  dueNote: string;
  status: 'PENDING' | 'PAID' | 'OVERDUE';
  interest?: number;
}

export interface PayoutItem {
  id: string;
  ownerName: string;
  bankDetails: string;
  bankShort: string;
  propertyTitle: string;
  invoiceOrigin: string;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  status: 'Aguardando Baixa Locatário' | 'Liberado' | 'Realizado';
  paidDate?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  operatorName: string;
  operatorEmail: string;
  operationType: string;
  documentRef: string;
  authCode: string;
  amount: number;
  status: string;
  attachmentLabel: string;
}

export type ActiveViewRole = 'empresa' | 'dono' | 'cliente' | 'vistoriador';

export interface UserProfile {
  uid?: string;
  name: string;
  nome?: string;
  email: string;
  tipoPessoa?: 'PF' | 'PJ';
  documento?: string;
  isVistoriador?: boolean;
  registroProfissional?: string;
  areaAtuacao?: string;
  emailVerified?: boolean;
  role: 'Gestor Operacional' | 'Inquilino' | 'Proprietário' | 'Vistoriador';
  unit: string;
  authenticated: boolean;
  doc?: string;
  phone?: string;
  creciOrReg?: string;
  region?: string;
}

export type UserFileCategory =
  | 'imovel'
  | 'vistoria'
  | 'manutencao'
  | 'documento'
  | 'documento_vistoriador'
  | 'outros';

export interface UserFileRecord {
  id: string;
  ownerId: string;
  userId?: string;
  fileName: string;
  name: string;
  contentType: string;
  size: number;
  storagePath: string;
  downloadUrl: string;
  category: UserFileCategory;
  uploadedAtIso?: string;
  createdAtIso?: string;
}

export interface Proposal {
  id: string;
  propertyRef: string;
  propertyTitle: string;
  type: 'aluguel' | 'compra';
  amount: string;
  notes: string;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  imovelId: string;
  imovelTitulo: string;
  donoId: string;
  donoNome?: string;
  interessadoId: string;
  interessadoNome: string;
  remetenteId: string;
  texto: string;
  lida: boolean;
  createdAtIso?: string;
}

export interface ChatThreadSelection {
  imovelId: string;
  imovelTitulo: string;
  donoId: string;
  donoNome: string;
  interessadoId: string;
  interessadoNome: string;
}
