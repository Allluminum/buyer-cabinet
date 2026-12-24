import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CabinetDatabase, type SeedOrderJson } from '../server/db.js';

const tmpDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buyer-cabinet-db-test-'));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Unit: CabinetDatabase (SQLite)', () => {
  const seedPath = path.join(process.cwd(), 'data', 'order.json');

  it('создаёт файловую БД на диске, сидирует заказ 853933 и идемпотентно переоткрывается', () => {
    const dir = makeTempDir();
    const dbFile = path.join(dir, 'nested', 'cabinet.sqlite');

    const db1 = new CabinetDatabase(dbFile, seedPath);
    const ord1 = db1.getOrder('853933');
    expect(ord1).not.toBeNull();
    expect(ord1!.items).toHaveLength(10);
    expect(ord1!.defaultStage).toBe('matching');
    expect(db1.getOrder('missing')).toBeNull();
    db1.setSessionState('s1', '853933', 'shipped', 'paid');
    db1.close();

    // Повторное открытие на том же файле не падает и сохраняет состояние сессии
    const db2 = new CabinetDatabase(dbFile, seedPath);
    expect(db2.getOrder('853933')!.items).toHaveLength(10);
    expect(db2.getSessionState('s1', '853933')!.stage).toBe('shipped');
    db2.close();
  });

  it('корректно вычисляет defaultStage = received при processedCount === 0 и offer_ready при всех оценённых', () => {
    const dir = makeTempDir();
    const baseSeed = JSON.parse(fs.readFileSync(seedPath, 'utf-8')) as SeedOrderJson;

    const receivedSeedPath = path.join(dir, 'received.json');
    fs.writeFileSync(receivedSeedPath, JSON.stringify({ ...baseSeed, number: '1001', processedCount: 0 }), 'utf-8');
    const dbReceived = new CabinetDatabase(':memory:', receivedSeedPath);
    expect(dbReceived.getOrder('1001')!.defaultStage).toBe('received');
    dbReceived.close();

    const readySeedPath = path.join(dir, 'ready.json');
    fs.writeFileSync(readySeedPath, JSON.stringify({ ...baseSeed, number: '1002', processedCount: 10, totalCount: 10 }), 'utf-8');
    const dbReady = new CabinetDatabase(':memory:', readySeedPath);
    expect(dbReady.getOrder('1002')!.defaultStage).toBe('offer_ready');
    dbReady.close();
  });

  it('upsert состояния сессии, комментарии (порядок DESC и лимит 50), скачивания и транзакционный resetSession', () => {
    const db = new CabinetDatabase(':memory:', seedPath);
    try {
      expect(db.getSessionState('s1', '853933')).toBeNull();
      const st1 = db.setSessionState('s1', '853933', 'offer_ready', 'unpaid');
      expect(st1.stage).toBe('offer_ready');
      const st2 = db.setSessionState('s1', '853933', 'offer_ready', 'paid');
      expect(st2.paymentStatus).toBe('paid');
      expect(db.getSessionState('s1', '853933')!.paymentStatus).toBe('paid');

      const c1 = db.addComment('s1', '853933', null, 'Покупатель', 'Первый');
      const c2 = db.addComment('s1', '853933', 10, 'Покупатель', 'Второй');
      expect(c1.itemId).toBeNull();
      expect(c2.itemId).toBe(10);
      const list = db.listComments('s1', '853933');
      expect(list.map((c) => c.message)).toEqual(['Второй', 'Первый']);

      expect(db.getInvoiceDownloadStats('s1', '853933')).toEqual({ count: 0, lastDownloadedAt: null });
      db.recordInvoiceDownload('s1', '853933', 'download');
      db.recordInvoiceDownload('s1', '853933', 'preview');
      const stats = db.getInvoiceDownloadStats('s1', '853933');
      expect(stats.count).toBe(2);
      expect(stats.lastDownloadedAt).not.toBeNull();

      // Соседняя сессия не должна затронуться сбросом s1
      db.setSessionState('s2', '853933', 'shipped', 'paid');
      db.resetSession('s1', '853933');
      expect(db.getSessionState('s1', '853933')).toBeNull();
      expect(db.listComments('s1', '853933')).toHaveLength(0);
      expect(db.getInvoiceDownloadStats('s1', '853933')).toEqual({ count: 0, lastDownloadedAt: null });
      expect(db.getSessionState('s2', '853933')!.stage).toBe('shipped');
    } finally {
      db.close();
    }
  });
});
