import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Droplets,
  History,
  ImagePlus,
  Info,
  Loader2,
  MoreVertical,
  Paintbrush,
  Paperclip,
  Plus,
  Send,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { IMAGES } from '../data/mockData';
import { MaintenanceTicket } from '../types/imob';
import { SafeImage } from '../components/SafeImage';

interface PendingPhotoItem {
  id: string;
  url: string;
  file?: File;
  isBlob?: boolean;
}

export const MaintenanceTicketsScreen: React.FC = () => {
  const {
    tickets,
    addTicket,
    sendTicketMessage,
    showToast,
    user,
    uploadUserFile,
    isUploadingFile,
  } = useApp();

  const [selectedCategory, setSelectedCategory] =
    useState<MaintenanceTicket['category']>('hidraulica');
  const [roomInput, setRoomInput] = useState('Banheiro Social');
  const [urgency, setUrgency] = useState<MaintenanceTicket['urgency']>('media');
  const [description, setDescription] = useState('');
  const [attachedPhotos, setAttachedPhotos] = useState<PendingPhotoItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<string>(tickets[0]?.id || '');
  const [chatText, setChatText] = useState('');
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const blobUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const tracked = blobUrlsRef.current;
    return () => {
      tracked.forEach((url) => URL.revokeObjectURL(url));
      tracked.clear();
    };
  }, []);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const activeTicket = tickets.find((t) => t.id === activeTicketId) || tickets[0];
  const activeCount = tickets.filter((t) => t.status !== 'Concluído').length;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTicket?.messages.length]);

  const categories: {
    id: MaintenanceTicket['category'];
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'hidraulica', label: 'Hidráulica', icon: <Droplets className="w-6 h-6" /> },
    { id: 'eletrica', label: 'Elétrica', icon: <Zap className="w-6 h-6" /> },
    { id: 'estrutural', label: 'Estrutural', icon: <Building2 className="w-6 h-6" /> },
    { id: 'outros', label: 'Pintura/Outros', icon: <Paintbrush className="w-6 h-6" /> },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 20 - attachedPhotos.length);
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
      setAttachedPhotos((prev) => [...prev, ...nextItems].slice(0, 20));
    }
    e.target.value = '';
  };

  const handleRemoveAttachedPhoto = (idx: number) => {
    setAttachedPhotos((prev) => {
      const target = prev[idx];
      if (target?.isBlob) {
        URL.revokeObjectURL(target.url);
        blobUrlsRef.current.delete(target.url);
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleResetForm = () => {
    attachedPhotos.forEach((item) => {
      if (item.isBlob) {
        URL.revokeObjectURL(item.url);
        blobUrlsRef.current.delete(item.url);
      }
    });
    setSelectedCategory('hidraulica');
    setRoomInput('');
    setUrgency('media');
    setDescription('');
    setAttachedPhotos([]);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!description.trim()) {
      showToast('Descreva o problema antes de enviar o chamado.', 'error');
      return;
    }
    if (!user.authenticated) {
      showToast('Faça login para abrir um chamado de manutenção.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const finalFotos: string[] = [];
      for (const item of attachedPhotos) {
        if (item.file) {
          const record = await uploadUserFile(item.file, 'manutencao', true);
          if (!record?.downloadUrl) {
            throw new Error('Não foi possível obter a URL da foto enviada.');
          }
          finalFotos.push(record.downloadUrl);
        } else if (item.url) {
          finalFotos.push(item.url);
        }
      }

      const created = await addTicket({
        category: selectedCategory,
        room: roomInput.trim() || 'Área Social',
        urgency,
        description: description.trim(),
        photos: finalFotos,
        fotos: finalFotos,
      });

      attachedPhotos.forEach((item) => {
        if (item.isBlob) {
          URL.revokeObjectURL(item.url);
          blobUrlsRef.current.delete(item.url);
        }
      });

      setActiveTicketId(created.id);
      setDescription('');
      setAttachedPhotos([]);
    } catch (err) {
      console.error('Erro ao enviar chamado de manutenção:', err);
      showToast(err instanceof Error ? err.message : 'Erro ao enviar chamado.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !activeTicket) return;
    sendTicketMessage(activeTicket.id, chatText.trim());
    setChatText('');
  };

  return (
    <div className="flex flex-col w-full">
      {/* Sub-Header / Operational Context Banner */}
      <section className="w-full bg-primary text-on-primary px-6 md:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-container text-secondary-fixed flex items-center justify-center shadow-inner">
            <Wrench className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-on-primary-container text-xs font-semibold uppercase tracking-wider">
              <span>Gestão Predial &amp; Obras</span>
              <span>•</span>
              <span>{user.unit || 'Unidade Urbana'}</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-on-primary tracking-tight">
              Central de Manutenção
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="group flex items-center gap-2 px-4 py-2 bg-primary-container text-on-primary hover:bg-surface-container-highest hover:text-on-surface transition-all rounded-lg"
          >
            <span className="text-sm font-semibold">Meus chamados</span>
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-secondary text-on-secondary text-xs font-semibold tabular-nums">
              {activeCount} ativos
            </span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
          <div className="hidden lg:flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container/60 text-secondary-fixed">
            <BadgeCheck className="w-4 h-4" />
            <span className="text-xs font-semibold">Tempo médio de resposta: 2h</span>
          </div>
        </div>
      </section>

      {/* Main Management Area */}
      <div className="w-full max-w-[1440px] mx-auto p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* LEFT PANEL: Abertura de Novo Chamado */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-surface-container-lowest p-6 md:p-8 rounded-xl shadow-sm flex flex-col gap-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-secondary uppercase tracking-wider font-semibold">
                  Novo Registro
                </span>
                <h2 className="font-display text-xl font-bold text-on-surface mt-0.5">
                  Abrir Novo Chamado de Manutenção
                </h2>
                <p className="text-sm text-on-surface-variant mt-1">
                  Relate a inconformidade na unidade para análise da equipe técnica e encaminhamento
                  do prestador.
                </p>
              </div>
              <Wrench className="w-7 h-7 text-outline-variant shrink-0" />
            </div>

            <form onSubmit={handleCreateTicket} className="flex flex-col gap-5">
              {/* Categoria Selection */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-on-surface">
                    Selecione uma Categoria <span className="text-error">*</span>
                  </label>
                  <span className="text-xs text-on-surface-variant">Classificação técnica</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {categories.map((cat) => {
                    const isActive = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`flex flex-col items-center justify-center p-4 rounded-lg text-center transition-all ${
                          isActive
                            ? 'bg-primary-container text-on-primary shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        <span className={`mb-1.5 ${isActive ? 'text-secondary-fixed' : 'text-outline'}`}>
                          {cat.icon}
                        </span>
                        <span className="text-xs font-semibold">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Urgency & Locality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-on-surface" htmlFor="localizacao">
                    Cômodo / Localização
                  </label>
                  <input
                    id="localizacao"
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    placeholder="Ex: Cozinha, Banheiro Suíte..."
                    className="w-full bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-sm px-4 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-secondary/30"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-on-surface" htmlFor="gravidade">
                    Grau de Urgência
                  </label>
                  <select
                    id="gravidade"
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as MaintenanceTicket['urgency'])}
                    className="w-full bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-sm px-4 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-secondary/30"
                  >
                    <option value="alta">Alta (Impacto imediato no imóvel)</option>
                    <option value="media">Média (Inconformidade localizada)</option>
                    <option value="baixa">Baixa (Reparo preventivo/estético)</option>
                  </select>
                </div>
              </div>

              {/* Descrição */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-on-surface" htmlFor="descricao">
                    Descrição do problema <span className="text-error">*</span>
                  </label>
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {description.length}/500
                  </span>
                </div>
                <textarea
                  id="descricao"
                  rows={4}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva detalhadamente o que aconteceu, ruídos incomuns, tempo de ocorrência e impacto..."
                  className="w-full bg-surface-container-low text-on-surface text-sm p-4 rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/30 transition-all placeholder:text-outline resize-none"
                />
              </div>

              {/* Drop Zone */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-on-surface">Fotos do Problema</label>
                <div className="group relative flex flex-col items-center justify-center p-6 rounded-xl bg-surface-container-low hover:bg-surface-container-high transition-colors cursor-pointer text-center border border-dashed border-outline-variant">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={isSubmitting || isUploadingFile}
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                  />
                  <div className="w-12 h-12 rounded-full bg-surface-container-highest group-hover:scale-105 transition-transform flex items-center justify-center text-primary-container mb-2 shadow-sm">
                    <ImagePlus className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-on-surface">
                    {isSubmitting || isUploadingFile ? 'Enviando fotos...' : 'Adicionar Fotografias'}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    Arraste os arquivos aqui ou clique para buscar do dispositivo (PNG, JPG até 10MB)
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-2.5 mt-1">
                  {attachedPhotos.map((img, idx) => (
                    <div
                      key={img.id}
                      className="relative rounded-lg overflow-hidden h-16 bg-surface-container-high"
                    >
                      <SafeImage src={img.url} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleRemoveAttachedPhoto(idx)}
                        className="absolute top-1 right-1 bg-surface-container-lowest/90 text-on-surface p-0.5 rounded-full hover:bg-error hover:text-on-error transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      setAttachedPhotos((prev) =>
                        [
                          ...prev,
                          { id: `sample-${Date.now()}-${prev.length}`, url: IMAGES.aptoFariaLima },
                        ].slice(0, 20)
                      )
                    }
                    className="rounded-lg h-16 bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline transition-colors disabled:opacity-60"
                    title="Anexar foto de exemplo"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleResetForm}
                  className="px-4 py-2 text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-all rounded-lg disabled:opacity-60"
                >
                  Limpar dados
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingFile}
                  className="flex items-center gap-2 px-6 py-3 bg-primary-container text-on-primary text-sm font-semibold rounded-lg shadow-sm hover:bg-primary transition-all disabled:opacity-60"
                >
                  {isSubmitting || isUploadingFile ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Enviando Problema...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Enviar Problema</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-secondary-container/40 p-4 rounded-xl flex items-center gap-3">
            <Info className="w-6 h-6 text-secondary shrink-0" />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-on-secondary-fixed-variant">
                Atenção em Emergências
              </span>
              <span className="text-xs text-on-secondary-container">
                Para vazamentos graves ou curto-circuito com risco iminente, contate a portaria ou o
                plantão 24h via WhatsApp.
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Chat de Acompanhamento */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Seletor rápido de chamados ativos */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTicketId(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  activeTicket?.id === t.id
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                Chamado #{t.number} • {t.status}
              </button>
            ))}
          </div>

          {activeTicket ? (
            <div className="bg-surface-container-lowest rounded-xl shadow-sm flex flex-col h-[700px] overflow-hidden">
              {/* Chat Header */}
              <div className="p-4 bg-primary-container text-on-primary flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-on-secondary">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold tracking-tight tabular-nums">
                        Chamado #{activeTicket.number}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed text-[10px] uppercase font-bold">
                        {activeTicket.status}
                      </span>
                    </div>
                    <span className="text-xs text-on-primary-container truncate max-w-[240px]">
                      {activeTicket.title}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="p-1.5 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary transition-colors"
                  title="Ver lista de chamados"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>
              </div>

              {/* Chat Metadata Bar */}
              <div className="bg-surface-container px-4 py-2 flex items-center justify-between text-on-surface-variant text-[11px] font-semibold">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-secondary" />
                  Técnico: {activeTicket.technician}
                </span>
                <span>{activeTicket.sla}</span>
              </div>

              {/* Message Feed */}
              <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-4 bg-surface-container-low">
                <div className="flex justify-center my-1">
                  <span className="px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-semibold">
                    {activeTicket.openedAt}
                  </span>
                </div>

                {(activeTicket.fotos || activeTicket.photos || []).length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {(activeTicket.fotos || activeTicket.photos || []).map((photoUrl, idx) => (
                      <div
                        key={`${activeTicket.id}-foto-${idx}`}
                        className="rounded-lg overflow-hidden h-20 bg-surface-container-high border border-surface-container"
                      >
                        <SafeImage
                          src={photoUrl}
                          alt={`Foto ${idx + 1} do chamado`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {activeTicket.messages.map((msg) => {
                  const isClient = msg.sender === 'client';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col max-w-[85%] ${
                        isClient ? 'items-start self-start' : 'items-end self-end'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold mb-1 ${
                          isClient ? 'text-on-surface-variant ml-2' : 'text-primary mr-2'
                        }`}
                      >
                        {msg.senderName}
                      </span>
                      <div
                        className={`p-3.5 rounded-2xl shadow-sm flex flex-col gap-2 ${
                          isClient
                            ? 'bg-surface-container-lowest text-on-surface rounded-tl-sm'
                            : 'bg-primary-container text-on-primary rounded-tr-sm'
                        }`}
                      >
                        <p className="text-sm leading-relaxed">{msg.text}</p>
                        {msg.image && (
                          <div className="w-48 h-32 rounded-lg overflow-hidden">
                            <SafeImage
                              src={msg.image}
                              alt="Evidência enviada"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                      </div>
                      <div
                        className={`flex items-center gap-1 mt-1 text-[11px] text-outline tabular-nums ${
                          isClient ? 'ml-2' : 'mr-2'
                        }`}
                      >
                        <span>{msg.time}</span>
                        {!isClient && <CheckCheck className="w-3.5 h-3.5 text-secondary" />}
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              <div className="p-4 bg-surface-container-lowest border-t border-surface-container">
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      showToast('Envie fotos diretamente pelo painel de abertura ou cole detalhes no chat.', 'info')
                    }
                    className="p-2 text-outline hover:text-on-surface rounded-lg hover:bg-surface-container transition-colors"
                    title="Anexar arquivo"
                  >
                    <Paperclip className="w-5 h-5" />
                  </button>
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Digite algo para o técnico..."
                    className="flex-1 bg-surface-container-low text-on-surface text-sm px-4 py-2.5 rounded-full outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/30 placeholder:text-outline-variant transition-all"
                  />
                  <button
                    type="submit"
                    className="w-10 h-10 rounded-full bg-secondary hover:bg-on-secondary-container text-on-secondary flex items-center justify-center transition-transform active:scale-95 shadow-sm shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
                <div className="flex items-center justify-between mt-1.5 px-1 text-[11px]">
                  <span className="text-outline">Pressione Enter para enviar</span>
                  <span className="text-secondary font-semibold">Canal criptografado</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-xl shadow-sm p-8 flex flex-col items-center justify-center text-center gap-2 border border-surface-container-high min-h-[260px]">
              <Wrench className="w-8 h-8 text-outline mb-1" />
              <span className="font-display text-base font-bold text-on-surface">
                Nenhum chamado registrado
              </span>
              <p className="text-xs text-on-surface-variant max-w-xs">
                Os chamados de manutenção abertos no Firestore aparecerão aqui para acompanhamento
                em tempo real.
              </p>
            </div>
          )}

          {/* Histórico Card */}
          <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-on-surface-variant">
                <History className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-on-surface">Chamados Anteriores</span>
                <span className="text-xs text-on-surface-variant">
                  {tickets.filter((t) => t.status === 'Concluído').length} chamados finalizados e
                  arquivados
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="text-secondary hover:text-on-secondary-container text-xs font-semibold flex items-center gap-0.5"
            >
              Ver histórico <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Lista Completa / Histórico */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-primary/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col">
            <div className="bg-primary-container text-on-primary px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-secondary-fixed" />
                <h3 className="font-display text-base font-bold">
                  Meus Chamados &amp; Histórico de Manutenção
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="text-on-primary-container hover:text-on-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-3 max-h-[70vh] overflow-y-auto">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTicketId(t.id);
                    setShowHistoryModal(false);
                  }}
                  className="text-left p-4 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-primary text-sm tabular-nums">
                        Chamado #{t.number}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          t.status === 'Concluído'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-primary-fixed text-primary'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-on-surface mt-0.5">{t.title}</div>
                    <div className="text-xs text-on-surface-variant mt-0.5">
                      {t.room} • {t.technician}
                    </div>
                  </div>
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${
                      activeTicket?.id === t.id ? 'text-secondary' : 'text-outline-variant'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
