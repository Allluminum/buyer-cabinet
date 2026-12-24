import type { OrderViewResponse, PaymentStatus } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconDownload } from './Icons';

interface OrderHeaderProps {
  order: OrderViewResponse;
  busy: boolean;
  onDownloadInvoice: () => void;
  onChangePayment: (status: PaymentStatus) => void;
}

const PAYMENT_SHORT_LABELS: Record<PaymentStatus, string> = {
  not_invoiced: 'Не выставлен',
  unpaid: 'Ожидает оплаты',
  partially_paid: 'Частично',
  paid: 'Оплачено',
};

export function OrderHeader({ order, busy, onDownloadInvoice, onChangePayment }: OrderHeaderProps) {
  const { currentStageInfo, paymentInfo, allowedPaymentStatuses, invoice } = order;
  const canTogglePayment = allowedPaymentStatuses.length > 1;

  return (
    <section className="order-header" aria-labelledby="order-title">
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
            <span className={`status-dot status-dot--stage-${order.stage}`}>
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
            <span className={`status-dot status-dot--pay-${paymentInfo.tone}`}>
              {paymentInfo.title}
            </span>

            {canTogglePayment && (
              <div className="payment-switch" role="group" aria-label="Статус оплаты">
                {allowedPaymentStatuses.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    className={`payment-switch__btn${st === order.paymentStatus ? ' payment-switch__btn--active' : ''}`}
                    aria-pressed={st === order.paymentStatus}
                    onClick={() => onChangePayment(st)}
                  >
                    {PAYMENT_SHORT_LABELS[st]}
                  </button>
                ))}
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
            className="btn btn--primary btn--sm"
          >
            <IconDownload size={14} />
            <span>{invoice.isPreliminary ? 'Скачать предварительный счёт' : 'Скачать счёт PDF'}</span>
          </a>
        </div>
      )}

      <p className={`order-summary-line${currentStageInfo.actionOwner === 'buyer' ? ' order-summary-line--action' : ''}`}>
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
