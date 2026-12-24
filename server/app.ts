import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import { CabinetDatabase } from './db.js';
import {
  ALLOWED_PAYMENTS_BY_STAGE,
  DEMO_SCENARIOS,
  PAYMENT_DEFINITIONS,
  buildShippingBuckets,
  buildStagesList,
  calculateTotals,
  isValidStagePayment,
  normalizePaymentForStage,
  projectItemsForStage,
  resolveScenarioId,
} from './statusMachine.js';
import type { OrderStage, OrderViewResponse, PaymentStatus } from '../shared/types.js';

export interface AppOptions {
  dbPath?: string;
  dataDir?: string;
  distDir?: string;
  logger?: boolean;
}

const demoStateBodySchema = z
  .object({
    scenario: z
      .enum(['received', 'matching', 'matching_partial_paid', 'offer_ready', 'in_fulfillment', 'shipped'])
      .optional(),
    stage: z.enum(['received', 'matching', 'offer_ready', 'in_fulfillment', 'shipped']).optional(),
    paymentStatus: z.enum(['not_invoiced', 'unpaid', 'partially_paid', 'paid']).optional(),
  })
  .refine((v) => v.scenario !== undefined || v.stage !== undefined || v.paymentStatus !== undefined, {
    message: 'Нужно указать scenario, stage или paymentStatus',
  })
  .refine((v) => !(v.scenario !== undefined && (v.stage !== undefined || v.paymentStatus !== undefined)), {
    message: 'Нельзя одновременно передавать scenario вместе со stage или paymentStatus',
  });

const commentBodySchema = z.object({
  itemId: z.number().int().min(1).max(1000).nullable().optional(),
  author: z.string().trim().min(1).max(80).default('Покупатель'),
  message: z.string().trim().min(2, 'Слишком короткое сообщение').max(1000, 'Максимум 1000 символов'),
});

function getSessionId(req: FastifyRequest): string {
  const raw =
    (typeof req.headers['x-demo-session'] === 'string' && req.headers['x-demo-session']) ||
    (typeof (req.query as Record<string, unknown>)?.session === 'string' &&
      String((req.query as Record<string, unknown>).session)) ||
    'default';
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || 'default';
}

function buildOrderResponse(db: CabinetDatabase, orderNumber: string, sessionId: string): OrderViewResponse | null {
  const stored = db.getOrder(orderNumber);
  if (!stored) return null;

  const override = db.getSessionState(sessionId, orderNumber);
  const stage: OrderStage = override ? override.stage : stored.defaultStage;
  const paymentStatus: PaymentStatus = override ? override.paymentStatus : stored.defaultPaymentStatus;
  const updatedAt = override ? override.updatedAt : new Date().toISOString();

  const items = projectItemsForStage(stored.items, stage);
  const totals = calculateTotals(items);
  const stages = buildStagesList(stage, paymentStatus);
  const currentStageInfo = stages.find((s) => s.id === stage) ?? stages[0];
  const paymentInfo = PAYMENT_DEFINITIONS[paymentStatus];
  const dlStats = db.getInvoiceDownloadStats(sessionId, orderNumber);

  const invoiceAvailable = stage !== 'received';
  const isPreliminary = totals.pendingCount > 0;
  const isTotalFinal = totals.pendingCount === 0 && totals.processedCount > 0;

  let totalNote: string;
  if (totals.processedCount === 0) {
    totalNote = 'Позиции ещё не оценены. Итоговая сумма появится после подбора предложений у поставщиков.';
  } else if (totals.pendingCount > 0) {
    totalNote = `Предварительный итог по ${totals.processedCount} из ${totals.totalCount} позиций. Оставшаяся позиция ещё на подборе — после её оценки итоговая сумма увеличится.`;
  } else {
    totalNote = `Итоговая сумма по всем ${totals.totalCount} подобранным позициям. Отдельное начисление НДС не предусмотрено (учебные данные).`;
  }

  return {
    number: stored.number,
    currency: stored.currency,
    stage,
    paymentStatus,
    activeScenario: resolveScenarioId(stage, paymentStatus),
    isDefaultState: stage === stored.defaultStage && paymentStatus === stored.defaultPaymentStatus,
    processedCount: totals.processedCount,
    pendingCount: totals.pendingCount,
    totalCount: totals.totalCount,
    totalKopecks: totals.totalKopecks,
    isTotalFinal,
    totalNote,
    payer: stored.payer,
    invoice: {
      number: stored.invoiceNumber,
      filename: stored.invoiceFilename,
      downloadUrl: `/api/orders/${encodeURIComponent(stored.number)}/invoice?session=${encodeURIComponent(sessionId)}`,
      previewUrl: `/api/orders/${encodeURIComponent(stored.number)}/invoice?inline=1&session=${encodeURIComponent(sessionId)}`,
      available: invoiceAvailable,
      isPreliminary,
      isTraining: stored.invoiceIsTraining,
      note: stored.invoiceNote,
      downloadCount: dlStats.count,
      lastDownloadedAt: dlStats.lastDownloadedAt,
    },
    stages,
    currentStageInfo,
    paymentInfo,
    allowedPaymentStatuses: ALLOWED_PAYMENTS_BY_STAGE[stage],
    shippingBuckets: buildShippingBuckets(items),
    items,
    comments: db.listComments(sessionId, orderNumber),
    scenarios: DEMO_SCENARIOS,
    updatedAt,
  };
}

