import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Clock, ArrowUpRight, BookmarkPlus, CalendarCheck2, RotateCcw, Trash2 } from 'lucide-react';
import {
  round2,
  type HourlyAndOvertimeResult,
  type OvertimeTypeId,
} from '../lib/svLaborLaw.ts';
import { MONTH_NAMES_ES } from '../lib/monthlyLedger.ts';
import {
  formatHoursMinutes,
  summarizeOvertimeEntries,
  formatAssignedTarget,
  type SavedOvertimeEntry,
} from '../lib/overtimeLog.ts';
import {
  PrimeButton,
  PrimeCard,
  PrimeInput,
  PrimeSelect,
  PrimeSelectButton,
  PrimeTag,
} from './ui/PrimeUI.tsx';

interface HourlyViewProps {
  daysPerMonth: number;
  setDaysPerMonth: (v: number) => void;
  hoursPerDay: number;
  setHoursPerDay: (v: number) => void;
  hourlyResult: HourlyAndOvertimeResult;
  overtimeHoursMap: Record<OvertimeTypeId, number>;
  setOvertimeHoursMap: React.Dispatch<React.SetStateAction<Record<OvertimeTypeId, number>>>;
  totalSimulatedOvertimeUsd: number;
  estimatedOvertimeNetUsd: number;
  savedOvertimeEntries: SavedOvertimeEntry[];
  onSaveOvertimeEntry: (note: string, date: string) => void;
  onAssignOvertimeToQuincena: (
    entryIds: string[],
    year: number,
    month: number,
    quincena: 'q1' | 'q2'
  ) => void;
  onUnassignOvertimeEntry: (entryId: string) => void;
  onDeleteOvertimeEntry: (entryId: string) => void;
  onSimulateOvertimeInPayroll: (amount: number) => void;
  formatUSD: (val: number) => string;
}

