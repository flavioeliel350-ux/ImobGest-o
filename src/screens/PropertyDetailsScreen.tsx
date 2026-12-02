import React, { useState } from 'react';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Droplets,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  MessageSquare,
  Paintbrush,
  Pill,
  Receipt,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCheck,
  X,
  Zap,
  ZoomIn,
  Dumbbell,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import {
  addDaysISODate,
  formatBRL,
  formatBRLNumber,
  formatISODateToBR,
  formatShortMonthYear,
  parseCurrencyInput,
} from '../utils/formatters';

export const PropertyDetailsScreen: React.FC = () => {
  const {
    user,
    selectedProperty,
    favorites,
    toggleFavorite,
    navigateTo,
    closePropertyContract,
    openChatThread,
    showToast,
  } = useApp();

  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [contractType, setContractType] = useState<'aluguel' | 'compra'>(
    selectedProperty.purpose === 'Comprar' ? 'compra' : 'aluguel'
  );
  const [contractAmount, setContractAmount] = useState(
    formatBRLNumber(selectedProperty.price)
  );
  const [contractNotes, setContractNotes] = useState('');
  const [isSubmittingContract, setIsSubmittingContract] = useState(false);

  const [lightboxImage, setLightboxImage] = useState<{ label: string; image: string } | null>(null);

  const isFav = favorites.includes(selectedProperty.id);
  const isOwnProperty = Boolean(
    user.authenticated && user.uid && selectedProperty.ownerId === user.uid
  );
  const propertyStatus = selectedProperty.status || 'disponivel';
  const isAvailable = propertyStatus === 'disponivel';
  const canScheduleInspection = isOwnProperty;
  const canRentOrBuy = !isOwnProperty && isAvailable;
  const isSale = selectedProperty.purpose === 'Comprar';
  const dueDateISO = addDaysISODate(new Date(), 5);
  const dueDateLabel = formatISODateToBR(dueDateISO);

  const statusBadgeLabel =
    propertyStatus === 'vendido'
      ? 'Vendido'
      : propertyStatus === 'alugado'
        ? 'Alugado'
        : propertyStatus === 'indisponivel'
          ? 'Indisponível'
          : 'Disponível';

  const handleOpenContractModal = (tipo: 'aluguel' | 'compra') => {
    if (isOwnProperty) {
      showToast('Você não pode alugar ou comprar um imóvel da sua própria conta.', 'error');
      return;
    }
    if (!isAvailable) {
      showToast(`Este imóvel encontra-se ${statusBadgeLabel.toLowerCase()}.`, 'info');
      return;
    }
    if (!user.authenticated || !user.uid) {
      showToast('Faça login para fechar a locação ou compra deste imóvel.', 'info');
      navigateTo('login');
      return;
    }
    if (!user.emailVerified) {
      showToast('Confirme seu e-mail para liberar a contratação de imóveis.', 'error');
      return;
    }
    setContractType(tipo);
    setContractAmount(formatBRLNumber(selectedProperty.price));
    setContractModalOpen(true);
  };

  const handleOpenOwnerChat = () => {
    if (isOwnProperty) {
      showToast('Este imóvel pertence à sua conta.', 'info');
      return;
    }
    if (!user.authenticated || !user.uid) {
      showToast('Faça login para enviar mensagem ao dono do imóvel.', 'info');
      navigateTo('login');
      return;
    }
    if (!user.emailVerified) {
      showToast('Confirme seu e-mail para liberar o envio de mensagens.', 'error');
      return;
    }
    openChatThread({
      imovelId: selectedProperty.id,
      imovelTitulo: selectedProperty.title,
      donoId: selectedProperty.ownerId || 'imobgestao-proprietario',
      donoNome: selectedProperty.brokerName || 'Dono do Imóvel',
      interessadoId: user.uid,
      interessadoNome: user.nome || user.name || 'Interessado',
    });
  };

  const handleContractSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRentOrBuy) {
      showToast('Este imóvel não está disponível para contratação.', 'error');
      setContractModalOpen(false);
      return;
    }
    const parsedValor = parseCurrencyInput(contractAmount) || selectedProperty.price;
    if (parsedValor <= 0) {
      showToast('Informe um valor válido maior que R$ 0,00.', 'error');
      return;
    }

    setIsSubmittingContract(true);
    try {
      await closePropertyContract({
        property: selectedProperty,
        tipo: contractType,
        valor: parsedValor,
        observacoes: contractNotes,
      });
      setContractModalOpen(false);
      setContractNotes('');
      navigateTo('faturas');
    } catch {
      // erro já exibido via toast pelo AppContext
    } finally {
      setIsSubmittingContract(false);
    }
  };

  return (
    <div className="flex flex-col w-full">
      {/* Top Teal Sub-header Strip */}
      <div className="w-full bg-secondary text-on-secondary px-4 sm:px-6 py-2.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('inicio');
            }}
            className="flex items-center text-on-secondary/90 hover:text-on-secondary transition-colors font-semibold"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Voltar aos Imóveis
          </a>
          <span className="opacity-40">/</span>
          <span className="font-display font-semibold tracking-tight text-on-secondary">
            Detalhes do Imóvel
          </span>
          <span className="text-xs opacity-80 hidden sm:inline tabular-nums">
            {selectedProperty.ref}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isOwnProperty && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-semibold shadow-sm">
              Seu Imóvel
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold shadow-sm ${
              isAvailable
                ? 'bg-secondary-fixed text-on-secondary-fixed'
                : 'bg-surface-container-highest text-on-surface'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isAvailable ? 'bg-on-secondary-fixed animate-pulse' : 'bg-outline'
              }`}
            />
            {statusBadgeLabel}
          </span>
          <button
            type="button"
            title="Compartilhar imóvel"
            onClick={() =>
              showToast(`Link de compartilhamento do ${selectedProperty.ref} copiado!`, 'info')
            }
            className="p-1.5 rounded-lg hover:bg-on-secondary/10 transition-colors text-on-secondary hidden sm:flex"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Salvar aos favoritos"
            onClick={() => toggleFavorite(selectedProperty.id)}
            className="p-1.5 rounded-lg hover:bg-on-secondary/10 transition-colors text-on-secondary hidden sm:flex"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-white' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="w-full max-w-[1440px] mx-auto p-4 sm:p-6 flex flex-col gap-8">
        {/* Hero Grid: 2x2 Mosaic + Overview Pane */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 2x2 Architectural Media Mosaic */}
          <div className="lg:col-span-7 grid grid-cols-2 gap-2.5 bg-surface-container-low p-2.5 rounded-xl shadow-sm">
            {selectedProperty.gallery.map((tile, idx) => (
              <button
                key={tile.label}
                type="button"
                onClick={() => setLightboxImage(tile)}
                className="relative group aspect-[4/3] rounded-lg overflow-hidden bg-surface-container cursor-pointer text-left"
              >
                <SafeImage
                  src={tile.image}
                  alt={tile.label}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-transparent to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-on-primary">
                  <span className="text-[11px] font-semibold tracking-wide uppercase bg-primary-container/80 px-2 py-0.5 rounded backdrop-blur-sm">
                    {tile.label}
                  </span>
                  {idx === 3 && selectedProperty.photoCount > 4 ? (
                    <div className="flex items-center gap-1 bg-primary px-2 py-0.5 rounded text-[11px] font-semibold">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>+{selectedProperty.photoCount - 4} fotos</span>
                    </div>
                  ) : (
                    <ZoomIn className="w-4 h-4" />
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Right Column: Overview & Conversion Card */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm flex flex-col gap-4 border border-surface-container-high">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-secondary text-[11px] font-semibold uppercase tracking-widest">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{selectedProperty.category}</span>
                  {isOwnProperty && (
                    <span className="px-2 py-0.5 rounded bg-primary text-on-primary text-[10px] font-semibold normal-case tracking-normal">
                      Seu Imóvel
                    </span>
                  )}
                </div>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  Código: {selectedProperty.code}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary leading-tight">
                  {selectedProperty.title}
                </h1>
                <div className="flex items-center gap-1.5 text-on-surface-variant text-sm">
                  <MapPin className="w-4 h-4 text-error shrink-0" />
                  <span className="font-semibold text-on-surface">
                    {selectedProperty.neighborhood} • {selectedProperty.city}, {selectedProperty.state}
                  </span>
                </div>
              </div>

              <div className="pt-1 flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  Sobre o Imóvel
                </span>
                <p className="text-sm text-on-surface leading-relaxed">
                  {selectedProperty.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {selectedProperty.features.map((feat) => (
                  <span
                    key={feat}
                    className="px-2.5 py-1 bg-surface-container text-on-surface text-[11px] font-semibold rounded-lg flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-secondary" />
                    {feat}
                  </span>
                ))}
              </div>
            </div>

            {/* Action / Conversion Card */}
            <div className="bg-primary text-on-primary p-6 rounded-xl shadow-md flex flex-col gap-4">
              <div className="flex items-end justify-between flex-wrap gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-primary-fixed uppercase tracking-wider">
                    {isSale ? 'Valor de Venda' : 'Valor de Locação Mensal'}
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="font-display text-3xl font-bold text-secondary-fixed tabular-nums">
                      {formatBRL(selectedProperty.price)}
                    </span>
                    <span className="text-xs text-primary-fixed-dim">
                      {isSale ? 'à vista' : '/ mês'}
                    </span>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-[11px] font-medium text-primary-fixed-dim block">
                    IPTU: R$ {selectedProperty.iptu}/mês
                  </span>
                  <span className="text-[11px] font-medium text-primary-fixed-dim block">
                    Condomínio:{' '}
                    {selectedProperty.condoIncluded ? 'Incluso' : `R$ ${selectedProperty.condo}/mês`}
                  </span>
                </div>
              </div>

              <div className="h-px w-full bg-on-primary/10" />

              {canScheduleInspection ? (
                <>
                  <a
                    href="#agendamento"
                    data-path="vistorias"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo('agendamento', { propertyId: selectedProperty.id });
                    }}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-secondary hover:bg-on-secondary-container text-on-secondary text-sm font-semibold transition-all shadow-sm active:scale-95 whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-5 h-5" />
                    <span>Agendar Vistoria</span>
                  </a>
                  <div className="w-full py-2 px-3 rounded-lg bg-on-primary/10 text-primary-fixed text-xs font-medium text-center">
                    Seu Imóvel • Opções de Alugar ou Comprar indisponíveis para o proprietário
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => handleOpenContractModal('aluguel')}
                      className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold transition-all shadow-sm active:scale-95 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                        !isSale
                          ? 'bg-secondary hover:bg-on-secondary-container text-on-secondary'
                          : 'bg-on-primary/15 hover:bg-on-primary/25 text-on-primary'
                      }`}
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Alugar</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => handleOpenContractModal('compra')}
                      className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold transition-all shadow-sm active:scale-95 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                        isSale
                          ? 'bg-secondary hover:bg-on-secondary-container text-on-secondary'
                          : 'bg-on-primary/15 hover:bg-on-primary/25 text-on-primary'
                      }`}
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Comprar</span>
                    </button>
                  </div>
                  {!isAvailable && (
                    <div className="w-full py-2 px-3 rounded-lg bg-on-primary/10 text-primary-fixed text-xs font-medium text-center">
                      Imóvel {statusBadgeLabel.toLowerCase()} • Contratação encerrada
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenOwnerChat}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-surface-container-highest hover:bg-surface-bright text-on-surface text-xs font-semibold transition-all shadow-sm active:scale-95"
                  >
                    <MessageSquare className="w-4 h-4 text-secondary" />
                    <span>Enviar Mensagem ao Dono</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Technical Specs Strip */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-primary tracking-tight">
              Especificações Técnicas
            </h2>
            <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
              Atualizado em {formatShortMonthYear()}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-surface-container-high flex flex-col items-center justify-center text-center gap-1 hover:bg-surface-container-low transition-colors">
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-1">
                <BedDouble className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Quartos
              </span>
              <span className="font-display text-2xl font-bold text-primary tabular-nums">
                {selectedProperty.bedrooms}
              </span>
              <span className="text-xs text-on-surface-variant">{selectedProperty.bedroomsNote}</span>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-surface-container-high flex flex-col items-center justify-center text-center gap-1 hover:bg-surface-container-low transition-colors">
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-1">
                <Bath className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Banheiros
              </span>
              <span className="font-display text-2xl font-bold text-primary tabular-nums">
                {selectedProperty.bathrooms}
              </span>
              <span className="text-xs text-on-surface-variant">
                {selectedProperty.bathroomsNote}
              </span>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-surface-container-high flex flex-col items-center justify-center text-center gap-1 hover:bg-surface-container-low transition-colors">
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-1">
                <Maximize2 className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Área Total
              </span>
              <span className="font-display text-2xl font-bold text-primary tabular-nums">
                {selectedProperty.area} m²
              </span>
              <span className="text-xs text-on-surface-variant">{selectedProperty.areaNote}</span>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-surface-container-high flex flex-col items-center justify-center text-center gap-1 hover:bg-surface-container-low transition-colors">
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-1">
                <CarFront className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Vagas de Garagem
              </span>
              <span className="font-display text-2xl font-bold text-primary tabular-nums">
                {selectedProperty.parking}
              </span>
              <span className="text-xs text-on-surface-variant">{selectedProperty.parkingNote}</span>
            </div>
          </div>
        </div>

        {/* Lower Split: Inspection Checklist + Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-surface-container-high flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-primary">
                    Laudo da Última Vistoria
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Conferência técnica realizada por perito certificado ImobGestão.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('laudo')}
                  className="px-3 py-1 rounded bg-secondary-container text-on-secondary-container text-[11px] font-semibold hover:bg-secondary hover:text-on-secondary transition-colors whitespace-nowrap"
                >
                  Aprovado 100% • Ver Laudo
                </button>
              </div>

              <div className="space-y-3">
                <div className="p-4 bg-surface-container-low rounded-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Droplets className="w-5 h-5 text-secondary shrink-0" />
                    <div>
                      <h4 className="text-sm font-semibold text-on-surface">
                        Rede Hidráulica e Pressurização
                      </h4>
                      <p className="text-xs text-on-surface-variant">
                        Pressão verificada, sem vazamentos em válvulas ou torneiras.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-secondary font-semibold shrink-0">Excelente</span>
                </div>

                <div className="p-4 bg-surface-container-low rounded-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Zap className="w-5 h-5 text-secondary shrink-0" />
                    <div>
                      <h4 className="text-sm font-semibold text-on-surface">
                        Quadro de Distribuição Elétrica
                      </h4>
                      <p className="text-xs text-on-surface-variant">
                        Disjuntores DR instalados, fiação anti-chamas padronizada.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-secondary font-semibold shrink-0">Conforme</span>
                </div>

                <div className="p-4 bg-surface-container-low rounded-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Paintbrush className="w-5 h-5 text-secondary shrink-0" />
                    <div>
                      <h4 className="text-sm font-semibold text-on-surface">
                        Pintura e Revestimentos
                      </h4>
                      <p className="text-xs text-on-surface-variant">
                        Tinta acrílica lavável recente, pisos de porcelanato polido.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-secondary font-semibold shrink-0">Novo</span>
                </div>
              </div>
            </div>

            {/* Owner Direct Contact Card */}
            <div className="p-4 bg-surface-container rounded-xl flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary-container text-on-primary flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    {isOwnProperty ? 'Seu Imóvel Anunciado' : 'Dono do Imóvel'}
                  </span>
                  <p className="text-sm font-bold text-primary">
                    {isOwnProperty
                      ? user.nome || user.name
                      : selectedProperty.brokerName || 'Proprietário'}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {isOwnProperty
                      ? 'Gestão e vistorias habilitadas para o proprietário'
                      : 'Contato direto pelo chat seguro ImobGestão'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isOwnProperty ? (
                  <button
                    type="button"
                    onClick={() => navigateTo('agendamento', { propertyId: selectedProperty.id })}
                    className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-on-secondary-container shadow-sm transition-all flex items-center gap-1.5"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Agendar Vistoria</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenOwnerChat}
                    className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-on-secondary-container shadow-sm transition-all flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Enviar Mensagem ao Dono</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Location & Nearby POIs */}
          <div className="lg:col-span-5 bg-surface-container-lowest p-6 rounded-xl shadow-sm border border-surface-container-high flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-secondary" />
                <h3 className="font-display text-base font-bold text-primary">
                  Localização Privilegiada
                </h3>
              </div>
              <span className="text-xs text-on-surface-variant">
                {selectedProperty.neighborhood}, {selectedProperty.state}
              </span>
            </div>

            {/* Custom Vector Interactive Map Card */}
            <div className="w-full h-56 rounded-xl relative overflow-hidden bg-surface-container-low border border-surface-container-high shadow-inner">
              <svg className="w-full h-full opacity-60" viewBox="0 0 400 220">
                <defs>
                  <pattern id="locGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#c4c6cd" strokeWidth="0.8" />
                  </pattern>
                </defs>
                <rect width="400" height="220" fill="url(#locGrid)" />
                <path d="M 0 110 Q 140 70 400 130" stroke="#006c50" strokeWidth="5" strokeOpacity="0.22" fill="none" />
                <path d="M 180 0 Q 210 110 160 220" stroke="#132435" strokeWidth="3" strokeOpacity="0.2" fill="none" />
                <circle cx="200" cy="110" r="38" fill="#006c50" fillOpacity="0.12" />
                <circle cx="200" cy="110" r="8" fill="#ba1a1a" />
              </svg>
              <div className="absolute top-3 left-3 bg-surface-container-lowest/95 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-error" />
                <span className="text-xs font-semibold text-primary">
                  {selectedProperty.neighborhood} • {selectedProperty.city}
                </span>
              </div>
              <div className="absolute bottom-3 right-3">
                <button
                  type="button"
                  onClick={() =>
                    showToast(`Coordenadas georreferenciadas: ${selectedProperty.location}`, 'info')
                  }
                  className="px-3 py-1.5 bg-primary text-on-primary text-xs font-semibold rounded shadow hover:bg-primary-container transition-colors"
                >
                  Ver Raio de Serviços
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="p-3 rounded-lg bg-surface-container-low flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-secondary shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-primary">Supermercado</span>
                  <span className="text-[11px] text-on-surface-variant">400m (5 min a pé)</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-secondary shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-primary">Colégio Integrado</span>
                  <span className="text-[11px] text-on-surface-variant">1.2 km (4 min carro)</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low flex items-center gap-2.5">
                <Dumbbell className="w-5 h-5 text-secondary shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-primary">Academia &amp; Cross</span>
                  <span className="text-[11px] text-on-surface-variant">650m (8 min a pé)</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low flex items-center gap-2.5">
                <Pill className="w-5 h-5 text-secondary shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-primary">Drogaria 24 Horas</span>
                  <span className="text-[11px] text-on-surface-variant">500m (6 min a pé)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contract Closure Modal */}
      {contractModalOpen && (
        <div className="fixed inset-0 z-50 bg-primary/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest w-full max-w-lg rounded-xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-primary">
                <ShieldCheck className="w-6 h-6 text-secondary" />
                <h3 className="font-display text-lg font-bold">
                  {contractType === 'compra'
                    ? 'Fechar Contrato de Compra'
                    : 'Fechar Contrato de Locação'}
                </h3>
              </div>
              <button
                type="button"
                disabled={isSubmittingContract}
                onClick={() => setContractModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-on-surface-variant">
              Confirme os dados da contratação do imóvel{' '}
              <strong>{selectedProperty.title}</strong> ({selectedProperty.ref}). A fatura inicial
              será registrada em <strong>Minhas Faturas</strong> com vencimento em{' '}
              <strong className="tabular-nums">{dueDateLabel}</strong>.
            </p>
            <form onSubmit={handleContractSubmit} className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-semibold text-on-surface block mb-1">
                  Modalidade do Contrato
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 p-2.5 bg-surface-container-low rounded-lg cursor-pointer">
                    <input
                      type="radio"
                      name="contract_type"
                      checked={contractType === 'aluguel'}
                      onChange={() => setContractType('aluguel')}
                      className="accent-secondary"
                    />
                    <span className="text-xs font-semibold text-on-surface">Locação (Aluguel)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-surface-container-low rounded-lg cursor-pointer">
                    <input
                      type="radio"
                      name="contract_type"
                      checked={contractType === 'compra'}
                      onChange={() => setContractType('compra')}
                      className="accent-secondary"
                    />
                    <span className="text-xs font-semibold text-on-surface">Compra Direta</span>
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-on-surface block mb-1">
                    Valor do Contrato (R$)
                  </label>
                  <input
                    type="text"
                    required
                    value={contractAmount}
                    onChange={(e) => setContractAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-on-surface block mb-1">
                    Vencimento da Fatura
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={dueDateLabel}
                    className="w-full px-3 py-2 bg-surface-container rounded-lg text-sm text-on-surface-variant tabular-nums focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface block mb-1">
                  Observações Contratuais (opcional)
                </label>
                <textarea
                  rows={3}
                  value={contractNotes}
                  onChange={(e) => setContractNotes(e.target.value)}
                  placeholder="Ex: Condições acordadas para entrega de chaves e pagamento..."
                  className="w-full px-3 py-2 bg-surface-container-low rounded-lg text-sm text-on-surface focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary"
                />
              </div>
              <div className="flex items-center justify-end gap-2 mt-2">
                <button
                  type="button"
                  disabled={isSubmittingContract}
                  onClick={() => setContractModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingContract}
                  className="px-5 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-on-secondary-container shadow-sm disabled:opacity-60"
                >
                  {isSubmittingContract
                    ? 'Registrando contrato...'
                    : contractType === 'compra'
                      ? 'Confirmar Compra'
                      : 'Confirmar Aluguel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-primary/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-surface-container-lowest rounded-2xl overflow-hidden max-w-3xl w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-primary text-on-primary flex items-center justify-between">
              <span className="font-display font-semibold text-sm">
                {selectedProperty.title} • {lightboxImage.label}
              </span>
              <button type="button" onClick={() => setLightboxImage(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <SafeImage
              src={lightboxImage.image}
              alt={lightboxImage.label}
              className="w-full max-h-[70vh] object-cover"
            />
          </div>
        </div>
      )}
    </div>
  );
};
