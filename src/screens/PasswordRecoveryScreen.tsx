import React, { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  Send,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sendResetPasswordEmail } from '../lib/firebaseClient';

export const PasswordRecoveryScreen: React.FC = () => {
  const { navigateTo, showToast } = useApp();

  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = email.trim();
    if (!target || !target.includes('@')) {
      showToast('Informe um endereço de e-mail válido.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await sendResetPasswordEmail(target);
      setSentTo(target);
      showToast('E-mail de redefinição enviado pelo Firebase Authentication!');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const msg =
        code === 'auth/invalid-email'
          ? 'Informe um e-mail válido.'
          : code === 'auth/user-not-found'
            ? 'Nenhuma conta encontrada para este e-mail.'
            : 'Não foi possível enviar o link de redefinição.';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center">
      <div className="relative w-full min-h-screen py-8 px-4 md:px-8 flex items-center justify-center bg-primary overflow-hidden">
        {/* Background Pattern & Ambient Glows */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <svg
            className="w-full h-full text-primary-fixed-dim/20"
            height="100%"
            width="100%"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern height="48" id="recup-grid-pattern" patternUnits="userSpaceOnUse" width="48">
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke="currentColor"
                  strokeDasharray="2 4"
                  strokeWidth="0.8"
                />
                <circle cx="0" cy="0" fill="currentColor" opacity="0.6" r="1.5" />
              </pattern>
            </defs>
            <rect fill="url(#recup-grid-pattern)" height="100%" width="100%" />
          </svg>
        </div>
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-tertiary-fixed-dim/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-xl mx-auto">
          {/* Top Brand Bar */}
          <div className="mb-6 flex items-center justify-between px-1 text-on-primary">
            <button
              type="button"
              onClick={() => navigateTo('inicio')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-10 h-10 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container shadow-md">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <div className="font-display text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                  <span>ImobGestão</span>
                </div>
                <p className="text-[11px] text-outline-variant tracking-wider uppercase font-semibold">
                  Locação &amp; Gestão Patrimonial
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 text-secondary-fixed text-[11px] font-semibold bg-secondary/10 px-3 py-1 rounded-full">
              <span className="inline-block w-2 h-2 rounded-full bg-secondary-container animate-pulse" />
              <span>Firebase Auth</span>
            </div>
          </div>

          {/* Card */}
          <div className="bg-surface-container-lowest text-on-surface rounded-xl shadow-xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-primary via-secondary to-primary-container" />

            <div className="p-6 md:p-8 flex flex-col gap-6">
              <div>
                <div className="flex items-center gap-2 mb-1 text-secondary">
                  <Lock className="w-4 h-4" />
                  <span className="text-xs uppercase tracking-wider font-semibold">
                    Fluxo de Autenticação Segura
                  </span>
                </div>
                <h1 className="font-display text-2xl md:text-3xl font-bold text-primary tracking-tight">
                  Recuperar Senha de Acesso
                </h1>
                <p className="text-sm text-on-surface-variant mt-1">
                  Informe seu e-mail cadastrado para receber um link seguro de redefinição de senha.
                </p>
              </div>

              {sentTo && (
                <div className="bg-secondary-container/25 rounded-xl p-4 flex items-start gap-4 shadow-sm">
                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-on-secondary shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-display text-sm font-bold text-on-secondary-fixed-variant">
                      Link de Redefinição Enviado
                    </span>
                    <p className="text-xs text-on-secondary-fixed-variant leading-relaxed">
                      Enviamos as instruções para{' '}
                      <strong className="font-semibold text-primary">{sentTo}</strong>. Verifique sua
                      caixa de entrada e spam.
                    </p>
                  </div>
                </div>
              )}

              {/* Recovery Form */}
              <form onSubmit={handleDispatch} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs text-primary font-semibold flex items-center gap-1"
                    htmlFor="recovery-email"
                  >
                    <span>E-mail cadastrado</span>
                    <span className="text-error font-bold">*</span>
                  </label>
                  <div className="relative flex items-center rounded-lg bg-surface-container-low focus-within:bg-surface-container-lowest transition-colors shadow-sm">
                    <div className="absolute left-3 flex items-center pointer-events-none text-outline">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      id="recovery-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seu.email@exemplo.com"
                      className="w-full bg-transparent pl-10 pr-10 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none"
                    />
                    <span className="pr-3 text-secondary flex items-center">
                      <BadgeCheck className="w-4 h-4" />
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-primary hover:bg-primary-container active:scale-[0.99] disabled:opacity-60 text-on-primary text-sm font-semibold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-all shadow-md group"
                >
                  <span>
                    {submitting ? 'Enviando link...' : 'Enviar Link de Recuperação'}
                  </span>
                  <Send className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </form>

              <div className="flex flex-col gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigateTo('login')}
                  className="w-full py-2.5 px-4 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar para a tela de Login</span>
                </button>
              </div>
            </div>

            <div className="bg-surface-container-high/60 px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-on-surface-variant text-xs">
                <ShieldCheck className="w-4 h-4 text-secondary" />
                <span>
                  Autenticação protegida via <strong>Firebase Auth</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-on-surface-variant text-xs">
                <Shield className="w-4 h-4 text-outline" />
                <span>
                  Conformidade com a <strong>LGPD (Lei 13.709/18)</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
