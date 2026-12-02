import React, { useState } from 'react';
import {
  BadgeCheck,
  Bell,
  Building2,
  ChevronDown,
  FolderOpen,
  LogOut,
  Menu,
  MessageSquare,
  User,
  X,
  CheckCircle2,
  Wrench,
  FileText,
  LogIn,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DirectMessage, ScreenId } from '../types/imob';
import { BecomeInspectorModal } from './BecomeInspectorModal';
import { DirectChatModal } from './DirectChatModal';
import { UserFilesModal } from './UserFilesModal';

interface NavItem {
  label: string;
  screen: ScreenId;
  dataPath: string;
  matchScreens: ScreenId[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Imóveis',
    screen: 'inicio',
    dataPath: 'imoveis',
    matchScreens: ['inicio', 'detalhes'],
  },
  {
    label: 'Minhas Faturas',
    screen: 'faturas',
    dataPath: 'faturas',
    matchScreens: ['faturas'],
  },
  {
    label: 'Vistorias',
    screen: 'agendamento',
    dataPath: 'vistorias',
    matchScreens: ['agendamento', 'laudo'],
  },
  {
    label: 'Contratos',
    screen: 'contratos',
    dataPath: 'contratos',
    matchScreens: ['contratos'],
  },
  {
    label: 'Manutenção',
    screen: 'manutencao',
    dataPath: 'manutencao',
    matchScreens: ['manutencao'],
  },
  {
    label: 'Financeiro',
    screen: 'financeiro',
    dataPath: 'financeiro',
    matchScreens: ['financeiro'],
  },
  {
    label: 'Cadastrar Imóvel',
    screen: 'cadastro-imovel',
    dataPath: 'cadastro-imovel',
    matchScreens: ['cadastro-imovel'],
  },
];

