import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_PAYMENTS_BY_STAGE,
  STAGE_ORDER,
  buildShippingBuckets,
  buildStagesList,
  calculateTotals,
  isValidStagePayment,
  normalizePaymentForStage,
  projectItemsForStage,
  resolveScenarioId,
} from '../server/statusMachine.js';
import type { SeedOrderJson } from '../server/db.js';
import { formatRub, pluralPositions } from '../shared/types.js';

const seed = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'data', 'order.json'), 'utf-8'),
) as SeedOrderJson;

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

describe('Unit: статусы, суммы и учебные данные', () => {
  it('BC-ST-22 — buildStagesList строит 5 этапов в строгом порядке для каждого (stage, paymentStatus)', () => {
    for (const [idx, stage] of STAGE_ORDER.entries()) {
      const stages = buildStagesList(stage, normalizePaymentForStage(stage));
      expect(stages).toHaveLength(5);
      expect(stages.map((s) => s.index)).toEqual([0, 1, 2, 3, 4]);
      expect(stages.filter((s) => s.state === 'current')).toHaveLength(1);
      expect(stages[idx].state).toBe('current');
      expect(stages.slice(0, idx).every((s) => s.state === 'completed')).toBe(true);
      expect(stages.slice(idx + 1).every((s) => s.state === 'upcoming')).toBe(true);
    }

    // Специальные тексты при частичной и полной оплате на matching и offer_ready
    const matchingPartial = buildStagesList('matching', 'partially_paid');
    expect(matchingPartial[1].description).toContain('Предварительный счёт за 9 позиций оплачен');

    const offerPartial = buildStagesList('offer_ready', 'partially_paid');
    expect(offerPartial[2].actionRequiredText).toContain('доплатите остаток');
    expect(offerPartial[2].actionOwner).toBe('buyer');

    const offerPaid = buildStagesList('offer_ready', 'paid');
    expect(offerPaid[2].description).toContain('передаём заявку в комплектацию');
    expect(offerPaid[2].actionRequiredText).toBeNull();
    expect(offerPaid[2].actionOwner).toBe('company');
  });

  it('BC-ST-23 — isValidStagePayment разрешает только допустимые пары', () => {
    expect(isValidStagePayment('received', 'not_invoiced')).toBe(true);
    expect(isValidStagePayment('received', 'paid')).toBe(false);
    expect(isValidStagePayment('matching', 'unpaid')).toBe(true);
    expect(isValidStagePayment('matching', 'partially_paid')).toBe(true);
    expect(isValidStagePayment('matching', 'paid')).toBe(false);
    expect(isValidStagePayment('offer_ready', 'unpaid')).toBe(true);
    expect(isValidStagePayment('offer_ready', 'partially_paid')).toBe(true);
    expect(isValidStagePayment('offer_ready', 'paid')).toBe(true);
    expect(isValidStagePayment('in_fulfillment', 'unpaid')).toBe(false);
    expect(isValidStagePayment('in_fulfillment', 'paid')).toBe(true);
    expect(isValidStagePayment('shipped', 'partially_paid')).toBe(false);
    expect(isValidStagePayment('shipped', 'paid')).toBe(true);
    expect(ALLOWED_PAYMENTS_BY_STAGE.offer_ready).toContain('paid');
  });

  it('BC-ST-24 — normalizePaymentForStage корректно подбирает оплату при смене этапа', () => {
    expect(normalizePaymentForStage('in_fulfillment', 'unpaid')).toBe('paid');
    expect(normalizePaymentForStage('received', 'paid')).toBe('not_invoiced');
    expect(normalizePaymentForStage('matching', 'partially_paid')).toBe('partially_paid');
  });

  it('BC-ST-25 — resolveScenarioId сопоставляет пару (stage, payment) со сценарием', () => {
    expect(resolveScenarioId('matching', 'partially_paid')).toBe('matching_partial_paid');
    expect(resolveScenarioId('matching', 'unpaid')).toBe('matching');
    expect(resolveScenarioId('matching', 'paid')).toBe('matching');
    expect(resolveScenarioId('offer_ready', 'unpaid')).toBe('offer_ready');
    expect(resolveScenarioId('offer_ready', 'paid')).toBe('offer_ready');
    expect(resolveScenarioId('shipped', 'paid')).toBe('shipped');
  });

  it('BC-IT-22 — точный расчёт суммы 131 786 ₽ в копейках без погрешностей float', () => {
    const items = projectItemsForStage(seed.items, 'matching');
    const totals = calculateTotals(items);
    expect(totals.processedCount).toBe(9);
    expect(totals.pendingCount).toBe(1);
    expect(totals.totalCount).toBe(10);
    expect(totals.totalKopecks).toBe(13178600);
    for (const item of items) {
      if (item.status === 'matched') {
        expect(item.unitPriceKopecks).not.toBeNull();
        expect(item.lineTotalKopecks).toBe(item.quantity * (item.unitPriceKopecks ?? 0));
      } else {
        expect(item.unitPriceKopecks).toBeNull();
        expect(item.lineTotalKopecks).toBeNull();
      }
    }

    const receivedItems = projectItemsForStage(seed.items, 'received');
    expect(calculateTotals(receivedItems)).toEqual({
      processedCount: 0,
      pendingCount: 10,
      totalCount: 10,
      totalKopecks: 0,
    });

    const readyItems = projectItemsForStage(seed.items, 'offer_ready');
    expect(calculateTotals(readyItems)).toEqual({
      processedCount: 10,
      pendingCount: 0,
      totalCount: 10,
      totalKopecks: 13178600 + 124000 * 4,
    });

    expect(buildShippingBuckets(seed.items)).toEqual([
      { eta: '2-3 рабочих дня после оплаты', count: 7 },
      { eta: '5-7 рабочих дней после оплаты', count: 2 },
      { eta: 'Уточняется (ожидает подбора)', count: 1 },
    ]);
  });

  it('BC-IT-23 — сверка data/order.json и data/positions.csv: идентичные 10 строк', () => {
    const csvLines = fs
      .readFileSync(path.join(process.cwd(), 'data', 'positions.csv'), 'utf-8')
      .trim()
      .split(/\r?\n/);
    expect(csvLines).toHaveLength(11);
    for (let i = 1; i < csvLines.length; i += 1) {
      const [id, clientName, supplierName, supplierSku, quantity, unit, unitPrice, lineTotal, eta, status] =
        parseCsvLine(csvLines[i]);
      const item = seed.items[i - 1];
      expect(Number(id)).toBe(item.id);
      expect(clientName).toBe(item.clientName);
      expect(supplierName || null).toBe(item.supplierName);
      expect(supplierSku || null).toBe(item.supplierSku);
      expect(Number(quantity)).toBe(item.quantity);
      expect(unit).toBe(item.unit);
      expect(unitPrice ? Number(unitPrice) : null).toBe(item.unitPriceKopecks);
      expect(lineTotal ? Number(lineTotal) : null).toBe(item.lineTotalKopecks);
      expect(eta || null).toBe(item.shippingEta);
      expect(status).toBe(item.status);
    }
  });

  it('BC-IN-12 — formatRub форматирует целые рубли без копеек и дробные с копейками через \\u00A0', () => {
    expect(formatRub(13178600)).toBe('131\u00A0786\u00A0₽');
    expect(formatRub(203800)).toBe('2\u00A0038\u00A0₽');
    expect(formatRub(12345)).toBe('123,45\u00A0₽');
    expect(formatRub(0)).toBe('0\u00A0₽');
    expect(formatRub(1)).toBe('0,01\u00A0₽');
    expect(formatRub(-50)).toBe('-0,50\u00A0₽');
    expect(formatRub(100, true)).toBe('1,00\u00A0₽');
  });

  it('BC-IN-13 — pluralPositions корректно склоняет 0 / 1 / 2 / 4 / 5 / 11 / 12 / 21 / 22', () => {
    expect(pluralPositions(0)).toBe('0 позиций');
    expect(pluralPositions(1)).toBe('1 позиция');
    expect(pluralPositions(2)).toBe('2 позиции');
    expect(pluralPositions(4)).toBe('4 позиции');
    expect(pluralPositions(5)).toBe('5 позиций');
    expect(pluralPositions(11)).toBe('11 позиций');
    expect(pluralPositions(12)).toBe('12 позиций');
    expect(pluralPositions(21)).toBe('21 позиция');
    expect(pluralPositions(22)).toBe('22 позиции');
  });
});