export async function createApp(options: AppOptions = {}): Promise<{ app: FastifyInstance; db: CabinetDatabase }> {
  const rootDir = process.cwd();
  const dataDir = options.dataDir ?? path.join(rootDir, 'data');
  const dbPath = options.dbPath ?? process.env.DB_PATH ?? path.join(dataDir, 'cabinet.sqlite');
  const distDir = options.distDir ?? path.join(rootDir, 'dist');
  const seedJsonPath = path.join(dataDir, 'order.json');
  const invoicePdfPath = path.join(dataDir, 'invoice-demo.pdf');
  const cachedInvoicePdf = fs.existsSync(invoicePdfPath) ? fs.readFileSync(invoicePdfPath) : null;

  const db = new CabinetDatabase(dbPath, seedJsonPath);
  const app = Fastify({ logger: options.logger ?? false });

  app.get('/api/health', async () => {
    const order = db.getOrder('853933');
    return {
      status: 'ok',
      service: 'buyer-cabinet-api',
      orderNumber: order?.number ?? null,
      itemsCount: order?.items.length ?? 0,
      timestamp: new Date().toISOString(),
    };
  });

  app.get<{ Params: { number: string } }>('/api/orders/:number', async (req, reply) => {
    const sessionId = getSessionId(req);
    const view = buildOrderResponse(db, req.params.number, sessionId);
    if (!view) {
      return reply.code(404).send({ error: 'Заявка не найдена' });
    }
    return view;
  });

  app.patch<{ Params: { number: string } }>('/api/orders/:number/demo-state', async (req, reply) => {
    const stored = db.getOrder(req.params.number);
    if (!stored) {
      return reply.code(404).send({ error: 'Заявка не найдена' });
    }
    const parsed = demoStateBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Некорректные параметры состояния', details: parsed.error.flatten() });
    }

    const sessionId = getSessionId(req);
    const current = db.getSessionState(sessionId, stored.number);
    let nextStage: OrderStage = current ? current.stage : stored.defaultStage;
    let nextPayment: PaymentStatus = current ? current.paymentStatus : stored.defaultPaymentStatus;

    if (parsed.data.scenario) {
      const sc = DEMO_SCENARIOS.find((s) => s.id === parsed.data.scenario);
      if (!sc) return reply.code(400).send({ error: 'Неизвестный демо-сценарий' });
      nextStage = sc.stage;
      nextPayment = sc.paymentStatus;
    } else {
      if (parsed.data.stage) {
        nextStage = parsed.data.stage;
        if (parsed.data.paymentStatus !== undefined) {
          if (!isValidStagePayment(nextStage, parsed.data.paymentStatus)) {
            return reply.code(422).send({
              error: `Статус оплаты «${parsed.data.paymentStatus}» несовместим с этапом «${nextStage}»`,
              allowedPaymentStatuses: ALLOWED_PAYMENTS_BY_STAGE[nextStage],
            });
          }
          nextPayment = parsed.data.paymentStatus;
        } else {
          nextPayment = normalizePaymentForStage(nextStage, nextPayment);
        }
      } else if (parsed.data.paymentStatus) {
        if (!isValidStagePayment(nextStage, parsed.data.paymentStatus)) {
          return reply.code(422).send({
            error: `Статус оплаты «${parsed.data.paymentStatus}» несовместим с этапом «${nextStage}»`,
            allowedPaymentStatuses: ALLOWED_PAYMENTS_BY_STAGE[nextStage],
          });
        }
        nextPayment = parsed.data.paymentStatus;
      }
    }

    db.setSessionState(sessionId, stored.number, nextStage, nextPayment);
    return buildOrderResponse(db, stored.number, sessionId);
  });

  app.post<{ Params: { number: string } }>('/api/orders/:number/reset', async (req, reply) => {
    const stored = db.getOrder(req.params.number);
    if (!stored) {
      return reply.code(404).send({ error: 'Заявка не найдена' });
    }
    const sessionId = getSessionId(req);
    db.resetSession(sessionId, stored.number);
    return buildOrderResponse(db, stored.number, sessionId);
  });

  app.post<{ Params: { number: string } }>('/api/orders/:number/comments', async (req, reply) => {
    const stored = db.getOrder(req.params.number);
    if (!stored) {
      return reply.code(404).send({ error: 'Заявка не найдена' });
    }
    const parsed = commentBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Проверьте текст сообщения', details: parsed.error.flatten() });
    }
    const itemId = parsed.data.itemId ?? null;
    if (itemId !== null && !stored.items.some((i) => i.id === itemId)) {
      return reply.code(400).send({ error: `Позиция #${itemId} не найдена в заявке` });
    }
    const sessionId = getSessionId(req);
    if (db.listComments(sessionId, stored.number).length >= 30) {
      return reply.code(429).send({ error: 'Достигнут лимит сообщений для одной демо-сессии (30).' });
    }
    const created = db.addComment(sessionId, stored.number, itemId, parsed.data.author, parsed.data.message);
    return reply.code(201).send(created);
  });

  app.get<{ Params: { number: string }; Querystring: { inline?: string } }>(
    '/api/orders/:number/invoice',
    async (req, reply) => {
      const stored = db.getOrder(req.params.number);
      if (!stored) {
        return reply.code(404).send({ error: 'Заявка не найдена' });
      }
      if (!cachedInvoicePdf) {
        return reply.code(404).send({ error: 'Файл счёта отсутствует на сервере' });
      }

      const sessionId = getSessionId(req);
      const override = db.getSessionState(sessionId, stored.number);
      const currentStage: OrderStage = override ? override.stage : stored.defaultStage;
      if (currentStage === 'received') {
        return reply.code(409).send({ error: 'Счёт ещё не сформирован на этапе «Заявка принята»' });
      }
      const inline = req.query.inline === '1' || req.query.inline === 'true';
      db.recordInvoiceDownload(sessionId, stored.number, inline ? 'preview' : 'download');

      const disposition = inline ? 'inline' : 'attachment';
      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', `${disposition}; filename="invoice-${stored.invoiceNumber}.pdf"`)
        .header('Cache-Control', 'no-store')
        .send(cachedInvoicePdf);
    },
  );

  // Отдаём собранный фронтенд в production, а обработчик 404 регистрируем всегда
  const hasDist = fs.existsSync(distDir);
  if (hasDist) {
    await app.register(fastifyStatic, {
      root: distDir,
      prefix: '/',
      wildcard: false,
    });
  }

  app.setNotFoundHandler((req, reply) => {
    const rawPath = req.url.split('?')[0];
    const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return reply.code(404).send({ error: 'Эндпоинт API не найден' });
    }
    if (hasDist && (pathname === '/' || pathname === '/order/853933')) {
      return reply.sendFile('index.html');
    }
    return reply
      .code(404)
      .type('text/html; charset=utf-8')
      .send(
        `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 — Страница не найдена</title><style>body{font-family:system-ui,sans-serif;background:#f5f6f4;color:#171c19;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px}main{background:#fff;border:1px solid #dde2dc;border-radius:10px;padding:32px;max-width:440px}h1{margin:0 0 8px;font-size:24px}p{margin:0 0 20px;color:#535e58;line-height:1.5}a{color:#144d46;font-weight:600;text-decoration:none}a:hover{text-decoration:underline}</style></head><body><main><h1>Страница не найдена</h1><p>Запрошенный адрес не существует в кабинете покупателя.</p><a href="/">Вернуться к заявке № 853933 →</a></main></body></html>`,
      );
  });

  return { app, db };
}