export function HourlyView({
  daysPerMonth,
  setDaysPerMonth,
  hoursPerDay,
  setHoursPerDay,
  hourlyResult,
  overtimeHoursMap,
  setOvertimeHoursMap,
  totalSimulatedOvertimeUsd,
  estimatedOvertimeNetUsd,
  savedOvertimeEntries,
  onSaveOvertimeEntry,
  onAssignOvertimeToQuincena,
  onUnassignOvertimeEntry,
  onDeleteOvertimeEntry,
  onSimulateOvertimeInPayroll,
  formatUSD,
}: HourlyViewProps) {
  const now = new Date();
  const [entryNote, setEntryNote] = useState('');
  const [entryDate, setEntryDate] = useState(() => now.toISOString().slice(0, 10));
  const [targetYear, setTargetYear] = useState<number>(now.getFullYear());
  const [targetMonth, setTargetMonth] = useState<number>(now.getMonth() + 1);
  const [targetQuincena, setTargetQuincena] = useState<'q1' | 'q2'>(now.getDate() <= 15 ? 'q1' : 'q2');
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null);

  const overtimeSummary = useMemo(
    () => summarizeOvertimeEntries(savedOvertimeEntries),
    [savedOvertimeEntries]
  );

  const pendingIds = useMemo(
    () => savedOvertimeEntries.filter((e) => e.status === 'pending').map((e) => e.id),
    [savedOvertimeEntries]
  );

  const rateLabelsMap = useMemo(() => {
    const map: Partial<Record<OvertimeTypeId, string>> = {};
    for (const r of hourlyResult.overtimeRates) {
      map[r.id] = r.label;
    }
    return map;
  }, [hourlyResult.overtimeRates]);
  return (
    <motion.div
      key="tab-hourly"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Configuración de Jornada */}
        <PrimeCard padded className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Clock size={16} className="text-[var(--color-muted)]" />
              <h6 className="text-sm font-semibold text-[var(--color-ink)] m-0">
                Configuración de Jornada Laboral
              </h6>
            </div>
            <p className="text-xs text-[var(--color-muted)] mb-4">
              Ajusta los días y horas base para contrastar tu hora contable frente a la efectiva
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--color-ink-2)] mb-1">
                  Días al mes
                </label>
                <PrimeInput
                  type="number"
                  inputSize="sm"
                  mono
                  min="1"
                  max="31"
                  value={daysPerMonth}
                  onChange={(e) => setDaysPerMonth(Math.max(1, Math.min(31, Number(e.target.value) || 30)))}
                  className="mb-2 font-semibold"
                />
                <PrimeSelectButton
                  size="xs"
                  fullWidth
                  value={daysPerMonth === 22 ? '22' : '30'}
                  onChange={(v) => setDaysPerMonth(Number(v))}
                  options={[
                    { value: '30', label: '30 (Ley)' },
                    { value: '22', label: '22 (L-V)' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-ink-2)] mb-1">
                  Horas por día
                </label>
                <PrimeInput
                  type="number"
                  inputSize="sm"
                  mono
                  min="1"
                  max="12"
                  step="0.5"
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Math.max(1, Math.min(12, Number(e.target.value) || 8)))}
                  className="mb-2 font-semibold"
                />
                <PrimeSelectButton
                  size="xs"
                  fullWidth
                  value={hoursPerDay === 7 ? '7' : '8'}
                  onChange={(v) => setHoursPerDay(Number(v))}
                  options={[
                    { value: '8', label: '8h Diurna' },
                    { value: '7', label: '7h Noct.' },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="surface-well p-3 text-xs font-mono space-y-1">
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Total horas computadas:</span>
              <span className="font-semibold text-[var(--color-ink)]">
                {hourlyResult.totalHoursPerMonth} horas/mes
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Hora base legal (Art. 161 C.T.):</span>
              <span className="font-semibold text-[var(--color-ink)]">
                {formatUSD(hourlyResult.legalBaseHourly)}/h
              </span>
            </div>
          </div>
        </PrimeCard>

        {/* 4 Métricas de Costo Diario y Horario */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <PrimeCard padded className="border-[var(--color-emerald)]/40 flex flex-col justify-between">
            <div>
              <span className="text-xs font-medium text-[var(--color-emerald)] block">
                Ingreso Líquido Real
              </span>
              <div className="text-2xl font-bold font-mono text-[var(--color-emerald)] my-1.5">
                {formatUSD(hourlyResult.netHourly)}
                <span className="text-sm font-normal text-[var(--color-muted)]">/h</span>
              </div>
            </div>
            <p className="text-[var(--color-muted)] text-[11px] m-0">
              Lo que efectivamente recibes disponible por hora tras ISSS, AFP y Renta.
            </p>
          </PrimeCard>

          <PrimeCard padded className="flex flex-col justify-between">
            <div>
              <span className="text-xs font-medium text-[var(--color-muted)] block">
                Salario Bruto Contratado
              </span>
              <div className="text-2xl font-bold font-mono text-[var(--color-ink)] my-1.5">
                {formatUSD(hourlyResult.grossHourly)}
                <span className="text-sm font-normal text-[var(--color-muted)]">/h</span>
              </div>
            </div>
            <p className="text-[var(--color-muted)] text-[11px] m-0">
              Deducción legal:{' '}
              <span className="font-mono">-{formatUSD(round2(hourlyResult.grossHourly - hourlyResult.netHourly))}/h</span>
            </p>
          </PrimeCard>

          <PrimeCard padded className="bg-[var(--color-surface)]">
            <span className="text-[11px] text-[var(--color-muted)] block">
              Líquido por Día ({daysPerMonth} días):
            </span>
            <span className="text-xl font-bold font-mono text-[var(--color-emerald)]">
              {formatUSD(hourlyResult.netDaily)}/día
            </span>
          </PrimeCard>

          <PrimeCard padded className="bg-[var(--color-surface)]">
            <span className="text-[11px] text-[var(--color-muted)] block">
              Bruto por Día ({daysPerMonth} días):
            </span>
            <span className="text-xl font-bold font-mono text-[var(--color-ink)]">
              {formatUSD(hourlyResult.grossDaily)}/día
            </span>
          </PrimeCard>
        </div>
      </div>

      {/* Tabla de Horas Extra y Recargos de Ley */}
      <PrimeCard>
        <div className="px-4 py-3.5 border-b border-[var(--color-rule)] flex flex-col md:flex-row justify-between md:items-center gap-3">
          <div>
            <h6 className="text-sm font-semibold text-[var(--color-ink)] flex items-center gap-2 m-0">
              <Clock size={16} className="text-[var(--color-muted)]" />
              <span>Calculadora de Horas Extra y Recargos (Código de Trabajo)</span>
            </h6>
            <span className="text-xs text-[var(--color-muted)]">
              Tarifas legales calculadas sobre tu hora ordinaria de {formatUSD(hourlyResult.legalBaseHourly)}/h
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <span className="text-[11px] text-[var(--color-muted)] block">
                Subtotal Bruto / Neto est.:
              </span>
              <span className="text-sm font-bold font-mono text-[var(--color-emerald)] tabular-nums">
                +{formatUSD(totalSimulatedOvertimeUsd)}
              </span>
              <span className="text-[11px] font-mono text-[var(--color-muted)] ml-1.5 tabular-nums">
                ({formatUSD(estimatedOvertimeNetUsd)} neto)
              </span>
            </div>
            {totalSimulatedOvertimeUsd > 0 && (
              <PrimeButton
                variant="secondary"
                size="xs"
                onClick={() => onSimulateOvertimeInPayroll(totalSimulatedOvertimeUsd)}
                title="Prueba temporal en la calculadora principal"
              >
                <span>Simular en planilla</span>
                <ArrowUpRight size={13} />
              </PrimeButton>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--color-surface)] border-b border-[var(--color-rule)] text-[var(--color-muted)]">
                <th className="py-2.5 px-4 font-medium">Tipo de Recargo</th>
                <th className="py-2.5 px-4 font-medium">Base Legal</th>
                <th className="py-2.5 px-4 font-medium text-right">Tarifa / Hora</th>
                <th className="py-2.5 px-4 font-medium text-center min-w-[175px]">Tiempo (H / Min)</th>
                <th className="py-2.5 px-4 font-medium text-right">Subtotal Bruto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-rule)]">
              {hourlyResult.overtimeRates.map((rate) => {
                const qty = overtimeHoursMap[rate.id] || 0;
                const rawWhole = Math.floor(qty);
                const rawMinutes = Math.round((qty - rawWhole) * 60);
                const wholeHours = rawMinutes >= 60 ? rawWhole + 1 : rawWhole;
                const minutes = rawMinutes >= 60 ? 0 : rawMinutes;
                const subtotal = round2(rate.hourlyRateUsd * qty);

                return (
                  <tr key={rate.id} className={qty > 0 ? 'bg-[var(--color-surface)]' : ''}>
                    <td className="py-3 px-4 font-semibold text-[var(--color-ink)]">{rate.label}</td>
                    <td className="py-3 px-4 text-[var(--color-muted)]">{rate.legalBasis}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[var(--color-ink)] tabular-nums">
                      {formatUSD(rate.hourlyRateUsd)}
                    </td>
                    <td className="py-2 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <div className="flex items-center gap-1">
                          <PrimeInput
                            type="number"
                            inputSize="sm"
                            mono
                            min="0"
                            step="1"
                            aria-label={`Horas de ${rate.label}`}
                            value={wholeHours}
                            onChange={(e) => {
                              const nextH = Math.max(0, Math.floor(Number(e.target.value) || 0));
                              const nextTotal = nextH + minutes / 60;
                              setOvertimeHoursMap((prev) => ({ ...prev, [rate.id]: nextTotal }));
                            }}
                            className="text-center font-semibold w-[56px]"
                          />
                          <span className="text-[11px] font-mono text-[var(--color-muted)]">h</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <PrimeInput
                            type="number"
                            inputSize="sm"
                            mono
                            min="0"
                            max="59"
                            step="5"
                            aria-label={`Minutos de ${rate.label}`}
                            value={minutes}
                            onChange={(e) => {
                              const rawM = Math.max(0, Math.floor(Number(e.target.value) || 0));
                              const extraH = Math.floor(rawM / 60);
                              const remM = rawM % 60;
                              const nextTotal = wholeHours + extraH + remM / 60;
                              setOvertimeHoursMap((prev) => ({ ...prev, [rate.id]: nextTotal }));
                            }}
                            className="text-center font-semibold w-[56px]"
                          />
                          <span className="text-[11px] font-mono text-[var(--color-muted)]">m</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[var(--color-emerald)] tabular-nums">
                      {formatUSD(subtotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Barra para guardar el bloque actual en el acumulado separado */}
        <div className="px-4 py-3 border-t border-[var(--color-rule)] bg-[var(--color-surface)] flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 flex-1">
            <div className="sm:col-span-7">
              <label className="block text-[11px] font-medium text-[var(--color-muted)] mb-1">
                Nota o referencia (ej. Turno cierre, Soporte sábado)
              </label>
              <PrimeInput
                type="text"
                inputSize="sm"
                value={entryNote}
                onChange={(e) => setEntryNote(e.target.value)}
                placeholder="Horas extra acumuladas"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-medium text-[var(--color-muted)] mb-1">
                Fecha del registro
              </label>
              <PrimeInput
                type="date"
                inputSize="sm"
                mono
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </div>
          </div>
          <PrimeButton
            variant="primary"
            size="sm"
            disabled={totalSimulatedOvertimeUsd <= 0}
            onClick={() => {
              onSaveOvertimeEntry(entryNote, entryDate);
              setEntryNote('');
            }}
            className="shrink-0"
          >
            <BookmarkPlus size={14} />
            <span>Guardar en acumulado</span>
          </PrimeButton>
        </div>
      </PrimeCard>

      {/* Acumulado de Horas Extra Separado del Salario Base */}
      <PrimeCard>
        <div className="px-4 py-3.5 border-b border-[var(--color-rule)] flex flex-col lg:flex-row justify-between lg:items-center gap-3">
          <div>
            <h6 className="text-sm font-semibold text-[var(--color-ink)] flex items-center gap-2 m-0">
              <CalendarCheck2 size={16} className="text-[var(--color-emerald)]" />
              <span>Acumulado de Horas Extra (Separado del Salario Base)</span>
            </h6>
            <span className="text-xs text-[var(--color-muted)]">
              Guarda tus horas extra por fecha, acumúlalas y asígnalas a la quincena en que se paguen.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="surface-well px-3 py-1.5 text-xs font-mono tabular-nums">
              <span className="text-[var(--color-muted)] mr-1.5">Pendientes:</span>
              <strong className="text-[var(--color-ink)]">
                {formatHoursMinutes(overtimeSummary.pendingHours)}
              </strong>
              <span className="text-[var(--color-emerald)] font-bold ml-2">
                +{formatUSD(overtimeSummary.pendingNet)} neto
              </span>
              <span className="text-[var(--color-muted)] ml-1 text-[11px]">
                ({formatUSD(overtimeSummary.pendingGross)} bruto)
              </span>
            </div>
            {overtimeSummary.paidCount > 0 && (
              <div className="surface-well px-3 py-1.5 text-xs font-mono tabular-nums">
                <span className="text-[var(--color-muted)] mr-1.5">Liquidadas:</span>
                <strong className="text-[var(--color-emerald)]">
                  +{formatUSD(overtimeSummary.paidNet)}
                </strong>
              </div>
            )}
          </div>
        </div>

        {/* Selector de Quincena para Liquidar */}
        {savedOvertimeEntries.length > 0 && (
          <div className="px-4 py-3 border-b border-[var(--color-rule)] bg-[var(--color-surface)] flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[var(--color-muted)] mb-1">
                  Año
                </label>
                <PrimeSelect
                  selectSize="sm"
                  value={targetYear}
                  onChange={(e) => setTargetYear(Number(e.target.value))}
                  className="w-[92px]"
                >
                  {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </PrimeSelect>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--color-muted)] mb-1">
                  Mes de pago
                </label>
                <PrimeSelect
                  selectSize="sm"
                  value={targetMonth}
                  onChange={(e) => setTargetMonth(Number(e.target.value))}
                  className="w-[130px]"
                >
                  {MONTH_NAMES_ES.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </PrimeSelect>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--color-muted)] mb-1">
                  Quincena
                </label>
                <PrimeSelectButton<'q1' | 'q2'>
                  size="sm"
                  value={targetQuincena}
                  onChange={setTargetQuincena}
                  options={[
                    { value: 'q1', label: 'Pago 15 (Q1)' },
                    { value: 'q2', label: 'Pago 30 (Q2)' },
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {assignFeedback && (
                <span className="text-xs font-medium text-[var(--color-emerald)]">
                  {assignFeedback}
                </span>
              )}
              {pendingIds.length > 0 && (
                <PrimeButton
                  variant="success"
                  size="sm"
                  onClick={() => {
                    onAssignOvertimeToQuincena(pendingIds, targetYear, targetMonth, targetQuincena);
                    const label = `${MONTH_NAMES_ES[targetMonth - 1]} ${targetYear} · ${
                      targetQuincena === 'q1' ? 'Pago 15' : 'Pago 30'
                    }`;
                    setAssignFeedback(`Liquidado en ${label}`);
                    setTimeout(() => setAssignFeedback(null), 3500);
                  }}
                >
                  <CalendarCheck2 size={14} />
                  <span>Liquidar {pendingIds.length} pendiente(s) en esta quincena</span>
                </PrimeButton>
              )}
            </div>
          </div>
        )}

        {savedOvertimeEntries.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--color-muted)]">
            Aún no tienes horas extra guardadas. Ingresa horas o minutos arriba y pulsa{' '}
            <strong>Guardar en acumulado</strong> para llevar tu control separado del salario base.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--color-surface)] border-b border-[var(--color-rule)] text-[var(--color-muted)]">
                  <th className="py-2.5 px-4 font-medium">Fecha / Nota</th>
                  <th className="py-2.5 px-4 font-medium">Detalle</th>
                  <th className="py-2.5 px-4 font-medium text-right">Bruto</th>
                  <th className="py-2.5 px-4 font-medium text-right">Neto est.</th>
                  <th className="py-2.5 px-4 font-medium">Estado</th>
                  <th className="py-2.5 px-4 font-medium text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-rule)]">
                {savedOvertimeEntries.map((entry) => {
                  const breakdownParts = Object.entries(entry.hoursByType)
                    .filter(([, h]) => typeof h === 'number' && h > 0)
                    .map(([id, h]) => `${formatHoursMinutes(h as number)} ${rateLabelsMap[id as OvertimeTypeId] || id}`);

                  return (
                    <tr key={entry.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-mono text-[11px] text-[var(--color-muted)]">{entry.date}</div>
                        <div className="font-semibold text-[var(--color-ink)]">{entry.note}</div>
                      </td>
                      <td className="py-2.5 px-4 text-[var(--color-muted)]">
                        <div className="font-mono font-semibold text-[var(--color-ink)]">
                          {formatHoursMinutes(entry.totalHours)}
                        </div>
                        <div className="text-[11px] truncate max-w-[260px]" title={breakdownParts.join(' · ')}>
                          {breakdownParts.join(' · ')}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--color-ink)]">
                        {formatUSD(entry.grossAmount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[var(--color-emerald)]">
                        +{formatUSD(entry.estimatedNetAmount)}
                      </td>
                      <td className="py-2.5 px-4">
                        {entry.status === 'paid' ? (
                          <PrimeTag severity="success">
                            {formatAssignedTarget(entry.assignedTo)}
                          </PrimeTag>
                        ) : (
                          <PrimeTag severity="warning">Pendiente</PrimeTag>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {entry.status === 'pending' ? (
                            <PrimeButton
                              variant="outline"
                              size="xs"
                              onClick={() => {
                                onAssignOvertimeToQuincena([entry.id], targetYear, targetMonth, targetQuincena);
                                const label = `${MONTH_NAMES_ES[targetMonth - 1]} ${targetYear} · ${
                                  targetQuincena === 'q1' ? 'Pago 15' : 'Pago 30'
                                }`;
                                setAssignFeedback(`Asignado a ${label}`);
                                setTimeout(() => setAssignFeedback(null), 3500);
                              }}
                              title="Asignar a la quincena seleccionada arriba"
                            >
                              <CalendarCheck2 size={12} />
                              <span>Asignar</span>
                            </PrimeButton>
                          ) : (
                            <PrimeButton
                              variant="ghost"
                              size="xs"
                              onClick={() => onUnassignOvertimeEntry(entry.id)}
                              title="Revertir a pendiente y quitar de la quincena"
                            >
                              <RotateCcw size={12} />
                              <span>Revertir</span>
                            </PrimeButton>
                          )}
                          <PrimeButton
                            variant="danger"
                            size="xs"
                            onClick={() => onDeleteOvertimeEntry(entry.id)}
                            title="Eliminar registro"
                          >
                            <Trash2 size={12} />
                          </PrimeButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PrimeCard>
    </motion.div>
  );
}
