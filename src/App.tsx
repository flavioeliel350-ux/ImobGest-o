/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { Toast } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { getCurrentYear } from './utils/formatters';
import { Building2, CheckCircle2, LogOut, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { HomeCatalogScreen } from './screens/HomeCatalogScreen';
import { PropertyDetailsScreen } from './screens/PropertyDetailsScreen';
import { PropertyRegistrationScreen } from './screens/PropertyRegistrationScreen';
import { InspectionScheduleScreen } from './screens/InspectionScheduleScreen';
import { InspectionReportScreen } from './screens/InspectionReportScreen';
import { MaintenanceTicketsScreen } from './screens/MaintenanceTicketsScreen';
import { MyInvoicesScreen } from './screens/MyInvoicesScreen';
import { ActiveContractsScreen } from './screens/ActiveContractsScreen';
import { FinancialManagementScreen } from './screens/FinancialManagementScreen';
import { AuthScreen } from './screens/AuthScreen';
import { PasswordRecoveryScreen } from './screens/PasswordRecoveryScreen';

const EmailVerificationGate: React.FC = () => {
  const {
    user,
    isVerificationBusy,
    resendVerificationEmailAction,
    checkEmailVerificationAction,
    logoutUser,
  } = useApp();

  return (
    <div className="min-h-screen bg-slate-900 text-slate-800 font-sans flex flex-col justify-between relative overflow-x-hidden">
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-[#0e1b29] to-[#132435]" />
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-3xl" />
      </div>

      <header className="relative z-10 w-full px-6 py-5 max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3 text-left">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-950/40">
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
        </div>

        <button
          type="button"
          onClick={logoutUser}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-200 hover:text-white text-xs font-semibold transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair da conta</span>
        </button>
      </header>

      <main className="relative z-10 flex-grow flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[480px]">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/80 p-6 sm:p-9 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#132435] via-teal-500 to-emerald-500" />

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mb-4">
                <MailCheck className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-extrabold text-[#132435] tracking-tight">
                Confirme seu e-mail
              </h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Para acessar as telas internas do ImobGestão, é necessário confirmar o link de
                verificação enviado para:
              </p>
              <div className="mt-3 px-4 py-2 rounded-lg bg-slate-100 border border-slate-200 text-sm font-bold text-[#132435] break-all">
                {user.email}
              </div>
              <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                Verifique sua caixa de entrada (e também a pasta de spam/lixo eletrônico). Após
                clicar no link de confirmação, clique em &ldquo;Já confirmei meu e-mail&rdquo;.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={isVerificationBusy}
                onClick={() => void checkEmailVerificationAction()}
                className="w-full py-3 px-4 bg-[#132435] hover:bg-[#0f1d2c] disabled:opacity-60 text-white font-extrabold tracking-wide rounded-lg shadow-lg transition-all flex items-center justify-center gap-2 text-sm"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {isVerificationBusy ? 'Verificando...' : 'Já confirmei meu e-mail'}
                </span>
              </button>

              <button
                type="button"
                disabled={isVerificationBusy}
                onClick={() => void resendVerificationEmailAction()}
                className="w-full py-2.5 px-4 bg-white border border-[#132435] hover:bg-slate-50 disabled:opacity-60 text-[#132435] font-bold text-sm rounded-lg transition-colors shadow-sm flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reenviar e-mail de confirmação</span>
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 text-center">
              <button
                type="button"
                onClick={logoutUser}
                className="text-xs font-semibold text-slate-500 hover:text-[#132435] hover:underline transition-colors"
              >
                Entrar com outra conta
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Verificação obrigatória • ImobGestão Locação &amp; Gestão Imobiliária</span>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full py-4 text-center text-xs text-slate-400 border-t border-slate-800/80 bg-slate-950/60 backdrop-blur-md">
        © {getCurrentYear()} ImobGestão Tecnologias Imobiliárias Ltda.
      </footer>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { currentScreen, user } = useApp();
  const requiresEmailVerification = Boolean(user.authenticated && !user.emailVerified);
  const isStandalone =
    requiresEmailVerification ||
    currentScreen === 'login' ||
    currentScreen === 'recuperacao-senha';

  const renderScreen = () => {
    if (requiresEmailVerification && currentScreen !== 'recuperacao-senha') {
      return <EmailVerificationGate />;
    }

    switch (currentScreen) {
      case 'inicio':
        return <HomeCatalogScreen />;
      case 'detalhes':
        return <PropertyDetailsScreen />;
      case 'cadastro-imovel':
        return <PropertyRegistrationScreen />;
      case 'agendamento':
        return <InspectionScheduleScreen />;
      case 'laudo':
        return <InspectionReportScreen />;
      case 'manutencao':
        return <MaintenanceTicketsScreen />;
      case 'faturas':
        return <MyInvoicesScreen />;
      case 'contratos':
        return <ActiveContractsScreen />;
      case 'financeiro':
        return <FinancialManagementScreen />;
      case 'login':
        return <AuthScreen />;
      case 'recuperacao-senha':
        return <PasswordRecoveryScreen />;
      default:
        return <HomeCatalogScreen />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface antialiased">
      {!isStandalone && <Header />}
      <main className={isStandalone ? 'w-full min-h-screen flex-1' : 'w-full min-h-screen pt-16 flex-1 bg-surface'}>
        {renderScreen()}
      </main>
      {!isStandalone && <Footer />}
      <Toast />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
