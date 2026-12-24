import type { OrderViewResponse, PaymentStatus } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconDownload, IconSpinner } from './Icons';

interface OrderHeaderProps {
  order: OrderViewResponse;
  busy: boolean;
  pendingPayment: PaymentStatus | null;
  downloadingPdf: boolean;
  onDownloadInvoice: () => void;
  onChangePayment: (status: PaymentStatus) => void;
}

const PAYMENT_SHORT_LABELS: Record<PaymentStatus, string> = {
  not_invoiced: 'Не выставлен',
  unpaid: 'Ожидает оплаты',
  partially_paid: 'Частично',
  paid: 'Оплачено',
};

export function OrderHeader({
  order,
  busy,
  pendingPayment,
  downloadingPdf,
  onDownloadInvoice,
  onChangePayment,
}: OrderHeaderProps) {
  const { currentStageInfo, paymentInfo, allowedPaymentStatuses, invoice } = order;
  const canTogglePayment = allowedPaymentStatuses.length > 1;

  return (
    <section className="order-header reveal reveal--1" aria-labelledby="order-title">
      <div className="order-header__docline">
        <span className="order-header__payer">{order.payer.name}</span>
        <span className="order-header__sep" aria-hidden="true">·</span>
        <span className="mono order-header__inn">ИНН {order.payer.inn}</span>
      </div>

      <h1 id="order-title" className="order-header__title">
        Заявка №&nbsp;{order.number}
      </h1>

      {/* Две независимые оси: аккуратная табличная пара строк */}
      <div className="status-strip">
        <div className="status-axis">
          <span className="status-axis__label">Обработка</span>
          <div className="status-axis__body">
            <span
              key={order.stage}
              className={`status-dot status-dot--stage-${order.stage} data-flash`}
            >
              {currentStageInfo.title}
            </span>
            <span className="status-axis__meta">
              {order.processedCount} из {order.totalCount}
              {order.pendingCount > 0 && order.processedCount > 0
                ? ` · ${pluralPositions(order.pendingCount)} в подборе`
                : ''}
            </span>
          </div>
        </div>

        <div className="status-axis">
          <span className="status-axis__label">Оплата</span>
          <div className="status-axis__body">
            <span
              key={order.paymentStatus}
              className={`status-dot status-dot--pay-${paymentInfo.tone} data-flash`}
            >
              {paymentInfo.title}
            </span>

            {canTogglePayment && (
              <div className="payment-switch" role="group" aria-label="Статус оплаты">
                {allowedPaymentStatuses.map((st) => {
                  const isActive = st === order.paymentStatus;
                  const isPending = st === pendingPayment;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={busy}
                      className={`payment-switch__btn${isActive ? ' payment-switch__btn--active' : ''}${isPending ? ' payment-switch__btn--pending' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => onChangePayment(st)}
                    >
                      {isPending && <IconSpinner size={10} />}
                      <span>{PAYMENT_SHORT_LABELS[st]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Компактный CTA только на мобильных/планшетах (<=1080px), где сайдбар ниже */}
      {invoice.available && (
        <div className="mobile-pay-cta">
          <div className="mobile-pay-cta__sum">
            <span className="mobile-pay-cta__label">
              {order.isTotalFinal ? 'Итого' : `Предварительно (${order.processedCount}/${order.totalCount})`}
            </span>
            <strong className="num">{formatRub(order.totalKopecks)}</strong>
          </div>
          <a
            href={invoice.downloadUrl}
            download={`invoice-${invoice.number}.pdf`}
            onClick={onDownloadInvoice}
            className={`btn btn--primary btn--sm${downloadingPdf ? ' btn--loading' : ''}`}
          >
            {downloadingPdf ? <IconSpinner size={14} /> : <IconDownload size={14} />}
            <span>{invoice.isPreliminary ? 'Скачать предварительный счёт' : 'Скачать счёт PDF'}</span>
          </a>
        </div>
      )}

      <p
        key={`${order.stage}-${order.paymentStatus}`}
        className={`order-summary-line data-flash${currentStageInfo.actionOwner === 'buyer' ? ' order-summary-line--action' : ''}`}
      >
        {currentStageInfo.description}
        {currentStageInfo.actionRequiredText && currentStageInfo.actionOwner === 'buyer' && (
          <>
            {' '}
            <strong>{currentStageInfo.actionRequiredText}</strong>
          </>
        )}
      </p>
    </section>
  );
}
