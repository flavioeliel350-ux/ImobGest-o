import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Filter,
  History,
  Info,
  LayoutDashboard,
  QrCode,
  Receipt,
  Upload,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatBRL, formatISODateToBR, getCurrentYear } from '../utils/formatters';

interface UnifiedClientInvoice {
  id: string;
  source: 'contrato' | 'tenantInvoice';
  reference: string;
  subtitle?: string;
  dueDate: string;
  amount: number;
  netRent: number;
  condoFee: number;
  iptuFee: number;
  method: string;
  statusLabel: 'Pendente' | 'Pago';
  isPaid: boolean;
  paidDate?: string;
  pixCode: string;
  ownerName?: string;
}

export const MyInvoicesScreen: React.FC = () => {
  const {
    navigateTo,
    user,
    contracts,
    clientContratos,
    tenantInvoices,
    canAccessFinancial,
    payTenantInvoice,
    payContrato,
    showToast,
  } = useApp();

  const [filterMode, setFilterMode] = useState<'ALL' | 'OPEN' | 'PAID'>('ALL');
  const [modalInvoice, setModalInvoice] = useState<UnifiedClientInvoice | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);

  const unifiedInvoices = useMemo<UnifiedClientInvoice[]>(() => {
    const fromContratos: UnifiedClientInvoice[] = clientContratos.map((c) => {
      const isPaid = c.status === 'pago';
      const paidDate = c.pagoEmIso
        ? new Date(c.pagoEmIso).toLocaleDateString('pt-BR')
        : undefined;
      const tipoLabel = c.tipo === 'compra' ? 'Compra' : 'Aluguel';
      return {
        id: c.id,
        source: 'contrato',
        reference: `${c.imovelTitulo} (${tipoLabel})`,
        subtitle: c.imovelRef ? `${c.imovelRef} • #${c.id}` : `#${c.id}`,
        dueDate: c.vencimento ? formatISODateToBR(c.vencimento) : '-',
        amount: c.valor,
        netRent: c.valor,
        condoFee: 0,
        iptuFee: 0,
        method: 'Pix / Transferência',
        statusLabel: isPaid ? 'Pago' : 'Pendente',
        isPaid,
        paidDate,
        pixCode: `00020126360014br.gov.bcb.pix0114imobgestao.pay5204000053039865802BR5910IMOBGESTAO6009SAO PAULO62070503${c.id.slice(0, 8)}`,
        ownerName: c.proprietarioNome || 'Proprietário',
      };
    });

    const fromLegacy: UnifiedClientInvoice[] = tenantInvoices.map((inv) => {
      const isPaid = inv.status === 'Pago';
      return {
        id: inv.id,
        source: 'tenantInvoice',
        reference: inv.reference,
        dueDate: inv.dueDate,
        amount: inv.amount,
        netRent: inv.netRent,
        condoFee: inv.condoFee,
        iptuFee: inv.iptuFee,
        method: inv.method,
        statusLabel: isPaid ? 'Pago' : 'Pendente',
        isPaid,
        paidDate: inv.paidDate,
        pixCode: inv.pixCode,
      };
    });

    return [...fromContratos, ...fromLegacy];
  }, [clientContratos, tenantInvoices]);

  const primaryContract = contracts[0] || null;
  const latestContrato = clientContratos[0] || null;
  const latestPaidInvoice = useMemo(
    () => unifiedInvoices.find((inv) => inv.isPaid) || null,
    [unifiedInvoices]
  );

  const openInvoice = useMemo<UnifiedClientInvoice>(
    () =>
      unifiedInvoices.find((inv) => !inv.isPaid) ||
      unifiedInvoices[0] || {
        id: '',
        source: 'contrato',
        reference: '-',
        dueDate: '-',
        amount: 0,
        netRent: 0,
        condoFee: 0,
        iptuFee: 0,
        method: '-',
        statusLabel: 'Pendente',
        isPaid: false,
        pixCode: '',
      },
    [unifiedInvoices]
  );

  const filteredInvoices = useMemo(() => {
    if (filterMode === 'OPEN') return unifiedInvoices.filter((i) => !i.isPaid);
    if (filterMode === 'PAID') return unifiedInvoices.filter((i) => i.isPaid);
    return unifiedInvoices;
  }, [unifiedInvoices, filterMode]);

  const allPaid = unifiedInvoices.length > 0 && unifiedInvoices.every((i) => i.isPaid);

  const copyPix = (code: string) => {
    if (!code) {
      showToast('Nenhuma fatura disponível no momento.', 'info');
      return;
    }
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast('Chave Pix Copia e Cola copiada com sucesso!');
  };

  const cycleFilter = () => {
    setFilterMode((prev) => (prev === 'ALL' ? 'OPEN' : prev === 'OPEN' ? 'PAID' : 'ALL'));
  };

  const handlePayInvoice = async (inv: UnifiedClientInvoice) => {
    if (!inv.id || inv.isPaid || payingId) return;
    setPayingId(inv.id);
    try {
      if (inv.source === 'contrato') {
        await payContrato(inv.id);
      } else {
        payTenantInvoice(inv.id);
      }
      if (modalInvoice?.id === inv.id) {
        setModalInvoice(null);
      }
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="flex flex-col w-full">
      <div className="p-6 md:p-8 flex flex-col gap-6 max-w-[1440px] mx-auto w-full">
        {/* Header & Breadcrumbs / Role Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-container-high pb-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
              <span>Portal do Cliente</span>
              <span>›</span>
              <span className="text-secondary font-semibold">Meus Contratos &amp; Faturas</span>
            </div>
            <h1 className="font-display text-3xl font-bold text-on-surface tracking-tight">
              Meus Contratos e Faturas
            </h1>
            <p className="text-sm text-on-surface-variant max-w-3xl">
              Consulte seus contratos de locação ou compra, acompanhe vencimentos e confirme o
              pagamento de faturas com baixa imediata.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-secondary" />
              <span>
                Visão: Cliente ({user.nome || user.name || 'Cliente'})
                {latestContrato
                  ? ` • ${latestContrato.imovelTitulo} (#${latestContrato.id})`
                  : primaryContract
                    ? ` • ${primaryContract.propertyTitle} (#${primaryContract.id})`
                    : ' • Sem contrato vinculado'}
              </span>
            </div>
            {canAccessFinancial && (
              <button
                type="button"
                onClick={() => navigateTo('financeiro')}
                className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-on-secondary-container transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span className="underline font-semibold">
                  Acessar Visão Financeiro (Gestor &amp; Repasses)
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Fatura em Destaque
              </span>
              <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-on-surface tabular-nums">
                {formatBRL(openInvoice.amount)}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-on-surface-variant mt-1">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                <span>
                  Vence em <strong className="tabular-nums">{openInvoice.dueDate}</strong> •{' '}
                  {openInvoice.isPaid ? 'Pago' : 'Pendente'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Próximo Vencimento
              </span>
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <CalendarCheck className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-on-surface">
                {openInvoice.dueDate !== '-' ? openInvoice.dueDate : '-'}
              </div>
              <div className="text-xs text-secondary font-semibold mt-1">
                {unifiedInvoices.length > 0
                  ? 'Pix & Pagamento Disponíveis'
                  : 'Nenhuma fatura em aberto'}
              </div>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Status de Pagamento
              </span>
              <div className="w-8 h-8 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container">
                <BadgeCheck className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-secondary">
                {unifiedInvoices.length === 0
                  ? 'Sem Faturas'
                  : allPaid
                    ? '100% Quitado'
                    : 'Pendente'}
              </div>
              <div className="text-xs text-on-surface-variant mt-1">
                {unifiedInvoices.length === 0
                  ? 'Nenhuma fatura registrada no Firestore'
                  : latestPaidInvoice?.paidDate
                    ? `Último pagamento em ${latestPaidInvoice.paidDate}`
                    : 'Aguardando confirmação de pagamento'}
              </div>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Vínculo Contratual
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-on-surface">
                <FileText className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-display text-base font-bold text-on-surface truncate">
                {latestContrato
                  ? `#${latestContrato.id}`
                  : primaryContract
                    ? `#${primaryContract.id}`
                    : 'Sem contrato'}
              </div>
              <div className="text-xs text-on-surface-variant mt-1 truncate">
                {latestContrato
                  ? `${latestContrato.tipo === 'compra' ? 'Compra' : 'Locação'} • ${latestContrato.imovelTitulo}`
                  : primaryContract
                    ? `Garantia: ${primaryContract.guarantee}`
                    : 'Nenhum contrato ativo vinculado'}
              </div>
            </div>
          </div>
        </div>

        {/* Fatura em Destaque */}
        <div className="bg-surface-container-lowest rounded-xl shadow-md border-2 border-secondary/30 overflow-hidden">
          <div className="bg-primary-container text-on-primary p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary text-[11px] font-bold uppercase tracking-wide">
                  {openInvoice.isPaid ? 'Fatura Paga' : 'Fatura Pendente'}
                </span>
                <span className="text-on-primary-container text-xs font-medium">
                  Ref: {openInvoice.reference}
                </span>
              </div>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-display text-3xl font-bold tracking-tight text-on-primary tabular-nums">
                  {formatBRL(openInvoice.amount)}
                </span>
                <span className="text-sm text-secondary-fixed font-medium">
                  Vencimento em {openInvoice.dueDate}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {openInvoice.id && !openInvoice.isPaid && (
                <button
                  type="button"
                  disabled={payingId === openInvoice.id}
                  onClick={() => void handlePayInvoice(openInvoice)}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-secondary hover:bg-on-secondary-container text-on-secondary rounded-lg text-sm font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-60"
                >
                  <Wallet className="w-4 h-4" />
                  <span>
                    {payingId === openInvoice.id ? 'Confirmando...' : 'Pagar Fatura'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => copyPix(openInvoice.pixCode)}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-surface-container-highest/30 hover:bg-surface-container-highest/50 text-on-primary rounded-lg text-sm font-semibold transition-colors"
              >
                <QrCode className="w-4 h-4" />
                <span>Copiar Chave Pix</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!openInvoice.id) {
                    showToast('Nenhuma fatura disponível no momento.', 'info');
                    return;
                  }
                  setModalInvoice(openInvoice);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-surface-container-highest/20 hover:bg-surface-container-highest/40 text-on-primary rounded-lg text-xs font-semibold transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>{openInvoice.isPaid ? 'Ver Detalhes' : 'Confirmar Pagamento'}</span>
              </button>
            </div>
          </div>

          <div className="p-6 bg-surface-container-low flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase text-on-surface-variant tracking-wider">
                Discriminação dos Valores da Fatura
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-surface-container-lowest border border-surface-container-high flex flex-col">
                  <span className="text-xs text-on-surface-variant">Valor Principal</span>
                  <span className="font-display text-base font-bold text-on-surface mt-1 tabular-nums">
                    {formatBRL(openInvoice.netRent)}
                  </span>
                </div>
                <div className="p-4 rounded-lg bg-surface-container-lowest border border-surface-container-high flex flex-col">
                  <span className="text-xs text-on-surface-variant">Taxa Condominial Ordinária</span>
                  <span className="font-display text-base font-bold text-on-surface mt-1 tabular-nums">
                    {formatBRL(openInvoice.condoFee)}
                  </span>
                </div>
                <div className="p-4 rounded-lg bg-surface-container-lowest border border-surface-container-high flex flex-col">
                  <span className="text-xs text-on-surface-variant">
                    Parcela Mensal IPTU ({getCurrentYear()})
                  </span>
                  <span className="font-display text-base font-bold text-on-surface mt-1 tabular-nums">
                    {formatBRL(openInvoice.iptuFee)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-secondary/10 border border-secondary/20 rounded-xl flex items-start gap-3">
              <Info className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5 text-xs">
                <span className="font-semibold text-secondary">
                  Baixa Direta &amp; Rastreabilidade Financeira
                </span>
                <p className="text-on-surface-variant leading-relaxed">
                  Após confirmar o pagamento, o recebimento ao proprietário{' '}
                  <strong>{openInvoice.ownerName || primaryContract?.ownerName || 'do imóvel'}</strong>{' '}
                  é atualizado automaticamente no painel financeiro.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabela de Meus Contratos e Faturas */}
        <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-surface-container-high overflow-hidden flex flex-col">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-container-high">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                <History className="w-4 h-4" />
              </div>
              <h2 className="font-display text-base font-bold text-on-surface">
                Meus Contratos e Histórico de Pagamentos
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cycleFilter}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant text-xs font-semibold transition-colors"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>
                  {filterMode === 'ALL'
                    ? 'Todos os Contratos'
                    : filterMode === 'OPEN'
                      ? 'Somente Pendentes'
                      : 'Somente Pagos'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => showToast('Demonstrativo de pagamentos exportado em PDF!')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar Relatório Geral</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider border-b border-surface-container-high">
                  <th className="py-3 px-4">Imóvel / Contrato</th>
                  <th className="py-3 px-4">Vencimento</th>
                  <th className="py-3 px-4">Valor</th>
                  <th className="py-3 px-4">Método</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-high text-sm">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 px-4 text-center text-sm text-on-surface-variant"
                    >
                      Nenhum contrato ou fatura registrada para sua conta no momento.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-4 px-4 font-semibold text-on-surface">
                        <div className="flex items-center gap-2">
                          {inv.isPaid ? (
                            <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-secondary shrink-0" />
                          )}
                          <div className="flex flex-col">
                            <span>{inv.reference}</span>
                            {inv.subtitle && (
                              <span className="text-[11px] font-normal text-on-surface-variant">
                                {inv.subtitle}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-on-surface-variant">{inv.dueDate}</td>
                      <td className="py-4 px-4 font-bold text-on-surface">{formatBRL(inv.amount)}</td>
                      <td className="py-4 px-4 text-on-surface-variant">{inv.method}</td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            inv.isPaid
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container-high text-on-surface'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              inv.isPaid ? 'bg-secondary' : 'bg-outline'
                            }`}
                          />
                          {inv.statusLabel}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        {!inv.isPaid ? (
                          <button
                            type="button"
                            disabled={payingId === inv.id}
                            onClick={() => void handlePayInvoice(inv)}
                            className="px-3 py-1.5 rounded-lg bg-secondary text-on-secondary hover:bg-on-secondary-container text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Wallet className="w-4 h-4" />
                            <span>{payingId === inv.id ? 'Pagando...' : 'Pagar Fatura'}</span>
                          </button>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                showToast(`Comprovante (${inv.reference}) baixado com sucesso.`)
                              }
                              className="p-1.5 text-on-surface-variant hover:text-secondary rounded hover:bg-surface-container-high transition-colors"
                              title="Baixar Comprovante"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                showToast(
                                  `Pagamento (${inv.reference}) quitado${inv.paidDate ? ` em ${inv.paidDate}` : ''}.`,
                                  'info'
                                )
                              }
                              className="px-2 py-1 text-secondary hover:underline text-xs font-semibold"
                            >
                              Ver Recibo
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Links de Navegação de Retorno e Avanço */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-surface-container-low border border-surface-container-high">
          <button
            type="button"
            onClick={() => navigateTo('contratos')}
            className="flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para Contratos Ativos</span>
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo('manutencao')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container border border-surface-container-high text-on-surface text-xs font-semibold transition-colors"
            >
              <Wrench className="w-4 h-4 text-secondary" />
              <span>Solicitar Reparo / Manutenção</span>
            </button>
            {canAccessFinancial && (
              <button
                type="button"
                onClick={() => navigateTo('financeiro')}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-xs font-semibold transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Visão Financeiro Gestor</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Payment Modal Overlay */}
      {modalInvoice && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-xl max-w-md w-full overflow-hidden flex flex-col">
            <div className="bg-primary-container text-on-primary p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-secondary-fixed" />
                <span className="font-display text-base font-bold truncate">
                  Fatura • {modalInvoice.reference}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalInvoice(null)}
                className="text-on-primary-container hover:text-on-primary p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="bg-surface-container-low p-4 rounded-lg flex items-center justify-between tabular-nums">
                <div>
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    Valor Total
                  </span>
                  <div className="font-display text-xl font-bold text-on-surface">
                    {formatBRL(modalInvoice.amount)}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    Vencimento
                  </span>
                  <div className="text-sm font-semibold text-on-surface">
                    {modalInvoice.dueDate}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center p-4 border-dashed border-2 border-surface-container-high rounded-xl gap-2 bg-surface">
                <div className="w-36 h-36 bg-surface-container-highest flex items-center justify-center rounded-lg p-3 shadow-inner">
                  <svg className="w-full h-full text-on-surface" fill="currentColor" viewBox="0 0 100 100">
                    <path d="M0,0 h30 v30 h-30 z M10,10 h10 v10 h-10 z M70,0 h30 v30 h-30 z M80,10 h10 v10 h-10 z M0,70 h30 v30 h-30 z M10,80 h10 v10 h-10 z M40,10 h10 v10 h-10 z M40,40 h20 v20 h-20 z M70,70 h10 v10 h-10 z M85,85 h15 v15 h-15 z M15,45 h10 v20 h-10 z M65,40 h15 v10 h-15 z" />
                  </svg>
                </div>
                <span className="text-xs text-on-surface-variant text-center">
                  Escaneie no app do seu banco ou use a chave Pix:
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-on-surface font-semibold">
                  Código Pix Copia e Cola
                </span>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    type="text"
                    value={modalInvoice.pixCode}
                    className="w-full bg-surface-container-low px-3 py-2 text-on-surface-variant text-xs rounded-lg focus:outline-none select-all truncate"
                  />
                  <button
                    type="button"
                    onClick={() => copyPix(modalInvoice.pixCode)}
                    className="px-3 py-2 bg-primary-container text-on-primary hover:bg-primary text-xs font-semibold rounded-lg flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setModalInvoice(null)}
                  className="px-4 py-2 text-on-surface-variant hover:bg-surface-container rounded-lg text-xs font-semibold"
                >
                  {modalInvoice.isPaid ? 'Fechar' : 'Cancelar'}
                </button>
                {!modalInvoice.isPaid && (
                  <button
                    type="button"
                    disabled={payingId === modalInvoice.id}
                    onClick={() => void handlePayInvoice(modalInvoice)}
                    className="px-5 py-2 bg-secondary hover:bg-on-secondary-container text-on-secondary rounded-lg text-xs font-semibold transition-all disabled:opacity-60"
                  >
                    {payingId === modalInvoice.id ? 'Confirmando...' : 'Confirmar Pagamento'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

