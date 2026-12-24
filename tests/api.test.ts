import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../server/app.js';
import type { CabinetDatabase } from '../server/db.js';
import type { OrderViewResponse } from '../shared/types.js';

describe('API: Buyer Cabinet REST + SQLite + PDF', () => {
  let app: FastifyInstance;
  let db: CabinetDatabase;
  let tmpDistDir: string;

  beforeAll(async () => {
    tmpDistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buyer-cabinet-dist-'));
    fs.writeFileSync(path.join(tmpDistDir, 'index.html'), '<!doctype html><html><body>ok</body></html>', 'utf-8');
    const ctx = await createApp({ dbPath: ':memory:', distDir: tmpDistDir, logger: false });
    app = ctx.app;
    db = ctx.db;
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    db.close();
    fs.rmSync(tmpDistDir, { recursive: true, force: true });
  });

  it('BC-AP-01 — GET /api/health возвращает статус ok, номер заявки и 10 позиций', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('buyer-cabinet-api');
    expect(body.orderNumber).toBe('853933');
    expect(body.itemsCount).toBe(10);
  });

  it('BC-AP-02 — GET /api/orders/853933 возвращает полный контракт заявки', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/orders/853933',
      headers: { 'x-demo-session': 'ap02' },
    });
    expect(res.statusCode).toBe(200);
    const data = res.json() as OrderViewResponse;
    expect(data.number).toBe('853933');
    expect(data.stage).toBe('matching');
    expect(data.paymentStatus).toBe('unpaid');
    expect(data.processedCount).toBe(9);
    expect(data.pendingCount).toBe(1);
    expect(data.items).toHaveLength(10);
    expect(data.totalKopecks).toBe(13178600);
    expect(data.payer.inn).toBe('0000000000');
  });

  it('BC-AP-03 — GET /api/orders/999999 возвращает 404 для несуществующей заявки', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/999999' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('Заявка не найдена');
  });

  it('BC-AP-04 — 404 для несуществующей заявки 999999 на всех остальных эндпоинтах', async () => {
    const r1 = await app.inject({ method: 'PATCH', url: '/api/orders/999999/demo-state', payload: { scenario: 'shipped' } });
    const r2 = await app.inject({ method: 'POST', url: '/api/orders/999999/reset' });
    const r3 = await app.inject({ method: 'POST', url: '/api/orders/999999/comments', payload: { message: 'Тест' } });
    const r4 = await app.inject({ method: 'GET', url: '/api/orders/999999/invoice' });
    for (const r of [r1, r2, r3, r4]) {
      expect(r.statusCode).toBe(404);
      expect(r.json().error).toBe('Заявка не найдена');
    }
  });

  it('BC-AP-05 — PATCH /demo-state с пустым телом возвращает 400 и details.formErrors', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap05' },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBe('Некорректные параметры состояния');
    expect(body.details.formErrors).toContain('Нужно указать scenario, stage или paymentStatus');
  });

  it('BC-AP-06 — PATCH /demo-state с невалидным stage или конфликтом scenario+stage возвращает 400', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap06' },
      payload: { stage: 'hacked' },
    });
    expect(res.statusCode).toBe(400);

    const conflict = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap06' },
      payload: { scenario: 'shipped', stage: 'received' },
    });
    expect(conflict.statusCode).toBe(400);
    expect(conflict.json().details.formErrors[0]).toContain('Нельзя одновременно передавать scenario');
  });

  it('BC-AP-07 — PATCH /demo-state отклоняет несовместимую оплату (422)', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap07' },
      payload: { paymentStatus: 'paid' },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().allowedPaymentStatuses).toEqual(['unpaid', 'partially_paid']);
  });

  it('BC-AP-08 — PATCH /demo-state с одновременными stage и несовместимым paymentStatus → 422', async () => {
    const bad1 = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap08' },
      payload: { stage: 'received', paymentStatus: 'paid' },
    });
    expect(bad1.statusCode).toBe(422);
    expect(bad1.json().allowedPaymentStatuses).toEqual(['not_invoiced']);

    const bad2 = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap08' },
      payload: { stage: 'in_fulfillment', paymentStatus: 'unpaid' },
    });
    expect(bad2.statusCode).toBe(422);
    expect(bad2.json().allowedPaymentStatuses).toEqual(['paid']);

    const ok = await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'ap08' },
      payload: { stage: 'offer_ready', paymentStatus: 'partially_paid' },
    });
    expect(ok.statusCode).toBe(200);
    const data = ok.json() as OrderViewResponse;
    expect(data.stage).toBe('offer_ready');
    expect(data.paymentStatus).toBe('partially_paid');
  });

  it('BC-AP-09 — POST /comments: граничные значения длины (1, пробелы, 2, 1000, 1001) и author', async () => {
    const bads = [
      { message: 'a' },
      { message: '   ' },
      { message: 'x'.repeat(1001) },
      { author: 'а'.repeat(81), message: 'Нормальный текст' },
    ];
    for (const payload of bads) {
      const r = await app.inject({
        method: 'POST',
        url: '/api/orders/853933/comments',
        headers: { 'x-demo-session': 'ap09' },
        payload,
      });
      expect(r.statusCode).toBe(400);
    }

    const ok2 = await app.inject({
      method: 'POST',
      url: '/api/orders/853933/comments',
      headers: { 'x-demo-session': 'ap09' },
      payload: { message: 'Ок' },
    });
    expect(ok2.statusCode).toBe(201);
    expect(ok2.json().author).toBe('Покупатель');

    const ok1000 = await app.inject({
      method: 'POST',
      url: '/api/orders/853933/comments',
      headers: { 'x-demo-session': 'ap09' },
      payload: { message: 'я'.repeat(1000) },
    });
    expect(ok1000.statusCode).toBe(201);
  });

  it('BC-AP-10 — POST /comments с несуществующим itemId возвращает 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/orders/853933/comments',
      headers: { 'x-demo-session': 'ap10' },
      payload: { itemId: 99, message: 'Тестовый вопрос' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('Позиция #99 не найдена в заявке');
  });

  it('BC-CM-12 — лимит 30 комментариев на демо-сессию (HTTP 429) и независимость другой сессии', async () => {
    for (let i = 1; i <= 30; i += 1) {
      const r = await app.inject({
        method: 'POST',
        url: '/api/orders/853933/comments',
        headers: { 'x-demo-session': 'lim_a' },
        payload: { message: `Сообщение #${i}` },
      });
      expect(r.statusCode).toBe(201);
    }
    const over = await app.inject({
      method: 'POST',
      url: '/api/orders/853933/comments',
      headers: { 'x-demo-session': 'lim_a' },
      payload: { message: '31-е сообщение' },
    });
    expect(over.statusCode).toBe(429);
    expect(over.json().error).toContain('30');

    const other = await app.inject({
      method: 'POST',
      url: '/api/orders/853933/comments',
      headers: { 'x-demo-session': 'lim_b' },
      payload: { message: 'Другая сессия' },
    });
    expect(other.statusCode).toBe(201);
  });

  it('BC-AP-11 — POST /reset сбрасывает demo_sessions, comments и invoice_downloads, не трогая соседа', async () => {
    await app.inject({ method: 'PATCH', url: '/api/orders/853933/demo-state', headers: { 'x-demo-session': 'r1' }, payload: { scenario: 'shipped' } });
    await app.inject({ method: 'PATCH', url: '/api/orders/853933/demo-state', headers: { 'x-demo-session': 'r2' }, payload: { scenario: 'shipped' } });
    await app.inject({ method: 'POST', url: '/api/orders/853933/comments', headers: { 'x-demo-session': 'r1' }, payload: { itemId: 10, message: 'Вопрос' } });
    await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?session=r1' });

    const reset = await app.inject({ method: 'POST', url: '/api/orders/853933/reset', headers: { 'x-demo-session': 'r1' } });
    expect(reset.statusCode).toBe(200);
    const d1 = reset.json() as OrderViewResponse;
    expect(d1.isDefaultState).toBe(true);
    expect(d1.comments).toHaveLength(0);
    expect(d1.invoice.downloadCount).toBe(0);
    expect(d1.invoice.lastDownloadedAt).toBeNull();

    const r2 = await app.inject({ method: 'GET', url: '/api/orders/853933', headers: { 'x-demo-session': 'r2' } });
    expect((r2.json() as OrderViewResponse).stage).toBe('shipped');
  });

  it('BC-AP-12 & BC-AP-13 — GET /invoice отдаёт PDF (attachment и inline) и Cache-Control: no-store', async () => {
    const dl = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?session=ap12' });
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-type']).toBe('application/pdf');
    expect(dl.headers['content-disposition']).toBe('attachment; filename="invoice-DEMO-853933.pdf"');
    expect(dl.headers['cache-control']).toBe('no-store');
    expect(dl.rawPayload.subarray(0, 4).toString('utf-8')).toBe('%PDF');

    const prev = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?inline=1&session=ap12' });
    expect(prev.statusCode).toBe(200);
    expect(prev.headers['content-type']).toBe('application/pdf');
    expect(prev.headers['content-disposition']).toBe('inline; filename="invoice-DEMO-853933.pdf"');
  });

  it('BC-AP-16 — изоляция счётчика скачиваний PDF между сессиями', async () => {
    await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?session=dl_a' });
    await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?inline=1&session=dl_a' });
    const a = (await app.inject({ method: 'GET', url: '/api/orders/853933', headers: { 'x-demo-session': 'dl_a' } })).json() as OrderViewResponse;
    const b = (await app.inject({ method: 'GET', url: '/api/orders/853933', headers: { 'x-demo-session': 'dl_b' } })).json() as OrderViewResponse;
    expect(a.invoice.downloadCount).toBe(2);
    expect(a.invoice.lastDownloadedAt).not.toBeNull();
    expect(b.invoice.downloadCount).toBe(0);
    expect(b.invoice.lastDownloadedAt).toBeNull();
  });

  it('BC-IN-15 — прямой GET /invoice на этапе received возвращает 409 Conflict', async () => {
    await app.inject({
      method: 'PATCH',
      url: '/api/orders/853933/demo-state',
      headers: { 'x-demo-session': 'in15' },
      payload: { scenario: 'received' },
    });
    const r1 = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?session=in15' });
    const r2 = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?inline=1&session=in15' });
    expect(r1.statusCode).toBe(409);
    expect(r2.statusCode).toBe(409);
    expect(r1.json().error).toContain('Заявка принята');

    const ord = (await app.inject({ method: 'GET', url: '/api/orders/853933', headers: { 'x-demo-session': 'in15' } })).json() as OrderViewResponse;
    expect(ord.invoice.downloadCount).toBe(0);
  });

  it('BC-AP-14 — санитизация X-Demo-Session от спецсимволов и SQL-инъекций', async () => {
    const inj = await app.inject({
      method: 'GET',
      url: '/api/orders/853933',
      headers: { 'x-demo-session': "' OR 1=1; DROP TABLE orders;--" },
    });
    expect(inj.statusCode).toBe(200);
    const check = await app.inject({ method: 'GET', url: '/api/health' });
    expect(check.json().itemsCount).toBe(10);
  });

  it('BC-AP-15 & BC-HD-13 — 404 JSON для неизвестного API, 404 HTML для чужих URL и 200 для /order/853933 (вкл. query и слэш)', async () => {
    const api404 = await app.inject({ method: 'GET', url: '/api/does-not-exist' });
    expect(api404.statusCode).toBe(404);
    expect(api404.json().error).toBe('Эндпоинт API не найден');

    const web404 = await app.inject({ method: 'GET', url: '/unknown-page-xyz' });
    expect(web404.statusCode).toBe(404);
    expect(web404.headers['content-type']).toContain('text/html');
    expect(web404.body).toContain('Страница не найдена');

    const badOrder = await app.inject({ method: 'GET', url: '/order/999' });
    expect(badOrder.statusCode).toBe(404);

    for (const url of ['/', '/?utm_source=review', '/order/853933', '/order/853933/', '/order/853933?utm_source=review']) {
      const good = await app.inject({ method: 'GET', url });
      expect(good.statusCode, `URL ${url} должен возвращать 200`).toBe(200);
      expect(good.headers['content-type']).toContain('text/html');
    }
  });

  it('BC-AP-17 — 404 JSON для /api/* работает и без собранного dist/', async () => {
    const noDistCtx = await createApp({
      dbPath: ':memory:',
      distDir: path.join(os.tmpdir(), 'buyer-cabinet-definitely-missing-dist'),
      logger: false,
    });
    await noDistCtx.app.ready();
    try {
      const api404 = await noDistCtx.app.inject({ method: 'GET', url: '/api/missing' });
      expect(api404.statusCode).toBe(404);
      expect(api404.json().error).toBe('Эндпоинт API не найден');
    } finally {
      await noDistCtx.app.close();
      noDistCtx.db.close();
    }
  });
});
