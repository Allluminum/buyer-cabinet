import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  OrderComment,
  OrderItem,
  OrderPayer,
  OrderStage,
  PaymentStatus,
} from '../shared/types.js';

export interface SeedOrderJson {
  number: string;
  paymentStatus: PaymentStatus;
  processedCount: number;
  totalCount: number;
  currency: string;
  totalKopecks: number;
  payer: OrderPayer;
  invoice: {
    number: string;
    filename: string;
    url: string;
    isTraining: boolean;
    note: string;
  };
  items: OrderItem[];
  processingNote: string;
}

export interface StoredOrder {
  number: string;
  currency: string;
  defaultStage: OrderStage;
  defaultPaymentStatus: PaymentStatus;
  processingNote: string;
  payer: OrderPayer;
  invoiceNumber: string;
  invoiceFilename: string;
  invoiceIsTraining: boolean;
  invoiceNote: string;
  items: OrderItem[];
}

export interface SessionState {
  stage: OrderStage;
  paymentStatus: PaymentStatus;
  updatedAt: string;
}

export class CabinetDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string, seedJsonPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.migrate();
    this.seedIfNeeded(seedJsonPath);
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        number TEXT PRIMARY KEY,
        currency TEXT NOT NULL,
        default_stage TEXT NOT NULL,
        default_payment_status TEXT NOT NULL,
        processing_note TEXT NOT NULL,
        payer_json TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        invoice_filename TEXT NOT NULL,
        invoice_is_training INTEGER NOT NULL DEFAULT 1,
        invoice_note TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS order_items (
        order_number TEXT NOT NULL,
        id INTEGER NOT NULL,
        client_name TEXT NOT NULL,
        supplier_name TEXT,
        supplier_sku TEXT,
        quantity INTEGER NOT NULL,
        unit TEXT NOT NULL,
        unit_price_kopecks INTEGER,
        line_total_kopecks INTEGER,
        shipping_eta TEXT,
        status TEXT NOT NULL,
        PRIMARY KEY (order_number, id),
        FOREIGN KEY (order_number) REFERENCES orders(number) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS demo_sessions (
        session_id TEXT NOT NULL,
        order_number TEXT NOT NULL,
        stage TEXT NOT NULL,
        payment_status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (session_id, order_number),
        FOREIGN KEY (order_number) REFERENCES orders(number) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS order_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        order_number TEXT NOT NULL,
        item_id INTEGER,
        author TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (order_number) REFERENCES orders(number) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS invoice_downloads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        order_number TEXT NOT NULL,
        mode TEXT NOT NULL,
        downloaded_at TEXT NOT NULL,
        FOREIGN KEY (order_number) REFERENCES orders(number) ON DELETE CASCADE
      );
    `);
  }

  private seedIfNeeded(seedJsonPath: string): void {
    const raw = JSON.parse(fs.readFileSync(seedJsonPath, 'utf-8')) as SeedOrderJson;
    const exists = this.db.prepare('SELECT 1 FROM orders WHERE number = ?').get(raw.number);
    if (exists) {
      this.db
        .prepare('UPDATE orders SET payer_json = ?, invoice_note = ?, processing_note = ? WHERE number = ?')
        .run(JSON.stringify(raw.payer), raw.invoice.note, raw.processingNote, raw.number);
      return;
    }

    const defaultStage: OrderStage =
      raw.processedCount === 0
        ? 'received'
        : raw.processedCount < raw.totalCount
          ? 'matching'
          : 'offer_ready';

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          `INSERT INTO orders (
            number, currency, default_stage, default_payment_status, processing_note,
            payer_json, invoice_number, invoice_filename, invoice_is_training, invoice_note
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          raw.number,
          raw.currency,
          defaultStage,
          raw.paymentStatus,
          raw.processingNote,
          JSON.stringify(raw.payer),
          raw.invoice.number,
          raw.invoice.filename,
          raw.invoice.isTraining ? 1 : 0,
          raw.invoice.note,
        );

      const insertItem = this.db.prepare(
        `INSERT INTO order_items (
          order_number, id, client_name, supplier_name, supplier_sku,
          quantity, unit, unit_price_kopecks, line_total_kopecks, shipping_eta, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const item of raw.items) {
        insertItem.run(
          raw.number,
          item.id,
          item.clientName,
          item.supplierName,
          item.supplierSku,
          item.quantity,
          item.unit,
          item.unitPriceKopecks,
          item.lineTotalKopecks,
          item.shippingEta,
          item.status,
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  getOrder(orderNumber: string): StoredOrder | null {
    const row = this.db
      .prepare('SELECT * FROM orders WHERE number = ?')
      .get(orderNumber) as Record<string, unknown> | undefined;
    if (!row) return null;

    const itemRows = this.db
      .prepare('SELECT * FROM order_items WHERE order_number = ? ORDER BY id ASC')
      .all(orderNumber) as Record<string, unknown>[];

    const items: OrderItem[] = itemRows.map((r) => ({
      id: Number(r.id),
      clientName: String(r.client_name),
      supplierName: r.supplier_name === null ? null : String(r.supplier_name),
      supplierSku: r.supplier_sku === null ? null : String(r.supplier_sku),
      quantity: Number(r.quantity),
      unit: String(r.unit),
      unitPriceKopecks: r.unit_price_kopecks === null ? null : Number(r.unit_price_kopecks),
      lineTotalKopecks: r.line_total_kopecks === null ? null : Number(r.line_total_kopecks),
      shippingEta: r.shipping_eta === null ? null : String(r.shipping_eta),
      status: String(r.status) as OrderItem['status'],
    }));

    return {
      number: String(row.number),
      currency: String(row.currency),
      defaultStage: String(row.default_stage) as OrderStage,
      defaultPaymentStatus: String(row.default_payment_status) as PaymentStatus,
      processingNote: String(row.processing_note),
      payer: JSON.parse(String(row.payer_json)) as OrderPayer,
      invoiceNumber: String(row.invoice_number),
      invoiceFilename: String(row.invoice_filename),
      invoiceIsTraining: Boolean(row.invoice_is_training),
      invoiceNote: String(row.invoice_note),
      items,
    };
  }

  getSessionState(sessionId: string, orderNumber: string): SessionState | null {
    const row = this.db
      .prepare('SELECT stage, payment_status, updated_at FROM demo_sessions WHERE session_id = ? AND order_number = ?')
      .get(sessionId, orderNumber) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      stage: String(row.stage) as OrderStage,
      paymentStatus: String(row.payment_status) as PaymentStatus,
      updatedAt: String(row.updated_at),
    };
  }

  setSessionState(sessionId: string, orderNumber: string, stage: OrderStage, paymentStatus: PaymentStatus): SessionState {
    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO demo_sessions (session_id, order_number, stage, payment_status, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(session_id, order_number) DO UPDATE SET
           stage = excluded.stage,
           payment_status = excluded.payment_status,
           updated_at = excluded.updated_at`,
      )
      .run(sessionId, orderNumber, stage, paymentStatus, updatedAt);
    return { stage, paymentStatus, updatedAt };
  }

  resetSession(sessionId: string, orderNumber: string): void {
    this.db.exec('BEGIN');
    try {
      this.db
        .prepare('DELETE FROM demo_sessions WHERE session_id = ? AND order_number = ?')
        .run(sessionId, orderNumber);
      this.db
        .prepare('DELETE FROM order_comments WHERE session_id = ? AND order_number = ?')
        .run(sessionId, orderNumber);
      this.db
        .prepare('DELETE FROM invoice_downloads WHERE session_id = ? AND order_number = ?')
        .run(sessionId, orderNumber);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  listComments(sessionId: string, orderNumber: string): OrderComment[] {
    const rows = this.db
      .prepare(
        `SELECT id, item_id, author, message, created_at
         FROM order_comments
         WHERE session_id = ? AND order_number = ?
         ORDER BY id DESC LIMIT 50`,
      )
      .all(sessionId, orderNumber) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: Number(r.id),
      itemId: r.item_id === null ? null : Number(r.item_id),
      author: String(r.author),
      message: String(r.message),
      createdAt: String(r.created_at),
    }));
  }

  addComment(sessionId: string, orderNumber: string, itemId: number | null, author: string, message: string): OrderComment {
    const createdAt = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO order_comments (session_id, order_number, item_id, author, message, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(sessionId, orderNumber, itemId, author, message, createdAt);
    return {
      id: Number(res.lastInsertRowid),
      itemId,
      author,
      message,
      createdAt,
    };
  }

  recordInvoiceDownload(sessionId: string, orderNumber: string, mode: 'download' | 'preview'): void {
    this.db
      .prepare(
        `INSERT INTO invoice_downloads (session_id, order_number, mode, downloaded_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(sessionId, orderNumber, mode, new Date().toISOString());
  }

  getInvoiceDownloadStats(sessionId: string, orderNumber: string): { count: number; lastDownloadedAt: string | null } {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt, MAX(downloaded_at) AS last_at
         FROM invoice_downloads
         WHERE session_id = ? AND order_number = ?`,
      )
      .get(sessionId, orderNumber) as Record<string, unknown>;
    return {
      count: Number(row.cnt || 0),
      lastDownloadedAt: row.last_at === null ? null : String(row.last_at),
    };
  }

  close(): void {
    this.db.close();
  }
}
