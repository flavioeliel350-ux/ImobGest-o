import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Plus,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserProfile } from '../types/imob';
import { getCurrentYear } from '../utils/formatters';

type AuthTab = 'login' | 'register';
type AccountProfileType = 'pf' | 'pj';

export const AuthScreen: React.FC = () => {
  const { navigateTo, loginUser, loginWithGoogle, registerUser, showToast } = useApp();

  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Register state
  const [profileType, setProfileType] = useState<AccountProfileType>('pf');
  const [pfName, setPfName] = useState('');
  const [pfCpf, setPfCpf] = useState('');
  const [pfEmail, setPfEmail] = useState('');

  const [pjRazao, setPjRazao] = useState('');
  const [pjCnpj, setPjCnpj] = useState('');
  const [pjEmail, setPjEmail] = useState('');

  const [regPassword, setRegPassword] = useState('');
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [lgpdAccepted, setLgpdAccepted] = useState(true);

  const pwdStrength = useMemo(() => {
    if (!regPassword) return { level: 0, label: 'Força', color: 'text-slate-500' };
    if (regPassword.length < 6) return { level: 1, label: 'Fraca', color: 'text-red-500' };
    if (regPassword.length < 10) return { level: 2, label: 'Média', color: 'text-amber-500' };
    return { level: 3, label: 'Forte', color: 'text-emerald-600' };
  }, [regPassword]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ok = await loginUser(loginEmail, undefined, loginPassword);
      if (ok) navigateTo('inicio');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ok = await loginWithGoogle();
      if (ok) navigateTo('inicio');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const nome = profileType === 'pf' ? pfName.trim() : pjRazao.trim();
      const email = profileType === 'pf' ? pfEmail.trim() : pjEmail.trim();
      const documento = profileType === 'pf' ? pfCpf.trim() : pjCnpj.trim();

      const ok = await registerUser({
        nome,
        email,
        password: regPassword,
        tipoPessoa: profileType === 'pj' ? 'PJ' : 'PF',
        documento,
      });
      if (ok) navigateTo('inicio');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-800 font-sans flex flex-col justify-between selection:bg-emerald-500 selection:text-white relative overflow-x-hidden">
      {/* Background Art */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-[#0e1b29] to-[#132435]" />
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-3xl" />
        <svg className="absolute inset-0 w-full h-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern height="60" id="auth-grid-pattern" patternUnits="userSpaceOnUse" width="60">
              <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#ffffff" strokeWidth="1.2" />
            </pattern>
          </defs>
          <rect fill="url(#auth-grid-pattern)" height="100%" width="100%" />
        </svg>
      </div>

      {/* TopBar */}
      <header className="relative z-10 w-full px-6 py-5 max-w-7xl mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('inicio')}
          className="flex items-center gap-3 group focus:outline-none text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-950/40 group-hover:scale-105 transition-transform duration-200">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-baseline">
              <span className="text-2xl font-black tracking-tight text-white">
                Imob<span className="text-emerald-400">Gestão</span>
              </span>
            </div>
            <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase -mt-1">
              Locação &amp; Gestão
            </p>
          </div>
        </button>

        <div className="flex items-center gap-4 text-xs">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-slate-300 backdrop-blur-md">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="font-medium">Certificado SSL 256-bit</span>
          </div>
          <button
            type="button"
            onClick={() => showToast('Central de Atendimento: suporte@imobgestao.com.br', 'info')}
            className="text-slate-300 hover:text-white transition-colors font-medium"
          >
            Ajuda &amp; FAQ
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-grow flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[480px]">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/80 p-6 sm:p-9 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#132435] via-teal-500 to-emerald-500" />

            {/* Tab Switcher */}
            <div className="bg-slate-100 p-1 rounded-xl flex items-center mb-8 border border-slate-200">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all text-center ${
                  authTab === 'login'
                    ? 'bg-[#132435] text-white shadow-md'
                    : 'text-slate-500 hover:text-[#132435] hover:bg-slate-200/50'
                }`}
              >
                Entrar (Login)
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all text-center ${
                  authTab === 'register'
                    ? 'bg-[#132435] text-white shadow-md'
                    : 'text-slate-500 hover:text-[#132435] hover:bg-slate-200/50'
                }`}
              >
                Criar Conta (Cadastro)
              </button>
            </div>

            {authTab === 'login' ? (
              <section>
                <div className="text-center mb-7">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#132435] tracking-tight">
                    LOGIN
                  </h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Acesse sua conta para gerenciar imóveis e contratos
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      className="block text-sm font-bold text-slate-700 mb-1.5"
                      htmlFor="login-email"
                    >
                      Email:
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <AtSign className="w-5 h-5" />
                      </div>
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="exemplo@imobiliaria.com.br"
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435] focus:border-transparent transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      className="block text-sm font-bold text-slate-700 mb-1.5"
                      htmlFor="login-password"
                    >
                      Senha:
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-5 h-5" />
                      </div>
                      <input
                        id="login-password"
                        type={showLoginPwd ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435] focus:border-transparent transition-all shadow-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPwd((v) => !v)}
                        aria-label="Alternar visualização da senha"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                      >
                        {showLoginPwd ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded text-[#132435] border-slate-300 focus:ring-[#132435]"
                      />
                      <span className="ml-2">Lembrar de mim</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => navigateTo('recuperacao-senha')}
                      className="text-xs font-semibold text-slate-600 hover:text-emerald-600 hover:underline transition-colors"
                    >
                      esqueci minha senha
                    </button>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 px-4 bg-[#132435] hover:bg-[#0f1d2c] active:bg-[#09121c] disabled:opacity-60 text-white font-extrabold tracking-wide rounded-lg shadow-lg hover:shadow-xl transition-all duration-150 flex items-center justify-center gap-2"
                    >
                      <span>{isSubmitting ? 'ENTRANDO...' : 'LOGIN'}</span>
                      <ArrowRight className="w-4 h-4 text-emerald-400" />
                    </button>
                  </div>

                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => setAuthTab('register')}
                      className="w-full py-2.5 px-4 bg-white border border-[#132435] hover:bg-slate-50 text-[#132435] font-bold text-sm rounded-lg transition-colors shadow-sm flex flex-col items-center justify-center"
                    >
                      <span className="text-xs text-slate-600 font-medium">Não tem conta?</span>
                      <span className="text-sm font-bold text-[#132435]">Crie uma!</span>
                    </button>
                  </div>

                  <div className="relative my-4 pt-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-2.5 text-slate-400 font-medium tracking-wider">
                        ou acesse com
                      </span>
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleLogin}
                      className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          fill="#4285F4"
                        />
                        <path
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          fill="#34A853"
                        />
                        <path
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          fill="#FBBC05"
                        />
                        <path
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          fill="#EA4335"
                        />
                      </svg>
                      Entrar com Google
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <section>
                <div className="text-center mb-6">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#132435] tracking-tight">
                    CADASTRO
                  </h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Crie sua conta para gerenciar e acompanhar seus imóveis
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div className="pb-1">
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                      Selecione o tipo de conta:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          {
                            id: 'pf',
                            title: 'Pessoa Física',
                            sub: 'CPF',
                            icon: <User className="w-4 h-4 text-emerald-600" />,
                          },
                          {
                            id: 'pj',
                            title: 'Pessoa Jurídica',
                            sub: 'Empresa / CNPJ',
                            icon: <Building2 className="w-4 h-4 text-emerald-600" />,
                          },
                        ] as const
                      ).map((p) => {
                        const selected = profileType === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setProfileType(p.id)}
                            className={`text-center py-2.5 px-2 rounded-lg border text-xs font-semibold transition-all flex flex-col items-center gap-1 shadow-sm ${
                              selected
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {p.icon}
                            <span className="leading-tight">{p.title}</span>
                            <span className="text-[10px] text-slate-400 font-normal">{p.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {profileType === 'pf' && (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="reg-pf-name"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Nome completo:
                        </label>
                        <input
                          id="reg-pf-name"
                          type="text"
                          required
                          value={pfName}
                          onChange={(e) => setPfName(e.target.value)}
                          placeholder="Ex: Carlos Eduardo Silveira"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-pf-cpf"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          CPF:
                        </label>
                        <input
                          id="reg-pf-cpf"
                          type="text"
                          required
                          value={pfCpf}
                          onChange={(e) => setPfCpf(e.target.value)}
                          placeholder="000.000.000-00"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-pf-email"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          E-mail:
                        </label>
                        <input
                          id="reg-pf-email"
                          type="email"
                          required
                          value={pfEmail}
                          onChange={(e) => setPfEmail(e.target.value)}
                          placeholder="seu.email@exemplo.com"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                        />
                      </div>
                    </div>
                  )}

                  {profileType === 'pj' && (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="reg-pj-razao"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          Razão Social / Nome da Empresa:
                        </label>
                        <input
                          id="reg-pj-razao"
                          type="text"
                          required
                          value={pjRazao}
                          onChange={(e) => setPjRazao(e.target.value)}
                          placeholder="Ex: Imobiliária Primordial Ltda"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-pj-cnpj"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          CNPJ:
                        </label>
                        <input
                          id="reg-pj-cnpj"
                          type="text"
                          required
                          value={pjCnpj}
                          onChange={(e) => setPjCnpj(e.target.value)}
                          placeholder="00.000.000/0001-00"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-pj-email"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          E-mail:
                        </label>
                        <input
                          id="reg-pj-email"
                          type="email"
                          required
                          value={pjEmail}
                          onChange={(e) => setPjEmail(e.target.value)}
                          placeholder="contato@imobiliaria.com.br"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Senha + Indicador de Segurança */}
                  <div>
                    <label
                      className="block text-xs font-bold text-slate-700 mb-1"
                      htmlFor="reg-password"
                    >
                      Senha:
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showRegPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full pl-3.5 pr-10 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#132435]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPwd((v) => !v)}
                        aria-label="Alternar visualização da senha"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                      >
                        {showRegPwd ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <div className="h-1 flex-1 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            pwdStrength.level >= 1
                              ? pwdStrength.level === 1
                                ? 'bg-red-500'
                                : pwdStrength.level === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              : 'bg-slate-200'
                          }`}
                        />
                      </div>
                      <div className="h-1 flex-1 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            pwdStrength.level >= 2
                              ? pwdStrength.level === 2
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                              : 'bg-slate-200'
                          }`}
                        />
                      </div>
                      <div className="h-1 flex-1 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            pwdStrength.level >= 3 ? 'bg-emerald-500' : 'bg-slate-200'
                          }`}
                        />
                      </div>
                      <span className={`text-[10px] font-semibold ml-1 ${pwdStrength.color}`}>
                        {pwdStrength.label}
                      </span>
                    </div>
                  </div>

                  {/* LGPD */}
                  <div className="pt-1">
                    <label className="flex items-start text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={lgpdAccepted}
                        onChange={(e) => setLgpdAccepted(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500"
                      />
                      <span className="ml-2">
                        Declaro que li e concordo com os{' '}
                        <span className="text-emerald-700 underline font-semibold">
                          Termos de Uso
                        </span>{' '}
                        e a{' '}
                        <span className="text-emerald-700 underline font-semibold">
                          Política de Privacidade (LGPD)
                        </span>
                        .
                      </span>
                    </label>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 px-4 bg-[#132435] hover:bg-[#0f1d2c] disabled:opacity-60 text-white font-extrabold tracking-wide rounded-lg shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                      <span>{isSubmitting ? 'CRIANDO CONTA...' : 'CRIAR CONTA'}</span>
                      <Plus className="w-4 h-4 text-emerald-400" />
                    </button>
                  </div>

                  <div className="relative my-3 pt-1">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-2.5 text-slate-400 font-medium tracking-wider">
                        ou crie com
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleGoogleLogin}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        fill="#4285F4"
                      />
                      <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                      />
                      <path
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        fill="#FBBC05"
                      />
                      <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        fill="#EA4335"
                      />
                    </svg>
                    Entrar com Google
                  </button>

                  <div className="pt-1 text-center">
                    <p className="text-xs text-slate-600">
                      Já possui cadastro no sistema?{' '}
                      <button
                        type="button"
                        onClick={() => setAuthTab('login')}
                        className="font-bold text-[#132435] hover:text-emerald-600 hover:underline ml-1"
                      >
                        Faça login
                      </button>
                    </p>
                  </div>
                </form>
              </section>
            )}
          </div>

          <div className="mt-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Ambiente Criptografado • ImobGestão Locação &amp; Gestão Imobiliária</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full py-4 text-center text-xs text-slate-400 border-t border-slate-800/80 bg-slate-950/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {getCurrentYear()} ImobGestão Tecnologias Imobiliárias Ltda. CNPJ 00.000.000/0001-00.</p>
          <div className="flex items-center gap-4 text-slate-400">
            <button
              type="button"
              onClick={() => showToast('Termos Gerais de Uso ImobGestão.', 'info')}
              className="hover:text-emerald-400 transition-colors"
            >
              Termos Gerais
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => showToast('Segurança da Informação certificada SSL/LGPD.', 'info')}
              className="hover:text-emerald-400 transition-colors"
            >
              Segurança da Informação
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => showToast('Suporte Técnico: (11) 4004-8842', 'info')}
              className="hover:text-emerald-400 transition-colors"
            >
              Atendimento Suporte
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
