import { round2, type OvertimeTypeId } from './svLaborLaw.ts';
import {
  MONTH_NAMES_ES,
  createEmptyMonthLedger,
  type MonthLedger,
  type LedgerItem,
} from './monthlyLedger.ts';

export interface SavedOvertimeEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  note: string;
  hoursByType: Partial<Record<OvertimeTypeId, number>>;
  totalHours: number;
  grossAmount: number;
  estimatedNetAmount: number;
  status: 'pending' | 'paid';
  assignedTo?: {
    year: number;
    month: number;
    quincena: 'q1' | 'q2';
    ledgerItemId: string;
  };
}

export interface OvertimeAccumulatedSummary {
  pendingCount: number;
  pendingHours: number;
  pendingGross: number;
  pendingNet: number;
  paidCount: number;
  paidHours: number;
  paidGross: number;
  paidNet: number;
}

export function formatHoursMinutes(decimalHours: number): string {
  const safe = Math.max(0, decimalHours);
  const rawWhole = Math.floor(safe);
  const rawMinutes = Math.round((safe - rawWhole) * 60);
  const wholeHours = rawMinutes >= 60 ? rawWhole + 1 : rawWhole;
  const minutes = rawMinutes >= 60 ? 0 : rawMinutes;
  return `${wholeHours}h ${String(minutes).padStart(2, '0')}m`;
}

export function summarizeOvertimeEntries(entries: SavedOvertimeEntry[]): OvertimeAccumulatedSummary {
  let pendingCount = 0;
  let pendingHours = 0;
  let pendingGross = 0;
  let pendingNet = 0;
  let paidCount = 0;
  let paidHours = 0;
  let paidGross = 0;
  let paidNet = 0;

  for (const entry of entries) {
    if (entry.status === 'paid') {
      paidCount += 1;
      paidHours = round2(paidHours + entry.totalHours);
      paidGross = round2(paidGross + entry.grossAmount);
      paidNet = round2(paidNet + entry.estimatedNetAmount);
    } else {
      pendingCount += 1;
      pendingHours = round2(pendingHours + entry.totalHours);
      pendingGross = round2(pendingGross + entry.grossAmount);
      pendingNet = round2(pendingNet + entry.estimatedNetAmount);
    }
  }

  return {
    pendingCount,
    pendingHours,
    pendingGross,
    pendingNet,
    paidCount,
    paidHours,
    paidGross,
    paidNet,
  };
}

