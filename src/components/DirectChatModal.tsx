import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, CheckCheck, MessageSquare, Send, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

function formatMessageTime(iso?: string): string {
  if (!iso) return 'Agora';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Agora';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export const DirectChatModal: React.FC = () => {
  const {
    user,
    activeChatThread,
    closeChatThread,
    directMessages,
    sendDirectMessage,
    markThreadMessagesRead,
  } = useApp();

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const threadMessages = useMemo(() => {
    if (!activeChatThread) return [];
    return directMessages.filter(
      (m) =>
        m.imovelId === activeChatThread.imovelId &&
        m.donoId === activeChatThread.donoId &&
        m.interessadoId === activeChatThread.interessadoId
    );
  }, [activeChatThread, directMessages]);

  useEffect(() => {
    if (!activeChatThread || !user.authenticated || !user.uid) return;
    const hasUnreadIncoming = threadMessages.some(
      (m) => !m.lida && m.remetenteId !== user.uid
    );
    if (hasUnreadIncoming) {
      markThreadMessagesRead(activeChatThread);
    }
  }, [activeChatThread, markThreadMessagesRead, threadMessages, user.authenticated, user.uid]);

  useEffect(() => {
    if (!activeChatThread) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChatThread, threadMessages.length]);

  if (!activeChatThread || !user.authenticated || !user.uid) {
    return null;
  }

  const isOwnerSide = user.uid === activeChatThread.donoId;
  const counterpartyName = isOwnerSide
    ? activeChatThread.interessadoNome
    : activeChatThread.donoNome || 'Dono do Imóvel';
  const counterpartyRole = isOwnerSide ? 'Interessado no Imóvel' : 'Dono do Imóvel';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    const ok = await sendDirectMessage(activeChatThread, text);
    setSending(false);
    if (ok) {
      setDraft('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-primary/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={closeChatThread}
    >
      <div
        className="bg-surface-container-lowest text-on-surface w-full max-w-md rounded-2xl shadow-2xl border border-surface-container-high overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-primary text-on-primary px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-display font-bold text-sm truncate">{counterpartyName}</h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary-container text-secondary-fixed font-semibold shrink-0">
                  {counterpartyRole}
                </span>
              </div>
              <p className="text-[11px] text-on-primary-container flex items-center gap-1 truncate">
                <Building2 className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeChatThread.imovelTitulo}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar conversa"
            onClick={closeChatThread}
            className="p-1.5 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary-container transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thread History */}
        <div className="p-4 bg-surface-container-low max-h-80 min-h-[220px] overflow-y-auto flex flex-col gap-2.5">
          {threadMessages.length === 0 ? (
            <div className="my-auto text-center px-4 py-6 flex flex-col items-center gap-2">
              <MessageSquare className="w-8 h-8 text-secondary/70" />
              <p className="text-xs font-semibold text-primary">
                Conversa direta sobre {activeChatThread.imovelTitulo}
              </p>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                Envie sua dúvida, proposta de visita ou negociação diretamente para o dono do
                imóvel.
              </p>
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isMine = msg.remetenteId === user.uid;
              const senderLabel = isMine
                ? 'Você'
                : msg.remetenteId === msg.donoId
                  ? msg.donoNome || 'Dono do Imóvel'
                  : msg.interessadoNome;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[85%] ${isMine ? 'self-end items-end' : 'self-start items-start'}`}
                >
                  <span className="text-[10px] font-semibold text-on-surface-variant mb-0.5 px-1">
                    {senderLabel}
                  </span>
                  <div
                    className={`px-3.5 py-2 rounded-2xl text-xs leading-relaxed shadow-xs ${
                      isMine
                        ? 'bg-secondary text-on-secondary rounded-br-sm'
                        : 'bg-surface-container-lowest text-on-surface border border-surface-container-high rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.texto}</p>
                  </div>
                  <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] text-on-surface-variant tabular-nums">
                    <span>{formatMessageTime(msg.createdAtIso)}</span>
                    {isMine && (
                      <CheckCheck
                        className={`w-3 h-3 ${msg.lida ? 'text-secondary' : 'text-outline'}`}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Reply Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 bg-surface-container-lowest border-t border-surface-container-high flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isOwnerSide
                ? 'Responder ao interessado...'
                : 'Escreva sua mensagem para o dono...'
            }
            maxLength={2000}
            disabled={sending}
            className="flex-1 px-3 py-2 bg-surface-container-low border border-surface-container-highest rounded-xl text-xs text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-secondary/40"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-on-secondary-container disabled:opacity-50 text-on-secondary text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Enviando' : 'Enviar'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
