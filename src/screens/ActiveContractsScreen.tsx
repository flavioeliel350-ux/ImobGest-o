import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bath,
  BedDouble,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  FileText,
  FilterX,
  Info,
  Maximize2,
  MoreVertical,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Shield,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IMAGES } from '../data/mockData';
import { Contract, FirestoreContract } from '../types/imob';
import {
  addMonthsISODate,
  formatBRL,
  formatISODateToBR,
  getCurrentISODate,
  getCurrentYear,
  getMonthNameBR,
  parseCurrencyInput,
} from '../utils/formatters';
import { SafeImage } from '../components/SafeImage';

interface DisplayContractRow {
  contract: Contract;
  firestoreContract?: FirestoreContract;
}

export const ActiveContractsScreen: React.FC = () => {
  const {
    user,
    properties,
    scheduledInspections,
    tenantInvoices,
    navigateTo,
    contracts,
    contratos,
    addContract,
    updateContractStatus,
    payContrato,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [guaranteeFilter, setGuaranteeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('any');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [drawerContract, setDrawerContract] = useState<Contract | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [payingContratoId, setPayingContratoId] = useState<string | null>(null);

  const selectableProperties = useMemo(
    () =>
      [...properties].sort((a, b) =>
        a.ownerId === user.uid ? -1 : b.ownerId === user.uid ? 1 : 0
      ),
    [properties, user.uid]
  );

  const currentYear = getCurrentYear();
  const nextYear = currentYear + 1;

  // New contract form state
  const [formProperty, setFormProperty] = useState(() => selectableProperties[0]?.id || '');
  const [formTenant, setFormTenant] = useState('');
  const [formStart, setFormStart] = useState(() => getCurrentISODate());
  const [formEnd, setFormEnd] = useState(() => addMonthsISODate(new Date(), 24));
  const [formRent, setFormRent] = useState('');
  const [formFees, setFormFees] = useState('');
  const [formGuarantee, setFormGuarantee] = useState<'seguro' | 'caucao' | 'capitalizacao' | 'sem_fiador'>('seguro');
  const [formInspection, setFormInspection] = useState('');

  useEffect(() => {
    if (selectableProperties.length > 0 && !selectableProperties.some((p) => p.id === formProperty)) {
      setFormProperty(selectableProperties[0].id);
    }
  }, [formProperty, selectableProperties]);

  const allDisplayContracts = useMemo<DisplayContractRow[]>(() => {
    const mappedFirestore: DisplayContractRow[] = contratos.map((c) => {
      const dueBr = c.vencimento ? formatISODateToBR(c.vencimento) : '-';
      const isPaid = c.status === 'pago';
      const tipoLabel = c.tipo === 'compra' ? 'Compra Direta' : 'Locação Residencial';
      return {
        firestoreContract: c,
        contract: {
          id: c.id,
          guarantee: tipoLabel,
          guaranteeType: 'seguro',
          propertyRef: c.imovelRef || '#IMV',
          propertyTitle: c.imovelTitulo,
          propertyLocation: c.imovelLocalizacao || 'Brasil',
          propertyImage: c.imovelImagem || IMAGES.casaModerna,
          propertySpecs: c.tipo === 'compra' ? 'Aquisição' : 'Locação',
          tenantName: c.clienteNome,
          tenantDoc: c.clienteDocumento ? `Doc: ${c.clienteDocumento}` : 'Cliente Verificado',
          tenantEmail: c.clienteEmail || '-',
          ownerName: c.proprietarioNome || 'Proprietário',
          ownerPhone: '-',
          ownerDoc: '-',
          ownerEmail: '-',
          totalMonthly: c.valor,
          netRent: c.valor,
          condoFee: 0,
          iptuFee: 0,
          breakdownNote: c.tipo === 'compra' ? 'Valor da compra' : 'Valor do aluguel',
          startDate: dueBr,
          endDate: dueBr,
          periodLabel: `Vencimento: ${dueBr}`,
          remainingLabel: isPaid ? 'Pago' : 'Pendente',
          inspectionCode: null,
          status: 'Vigente / Ativo',
          adjustmentIndex: c.tipo === 'compra' ? 'À Vista' : 'IPCA Anual',
          nextAdjustment: dueBr,
          policyNote: isPaid ? 'Fatura Paga' : 'Fatura Pendente',
        },
      };
    });

    const existingIds = new Set(mappedFirestore.map((item) => item.contract.id));
    const legacyRows: DisplayContractRow[] = contracts
      .filter((c) => !existingIds.has(c.id))
      .map((c) => ({ contract: c }));

    return [...mappedFirestore, ...legacyRows];
  }, [contratos, contracts]);

  const contractStats = useMemo(() => {
    const total = allDisplayContracts.length;
    const active = allDisplayContracts.filter((r) => r.contract.status === 'Vigente / Ativo').length;
    const withInspection = allDisplayContracts.filter((r) => Boolean(r.contract.inspectionCode)).length;
    const pendingInspection = total - withInspection;
    const totalMonthlySum = allDisplayContracts.reduce(
      (acc, r) => acc + (r.contract.totalMonthly || 0),
      0
    );
    const renewalCount = allDisplayContracts.filter(
      (r) =>
        r.contract.status === 'Em Renovação' || r.contract.status === 'Notificação de Rescisão'
    ).length;
    return {
      total,
      active,
      withInspection,
      pendingInspection,
      totalMonthlySum,
      renewalCount,
    };
  }, [allDisplayContracts]);

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allDisplayContracts.filter(({ contract: c }) => {
      const matchesQ =
        !q ||
        `${c.id} ${c.propertyTitle} ${c.propertyRef} ${c.tenantName} ${c.ownerName} ${c.guarantee}`
          .toLowerCase()
          .includes(q);
      const matchesGuarantee = guaranteeFilter === 'all' || c.guaranteeType === guaranteeFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'vigente' && c.status === 'Vigente / Ativo') ||
        (statusFilter === 'renovacao' && c.status === 'Em Renovação') ||
        (statusFilter === 'aguardando' && c.status === 'Aguardando Vistoria') ||
        (statusFilter === 'rescisao' && c.status === 'Notificação de Rescisão');
      const matchesPeriod =
        periodFilter === 'any' ||
        (periodFilter === '60' && c.remainingLabel.toLowerCase().includes('45 dias')) ||
        (periodFilter === 'currentYear' && c.endDate.includes(String(currentYear))) ||
        (periodFilter === 'nextYear' && c.endDate.includes(String(nextYear))) ||
        periodFilter === '30';
      return matchesQ && matchesGuarantee && matchesStatus && matchesPeriod;
    });
  }, [allDisplayContracts, searchQuery, guaranteeFilter, statusFilter, periodFilter, currentYear, nextYear]);

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = selectableProperties.find((p) => p.id === formProperty) || selectableProperties[0];
    if (!chosen) {
      showToast('Selecione um imóvel disponível para vincular ao contrato.', 'error');
      return;
    }

    const netRent = parseCurrencyInput(formRent) || chosen.price || 0;
    const fees = parseCurrencyInput(formFees) || (chosen.condo || 0) + (chosen.iptu || 0);
    const total = netRent + fees;

    const guaranteeNames: Record<typeof formGuarantee, string> = {
      seguro: 'Seguro Fiança (Porto)',
      caucao: 'Caução Financeira',
      capitalizacao: 'Título de Capitalização',
      sem_fiador: 'Fiança Digital (CredPago)',
    };
    const startParts = formStart.split('-');
    const endParts = formEnd.split('-');
    const now = new Date();
    const fallbackStart = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    const fallbackEnd = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear() + 2}`;
    const startLabel = startParts.length === 3 ? `${startParts[1]}/${startParts[0]}` : fallbackStart;
    const endLabel = endParts.length === 3 ? `${endParts[1]}/${endParts[0]}` : fallbackEnd;
    const matchedInspection = scheduledInspections.find((s) => s.id === formInspection);

    const ownerName =
      chosen.ownerId === user.uid
        ? user.nome || user.name || 'Proprietário'
        : chosen.brokerName || user.nome || user.name || 'Locador';

    addContract({
      guarantee: guaranteeNames[formGuarantee],
      guaranteeType: formGuarantee,
      propertyRef: chosen.ref,
      propertyTitle: chosen.title,
      propertyLocation: chosen.location,
      propertyImage: chosen.image || IMAGES.casaModerna,
      propertySpecs: `${chosen.bedrooms} quartos · ${chosen.bathrooms} banh. · ${chosen.area}m²`,
      tenantName: formTenant.trim() || user.nome || user.name || 'Locatário',
      tenantDoc: user.documento ? `Doc: ${user.documento}` : 'Documento informado',
      tenantEmail: user.email || '-',
      ownerName,
      ownerPhone: user.phone || '-',
      ownerDoc: chosen.ownerId === user.uid && user.documento ? user.documento : '-',
      ownerEmail: chosen.ownerId === user.uid ? user.email || '-' : '-',
      totalMonthly: total,
      netRent,
      condoFee: chosen.condo || Math.round(fees * 0.78),
      iptuFee: chosen.iptu || Math.round(fees * 0.22),
      breakdownNote: `Aluguel: ${formatBRL(netRent)} + Taxas`,
      startDate: startLabel,
      endDate: endLabel,
      periodLabel: `${startLabel} a ${endLabel}`,
      remainingLabel: 'Vigência ativa',
      inspectionCode: matchedInspection ? matchedInspection.reportCode : null,
      inspectionDate: matchedInspection ? matchedInspection.dateLabel : undefined,
      status: matchedInspection ? 'Vigente / Ativo' : 'Aguardando Vistoria',
      adjustmentIndex: 'IPCA Anual',
      nextAdjustment: `${getMonthNameBR(now.getMonth() + 1)}/${now.getFullYear() + 1}`,
      policyNote: `${guaranteeNames[formGuarantee]} Ativo`,
    });
    setFormTenant('');
    setFormRent('');
    setFormFees('');
    setNewModalOpen(false);
  };

  return (
    <div className="flex flex-col w-full" onClick={() => openMenuId && setOpenMenuId(null)}>
      <div className="w-full max-w-[1440px] mx-auto px-6 md:px-8 py-6 flex flex-col gap-6">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
              <span>Gestão Operacional</span>
              <span>›</span>
              <span className="text-secondary">Contratos Vigentes</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-primary tracking-tight mt-1">
              Contratos de Locação Ativos
            </h1>
            <p className="text-sm text-on-surface-variant mt-1 max-w-3xl">
              Gestão e monitoramento de contratos vigentes, garantias locatícias, reajustes e
              vínculos com vistorias e financeiro.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={() =>
                showToast('Relatório consolidado de contratos ativos exportado em XLSX.')
              }
              className="flex items-center gap-1.5 bg-surface-container hover:bg-surface-variant text-primary px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Relatório</span>
            </button>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="flex items-center gap-1.5 bg-primary hover:bg-primary-container text-on-primary px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Contrato de Locação</span>
            </button>
          </div>
        </div>

        {/* KPIs Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Total de Contratos
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl text-primary font-bold">
                {contractStats.total}
              </span>
              <span className="text-xs text-on-surface-variant">no Firestore</span>
            </div>
            <div className="flex items-center gap-1 text-secondary text-xs font-semibold">
              <TrendingUp className="w-4 h-4" />
              <span>{contractStats.active} vigente(s) / ativo(s)</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Vistorias Entrada
              </span>
              <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                <ClipboardCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl text-primary font-bold">
                {contractStats.withInspection}
              </span>
              <span className="text-xs text-on-surface-variant">vinculadas</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
              <span className="w-2 h-2 rounded-full bg-error" />
              <span>{contractStats.pendingInspection} pendentes de laudo digital</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Valor Mensal Total
              </span>
              <div className="w-8 h-8 rounded-lg bg-secondary-fixed/30 flex items-center justify-center text-secondary">
                <BadgeCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl text-secondary font-bold">
                {formatBRL(contractStats.totalMonthlySum)}
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs text-on-surface-variant">
              <Shield className="w-4 h-4 text-secondary" />
              <span>Soma dos contratos reais</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Em Renovação / Rescisão
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
                <CalendarClock className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl text-primary font-bold">
                {contractStats.renewalCount}
              </span>
              <span className="text-xs text-on-surface-variant">contratos</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-on-surface-variant">
              <Clock className="w-4 h-4 text-primary" />
              <span>Índice IGP-M / IPCA</span>
            </div>
          </div>
        </div>

        {/* Filters & Search Toolbar */}
        <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex-1 relative">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por contrato (#CT-), inquilino, proprietário ou código #REF..."
              className="w-full bg-surface-container-low text-primary pl-10 pr-4 py-2 rounded-lg text-sm focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-secondary/30 transition-all placeholder:text-outline"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center bg-surface-container-low rounded-lg px-3 py-1.5">
              <span className="text-[11px] font-semibold text-on-surface-variant mr-1.5">
                Garantia:
              </span>
              <select
                value={guaranteeFilter}
                onChange={(e) => setGuaranteeFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-primary focus:outline-none cursor-pointer"
              >
                <option value="all">Todas as Garantias</option>
                <option value="seguro">Seguro Fiança</option>
                <option value="caucao">Caução Locatícia</option>
                <option value="capitalizacao">Título Capitalização</option>
                <option value="sem_fiador">Sem Fiador / CredPago</option>
              </select>
            </div>

            <div className="flex items-center bg-surface-container-low rounded-lg px-3 py-1.5">
              <span className="text-[11px] font-semibold text-on-surface-variant mr-1.5">
                Status:
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-primary focus:outline-none cursor-pointer"
              >
                <option value="all">Todos os Status</option>
                <option value="vigente">Vigente / Ativo</option>
                <option value="renovacao">Em Renovação</option>
                <option value="rescisao">Notificação de Rescisão</option>
                <option value="aguardando">Aguardando Vistoria</option>
              </select>
            </div>

            <div className="flex items-center bg-surface-container-low rounded-lg px-3 py-1.5">
              <span className="text-[11px] font-semibold text-on-surface-variant mr-1.5">
                Vencimento:
              </span>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-primary focus:outline-none cursor-pointer"
              >
                <option value="any">Qualquer Período</option>
                <option value="30">Próximos 30 dias</option>
                <option value="60">Próximos 60 dias</option>
                <option value="currentYear">Ano {currentYear}</option>
                <option value="nextYear">Ano {nextYear}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGuaranteeFilter('all');
                setStatusFilter('all');
                setPeriodFilter('any');
                showToast('Filtros de contratos limpos.', 'info');
              }}
              title="Limpar Filtros"
              className="p-2 text-outline hover:text-primary bg-surface-container-low rounded-lg transition-colors"
            >
              <FilterX className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Table Container */}
        <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Contrato</th>
                  <th className="py-3.5 px-4">Imóvel Vinculado</th>
                  <th className="py-3.5 px-4">Inquilino (Locatário)</th>
                  <th className="py-3.5 px-4">Proprietário (Locador)</th>
                  <th className="py-3.5 px-4">Valor Total / Mês</th>
                  <th className="py-3.5 px-4">Vigência</th>
                  <th className="py-3.5 px-4">Vistoria</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container text-sm text-on-surface">
                {filteredContracts.map(({ contract, firestoreContract }) => {
                  const isFirestorePending =
                    firestoreContract && firestoreContract.status === 'pendente';
                  const isFirestorePaid = firestoreContract && firestoreContract.status === 'pago';
                  const isClientOwner =
                    Boolean(firestoreContract && user.uid && firestoreContract.clienteId === user.uid);
                  return (
                    <tr
                      key={contract.id}
                      onClick={() => setDrawerContract(contract)}
                      className="hover:bg-surface-container-low/60 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-display text-sm text-primary font-bold">
                            #{contract.id}
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            {contract.guarantee}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <SafeImage
                            src={contract.propertyImage}
                            alt={contract.propertyTitle}
                            className="w-12 h-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs text-primary font-semibold truncate">
                              {contract.propertyTitle}
                            </span>
                            <span className="text-xs text-on-surface-variant truncate">
                              {contract.propertyLocation}
                            </span>
                            <span className="text-[11px] text-secondary font-semibold">
                              {contract.propertyRef}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-xs text-primary font-semibold">
                            {contract.tenantName}
                          </span>
                          <span className="text-xs text-on-surface-variant">{contract.tenantDoc}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-xs text-on-surface font-medium">
                            {contract.ownerName}
                          </span>
                          <span className="text-xs text-on-surface-variant">{contract.ownerPhone}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-display text-sm text-primary font-bold">
                            {formatBRL(contract.totalMonthly)}
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            {contract.breakdownNote}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-xs text-on-surface font-medium">
                            {contract.periodLabel}
                          </span>
                          <span
                            className={`text-xs ${
                              contract.remainingLabel.includes('45 dias')
                                ? 'text-error font-semibold'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {contract.remainingLabel}
                          </span>
                        </div>
                      </td>

                      <td
                        className="py-4 px-4 whitespace-nowrap"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (contract.inspectionCode) navigateTo('laudo');
                          else navigateTo('agendamento');
                        }}
                      >
                        {contract.inspectionCode ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary/10 hover:bg-secondary/20 text-secondary text-[11px] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{contract.inspectionCode}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-container hover:bg-surface-container-high text-on-surface-variant text-[11px] font-semibold">
                            <Clock className="w-3.5 h-3.5 text-error" />
                            <span>Laudo Pendente</span>
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {firestoreContract ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              isFirestorePaid
                                ? 'bg-secondary-fixed/40 text-on-secondary-fixed-variant'
                                : 'bg-surface-container-high text-on-surface'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isFirestorePaid ? 'bg-secondary' : 'bg-outline'
                              }`}
                            />
                            {isFirestorePaid ? 'Pago' : 'Pendente'}
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              contract.status === 'Vigente / Ativo'
                                ? 'bg-secondary-fixed/40 text-on-secondary-fixed-variant'
                                : contract.status === 'Em Renovação'
                                  ? 'bg-primary-fixed text-on-primary-fixed-variant'
                                  : 'bg-error-container text-on-error-container'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                contract.status === 'Vigente / Ativo'
                                  ? 'bg-secondary'
                                  : contract.status === 'Em Renovação'
                                    ? 'bg-primary'
                                    : 'bg-error'
                              }`}
                            />
                            {contract.status}
                          </span>
                        )}
                      </td>

                      <td
                        className="py-4 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5 text-left">
                          {isFirestorePending && isClientOwner && (
                            <button
                              type="button"
                              disabled={payingContratoId === firestoreContract.id}
                              onClick={() => {
                                setPayingContratoId(firestoreContract.id);
                                void payContrato(firestoreContract.id).finally(() =>
                                  setPayingContratoId(null)
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-secondary text-on-secondary hover:bg-on-secondary-container text-xs font-semibold transition-colors disabled:opacity-60"
                            >
                              {payingContratoId === firestoreContract.id
                                ? 'Pagando...'
                                : 'Pagar Fatura'}
                            </button>
                          )}
                          <div className="relative inline-block">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMenuId(openMenuId === contract.id ? null : contract.id)
                              }
                              className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-surface-container transition-colors"
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>
                            {openMenuId === contract.id && (
                              <div className="absolute right-0 mt-1 w-56 bg-surface-container-lowest rounded-lg shadow-xl border border-surface-container-high py-1 z-30 text-left text-xs font-medium text-on-surface">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDrawerContract(contract);
                                    setOpenMenuId(null);
                                  }}
                                  className="w-full px-3 py-2 hover:bg-surface-container flex items-center gap-2"
                                >
                                  <Eye className="w-4 h-4" /> Ver Detalhes
                                </button>
                                {!firestoreContract && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateContractStatus(contract.id, 'Vigente / Ativo');
                                      showToast(`Termo aditivo gerado para #${contract.id}!`);
                                      setOpenMenuId(null);
                                    }}
                                    className="w-full px-3 py-2 hover:bg-surface-container flex items-center gap-2"
                                  >
                                    <FilePlus2 className="w-4 h-4" /> Gerar Termo Aditivo
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    navigateTo(contract.inspectionCode ? 'agendamento' : 'laudo');
                                  }}
                                  className="w-full px-3 py-2 hover:bg-surface-container flex items-center gap-2 text-secondary"
                                >
                                  <RefreshCw className="w-4 h-4" />{' '}
                                  {contract.inspectionCode
                                    ? 'Agendar Vistoria de Saída'
                                    : 'Homologar Vistoria'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    navigateTo('faturas');
                                  }}
                                  className="w-full px-3 py-2 hover:bg-surface-container flex items-center gap-2"
                                >
                                  <Receipt className="w-4 h-4" /> Faturas Vinculadas
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredContracts.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center text-xs text-on-surface-variant">
                      Nenhum contrato registrado no Cloud Firestore para esta conta.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
            <span>
              Exibindo <strong>{filteredContracts.length}</strong> de{' '}
              <strong>{allDisplayContracts.length}</strong> contratos registrados
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled
                className="px-3 py-1 bg-surface-container-lowest text-outline rounded font-semibold cursor-not-allowed"
              >
                Anterior
              </button>
              <button type="button" className="px-3 py-1 bg-primary text-on-primary rounded font-semibold">
                1
              </button>
              <button
                type="button"
                onClick={() => showToast('Exibindo página 1 do exercício vigente.', 'info')}
                className="px-3 py-1 bg-surface-container-lowest hover:bg-surface-container text-primary rounded font-semibold"
              >
                2
              </button>
              <button
                type="button"
                onClick={() => showToast('Exibindo página 1 do exercício vigente.', 'info')}
                className="px-3 py-1 bg-surface-container-lowest hover:bg-surface-container text-primary rounded font-semibold"
              >
                Próxima
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Slide-Over Contract Detail Drawer */}
      {drawerContract && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setDrawerContract(null)}
            className="fixed inset-0 bg-primary/40 backdrop-blur-sm transition-opacity"
          />
          <aside className="relative z-10 h-full w-full max-w-xl bg-surface-container-lowest shadow-2xl flex flex-col">
            <div className="h-16 px-6 bg-primary-container text-on-primary flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <FileCheck2 className="w-5 h-5 text-secondary-fixed" />
                <div className="flex flex-col">
                  <span className="font-display text-base font-bold text-on-primary leading-tight">
                    #{drawerContract.id}
                  </span>
                  <span className="text-[11px] text-on-primary-container">
                    Visão Rápida e Vínculos
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerContract(null)}
                className="text-on-primary-container hover:text-on-primary p-1 rounded-lg"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
              <div className="bg-surface-container-low p-4 rounded-xl flex gap-4 items-start">
                <SafeImage
                  src={drawerContract.propertyImage}
                  alt={drawerContract.propertyTitle}
                  className="w-20 h-20 rounded-lg object-cover shrink-0"
                />
                <div className="flex flex-col">
                  <span className="text-xs text-secondary font-bold">
                    {drawerContract.propertyRef}
                  </span>
                  <span className="font-display text-base text-primary font-bold">
                    {drawerContract.propertyTitle}
                  </span>
                  <span className="text-xs text-on-surface-variant mt-0.5">
                    {drawerContract.propertyLocation}
                  </span>
                  <div className="flex items-center gap-3 mt-2 text-on-surface-variant text-xs">
                    <span className="flex items-center gap-1">
                      <BedDouble className="w-3.5 h-3.5" /> {drawerContract.propertySpecs.split('·')[0]}
                    </span>
                    <span className="flex items-center gap-1">
                      <Bath className="w-3.5 h-3.5" /> {drawerContract.propertySpecs.split('·')[1] || '2 banh.'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Maximize2 className="w-3.5 h-3.5" /> {drawerContract.propertySpecs.split('·')[2] || '145m²'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-surface-container p-4 rounded-lg flex flex-col gap-1">
                  <span className="text-[11px] text-on-surface-variant uppercase font-semibold">
                    Locatário (Inquilino)
                  </span>
                  <span className="text-sm text-primary font-bold">{drawerContract.tenantName}</span>
                  <span className="text-xs text-on-surface-variant">{drawerContract.tenantDoc}</span>
                  <span className="text-xs text-on-surface-variant">{drawerContract.tenantEmail}</span>
                </div>
                <div className="bg-surface-container p-4 rounded-lg flex flex-col gap-1">
                  <span className="text-[11px] text-on-surface-variant uppercase font-semibold">
                    Locador (Proprietário)
                  </span>
                  <span className="text-sm text-primary font-bold">{drawerContract.ownerName}</span>
                  <span className="text-xs text-on-surface-variant">{drawerContract.ownerDoc}</span>
                  <span className="text-xs text-on-surface-variant">{drawerContract.ownerEmail}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 tabular-nums">
                <span className="font-display text-base text-primary font-bold">
                  Composição Financeira &amp; Garantia
                </span>
                <div className="bg-surface-container-low rounded-xl p-4 flex flex-col gap-2 divide-y divide-surface-container">
                  <div className="flex justify-between py-1">
                    <span className="text-sm text-on-surface-variant">Aluguel Líquido</span>
                    <span className="text-sm text-primary font-bold">
                      {formatBRL(drawerContract.netRent)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-sm text-on-surface-variant">
                      Taxa Condominial Ordinária
                    </span>
                    <span className="text-sm text-on-surface font-medium">
                      {formatBRL(drawerContract.condoFee)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-sm text-on-surface-variant">Parcela IPTU Mensal</span>
                    <span className="text-sm text-on-surface font-medium">
                      {formatBRL(drawerContract.iptuFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2">
                    <span className="text-sm text-primary font-bold">Total Mensal Cobrado</span>
                    <span className="text-base text-secondary font-bold">
                      {formatBRL(drawerContract.totalMonthly)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-surface-container-low p-3 rounded-lg flex flex-col">
                    <span className="text-[11px] text-on-surface-variant">
                      Modalidade de Garantia
                    </span>
                    <span className="text-xs text-primary font-semibold mt-0.5">
                      {drawerContract.guarantee}
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      {drawerContract.policyNote}
                    </span>
                  </div>
                  <div className="bg-surface-container-low p-3 rounded-lg flex flex-col">
                    <span className="text-[11px] text-on-surface-variant">Índice de Reajuste</span>
                    <span className="text-xs text-primary font-semibold mt-0.5">
                      {drawerContract.adjustmentIndex}
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Próximo: {drawerContract.nextAdjustment}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-secondary/5 p-4 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-secondary/15 flex items-center justify-center text-secondary shrink-0">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-primary font-semibold">
                      Vistoria de Entrada Vinculada
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      {drawerContract.inspectionDate ||
                        'Aguardando homologação do laudo técnico digital'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerContract(null);
                    navigateTo('laudo');
                  }}
                  className="px-3 py-1.5 bg-surface-container-lowest text-secondary hover:bg-secondary hover:text-on-secondary rounded text-xs font-semibold transition-colors shadow-sm shrink-0"
                >
                  Ver Laudo
                </button>
              </div>

              <div className="flex flex-col gap-2 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="font-display text-base text-primary font-bold">
                    Faturas Recentes
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerContract(null);
                      navigateTo('faturas');
                    }}
                    className="text-xs text-secondary font-semibold hover:underline"
                  >
                    Histórico Completo ({tenantInvoices.length})
                  </button>
                </div>
                {tenantInvoices.length === 0 ? (
                  <div className="bg-surface-container-low p-4 rounded-lg text-center text-xs text-on-surface-variant">
                    Nenhuma fatura vinculada registrada no Cloud Firestore.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {tenantInvoices.slice(0, 3).map((inv) => {
                      const isPaid = inv.status === 'Pago';
                      return (
                        <div
                          key={inv.id}
                          className="bg-surface-container-low p-3 rounded-lg flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            {isPaid ? (
                              <CheckCircle2 className="w-4 h-4 text-secondary" />
                            ) : (
                              <Clock className="w-4 h-4 text-outline" />
                            )}
                            <div>
                              <span className="text-xs text-primary font-semibold block">
                                Ref. {inv.reference}
                              </span>
                              <span className="text-xs text-on-surface-variant">
                                Vencimento: {inv.dueDate}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span
                              className={`text-xs font-bold block ${
                                isPaid ? 'text-secondary' : 'text-primary'
                              }`}
                            >
                              {formatBRL(inv.amount)}
                            </span>
                            <span className="text-[11px] text-on-surface-variant">
                              {isPaid && inv.paidDate ? `Pago em ${inv.paidDate}` : inv.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-surface-container-low flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerContract(null)}
                className="flex-1 bg-surface-container hover:bg-surface-variant text-primary py-2.5 rounded-lg text-sm font-semibold transition-colors"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  updateContractStatus(
                    drawerContract.id,
                    drawerContract.status === 'Em Renovação' ? 'Vigente / Ativo' : 'Em Renovação'
                  );
                  showToast(`Status do contrato #${drawerContract.id} atualizado!`);
                  setDrawerContract(null);
                }}
                className="flex-1 bg-primary hover:bg-primary-container text-on-primary py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-md"
              >
                <FileText className="w-4 h-4" />
                <span>Alternar Renovação</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Novo Contrato de Locação */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-primary/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 bg-primary-container text-on-primary flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FilePlus2 className="w-6 h-6 text-secondary-fixed" />
                <div>
                  <h2 className="font-display text-base font-bold text-on-primary">
                    Novo Contrato de Locação
                  </h2>
                  <p className="text-xs text-on-primary-container">
                    Cadastro operacional com amarração a vistoria e garantia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="text-on-primary-container hover:text-on-primary p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateContract} className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">Imóvel Disponível</label>
                  <select
                    value={formProperty}
                    onChange={(e) => setFormProperty(e.target.value)}
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  >
                    {selectableProperties.map((prop) => (
                      <option key={prop.id} value={prop.id}>
                        {prop.ref} - {prop.title} ({prop.neighborhood})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">
                    Locatário / Inquilino
                  </label>
                  <input
                    type="text"
                    required
                    value={formTenant}
                    onChange={(e) => setFormTenant(e.target.value)}
                    placeholder="Nome ou CPF do inquilino cadastrado"
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30 placeholder:text-outline"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">Início da Vigência</label>
                  <input
                    type="date"
                    required
                    value={formStart}
                    onChange={(e) => setFormStart(e.target.value)}
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">
                    Término da Vigência (Prazo)
                  </label>
                  <input
                    type="date"
                    required
                    value={formEnd}
                    onChange={(e) => setFormEnd(e.target.value)}
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">Valor do Aluguel (R$)</label>
                  <input
                    type="text"
                    required
                    value={formRent}
                    onChange={(e) => setFormRent(e.target.value)}
                    placeholder="Ex: 3.500,00"
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">
                    Taxas (Condomínio + IPTU aprox.)
                  </label>
                  <input
                    type="text"
                    value={formFees}
                    onChange={(e) => setFormFees(e.target.value)}
                    placeholder="Ex: 800,00"
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">Garantia Locatícia</label>
                  <select
                    value={formGuarantee}
                    onChange={(e) =>
                      setFormGuarantee(
                        e.target.value as 'seguro' | 'caucao' | 'capitalizacao' | 'sem_fiador'
                      )
                    }
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  >
                    <option value="seguro">Seguro Fiança (Porto / Too Seguros)</option>
                    <option value="sem_fiador">Fiança Digital (CredPago / Velo)</option>
                    <option value="caucao">Caução Financeira em Conta Vinculada</option>
                    <option value="capitalizacao">Título de Capitalização</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-primary font-semibold">
                    Vistoria de Entrada Vinculada
                  </label>
                  <select
                    value={formInspection}
                    onChange={(e) => setFormInspection(e.target.value)}
                    className="bg-surface-container-low text-primary p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  >
                    <option value="">Aguardando agendamento de vistoria</option>
                    {scheduledInspections.map((insp) => (
                      <option key={insp.id} value={insp.id}>
                        {insp.reportCode} • {insp.propertyTitle} ({insp.dateLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-surface-container-low p-3.5 rounded-lg flex items-center gap-2 text-xs text-on-surface-variant">
                <Info className="w-5 h-5 text-secondary shrink-0" />
                <span>
                  A minuta gerada será enviada automaticamente para assinatura eletrônica via
                  DocuSign/Clicksign.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface-container text-primary hover:bg-surface-variant transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-semibold bg-secondary text-on-secondary hover:bg-on-secondary-container transition-colors shadow-md"
                >
                  Gerar Contrato de Locação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
