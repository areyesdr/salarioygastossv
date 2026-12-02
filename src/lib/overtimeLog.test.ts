import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatHoursMinutes,
  summarizeOvertimeEntries,
  assignOvertimeEntriesToLedger,
  unassignOvertimeEntryFromLedgers,
  type SavedOvertimeEntry,
} from './overtimeLog.ts';
import { createEmptyMonthLedger } from './monthlyLedger.ts';

describe('overtimeLog - Acumulado y liquidación de horas extra por quincena', () => {
  it('formats decimal hours into Xh YYm cleanly', () => {
    assert.equal(formatHoursMinutes(2.5), '2h 30m');
    assert.equal(formatHoursMinutes(0.5), '0h 30m');
    assert.equal(formatHoursMinutes(3), '3h 00m');
    assert.equal(formatHoursMinutes(1.25), '1h 15m');
  });

  it('assigns pending overtime entries to a specific quincena without altering base salary and allows reverting', () => {
    const entries: SavedOvertimeEntry[] = [
      {
        id: 'ot-1',
        ownerId: 'usr-1',
        date: '2026-12-01',
        note: 'Cierre de mes',
        hoursByType: { extra_day: 2.5 },
        totalHours: 2.5,
        grossAmount: 15,
        estimatedNetAmount: 13.5,
        status: 'pending',
      },
      {
        id: 'ot-2',
        ownerId: 'usr-1',
        date: '2026-12-02',
        note: 'Soporte nocturno',
        hoursByType: { extra_night: 1.5 },
        totalHours: 1.5,
        grossAmount: 11.25,
        estimatedNetAmount: 10.12,
        status: 'pending',
      },
    ];

    const summaryBefore = summarizeOvertimeEntries(entries);
    assert.equal(summaryBefore.pendingCount, 2);
    assert.equal(summaryBefore.pendingHours, 4);
    assert.equal(summaryBefore.pendingNet, 23.62);

    const decLedger = createEmptyMonthLedger('usr-1', 2026, 12);
    const { updatedEntries, updatedLedger, addedItem } = assignOvertimeEntriesToLedger({
      entries,
      entryIds: ['ot-1', 'ot-2'],
      targetLedger: decLedger,
      ownerId: 'usr-1',
      year: 2026,
      month: 12,
      quincena: 'q2',
    });

    assert.ok(addedItem);
    assert.equal(addedItem.type, 'income');
    assert.equal(addedItem.amount, 23.62);
    assert.equal(updatedLedger.q2.items.length, 1);
    assert.equal(updatedEntries.every((e) => e.status === 'paid'), true);

    const summaryAfter = summarizeOvertimeEntries(updatedEntries);
    assert.equal(summaryAfter.pendingCount, 0);
    assert.equal(summaryAfter.paidCount, 2);
    assert.equal(summaryAfter.paidNet, 23.62);

    // Revertir un registro debe actualizar el monto del item agrupado en la quincena
    const { updatedEntries: afterRevertOne, affectedLedger: ledgerAfterOne } =
      unassignOvertimeEntryFromLedgers({
        entries: updatedEntries,
        entryId: 'ot-1',
        monthLedgers: [updatedLedger],
      });

    assert.equal(afterRevertOne.find((e) => e.id === 'ot-1')?.status, 'pending');
    assert.equal(afterRevertOne.find((e) => e.id === 'ot-2')?.status, 'paid');
    assert.ok(ledgerAfterOne);
    assert.equal(ledgerAfterOne.q2.items.length, 1);
    assert.equal(ledgerAfterOne.q2.items[0].amount, 10.12);

    // Revertir el segundo registro debe remover el item del ledger
    const { updatedEntries: afterRevertAll, affectedLedger: ledgerAfterAll } =
      unassignOvertimeEntryFromLedgers({
        entries: afterRevertOne,
        entryId: 'ot-2',
        monthLedgers: [ledgerAfterOne],
      });

    assert.equal(afterRevertAll.every((e) => e.status === 'pending'), true);
    assert.ok(ledgerAfterAll);
    assert.equal(ledgerAfterAll.q2.items.length, 0);
  });
});
