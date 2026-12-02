import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CloudCheck,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FilePlus2,
  FileText,
  HardHat,
  Home,
  Link2,
  ListChecks,
  Lock,
  LogIn,
  Paperclip,
  Plus,
  Printer,
  QrCode,
  Save,
  Scale,
  Share2,
  Shield,
  ShieldCheck,
  Trash2,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IMAGES } from '../data/mockData';
import { InspectionItemStatus } from '../types/imob';
import {
  formatISODateLabelBR,
  getCurrentISODate,
  getCurrentTimeHHMM,
  getCurrentTimestampBR,
  getCurrentYear,
} from '../utils/formatters';
import { SafeImage } from '../components/SafeImage';

type ReportTab = 'avaliacao' | 'resumo' | 'laudo';

export const InspectionReportScreen: React.FC = () => {
  const {
    user,
    selectedProperty,
    navigateTo,
    setBecomeInspectorModalOpen,
    rooms,
    scheduledInspections,
    activeInspectionId,
    reportHomologated,
    updateInspectionItemStatus,
    updateRoomNotes,
    toggleRoomComplete,
    addRoomItem,
    homologateInspection,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ReportTab>('avaliacao');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('quarto');
  const [lastSaved, setLastSaved] = useState<string>(() => getCurrentTimeHHMM());
  const [abntCompliant, setAbntCompliant] = useState(true);
  const [generalOpinion, setGeneralOpinion] = useState(
    'O imóvel vistoriado apresenta padrão construtivo refinado e excelente conservação geral, encontrando-se integralmente apto à ocupação locatícia imediata. Foram assinaladas duas avarias de natureza pontual (gaveta do closet e grelha inox) que não inviabilizam o uso, servindo o presente registro para isentar o locatário de indenizações preexistentes na futura desocupação.'
  );
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemSpec, setNewItemSpec] = useState('');
  const [roomPhotos, setRoomPhotos] = useState<
    Record<string, { id: string; badge: string; badgeTone: 'error' | 'primary'; exif: string; title: string; desc: string; image: string; linkLabel: string }[]>
  >(() => {
    const todayStamp = getCurrentTimestampBR().slice(0, 16);
    return {
      quarto: [
        {
          id: 'ph-1',
          badge: 'Item 9 • Ruim (Avaria)',
          badgeTone: 'error',
          exif: `${todayStamp} • EXIF #2041`,
          title: 'Corrediça Quebrada & Puxador Frouxo',
          desc: 'Gaveta inferior desalinhada no trilho esquerdo com esferas soltas.',
          image: IMAGES.studioCompacto,
          linkLabel: 'Vincular Item 9',
        },
        {
          id: 'ph-2',
          badge: 'Item 5 • Regular',
          badgeTone: 'primary',
          exif: `${todayStamp} • EXIF #2042`,
          title: 'Tranca de Alumínio com Atrito',
          desc: 'Folha de correr necessita ajuste no rolamento inferior.',
          image: IMAGES.aptoFariaLima,
          linkLabel: 'Vincular Item 5',
        },
        {
          id: 'ph-3',
          badge: 'Item 1 • Regular',
          badgeTone: 'primary',
          exif: `${todayStamp} • EXIF #2043`,
          title: 'Marca Superficial de Pintura',
          desc: 'Atrito leve de 12cm na parede leste a 1,10m do piso acabado.',
          image: IMAGES.casaModerna,
          linkLabel: 'Vincular Item 1',
        },
      ],
    };
  });

  const currentInspection =
    scheduledInspections.find((s) => s.id === activeInspectionId) || scheduledInspections[0];

  const reportCode = currentInspection?.reportCode || `#LAU-${getCurrentYear()}-0001`;
  const propertyTitleDisplay =
    currentInspection?.propertyTitle || selectedProperty?.title || 'Imóvel sem seleção';
  const propertyRefDisplay =
    currentInspection?.contractCode || selectedProperty?.ref || '-';
  const propertyLocationDisplay = selectedProperty?.location || 'Localização conforme cadastro';
  const tenantDisplay = currentInspection?.tenantName || 'Não informado';
  const ownerDisplay = user.nome || user.name || 'Proprietário';
  const inspectorDisplay =
    currentInspection?.inspectorName || user.nome || user.name || 'Vistoriador';
  const inspectorRegDisplay =
    user.registroProfissional || user.creciOrReg || 'Registro profissional ativo';
  const dateDisplay =
    currentInspection?.dateLabel || formatISODateLabelBR(getCurrentISODate(), getCurrentTimeHHMM());

  const currentRoomIndex = rooms.findIndex((r) => r.id === selectedRoomId);
  const currentRoom =
    rooms[currentRoomIndex >= 0 ? currentRoomIndex : 0] || {
      id: 'empty',
      order: '00',
      name: 'Sem ambientes carregados',
      shortName: 'Vistoria',
      floor: '-',
      description: 'Faça login para visualizar os ambientes da vistoria.',
      photoCount: 0,
      completed: false,
      expertNotes: '',
      items: [],
    };

  const stats = useMemo(() => {
    const completedRooms = rooms.filter((r) => r.completed).length;
    const totalRooms = rooms.length;
    const allItems = rooms.flatMap((r) =>
      r.items.map((item) => ({ ...item, roomId: r.id, roomName: r.shortName, roomOrder: r.order }))
    );
    const bomCount = allItems.filter((i) => i.status === 'Bom').length;
    const regCount = allItems.filter((i) => i.status === 'Regular').length;
    const ruimItems = allItems.filter((i) => i.status === 'Ruim');
    const naCount = allItems.filter((i) => i.status === 'N/A').length;
    const evaluatedCount = Math.max(1, allItems.length - naCount);
    const score = Math.min(
      100,
      Math.round(((bomCount * 1 + regCount * 0.72 + ruimItems.length * 0.15) / evaluatedCount) * 1000) /
        10
    );
    const totalPhotos =
      rooms.reduce((acc, r) => acc + r.photoCount, 0) +
      Math.max(0, (roomPhotos[currentRoom.id]?.length || 0) - 3);
    const progressPct = totalRooms > 0 ? Math.round((completedRooms / totalRooms) * 100) : 0;
    return {
      completedRooms,
      totalRooms,
      totalItems: allItems.length,
      bomCount,
      regCount,
      ruimItems,
      score,
      totalPhotos,
      progressPct,
    };
  }, [rooms, roomPhotos, currentRoom.id]);

  const activePhotos = roomPhotos[currentRoom.id] || [
    {
      id: `${currentRoom.id}-default-1`,
      badge: 'Item 1 • Bom',
      badgeTone: 'primary' as const,
      exif: `${getCurrentTimestampBR().slice(0, 16)} • EXIF #2012`,
      title: `Registro Geral — ${currentRoom.shortName}`,
      desc: 'Fotografia panorâmica capturada com carimbo de data/hora e georreferenciamento.',
      image: IMAGES.casaModerna,
      linkLabel: 'Vincular Item 1',
    },
    {
      id: `${currentRoom.id}-default-2`,
      badge: 'Acabamento • Verificado',
      badgeTone: 'primary' as const,
      exif: `${getCurrentTimestampBR().slice(0, 16)} • EXIF #2013`,
      title: 'Detalhe de Esquadrias e Piso',
      desc: 'Integridade de revestimentos, rejuntes e ferragens conferida in loco.',
      image: IMAGES.aptoFariaLima,
      linkLabel: 'Vincular Item 2',
    },
  ];

  const handleSaveProgress = () => {
    setLastSaved(`${getCurrentTimeHHMM()}:${String(new Date().getSeconds()).padStart(2, '0')}`);
    showToast('Progresso da vistoria e evidências gravados com segurança!');
  };

  const handleAddPhotoEvidence = () => {
    const sampleImages = [IMAGES.coberturaMar, IMAGES.sobradoJardim, IMAGES.salaComercial];
    const nextIdx = activePhotos.length + 1;
    const newPhoto = {
      id: `ph-${Date.now()}`,
      badge: `Evidência #${nextIdx}`,
      badgeTone: 'primary' as const,
      exif: `Hoje ${getCurrentTimeHHMM()} • EXIF #20${40 + nextIdx}`,
      title: `Evidência Fotográfica ${nextIdx} (${currentRoom.shortName})`,
      desc: 'Registro fotográfico anexado pelo perito vistoriador durante inspeção.',
      image: sampleImages[nextIdx % sampleImages.length],
      linkLabel: 'Vincular Item 1',
    };
    setRoomPhotos((prev) => ({
      ...prev,
      [currentRoom.id]: [...(prev[currentRoom.id] || activePhotos), newPhoto],
    }));
    showToast('Nova evidência fotográfica anexada ao cômodo!');
  };

  const handleDeletePhoto = (photoId: string) => {
    setRoomPhotos((prev) => ({
      ...prev,
      [currentRoom.id]: (prev[currentRoom.id] || activePhotos).filter((p) => p.id !== photoId),
    }));
    showToast('Evidência removida do ambiente.', 'info');
  };

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    addRoomItem(
      currentRoom.id,
      newItemTitle.trim(),
      newItemSpec.trim() || 'Especificação padrão conferida pelo vistoriador'
    );
    setNewItemTitle('');
    setNewItemSpec('');
    setAddItemOpen(false);
  };

  const goPrevRoom = () => {
    if (rooms.length === 0) return;
    const idx = currentRoomIndex > 0 ? currentRoomIndex - 1 : rooms.length - 1;
    setSelectedRoomId(rooms[idx].id);
  };

  const goNextRoom = () => {
    if (rooms.length === 0) return;
    const idx = currentRoomIndex < rooms.length - 1 ? currentRoomIndex + 1 : 0;
    setSelectedRoomId(rooms[idx].id);
  };

  const confirmFinalization = () => {
    setFinalizeModalOpen(false);
    homologateInspection();
    setActiveTab('laudo');
  };

  const statusOptions: InspectionItemStatus[] = ['Bom', 'Regular', 'Ruim', 'N/A'];

  return (
    <div className="flex flex-col w-full">
      {/* Sub-header Técnico & Metadados Operacionais */}
      <section className="w-full bg-primary-container text-on-primary px-6 py-4 shadow-md no-print">
        <div className="max-w-7xl mx-auto flex flex-col gap-4">
          {/* Breadcrumb & Ações Principais */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-on-primary-container">
              <button
                type="button"
                onClick={() => navigateTo('agendamento')}
                className="hover:text-on-primary transition-colors cursor-pointer"
              >
                Vistorias
              </button>
              <ChevronRight className="w-4 h-4" />
              <span className="text-secondary-fixed font-semibold tracking-wide">
                {reportCode}
              </span>
              <ChevronRight className="w-4 h-4" />
              <span className="text-on-primary truncate max-w-xs md:max-w-md">
                {propertyTitleDisplay} ({propertyRefDisplay})
              </span>
            </div>

            {user.tipoPessoa === 'PF' && user.isVistoriador && (
              <div className="flex items-center flex-wrap gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-primary text-secondary-fixed text-[11px] font-semibold">
                  <CloudCheck className="w-3.5 h-3.5" />
                  <span className="tabular-nums">Auto-save: {lastSaved}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveProgress}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-surface-container-low text-on-surface hover:bg-surface-container-highest transition-all text-xs font-medium shadow-sm whitespace-nowrap shrink-0"
                >
                  <Save className="w-4 h-4" />
                  <span>Salvar Progresso</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('laudo')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-surface-container-highest text-on-surface hover:bg-surface-dim transition-all text-xs font-medium shadow-sm whitespace-nowrap shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  <span>Prévia do Laudo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFinalizeModalOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-secondary hover:bg-secondary-fixed hover:text-on-secondary-fixed transition-all text-on-secondary text-xs font-semibold shadow-md whitespace-nowrap shrink-0"
                >
                  <BadgeCheck className="w-4 h-4" />
                  <span>{reportHomologated ? 'Laudo Homologado' : 'Finalizar Vistoria'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Grid de Metadados Críticos */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-primary p-4 rounded-lg">
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold text-on-primary-container uppercase tracking-wider">
                Identificação &amp; Tipo
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-base font-bold text-on-primary">
                  {reportCode}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-secondary text-on-secondary text-[10px] font-bold uppercase">
                  {currentInspection?.type === 'saida'
                    ? 'Saída'
                    : currentInspection?.type === 'periodica'
                      ? 'Periódica'
                      : 'Entrada'}
                </span>
              </div>
              <span className="text-xs text-on-primary-container mt-1">
                {propertyTitleDisplay}
              </span>
              <span className="text-xs text-on-primary-container">{propertyLocationDisplay}</span>
            </div>

            <div className="flex flex-col">
              <span className="text-[11px] font-semibold text-on-primary-container uppercase tracking-wider">
                Partes Contratuais
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <User className="w-4 h-4 text-secondary-fixed" />
                <span className="text-xs font-semibold text-on-primary">
                  {tenantDisplay}
                </span>
              </div>
              <span className="text-xs text-on-primary-container">Locatário / Responsável</span>
              <div className="flex items-center gap-1.5 mt-1">
                <Building2 className="w-4 h-4 text-on-primary-container" />
                <span className="text-xs text-on-primary">{ownerDisplay} (Locador)</span>
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-[11px] font-semibold text-on-primary-container uppercase tracking-wider">
                Perito Responsável
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <HardHat className="w-4 h-4 text-secondary-fixed" />
                <span className="text-xs font-semibold text-on-primary">
                  {inspectorDisplay}
                </span>
              </div>
              <span className="text-xs text-on-primary-container">{inspectorRegDisplay}</span>
              <span className="text-xs text-secondary-fixed flex items-center gap-1 mt-0.5">
                <Shield className="w-3.5 h-3.5" /> Certificado Digital Ativo
              </span>
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <span className="text-[11px] font-semibold text-on-primary-container uppercase tracking-wider">
                  Data, Horário &amp; Status
                </span>
                <div className="flex items-center justify-between mt-1 gap-2">
                  <span className="text-xs text-on-primary tabular-nums">
                    {dateDisplay}
                  </span>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container-highest text-secondary text-[11px] font-semibold">
                    <span className="w-2 h-2 rounded-full bg-secondary" />
                    <span>{reportHomologated ? 'Homologada' : 'Em Andamento'}</span>
                  </div>
                </div>
              </div>
              <div className="mt-2">
                <div className="flex justify-between items-center text-[11px] font-semibold mb-1">
                  <span className="text-on-primary-container">Progresso da Vistoria</span>
                  <span className="text-secondary-fixed tabular-nums">
                    {stats.progressPct}% ({stats.completedRooms} de {stats.totalRooms})
                  </span>
                </div>
                <div className="w-full h-1.5 bg-primary-container rounded-full overflow-hidden">
                  <div
                    className="bg-secondary-fixed h-full rounded-full transition-all duration-500"
                    style={{ width: `${stats.progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {!(user.tipoPessoa === 'PF' && user.isVistoriador) ? (
        <div className="max-w-7xl mx-auto w-full px-6 py-10">
          <div className="max-w-2xl mx-auto bg-surface-container-lowest rounded-2xl shadow-md border border-surface-container-high p-8 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-xl font-bold text-primary">
                Emissão de Laudos Exclusiva para Vistoriadores
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                A avaliação técnica de ambientes, registro fotográfico e homologação de laudos estão
                liberados apenas para contas <strong>Pessoa Física (CPF)</strong> ativadas como{' '}
                <strong>Vistoriador</strong>.
              </p>
            </div>

            {!user.authenticated ? (
              <button
                type="button"
                onClick={() => navigateTo('login')}
                className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:opacity-95 transition-opacity shadow-sm flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Acessar Conta / Login</span>
              </button>
            ) : user.tipoPessoa === 'PF' ? (
              <button
                type="button"
                onClick={() => setBecomeInspectorModalOpen(true)}
                className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:opacity-95 transition-opacity shadow-sm flex items-center gap-2"
              >
                <BadgeCheck className="w-4 h-4" />
                <span>Tornar-se Vistoriador</span>
              </button>
            ) : (
              <div className="px-4 py-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-primary font-medium">
                Sua conta está cadastrada como <strong>Pessoa Jurídica (PJ/CNPJ)</strong>. Apenas
                contas Pessoa Física (CPF) podem ativar o perfil operacional de Vistoriador.
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Sistema de Navegação em Abas Centrais */}
          <section className="w-full bg-surface-container-lowest shadow-sm sticky top-16 z-30 no-print">
            <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-stretch overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('avaliacao')}
              className={`flex items-center gap-1.5 py-4 px-5 text-sm transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'avaliacao'
                  ? 'border-b-2 border-secondary bg-surface-container-low font-semibold text-primary'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-medium'
              }`}
            >
              <ListChecks className={`w-5 h-5 ${activeTab === 'avaliacao' ? 'text-secondary' : ''}`} />
              <span>1. Avaliação de Ambientes &amp; Fotos</span>
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold tabular-nums">
                {stats.completedRooms}/{stats.totalRooms}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('resumo')}
              className={`flex items-center gap-1.5 py-4 px-5 text-sm transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'resumo'
                  ? 'border-b-2 border-secondary bg-surface-container-low font-semibold text-primary'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-medium'
              }`}
            >
              <ClipboardCheck className={`w-5 h-5 ${activeTab === 'resumo' ? 'text-secondary' : ''}`} />
              <span>2. Resumo Geral &amp; Revisão de Avarias</span>
              <span className="ml-1 px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold tabular-nums">
                {stats.ruimItems.length} {stats.ruimItems.length === 1 ? 'Avaria Crítica' : 'Avarias Críticas'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('laudo')}
              className={`flex items-center gap-1.5 py-4 px-5 text-sm transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'laudo'
                  ? 'border-b-2 border-secondary bg-surface-container-low font-semibold text-primary'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-medium'
              }`}
            >
              <BadgeCheck className={`w-5 h-5 ${activeTab === 'laudo' ? 'text-secondary' : ''}`} />
              <span>3. Laudo Pericial Homologado</span>
              <span className="ml-1 px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-semibold">
                Certificado ABNT
              </span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-on-surface-variant shrink-0">
            <Scale className="w-4 h-4 text-secondary" />
            <span>Norma ABNT NBR 13.752 / IBAPE</span>
          </div>
        </div>
      </section>

      {/* Conteúdo Principal Dinâmico por Abas */}
      <div className="max-w-7xl mx-auto w-full px-6 py-6">
        {/* ==================== ABA 1 ==================== */}
        {activeTab === 'avaliacao' && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Home className="w-5 h-5 text-secondary" />
                  <span className="font-display text-base font-bold text-primary">
                    Ambientes Cadastrados no Imóvel
                  </span>
                </div>
                <span className="text-xs text-on-surface-variant">
                  Selecione para navegar e inspecionar
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
                {rooms.map((room) => {
                  const isActive = room.id === currentRoom.id;
                  const roomIssues = room.items.filter((i) => i.status === 'Ruim').length;
                  const roomRegular = room.items.filter((i) => i.status === 'Regular').length;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`text-left p-3 rounded-lg transition-all flex flex-col justify-between ${
                        isActive
                          ? 'bg-primary-container text-on-primary shadow-md'
                          : room.completed
                            ? 'bg-surface-container-lowest shadow-sm hover:shadow-md'
                            : 'bg-surface-container-high shadow-sm hover:shadow-md opacity-90'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[11px] font-semibold truncate ${
                            isActive ? 'text-secondary-fixed' : 'text-on-surface-variant'
                          }`}
                        >
                          {room.name}
                        </span>
                        {isActive ? (
                          <span className="px-1.5 py-0.5 rounded bg-secondary text-on-secondary text-[9px] font-bold shrink-0">
                            EM AVALIAÇÃO
                          </span>
                        ) : room.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-outline shrink-0" />
                        )}
                      </div>
                      <div
                        className={`mt-2 flex items-center justify-between text-xs tabular-nums ${
                          isActive ? 'text-on-primary-container' : 'text-on-surface-variant'
                        }`}
                      >
                        <span>{room.items.length} itens</span>
                        {roomIssues > 0 ? (
                          <span
                            className={`font-semibold ${
                              isActive ? 'text-error-container' : 'text-on-error-container'
                            }`}
                          >
                            {roomIssues} {roomIssues === 1 ? 'avaria' : 'avarias'}
                          </span>
                        ) : roomRegular > 0 && isActive ? (
                          <span className="text-error-container">{roomRegular} ressalvas</span>
                        ) : !room.completed ? (
                          <span className="text-outline">Pendente</span>
                        ) : (
                          <span>{room.photoCount} fotos</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Painel Principal do Ambiente Selecionado */}
            <div className="bg-surface-container-lowest rounded-xl shadow-md p-6 flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-surface-container-low p-4 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary text-on-primary flex items-center justify-center font-bold text-base tabular-nums">
                    {currentRoom.order}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-xl font-bold text-primary">
                        {currentRoom.shortName}
                      </h2>
                      <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface text-[11px] font-semibold">
                        {currentRoom.floor}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-0.5">{currentRoom.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={goPrevRoom}
                    className="px-3 py-1.5 rounded bg-surface-container-highest text-on-surface hover:bg-surface-dim text-xs font-semibold flex items-center gap-1 transition-all"
                  >
                    <ArrowLeft className="w-4 h-4" /> Cômodo Anterior
                  </button>
                  <button
                    type="button"
                    onClick={goNextRoom}
                    className="px-3 py-1.5 rounded bg-surface-container-highest text-on-surface hover:bg-surface-dim text-xs font-semibold flex items-center gap-1 transition-all"
                  >
                    Próximo Cômodo <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleRoomComplete(currentRoom.id)}
                    className={`px-3.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1 transition-all shadow-sm ${
                      currentRoom.completed
                        ? 'bg-secondary-container text-on-secondary-container hover:bg-secondary hover:text-on-secondary'
                        : 'bg-secondary hover:bg-on-secondary-container text-on-secondary'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {currentRoom.completed ? 'Cômodo Concluído' : 'Marcar Cômodo Concluído'}
                  </button>
                </div>
              </div>

              {/* Checklist de Itens */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ListChecks className="w-5 h-5 text-secondary" />
                    <h3 className="font-display text-base font-bold text-primary">
                      Checklist de Itens e Elementos Construtivos
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddItemOpen((v) => !v)}
                    className="text-secondary hover:text-on-secondary-container text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> Adicionar Item ao Cômodo
                  </button>
                </div>

                {addItemOpen && (
                  <form
                    onSubmit={handleAddItemSubmit}
                    className="p-4 rounded-lg bg-secondary-container/20 border border-secondary/20 flex flex-col sm:flex-row gap-3 items-end"
                  >
                    <div className="flex-1 w-full">
                      <label className="block text-[11px] font-semibold text-primary mb-1">
                        Nome do Elemento
                      </label>
                      <input
                        type="text"
                        required
                        value={newItemTitle}
                        onChange={(e) => setNewItemTitle(e.target.value)}
                        placeholder="Ex: Persiana Automatizada"
                        className="w-full px-3 py-2 rounded bg-surface-container-lowest text-sm text-on-surface border border-outline-variant/40 focus:outline-none focus:ring-2 focus:ring-secondary"
                      />
                    </div>
                    <div className="flex-1 w-full">
                      <label className="block text-[11px] font-semibold text-primary mb-1">
                        Especificação Técnica
                      </label>
                      <input
                        type="text"
                        value={newItemSpec}
                        onChange={(e) => setNewItemSpec(e.target.value)}
                        placeholder="Ex: Controle remoto funcionando"
                        className="w-full px-3 py-2 rounded bg-surface-container-lowest text-sm text-on-surface border border-outline-variant/40 focus:outline-none focus:ring-2 focus:ring-secondary"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAddItemOpen(false)}
                        className="px-3 py-2 rounded bg-surface-container text-xs font-semibold text-on-surface"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded bg-secondary text-on-secondary text-xs font-semibold"
                      >
                        Incluir
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-col gap-2">
                  {currentRoom.items.map((item) => {
                    const isBad = item.status === 'Ruim';
                    const isNA = item.status === 'N/A';
                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-lg flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                          isBad
                            ? 'bg-error-container/25 border border-error/20'
                            : isNA
                              ? 'bg-surface-container-low opacity-70'
                              : 'bg-surface-container-low'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-sm font-semibold ${
                                isBad ? 'text-error' : isNA ? 'text-on-surface-variant' : 'text-primary'
                              }`}
                            >
                              {item.number}. {item.title}
                            </span>
                            <span className="text-xs text-on-surface-variant">• {item.spec}</span>
                            {isBad && (
                              <span className="px-1.5 py-0.5 rounded bg-error text-on-error text-[10px] font-bold">
                                AVARIA CRÍTICA
                              </span>
                            )}
                          </div>
                          {item.note && (
                            <div className="mt-1 flex items-start gap-1.5 text-xs text-on-surface-variant">
                              {isBad ? (
                                <AlertTriangle className="w-3.5 h-3.5 text-error shrink-0 mt-0.5" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 text-outline shrink-0 mt-0.5" />
                              )}
                              <span className="text-on-surface italic">&ldquo;{item.note}&rdquo;</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {statusOptions.map((st) => {
                            const selected = item.status === st;
                            let btnClass =
                              'bg-surface-container text-on-surface-variant hover:bg-surface-container-high';
                            if (selected) {
                              if (st === 'Bom') btnClass = 'bg-secondary text-on-secondary font-semibold shadow-sm';
                              else if (st === 'Regular')
                                btnClass = 'bg-primary-container text-on-primary font-semibold shadow-sm';
                              else if (st === 'Ruim')
                                btnClass = 'bg-error text-on-error font-semibold shadow-sm';
                              else btnClass = 'bg-outline-variant text-on-surface font-semibold shadow-sm';
                            }
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => updateInspectionItemStatus(currentRoom.id, item.id, st)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${btnClass}`}
                              >
                                {st === 'N/A' && isNA ? 'Não se Aplica' : st}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={handleAddPhotoEvidence}
                            title="Vincular Foto"
                            className={`p-1.5 rounded hover:bg-surface-container-high ml-1 ${
                              item.hasPhoto ? 'text-secondary' : 'text-outline'
                            }`}
                          >
                            <Camera className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Módulo de Fotografias e Evidências Periciais */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-5 h-5 text-secondary" />
                    <h3 className="font-display text-base font-bold text-primary">
                      Evidências Fotográficas do Ambiente ({activePhotos.length} Anexadas)
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    Carimbo de data/hora e coordenadas automáticas
                  </span>
                </div>

                <div
                  onClick={handleAddPhotoEvidence}
                  className="p-6 rounded-lg bg-surface-container-low hover:bg-surface-container transition-all flex flex-col items-center justify-center text-center cursor-pointer group border border-dashed border-outline-variant"
                >
                  <div className="w-12 h-12 rounded-full bg-surface-container-highest group-hover:bg-secondary-container flex items-center justify-center text-secondary transition-colors mb-2">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-primary">
                    Arraste fotografias periciais ou clique para abrir a câmera / galeria
                  </p>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Suporta JPG, PNG, HEIC de até 25MB por evidência com metadados EXIF
                  </p>
                  <span className="mt-3 px-4 py-1.5 rounded bg-primary text-on-primary text-xs font-semibold">
                    Capturar / Anexar Fotos
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-1">
                  {activePhotos.map((photo) => (
                    <div
                      key={photo.id}
                      className="bg-surface-container-low rounded-lg overflow-hidden shadow-sm flex flex-col"
                    >
                      <div className="relative h-48 w-full bg-surface-dim">
                        <SafeImage src={photo.image} alt={photo.title} className="w-full h-full object-cover" />
                        <div
                          className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[11px] font-bold shadow-md ${
                            photo.badgeTone === 'error'
                              ? 'bg-error text-on-error'
                              : 'bg-primary-container text-on-primary'
                          }`}
                        >
                          {photo.badge}
                        </div>
                        <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-primary-container/85 text-on-primary text-[11px] font-medium">
                          {photo.exif}
                        </div>
                      </div>
                      <div className="p-3 flex flex-col flex-1 justify-between">
                        <div>
                          <span
                            className={`text-xs font-semibold ${
                              photo.badgeTone === 'error' ? 'text-error' : 'text-primary'
                            }`}
                          >
                            {photo.title}
                          </span>
                          <p className="text-xs text-on-surface-variant mt-0.5">{photo.desc}</p>
                        </div>
                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-surface-container">
                          <button
                            type="button"
                            onClick={() => showToast(`Foto vinculada (${photo.linkLabel}).`, 'info')}
                            className="text-secondary text-xs font-semibold flex items-center gap-1 hover:underline"
                          >
                            <Link2 className="w-3.5 h-3.5" /> {photo.linkLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePhoto(photo.id)}
                            title="Excluir Foto"
                            className="text-error hover:bg-error-container/30 p-1 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Parecer Geral do Ambiente */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-secondary" />
                  Parecer Geral e Considerações do Perito sobre {currentRoom.shortName}
                </label>
                <textarea
                  rows={3}
                  value={currentRoom.expertNotes}
                  onChange={(e) => updateRoomNotes(currentRoom.id, e.target.value)}
                  placeholder="Insira o resumo pericial específico deste ambiente..."
                  className="w-full p-3 rounded-lg bg-surface-container-low text-on-surface text-sm focus:bg-surface-container-lowest transition-all focus:outline-none focus:ring-2 focus:ring-secondary/40"
                />
              </div>
            </div>
          </div>
        )}

        {/* ==================== ABA 2 ==================== */}
        {activeTab === 'resumo' && (
          <div className="flex flex-col gap-6">
            {/* Dashboard de Métricas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                    Total de Ambientes
                  </span>
                  <div className="text-2xl font-bold text-primary mt-1 tabular-nums">
                    {stats.totalRooms}{' '}
                    <span className="text-xs text-on-surface-variant font-normal">cômodos</span>
                  </div>
                  <span className="text-xs text-secondary flex items-center gap-1 mt-0.5 tabular-nums">
                    <Check className="w-3.5 h-3.5" /> {stats.completedRooms} validados,{' '}
                    {stats.totalRooms - stats.completedRooms} pendente(s)
                  </span>
                </div>
                <div className="w-12 h-12 rounded-lg bg-surface-container-low flex items-center justify-center text-primary">
                  <Building2 className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                    Itens Inspecionados
                  </span>
                  <div className="text-2xl font-bold text-primary mt-1 tabular-nums">
                    {stats.totalItems}{' '}
                    <span className="text-xs text-on-surface-variant font-normal">elementos</span>
                  </div>
                  <span className="text-xs mt-0.5 block tabular-nums">
                    <span className="text-secondary font-semibold">{stats.bomCount} Bom</span> •{' '}
                    <span className="text-on-surface-variant">{stats.regCount} Reg</span> •{' '}
                    <span className="text-error font-semibold">{stats.ruimItems.length} Ruim</span>
                  </span>
                </div>
                <div className="w-12 h-12 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container">
                  <ClipboardCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                    Evidências Fotográficas
                  </span>
                  <div className="text-2xl font-bold text-primary mt-1 tabular-nums">
                    {stats.totalPhotos}{' '}
                    <span className="text-xs text-on-surface-variant font-normal">fotos EXIF</span>
                  </div>
                  <span className="text-xs text-secondary flex items-center gap-1 mt-0.5">
                    <BadgeCheck className="w-3.5 h-3.5" /> 100% Georreferenciadas
                  </span>
                </div>
                <div className="w-12 h-12 rounded-lg bg-surface-container-low flex items-center justify-center text-primary">
                  <Camera className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                    Índice de Conservação
                  </span>
                  <div className="text-2xl font-bold text-secondary mt-1 tabular-nums">
                    {stats.score}%
                  </div>
                  <span className="text-xs text-secondary font-semibold block mt-0.5">
                    Apto p/ Entrada com Ressalvas
                  </span>
                </div>
                <div className="relative w-12 h-12 flex items-center justify-center">
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-surface-container-high"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                    />
                    <path
                      className="text-secondary"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={`${stats.score}, 100`}
                      strokeLinecap="round"
                      strokeWidth="3.5"
                    />
                  </svg>
                  <ShieldCheck className="w-4 h-4 text-secondary absolute" />
                </div>
              </div>
            </div>

            {/* Quadro de Apontamentos Críticos */}
            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-md flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-6 h-6 text-error" />
                  <div>
                    <h3 className="font-display text-base font-bold text-primary">
                      Apontamentos Críticos &amp; Avarias Detectadas ({stats.ruimItems.length})
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Itens classificados como &ldquo;Ruim&rdquo; que constarão com destaque rescisório no
                      laudo homologado
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded bg-error-container text-on-error-container text-xs font-semibold">
                  Requer Ciência das Partes
                </span>
              </div>

              {stats.ruimItems.length === 0 ? (
                <div className="p-6 rounded-lg bg-secondary-container/20 text-secondary text-sm font-medium">
                  Nenhuma avaria crítica classificada como &ldquo;Ruim&rdquo; no momento.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {stats.ruimItems.map((issue, idx) => (
                    <div
                      key={issue.id}
                      className="p-4 rounded-lg bg-surface-container-low flex flex-col justify-between gap-3"
                    >
                      <div className="flex gap-4">
                        <div className="w-24 h-24 rounded-lg bg-surface-dim overflow-hidden shrink-0">
                          <SafeImage
                            src={idx % 2 === 0 ? IMAGES.studioCompacto : IMAGES.coberturaMar}
                            alt={issue.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex flex-col flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-error font-bold uppercase">
                              Avaria 0{idx + 1} • {issue.roomName}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-error text-on-error text-[11px] font-semibold">
                              Ruim
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-primary mt-1">{issue.title}</h4>
                          <p className="text-xs text-on-surface-variant mt-1">
                            {issue.note || issue.spec}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 text-xs border-t border-surface-container">
                        <span className="text-on-surface-variant">Elemento: {issue.spec}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRoomId(issue.roomId);
                            setActiveTab('avaliacao');
                          }}
                          className="text-secondary text-xs font-semibold flex items-center gap-1 hover:underline"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Revisar no Cômodo
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Resumo Consolidado dos Ambientes */}
            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-md flex flex-col gap-4">
              <h3 className="font-display text-base font-bold text-primary">
                Status Consolidado dos Ambientes
              </h3>
              <div className="flex flex-col gap-2">
                {rooms.map((room) => {
                  const issueCount = room.items.filter((i) => i.status === 'Ruim').length;
                  return (
                    <div
                      key={room.id}
                      className={`p-4 rounded-lg flex items-center justify-between transition-colors ${
                        room.completed
                          ? 'bg-surface-container-low hover:bg-surface-container'
                          : 'bg-surface-container-high/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {room.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-secondary shrink-0" />
                        ) : (
                          <Clock className="w-5 h-5 text-outline shrink-0" />
                        )}
                        <div>
                          <span className="text-sm font-bold text-primary">
                            {room.order}. {room.shortName}
                          </span>
                          <p className="text-xs text-on-surface-variant">
                            {room.items.length} itens validados • {room.photoCount} fotografias •{' '}
                            {issueCount > 0
                              ? `${issueCount} Avaria Crítica registrada`
                              : room.completed
                                ? 'Sem apontamentos críticos'
                                : 'Aguardando conferência final'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {!room.completed ? (
                          <>
                            <span className="px-2 py-0.5 rounded bg-surface-dim text-on-surface-variant text-[11px] font-semibold">
                              Pendente
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRoomId(room.id);
                                setActiveTab('avaliacao');
                              }}
                              className="px-3 py-1 rounded bg-primary text-on-primary text-xs font-semibold"
                            >
                              Concluir
                            </button>
                          </>
                        ) : (
                          <>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                issueCount > 0
                                  ? 'bg-error-container text-on-error-container'
                                  : 'bg-secondary-container text-on-secondary-container'
                              }`}
                            >
                              {issueCount > 0 ? `${issueCount} Avaria` : 'Concluído'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRoomId(room.id);
                                setActiveTab('avaliacao');
                              }}
                              className="text-secondary hover:text-on-secondary-container p-1"
                              title="Editar"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-secondary" />
                  Parecer Técnico Conclusivo do Laudo (Normas ABNT NBR 13.752)
                </label>
                <textarea
                  rows={4}
                  value={generalOpinion}
                  onChange={(e) => setGeneralOpinion(e.target.value)}
                  className="w-full p-3 rounded-lg bg-surface-container-low text-on-surface text-sm focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-secondary/40"
                />
              </div>

              <div className="p-4 rounded-lg bg-primary-container text-on-primary flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BadgeCheck className="w-9 h-9 text-secondary-fixed shrink-0" />
                  <div>
                    <h4 className="text-base font-bold text-on-primary">
                      Assinatura Digital ICP-Brasil Homologada
                    </h4>
                    <p className="text-xs text-on-primary-container font-mono">
                      Chave Criptográfica SHA-256: d8f4-8842-bc01-e94f-a201-90cf-8a21
                    </p>
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none bg-primary px-4 py-2 rounded-lg">
                  <input
                    type="checkbox"
                    checked={abntCompliant}
                    onChange={(e) => setAbntCompliant(e.target.checked)}
                    className="w-4 h-4 rounded accent-secondary cursor-pointer"
                  />
                  <span className="text-xs text-on-primary font-medium">
                    Declaro conformidade integral com a ABNT NBR 13752
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* ==================== ABA 3 ==================== */}
        {activeTab === 'laudo' && (
          <div className="flex flex-col gap-6">
            <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 text-secondary" />
                <div>
                  <span className="font-display text-base font-bold text-primary">
                    Documento Pericial Timbrado Oficial
                  </span>
                  <p className="text-xs text-on-surface-variant">
                    Pronto para distribuição, arquivamento cartorário ou assinatura eletrônica
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded bg-surface-container-high text-on-surface hover:bg-surface-dim transition-all text-xs font-semibold"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir Laudo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href).catch(() => {});
                    showToast(`Link seguro do laudo ${reportCode} copiado!`);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded bg-surface-container-high text-on-surface hover:bg-surface-dim transition-all text-xs font-semibold"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Compartilhar Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => showToast(`Download do Laudo PDF/A (${reportCode}.pdf) iniciado!`)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded bg-secondary hover:bg-on-secondary-container text-on-secondary transition-all text-xs font-semibold shadow-md"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar Laudo PDF</span>
                </button>
              </div>
            </div>

            {/* Folha de Papel Timbrada Pericial */}
            <div className="bg-surface-container-lowest max-w-4xl mx-auto w-full p-8 md:p-12 rounded-xl shadow-xl flex flex-col gap-6 text-on-surface">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-surface-container-highest">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-lg bg-primary-container text-secondary-fixed flex items-center justify-center">
                    <Scale className="w-8 h-8" />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-display text-xl font-bold text-primary tracking-tight">
                      ImobGestão Perícias Técnicas
                    </span>
                    <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      CRECI-J 12.840-J • Departamento de Engenharia Diagnóstica
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Conforme Diretrizes do IBAPE / ABNT NBR 13.752
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4 self-end md:self-auto">
                  <div className="flex flex-col text-right">
                    <span className="text-[11px] text-outline uppercase font-semibold">
                      Autenticação Pública
                    </span>
                    <span className="font-display text-base font-bold text-primary">{reportCode}</span>
                    <span className="text-xs text-secondary font-semibold">
                      {reportHomologated ? 'Homologado Digitalmente' : 'Minuta em Revisão Pericial'}
                    </span>
                  </div>
                  <div className="w-16 h-16 bg-surface-container-high rounded p-2 flex items-center justify-center">
                    <QrCode className="w-10 h-10 text-primary" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-surface-container-low p-4 rounded-lg">
                <div>
                  <span className="text-[11px] text-outline uppercase font-semibold">
                    1. Imóvel Objeto da Perícia
                  </span>
                  <div className="font-display text-base font-bold text-primary mt-1">
                    {propertyTitleDisplay}
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1">
                    {propertyLocationDisplay}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Ref: {propertyRefDisplay} • {selectedProperty?.category || 'Imóvel'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-outline uppercase font-semibold">
                    2. Qualificação das Partes
                  </span>
                  <div className="text-sm text-primary mt-1">
                    <strong>Locatário:</strong> {tenantDisplay}
                  </div>
                  <div className="text-sm text-primary">
                    <strong>Locador:</strong> {ownerDisplay}
                  </div>
                  <div className="text-sm text-primary">
                    <strong>Vistoriador:</strong> {inspectorDisplay} ({inspectorRegDisplay})
                  </div>
                  <div className="text-xs text-on-surface-variant mt-0.5">
                    Data da Realização: {dateDisplay}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <h4 className="font-display text-base font-bold text-primary">
                  3. Objeto e Caracterização Geral
                </h4>
                <p className="text-sm text-on-surface leading-relaxed text-justify">
                  A presente Vistoria de Entrada tem por finalidade descrever, registrar e certificar com
                  fé pública pericial o estado real de integridade, conservação e funcionamento de todas as
                  instalações físicas, elétricas, hidráulicas, mobiliárias e acessórios do imóvel acima
                  qualificado na data da entrega das chaves. O documento integra reciprocamente o Contrato de
                  Locação Residencial, fundamentando-se nos termos da Lei Federal nº 8.245/1991 (Lei do
                  Inquilinato).
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <h4 className="font-display text-base font-bold text-primary">
                  4. Relação de Chaves, Controles e Senhas
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse tabular-nums">
                    <thead>
                      <tr className="bg-surface-container text-on-surface font-semibold">
                        <th className="p-2.5 rounded-l">Dispositivo / Item</th>
                        <th className="p-2.5">Quantidade</th>
                        <th className="p-2.5">Marca / Tipo</th>
                        <th className="p-2.5 rounded-r">Estado de Teste</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container">
                      <tr>
                        <td className="p-2.5 font-medium">Chaves Sociais Tetra</td>
                        <td className="p-2.5">04 unidades</td>
                        <td className="p-2.5">Papaiz / Yale Dourada</td>
                        <td className="p-2.5 text-secondary font-semibold">Testadas e operacionais</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-medium">Tags RFID de Acesso Social</td>
                        <td className="p-2.5">02 unidades</td>
                        <td className="p-2.5">Intelbras Mifare 13.56MHz</td>
                        <td className="p-2.5 text-secondary font-semibold">Configuradas na portaria</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-medium">Controle de Portão Garagem</td>
                        <td className="p-2.5">01 unidade</td>
                        <td className="p-2.5">PPA 433MHz com bateria nova</td>
                        <td className="p-2.5 text-secondary font-semibold">
                          Testado no motor basculante
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <h4 className="font-display text-base font-bold text-error">
                  5. Ressalvas e Avarias Registradas na Entrega
                </h4>
                <div className="p-4 rounded-lg bg-surface-container-low flex flex-col gap-3">
                  {stats.ruimItems.map((issue, idx) => (
                    <div key={issue.id} className="flex items-start gap-3">
                      <span className="px-2 py-0.5 rounded bg-error text-on-error font-bold text-[11px] shrink-0">
                        Ressalva {idx + 1}
                      </span>
                      <div>
                        <strong className="text-sm text-primary">
                          {issue.roomName} / {issue.title}:
                        </strong>
                        <p className="text-xs text-on-surface mt-0.5">
                          {issue.note || issue.spec} Locatário isento de arcar com o reparo preexistente ao
                          fim da locação.
                        </p>
                      </div>
                    </div>
                  ))}
                  {stats.ruimItems.length === 0 && (
                    <p className="text-xs text-secondary font-semibold">
                      Sem ressalvas críticas registradas até o momento.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <h4 className="font-display text-base font-bold text-primary">
                  6. Evidências Fotográficas do Caderno Pericial
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col bg-surface-container rounded overflow-hidden">
                    <div className="h-28 bg-surface-dim">
                      <SafeImage
                        src={IMAGES.studioCompacto}
                        alt="Evidência 01"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="p-1.5 text-[11px] font-semibold text-center text-on-surface">
                      Evidência 01: Closet Suíte
                    </span>
                  </div>
                  <div className="flex flex-col bg-surface-container rounded overflow-hidden">
                    <div className="h-28 bg-surface-dim">
                      <SafeImage
                        src={IMAGES.coberturaMar}
                        alt="Evidência 02"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="p-1.5 text-[11px] font-semibold text-center text-on-surface">
                      Evidência 02: Grelha Gourmet
                    </span>
                  </div>
                  <div className="flex flex-col bg-surface-container rounded overflow-hidden">
                    <div className="h-28 bg-surface-dim">
                      <SafeImage
                        src={IMAGES.casaModerna}
                        alt="Evidência 03"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="p-1.5 text-[11px] font-semibold text-center text-on-surface">
                      Evidência 03: Pintura Geral
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded bg-surface-container text-xs text-on-surface-variant text-justify">
                <strong>Notificação de Contestação:</strong> Nos termos da Lei Federal nº 8.245/91, fica
                concedido ao Locatário o prazo decadencial de <strong>48 (quarenta e oito) horas</strong>{' '}
                úteis após a entrega solene das chaves para manifestar eventuais divergências ou apontar
                vícios ocultos não contemplados neste documento, por meio do módulo eletrônico da
                ImobGestão.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-surface-container-highest">
                <div className="flex flex-col items-center text-center">
                  <div className="w-40 h-12 flex items-center justify-center font-display text-lg text-secondary italic">
                    {inspectorDisplay}
                  </div>
                  <div className="w-48 h-0.5 bg-on-surface-variant my-1" />
                  <span className="text-xs text-primary font-semibold">{inspectorDisplay}</span>
                  <span className="text-xs text-on-surface-variant">{inspectorRegDisplay}</span>
                  <span className="text-[11px] text-secondary font-semibold">
                    Perito Vistoriador Credenciado
                  </span>
                </div>
                <div className="flex flex-col items-center text-center">
                  <div className="w-40 h-12 flex items-center justify-center font-display text-lg text-primary italic">
                    {tenantDisplay}
                  </div>
                  <div className="w-48 h-0.5 bg-on-surface-variant my-1" />
                  <span className="text-xs text-primary font-semibold">
                    {tenantDisplay}
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    Locatário / Responsável
                  </span>
                  <span className="text-[11px] text-outline font-semibold">
                    Assinatura Digital
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Interativo de Homologação */}
      {finalizeModalOpen && (
        <div className="fixed inset-0 z-50 bg-primary/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-surface-container-lowest max-w-lg w-full rounded-xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-secondary">
                <div className="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center">
                  <BadgeCheck className="w-7 h-7 text-on-secondary-container" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-primary">
                    Homologar Vistoria {reportCode}?
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Fechamento técnico oficial de entrada
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFinalizeModalOpen(false)}
                className="p-1 rounded-lg text-outline hover:text-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-lg bg-surface-container-low flex flex-col gap-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Ambientes Vistoriados:</span>
                <span className="font-semibold text-primary">
                  {stats.totalRooms} de {stats.totalRooms} cômodos
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Itens Inspecionados:</span>
                <span className="font-semibold text-primary">{stats.totalItems} elementos</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Evidências Fotográficas:</span>
                <span className="font-semibold text-primary">{stats.totalPhotos} fotografias EXIF</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Avarias Registradas:</span>
                <span className="font-semibold text-error">
                  {stats.ruimItems.length} apontamentos com foto
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Certificação:</span>
                <span className="font-semibold text-secondary">ICP-Brasil / SHA-256</span>
              </div>
            </div>

            <p className="text-xs text-on-surface-variant text-justify leading-relaxed">
              Ao confirmar, o laudo pericial será gerado em formato imutável PDF/A, enviado ao e-mail
              cadastrado do Locatário e Locador, e iniciará a contagem regressiva legal de 48 horas para
              aceite ou contestação.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFinalizeModalOpen(false)}
                className="px-4 py-2 rounded bg-surface-container-high text-on-surface hover:bg-surface-dim text-xs font-semibold transition-colors"
              >
                Voltar e Revisar
              </button>
              <button
                type="button"
                onClick={confirmFinalization}
                className="px-5 py-2 rounded bg-secondary hover:bg-on-secondary-container text-on-secondary text-xs font-semibold shadow-md transition-all flex items-center gap-1.5"
              >
                <BadgeCheck className="w-4 h-4" />
                Confirmar &amp; Homologar Laudo
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