export const Header: React.FC = () => {
  const {
    currentScreen,
    navigateTo,
    user,
    activeView,
    isPropertyOwner,
    canAccessFinancial,
    becomeInspectorModalOpen,
    setBecomeInspectorModalOpen,
    userFilesModalOpen,
    setUserFilesModalOpen,
    userFiles,
    directMessages,
    unreadMessagesCount,
    openChatThread,
    logoutUser,
    tickets,
    scheduledInspections,
    finInvoices,
    ownerContratos,
  } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNavItems = React.useMemo(
    () => NAV_ITEMS.filter((item) => item.screen !== 'financeiro' || canAccessFinancial),
    [canAccessFinancial]
  );

  const pendingInvoicesCount = canAccessFinancial
    ? finInvoices.filter((f) => f.status !== 'PAID').length +
      ownerContratos.filter((c) => c.status === 'pendente').length
    : 0;
  const activeTickets = tickets.filter((t) => t.status !== 'Concluído');
  const activeTicketsCount = activeTickets.length;
  const upcomingInspections = scheduledInspections.slice(0, 2);
  const totalActiveAlerts =
    activeTicketsCount + pendingInvoicesCount + unreadMessagesCount + upcomingInspections.length;

  const messageThreads = React.useMemo(() => {
    if (!user.authenticated || !user.uid) return [];
    const map = new Map<
      string,
      {
        key: string;
        imovelId: string;
        imovelTitulo: string;
        donoId: string;
        donoNome: string;
        interessadoId: string;
        interessadoNome: string;
        latestMessage: DirectMessage;
        unreadCount: number;
      }
    >();

    for (const msg of directMessages) {
      const key = `${msg.imovelId}::${msg.donoId}::${msg.interessadoId}`;
      const existing = map.get(key);
      const isUnreadIncoming = !msg.lida && msg.remetenteId !== user.uid;
      if (!existing) {
        map.set(key, {
          key,
          imovelId: msg.imovelId,
          imovelTitulo: msg.imovelTitulo,
          donoId: msg.donoId,
          donoNome: msg.donoNome || 'Dono do Imóvel',
          interessadoId: msg.interessadoId,
          interessadoNome: msg.interessadoNome,
          latestMessage: msg,
          unreadCount: isUnreadIncoming ? 1 : 0,
        });
      } else {
        if ((msg.createdAtIso || '') >= (existing.latestMessage.createdAtIso || '')) {
          existing.latestMessage = msg;
        }
        if (msg.donoNome && existing.donoNome === 'Dono do Imóvel') {
          existing.donoNome = msg.donoNome;
        }
        if (isUnreadIncoming) {
          existing.unreadCount += 1;
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if ((b.unreadCount > 0 ? 1 : 0) !== (a.unreadCount > 0 ? 1 : 0)) {
        return b.unreadCount > 0 ? 1 : -1;
      }
      return (b.latestMessage.createdAtIso || '').localeCompare(
        a.latestMessage.createdAtIso || ''
      );
    });
  }, [directMessages, user.authenticated, user.uid]);

  const isPFVistoriador = user.tipoPessoa === 'PF' && Boolean(user.isVistoriador);
  const showBecomeVistoriadorOption =
    user.authenticated && user.tipoPessoa === 'PF' && !user.isVistoriador;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-primary-container text-on-primary shadow-[0_1px_8px_rgba(0,0,0,0.12)] print:hidden">
      <div className="h-16 w-full px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigateTo('inicio');
              setMobileOpen(false);
            }}
            className="flex items-center gap-2.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-fixed rounded-lg pr-1"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-secondary to-emerald-400 flex items-center justify-center text-white shadow-md shrink-0 group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold text-base text-on-primary tracking-tight leading-none whitespace-nowrap">
                Imob<span className="text-secondary-fixed">Gestão</span>
              </span>
              <span className="text-[10px] font-semibold text-on-primary-container tracking-wider uppercase leading-tight whitespace-nowrap">
                Locação &amp; Gestão
              </span>
            </div>
          </button>
        </div>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Navegação principal"
          className="hidden xl:flex items-center gap-1"
        >
          {visibleNavItems.map((item) => {
            const isActive = item.matchScreens.includes(currentScreen);
            return (
              <a
                key={item.screen}
                href={`#${item.dataPath}`}
                data-path={item.dataPath}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(item.screen);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-primary text-on-primary font-semibold shadow-sm'
                    : 'text-on-primary-container hover:text-on-primary hover:bg-primary/70 font-medium'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              aria-label="Notificações e Mensagens"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadMessagesCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[10px] font-bold flex items-center justify-center shadow tabular-nums">
                  {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                </span>
              ) : totalActiveAlerts > 0 ? (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary-fixed" />
              ) : null}
            </button>

            {notifOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setNotifOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface-container-lowest text-on-surface rounded-xl shadow-2xl border border-surface-container-high z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-primary text-on-primary flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-sm">Central de Alertas</span>
                    <div className="flex items-center gap-1.5">
                      {unreadMessagesCount > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-semibold tabular-nums">
                          {unreadMessagesCount}{' '}
                          {unreadMessagesCount === 1 ? 'nova msg' : 'novas msgs'}
                        </span>
                      )}
                      <span className="text-[11px] px-2 py-0.5 rounded bg-secondary text-on-secondary font-semibold tabular-nums">
                        {totalActiveAlerts} ativos
                      </span>
                    </div>
                  </div>
                  <div className="divide-y divide-surface-container max-h-96 overflow-y-auto">
                    {messageThreads.map((thread) => {
                      const isOwner = user.uid === thread.donoId;
                      const senderDisplay = isOwner ? thread.interessadoNome : thread.donoNome;
                      const isUnread = thread.unreadCount > 0;
                      return (
                        <button
                          key={thread.key}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            openChatThread({
                              imovelId: thread.imovelId,
                              imovelTitulo: thread.imovelTitulo,
                              donoId: thread.donoId,
                              donoNome: thread.donoNome,
                              interessadoId: thread.interessadoId,
                              interessadoNome: thread.interessadoNome,
                            });
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-surface-container-low transition-colors flex items-start gap-3 ${
                            isUnread ? 'bg-secondary/5' : ''
                          }`}
                        >
                          <MessageSquare
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isUnread ? 'text-secondary' : 'text-on-surface-variant'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-primary truncate">
                                {senderDisplay}
                              </p>
                              {isUnread && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-on-secondary font-semibold shrink-0 tabular-nums">
                                  {thread.unreadCount} nova{thread.unreadCount > 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-medium text-secondary truncate">
                              {thread.imovelTitulo}
                            </p>
                            <p className="text-[11px] text-on-surface-variant truncate">
                              {thread.latestMessage.remetenteId === user.uid ? 'Você: ' : ''}
                              {thread.latestMessage.texto}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                    {activeTickets.slice(0, 2).map((ticket) => (
                      <button
                        key={ticket.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigateTo('manutencao');
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-surface-container-low transition-colors flex items-start gap-3"
                      >
                        <Wrench className="w-4 h-4 text-secondary mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-primary truncate">
                            Chamado #{ticket.number} • {ticket.status}
                          </p>
                          <p className="text-[11px] text-on-surface-variant truncate">
                            {ticket.title}
                          </p>
                        </div>
                      </button>
                    ))}

                    {upcomingInspections.map((insp) => (
                      <button
                        key={insp.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigateTo(isPFVistoriador ? 'laudo' : 'agendamento', {
                            inspectionId: insp.id,
                          });
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-surface-container-low transition-colors flex items-start gap-3"
                      >
                        <CheckCircle2 className="w-4 h-4 text-secondary mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-primary truncate">
                            Vistoria {insp.reportCode}
                          </p>
                          <p className="text-[11px] text-on-surface-variant truncate">
                            {insp.propertyTitle} • {insp.dateLabel}
                          </p>
                        </div>
                      </button>
                    ))}

                    {canAccessFinancial && pendingInvoicesCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigateTo('financeiro');
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-surface-container-low transition-colors flex items-start gap-3"
                      >
                        <FileText className="w-4 h-4 text-error mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-primary">
                            {pendingInvoicesCount} faturas aguardando baixa
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
                            Acesse o módulo financeiro para conciliar recebimentos.
                          </p>
                        </div>
                      </button>
                    )}

                    {messageThreads.length === 0 &&
                      activeTickets.length === 0 &&
                      upcomingInspections.length === 0 &&
                      pendingInvoicesCount === 0 && (
                        <div className="px-4 py-6 text-center text-xs text-on-surface-variant">
                          Nenhuma notificação ou alerta pendente no momento.
                        </div>
                      )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="h-5 w-px bg-primary hidden sm:block" />

          {/* User Profile Trigger + Compact Popover */}
          <div className="relative">
            {user.authenticated ? (
              <button
                type="button"
                aria-label="Abrir perfil da conta"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className="flex items-center gap-2 hover:bg-primary/70 transition-colors rounded-lg px-1.5 py-1"
              >
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-on-primary" />
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-[11px] font-semibold text-on-primary leading-tight whitespace-nowrap max-w-[140px] truncate">
                    {user.nome || user.name}
                  </span>
                  <span className="text-[11px] text-on-primary-container leading-tight whitespace-nowrap max-w-[140px] truncate">
                    {user.email}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-on-primary-container hidden md:block" />
              </button>
            ) : (
              <a
                href="#login"
                title="Acessar Perfil / Login"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('login');
                }}
                className="flex items-center gap-2 hover:opacity-90 transition-opacity rounded-lg px-1 py-0.5"
              >
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-on-primary" />
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-[11px] font-semibold text-on-primary leading-tight whitespace-nowrap">
                    {user.name}
                  </span>
                  <span className="text-[11px] text-on-primary-container leading-tight whitespace-nowrap">
                    {user.email}
                  </span>
                </div>
              </a>
            )}

            {user.authenticated && profileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 bg-surface-container-lowest text-on-surface rounded-xl shadow-2xl border border-surface-container-high z-50 overflow-hidden">
                  {/* Account Summary */}
                  <div className="px-4 py-3 bg-primary text-on-primary flex flex-col gap-1">
                    <span className="font-display font-bold text-sm leading-tight truncate">
                      {user.nome || user.name}
                    </span>
                    <span className="text-[11px] text-on-primary-container truncate">
                      {user.email}
                    </span>
                    <div className="flex items-center flex-wrap gap-1.5 mt-1">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-primary-container text-secondary-fixed font-semibold">
                        {user.tipoPessoa === 'PJ' ? 'PJ / CNPJ' : 'PF / CPF'}
                        {user.documento ? ` • ${user.documento}` : ''}
                      </span>
                      {isPFVistoriador && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-secondary text-on-secondary font-semibold inline-flex items-center gap-1">
                          <BadgeCheck className="w-3 h-3" />
                          Vistoriador
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Informative Active View Badge */}
                  <div className="px-4 py-3 border-b border-surface-container">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
                      Visão Atual
                    </span>
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="px-2.5 py-1 rounded-lg bg-secondary text-on-secondary text-[11px] font-semibold shadow-xs">
                        {activeView === 'empresa' ? 'Empresa' : 'Cliente'}
                      </span>
                      {user.tipoPessoa === 'PF' && isPropertyOwner && (
                        <span className="px-2.5 py-1 rounded-lg bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                          Dono dos Imóveis
                        </span>
                      )}
                      {isPFVistoriador && (
                        <span className="px-2.5 py-1 rounded-lg bg-surface-container-high text-primary text-[11px] font-semibold inline-flex items-center gap-1">
                          <BadgeCheck className="w-3.5 h-3.5 text-secondary" />
                          Vistoriador
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Account Actions */}
                  <div className="p-2 flex flex-col gap-1">
                    {showBecomeVistoriadorOption && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setBecomeInspectorModalOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-lg text-left text-xs font-semibold text-secondary hover:bg-secondary-container/30 transition-colors flex items-center gap-2"
                      >
                        <BadgeCheck className="w-4 h-4 shrink-0" />
                        <span>Tornar-se Vistoriador</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setUserFilesModalOpen(true);
                      }}
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-primary hover:bg-surface-container-low transition-colors flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        <FolderOpen className="w-4 h-4 text-secondary shrink-0" />
                        <span>Meus Arquivos na Nuvem</span>
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant font-semibold tabular-nums">
                        {userFiles.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logoutUser();
                      }}
                      className="w-full px-3 py-2 rounded-lg text-left text-xs font-semibold text-error hover:bg-error-container/30 transition-colors flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Sair / Terminar Sessão</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Auth Action Button */}
          {user.authenticated ? (
            <button
              type="button"
              aria-label="Sair do Sistema"
              onClick={logoutUser}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary transition-all text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">Sair</span>
            </button>
          ) : (
            <button
              type="button"
              aria-label="Entrar na Conta"
              onClick={() => navigateTo('login')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-secondary text-on-secondary hover:opacity-95 transition-all text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span className="hidden lg:inline">Entrar</span>
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-label="Abrir menu de navegação"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="xl:hidden p-2 rounded-lg text-on-primary-container hover:text-on-primary hover:bg-primary transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileOpen && (
        <div className="xl:hidden bg-primary border-t border-white/10 px-4 py-3 flex flex-col gap-1">
          {visibleNavItems.map((item) => {
            const isActive = item.matchScreens.includes(currentScreen);
            return (
              <a
                key={item.screen}
                href={`#${item.dataPath}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(item.screen);
                  setMobileOpen(false);
                }}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-secondary text-on-secondary font-semibold'
                    : 'text-on-primary-container hover:text-on-primary hover:bg-primary-container'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      )}
      {/* Modais de Conta e Arquivos */}
      <UserFilesModal
        open={userFilesModalOpen}
        onClose={() => setUserFilesModalOpen(false)}
      />
      <BecomeInspectorModal
        open={becomeInspectorModalOpen}
        onClose={() => setBecomeInspectorModalOpen(false)}
      />
      <DirectChatModal />
    </header>
  );
};