export function assignOvertimeEntriesToLedger(params: {
  entries: SavedOvertimeEntry[];
  entryIds: string[];
  targetLedger: MonthLedger | undefined;
  ownerId: string;
  year: number;
  month: number;
  quincena: 'q1' | 'q2';
  useNetAmount?: boolean;
}): {
  updatedEntries: SavedOvertimeEntry[];
  updatedLedger: MonthLedger;
  addedItem: LedgerItem | null;
} {
  const {
    entries,
    entryIds,
    targetLedger,
    ownerId,
    year,
    month,
    quincena,
    useNetAmount = true,
  } = params;

  const idSet = new Set(entryIds);
  const matching = entries.filter((e) => idSet.has(e.id) && e.status === 'pending');

  const baseLedger = targetLedger ?? createEmptyMonthLedger(ownerId, year, month);
  if (matching.length === 0) {
    return { updatedEntries: entries, updatedLedger: baseLedger, addedItem: null };
  }

  const totalHours = round2(matching.reduce((acc, e) => acc + e.totalHours, 0));
  const totalAmount = round2(
    matching.reduce((acc, e) => acc + (useNetAmount ? e.estimatedNetAmount : e.grossAmount), 0)
  );

  const labelDetail =
    matching.length === 1 && matching[0].note.trim()
      ? matching[0].note.trim()
      : `${matching.length} registro(s)`;

  const ledgerItemId = `entry-ot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const addedItem: LedgerItem = {
    id: ledgerItemId,
    desc: `Horas extra (${formatHoursMinutes(totalHours)} · ${labelDetail})`,
    amount: totalAmount,
    type: 'income',
    day: quincena === 'q1' ? 15 : 30,
    category: 'Ahorro',
    isRecurring: false,
    checked: true,
    paid: true,
  };

  const updatedLedger: MonthLedger = {
    ...baseLedger,
    [quincena]: {
      ...baseLedger[quincena],
      items: [...baseLedger[quincena].items, addedItem],
    },
  };

  const assignedMeta = {
    year,
    month,
    quincena,
    ledgerItemId,
  };

  const updatedEntries = entries.map((e) =>
    idSet.has(e.id) && e.status === 'pending'
      ? {
          ...e,
          status: 'paid' as const,
          assignedTo: assignedMeta,
        }
      : e
  );

  return { updatedEntries, updatedLedger, addedItem };
}

export function unassignOvertimeEntryFromLedgers(params: {
  entries: SavedOvertimeEntry[];
  entryId: string;
  monthLedgers: MonthLedger[];
}): {
  updatedEntries: SavedOvertimeEntry[];
  affectedLedger: MonthLedger | null;
} {
  const { entries, entryId, monthLedgers } = params;
  const target = entries.find((e) => e.id === entryId);
  if (!target || !target.assignedTo) {
    return {
      updatedEntries: entries.map((e) =>
        e.id === entryId ? { ...e, status: 'pending', assignedTo: undefined } : e
      ),
      affectedLedger: null,
    };
  }

  const { year, month, quincena, ledgerItemId } = target.assignedTo;

  const updatedEntries = entries.map((e) =>
    e.id === entryId ? { ...e, status: 'pending' as const, assignedTo: undefined } : e
  );

  // Solo eliminar el item del ledger si ningún otro registro sigue apuntando al mismo ledgerItemId
  const stillReferenced = updatedEntries.some(
    (e) => e.status === 'paid' && e.assignedTo?.ledgerItemId === ledgerItemId
  );

  let affectedLedger: MonthLedger | null = null;
  const existingLedger = monthLedgers.find((m) => m.year === year && m.month === month);

  if (existingLedger && !stillReferenced) {
    affectedLedger = {
      ...existingLedger,
      [quincena]: {
        ...existingLedger[quincena],
        items: existingLedger[quincena].items.filter((item) => item.id !== ledgerItemId),
      },
    };
  } else if (existingLedger && stillReferenced) {
    // Recalcular el monto del item agrupado en el ledger para reflejar los registros restantes
    const remainingForSameItem = updatedEntries.filter(
      (e) => e.status === 'paid' && e.assignedTo?.ledgerItemId === ledgerItemId
    );
    const nextHours = round2(remainingForSameItem.reduce((acc, e) => acc + e.totalHours, 0));
    const nextNet = round2(remainingForSameItem.reduce((acc, e) => acc + e.estimatedNetAmount, 0));
    affectedLedger = {
      ...existingLedger,
      [quincena]: {
        ...existingLedger[quincena],
        items: existingLedger[quincena].items.map((item) =>
          item.id === ledgerItemId
            ? {
                ...item,
                desc: `Horas extra (${formatHoursMinutes(nextHours)} · ${remainingForSameItem.length} registro(s))`,
                amount: nextNet,
              }
            : item
        ),
      },
    };
  }

  return { updatedEntries, affectedLedger };
}

export function formatAssignedTarget(assigned?: SavedOvertimeEntry['assignedTo']): string {
  if (!assigned) return '';
  const monthLabel = MONTH_NAMES_ES[assigned.month - 1] ?? `Mes ${assigned.month}`;
  const qLabel = assigned.quincena === 'q1' ? 'Pago 15 (Q1)' : 'Pago 30 (Q2)';
  return `${monthLabel} ${assigned.year} · ${qLabel}`;
}
