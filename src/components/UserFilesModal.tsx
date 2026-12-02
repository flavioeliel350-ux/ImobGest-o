import React, { useRef, useState } from 'react';
import {
  CloudUpload,
  Eye,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveUserFileDownloadUrl } from '../services/firebaseService';
import type { UserFileCategory, UserFileRecord } from '../types/imob';

interface UserFilesModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<UserFileCategory, string> = {
  imovel: 'Imóvel',
  vistoria: 'Vistoria',
  manutencao: 'Manutenção',
  documento: 'Documento',
  documento_vistoriador: 'Comprovante Vistoriador',
  outros: 'Outros',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUploadDate(iso?: string): string {
  if (!iso) return 'Agora';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Agora';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const UserFilesModal: React.FC<UserFilesModalProps> = ({ open, onClose }) => {
  const { user, userFiles, uploadUserFile, deleteUserFile, isUploadingFile, navigateTo, showToast } =
    useApp();

  const [category, setCategory] = useState<UserFileCategory>('documento');
  const [previewFile, setPreviewFile] = useState<UserFileRecord | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      await uploadUserFile(file, category);
    }
    e.target.value = '';
  };

  const handlePreview = async (file: UserFileRecord) => {
    setLoadingPreviewId(file.id);
    try {
      const resolvedUrl = await resolveUserFileDownloadUrl(file);
      setPreviewFile({ ...file, downloadUrl: resolvedUrl });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível abrir o arquivo.',
        'error'
      );
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const handleDelete = async (file: UserFileRecord) => {
    setDeletingId(file.id);
    try {
      await deleteUserFile(file);
      if (previewFile?.id === file.id) {
        setPreviewFile(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-surface-container-lowest text-on-surface w-full max-w-3xl rounded-2xl shadow-2xl border border-surface-container-high overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-primary text-on-primary flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-secondary/20 text-secondary-fixed flex items-center justify-center">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold leading-tight">
                Meus Arquivos na Nuvem
              </h2>
              <p className="text-[11px] text-on-primary-container">
                {user.authenticated
                  ? `${user.name} (${user.email})`
                  : 'Autentique-se para gerenciar seus arquivos'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar gerenciador de arquivos"
            className="p-1.5 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary-container transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-5">
          {!user.authenticated ? (
            <div className="py-10 text-center flex flex-col items-center gap-3">
              <FolderOpen className="w-10 h-10 text-outline" />
              <p className="text-sm text-on-surface-variant max-w-sm">
                Faça login ou crie sua conta para enviar, visualizar e excluir arquivos pessoais com segurança.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigateTo('login');
                }}
                className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:opacity-95 transition-opacity"
              >
                Acessar Conta / Login
              </button>
            </div>
          ) : (
            <>
              {/* Upload Bar */}
              <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <label htmlFor="user-file-category" className="text-xs font-semibold text-primary">
                    Categoria:
                  </label>
                  <select
                    id="user-file-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as UserFileCategory)}
                    className="bg-surface-container-lowest border border-outline-variant/50 rounded-lg px-3 py-1.5 text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/30"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="file"
                    multiple
                    accept="image/*,application/pdf,text/plain"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingFile}
                    onClick={() => inputRef.current?.click()}
                    className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold flex items-center gap-2 hover:opacity-95 disabled:opacity-60 transition-all shadow-sm"
                  >
                    {isUploadingFile ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Enviando...</span>
                      </>
                    ) : (
                      <>
                        <CloudUpload className="w-4 h-4" />
                        <span>Enviar Arquivo</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Files List */}
              {userFiles.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-outline-variant rounded-xl flex flex-col items-center gap-2">
                  <CloudUpload className="w-8 h-8 text-outline" />
                  <p className="text-sm font-medium text-primary">Nenhum arquivo enviado ainda</p>
                  <p className="text-xs text-on-surface-variant">
                    Envie imagens, PDFs ou documentos (até 10 MB por arquivo).
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {userFiles.map((file) => {
                    const isImage = file.contentType.startsWith('image/');
                    const displayName = file.fileName || file.name;
                    const uploadDateLabel = formatUploadDate(file.uploadedAtIso || file.createdAtIso);
                    return (
                      <div
                        key={file.id}
                        className="p-3 rounded-xl bg-surface-container-lowest border border-surface-container-high shadow-sm flex items-center gap-3"
                      >
                        <div className="w-12 h-12 rounded-lg bg-surface-container flex items-center justify-center overflow-hidden shrink-0">
                          {isImage ? (
                            <img
                              src={file.downloadUrl}
                              alt={displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FileText className="w-5 h-5 text-secondary" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-xs font-semibold text-primary truncate"
                            title={displayName}
                          >
                            {displayName}
                          </p>
                          <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary-container/40 text-on-secondary-fixed-variant font-semibold">
                              {CATEGORY_LABELS[file.category] || 'Outros'}
                            </span>
                            <span className="text-[10px] text-on-surface-variant tabular-nums">
                              {formatFileSize(file.size)}
                            </span>
                            <span className="text-[10px] text-on-surface-variant tabular-nums">
                              • {uploadDateLabel}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Visualizar arquivo"
                            disabled={loadingPreviewId === file.id}
                            onClick={() => void handlePreview(file)}
                            className="p-1.5 rounded-lg text-primary hover:bg-surface-container disabled:opacity-50 transition-colors"
                          >
                            {loadingPreviewId === file.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Excluir arquivo"
                            disabled={deletingId === file.id}
                            onClick={() => void handleDelete(file)}
                            className="p-1.5 rounded-lg text-error hover:bg-error-container/40 disabled:opacity-50 transition-colors"
                          >
                            {deletingId === file.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Inline File Viewer */}
              {previewFile && (
                <div className="mt-2 p-4 rounded-xl bg-surface-container-low border border-surface-container-high flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {previewFile.contentType.startsWith('image/') ? (
                        <ImageIcon className="w-4 h-4 text-secondary shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-secondary shrink-0" />
                      )}
                      <span className="text-xs font-bold text-primary truncate">
                        {previewFile.fileName || previewFile.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={previewFile.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={previewFile.fileName || previewFile.name}
                        onClick={() => showToast('Abrindo arquivo para visualização/download.', 'info')}
                        className="text-[11px] font-semibold text-secondary hover:underline"
                      >
                        Abrir / Baixar
                      </a>
                      <button
                        type="button"
                        onClick={() => setPreviewFile(null)}
                        className="p-1 rounded hover:bg-surface-container"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {previewFile.downloadUrl.startsWith('data:text/plain') ? (
                    <pre className="text-xs text-on-surface p-3 bg-white rounded-lg border border-surface-container whitespace-pre-wrap font-sans">
                      {decodeURIComponent(previewFile.downloadUrl.split(',')[1] || '')}
                    </pre>
                  ) : previewFile.contentType.startsWith('image/') ? (
                    <img
                      src={previewFile.downloadUrl}
                      alt={previewFile.fileName || previewFile.name}
                      className="max-h-72 w-auto mx-auto rounded-lg object-contain bg-white"
                    />
                  ) : previewFile.contentType === 'application/pdf' ? (
                    <iframe
                      src={previewFile.downloadUrl}
                      title={previewFile.fileName || previewFile.name}
                      className="w-full h-72 rounded-lg border border-surface-container bg-white"
                    />
                  ) : (
                    <div className="text-xs text-on-surface-variant p-3 bg-white rounded-lg">
                      Arquivo pronto para download pelo link acima ({previewFile.contentType}).
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
