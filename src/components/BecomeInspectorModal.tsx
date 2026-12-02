import React, { useRef, useState } from 'react';
import {
  BadgeCheck,
  CloudUpload,
  FileText,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatFirebaseErrorMessage } from '../services/firebaseService';

interface BecomeInspectorModalProps {
  open: boolean;
  onClose: () => void;
}

export const BecomeInspectorModal: React.FC<BecomeInspectorModalProps> = ({ open, onClose }) => {
  const { user, becomeVistoriador, isActivatingVistoriador, showToast } = useApp();

  const [registroProfissional, setRegistroProfissional] = useState('');
  const [areaAtuacao, setAreaAtuacao] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const isEligiblePF = user.authenticated && user.tipoPessoa === 'PF' && !user.isVistoriador;
  const isBusy = loading || isActivatingVistoriador;

  const handleClose = () => {
    if (isBusy) return;
    setSubmitError(null);
    onClose();
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    setSubmitError(null);
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEligiblePF || isBusy) return;

    if (!registroProfissional.trim()) {
      const msg = 'Informe seu número de registro profissional.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!selectedFile) {
      const msg = 'Anexe um arquivo comprobatório antes de continuar.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    setSubmitError(null);
    setLoading(true);
    try {
      await becomeVistoriador({
        registroProfissional: registroProfissional.trim(),
        areaAtuacao: areaAtuacao.trim(),
        file: selectedFile,
      });
      setRegistroProfissional('');
      setAreaAtuacao('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      onClose();
    } catch (err) {
      console.error('Erro no envio de Vistoriador:', err);
      const msg = formatFirebaseErrorMessage(
        err,
        'Não foi possível ativar o perfil de Vistoriador.'
      );
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-surface-container-lowest text-on-surface w-full max-w-lg rounded-2xl shadow-2xl border border-surface-container-high overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-primary text-on-primary flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-secondary/20 text-secondary-fixed flex items-center justify-center">
              <BadgeCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold leading-tight">
                Tornar-se Vistoriador
              </h2>
              <p className="text-[11px] text-on-primary-container">
                Ativação operacional exclusiva para Pessoa Física (CPF)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isBusy}
            aria-label="Fechar modal de vistoriador"
            className="p-1.5 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary-container transition-colors disabled:opacity-60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {!isEligiblePF ? (
            <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-on-surface-variant">
              {user.isVistoriador
                ? 'Sua conta já está ativada como Vistoriador.'
                : 'A ativação como Vistoriador está disponível apenas para contas Pessoa Física (PF).'}
            </div>
          ) : (
            <>
              <div className="p-3 rounded-xl bg-secondary-container/25 border border-secondary/20 flex items-start gap-2.5 text-xs text-primary">
                <ShieldCheck className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                <span>
                  Ao enviar seu registro e comprovante, sua conta será habilitada para receber
                  agendamentos de vistoria e emitir laudos técnicos no ImobGestão.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="vistoriador-registro"
                  className="text-xs font-bold text-primary"
                >
                  Número de registro profissional (CRECI/CREA ou equivalente){' '}
                  <span className="text-error">*</span>
                </label>
                <input
                  id="vistoriador-registro"
                  type="text"
                  required
                  maxLength={64}
                  value={registroProfissional}
                  onChange={(e) => {
                    setSubmitError(null);
                    setRegistroProfissional(e.target.value);
                  }}
                  placeholder="Ex: CREA-SP 50691234 / CRECI 42910-F"
                  className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/40"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="vistoriador-area"
                  className="text-xs font-bold text-primary"
                >
                  Área / Observação de atuação
                </label>
                <textarea
                  id="vistoriador-area"
                  rows={2}
                  maxLength={240}
                  value={areaAtuacao}
                  onChange={(e) => {
                    setSubmitError(null);
                    setAreaAtuacao(e.target.value);
                  }}
                  placeholder="Ex: Vistorias de entrada e saída em imóveis residenciais (São Paulo e Região)"
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/40 resize-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-primary">
                  Comprovante de registro ou habilitação (Imagem ou PDF){' '}
                  <span className="text-error">*</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isBusy}
                  className="w-full p-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-low hover:bg-surface-container transition-colors flex items-center justify-center gap-3 text-left disabled:opacity-60"
                >
                  {selectedFile ? (
                    <>
                      <FileText className="w-5 h-5 text-secondary shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-primary truncate">
                          {selectedFile.name}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Clique para trocar
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <CloudUpload className="w-5 h-5 text-secondary shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-primary">
                          Selecionar arquivo comprobatório
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          JPG, PNG ou PDF (até 10 MB)
                        </p>
                      </div>
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-error-container/30 border border-error/30 text-xs font-medium text-error"
            >
              {submitError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
            <button
              type="button"
              onClick={handleClose}
              disabled={isBusy}
              className="px-4 py-2 rounded-lg bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors disabled:opacity-60"
            >
              Cancelar
            </button>
            {isEligiblePF && (
              <button
                type="submit"
                disabled={isBusy}
                className="px-5 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold flex items-center gap-2 hover:opacity-95 disabled:opacity-60 transition-all shadow-sm"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enviando e Ativando...</span>
                  </>
                ) : (
                  <>
                    <BadgeCheck className="w-4 h-4" />
                    <span>Ativar Conta Vistoriador</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
