import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { OrderItem, OrderViewResponse } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconCheck, IconCopy, IconDownload, IconExternal, IconMessage } from './Icons';

interface SummarySidebarProps {
  order: OrderViewResponse;
  selectedItemForQuestion: OrderItem | null;
  onClearSelectedItem: () => void;
  onDownloadInvoice: () => void;
  onSubmitComment: (message: string, itemId: number | null) => Promise<void>;
}

export function SummarySidebar({
  order,
  selectedItemForQuestion,
  onClearSelectedItem,
  onDownloadInvoice,
  onSubmitComment,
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
    <aside className="sidebar" aria-label="Сводка, счёт и реквизиты">
      {/* Финансовая сводка и счёт */}
      <section className="sheet summary-card" id="invoice" aria-labelledby="summary-heading">
        <div className="summary-card__head">
          <h2 id="summary-heading" className="section-title">
            {order.isTotalFinal ? 'Итог и счёт' : 'Предварительный итог'}
          </h2>
          <span className={`mini-status mini-status--${order.isTotalFinal ? 'final' : 'prelim'}`}>
            {order.processedCount === 0
              ? 'Оценка не готова'
              : order.isTotalFinal
                ? 'Финальная сумма'
                : `${order.processedCount} из ${order.totalCount} поз.`}
          </span>
        </div>

        <div className="summary-amount">
          <span className="mono summary-amount__value">
            {order.processedCount > 0 ? formatRub(order.totalKopecks) : 'Оценивается'}
          </span>
          <p className="summary-amount__note">{order.totalNote}</p>
        </div>

        {/* Сводка по срокам отгрузки */}
        <div className="shipping-summary">
          <h3 className="subhead">Ориентир по отгрузке</h3>
          <ul className="shipping-list">
            {order.shippingBuckets.map((bucket) => (
              <li key={bucket.eta} className="shipping-list__item">
                <span>{bucket.eta}</span>
                <strong className="mono">{pluralPositions(bucket.count)}</strong>
              </li>
            ))}
          </ul>
        </div>

        {/* Блок счёта */}
        <div className="invoice-box">
          <div className="invoice-box__row">
            <span className="invoice-box__label">Счёт</span>
            <span className="mono invoice-box__num">{order.invoice.number}</span>
          </div>
          <div className="invoice-box__row">
            <span className="invoice-box__label">Оплата</span>
            <span className={`invoice-box__pay invoice-box__pay--${order.paymentInfo.tone}`}>
              {order.paymentInfo.title}
            </span>
          </div>

          {order.invoice.available ? (
            <div className="invoice-box__actions">
              <a
                href={order.invoice.downloadUrl}
                download={`invoice-${order.invoice.number}.pdf`}
                onClick={onDownloadInvoice}
                className="btn btn--primary btn--full"
              >
                <IconDownload size={16} />
                <span>Скачать PDF ({order.invoice.number})</span>
              </a>
              <a
                href={order.invoice.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onDownloadInvoice}
                className="btn btn--ghost btn--full"
              >
                <IconExternal size={15} />
                <span>Открыть в новой вкладке</span>
              </a>
            </div>
          ) : (
            <p className="invoice-box__wait">
              На этапе «Заявка принята» счёт ещё не сформирован. Переключите сценарий на «Подбор 9/10» или «Готово
              10/10», чтобы проверить скачивание PDF.
            </p>
          )}

          <p className="invoice-box__footnote">
            {order.invoice.note}
            {order.invoice.downloadCount > 0 && (
              <>
                {' '}
                · Скачиваний/просмотров в сессии: <span className="mono">{order.invoice.downloadCount}</span>.
              </>
            )}
          </p>
        </div>
      </section>

      {/* Реквизиты покупателя */}
      <section className="sheet payer-card" id="payer" aria-labelledby="payer-heading">
        <div className="payer-card__head">
          <h2 id="payer-heading" className="section-title">
            Реквизиты плательщика
          </h2>
          {order.payer.isFictional && <span className="fictional-tag">Учебные</span>}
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
                className="copy-btn"
                onClick={() => handleCopy('inn', `${order.payer.inn} / ${order.payer.kpp}`)}
                title="Скопировать ИНН и КПП"
              >
                {copiedKey === 'inn' ? <IconCheck size={13} /> : <IconCopy size={13} />}
                <span>{copiedKey === 'inn' ? 'Скопировано' : 'Копировать'}</span>
              </button>
            </dd>
          </div>
          <div className="details-list__row">
            <dt>Адрес</dt>
            <dd>{order.payer.address}</dd>
          </div>
          <div className="details-list__row">
            <dt>Электронная почта</dt>
            <dd>
              <a href={`mailto:${order.payer.email}`} className="inline-link">
                {order.payer.email}
              </a>
            </dd>
          </div>
        </dl>
        <p className="payer-card__note">{order.payer.note}</p>
      </section>

      {/* Вопрос менеджеру (живой бэкенд SQLite) */}
      <section className="sheet comments-card" id="manager" aria-labelledby="manager-heading">
        <div className="comments-card__head">
          <h2 id="manager-heading" className="section-title">
            Вопрос менеджеру
          </h2>
          <IconMessage size={16} className="comments-card__icon" />
        </div>

        <form className="comment-form" onSubmit={handleSubmit}>
          {selectedItemForQuestion && (
            <div className="comment-context">
              <span>
                По позиции <strong className="mono">№{selectedItemForQuestion.id}</strong>:{' '}
                {selectedItemForQuestion.clientName}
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
            rows={3}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Например: уточните срок по тройнику DN160/110 или возможность доставки в пятницу"
            disabled={sending}
          />
          {commentError && <p className="form-error">{commentError}</p>}

          <button type="submit" className="btn btn--secondary btn--full" disabled={sending}>
            {sending ? 'Сохраняю…' : 'Отправить вопрос менеджеру'}
          </button>
        </form>

        {order.comments.length > 0 && (
          <ul className="comments-list" aria-label="Отправленные вопросы">
            {order.comments.map((c) => (
              <li key={c.id} className="comment-item">
                <div className="comment-item__meta">
                  <span>{c.itemId ? `Позиция №${c.itemId}` : 'По всей заявке'}</span>
                  <time className="mono" dateTime={c.createdAt}>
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
