import React from 'react';
import { Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCurrentYear } from '../utils/formatters';

export const Footer: React.FC = () => {
  const { navigateTo, showToast } = useApp();

  return (
    <footer className="w-full bg-primary-container text-on-primary border-t border-primary/40 py-8 px-6 print:hidden">
      <div className="max-w-7xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-6 border-b border-white/10">
          <button
            type="button"
            onClick={() => navigateTo('inicio')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-secondary to-emerald-400 flex items-center justify-center text-white shadow">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold text-base text-on-primary tracking-tight leading-none">
                ImobGestão
              </span>
              <span className="text-[10px] font-semibold text-secondary-fixed tracking-wider uppercase mt-0.5">
                Locação &amp; Gestão
              </span>
            </div>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-primary-fixed">
            <a
              href="#imoveis"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('inicio');
              }}
              className="hover:text-white transition-colors"
            >
              Imóveis
            </a>
            <a
              href="#faturas"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('faturas');
              }}
              className="hover:text-white transition-colors"
            >
              Minhas Faturas
            </a>
            <a
              href="#vistorias"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('agendamento');
              }}
              className="hover:text-white transition-colors"
            >
              Vistorias
            </a>
            <a
              href="#contratos"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('contratos');
              }}
              className="hover:text-white transition-colors"
            >
              Contratos
            </a>
            <a
              href="#manutencao"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('manutencao');
              }}
              className="hover:text-white transition-colors"
            >
              Manutenção
            </a>
            <a
              href="#cadastro-imovel"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('cadastro-imovel');
              }}
              className="hover:text-white transition-colors"
            >
              Cadastrar Imóvel
            </a>
            <a
              href="#login"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('login');
              }}
              className="hover:text-white transition-colors"
            >
              Entrar / Acesso
            </a>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-primary-container">
          <p>© {getCurrentYear()} ImobGestão Tecnologia Imobiliária. Todos os direitos reservados.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => showToast('Termos de Uso disponíveis para download em PDF.', 'info')}
              className="hover:text-white transition-colors"
            >
              Termos de Uso
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => showToast('Política de Privacidade LGPD (Lei nº 13.709/18) ativa.', 'info')}
              className="hover:text-white transition-colors"
            >
              Privacidade
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => navigateTo('manutencao')}
              className="hover:text-white transition-colors"
            >
              Suporte
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
