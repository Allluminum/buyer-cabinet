import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { OrderItem, OrderViewResponse } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconCheck, IconCopy, IconDownload, IconExternal, IconSpinner } from './Icons';

interface SummarySidebarProps {
  order: OrderViewResponse;
  syncing: boolean;
  downloadingPdf: boolean;
  selectedItemForQuestion: OrderItem | null;
  onClearSelectedItem: () => void;
  onDownloadInvoice: () => void;
  onSubmitComment: (message: string, itemId: number | null) => Promise<void>;
  onNotify: (message: string) => void;
}

export function SummarySidebar({
  order,
  syncing,
  downloadingPdf,
  selectedItemForQuestion,
  onClearSelectedItem,
  onDownloadInvoice,
  onSubmitComment,
  onNotify,
}: SummarySidebarProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify('ИНН и КПП скопированы');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // буфер обмена недоступен
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (trimmed.length < 2) {
      setCommentError('Напишите хотя бы пару слов.');
      return;
    }
    if (trimmed.length > 1000) {
      setCommentError(`Максимум 1000 символов (сейчас ${trimmed.length}).`);
      return;
    }
    setSending(true);
    setCommentError(null);
    try {
      await onSubmitComment(trimmed, selectedItemForQuestion?.id ?? null);
      setCommentText('');
      onClearSelectedItem();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Не удалось отправить сообщение');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="sidebar reveal reveal--4" aria-label="Счёт, сроки и реквизиты">
      {/* Итог и счёт — единственный блок PDF на странице */}
      <section className={`rail-section${syncing ? ' is-syncing' : ''}`} id="invoice" aria-labelledby="summary-heading">
        <div className="rail-section__head">
          <h2 id="summary-heading" className="rail-label">
            {order.processedCount === 0
              ? 'Сумма заявки'
              : order.isTotalFinal
                ? `Итого · ${order.totalCount} позиций`
                : `Предварительно · ${order.processedCount} из ${order.totalCount}`}
          </h2>
          <span className="mono rail-invoice-num">{order.invoice.number}</span>
        </div>

        <div className="summary-amount">
          <span
            key={`${order.totalKopecks}-${order.processedCount}`}
            className="num summary-amount__value data-flash"
          >
            {order.processedCount > 0 ? formatRub(order.totalKopecks) : 'Оценивается'}
          </span>
          <p className="summary-amount__note">
            {order.processedCount === 0
              ? 'Итог появится после оценки позиций у поставщиков.'
              : order.pendingCount > 0
                ? '1 позиция ещё в подборе — после оценки сумма увеличится.'
                : 'Все 10 позиций оценены, отдельного НДС нет.'}
          </p>
        </div>

        <div className="invoice-actions">
          {order.invoice.available ? (
            <>
              <a
                href={order.invoice.downloadUrl}
                download={`invoice-${order.invoice.number}.pdf`}
                onClick={onDownloadInvoice}
                className={`btn btn--primary btn--full${downloadingPdf ? ' btn--loading' : ''}`}
              >
                {downloadingPdf ? <IconSpinner size={15} /> : <IconDownload size={15} />}
                <span>
                  {order.invoice.isPreliminary ? 'Скачать предварительный счёт' : 'Скачать счёт PDF'}
                </span>
              </a>
              <a
                href={order.invoice.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onDownloadInvoice}
                className="invoice-preview-link"
              >
                <IconExternal size={13} />
                <span>Открыть PDF в новой вкладке</span>
              </a>
            </>
          ) : (
            <p className="invoice-wait">
              Счёт сформируется после оценки первых позиций.
            </p>
          )}

          <p className="invoice-footnote">
            {order.invoice.note}
            {order.invoice.downloadCount > 0 && (
              <>
                {' '}
                · Скачиваний: <span className="num">{order.invoice.downloadCount}</span>
              </>
            )}
          </p>
        </div>
      </section>

      {/* Сроки отгрузки */}
      <section className={`rail-section${syncing ? ' is-syncing' : ''}`} aria-label="Сроки отгрузки">
        <h3 className="rail-label">Отгрузка после оплаты</h3>
        <ul className="shipping-list">
          {order.shippingBuckets.map((bucket) => (
            <li key={bucket.eta} className="shipping-list__item">
              <span>{bucket.eta.replace(' после оплаты', '')}</span>
              <span className="num shipping-list__count">{pluralPositions(bucket.count)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Реквизиты плательщика */}
      <section className="rail-section" id="payer" aria-labelledby="payer-heading">
        <div className="rail-section__head">
          <h2 id="payer-heading" className="rail-label">
            Плательщик
          </h2>
          {order.payer.isFictional && <span className="fictional-tag">демо</span>}
        </div>

        <dl className="details-list">
          <div className="details-list__row">
            <dt>Организация</dt>
            <dd>{order.payer.name}</dd>
          </div>
          <div className="details-list__row">
            <dt>ИНН / КПП</dt>
            <dd className="details-list__copyable">
              <span className="mono">
                {order.payer.inn} / {order.payer.kpp}
              </span>
              <button
                type="button"
                className={`copy-btn${copiedKey === 'inn' ? ' copy-btn--copied' : ''}`}
                onClick={() => handleCopy('inn', `${order.payer.inn} / ${order.payer.kpp}`)}
                title="Скопировать ИНН и КПП"
              >
                {copiedKey === 'inn' ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{copiedKey === 'inn' ? 'Скопировано' : 'Копировать'}</span>
              </button>
            </dd>
          </div>
          <div className="details-list__row">
            <dt>Адрес</dt>
            <dd>{order.payer.address}</dd>
          </div>
          <div className="details-list__row">
            <dt>Почта</dt>
            <dd>
              <a href={`mailto:${order.payer.email}`} className="inline-link">
                {order.payer.email}
              </a>
            </dd>
          </div>
        </dl>
        <p className="payer-note">{order.payer.note}</p>
      </section>

      {/* Вопрос менеджеру */}
      <section className="rail-section rail-section--last" id="manager" aria-labelledby="manager-heading">
        <h2 id="manager-heading" className="rail-label">
          Вопрос менеджеру
        </h2>

        <form className="comment-form" onSubmit={handleSubmit}>
          {selectedItemForQuestion && (
            <div className="comment-context">
              <span className="comment-context__text">
                Позиция №{selectedItemForQuestion.id}: {selectedItemForQuestion.clientName}
              </span>
              <button type="button" className="comment-context__clear" onClick={onClearSelectedItem}>
                Убрать
              </button>
            </div>
          )}

          <label className="sr-only" htmlFor="manager-question-input">
            Текст вопроса по заявке
          </label>
          <textarea
            id="manager-question-input"
            rows={2}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Уточнить сроки, замену или доставку…"
            disabled={sending}
          />
          {commentError && <p className="form-error">{commentError}</p>}

          <button type="submit" className="btn btn--ghost btn--full" disabled={sending}>
            {sending && <IconSpinner size={14} />}
            <span>{sending ? 'Сохраняю…' : 'Отправить вопрос'}</span>
          </button>
        </form>

        {order.comments.length > 0 && (
          <ul className="comments-list" aria-label="Отправленные вопросы">
            {order.comments.map((c) => (
              <li key={c.id} className="comment-item">
                <div className="comment-item__meta">
                  <span>{c.itemId ? `Позиция №${c.itemId}` : 'По заявке'}</span>
                  <time className="num" dateTime={c.createdAt}>
                    {new Date(c.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </div>
                <p className="comment-item__text">{c.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
