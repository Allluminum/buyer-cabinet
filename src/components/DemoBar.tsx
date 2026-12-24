import type { DemoScenarioId, DemoScenarioOption, PaymentStatus } from '../../shared/types';
import { IconReset, IconSpinner } from './Icons';

interface DemoBarProps {
  scenarios: DemoScenarioOption[];
  activeScenario: DemoScenarioId;
  paymentStatus: PaymentStatus;
  allowedPaymentStatuses: PaymentStatus[];
  canReset: boolean;
  busy: boolean;
  pendingScenario: DemoScenarioId | null;
  pendingPayment: PaymentStatus | null;
  pendingReset: boolean;
  onSelectScenario: (id: DemoScenarioId) => void;
  onChangePayment: (status: PaymentStatus) => void;
  onReset: () => void;
}

const PAYMENT_SHORT_LABELS: Record<PaymentStatus, string> = {
  not_invoiced: 'Не выставлен',
  unpaid: 'Ожидает оплаты',
  partially_paid: 'Частично',
  paid: 'Оплачено',
};

export function DemoBar({
  scenarios,
  activeScenario,
  paymentStatus,
  allowedPaymentStatuses,
  canReset,
  busy,
  pendingScenario,
  pendingPayment,
  pendingReset,
  onSelectScenario,
  onChangePayment,
  onReset,
}: DemoBarProps) {
  const canTogglePayment = allowedPaymentStatuses.length > 1;

  return (
    <aside className="demo-bar" aria-label="Демо-симулятор статусов заявки">
      <div className="container demo-bar__inner">
        <div className="demo-bar__group">
          <span className="demo-bar__badge">Демо</span>
          <span className="demo-bar__label">Сценарий:</span>
          <div className="demo-bar__controls" role="group" aria-label="Состояния заявки">
            {scenarios.map((sc) => {
              const active = sc.id === activeScenario;
              const isPending = sc.id === pendingScenario;
              return (
                <button
                  key={sc.id}
                  type="button"
                  className={`demo-chip${active ? ' demo-chip--active' : ''}${isPending ? ' demo-chip--pending' : ''}`}
                  aria-pressed={active}
                  disabled={busy}
                  onClick={() => onSelectScenario(sc.id)}
                  title={sc.label}
                >
                  {isPending && <IconSpinner size={11} />}
                  <span>{sc.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="demo-bar__right">
          {canTogglePayment && (
            <div className="demo-bar__payment">
              <span className="demo-bar__label">Оплата:</span>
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
            </div>
          )}

          {canReset && (
            <button
              type="button"
              className={`demo-reset${pendingReset ? ' demo-reset--pending' : ''}`}
              disabled={busy}
              onClick={onReset}
              title="Вернуть исходные данные (9/10 позиций, 131 786 ₽)"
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
