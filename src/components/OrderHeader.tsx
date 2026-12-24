import type { OrderViewResponse, PaymentStatus } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconClock, IconDownload, IconExternal } from './Icons';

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
  const { currentStageInfo, paymentInfo, invoice, allowedPaymentStatuses } = order;
  const canTogglePayment = allowedPaymentStatuses.length > 1;

  return (
    <section className="sheet order-header" aria-labelledby="order-title">
      <div className="order-header__top">
        <div className="order-header__identity">
          <div className="order-header__docline">
            <span className="order-header__payer">{order.payer.name}</span>
            <span className="order-header__sep" aria-hidden="true">·</span>
            <span className="mono order-header__inn">ИНН {order.payer.inn}</span>
          </div>
          <h1 id="order-title" className="order-header__title">
            Заявка №&nbsp;<span className="mono">{order.number}</span>
          </h1>
        </div>

        <div className="order-header__actions">
          {invoice.available ? (
            <>
              <a
                href={invoice.downloadUrl}
                download={`invoice-${invoice.number}.pdf`}
                onClick={onDownloadInvoice}
                className="btn btn--primary"
              >
                <IconDownload size={16} />
                <span>
                  {invoice.isPreliminary
                    ? `Скачать предварительный счёт`
                    : `Скачать счёт PDF`}
                </span>
              </a>
              <a
                href={invoice.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onDownloadInvoice}
                className="btn btn--ghost"
              >
                <IconExternal size={15} />
                <span>Открыть PDF</span>
              </a>
            </>
          ) : (
            <div className="invoice-unavailable">
              <IconClock size={15} />
              <span>Счёт появится после подбора позиций</span>
            </div>
          )}
        </div>
      </div>

      {/* Две независимые оси: Обработка заявки и Оплата */}
      <div className="status-axes">
        <div className="status-axis">
          <div className="status-axis__head">
            <span className="status-axis__caption">Обработка заявки</span>
            <span className="mono status-axis__counter">
              {order.processedCount} из {order.totalCount} поз.
            </span>
          </div>
          <div className="status-axis__value-row">
            <span className={`state-tag state-tag--stage-${order.stage}`}>
              {currentStageInfo.title}
            </span>
            {order.pendingCount > 0 && order.processedCount > 0 && (
              <span className="status-axis__note">
                {pluralPositions(order.pendingCount)} в подборе
              </span>
            )}
          </div>
        </div>

        <div className="status-axis">
          <div className="status-axis__head">
            <span className="status-axis__caption">Оплата (отдельно от обработки)</span>
            {canTogglePayment && (
              <div className="payment-switch-wrap">
                <span className="payment-switch-label">Демо:</span>
                <div className="payment-switch" role="group" aria-label="Переключить статус оплаты в демо">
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
              </div>
            )}
          </div>
          <div className="status-axis__value-row">
            <span className={`state-tag state-tag--pay-${paymentInfo.tone}`}>
              {paymentInfo.title}
            </span>
            <span className="status-axis__note">
              {order.processedCount > 0 ? (
                <>
                  <strong className="mono">{formatRub(order.totalKopecks)}</strong>
                  {!order.isTotalFinal ? ' (предварительно)' : ' (итого)'}
                </>
              ) : (
                'Сумма формируется'
              )}
            </span>
          </div>
          <p className="status-axis__desc">{paymentInfo.description}</p>
        </div>
      </div>

      {/* Что сейчас происходит и нужно ли действие покупателя */}
      <div
        className={`guidance-box${currentStageInfo.actionOwner === 'buyer' ? ' guidance-box--action' : ''}`}
      >
        <div className="guidance-box__main">
          <p className="guidance-box__desc">{currentStageInfo.description}</p>
          <p className="guidance-box__next">
            <strong>Дальше:</strong> {currentStageInfo.nextStep}
          </p>
        </div>
        {currentStageInfo.actionRequiredText && (
          <div className="guidance-box__action">
            <span className="guidance-box__action-label">
              {currentStageInfo.actionOwner === 'buyer' ? 'Требуется ваше действие' : 'Что можно сделать сейчас'}
            </span>
            <p>{currentStageInfo.actionRequiredText}</p>
          </div>
        )}
      </div>
    </section>
  );
}
