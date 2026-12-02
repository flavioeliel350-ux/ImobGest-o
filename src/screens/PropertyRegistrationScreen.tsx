import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronRight,
  CloudUpload,
  Eye,
  LayoutGrid,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IMAGES } from '../data/mockData';
import { SafeImage } from '../components/SafeImage';
import { PropertyCategory, PropertyPurpose } from '../types/imob';
import { parseCurrencyInput } from '../utils/formatters';
import { formatFirebaseErrorMessage } from '../services/firebaseService';

interface PendingPhotoItem {
  id: string;
  url: string;
  file?: File;
  isBlob?: boolean;
}

export const PropertyRegistrationScreen: React.FC = () => {
  const {
    addProperty,
    navigateTo,
    showToast,
    user,
    uploadUserFile,
  } = useApp();

  const [tipo, setTipo] = useState<PropertyCategory>('Apartamento');
  const [finalidade, setFinalidade] = useState<'Aluguel' | 'Venda' | 'Venda / Aluguel'>('Aluguel');
  const [preco, setPreco] = useState('3.850,00');
  const [endereco, setEndereco] = useState('Av. Brigadeiro Faria Lima, 2230');
  const [estado, setEstado] = useState('SP');
  const [cidade, setCidade] = useState('São Paulo');
  const [bairro, setBairro] = useState('Itaim Bibi');
  const [quartos, setQuartos] = useState(2);
  const [banheiros, setBanheiros] = useState(2);
  const [cozinhaEquipada, setCozinhaEquipada] = useState(true);
  const [garagem, setGaragem] = useState(1);
  const [descricao, setDescricao] = useState(
    'Apartamento reformado com excelente incidência de luz natural, acabamento moderno em porcelanato, sacada envidraçada integrada e armários planejados.'
  );
  const [photos, setPhotos] = useState<PendingPhotoItem[]>([
    { id: 'sample-0', url: IMAGES.aptoFariaLima },
    { id: 'sample-1', url: IMAGES.studioCompacto },
    { id: 'sample-2', url: IMAGES.casaModerna },
  ]);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const tracked = blobUrlsRef.current;
    return () => {
      tracked.forEach((url) => URL.revokeObjectURL(url));
      tracked.clear();
    };
  }, []);

  const progress = useMemo(() => {
    let score = 0;
    if (tipo) score += 15;
    if (finalidade) score += 10;
    if (preco.trim()) score += 15;
    if (endereco.trim()) score += 15;
    if (estado) score += 10;
    if (cidade.trim()) score += 10;
    if (bairro.trim()) score += 10;
    if (descricao.trim().length > 20) score += 10;
    if (photos.length > 0) score += 5;
    return Math.min(100, score);
  }, [tipo, finalidade, preco, endereco, estado, cidade, bairro, descricao, photos.length]);

  const handleFileAdd = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 20 - photos.length);
    const picked = Array.from(files).slice(0, remainingSlots);
    const nextItems: PendingPhotoItem[] = picked.map((file, idx) => {
      const objectUrl = URL.createObjectURL(file);
      blobUrlsRef.current.add(objectUrl);
      return {
        id: `local-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        url: objectUrl,
        file,
        isBlob: true,
      };
    });
    if (nextItems.length > 0) {
      setPhotos((prev) => [...prev, ...nextItems].slice(0, 20));
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target?.isBlob) {
        URL.revokeObjectURL(target.url);
        blobUrlsRef.current.delete(target.url);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleAddSamplePhoto = () => {
    const pool = Object.values(IMAGES);
    const nextUrl = pool[photos.length % pool.length];
    setPhotos((prev) =>
      [
        ...prev,
        { id: `sample-${Date.now()}-${prev.length}`, url: nextUrl },
      ].slice(0, 20)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!user.authenticated) {
      const msg = 'Faça login para cadastrar imóveis no Cloud Firestore.';
      setSubmitError(msg);
      showToast(msg, 'error');
      navigateTo('login');
      return;
    }

    const numericPrice = parseCurrencyInput(preco) || 3850;
    const mappedPurpose: PropertyPurpose = finalidade === 'Venda' ? 'Comprar' : 'Alugar';

    setSubmitError(null);
    setLoading(true);
    try {
      const finalFotos: string[] = [];
      for (const item of photos) {
        if (item.file) {
          const record = await uploadUserFile(item.file, 'imovel', true);
          if (!record?.downloadUrl) {
            throw new Error('Não foi possível obter a URL da foto enviada.');
          }
          finalFotos.push(record.downloadUrl);
        } else if (item.url) {
          finalFotos.push(item.url);
        }
      }

      const cover = finalFotos[0] || IMAGES.aptoFariaLima;
      const galleryLabels = ['Fachada / Sala', 'Quartos', 'Área Social', 'Acabamentos'];
      const gallery =
        finalFotos.length > 0
          ? finalFotos.slice(0, 4).map((imgUrl, idx) => ({
              label: galleryLabels[idx] || `Foto ${idx + 1}`,
              image: imgUrl,
            }))
          : [{ label: 'Fachada / Sala', image: IMAGES.aptoFariaLima }];

      await addProperty({
        title: `${tipo} em ${bairro || cidade}`,
        category: tipo,
        purpose: mappedPurpose,
        price: numericPrice,
        iptu: Math.round(numericPrice * 0.05),
        condo: tipo === 'Casa Residencial' ? 0 : Math.round(numericPrice * 0.16),
        condoIncluded: tipo === 'Casa Residencial',
        location: `${endereco || bairro} • ${cidade} - ${estado}`,
        neighborhood: bairro || 'Centro',
        city: cidade || 'São Paulo',
        state: estado || 'SP',
        bedrooms: quartos,
        bedroomsNote: quartos > 1 ? '1 suíte' : 'Integrado',
        bathrooms: banheiros,
        bathroomsNote: 'Moderno',
        area: Math.max(40, quartos * 35 + 18),
        areaNote: 'Útil',
        parking: garagem,
        parkingNote: garagem > 0 ? 'Coberta' : 'Sem vaga',
        photoCount: finalFotos.length,
        image: cover,
        fotos: finalFotos,
        gallery,
        status: 'disponivel',
        exclusive: false,
        guaranteeTag: 'Sem Fiador',
        features: [
          cozinhaEquipada ? 'Cozinha Planejada' : 'Cozinha Ampla',
          'Vistoria Digital',
          'Contrato Eletrônico',
        ],
        description:
          descricao ||
          'Imóvel cadastrado com documentação verificada e pronto para vistoria digital ImobGestão.',
        brokerName: user.name || 'ImobGestão',
        brokerCreci: user.creciOrReg || 'CRECI-SP',
        coordinates: { x: 35 + Math.floor(Math.random() * 40), y: 25 + Math.floor(Math.random() * 45) },
      });

      photos.forEach((item) => {
        if (item.isBlob) {
          URL.revokeObjectURL(item.url);
          blobUrlsRef.current.delete(item.url);
        }
      });

      navigateTo('inicio');
    } catch (err) {
      console.error('Erro no cadastro de imóvel:', err);
      const msg = formatFirebaseErrorMessage(err, 'Erro ao cadastrar imóvel.');
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col w-full">
      <div className="p-4 sm:p-8 flex flex-col gap-6 max-w-7xl mx-auto w-full">
        {/* Top Breadcrumb & Status Ribbon */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1 text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
              <span>Gestão Patrimonial</span>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-secondary">Novo Registro</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
              Cadastro de Imóvel
            </h1>
          </div>

          <div className="bg-surface-container-lowest px-4 py-2.5 rounded-xl shadow-sm border border-surface-container-high flex items-center gap-4">
            <div className="flex flex-col text-right">
              <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Progresso de Preenchimento
              </span>
              <span className="font-display text-base text-secondary font-bold tabular-nums">
                {progress}%
              </span>
            </div>
            <div className="w-24 bg-surface-container-high h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-secondary h-full rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form Section (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            <form
              onSubmit={handleSubmit}
              className="bg-surface-container-lowest p-6 sm:p-8 rounded-xl shadow-sm border border-surface-container-high flex flex-col gap-8"
            >
              {/* Etapa 1 */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <h2 className="font-display text-base font-bold text-primary">
                      Classificação e Valores
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded">
                    Etapa 1 de 3
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="tipo-imovel">
                      Tipo de imóvel <span className="text-error">*</span>
                    </label>
                    <select
                      id="tipo-imovel"
                      value={tipo}
                      onChange={(e) => setTipo(e.target.value as PropertyCategory)}
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all cursor-pointer"
                    >
                      <option value="Apartamento">Apartamento</option>
                      <option value="Casa Residencial">Casa Residencial</option>
                      <option value="Cobertura Duplex">Cobertura Duplex</option>
                      <option value="Sala Comercial">Comercial / Sala</option>
                      <option value="Terreno / Lote">Terreno / Lote</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="finalidade">
                      Finalidade <span className="text-error">*</span>
                    </label>
                    <select
                      id="finalidade"
                      value={finalidade}
                      onChange={(e) =>
                        setFinalidade(
                          e.target.value as 'Aluguel' | 'Venda' | 'Venda / Aluguel'
                        )
                      }
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all cursor-pointer"
                    >
                      <option value="Aluguel">Aluguel</option>
                      <option value="Venda">Venda</option>
                      <option value="Venda / Aluguel">Venda / Aluguel</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="preco-imovel">
                      Preço Aluguel/Venda <span className="text-error">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs text-on-surface-variant font-semibold">
                        R$
                      </span>
                      <input
                        id="preco-imovel"
                        type="text"
                        required
                        value={preco}
                        onChange={(e) => setPreco(e.target.value)}
                        placeholder="0,00"
                        className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg pl-9 pr-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Etapa 2 */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <h2 className="font-display text-base font-bold text-primary">
                      Localização e Endereço
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded">
                    Etapa 2 de 3
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-8 flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="endereco">
                      Endereço Completo <span className="text-error">*</span>
                    </label>
                    <input
                      id="endereco"
                      type="text"
                      required
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      placeholder="Ex.: Rua, Avenida, Logradouro, Número"
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all"
                    />
                  </div>
                  <div className="md:col-span-4 flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="estado">
                      Estado (UF) <span className="text-error">*</span>
                    </label>
                    <select
                      id="estado"
                      value={estado}
                      onChange={(e) => setEstado(e.target.value)}
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all cursor-pointer"
                    >
                      <option value="SP">São Paulo (SP)</option>
                      <option value="BA">Bahia (BA)</option>
                      <option value="RJ">Rio de Janeiro (RJ)</option>
                      <option value="MG">Minas Gerais (MG)</option>
                      <option value="PR">Paraná (PR)</option>
                      <option value="SC">Santa Catarina (SC)</option>
                      <option value="RS">Rio Grande do Sul (RS)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="cidade">
                      Cidade <span className="text-error">*</span>
                    </label>
                    <input
                      id="cidade"
                      type="text"
                      required
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      placeholder="Digite a cidade"
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-on-surface" htmlFor="bairro">
                      Bairro <span className="text-error">*</span>
                    </label>
                    <input
                      id="bairro"
                      type="text"
                      required
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      placeholder="Digite o bairro"
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:bg-surface-container transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Etapa 3 */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary flex items-center justify-center">
                      <LayoutGrid className="w-4 h-4" />
                    </div>
                    <h2 className="font-display text-base font-bold text-primary">
                      Cômodos e Estrutura
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded">
                    Etapa 3 de 3
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      Quartos
                    </span>
                    <div className="flex items-center justify-between mt-1">
                      <button
                        type="button"
                        onClick={() => setQuartos((v) => Math.max(0, v - 1))}
                        className="w-8 h-8 rounded bg-surface-container-highest hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-display text-base text-primary font-bold tabular-nums">
                        {quartos}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuartos((v) => v + 1)}
                        className="w-8 h-8 rounded bg-surface-container-highest hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      Banheiros
                    </span>
                    <div className="flex items-center justify-between mt-1">
                      <button
                        type="button"
                        onClick={() => setBanheiros((v) => Math.max(1, v - 1))}
                        className="w-8 h-8 rounded bg-surface-container-highest hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-display text-base text-primary font-bold tabular-nums">
                        {banheiros}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBanheiros((v) => v + 1)}
                        className="w-8 h-8 rounded bg-surface-container-highest hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-surface-container-low p-4 rounded-xl flex flex-col justify-between">
                    <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      Cozinha
                    </span>
                    <div className="flex items-center justify-between mt-1">
                      <span
                        className={`text-sm font-bold ${
                          cozinhaEquipada ? 'text-secondary' : 'text-on-surface-variant'
                        }`}
                      >
                        {cozinhaEquipada ? 'Sim' : 'Não'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCozinhaEquipada((v) => !v)}
                        aria-label="Alternar cozinha equipada"
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                          cozinhaEquipada ? 'bg-secondary' : 'bg-outline-variant'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition mt-0.5 ${
                            cozinhaEquipada ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="bg-surface-container-low p-4 rounded-xl flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      Garagem (vagas)
                    </span>
                    <div className="flex items-center justify-between mt-1">
                      <button
                        type="button"
                        onClick={() => setGaragem((v) => Math.max(0, v - 1))}
                        className="w-8 h-8 rounded bg-surface-container-highest hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-display text-base text-primary font-bold tabular-nums">
                        {garagem}
                      </span>
                      <button
                        type="button"
                        onClick={() => setGaragem((v) => v + 1)}
                        className="w-8 h-8 rounded bg-surface-container-highest hover:bg-surface-container text-on-surface flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-on-surface" htmlFor="descricao">
                    Descrição detalhada
                  </label>
                  <span className="text-[11px] text-on-surface-variant tabular-nums">
                    {descricao.length} / 500 caracteres
                  </span>
                </div>
                <textarea
                  id="descricao"
                  rows={4}
                  maxLength={500}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Descreva as características do imóvel, acabamentos, sol da manhã, armários embutidos e proximidade ao transporte público..."
                  className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg p-4 focus:outline-none focus:bg-surface-container transition-all resize-none"
                />
                <p className="text-xs text-on-surface-variant">
                  Dica: Anúncios com descrições detalhadas de condomínio e infraestrutura convertem
                  até 40% mais rápido.
                </p>
              </div>

              {/* Photos Dropzone */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-on-surface">Fotos do Imóvel</label>
                <label className="border-2 border-dashed border-outline-variant hover:border-secondary bg-surface-container-low hover:bg-surface-container rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={loading}
                    onChange={(e) => {
                      setSubmitError(null);
                      handleFileAdd(e.target.files);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                  <div className="w-12 h-12 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center mb-2">
                    <CloudUpload className="w-6 h-6" />
                  </div>
                  <span className="font-display text-base font-bold text-primary mb-1">
                    {loading
                      ? 'Enviando fotos para o Firebase...'
                      : 'Clique para adicionar fotos'}
                  </span>
                  <p className="text-xs text-on-surface-variant">
                    ou arraste os arquivos de imagem até aqui (salvo no Firebase Storage)
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-on-surface-variant text-[11px] font-medium">
                    <span>PNG, JPG ou WEBP</span>
                    <span>•</span>
                    <span>Até 10MB por arquivo</span>
                    <span>•</span>
                    <span>Máx. 20 fotos</span>
                  </div>
                </label>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className="relative group rounded-lg overflow-hidden h-20 bg-surface-container"
                    >
                      <SafeImage
                        src={photo.url}
                        alt={`Foto ${index + 1} do imóvel`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleRemovePhoto(index)}
                        className="absolute inset-0 bg-primary/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-on-primary"
                        title="Remover foto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      {index === 0 && (
                        <span className="absolute bottom-1 left-1 bg-primary-container/85 text-on-primary text-[9px] font-semibold px-1.5 py-0.5 rounded">
                          Capa
                        </span>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleAddSamplePhoto}
                    className="rounded-lg bg-surface-container-high border-2 border-dashed border-outline-variant flex flex-col items-center justify-center h-20 text-on-surface-variant hover:text-secondary hover:border-secondary cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <Plus className="w-5 h-5" />
                    <span className="text-[10px] font-semibold">Mais fotos</span>
                  </button>
                </div>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-error-container/30 border border-error/30 text-xs font-medium text-error"
                >
                  {submitError}
                </div>
              )}

              {/* Bottom Actions */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-surface-container-high">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => navigateTo('inicio')}
                  className="w-full sm:w-auto px-7 py-2.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-sm font-semibold transition-colors text-center disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-7 py-2.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-secondary-fixed" />
                      <span>Enviando e Cadastrando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-secondary-fixed" />
                      <span>Cadastrar imóvel</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Live Preview (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-5 sticky top-20">
            <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-surface-container-high overflow-hidden">
              <div className="p-4 bg-primary-container text-on-primary flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-secondary-fixed" />
                  <span className="text-sm font-semibold tracking-tight">Prévia do Anúncio</span>
                </div>
                <span className="bg-secondary px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider uppercase text-on-secondary">
                  Rascunho Ativo
                </span>
              </div>

              <div className="relative h-48 w-full bg-surface-container">
                <SafeImage
                  src={photos[0]?.url || IMAGES.aptoFariaLima}
                  alt="Prévia da capa do anúncio"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <span className="bg-primary/80 backdrop-blur-sm text-on-primary text-[11px] font-semibold px-2 py-0.5 rounded">
                    {tipo}
                  </span>
                  <span className="bg-secondary/90 backdrop-blur-sm text-on-secondary text-[11px] px-2 py-0.5 rounded font-semibold">
                    {finalidade}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 bg-inverse-surface/80 backdrop-blur text-inverse-on-surface text-[11px] font-semibold px-2.5 py-1 rounded-lg tabular-nums">
                  {photos.length} Fotos anexadas
                </div>
              </div>

              <div className="p-5 flex flex-col gap-4">
                <div>
                  <span className="text-xs text-on-surface-variant">
                    {bairro}
                    {bairro && cidade ? ', ' : ''}
                    {cidade} - {estado}
                  </span>
                  <h3 className="font-display text-base text-primary font-bold mt-0.5 truncate">
                    {endereco || 'Endereço não informado'}
                  </h3>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="font-display text-xl text-secondary font-bold tabular-nums">
                    R$ {preco || '0,00'}
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    {finalidade === 'Venda' ? ' (à vista)' : '/mês'}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1 bg-surface-container-low rounded-lg p-3 text-center">
                  <div>
                    <span className="text-[10px] font-semibold text-on-surface-variant uppercase block">
                      Quartos
                    </span>
                    <span className="font-display text-sm text-primary font-bold tabular-nums">
                      {quartos}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-on-surface-variant uppercase block">
                      Banh.
                    </span>
                    <span className="font-display text-sm text-primary font-bold tabular-nums">
                      {banheiros}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-on-surface-variant uppercase block">
                      Cozinha
                    </span>
                    <span
                      className={`font-display text-sm font-bold ${
                        cozinhaEquipada ? 'text-secondary' : 'text-on-surface-variant'
                      }`}
                    >
                      {cozinhaEquipada ? 'Sim' : 'Não'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-on-surface-variant uppercase block">
                      Vagas
                    </span>
                    <span className="font-display text-sm text-primary font-bold tabular-nums">
                      {garagem}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    Localização no mapa:
                  </span>
                  <div className="w-full h-28 bg-surface-container rounded-lg relative overflow-hidden flex items-end p-2">
                    <svg className="absolute inset-0 w-full h-full opacity-45" viewBox="0 0 300 110">
                      <path d="M0 55 L300 45" stroke="#006c50" strokeWidth="3" fill="none" />
                      <path d="M120 0 L140 110" stroke="#132435" strokeWidth="2" fill="none" />
                      <circle cx="132" cy="52" r="6" fill="#006c50" />
                    </svg>
                    <div className="relative z-10 bg-surface-container-lowest/90 backdrop-blur px-2.5 py-1 rounded text-[11px] font-semibold text-on-surface flex items-center gap-1 shadow-sm">
                      <MapPin className="w-3.5 h-3.5 text-secondary" />
                      {bairro || cidade} • {estado}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-surface-container p-4 rounded-xl flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <div className="flex flex-col gap-1">
                <span className="text-xs text-primary font-semibold">Garantia ImobGestão</span>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Após a finalização do cadastro, este imóvel passará por auditoria automática de
                  documentação e vistoria digital.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
