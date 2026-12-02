import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  Info,
  ListChecks,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatISODateLabelBR,
  getCurrentISODate,
  getCurrentTimeHHMM,
  getMonthNameBR,
} from '../utils/formatters';

interface InspectionTargetOption {
  key: string;
  code: string;
  title: string;
  tenant: string;
  label: string;
  propertyType: 'apartment' | 'house' | 'storefront';
}

function inferPropertyType(title: string): 'apartment' | 'house' | 'storefront' {
  const lower = title.toLowerCase();
  if (lower.includes('sala') || lower.includes('comercial') || lower.includes('loja')) {
    return 'storefront';
  }
  if (lower.includes('casa') || lower.includes('sobrado') || lower.includes('terreno')) {
    return 'house';
  }
  return 'apartment';
}

export const InspectionScheduleScreen: React.FC = () => {
  const {
    user,
    properties,
    contracts,
    selectedProperty,
    scheduledInspections,
    addInspection,
    navigateTo,
    setBecomeInspectorModalOpen,
    showToast,
  } = useApp();

  const isPFVistoriador = user.tipoPessoa === 'PF' && Boolean(user.isVistoriador);
  const ownedProperties = useMemo(
    () => (user.authenticated && user.uid ? properties.filter((p) => p.ownerId === user.uid) : []),
    [properties, user.authenticated, user.uid]
  );
  const isOwnSelectedProperty = Boolean(
    user.authenticated && user.uid && selectedProperty?.ownerId === user.uid
  );
  const canScheduleInspection = isPFVistoriador || isOwnSelectedProperty;

  const [dateInput, setDateInput] = useState<string>(() => getCurrentISODate());
  const [timeSlot, setTimeSlot] = useState<string>(() => getCurrentTimeHHMM());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());

  const { selectedDay, selectedMonth, selectedYear } = useMemo(() => {
    const parts = dateInput.split('-').map(Number);
    if (parts.length === 3 && parts[0] > 0 && parts[1] >= 1 && parts[1] <= 12 && parts[2] >= 1) {
      return { selectedYear: parts[0], selectedMonth: parts[1], selectedDay: parts[2] };
    }
    const now = new Date();
    return {
      selectedYear: now.getFullYear(),
      selectedMonth: now.getMonth() + 1,
      selectedDay: now.getDate(),
    };
  }, [dateInput]);

  const availableTargets = useMemo<InspectionTargetOption[]>(() => {
    const list: InspectionTargetOption[] = [];
    const seenCodes = new Set<string>();

    for (const prop of ownedProperties) {
      seenCodes.add(prop.ref);
      list.push({
        key: `own-${prop.id}`,
        code: prop.ref,
        title: prop.title,
        tenant: user.nome || user.name || 'Proprietário',
        label: `${prop.ref} • ${prop.title} (Seu Imóvel)`,
        propertyType: inferPropertyType(prop.category || prop.title),
      });
    }

    for (const ctr of contracts) {
      if (!isPFVistoriador && !ownedProperties.some((p) => p.ref === ctr.propertyRef)) {
        continue;
      }
      list.push({
        key: `ctr-${ctr.id}`,
        code: ctr.id,
        title: ctr.propertyTitle,
        tenant: ctr.tenantName,
        label: `#${ctr.id} • ${ctr.propertyTitle} (${ctr.tenantName})`,
        propertyType: inferPropertyType(ctr.propertyTitle),
      });
    }

    if (isPFVistoriador) {
      for (const prop of properties) {
        if (seenCodes.has(prop.ref)) continue;
        list.push({
          key: `cat-${prop.id}`,
          code: prop.ref,
          title: prop.title,
          tenant: prop.brokerName || 'Cliente',
          label: `${prop.ref} • ${prop.title}`,
          propertyType: inferPropertyType(prop.category || prop.title),
        });
      }
    }

    return list;
  }, [contracts, isPFVistoriador, ownedProperties, properties, user.name, user.nome]);

  const [contractOption, setContractOption] = useState<string>(() =>
    isOwnSelectedProperty && selectedProperty?.id ? `own-${selectedProperty.id}` : ''
  );
  const [customPropertyTitle, setCustomPropertyTitle] = useState('');
  const [customTenantName, setCustomTenantName] = useState('');

  useEffect(() => {
    if (isOwnSelectedProperty && selectedProperty?.id) {
      setContractOption(`own-${selectedProperty.id}`);
      return;
    }
    if (availableTargets.length > 0 && !availableTargets.some((t) => t.key === contractOption)) {
      setContractOption(availableTargets[0].key);
    } else if (availableTargets.length === 0 && isPFVistoriador) {
      setContractOption('custom');
    }
  }, [availableTargets, contractOption, isOwnSelectedProperty, isPFVistoriador, selectedProperty?.id]);

  const [inspectionType, setInspectionType] = useState<'entrada' | 'saida' | 'periodica'>(
    'entrada'
  );
  const [inspectorName, setInspectorName] = useState<string>(
    () => user.nome || user.name || ''
  );
  const [observations, setObservations] = useState('');

  useEffect(() => {
    const realName = user.nome || user.name || '';
    if (realName && !inspectorName) {
      setInspectorName(realName);
    }
  }, [inspectorName, user.name, user.nome]);

  const selectedTarget = availableTargets.find((t) => t.key === contractOption);

  const hasConflict = useMemo(
    () =>
      scheduledInspections.some(
        (s) =>
          s.year === selectedYear &&
          s.month === selectedMonth &&
          s.day === selectedDay &&
          s.time === timeSlot
      ),
    [scheduledInspections, selectedDay, selectedMonth, selectedYear, timeSlot]
  );

  const handleDateInputChange = (nextDate: string) => {
    setDateInput(nextDate);
    const parts = nextDate.split('-').map(Number);
    if (parts.length === 3 && parts[0] > 0 && parts[1] >= 1 && parts[1] <= 12) {
      setViewYear(parts[0]);
      setViewMonth(parts[1]);
    }
  };

  const handleCalendarDayClick = (day: number) => {
    const iso = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setDateInput(iso);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setDateInput(getCurrentISODate(now));
    setViewMonth(now.getMonth() + 1);
    setViewYear(now.getFullYear());
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isCustom = contractOption === 'custom' || !selectedTarget;
    const title = isCustom ? customPropertyTitle.trim() : selectedTarget.title;
    const tenant = isCustom
      ? customTenantName.trim() || 'Locatário não informado'
      : selectedTarget.tenant;
    const code = isCustom
      ? `#VST-EXT-${selectedYear}`
      : selectedTarget.code;

    if (!title) {
      showToast('Informe ou selecione o imóvel para agendar a vistoria.', 'error');
      return;
    }

    const finalTime = timeSlot || getCurrentTimeHHMM();
    const finalDateIso = dateInput || getCurrentISODate();
    const finalInspector = inspectorName.trim() || user.nome || user.name || 'Vistoriador';

    const created = addInspection({
      propertyTitle: title,
      propertyType: isCustom ? inferPropertyType(title) : selectedTarget.propertyType,
      contractCode: code,
      tenantName: tenant,
      inspectorName: finalInspector,
      day: selectedDay,
      month: selectedMonth,
      year: selectedYear,
      time: finalTime,
      dateLabel: formatISODateLabelBR(finalDateIso, finalTime),
      type: inspectionType,
      status: 'Confirmada',
      observations,
    });

    if (created && isPFVistoriador) {
      navigateTo('laudo', { inspectionId: created.id });
    }
  };

  const calendarGrid = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
    const prevMonthLastDay = new Date(viewYear, viewMonth - 1, 0).getDate();

    const prevDays = Array.from(
      { length: firstDayOfWeek },
      (_, idx) => prevMonthLastDay - firstDayOfWeek + 1 + idx
    );
    const currentDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const remainder = (firstDayOfWeek + daysInMonth) % 7;
    const nextCount = remainder === 0 ? 0 : 7 - remainder;
    const nextDays = Array.from({ length: nextCount }, (_, i) => i + 1);

    let weekdaysCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(viewYear, viewMonth - 1, d).getDay();
      if (dow !== 0 && dow !== 6) weekdaysCount += 1;
    }

    return { daysInMonth, prevDays, currentDays, nextDays, weekdaysCount };
  }, [viewMonth, viewYear]);

  const monthInspections = useMemo(
    () =>
      scheduledInspections.filter((s) => s.year === viewYear && s.month === viewMonth),
    [scheduledInspections, viewMonth, viewYear]
  );

  const occupiedDaysSet = useMemo(
    () => new Set(monthInspections.map((s) => s.day)),
    [monthInspections]
  );

  const kpiStats = useMemo(() => {
    const entradaCount = scheduledInspections.filter((s) => s.type === 'entrada').length;
    const saidaCount = scheduledInspections.filter((s) => s.type === 'saida').length;
    const homologatedCount = scheduledInspections.filter((s) => s.status === 'Homologada').length;
    const completionPct =
      scheduledInspections.length > 0
        ? Math.round((homologatedCount / scheduledInspections.length) * 100)
        : 0;
    return {
      monthCount: monthInspections.length,
      entradaCount,
      saidaCount,
      completionPct,
    };
  }, [monthInspections.length, scheduledInspections]);

  const freeDaysCount = Math.max(0, calendarGrid.daysInMonth - occupiedDaysSet.size);

  return (
    <div className="flex flex-col w-full">
      {/* Teal Sub-header Strip */}
      <div className="w-full bg-secondary text-on-secondary px-4 sm:px-8 py-2.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-5 h-5" />
          <span className="font-display font-semibold text-base tracking-tight text-on-secondary">
            Agendamento de Vistoria
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-secondary-fixed">
            <ShieldCheck className="w-4 h-4" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Módulo Operacional Imobiliário
            </span>
          </div>
          {canScheduleInspection && (
            <button
              type="button"
              onClick={() =>
                document.getElementById('form-agendamento')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="xl:hidden px-3 py-1 rounded bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary transition-all"
            >
              Novo Agendamento
            </button>
          )}
        </div>
      </div>

      {!canScheduleInspection ? (
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-10">
          <div className="max-w-2xl mx-auto bg-surface-container-lowest rounded-2xl shadow-md border border-surface-container-high p-8 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-xl font-bold text-primary">
                Acesso para Donos do Imóvel ou Vistoriadores
              </h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                O agendamento de vistoria é liberado apenas para imóveis de sua propriedade (
                <strong>Seu Imóvel</strong>) ou para contas <strong>Pessoa Física (CPF)</strong>{' '}
                ativadas como <strong>Vistoriador</strong>.
              </p>
            </div>

            {!user.authenticated ? (
              <button
                type="button"
                onClick={() => navigateTo('login')}
                className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:opacity-95 transition-opacity shadow-sm flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Acessar Conta / Login</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {ownedProperties.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo('agendamento', { propertyId: ownedProperties[0].id })
                    }
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors shadow-sm flex items-center gap-2"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Agendar em Meu Imóvel</span>
                  </button>
                )}
                {user.tipoPessoa === 'PF' ? (
                  <button
                    type="button"
                    onClick={() => setBecomeInspectorModalOpen(true)}
                    className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:opacity-95 transition-opacity shadow-sm flex items-center gap-2"
                  >
                    <BadgeCheck className="w-4 h-4" />
                    <span>Tornar-se Vistoriador</span>
                  </button>
                ) : (
                  <div className="px-4 py-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-primary font-medium">
                    Contas <strong>PJ/CNPJ</strong> podem agendar vistorias diretamente nos
                    próprios imóveis cadastrados (<strong>Seu Imóvel</strong>).
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-6">
          {/* Top KPI Ribbon */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  Agendadas neste mês
                </span>
                <span className="font-display text-2xl font-bold text-primary mt-1 tabular-nums">
                  {kpiStats.monthCount}
                </span>
                <span className="text-xs text-secondary flex items-center gap-1 mt-1 font-medium">
                  <TrendingUp className="w-3.5 h-3.5" /> {getMonthNameBR(viewMonth)} / {viewYear}
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center text-primary-container">
                <Calendar className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  Vistorias de Entrada
                </span>
                <span className="font-display text-2xl font-bold text-primary mt-1 tabular-nums">
                  {kpiStats.entradaCount}
                </span>
                <span className="text-xs text-on-surface-variant mt-1">Registradas no Firestore</span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container">
                <LogIn className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  Vistorias de Saída
                </span>
                <span className="font-display text-2xl font-bold text-primary mt-1 tabular-nums">
                  {kpiStats.saidaCount}
                </span>
                <span className="text-xs text-on-surface-variant mt-1">Rescisões e checkouts</span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface">
                <LogOut className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-surface-container-high flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  Taxa de Conclusão
                </span>
                <span className="font-display text-2xl font-bold text-secondary mt-1 tabular-nums">
                  {kpiStats.completionPct}%
                </span>
                <span className="text-xs text-on-surface-variant mt-1">
                  Laudos homologados na conta
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center text-secondary">
                <ShieldCheck className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Main Workspace: Calendar (7 cols) + Form (5 cols) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left: Interactive Calendar + Recent Inspections */}
            <div className="xl:col-span-7 flex flex-col gap-6">
              <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-surface-container-high overflow-hidden">
                <div className="p-4 sm:p-5 bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Mês Anterior"
                        onClick={handlePrevMonth}
                        className="w-9 h-9 rounded-lg bg-surface-container hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        title="Próximo Mês"
                        onClick={handleNextMonth}
                        className="w-9 h-9 rounded-lg bg-surface-container hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                    <div>
                      <span className="font-display text-lg text-primary font-bold">
                        {getMonthNameBR(viewMonth)} {viewYear}
                      </span>
                      <span className="text-xs text-on-surface-variant ml-2">
                        ({calendarGrid.weekdaysCount} dias úteis no mês)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-[11px] font-semibold tabular-nums">
                      <span className="w-2 h-2 rounded-full bg-secondary" /> {freeDaysCount} Livres
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-container-high text-on-surface-variant text-[11px] font-semibold tabular-nums">
                      <span className="w-2 h-2 rounded-full bg-primary" /> {occupiedDaysSet.size}{' '}
                      Ocupados
                    </span>
                    <button
                      type="button"
                      onClick={handleJumpToday}
                      className="px-3 py-1.5 rounded text-primary bg-surface hover:bg-surface-container text-xs font-semibold transition-colors"
                    >
                      Hoje
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 text-center py-2 bg-surface-container-lowest text-on-surface-variant text-xs font-semibold">
                  <div>Dom</div>
                  <div>Seg</div>
                  <div>Ter</div>
                  <div>Qua</div>
                  <div>Qui</div>
                  <div>Sex</div>
                  <div>Sáb</div>
                </div>

                <div className="grid grid-cols-7 gap-px bg-surface-container-low p-px">
                  {calendarGrid.prevDays.map((d) => (
                    <div
                      key={`prev-${d}`}
                      className="min-h-[76px] p-1.5 bg-surface-container-lowest opacity-40 flex flex-col justify-between"
                    >
                      <span className="text-[11px] text-on-surface-variant">{d}</span>
                    </div>
                  ))}

                  {calendarGrid.currentDays.map((day) => {
                    const isSelected =
                      selectedDay === day &&
                      selectedMonth === viewMonth &&
                      selectedYear === viewYear;
                    const dayInspections = monthInspections.filter((s) => s.day === day);
                    const dow = new Date(viewYear, viewMonth - 1, day).getDay();
                    const isWeekend = dow === 0 || dow === 6;
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleCalendarDayClick(day)}
                        className={`min-h-[76px] p-1.5 text-left flex flex-col justify-between transition-colors ${
                          isSelected
                            ? 'bg-surface-container-highest shadow-inner ring-1 ring-inset ring-secondary/40'
                            : isWeekend
                              ? 'bg-surface-container-low hover:bg-surface-container'
                              : 'bg-surface-container-lowest hover:bg-surface-container-low'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={
                              isSelected
                                ? 'w-6 h-6 rounded-full bg-secondary text-on-secondary flex items-center justify-center text-[11px] font-bold tabular-nums'
                                : 'text-xs font-medium text-on-surface tabular-nums'
                            }
                          >
                            {String(day).padStart(2, '0')}
                          </span>
                          {isSelected && (
                            <span className="text-[9px] uppercase font-bold text-secondary hidden sm:inline">
                              Selecionado
                            </span>
                          )}
                        </div>

                        <div className="space-y-1 w-full">
                          {dayInspections.slice(0, 2).map((ev) => (
                            <div
                              key={ev.id}
                              className={`px-1.5 py-0.5 rounded text-[10px] leading-tight truncate font-semibold ${
                                ev.type === 'saida'
                                  ? 'bg-error-container text-on-error-container'
                                  : ev.type === 'entrada'
                                    ? 'bg-secondary-container text-on-secondary-container'
                                    : 'bg-surface-container text-primary'
                              }`}
                            >
                              {ev.time} •{' '}
                              {ev.type === 'entrada'
                                ? 'Entrada'
                                : ev.type === 'saida'
                                  ? 'Saída'
                                  : 'Periódica'}
                            </div>
                          ))}
                          {dayInspections.length > 2 && (
                            <div className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] text-on-surface-variant font-medium">
                              +{dayInspections.length - 2} mais
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}

                  {calendarGrid.nextDays.map((d) => (
                    <div
                      key={`next-${d}`}
                      className="min-h-[76px] p-1.5 bg-surface-container-lowest opacity-40 flex flex-col justify-between"
                    >
                      <span className="text-[11px] text-on-surface-variant">
                        {String(d).padStart(2, '0')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Confirmed Inspections Card */}
              <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-surface-container-high p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ListChecks className="w-5 h-5 text-secondary" />
                    <span className="font-display font-bold text-base text-primary">
                      Vistorias Recentes Confirmadas
                    </span>
                  </div>
                  {isPFVistoriador && scheduledInspections.length > 0 && (
                    <button
                      type="button"
                      onClick={() => navigateTo('laudo')}
                      className="text-xs font-semibold text-secondary hover:text-on-secondary-container transition-colors flex items-center gap-1"
                    >
                      <span>Ver Histórico Completo</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {scheduledInspections.length === 0 ? (
                  <div className="p-6 rounded-xl bg-surface-container-low text-center flex flex-col items-center gap-1.5">
                    <Calendar className="w-6 h-6 text-outline" />
                    <span className="text-sm font-semibold text-primary">
                      Nenhuma vistoria agendada
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Os agendamentos salvos no Cloud Firestore aparecerão aqui.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {scheduledInspections.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center shrink-0">
                            {item.propertyType === 'house' ? (
                              <Home className="w-5 h-5" />
                            ) : item.propertyType === 'storefront' ? (
                              <Store className="w-5 h-5" />
                            ) : (
                              <Building2 className="w-5 h-5" />
                            )}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-primary">
                              {item.propertyTitle}
                            </span>
                            <span className="text-xs text-on-surface-variant">
                              Locatário: {item.tenantName} • Vistoriador: {item.inspectorName}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                          <div className="flex flex-col sm:items-end">
                            <span className="text-xs text-primary font-semibold tabular-nums">
                              {item.dateLabel}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                item.type === 'saida'
                                  ? 'text-error'
                                  : item.type === 'entrada'
                                    ? 'text-secondary'
                                    : 'text-on-surface-variant'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  item.type === 'saida'
                                    ? 'bg-error'
                                    : item.type === 'entrada'
                                      ? 'bg-secondary'
                                      : 'bg-outline'
                                }`}
                              />
                              {item.type === 'entrada'
                                ? 'Vistoria de Entrada'
                                : item.type === 'saida'
                                  ? 'Vistoria de Saída'
                                  : 'Vistoria Periódica'}
                            </span>
                          </div>
                          {isPFVistoriador && (
                            <button
                              type="button"
                              title="Ver Laudo"
                              onClick={() => navigateTo('laudo', { inspectionId: item.id })}
                              className="px-3 py-1.5 rounded bg-surface text-on-surface hover:bg-surface-container-highest text-xs font-semibold transition-colors shadow-xs"
                            >
                              Laudo
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Scheduling Form (5 cols) */}
            <div className="xl:col-span-5 flex flex-col" id="form-agendamento">
              <div className="bg-surface-container-lowest rounded-xl shadow-md border border-surface-container-high overflow-hidden">
                <div className="bg-surface-tint text-on-primary px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarPlus className="w-5 h-5" />
                    <h2 className="font-display text-base text-on-primary font-semibold">
                      Novo agendamento de vistoria
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary text-[11px] font-semibold">
                    Etapa 1/1
                  </span>
                </div>

                <form onSubmit={handleScheduleSubmit} className="p-6 flex flex-col gap-4">
                  {hasConflict && (
                    <div className="p-4 rounded-xl bg-error-container text-on-error-container flex items-start gap-3 shadow-sm">
                      <AlertTriangle className="w-5 h-5 text-error shrink-0 mt-0.5" />
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-error">
                            Atenção: Conflito de Horário Detectado!
                          </span>
                          <span className="px-2 py-0.5 rounded bg-error text-on-error text-[10px] uppercase font-bold">
                            Sobreposição
                          </span>
                        </div>
                        <p className="text-xs text-on-error-container leading-snug">
                          Já existe uma vistoria registrada em sua agenda para{' '}
                          <strong>
                            {String(selectedDay).padStart(2, '0')}/
                            {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                          </strong>{' '}
                          às <strong>{timeSlot}</strong>. Se desejar, escolha outro horário.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-primary" htmlFor="contrato">
                        Imóvel ou contrato vinculado <span className="text-error">*</span>
                      </label>
                      {selectedTarget && (
                        <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                          {selectedTarget.code}
                        </span>
                      )}
                    </div>
                    <select
                      id="contrato"
                      value={contractOption}
                      onChange={(e) => setContractOption(e.target.value)}
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/30 cursor-pointer"
                    >
                      {availableTargets.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                      {isPFVistoriador && (
                        <option value="custom">Outro imóvel / agendamento avulso</option>
                      )}
                    </select>
                    <span className="text-[11px] text-on-surface-variant">
                      Lista gerada com seus imóveis e contratos salvos no Cloud Firestore.
                    </span>
                  </div>

                  {(contractOption === 'custom' || availableTargets.length === 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label
                          className="text-xs font-bold text-primary"
                          htmlFor="custom-property"
                        >
                          Nome / Endereço do Imóvel <span className="text-error">*</span>
                        </label>
                        <input
                          id="custom-property"
                          type="text"
                          required
                          value={customPropertyTitle}
                          onChange={(e) => setCustomPropertyTitle(e.target.value)}
                          placeholder="Ex: Apto 204 - Centro"
                          className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-secondary/30"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label
                          className="text-xs font-bold text-primary"
                          htmlFor="custom-tenant"
                        >
                          Locatário / Solicitante
                        </label>
                        <input
                          id="custom-tenant"
                          type="text"
                          value={customTenantName}
                          onChange={(e) => setCustomTenantName(e.target.value)}
                          placeholder="Nome do responsável"
                          className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-secondary/30"
                        />
                      </div>
                    </div>
                  )}

                  {/* Tipo de Vistoria */}
                  <div className="flex flex-col gap-2 pt-1">
                    <span className="text-xs font-bold text-primary">
                      Tipo de vistoria (Entrada ou Saída) <span className="text-error">*</span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer">
                        <input
                          type="radio"
                          name="tipo_vistoria"
                          checked={inspectionType === 'entrada'}
                          onChange={() => setInspectionType('entrada')}
                          className="accent-secondary"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-primary">
                            Vistoria de entrada
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            Início da vigência
                          </span>
                        </div>
                      </label>
                      <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer">
                        <input
                          type="radio"
                          name="tipo_vistoria"
                          checked={inspectionType === 'saida'}
                          onChange={() => setInspectionType('saida')}
                          className="accent-secondary"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-primary">
                            Vistoria de saída
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            Entrega das chaves
                          </span>
                        </div>
                      </label>
                      <label className="sm:col-span-2 flex items-center gap-2.5 p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer">
                        <input
                          type="radio"
                          name="tipo_vistoria"
                          checked={inspectionType === 'periodica'}
                          onChange={() => setInspectionType('periodica')}
                          className="accent-secondary"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-primary">
                            Vistoria periódica de manutenção
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            Checagem de integridade e reparos contratados
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Vistoriador */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-primary" htmlFor="vistoriador">
                      Vistoriador responsável <span className="text-error">*</span>
                    </label>
                    <input
                      id="vistoriador"
                      type="text"
                      required
                      value={inspectorName}
                      onChange={(e) => setInspectorName(e.target.value)}
                      placeholder="Nome do vistoriador credenciado"
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/30"
                    />
                  </div>

                  {/* Data e Horário */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-primary" htmlFor="data-vistoria">
                        Data e horário <span className="text-error">*</span>
                      </label>
                      <span className="text-[11px] text-secondary font-medium">
                        Sincronizado com calendário
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        id="data-vistoria"
                        type="date"
                        required
                        value={dateInput}
                        onChange={(e) => handleDateInputChange(e.target.value)}
                        className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/30 tabular-nums"
                      />
                      <div className="relative">
                        <input
                          id="horario-vistoria"
                          type="time"
                          required
                          value={timeSlot}
                          onChange={(e) => setTimeSlot(e.target.value)}
                          className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg pl-3 pr-9 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/30 tabular-nums"
                        />
                        <Clock className="w-4 h-4 text-on-surface-variant absolute right-3 top-3 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Observações */}
                  <div className="flex flex-col gap-1">
                    <label
                      className="text-xs font-medium text-on-surface-variant"
                      htmlFor="observacoes"
                    >
                      Observações para a equipe (opcional)
                    </label>
                    <textarea
                      id="observacoes"
                      rows={2}
                      value={observations}
                      onChange={(e) => setObservations(e.target.value)}
                      placeholder="Ex: Chaves estão na portaria..."
                      className="w-full bg-surface-container-low text-on-surface text-sm rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/30 resize-none"
                    />
                  </div>

                  {/* Footer Actions */}
                  <div className="flex items-center justify-between gap-3 pt-4 mt-1 bg-surface-container-low -mx-6 -mb-6 px-6 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setDateInput(getCurrentISODate(now));
                        setViewMonth(now.getMonth() + 1);
                        setViewYear(now.getFullYear());
                        setTimeSlot(getCurrentTimeHHMM());
                        setObservations('');
                        showToast('Formulário redefinido para a data e hora atuais.', 'info');
                      }}
                      className="px-5 py-2.5 rounded-lg bg-surface hover:bg-surface-container-highest text-primary text-xs font-semibold transition-all shadow-xs"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-xs font-semibold transition-all shadow-sm flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Agendar vistoria</span>
                    </button>
                  </div>
                </form>
              </div>

              <div className="p-4 mt-4 bg-secondary-container rounded-xl flex items-start gap-3 text-on-secondary-container">
                <Info className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <span className="text-xs font-bold">Envio Automático de Termo</span>
                  <p className="text-xs mt-0.5 leading-relaxed">
                    Ao confirmar o agendamento, o registro é salvo imediatamente no Cloud Firestore e
                    vinculado à sua agenda de vistorias.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
