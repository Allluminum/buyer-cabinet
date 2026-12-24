import type { OrderStage, PaymentStatus } from '../../shared/types';
import { IconReset, IconSpinner } from './Icons';

interface DemoBarProps {
  currentStage: OrderStage;
  paymentStatus: PaymentStatus;
  allowedPaymentStatuses: PaymentStatus[];
  canReset: boolean;
  busy: boolean;
  pendingStage: OrderStage | null;
  pendingPayment: PaymentStatus | null;
  pendingReset: boolean;
  onSelectStage: (stage: OrderStage) => void;
  onChangePayment: (status: PaymentStatus) => void;
  onReset: () => void;
}

const DEMO_STAGES: { id: OrderStage; label: string; title: string }[] = [
  { id: 'received', label: 'Принята', title: 'Заявка принята (0/10, счёт не выставлен)' },
  { id: 'matching', label: 'Подбор 9/10', title: 'Подбираем товары (9/10 позиций оценены)' },
  { id: 'offer_ready', label: 'Готово 10/10', title: 'Предложение готово (все 10/10 позиций оценены)' },
  { id: 'in_fulfillment', label: 'Сборка', title: 'Комплектуем заказ (оплачено полностью)' },
  { id: 'shipped', label: 'Отгрузка', title: 'Готово к отгрузке (оплачено полностью)' },
];

const PAYMENT_SHORT_LABELS: Record<PaymentStatus, string> = {
  not_invoiced: 'Не выставлен',
  unpaid: 'Ожидает оплаты',
  partially_paid: 'Частично',
  paid: 'Оплачено',
};

export function DemoBar({
  currentStage,
  paymentStatus,
  allowedPaymentStatuses,
  canReset,
  busy,
  pendingStage,
  pendingPayment,
  pendingReset,
  onSelectStage,
  onChangePayment,
  onReset,
}: DemoBarProps) {
  const canTogglePayment = allowedPaymentStatuses.length > 1;

  return (
    <aside className="demo-bar" aria-label="Демо-симулятор статусов заявки">
      <div className="container demo-bar__inner">
        <div className="demo-bar__group">
          <span className="demo-bar__badge">Демо</span>
          <span className="demo-bar__label">Этап:</span>
          <div className="demo-bar__controls" role="group" aria-label="Этап заявки">
            {DEMO_STAGES.map((st) => {
              const active = st.id === currentStage;
              const isPending = st.id === pendingStage;
              return (
                <button
                  key={st.id}
                  type="button"
                  className={`demo-chip${active ? ' demo-chip--active' : ''}${isPending ? ' demo-chip--pending' : ''}`}
                  aria-pressed={active}
                  disabled={busy}
                  onClick={() => onSelectStage(st.id)}
                  title={st.title}
                >
                  {isPending && <IconSpinner size={11} />}
                  <span>{st.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="demo-bar__right">
          <div className="demo-bar__payment">
            <span className="demo-bar__label">Оплата:</span>
            {canTogglePayment ? (
              <div className="payment-switch" role="group" aria-label="Статус оплаты">
                {allowedPaymentStatuses.map((st) => {
                  const isActive = st === paymentStatus;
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
            ) : (
              <span className="demo-payment-fixed" title="На этом этапе статус оплаты фиксирован">
                {PAYMENT_SHORT_LABELS[paymentStatus]}
              </span>
            )}
          </div>

          {canReset && (
            <button
              type="button"
              className={`demo-reset${pendingReset ? ' demo-reset--pending' : ''}`}
              disabled={busy}
              onClick={onReset}
              title="Вернуть исходные данные (Подбор 9/10, 131 786 ₽)"
            >
              {pendingReset ? <IconSpinner size={12} /> : <IconReset size={12} />}
              <span>Сброс</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
