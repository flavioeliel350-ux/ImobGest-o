import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  FilterX,
  History,
  Info,
  Lock,
  LogIn,
  Mail,
  MessageSquare,
  Paperclip,
  PieChart,
  PlusCircle,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  Upload,
  UploadCloud,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FinancialInvoice, PayoutItem } from '../types/imob';
import {
  formatBRL,
  formatISODateToBR,
  formatShortMonthYear,
  getCurrentISODate,
  parseCurrencyInput,
} from '../utils/formatters';

type FinTab = 'invoices' | 'payouts' | 'audit';
type PeriodFilter = 'month' | 'last' | 'quarter' | 'custom';

interface DisplayFinancialInvoice extends FinancialInvoice {
  source: 'contrato' | 'finInvoice';
  tipoLabel?: string;
}

export const FinancialManagementScreen: React.FC = () => {
  const {
    user,
    canAccessFinancial,
    properties,
    contracts,
    ownerContratos,
    scheduledInspections,
    navigateTo,
    finInvoices,
    markFinInvoicePaid,
    payouts,
    releasePayout,
    releaseAllReadyPayouts,
    auditLog,
    addManualFinancialEntry,
    showToast,
  } = useApp();

  const ownedProperties = useMemo(
    () => (user.authenticated && user.uid ? properties.filter((p) => p.ownerId === user.uid) : []),
    [properties, user.authenticated, user.uid]
  );

  const propertyChoices = useMemo(() => {
    const list = ownedProperties.length > 0 ? ownedProperties : properties;
    return list.map((p) => `${p.title} ${p.ref}`);
  }, [ownedProperties, properties]);

  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [activeTab, setActiveTab] = useState<FinTab>('invoices');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID' | 'OVERDUE'>('ALL');
  const [sortBy, setSortBy] = useState<'due' | 'desc' | 'asc' | 'name'>('due');

  const [paymentModalInv, setPaymentModalInv] = useState<FinancialInvoice | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('Pix (Chave Instantânea / QR Code)');
  const [paymentAmount, setPaymentAmount] = useState('');

  const [payoutModalItem, setPayoutModalItem] = useState<PayoutItem | null>(null);
  const [payoutE2E, setPayoutE2E] = useState('');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualType, setManualType] = useState('Recebimento de Aluguel Avulso');
  const [manualAmount, setManualAmount] = useState('');
  const [manualProp, setManualProp] = useState(() => propertyChoices[0] || 'Lançamento Geral');

  useEffect(() => {
    if (propertyChoices.length > 0 && !propertyChoices.includes(manualProp)) {
      setManualProp(propertyChoices[0]);
    }
  }, [manualProp, propertyChoices]);

  const periodTabs = useMemo(() => {
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return [
      { id: 'month' as const, label: `Este Mês (${formatShortMonthYear(now)})` },
      { id: 'last' as const, label: formatShortMonthYear(prevMonth) },
      { id: 'quarter' as const, label: 'Trimestre Atual' },
      { id: 'custom' as const, label: 'Personalizado', icon: true as const },
    ];
  }, []);

  const combinedInvoices = useMemo<DisplayFinancialInvoice[]>(() => {
    const fromContratos: DisplayFinancialInvoice[] = ownerContratos.map((c) => {
      const isPaid = c.status === 'pago';
      const dueBr = c.vencimento ? formatISODateToBR(c.vencimento) : '-';
      const paidBr = c.pagoEmIso
        ? new Date(c.pagoEmIso).toLocaleDateString('pt-BR')
        : 'Hoje';
      const tipoLabel = c.tipo === 'compra' ? 'Compra' : 'Aluguel';
      return {
        id: c.id,
        source: 'contrato',
        tipoLabel,
        tenantName: c.clienteNome,
        tenantDoc: c.clienteDocumento || c.clienteEmail || 'Cliente Verificado',
        propertyTitle: c.imovelTitulo,
        propertyRef: c.imovelRef || '#IMV',
        neighborhood: tipoLabel,
        amount: c.valor,
        dueDate: dueBr,
        dueNote: isPaid ? `Pago em ${paidBr}` : 'A receber (5 dias)',
        status: isPaid ? 'PAID' : 'PENDING',
        paymentMethod: isPaid ? 'Pix / Transferência' : undefined,
        paidDate: isPaid ? paidBr : undefined,
      };
    });

    const fromFinInvoices: DisplayFinancialInvoice[] = finInvoices.map((inv) => ({
      ...inv,
      source: 'finInvoice',
    }));

    return [...fromContratos, ...fromFinInvoices];
  }, [ownerContratos, finInvoices]);

  const kpis = useMemo(() => {
    const paidFromContratos = ownerContratos.filter((c) => c.status === 'pago');
    const pendingFromContratos = ownerContratos.filter((c) => c.status === 'pendente');

    const paidFromLegacy = finInvoices.filter((f) => f.status === 'PAID');
    const pendingFromLegacy = finInvoices.filter((f) => f.status === 'PENDING');
    const overdueList = finInvoices.filter((f) => f.status === 'OVERDUE');

    const paidTotal =
      paidFromContratos.reduce((acc, c) => acc + c.valor, 0) +
      paidFromLegacy.reduce((acc, f) => acc + f.amount, 0);
    const pendingTotal =
      pendingFromContratos.reduce((acc, c) => acc + c.valor, 0) +
      pendingFromLegacy.reduce((acc, f) => acc + f.amount, 0);
    const overdueTotal = overdueList.reduce((acc, f) => acc + f.amount, 0);

    const hasAnyRealInvoice = ownerContratos.length > 0 || finInvoices.length > 0;
    const contractsMonthlySum = contracts.reduce((acc, c) => acc + (c.totalMonthly || 0), 0);

    const totalBilled = hasAnyRealInvoice
      ? paidTotal + pendingTotal + overdueTotal
      : contractsMonthlySum;

    const readyPayouts = payouts.filter((p) => p.status === 'Liberado');
    const pendingPayoutsList = payouts.filter((p) => p.status !== 'Realizado');
    const donePayoutsList = payouts.filter((p) => p.status === 'Realizado');

    const pendingPayoutSum = pendingPayoutsList.reduce((acc, p) => acc + p.netAmount, 0);
    const donePayoutSum = donePayoutsList.reduce((acc, p) => acc + p.netAmount, 0);
    const admRevenue =
      payouts.length > 0
        ? payouts.reduce((acc, p) => acc + (p.feeAmount || 0), 0)
        : Math.round(totalBilled * 0.1);

    return {
      totalBilled,
      paidTotal,
      paidCount: paidFromContratos.length + paidFromLegacy.length,
      pendingTotal: hasAnyRealInvoice ? pendingTotal : contractsMonthlySum,
      pendingCount: pendingFromContratos.length + pendingFromLegacy.length,
      overdueTotal,
      overdueCount: overdueList.length,
      readyPayoutsCount: readyPayouts.length,
      pendingPayoutCount: pendingPayoutsList.length,
      donePayoutCount: donePayoutsList.length,
      pendingPayoutSum,
      donePayoutSum,
      admRevenue,
      totalContractsCount: ownerContratos.length + contracts.length,
    };
  }, [ownerContratos, contracts, finInvoices, payouts]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = combinedInvoices.filter((inv) => {
      const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;
      const matchesQ =
        !q ||
        `${inv.id} ${inv.tenantName} ${inv.propertyTitle} ${inv.propertyRef} ${inv.neighborhood}`
          .toLowerCase()
          .includes(q);
      return matchesStatus && matchesQ;
    });

    const sorted = [...list];
    if (sortBy === 'desc') sorted.sort((a, b) => b.amount - a.amount);
    else if (sortBy === 'asc') sorted.sort((a, b) => a.amount - b.amount);
    else if (sortBy === 'name') sorted.sort((a, b) => a.tenantName.localeCompare(b.tenantName));
    return sorted;
  }, [combinedInvoices, searchQuery, statusFilter, sortBy]);

  const featuredInvoice = finInvoices.find((f) => f.status !== 'PAID') || finInvoices[0];
  const latestContract = contracts[0];
  const latestOwnerContrato = ownerContratos[0];
  const latestInspection = scheduledInspections[0];

  const openPaymentModal = (inv: FinancialInvoice) => {
    setPaymentModalInv(inv);
    setPaymentAmount(inv.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 }));
  };

  const handleConfirmPayment = () => {
    if (!paymentModalInv) return;
    markFinInvoicePaid(paymentModalInv.id, paymentMethod);
    setPaymentModalInv(null);
  };

  const handleConfirmPayout = () => {
    if (!payoutModalItem) return;
    releasePayout(payoutModalItem.id);
    setPayoutModalItem(null);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseCurrencyInput(manualAmount);
    if (val <= 0) {
      showToast('Informe um valor válido maior que R$ 0,00.', 'error');
      return;
    }
    addManualFinancialEntry({
      type: manualType,
      amount: val,
      propertyTitle: manualProp,
    });
    setManualAmount('');
    setManualModalOpen(false);
  };

  if (!canAccessFinancial) {
    return (
      <div className="flex flex-col w-full">
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-12">
          <div className="max-w-2xl mx-auto bg-surface-container-lowest rounded-2xl shadow-md border border-surface-container-high p-8 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-xl font-bold text-primary">
                Módulo Financeiro Exclusivo para Proprietários e Empresas
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                O painel financeiro e de repasses está disponível apenas para contas{' '}
                <strong>Pessoa Jurídica (PJ)</strong> ou para usuários que possuem{' '}
                <strong>imóveis próprios</strong> cadastrados no catálogo.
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
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigateTo('cadastro-imovel')}
                  className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:opacity-95 transition-opacity shadow-sm flex items-center gap-2"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Cadastrar Meu Imóvel</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('inicio')}
                  className="px-5 py-2.5 rounded-lg bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors"
                >
                  Voltar ao Catálogo
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full">
      {/* Top Command Context Bar */}
      <section className="w-full bg-primary-container text-on-primary px-6 py-6 shadow-sm">
        <div className="max-w-[1600px] mx-auto flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary text-[11px] uppercase tracking-wider font-semibold">
                <Wallet className="w-3.5 h-3.5" /> Módulo Contábil &amp; Repasses
              </span>
              <span className="text-on-primary-container text-xs font-medium">
                • Lei do Inquilinato (Lei nº 8.245/91)
              </span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl text-on-primary tracking-tight font-bold">
              Gestão Financeira e Repasses Operacionais
            </h1>
            <p className="text-sm text-on-primary-container max-w-4xl">
              Controle de recebíveis, baixa de faturas de locação, liquidação de repasses a
              proprietários e conciliação bancária unificada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
            <div className="flex items-center bg-primary rounded-lg p-1 overflow-x-auto">
              {periodTabs.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPeriod(p.id);
                    showToast(`Período atualizado para ${p.label}.`, 'info');
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    period === p.id
                      ? 'bg-surface-container-lowest text-primary'
                      : 'text-on-primary-container hover:text-on-primary'
                  }`}
                >
                  {'icon' in p && p.icon && <Calendar className="w-3.5 h-3.5" />}
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => showToast('Relatório contábil gerado com sucesso.')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-tertiary-container text-on-primary text-xs font-semibold transition-colors shadow-sm whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" /> Exportar Relatório
            </button>

            <button
              type="button"
              onClick={() => setManualModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary hover:bg-on-secondary-container text-on-secondary text-xs font-semibold transition-all shadow-md whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-4 h-4" /> Nova Entrada Manual
            </button>
          </div>
        </div>
      </section>

      {/* Main Operational Canvas */}
      <div className="w-full max-w-[1600px] mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Financial Metric Bento Grid (7 KPIs) */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4 tabular-nums">
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                Total Faturado
              </span>
              <Receipt className="w-5 h-5 text-primary-container" />
            </div>
            <div className="font-display text-lg text-primary font-bold">
              {formatBRL(kpis.totalBilled)}
            </div>
            <div className="flex items-center gap-1 mt-1 text-secondary text-xs font-semibold">
              <TrendingUp className="w-3.5 h-3.5" /> {kpis.totalContractsCount} contrato(s) ativo(s)
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                Recebido / Pago
              </span>
              <CheckCircle2 className="w-5 h-5 text-secondary" />
            </div>
            <div className="font-display text-lg text-secondary font-bold">
              {formatBRL(kpis.paidTotal)}
            </div>
            <div className="text-on-surface-variant text-xs mt-1">
              <strong className="text-on-surface font-semibold">{kpis.paidCount}</strong> pagamento(s)
              recebido(s)
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                A Receber / Pendente
              </span>
              <Clock className="w-5 h-5 text-on-tertiary-fixed-variant" />
            </div>
            <div className="font-display text-lg text-tertiary-container font-bold">
              {formatBRL(kpis.pendingTotal)}
            </div>
            <div className="text-on-surface-variant text-xs mt-1">
              <strong className="text-on-surface font-semibold">{kpis.pendingCount}</strong> fatura(s)
              pendente(s)
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                Inadimplência
              </span>
              <AlertTriangle className="w-5 h-5 text-error" />
            </div>
            <div className="font-display text-lg text-error font-bold">
              {formatBRL(kpis.overdueTotal)}
            </div>
            <div className="text-error text-xs mt-1 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-error" /> {kpis.overdueCount} faturas em
              cobrança
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                Repasses Pendentes
              </span>
              <Clock className="w-5 h-5 text-on-secondary-container" />
            </div>
            <div className="font-display text-lg text-on-secondary-container font-bold">
              {formatBRL(kpis.pendingPayoutSum)}
            </div>
            <div className="text-on-surface-variant text-xs mt-1">
              <strong className="text-on-surface font-semibold">
                {kpis.pendingPayoutCount}
              </strong>{' '}
              repasses para liberar
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                Repasses Efetuados
              </span>
              <Wallet className="w-5 h-5 text-primary" />
            </div>
            <div className="font-display text-lg text-primary font-bold">
              {formatBRL(kpis.donePayoutSum)}
            </div>
            <div className="text-on-surface-variant text-xs mt-1">
              {kpis.donePayoutCount} liquidados (Taxa 10%)
            </div>
          </div>

          <div className="bg-primary-container text-on-primary p-4 rounded-xl shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-on-primary-container mb-1">
              <span className="text-[11px] uppercase tracking-wider font-semibold">
                Receita Adm Líquida
              </span>
              <PieChart className="w-5 h-5 text-secondary-fixed" />
            </div>
            <div className="font-display text-lg text-secondary-fixed font-bold">
              {formatBRL(kpis.admRevenue)}
            </div>
            <div className="text-on-primary-container text-xs mt-1">Base 10% sobre contratos</div>
          </div>
        </section>

        {/* Operational Banner / Contract Quick Sync Insight */}
        <div className="bg-surface-container-low rounded-xl p-4 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-sm text-on-surface font-bold">
                  {latestOwnerContrato
                    ? `Contrato Ativo • ${latestOwnerContrato.imovelTitulo} ${latestOwnerContrato.imovelRef || ''}`
                    : latestContract
                      ? `Vínculo Contratual Ativo • ${latestContract.propertyTitle} ${latestContract.propertyRef}`
                      : 'Consolidado Financeiro em Tempo Real (Cloud Firestore)'}
                </span>
                {latestInspection && (
                  <button
                    type="button"
                    onClick={() => navigateTo('laudo', { inspectionId: latestInspection.id })}
                    className="px-2.5 py-0.5 rounded bg-surface-container-highest hover:bg-secondary-container hover:text-on-secondary-container text-on-surface text-xs font-semibold transition-colors"
                  >
                    Laudo {latestInspection.reportCode}
                  </button>
                )}
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {latestOwnerContrato
                  ? `Cliente ${latestOwnerContrato.clienteNome} • Valor ${formatBRL(latestOwnerContrato.valor)} • Status: ${latestOwnerContrato.status === 'pago' ? 'Pago' : 'Pendente'}.`
                  : latestContract
                    ? `Locatário ${latestContract.tenantName} • Total mensal ${formatBRL(latestContract.totalMonthly)} com rastreamento direto do Cloud Firestore.`
                    : 'Nenhum contrato ou fatura registrada no Cloud Firestore até o momento. Os totais exibem R$ 0,00.'}
              </p>
            </div>
          </div>

          {featuredInvoice && featuredInvoice.status !== 'PAID' && (
            <button
              type="button"
              onClick={() => openPaymentModal(featuredInvoice)}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-tertiary-container text-on-primary text-xs font-semibold transition-all shadow-sm shrink-0"
            >
              Baixar Fatura #{featuredInvoice.id}
            </button>
          )}
        </div>

        {/* Main Navigation Tabs */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className={`flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all shadow-sm whitespace-nowrap shrink-0 ${
                activeTab === 'invoices'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Faturas e Recebimentos</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest text-primary text-[11px] font-bold tabular-nums">
                {combinedInvoices.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('payouts')}
              className={`flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all shadow-sm whitespace-nowrap shrink-0 ${
                activeTab === 'payouts'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container'
              }`}
            >
              <Send className="w-4 h-4" />
              <span>Repasses aos Proprietários</span>
              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold tabular-nums">
                {kpis.pendingPayoutCount} pendentes
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all shadow-sm whitespace-nowrap shrink-0 ${
                activeTab === 'audit'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Histórico &amp; Trilha de Auditoria</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-[11px] font-bold tabular-nums">
                {auditLog.length} registros
              </span>
            </button>
          </div>

          {/* ==================== TAB 1: FATURAS ==================== */}
          {activeTab === 'invoices' && (
            <div className="flex flex-col gap-4">
              <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col xl:flex-row items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-2/3">
                  <div className="relative w-full sm:w-80">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por código, inquilino ou imóvel..."
                      className="w-full pl-9 pr-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface placeholder:text-on-surface-variant focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-secondary"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                    {(
                      [
                        { id: 'ALL', label: `Todas (${combinedInvoices.length})` },
                        { id: 'PENDING', label: `Pendentes (${kpis.pendingCount})` },
                        { id: 'PAID', label: `Pagas (${kpis.paidCount})` },
                        { id: 'OVERDUE', label: `Atrasadas (${kpis.overdueCount})` },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStatusFilter(st.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          statusFilter === st.id
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low hover:bg-surface-container text-on-surface'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full xl:w-auto justify-end">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="px-3 py-2 bg-surface-container-low text-on-surface rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-secondary"
                  >
                    <option value="due">Ordenar por: Vencimento Mais Próximo</option>
                    <option value="desc">Maior Valor</option>
                    <option value="asc">Menor Valor</option>
                    <option value="name">Nome do Inquilino</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('ALL');
                      setSortBy('due');
                      showToast('Filtros redefinidos.', 'info');
                    }}
                    title="Limpar Filtros"
                    className="p-2 text-on-surface-variant hover:text-on-surface bg-surface-container-low rounded-lg"
                  >
                    <FilterX className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left tabular-nums">
                    <thead className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4">Código</th>
                        <th className="py-3.5 px-4">Inquilino (Locatário)</th>
                        <th className="py-3.5 px-4">Imóvel Vinculado</th>
                        <th className="py-3.5 px-4 text-right">Valor Total</th>
                        <th className="py-3.5 px-4">Vencimento</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-right">Ações Operacionais</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container text-sm text-on-surface">
                      {filteredInvoices.map((inv) => {
                        const isOverdue = inv.status === 'OVERDUE';
                        const isPaid = inv.status === 'PAID';
                        return (
                          <tr
                            key={inv.id}
                            className="hover:bg-surface-container-low/60 transition-colors"
                          >
                            <td className="py-4 px-4 font-semibold text-primary">#{inv.id}</td>
                            <td className="py-4 px-4">
                              <div className="font-semibold text-on-surface">{inv.tenantName}</div>
                              <div className="text-xs text-on-surface-variant font-mono">
                                {inv.tenantDoc}
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-semibold text-on-surface">
                                {inv.propertyTitle}
                              </div>
                              <div className="text-xs text-on-surface-variant">
                                Cód. Imóvel {inv.propertyRef} • {inv.neighborhood}
                              </div>
                            </td>
                            <td
                              className={`py-4 px-4 text-right font-bold ${
                                isOverdue ? 'text-error' : 'text-primary'
                              }`}
                            >
                              {formatBRL(inv.amount)}
                            </td>
                            <td className="py-4 px-4">
                              <span
                                className={`font-semibold ${
                                  isOverdue
                                    ? 'text-error'
                                    : isPaid
                                      ? 'text-on-surface-variant font-normal'
                                      : 'text-on-surface'
                                }`}
                              >
                                {inv.dueDate}
                              </span>
                              <div
                                className={`text-xs font-medium ${
                                  isOverdue
                                    ? 'text-error'
                                    : isPaid
                                      ? 'text-secondary'
                                      : inv.dueNote === 'Vence hoje'
                                        ? 'text-secondary'
                                        : 'text-on-surface-variant'
                                }`}
                              >
                                {inv.dueNote}
                              </div>
                            </td>
                            <td className="py-4 px-4 text-center">
                              {isPaid ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Pago
                                </span>
                              ) : isOverdue ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold">
                                  <AlertTriangle className="w-3.5 h-3.5" /> Atrasado
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface text-[11px] font-semibold">
                                  <Clock className="w-3.5 h-3.5 text-outline" /> Pendente
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 text-right">
                              {isPaid ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      showToast(`Recibo de quitação (#${inv.id}) emitido em PDF.`)
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-surface-container text-on-surface hover:bg-surface-container-high text-xs font-semibold transition-all inline-flex items-center gap-1"
                                  >
                                    <Receipt className="w-3.5 h-3.5" /> Recibo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      showToast(`Visualizando detalhes da fatura #${inv.id}`, 'info')
                                    }
                                    className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                                    title="Ver Detalhes"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : inv.source === 'contrato' ? (
                                <span className="text-xs text-on-surface-variant font-medium">
                                  Aguardando cliente
                                </span>
                              ) : (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(inv)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-sm inline-flex items-center gap-1 ${
                                      isOverdue
                                        ? 'bg-error hover:bg-on-error-container text-on-error'
                                        : 'bg-secondary hover:bg-on-secondary-container text-on-secondary'
                                    }`}
                                  >
                                    <BadgeCheck className="w-3.5 h-3.5" />{' '}
                                    {isOverdue ? 'Cobrar & Baixar' : 'Registrar Baixa'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      showToast(
                                        isOverdue
                                          ? `Cobrança WhatsApp enviada para ${inv.tenantName} com juros atualizados!`
                                          : `Segunda via reenviada para ${inv.tenantName}.`
                                      )
                                    }
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      isOverdue
                                        ? 'text-error hover:bg-error-container'
                                        : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                                    }`}
                                    title={isOverdue ? 'Disparar Cobrança Instantânea' : 'Enviar 2ª Via'}
                                  >
                                    {isOverdue ? (
                                      <MessageSquare className="w-4 h-4" />
                                    ) : (
                                      <Mail className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredInvoices.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-8 px-4 text-center text-xs text-on-surface-variant">
                            Nenhuma fatura encontrada no Cloud Firestore para os filtros atuais.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 py-3 bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
                  <span>
                    Exibindo <strong>{filteredInvoices.length}</strong> de{' '}
                    <strong>{combinedInvoices.length}</strong> faturas registradas no exercício atual
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled
                      className="px-2.5 py-1 rounded bg-surface-container-lowest text-on-surface font-semibold opacity-50"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded bg-primary text-on-primary font-semibold"
                    >
                      1
                    </button>
                    <button
                      type="button"
                      onClick={() => showToast('Página 1 exibida.', 'info')}
                      className="px-2.5 py-1 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container font-semibold"
                    >
                      2
                    </button>
                    <button
                      type="button"
                      onClick={() => showToast('Página 1 exibida.', 'info')}
                      className="px-2.5 py-1 rounded bg-surface-container-lowest text-on-surface hover:bg-surface-container font-semibold"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: REPASSES ==================== */}
          {activeTab === 'payouts' && (
            <div className="flex flex-col gap-4">
              <div className="bg-secondary-container text-on-secondary-container p-4 rounded-xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Wallet className="w-7 h-7 text-secondary shrink-0" />
                  <div>
                    <div className="font-display text-base font-bold">
                      {kpis.readyPayoutsCount} Repasse(s) Liberado(s) para Liquidação Imediata
                    </div>
                    <p className="text-xs">
                      Os aluguéis correspondentes já foram compensados na conta da imobiliária.
                      Total líquido pendente: <strong className="tabular-nums">{formatBRL(kpis.pendingPayoutSum)}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={releaseAllReadyPayouts}
                  className="px-4 py-2 rounded-lg bg-secondary text-on-secondary hover:bg-on-secondary-container text-xs font-semibold transition-all shadow-md flex items-center gap-1.5 shrink-0"
                >
                  <CheckCheck className="w-4 h-4" /> Liquidar Todos em Lote
                </button>
              </div>

              <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left tabular-nums">
                    <thead className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4">Cód. Repasse</th>
                        <th className="py-3.5 px-4">Proprietário Favorecido</th>
                        <th className="py-3.5 px-4">Imóvel &amp; Fatura Origem</th>
                        <th className="py-3.5 px-4 text-right">Aluguel Bruto</th>
                        <th className="py-3.5 px-4 text-right">Taxa Adm / Retenções</th>
                        <th className="py-3.5 px-4 text-right">Repasse Líquido</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container text-sm text-on-surface">
                      {payouts.map((p) => {
                        const isDone = p.status === 'Realizado';
                        const isReady = p.status === 'Liberado';
                        return (
                          <tr
                            key={p.id}
                            className="hover:bg-surface-container-low/60 transition-colors"
                          >
                            <td className="py-4 px-4 font-semibold text-primary">#{p.id}</td>
                            <td className="py-4 px-4">
                              <div className="font-semibold text-on-surface">{p.ownerName}</div>
                              <div className="text-xs text-on-surface-variant">{p.bankShort}</div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-semibold text-on-surface">{p.propertyTitle}</div>
                              <div
                                className={`text-xs ${
                                  isReady ? 'text-secondary font-medium' : 'text-on-surface-variant'
                                }`}
                              >
                                {p.invoiceOrigin}
                              </div>
                            </td>
                            <td className="py-4 px-4 text-right font-medium">
                              {formatBRL(p.grossAmount)}
                            </td>
                            <td className="py-4 px-4 text-right text-error font-medium">
                              - {formatBRL(p.feeAmount)} (10%)
                            </td>
                            <td
                              className={`py-4 px-4 text-right font-bold text-base ${
                                isDone ? 'text-on-surface' : 'text-secondary'
                              }`}
                            >
                              {formatBRL(p.netAmount)}
                            </td>
                            <td className="py-4 px-4 text-center">
                              {isDone ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold">
                                  <Check className="w-3.5 h-3.5" /> Realizado {p.paidDate || 'Hoje'}
                                </span>
                              ) : isReady ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                                  <BadgeCheck className="w-3.5 h-3.5" /> Liberado
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface text-[11px] font-semibold">
                                  <Clock className="w-3.5 h-3.5 text-outline" /> {p.status}
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 text-right">
                              {isDone ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    showToast(`Comprovante bancário do repasse #${p.id} aberto.`)
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-surface-container text-on-surface hover:bg-surface-container-high text-xs font-semibold transition-all inline-flex items-center gap-1"
                                >
                                  <FileCheck2 className="w-3.5 h-3.5" /> Comprovante
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPayoutModalItem(p)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-sm ${
                                    isReady
                                      ? 'bg-secondary hover:bg-on-secondary-container text-on-secondary'
                                      : 'bg-primary hover:bg-tertiary-container text-on-primary'
                                  }`}
                                >
                                  {isReady ? 'Transferir Pix' : 'Executar Repasse'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {payouts.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-8 px-4 text-center text-xs text-on-surface-variant">
                            Nenhum repasse registrado no Cloud Firestore até o momento.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: AUDITORIA ==================== */}
          {activeTab === 'audit' && (
            <div className="flex flex-col gap-4">
              <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BadgeCheck className="w-6 h-6 text-primary shrink-0" />
                  <div>
                    <div className="font-display text-sm font-bold text-primary">
                      Livro Diário de Auditoria Imutável
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Todos os lançamentos, estornos e baixas manuais gravados com endereço IP e
                      credencial do operador responsável.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    showToast('Exportando log contábil criptografado em formato OFX / XLS...')
                  }
                  className="px-3.5 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Exportar OFX / Conciliação
                </button>
              </div>

              <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left tabular-nums">
                    <thead className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4">Data / Horário</th>
                        <th className="py-3.5 px-4">Operador Financeiro</th>
                        <th className="py-3.5 px-4">Tipo de Operação</th>
                        <th className="py-3.5 px-4">Documento / Referência</th>
                        <th className="py-3.5 px-4 text-right">Valor Registrado</th>
                        <th className="py-3.5 px-4 text-center">Status Conciliação</th>
                        <th className="py-3.5 px-4 text-right">Anexo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container text-sm text-on-surface">
                      {auditLog.map((entry) => (
                        <tr
                          key={entry.id}
                          className="hover:bg-surface-container-low/60 transition-colors"
                        >
                          <td className="py-4 px-4 font-mono text-xs">{entry.timestamp}</td>
                          <td className="py-4 px-4">
                            <div className="font-semibold">{entry.operatorName}</div>
                            <div className="text-xs text-on-surface-variant">
                              {entry.operatorEmail}
                            </div>
                          </td>
                          <td className="py-4 px-4 font-semibold text-secondary">
                            {entry.operationType}
                          </td>
                          <td className="py-4 px-4">
                            <div>{entry.documentRef}</div>
                            <div className="text-xs text-on-surface-variant">{entry.authCode}</div>
                          </td>
                          <td className="py-4 px-4 text-right font-bold">
                            {formatBRL(entry.amount)}
                          </td>
                          <td className="py-4 px-4 text-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                              <Check className="w-3 h-3" /> {entry.status}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right">
                            {entry.attachmentLabel !== '-' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  showToast(`Download do comprovante (${entry.attachmentLabel}) iniciado.`)
                                }
                                className="text-primary hover:text-secondary text-xs inline-flex items-center gap-1 font-semibold"
                              >
                                <Paperclip className="w-3.5 h-3.5" /> {entry.attachmentLabel}
                              </button>
                            ) : (
                              <span className="text-xs text-on-surface-variant italic">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {auditLog.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-8 px-4 text-center text-xs text-on-surface-variant">
                            Nenhum lançamento registrado na trilha de auditoria do Cloud Firestore.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: REGISTRO DE BAIXA / PAGAMENTO DE FATURA */}
      {paymentModalInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-container/60 backdrop-blur-sm p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col">
            <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BadgeCheck className="w-6 h-6 text-secondary-fixed" />
                <div>
                  <h2 className="font-display text-base font-bold text-on-primary">
                    Registrar Baixa de Pagamento de Fatura
                  </h2>
                  <p className="text-xs text-on-primary-container">Fatura #{paymentModalInv.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalInv(null)}
                className="text-on-primary-container hover:text-on-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4 overflow-y-auto max-h-[78vh]">
              <div className="bg-surface-container-low p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 tabular-nums">
                <div>
                  <span className="text-[11px] text-on-surface-variant uppercase font-semibold">
                    Inquilino &amp; Imóvel
                  </span>
                  <div className="font-semibold text-primary">{paymentModalInv.tenantName}</div>
                  <div className="text-xs text-on-surface-variant">
                    {paymentModalInv.propertyTitle} {paymentModalInv.propertyRef}
                  </div>
                </div>
                <div className="sm:text-right">
                  <span className="text-[11px] text-on-surface-variant uppercase font-semibold">
                    Valor em Aberto
                  </span>
                  <div className="font-display text-base font-bold text-primary">
                    {formatBRL(paymentModalInv.amount)}
                  </div>
                  <div className="text-xs text-secondary font-medium">
                    Vencimento: {paymentModalInv.dueDate}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">
                    Valor Efetivamente Recebido (R$)
                  </label>
                  <input
                    type="text"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface font-bold focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">
                    Data da Compensação Bancária
                  </label>
                  <input
                    type="date"
                    defaultValue={getCurrentISODate()}
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">Forma de Pagamento</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary focus:outline-none"
                  >
                    <option>Pix (Chave Instantânea / QR Code)</option>
                    <option>Boleto Bancário Registrado</option>
                    <option>Transferência TED / DOC</option>
                    <option>Cartão de Crédito</option>
                    <option>Dinheiro em Espécie (Caixa Físico)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">
                    Multa / Juros ou Desconto (R$)
                  </label>
                  <input
                    type="text"
                    defaultValue={
                      paymentModalInv.interest
                        ? `R$ ${paymentModalInv.interest.toFixed(2).replace('.', ',')}`
                        : 'R$ 0,00'
                    }
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary focus:outline-none"
                  />
                </div>
              </div>

              <div
                onClick={() => showToast('Comprovante anexado ao registro de baixa.', 'info')}
                className="p-4 rounded-lg bg-surface-container-low flex flex-col items-center justify-center text-center cursor-pointer hover:bg-surface-container transition-colors group border border-dashed border-outline-variant"
              >
                <UploadCloud className="w-7 h-7 text-outline group-hover:text-secondary transition-colors" />
                <span className="text-xs text-on-surface font-semibold mt-1">
                  Clique para anexar PDF, JPG ou PNG do comprovante
                </span>
                <span className="text-[11px] text-on-surface-variant">Tamanho máximo: 10MB</span>
              </div>

              <div className="bg-secondary-container/40 p-3.5 rounded-lg flex items-start gap-2.5 text-on-secondary-container">
                <Info className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  <strong>Impacto Operacional Imediato:</strong> Ao confirmar esta baixa, a fatura é
                  marcada como quitada, gerando o recibo do locatário e desbloqueando a ordem de
                  repasse contábil para o proprietário com dedução da taxa de administração (10%).
                </p>
              </div>
            </div>

            <div className="bg-surface-container px-6 py-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPaymentModalInv(null)}
                className="px-4 py-2 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container-high text-xs font-semibold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                className="px-5 py-2 rounded-lg bg-secondary hover:bg-on-secondary-container text-on-secondary text-xs font-semibold transition-all shadow-md flex items-center gap-1.5"
              >
                <BadgeCheck className="w-4 h-4" /> Confirmar Baixa do Pagamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXECUTAR REPASSE AO PROPRIETÁRIO */}
      {payoutModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-container/60 backdrop-blur-sm p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col">
            <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Wallet className="w-6 h-6 text-secondary-fixed" />
                <div>
                  <h2 className="font-display text-base font-bold text-on-primary">
                    Executar Liquidação de Repasse
                  </h2>
                  <p className="text-xs text-on-primary-container">
                    Ordem de Repasse #{payoutModalItem.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayoutModalItem(null)}
                className="text-on-primary-container hover:text-on-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4 tabular-nums">
              <div className="bg-surface-container-low p-4 rounded-lg flex flex-col gap-2">
                <div className="flex justify-between items-center text-sm text-on-surface">
                  <span>Aluguel Bruto Compensado:</span>
                  <span className="font-semibold">{formatBRL(payoutModalItem.grossAmount)}</span>
                </div>
                <div className="flex justify-between items-center text-sm text-error">
                  <span>(-) Taxa de Administração Imobiliária (10%):</span>
                  <span className="font-semibold">- {formatBRL(payoutModalItem.feeAmount)}</span>
                </div>
                <div className="pt-2 border-t border-surface-container-high flex justify-between items-center font-display text-base font-bold text-secondary">
                  <span>Valor Líquido a Transferir:</span>
                  <span>{formatBRL(payoutModalItem.netAmount)}</span>
                </div>
              </div>

              <div className="bg-surface-container-lowest p-4 rounded-lg border border-surface-container-high flex flex-col gap-1">
                <span className="text-[11px] text-on-surface-variant uppercase font-semibold">
                  Dados Bancários do Favorecido
                </span>
                <div className="font-semibold text-primary text-base">
                  {payoutModalItem.ownerName}
                </div>
                <div className="font-mono text-xs text-on-surface-variant">
                  {payoutModalItem.bankDetails}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">
                    Código de Autenticação Bancária (ID E2E)
                  </label>
                  <input
                    type="text"
                    value={payoutE2E}
                    onChange={(e) => setPayoutE2E(e.target.value)}
                    placeholder="Código E2E da transferência"
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm font-mono text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">
                    Data da Efetivação
                  </label>
                  <input
                    type="date"
                    defaultValue={getCurrentISODate()}
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary focus:outline-none"
                  />
                </div>
              </div>

              <div
                onClick={() => showToast('Comprovante bancário anexado.', 'info')}
                className="p-4 rounded-lg bg-surface-container-low flex flex-col items-center justify-center text-center cursor-pointer hover:bg-surface-container transition-colors border border-dashed border-outline-variant"
              >
                <Upload className="w-6 h-6 text-outline" />
                <span className="text-xs text-on-surface font-semibold mt-1">
                  Clique para anexar o comprovante bancário (TED / Pix)
                </span>
              </div>
            </div>

            <div className="bg-surface-container px-6 py-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPayoutModalItem(null)}
                className="px-4 py-2 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container-high text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmPayout}
                className="px-5 py-2 rounded-lg bg-secondary hover:bg-on-secondary-container text-on-secondary text-xs font-semibold shadow-md flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Confirmar Repasse Realizado
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOVA ENTRADA MANUAL */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-container/60 backdrop-blur-sm p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-xl overflow-hidden flex flex-col">
            <div className="bg-primary text-on-primary px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FilePlus2 className="w-5 h-5 text-secondary-fixed" />
                <h2 className="font-display text-base font-bold">Lançamento Financeiro Manual</h2>
              </div>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="text-on-primary-container hover:text-on-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-on-surface font-semibold">Tipo de Entrada</label>
                <select
                  value={manualType}
                  onChange={(e) => setManualType(e.target.value)}
                  className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                >
                  <option>Recebimento de Aluguel Avulso</option>
                  <option>Multa por Atraso / Rescisão</option>
                  <option>Reembolso de Taxa de Condomínio / IPTU</option>
                  <option>Serviço de Manutenção Repassado</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">Valor (R$)</label>
                  <input
                    type="text"
                    required
                    value={manualAmount}
                    onChange={(e) => setManualAmount(e.target.value)}
                    placeholder="0,00"
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-on-surface font-semibold">Data</label>
                  <input
                    type="date"
                    defaultValue={getCurrentISODate()}
                    className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-on-surface font-semibold">Imóvel Referente</label>
                <select
                  value={manualProp}
                  onChange={(e) => setManualProp(e.target.value)}
                  className="px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
                >
                  {propertyChoices.map((choice) => (
                    <option key={choice} value={choice}>
                      {choice}
                    </option>
                  ))}
                  <option value="Lançamento Geral">Lançamento Geral</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-surface-container text-on-surface hover:bg-surface-container-high text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-secondary hover:bg-on-secondary-container text-on-secondary text-xs font-semibold"
                >
                  Gravar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
