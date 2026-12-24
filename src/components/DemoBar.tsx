import { useEffect, useRef, useState } from 'react';
import type { OrderStage, PaymentStatus } from '../../shared/types';
import { IconCheck, IconChevronDown, IconReset, IconSliders, IconSpinner } from './Icons';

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

const DEMO_STAGES: { id: OrderStage; label: string; hint: string }[] = [
  { id: 'received', label: 'Принята', hint: '0/10, без счёта' },
  { id: 'matching', label: 'Подбор 9/10', hint: '1 позиция в подборе' },
  { id: 'offer_ready', label: 'Готово 10/10', hint: 'все позиции оценены' },
  { id: 'in_fulfillment', label: 'Сборка', hint: 'оплачено, комплектуется' },
  { id: 'shipped', label: 'Отгрузка', hint: 'готово к выдаче' },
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
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canTogglePayment = allowedPaymentStatuses.length > 1;
  const activeStageMeta = DEMO_STAGES.find((s) => s.id === currentStage) ?? DEMO_STAGES[1];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="demo-menu" ref={rootRef}>
      <button
        type="button"
        className={`demo-trigger${open ? ' demo-trigger--open' : ''}${canReset ? ' demo-trigger--modified' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Демо-режим: переключение статуса заявки"
        onClick={() => setOpen((v) => !v)}
      >
        {busy ? <IconSpinner size={13} /> : <IconSliders size={13} />}
        <span className="demo-trigger__text">
          Демо<span className="demo-trigger__stage">: {activeStageMeta.label}</span>
        </span>
        <IconChevronDown size={12} className={`demo-trigger__chev${open ? ' demo-trigger__chev--up' : ''}`} />
      </button>

      {open && (
        <aside className="demo-bar" role="dialog" aria-label="Демо-симулятор статусов заявки">
          <div className="demo-popover__head">
            <span className="demo-popover__title">Демо-состояние заявки</span>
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

          <div className="demo-popover__section">
            <span className="demo-popover__label">Этап обработки</span>
            <div className="demo-popover__list" role="group" aria-label="Этап заявки">
              {DEMO_STAGES.map((st) => {
                const active = st.id === currentStage;
                const isPending = st.id === pendingStage;
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`demo-chip${active ? ' demo-chip--active' : ''}${isPending ? ' demo-chip--pending' : ''}`}
                    aria-label={st.label}
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => onSelectStage(st.id)}
                  >
                    <span className="demo-chip__main">
                      <span className="demo-chip__name">{st.label}</span>
                      <span className="demo-chip__hint">{st.hint}</span>
                    </span>
                    <span className="demo-chip__mark" aria-hidden="true">
                      {isPending ? <IconSpinner size={12} /> : active ? <IconCheck size={13} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="demo-popover__section demo-popover__section--last">
            <span className="demo-popover__label">Статус оплаты</span>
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
              <div className="demo-payment-fixed">
                {PAYMENT_SHORT_LABELS[paymentStatus]} — фиксирован для этого этапа
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
