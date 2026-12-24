import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { createApp } from '../../server/app';

test.describe('Сьют 6: REST API и бэкенд (BC-AP-01..BC-AP-17)', () => {
  test('BC-AP-01 — GET /api/health возвращает статус ok, номер заявки и 10 позиций', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('buyer-cabinet-api');
    expect(body.orderNumber).toBe('853933');
    expect(body.itemsCount).toBe(10);
  });

  test('BC-AP-02 — GET /api/orders/853933 возвращает полный контракт заявки', async ({ request }) => {
    const res = await request.get('/api/orders/853933', { headers: { 'x-demo-session': 'e2e-ap02' } });
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.number).toBe('853933');
    expect(data.stage).toBe('matching');
    expect(data.paymentStatus).toBe('unpaid');
    expect(data.processedCount).toBe(9);
    expect(data.pendingCount).toBe(1);
    expect(data.items).toHaveLength(10);
    expect(data.totalKopecks).toBe(13178600);
    expect(data.payer.inn).toBe('0000000000');
  });

  test('BC-AP-03 — GET /api/orders/999999 возвращает 404 для несуществующей заявки', async ({ request }) => {
    const res = await request.get('/api/orders/999999');
    expect(res.status()).toBe(404);
    expect((await res.json()).error).toBe('Заявка не найдена');
  });

  test('BC-AP-04 — 404 для несуществующей заявки 999999 на всех остальных эндпоинтах', async ({ request }) => {
    const r1 = await request.patch('/api/orders/999999/demo-state', { data: { scenario: 'shipped' } });
    const r2 = await request.post('/api/orders/999999/reset');
    const r3 = await request.post('/api/orders/999999/comments', { data: { message: 'Тест' } });
    const r4 = await request.get('/api/orders/999999/invoice');
    for (const r of [r1, r2, r3, r4]) {
      expect(r.status()).toBe(404);
      expect((await r.json()).error).toBe('Заявка не найдена');
    }
  });

  test('BC-AP-05 — PATCH /api/orders/853933/demo-state с пустым телом возвращает 400 и details.formErrors', async ({ request }) => {
    const res = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': 'e2e-ap05' },
      data: {},
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Некорректные параметры состояния');
    expect(body.details.formErrors).toContain('Нужно указать scenario, stage или paymentStatus');
  });

  test('BC-AP-06 — PATCH /demo-state с невалидным stage или конфликтом scenario+stage возвращает 400', async ({ request }) => {
    const r1 = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': 'e2e-ap06' },
      data: { stage: 'hacked' },
    });
    expect(r1.status()).toBe(400);

    const r2 = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': 'e2e-ap06' },
      data: { scenario: 'shipped', stage: 'received' },
    });
    expect(r2.status()).toBe(400);
    expect((await r2.json()).details.formErrors[0]).toContain('Нельзя одновременно передавать scenario');
  });

  test('BC-AP-07 — PATCH /api/orders/853933/demo-state отклоняет несовместимую оплату (422)', async ({ request }) => {
    const res = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': 'e2e-ap07' },
      data: { paymentStatus: 'paid' },
    });
    expect(res.status()).toBe(422);
    expect((await res.json()).allowedPaymentStatuses).toEqual(['unpaid', 'partially_paid']);
  });

  test('BC-AP-08 — PATCH /api/orders/853933/demo-state с одновременными stage и несовместимым paymentStatus → 422', async ({ request }) => {
    const bad = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': 'e2e-ap08' },
      data: { stage: 'received', paymentStatus: 'paid' },
    });
    expect(bad.status()).toBe(422);
    expect((await bad.json()).allowedPaymentStatuses).toEqual(['not_invoiced']);

    const ok = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': 'e2e-ap08' },
      data: { stage: 'offer_ready', paymentStatus: 'partially_paid' },
    });
    expect(ok.status()).toBe(200);
    const data = await ok.json();
    expect(data.stage).toBe('offer_ready');
    expect(data.paymentStatus).toBe('partially_paid');
  });

  test('BC-AP-09 — POST /api/orders/853933/comments: граничные значения длины (1, пробелы, 2, 1000, 1001) и author', async ({ request }) => {
    const sid = 'e2e-ap09';
    await request.post('/api/orders/853933/reset', { headers: { 'x-demo-session': sid } });

    for (const data of [
      { message: 'a' },
      { message: '   ' },
      { message: 'x'.repeat(1001) },
      { author: 'а'.repeat(81), message: 'Нормальный текст' },
    ]) {
      const r = await request.post('/api/orders/853933/comments', { headers: { 'x-demo-session': sid }, data });
      expect(r.status()).toBe(400);
    }

    const ok2 = await request.post('/api/orders/853933/comments', {
      headers: { 'x-demo-session': sid },
      data: { message: 'Ок' },
    });
    expect(ok2.status()).toBe(201);
    expect((await ok2.json()).author).toBe('Покупатель');

    const ok1000 = await request.post('/api/orders/853933/comments', {
      headers: { 'x-demo-session': sid },
      data: { message: 'я'.repeat(1000) },
    });
    expect(ok1000.status()).toBe(201);
  });

  test('BC-AP-10 — POST /api/orders/853933/comments с несуществующим itemId возвращает 400', async ({ request }) => {
    const res = await request.post('/api/orders/853933/comments', {
      headers: { 'x-demo-session': 'e2e-ap10' },
      data: { itemId: 99, message: 'Тестовый вопрос' },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toBe('Позиция #99 не найдена в заявке');
  });

  test('BC-AP-11 — POST /api/orders/853933/reset сбрасывает demo_sessions, comments и invoice_downloads', async ({ request }) => {
    const r1 = 'e2e-ap11-1';
    const r2 = 'e2e-ap11-2';
    await request.patch('/api/orders/853933/demo-state', { headers: { 'x-demo-session': r1 }, data: { scenario: 'shipped' } });
    await request.patch('/api/orders/853933/demo-state', { headers: { 'x-demo-session': r2 }, data: { scenario: 'shipped' } });
    await request.post('/api/orders/853933/comments', { headers: { 'x-demo-session': r1 }, data: { itemId: 10, message: 'Вопрос' } });
    await request.get(`/api/orders/853933/invoice?session=${r1}`);

    const reset = await request.post('/api/orders/853933/reset', { headers: { 'x-demo-session': r1 } });
    expect(reset.status()).toBe(200);
    const d1 = await reset.json();
    expect(d1.isDefaultState).toBe(true);
    expect(d1.comments).toHaveLength(0);
    expect(d1.invoice.downloadCount).toBe(0);
    expect(d1.invoice.lastDownloadedAt).toBeNull();

    const d2 = await (await request.get('/api/orders/853933', { headers: { 'x-demo-session': r2 } })).json();
    expect(d2.stage).toBe('shipped');
  });

  test('BC-AP-12 — GET /api/orders/853933/invoice отдаёт PDF с attachment и Cache-Control: no-store', async ({ request }) => {
    const dl = await request.get('/api/orders/853933/invoice?session=e2e-ap12');
    expect(dl.status()).toBe(200);
    expect(dl.headers()['content-type']).toBe('application/pdf');
    expect(dl.headers()['content-disposition']).toBe('attachment; filename="invoice-DEMO-853933.pdf"');
    expect(dl.headers()['cache-control']).toBe('no-store');
    expect((await dl.body()).subarray(0, 4).toString('utf-8')).toBe('%PDF');
  });

  test('BC-AP-13 — GET /api/orders/853933/invoice?inline=1 отдаёт PDF с Content-Disposition: inline', async ({ request }) => {
    const prev = await request.get('/api/orders/853933/invoice?inline=1&session=e2e-ap13');
    expect(prev.status()).toBe(200);
    expect(prev.headers()['content-type']).toBe('application/pdf');
    expect(prev.headers()['content-disposition']).toBe('inline; filename="invoice-DEMO-853933.pdf"');
    expect((await prev.body()).subarray(0, 4).toString('utf-8')).toBe('%PDF');
  });

  test('BC-AP-14 — Санитизация X-Demo-Session от спецсимволов и SQL-инъекций', async ({ request }) => {
    const inj = await request.get('/api/orders/853933', {
      headers: { 'x-demo-session': "' OR 1=1; DROP TABLE orders;--" },
    });
    expect(inj.status()).toBe(200);
    const check = await request.get('/api/health');
    expect((await check.json()).itemsCount).toBe(10);
  });

  test('BC-AP-15 — Неизвестный API-маршрут отдаёт 404 JSON, а неизвестный веб-маршрут и чужой /order/999 — 404 HTML', async ({ request }) => {
    const api404 = await request.get('/api/does-not-exist');
    expect(api404.status()).toBe(404);
    expect((await api404.json()).error).toBe('Эндпоинт API не найден');

    const web404 = await request.get('/unknown-page-xyz');
    expect(web404.status()).toBe(404);
    expect(web404.headers()['content-type']).toContain('text/html');
    expect(await web404.text()).toContain('Страница не найдена');

    const badOrder = await request.get('/order/999');
    expect(badOrder.status()).toBe(404);
  });

  test('BC-AP-16 — Изоляция счётчика скачиваний PDF между сессиями (download и preview)', async ({ request }) => {
    const a = 'e2e-ap16-a';
    const b = 'e2e-ap16-b';
    await request.post('/api/orders/853933/reset', { headers: { 'x-demo-session': a } });
    await request.post('/api/orders/853933/reset', { headers: { 'x-demo-session': b } });

    await request.get(`/api/orders/853933/invoice?session=${a}`);
    await request.get(`/api/orders/853933/invoice?inline=1&session=${a}`);

    const ordA = await (await request.get('/api/orders/853933', { headers: { 'x-demo-session': a } })).json();
    const ordB = await (await request.get('/api/orders/853933', { headers: { 'x-demo-session': b } })).json();
    expect(ordA.invoice.downloadCount).toBe(2);
    expect(ordA.invoice.lastDownloadedAt).not.toBeNull();
    expect(ordB.invoice.downloadCount).toBe(0);
    expect(ordB.invoice.lastDownloadedAt).toBeNull();
  });

  test('BC-AP-17 — Неизвестный маршрут /api/* возвращает 404 JSON даже без собранного фронтенда dist/', async () => {
    const ctx = await createApp({
      dbPath: ':memory:',
      distDir: path.join(os.tmpdir(), 'buyer-cabinet-e2e-no-dist'),
      logger: false,
    });
    await ctx.app.ready();
    try {
      const res = await ctx.app.inject({ method: 'GET', url: '/api/missing' });
      expect(res.statusCode).toBe(404);
      expect(res.json().error).toBe('Эндпоинт API не найден');
    } finally {
      await ctx.app.close();
      ctx.db.close();
    }
  });
});
