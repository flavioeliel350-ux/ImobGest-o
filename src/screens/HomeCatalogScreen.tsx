import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bath,
  BedDouble,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Maximize2,
  PenTool,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Headphones,
  Building2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SafeImage } from '../components/SafeImage';
import { formatBRL } from '../utils/formatters';
import { Property, PropertyPurpose } from '../types/imob';

export const HomeCatalogScreen: React.FC = () => {
  const { user, properties, favorites, toggleFavorite, navigateTo, showToast } = useApp();

  const [purpose, setPurpose] = useState<'Todos' | PropertyPurpose>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyType, setPropertyType] = useState<string>('todos');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [minBedrooms, setMinBedrooms] = useState<number>(0);
  const [minParking, setMinParking] = useState<number>(0);
  const [categoryPill, setCategoryPill] = useState<string>('Todos');
  const [sortBy, setSortBy] = useState<string>('recentes');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [onlyFurnished, setOnlyFurnished] = useState(false);
  const [onlySemFiador, setOnlySemFiador] = useState(false);
  const [onlyMyProperties, setOnlyMyProperties] = useState(false);
  const [specialistOpen, setSpecialistOpen] = useState(false);
  const [specialistMsg, setSpecialistMsg] = useState('');
  const [selectedMapProperty, setSelectedMapProperty] = useState<Property | null>(null);
  const [activePage, setActivePage] = useState(1);

  const myOwnedCount = useMemo(
    () =>
      user.authenticated && user.uid
        ? properties.filter(
            (p) => p.ownerId === user.uid && (!p.status || p.status === 'disponivel')
          ).length
        : 0,
    [properties, user.authenticated, user.uid]
  );

  const parseFilterNum = (val: string) => {
    const n = Number(val.replace(/[^\d]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };

  const filteredProperties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minP = parseFilterNum(minPrice);
    const maxP = parseFilterNum(maxPrice);

    const list = properties.filter((p) => {
      if (p.status && p.status !== 'disponivel') {
        return false;
      }
      if (onlyMyProperties) {
        if (!user.authenticated || !user.uid || p.ownerId !== user.uid) {
          return false;
        }
      }
      if (purpose !== 'Todos' && p.purpose !== purpose) {
        return false;
      }
      if (categoryPill === 'Casas' && p.category !== 'Casa Residencial') return false;
      if (categoryPill === 'Apartamentos' && p.category !== 'Apartamento') return false;
      if (categoryPill === 'Coberturas' && p.category !== 'Cobertura Duplex') return false;
      if (categoryPill === 'Comercial' && p.category !== 'Sala Comercial') return false;

      if (propertyType !== 'todos') {
        if (propertyType === 'casa' && p.category !== 'Casa Residencial') return false;
        if (propertyType === 'apartamento' && p.category !== 'Apartamento') return false;
        if (propertyType === 'cobertura' && p.category !== 'Cobertura Duplex') return false;
        if (propertyType === 'comercial' && p.category !== 'Sala Comercial') return false;
      }

      if (minP > 0 && p.price < minP) return false;
      if (maxP > 0 && p.price > maxP) return false;
      if (minBedrooms > 0 && p.bedrooms < minBedrooms) return false;
      if (minParking > 0 && p.parking < minParking) return false;
      if (onlyFurnished && !p.furnished) return false;
      if (onlySemFiador && !p.guaranteeTag) return false;

      if (q) {
        const haystack =
          `${p.title} ${p.location} ${p.neighborhood} ${p.city} ${p.state} ${p.ref} ${p.code} ${p.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortBy === 'menor') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'maior') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [
    properties,
    purpose,
    searchQuery,
    propertyType,
    minPrice,
    maxPrice,
    minBedrooms,
    minParking,
    categoryPill,
    sortBy,
    onlyFurnished,
    onlySemFiador,
    onlyMyProperties,
    user.authenticated,
    user.uid,
  ]);

  const clearAllFilters = () => {
    setPurpose('Todos');
    setSearchQuery('');
    setPropertyType('todos');
    setMinPrice('');
    setMaxPrice('');
    setMinBedrooms(0);
    setMinParking(0);
    setCategoryPill('Todos');
    setOnlyFurnished(false);
    setOnlySemFiador(false);
    setOnlyMyProperties(false);
    showToast('Filtros redefinidos com sucesso.', 'info');
  };

  const scrollToCatalog = () => {
    const el = document.getElementById('catalogo-imoveis');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="flex flex-col w-full">
      {/* 1. Hero & Value Proposition */}
      <section className="w-full bg-gradient-to-b from-primary-container via-primary-container to-primary text-on-primary px-4 sm:px-6 pt-12 pb-20 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-20 w-80 h-80 bg-secondary-fixed/10 rounded-full blur-2xl pointer-events-none" />

        <div className="max-w-7xl mx-auto flex flex-col gap-8 relative z-10">
          <div className="flex flex-col items-center text-center gap-4 max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary/20 text-secondary-fixed border border-secondary/30 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>Plataforma Imobiliária 100% Digital e Integrada</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-on-primary tracking-tight leading-tight">
              Encontre, Alugue e Gerencie seu Imóvel sem Burocracia
            </h1>
            <p className="text-base text-primary-fixed max-w-3xl leading-relaxed">
              Contratos digitais com validade jurídica, vistorias com laudo pericial detalhado,
              opção de aluguel sem fiador e gestão automatizada de faturas e chamados de
              manutenção.
            </p>

            {/* Trust Badges & Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 w-full pt-2">
              <div className="bg-surface-container-lowest/10 backdrop-blur-md border border-white/10 rounded-xl p-3 flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-lg bg-secondary/20 flex items-center justify-center shrink-0 text-secondary-fixed">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-base font-bold text-white tabular-nums">
                    +12.000
                  </div>
                  <div className="text-[11px] text-primary-fixed leading-tight">Imóveis Ativos</div>
                </div>
              </div>

              <div className="bg-surface-container-lowest/10 backdrop-blur-md border border-white/10 rounded-xl p-3 flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-lg bg-secondary/20 flex items-center justify-center shrink-0 text-secondary-fixed">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-base font-bold text-white tabular-nums">98%</div>
                  <div className="text-[11px] text-primary-fixed leading-tight">
                    Aprovação em Vistorias
                  </div>
                </div>
              </div>

              <div className="bg-surface-container-lowest/10 backdrop-blur-md border border-white/10 rounded-xl p-3 flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-lg bg-secondary/20 flex items-center justify-center shrink-0 text-secondary-fixed">
                  <PenTool className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-base font-bold text-white">100% Digital</div>
                  <div className="text-[11px] text-primary-fixed leading-tight">
                    Contratos pelo Celular
                  </div>
                </div>
              </div>

              <div className="bg-surface-container-lowest/10 backdrop-blur-md border border-white/10 rounded-xl p-3 flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-lg bg-secondary/20 flex items-center justify-center shrink-0 text-secondary-fixed">
                  <Headphones className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-base font-bold text-white tabular-nums">24/7</div>
                  <div className="text-[11px] text-primary-fixed leading-tight">
                    Suporte e Manutenção
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Search & Filters Card */}
          <div className="bg-surface-container-lowest text-on-surface rounded-2xl shadow-2xl p-4 lg:p-6 border border-surface-container-high flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-surface-container-high pb-3 flex-wrap gap-2">
              <div className="flex items-center flex-wrap gap-2">
                <div className="flex items-center gap-1.5 p-1 bg-surface-container-low rounded-xl">
                  {(['Todos', 'Alugar', 'Comprar', 'Temporada'] as ('Todos' | PropertyPurpose)[]).map(
                    (tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setPurpose(tab)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          purpose === tab
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {tab}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!user.authenticated) {
                      showToast('Faça login para filtrar seus imóveis cadastrados.', 'info');
                      navigateTo('login');
                      return;
                    }
                    setOnlyMyProperties((prev) => !prev);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                    onlyMyProperties
                      ? 'bg-secondary text-on-secondary border-secondary shadow-sm'
                      : 'bg-surface-container-low text-primary border-surface-container-highest hover:bg-surface-container'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Meus Imóveis</span>
                  {user.authenticated && (
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] tabular-nums ${
                        onlyMyProperties
                          ? 'bg-white/20 text-on-secondary'
                          : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {myOwnedCount}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                <ShieldCheck className="w-4 h-4 text-secondary" />
                <span className="font-medium">Todos os imóveis com laudo de vistoria recente</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-5 relative">
                <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                  Localização ou Código
                </label>
                <div className="relative flex items-center">
                  <MapPin className="w-5 h-5 text-outline absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ex: Chupa Cabra, Salvador, Itaim Bibi, #REF-8842..."
                    className="w-full pl-10 pr-4 py-2.5 bg-surface-container-low border border-surface-container-highest rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:bg-surface-container-lowest transition-all"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                  Tipo de Imóvel
                </label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="w-full px-3 py-2.5 bg-surface-container-low border border-surface-container-highest rounded-xl text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/40"
                >
                  <option value="todos">Todos os tipos</option>
                  <option value="casa">Casa Residencial</option>
                  <option value="apartamento">Apartamento</option>
                  <option value="cobertura">Cobertura Duplex</option>
                  <option value="comercial">Sala Comercial</option>
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                  Faixa de Preço / Aluguel
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative flex items-center">
                    <span className="text-xs text-outline absolute left-2.5 font-semibold">R$</span>
                    <input
                      type="text"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="Mínimo"
                      className="w-full pl-8 pr-2 py-2.5 bg-surface-container-low border border-surface-container-highest rounded-xl text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/40 tabular-nums"
                    />
                  </div>
                  <div className="relative flex items-center">
                    <span className="text-xs text-outline absolute left-2.5 font-semibold">R$</span>
                    <input
                      type="text"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="Máximo"
                      className="w-full pl-8 pr-2 py-2.5 bg-surface-container-low border border-surface-container-highest rounded-xl text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/40 tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </div>

            {showAdvanced && (
              <div className="p-3 bg-surface-container-low rounded-xl border border-surface-container-high flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-primary">
                  <input
                    type="checkbox"
                    checked={onlyFurnished}
                    onChange={(e) => setOnlyFurnished(e.target.checked)}
                    className="rounded accent-secondary"
                  />
                  Apenas Mobiliados
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-medium text-primary">
                  <input
                    type="checkbox"
                    checked={onlySemFiador}
                    onChange={(e) => setOnlySemFiador(e.target.checked)}
                    className="rounded accent-secondary"
                  />
                  Aluguel Sem Fiador / Garantia Digital
                </label>
              </div>
            )}

            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-2 border-t border-surface-container-high">
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                    Quartos:
                  </span>
                  <div className="inline-flex rounded-lg bg-surface-container-low p-0.5 border border-surface-container-highest">
                    {[
                      { label: 'Todos', val: 0 },
                      { label: '1+', val: 1 },
                      { label: '2+', val: 2 },
                      { label: '3+', val: 3 },
                      { label: '4+', val: 4 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setMinBedrooms(opt.val)}
                        className={`px-2.5 py-1 text-[11px] rounded-md transition-colors ${
                          minBedrooms === opt.val
                            ? 'bg-secondary text-on-secondary font-semibold shadow-sm'
                            : 'text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                    Vagas:
                  </span>
                  <div className="inline-flex rounded-lg bg-surface-container-low p-0.5 border border-surface-container-highest">
                    {[
                      { label: 'Qualquer', val: 0 },
                      { label: '1+', val: 1 },
                      { label: '2+', val: 2 },
                      { label: '3+', val: 3 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setMinParking(opt.val)}
                        className={`px-2.5 py-1 text-[11px] rounded-md transition-colors ${
                          minParking === opt.val
                            ? 'bg-surface-container-highest text-primary font-semibold'
                            : 'text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="px-4 py-2.5 rounded-xl border border-outline-variant hover:bg-surface-container-low text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Filtros Avançados</span>
                </button>
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="px-5 py-2.5 rounded-xl bg-secondary hover:bg-on-secondary-container text-on-secondary text-sm font-semibold flex items-center gap-2 shadow-md transition-all active:scale-95 whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  <span>Buscar Imóveis</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Value Pillars */}
      <section className="w-full px-4 sm:px-8 py-14 bg-surface-container-lowest border-b border-surface-container-high">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="text-center max-w-2xl mx-auto flex flex-col gap-2">
            <span className="text-secondary text-[11px] uppercase tracking-wider font-semibold">
              Por que escolher a ImobGestão
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary">
              A experiência mais segura e moderna do mercado imobiliário
            </h2>
            <p className="text-sm text-on-surface-variant">
              Conectamos proprietários e inquilinos através de tecnologia de ponta com respaldo
              operacional especializado.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high hover:border-secondary/40 hover:shadow-lg transition-all duration-300 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-base font-semibold text-primary">
                  Vistoria Digital Certificada
                </h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Laudo fotográfico minucioso antes da mudança com assinatura biométrica, garantindo
                  total transparência para ambas as partes.
                </p>
              </div>
            </div>

            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high hover:border-secondary/40 hover:shadow-lg transition-all duration-300 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-base font-semibold text-primary">
                  Aluguel Sem Fiador
                </h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Análise de crédito automatizada em menos de 10 minutos. Esqueça fiadores
                  tradicionais ou cauções exorbitantes.
                </p>
              </div>
            </div>

            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high hover:border-secondary/40 hover:shadow-lg transition-all duration-300 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
                <Receipt className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-base font-semibold text-primary">
                  Gestão de Faturas &amp; Reparos
                </h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Boletos e PIX em um só lugar, extratos para proprietários e abertura direta de
                  chamados de manutenção pelo portal.
                </p>
              </div>
            </div>

            <div className="bg-surface-container-low p-6 rounded-2xl border border-surface-container-high hover:border-secondary/40 hover:shadow-lg transition-all duration-300 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-base font-semibold text-primary">
                  Contrato 100% Digital
                </h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Assinatura eletrônica com validade jurídica pelo smartphone. Sem deslocamentos ou
                  filas de cartório desnecessárias.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Results Toolbar */}
      <section className="w-full px-4 sm:px-8 py-4 bg-surface-container-low border-b border-surface-container-high">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 pr-3 border-r border-surface-container-highest">
              <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
              <span className="font-display text-base text-primary font-bold tabular-nums">
                {filteredProperties.length}{' '}
                {filteredProperties.length === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
              </span>
              <span className="text-xs text-on-surface-variant">
                {onlyMyProperties
                  ? 'nos seus imóveis'
                  : purpose === 'Todos'
                    ? 'no catálogo'
                    : `para ${purpose.toLowerCase()}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onlyMyProperties && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary/15 text-secondary text-[11px] font-semibold border border-secondary/30">
                  Meus Imóveis
                  <button
                    type="button"
                    onClick={() => setOnlyMyProperties(false)}
                    className="hover:text-error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest text-primary text-[11px] font-semibold border border-surface-container-high">
                  Busca: {searchQuery}
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="hover:text-error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {minBedrooms > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest text-primary text-[11px] font-semibold border border-surface-container-high">
                  {minBedrooms}+ Quartos
                  <button
                    type="button"
                    onClick={() => setMinBedrooms(0)}
                    className="hover:text-error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {(onlyMyProperties || searchQuery || minBedrooms > 0 || minParking > 0 || categoryPill !== 'Todos' || propertyType !== 'todos' || onlyFurnished || onlySemFiador || purpose !== 'Todos' || minPrice !== '' || maxPrice !== '') && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-secondary hover:underline text-xs font-semibold ml-1"
                >
                  Limpar Filtros
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 self-end md:self-auto">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                Ordenar:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-1.5 bg-surface-container-lowest border border-surface-container-highest rounded-lg text-xs font-medium text-on-surface focus:outline-none focus:ring-1 focus:ring-secondary"
              >
                <option value="recentes">Mais recentes</option>
                <option value="menor">Menor preço</option>
                <option value="maior">Maior preço</option>
              </select>
            </div>

            <div className="inline-flex rounded-lg bg-surface-container p-0.5 border border-surface-container-highest">
              <button
                type="button"
                title="Visualização em Grade"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Visualização em Lista"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'list'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Visualização no Mapa"
                onClick={() => setViewMode('map')}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'map'
                    ? 'bg-surface-container-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MapIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Property Catalog */}
      <section className="w-full px-4 sm:px-8 py-10 bg-surface" id="catalogo-imoveis">
        <div className="max-w-7xl mx-auto flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-surface-container-high pb-4">
            <div>
              <span className="text-secondary text-[11px] uppercase tracking-wider font-semibold">
                Oportunidades em Destaque
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary">
                Imóveis Selecionados para Você
              </h2>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {['Todos', 'Casas', 'Apartamentos', 'Coberturas', 'Comercial'].map((pill) => (
                <button
                  key={pill}
                  type="button"
                  onClick={() => setCategoryPill(pill)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                    categoryPill === pill
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
                  }`}
                >
                  {pill}
                </button>
              ))}
            </div>
          </div>

          {filteredProperties.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high p-12 text-center flex flex-col items-center gap-3">
              <Search className="w-10 h-10 text-outline" />
              <h3 className="font-display text-lg font-bold text-primary">
                Nenhum imóvel corresponde aos filtros atuais
              </h3>
              <p className="text-sm text-on-surface-variant max-w-md">
                Ajuste a faixa de preço, localização ou limpe os filtros para visualizar todo o
                catálogo disponível.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-2 px-5 py-2.5 rounded-xl bg-secondary text-on-secondary text-sm font-semibold hover:bg-on-secondary-container transition-colors"
              >
                Limpar Filtros e Mostrar Todos
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-surface-container-lowest rounded-2xl border border-surface-container-high p-4 shadow-sm">
              <div className="lg:col-span-8 relative h-[440px] rounded-xl overflow-hidden bg-surface-container-low border border-surface-container-high">
                <svg className="w-full h-full opacity-50" viewBox="0 0 800 440">
                  <defs>
                    <pattern id="mapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="#c4c6cd"
                        strokeWidth="0.7"
                      />
                    </pattern>
                  </defs>
                  <rect width="800" height="440" fill="url(#mapGrid)" />
                  <path
                    d="M0 160 Q 240 120 480 200 T 800 150"
                    fill="none"
                    stroke="#006c50"
                    strokeWidth="4"
                    strokeOpacity="0.25"
                  />
                  <path
                    d="M120 0 Q 200 220 140 440"
                    fill="none"
                    stroke="#132435"
                    strokeWidth="3"
                    strokeOpacity="0.18"
                  />
                  <path
                    d="M520 0 Q 460 240 580 440"
                    fill="none"
                    stroke="#132435"
                    strokeWidth="3"
                    strokeOpacity="0.18"
                  />
                </svg>

                {filteredProperties.map((p) => {
                  const isSelected = selectedMapProperty?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedMapProperty(p)}
                      style={{ left: `${p.coordinates.x}%`, top: `${p.coordinates.y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-full text-xs font-bold shadow-lg transition-all tabular-nums ${
                        isSelected
                          ? 'bg-secondary text-on-secondary scale-110 z-20 ring-4 ring-secondary/20'
                          : 'bg-primary text-on-primary hover:bg-secondary z-10'
                      }`}
                    >
                      {formatBRL(p.price)}
                    </button>
                  );
                })}

                <div className="absolute bottom-3 left-3 bg-surface-container-lowest/90 backdrop-blur px-3 py-1.5 rounded-lg text-xs font-medium text-primary shadow-sm">
                  Clique em qualquer marcador de valor para visualizar o imóvel
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col gap-3 max-h-[440px] overflow-y-auto">
                {(selectedMapProperty ? [selectedMapProperty] : filteredProperties).map((p) => {
                  const isOwnProperty = Boolean(
                    user.authenticated && user.uid && p.ownerId === user.uid
                  );
                  const canScheduleInspection = isOwnProperty;
                  const rentOrBuyLabel = p.purpose === 'Comprar' ? 'Comprar' : 'Alugar';

                  return (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-surface-container-low border border-surface-container-high flex flex-col gap-2"
                    >
                      <SafeImage
                        src={p.image}
                        alt={p.title}
                        className="w-full h-36 object-cover rounded-lg"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-primary tabular-nums">
                          {formatBRL(p.price)}
                          {p.purpose === 'Comprar' ? '' : '/mês'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isOwnProperty && (
                            <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-semibold">
                              Seu Imóvel
                            </span>
                          )}
                          <span className="text-[11px] font-semibold text-secondary">{p.ref}</span>
                        </div>
                      </div>
                      <h4 className="font-display font-bold text-sm text-primary">{p.title}</h4>
                      <p className="text-xs text-on-surface-variant">{p.location}</p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => navigateTo('detalhes', { propertyId: p.id })}
                          className="py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors"
                        >
                          Ver Detalhes
                        </button>
                        {canScheduleInspection ? (
                          <button
                            type="button"
                            onClick={() => navigateTo('agendamento', { propertyId: p.id })}
                            className="py-2 rounded-lg bg-secondary/10 text-secondary text-xs font-semibold hover:bg-secondary hover:text-on-secondary transition-colors"
                          >
                            Agendar Vistoria
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => navigateTo('detalhes', { propertyId: p.id })}
                            className="py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-on-secondary-container transition-colors"
                          >
                            {rentOrBuyLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {selectedMapProperty && (
                  <button
                    type="button"
                    onClick={() => setSelectedMapProperty(null)}
                    className="text-xs font-semibold text-secondary hover:underline self-start"
                  >
                    Ver todos os imóveis no painel
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={
                viewMode === 'list'
                  ? 'flex flex-col gap-4'
                  : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
              }
            >
              {filteredProperties.map((p) => {
                const isFav = favorites.includes(p.id);
                const isOwnProperty = Boolean(
                  user.authenticated && user.uid && p.ownerId === user.uid
                );
                const canScheduleInspection = isOwnProperty;
                const rentOrBuyLabel = p.purpose === 'Comprar' ? 'Comprar' : 'Alugar';

                return (
                  <div
                    key={p.id}
                    className={`group bg-surface-container-lowest rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden border border-surface-container-high relative ${
                      viewMode === 'list' ? 'flex flex-col md:flex-row' : 'flex flex-col'
                    }`}
                  >
                    {/* Top Left Badges */}
                    <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-secondary text-on-secondary text-[11px] shadow flex items-center gap-1 font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary-fixed animate-pulse" />
                        Disponível
                      </span>
                      {isOwnProperty && (
                        <span className="px-2.5 py-1 rounded-full bg-primary/90 backdrop-blur-sm text-on-primary text-[11px] shadow flex items-center gap-1 font-semibold">
                          <Building2 className="w-3 h-3 text-secondary-fixed" />
                          Seu Imóvel
                        </span>
                      )}
                      {p.furnished && (
                        <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur text-primary text-[11px] shadow font-semibold">
                          Mobiliado
                        </span>
                      )}
                    </div>

                    {/* Favorite Button */}
                    <button
                      type="button"
                      title="Salvar Favorito"
                      onClick={() => toggleFavorite(p.id)}
                      className={`absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur hover:bg-surface-container-lowest transition-colors flex items-center justify-center shadow ${
                        isFav ? 'text-error' : 'text-on-surface hover:text-error'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-error' : ''}`} />
                    </button>

                    {/* Image Container */}
                    <div
                      className={`relative bg-surface-container overflow-hidden ${
                        viewMode === 'list' ? 'w-full md:w-80 h-56 md:h-auto shrink-0' : 'w-full h-56'
                      }`}
                    >
                      <SafeImage
                        src={p.image}
                        alt={p.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute bottom-2 left-2 bg-primary/80 backdrop-blur-sm text-on-primary px-2 py-0.5 rounded text-[11px] font-semibold">
                        {p.ref}
                      </div>
                      <div className="absolute bottom-2 right-2 bg-primary-container/80 backdrop-blur-sm text-on-primary px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{p.photoCount} fotos</span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-5 flex flex-col justify-between flex-1 gap-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-1">
                            <span className="font-display text-xl text-primary font-bold tabular-nums">
                              {formatBRL(p.price)}
                            </span>
                            {p.purpose !== 'Comprar' && (
                              <span className="text-xs text-on-surface-variant">/mês</span>
                            )}
                          </div>
                          {p.guaranteeTag ? (
                            <span className="text-[11px] font-semibold text-secondary bg-secondary-fixed/30 px-2 py-0.5 rounded">
                              {p.guaranteeTag}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded tabular-nums">
                              {p.condoIncluded ? 'Cond. Incluso' : `Cond.: R$ ${p.condo}`}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                          <span className="tabular-nums">IPTU: R$ {p.iptu}/mês</span>
                          <span>•</span>
                          <span className="text-secondary font-medium">
                            {p.condoIncluded ? 'Cond.: Incluso' : p.highlightNote || p.category}
                          </span>
                        </div>

                        <h3 className="font-display text-base text-primary group-hover:text-secondary transition-colors mt-1 font-bold">
                          {p.title}
                        </h3>

                        <div className="flex items-center gap-1 text-on-surface-variant text-xs">
                          <MapPin className="w-4 h-4 text-error shrink-0" />
                          <span className="truncate">{p.location}</span>
                        </div>
                      </div>

                      {/* 4-column Specs Strip */}
                      <div className="grid grid-cols-4 gap-1 py-2 px-2 bg-surface-container-low rounded-xl text-center border border-surface-container-high">
                        <div className="flex flex-col items-center">
                          <BedDouble className="w-4 h-4 text-secondary mb-0.5" />
                          <span className="text-[11px] text-primary font-semibold tabular-nums">
                            {p.bedrooms > 0 ? `${p.bedrooms} Quartos` : 'Conjunto'}
                          </span>
                          <span className="text-[10px] text-on-surface-variant">
                            {p.bedroomsNote}
                          </span>
                        </div>
                        <div className="flex flex-col items-center">
                          <Bath className="w-4 h-4 text-secondary mb-0.5" />
                          <span className="text-[11px] text-primary font-semibold tabular-nums">
                            {p.bathrooms} Banh.
                          </span>
                          <span className="text-[10px] text-on-surface-variant">
                            {p.bathroomsNote}
                          </span>
                        </div>
                        <div className="flex flex-col items-center">
                          <Maximize2 className="w-4 h-4 text-secondary mb-0.5" />
                          <span className="text-[11px] text-primary font-semibold tabular-nums">
                            {p.area} m²
                          </span>
                          <span className="text-[10px] text-on-surface-variant">{p.areaNote}</span>
                        </div>
                        <div className="flex flex-col items-center">
                          <CarFront className="w-4 h-4 text-secondary mb-0.5" />
                          <span className="text-[11px] text-primary font-semibold tabular-nums">
                            {p.parking} Vaga{p.parking !== 1 ? 's' : ''}
                          </span>
                          <span className="text-[10px] text-on-surface-variant">
                            {p.parkingNote}
                          </span>
                        </div>
                      </div>

                      {/* Feature Chips */}
                      <div className="flex flex-wrap gap-1.5">
                        {p.features.slice(0, 3).map((feat) => (
                          <span
                            key={feat}
                            className="px-2 py-0.5 rounded bg-surface-container text-on-surface text-[11px] font-medium flex items-center gap-1"
                          >
                            <Check className="w-3 h-3 text-secondary" />
                            {feat}
                          </span>
                        ))}
                      </div>

                      {/* Bottom CTAs */}
                      <div className="pt-2 border-t border-surface-container-high grid grid-cols-2 gap-2">
                        <a
                          href={`#detalhes-${p.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateTo('detalhes', { propertyId: p.id });
                          }}
                          className="py-2.5 px-2 rounded-xl bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold text-center transition-colors shadow-sm flex items-center justify-center gap-1 whitespace-nowrap"
                        >
                          <span>Ver Detalhes</span>
                          <ArrowRight className="w-4 h-4" />
                        </a>
                        {canScheduleInspection ? (
                          <a
                            href={`#agendamento-${p.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateTo('agendamento', { propertyId: p.id });
                            }}
                            className="py-2.5 px-2 rounded-xl bg-secondary/10 hover:bg-secondary text-secondary hover:text-on-secondary text-xs font-semibold text-center transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                          >
                            <ClipboardCheck className="w-4 h-4" />
                            <span>Agendar Vistoria</span>
                          </a>
                        ) : (
                          <a
                            href={`#negociar-${p.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateTo('detalhes', { propertyId: p.id });
                            }}
                            className="py-2.5 px-2 rounded-xl bg-secondary hover:bg-on-secondary-container text-on-secondary text-xs font-semibold text-center transition-colors shadow-sm flex items-center justify-center gap-1 whitespace-nowrap"
                          >
                            <Receipt className="w-4 h-4" />
                            <span>{rentOrBuyLabel}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          <div className="flex flex-col items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() =>
                showToast(
                  `Mostrando todos os ${filteredProperties.length} imóveis compatíveis do portfólio.`,
                  'info'
                )
              }
              className="px-8 py-3 rounded-xl border border-secondary text-secondary hover:bg-secondary/10 text-sm font-semibold flex items-center gap-2 transition-all shadow-sm"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Carregar Mais Imóveis</span>
            </button>

            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4 bg-surface-container-lowest p-4 rounded-2xl border border-surface-container-high shadow-sm">
              <span className="text-xs text-on-surface-variant tabular-nums">
                Mostrando <strong className="text-primary font-semibold">1 - {filteredProperties.length}</strong> de{' '}
                <strong className="text-primary font-semibold">{properties.length}</strong> imóveis
                disponíveis
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={activePage === 1}
                  onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                  className="p-2 rounded-lg border border-surface-container-highest text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {[1, 2, 3].map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setActivePage(page)}
                    className={`w-9 h-9 rounded-lg text-xs font-semibold transition-colors ${
                      activePage === page
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActivePage((p) => Math.min(3, p + 1))}
                  className="p-2 rounded-lg border border-surface-container-highest text-on-surface-variant hover:bg-surface-container-low transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Testimonials */}
      <section className="w-full px-4 sm:px-8 py-14 bg-surface-container-low border-t border-b border-surface-container-high">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="text-center max-w-2xl mx-auto flex flex-col gap-2">
            <span className="text-secondary text-[11px] uppercase tracking-wider font-semibold">
              Depoimentos &amp; Confiança
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary">
              Quem usa a ImobGestão recomenda
            </h2>
            <p className="text-sm text-on-surface-variant">
              Descubra a opinião de quem já alugou ou administra imóveis com total tranquilidade.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                quote:
                  '"A vistoria de entrada foi impressionante de tão detalhada. Cada detalhe registrado em fotos no aplicativo evitou qualquer dor de cabeça na entrega das chaves."',
                initials: 'MS',
                name: 'Mariana Silveira',
                role: 'Inquilina em Salvador, BA',
                badgeClass: 'bg-secondary/20 text-secondary',
              },
              {
                quote:
                  '"Tenho 5 apartamentos alugados pela plataforma. O repasse das faturas cai rigorosamente no dia correto e os chamados de manutenção são resolvidos pelo sistema."',
                initials: 'RC',
                name: 'Roberto Cardoso',
                role: 'Proprietário em São Paulo, SP',
                badgeClass: 'bg-primary/20 text-primary',
              },
              {
                quote:
                  '"Aprovação do crédito sem fiador em minutos e assinatura do contrato pelo WhatsApp. Entrei no imóvel em 3 dias úteis. Processo impecável!"',
                initials: 'FL',
                name: 'Fernando Lima',
                role: 'Locatário em Barueri, SP',
                badgeClass: 'bg-secondary-fixed text-on-secondary-fixed',
              },
            ].map((item) => (
              <div
                key={item.name}
                className="bg-surface-container-lowest p-6 rounded-2xl border border-surface-container-high shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center text-amber-500 gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-on-surface italic leading-relaxed">{item.quote}</p>
                </div>
                <div className="flex items-center gap-3 pt-3 border-t border-surface-container-high">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${item.badgeClass}`}
                  >
                    {item.initials}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-primary">{item.name}</div>
                    <div className="text-xs text-on-surface-variant">{item.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Institutional Banner / CTA */}
      <section className="w-full px-4 sm:px-8 py-12 bg-surface">
        <div className="max-w-7xl mx-auto">
          <div className="bg-gradient-to-r from-primary to-primary-container text-on-primary rounded-3xl p-6 lg:p-10 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden border border-primary">
            <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-secondary/20 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-start gap-4 z-10 max-w-2xl">
              <div className="w-14 h-14 rounded-2xl bg-secondary text-on-secondary flex items-center justify-center shrink-0 shadow-md">
                <Building2 className="w-7 h-7" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-2xl font-bold text-on-primary">
                  Quer anunciar ou gerenciar seus imóveis?
                </h3>
                <p className="text-sm text-primary-fixed leading-relaxed">
                  Cadastre seu imóvel na ImobGestão com taxa reduzida, garantia de aluguel pontual,
                  gestão completa de vistorias e suporte jurídico especializado.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 z-10 w-full md:w-auto">
              <a
                href="#cadastro-imovel"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('cadastro-imovel');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-secondary text-white text-sm hover:bg-secondary/90 transition-all font-semibold shadow-sm whitespace-nowrap"
              >
                Cadastrar Imóvel
              </a>
              <button
                type="button"
                onClick={() => setSpecialistOpen(true)}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-surface-container-highest/20 hover:bg-surface-container-highest/30 text-on-primary text-xs font-semibold text-center transition-colors border border-on-primary/10 flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Falar com Especialista</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Specialist Contact Modal */}
      {specialistOpen && (
        <div className="fixed inset-0 z-[60] bg-primary/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest w-full max-w-md rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-primary">
                Atendimento Especializado ImobGestão
              </h3>
              <button
                type="button"
                onClick={() => setSpecialistOpen(false)}
                className="p-1 text-on-surface-variant hover:text-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-on-surface-variant">
              Envie sua dúvida sobre captação de imóveis, garantia locatícia ou gestão financeira de
              carteiras.
            </p>
            <textarea
              rows={3}
              value={specialistMsg}
              onChange={(e) => setSpecialistMsg(e.target.value)}
              placeholder="Descreva seu imóvel ou dúvida..."
              className="w-full p-3 bg-surface-container-low rounded-xl text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSpecialistOpen(false)}
                className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpecialistOpen(false);
                  setSpecialistMsg('');
                  showToast('Solicitação enviada! Um consultor entrará em contato em minutos.');
                }}
                className="px-5 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-on-secondary-container"
              >
                Solicitar Contato
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
