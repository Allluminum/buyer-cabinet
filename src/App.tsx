import { useCallback, useEffect, useRef, useState } from 'react';
import type { DemoScenarioId, OrderItem, OrderStage, OrderViewResponse, PaymentStatus } from '../shared/types';
import { fetchOrder, resetDemoOrder, submitOrderComment, updateDemoState } from './api';
import { DemoBar } from './components/DemoBar';
import { IconCheck, IconSpinner } from './components/Icons';
import { OrderHeader } from './components/OrderHeader';
import { OrderSkeleton } from './components/OrderSkeleton';
import { PositionsTable } from './components/PositionsTable';
import { StageStepper } from './components/StageStepper';
import { SummarySidebar } from './components/SummarySidebar';

const DEFAULT_ORDER_NUMBER = '853933';

type PendingAction =
  | { kind: 'scenario'; id: DemoScenarioId }
  | { kind: 'stage'; id: OrderStage }
  | { kind: 'payment'; id: PaymentStatus }
  | { kind: 'reset' }
  | null;

interface ToastState {
  id: number;
  text: string;
}

export function App() {
  const [order, setOrder] = useState<OrderViewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<OrderItem | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const downloadRefreshTimerRef = useRef<number | null>(null);
  const downloadSpinnerTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const busy = pendingAction !== null;
  const topProgressActive = loading || retrying || busy || submittingComment || downloadingPdf;

  const showToast = useCallback((text: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  const load = useCallback(async (isRetry = false) => {
    if (isRetry) {
      setRetrying(true);
    }
    try {
      setError(null);
      const data = await fetchOrder(DEFAULT_ORDER_NUMBER);
      setOrder(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить заявку');
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
    return () => {
      if (downloadRefreshTimerRef.current !== null) {
        window.clearTimeout(downloadRefreshTimerRef.current);
      }
      if (downloadSpinnerTimerRef.current !== null) {
        window.clearTimeout(downloadSpinnerTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [load]);

  const runMutation = async (
    pending: Exclude<PendingAction, null>,
    action: (orderNumber: string) => Promise<OrderViewResponse>,
    fallbackError: string,
    onSuccess?: () => void,
  ) => {
    if (!order) return;
    setPendingAction(pending);
    setError(null);
    try {
      const updated = await action(order.number);
      setOrder(updated);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallbackError);
    } finally {
      setPendingAction(null);
    }
  };

  const handleSelectScenario = (scenario: DemoScenarioId) => {
    if (!order || scenario === order.activeScenario) return;
    void runMutation(
      { kind: 'scenario', id: scenario },
      (num) => updateDemoState(num, { scenario }),
      'Не удалось переключить состояние',
    );
  };

  const handleSelectStage = (stage: OrderStage) => {
    if (!order || stage === order.stage) return;
    void runMutation(
      { kind: 'stage', id: stage },
      (num) => updateDemoState(num, { stage }),
      'Не удалось переключить этап',
    );
  };

  const handleChangePayment = (paymentStatus: PaymentStatus) => {
    if (!order || paymentStatus === order.paymentStatus) return;
    void runMutation(
      { kind: 'payment', id: paymentStatus },
      (num) => updateDemoState(num, { paymentStatus }),
      'Не удалось изменить статус оплаты',
    );
  };

  const handleReset = () =>
    runMutation(
      { kind: 'reset' },
      (num) => resetDemoOrder(num),
      'Не удалось сбросить состояние',
      () => {
        setSelectedItem(null);
        showToast('Исходные данные заявки восстановлены');
      },
    );

  const handleDownloadInvoice = () => {
    setDownloadingPdf(true);
    showToast('Счёт PDF загружается');
    if (downloadSpinnerTimerRef.current !== null) {
      window.clearTimeout(downloadSpinnerTimerRef.current);
    }
    downloadSpinnerTimerRef.current = window.setTimeout(() => {
      setDownloadingPdf(false);
    }, 1050);

    if (downloadRefreshTimerRef.current !== null) {
      window.clearTimeout(downloadRefreshTimerRef.current);
    }
    downloadRefreshTimerRef.current = window.setTimeout(() => {
      void fetchOrder(DEFAULT_ORDER_NUMBER)
        .then(setOrder)
        .catch(() => {});
    }, 600);
  };

  const handleAskAboutItem = (item: OrderItem) => {
    setSelectedItem(item);
    const el = document.getElementById('manager-question-input');
    if (el) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      el.focus();
    }
  };

  const handleSubmitComment = async (message: string, itemId: number | null) => {
    if (!order) return;
    setSubmittingComment(true);
    try {
      await submitOrderComment(order.number, { itemId, message });
      const updated = await fetchOrder(order.number);
      setOrder(updated);
      showToast('Вопрос отправлен менеджеру');
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="page-shell">
      <header className="site-topbar">
        <div className="container site-topbar__inner">
          <div className="brand">
            <span className="brand__name">Гектор</span>
            <span className="brand__divider" aria-hidden="true">/</span>
            <span className="brand__area">Кабинет покупателя</span>
          </div>

          <nav className="topbar-nav" aria-label="Навигация по заявке">
            <a href="#positions">Позиции</a>
            <a href="#invoice">Счёт</a>
            <a href="#payer">Реквизиты</a>
            <a href="#manager">Менеджер</a>
          </nav>
        </div>

        <div
          className={`top-progress${topProgressActive ? ' top-progress--active' : ''}`}
          aria-hidden="true"
        >
          <span className="top-progress__bar" />
        </div>
      </header>

      {/* Единая встроенная панель симуляции состояний — не перекрывает таблицу и не дублируется в шапке */}
      {order && (
        <DemoBar
          scenarios={order.scenarios}
          activeScenario={order.activeScenario}
          paymentStatus={order.paymentStatus}
          allowedPaymentStatuses={order.allowedPaymentStatuses}
          canReset={!order.isDefaultState || order.comments.length > 0 || order.invoice.downloadCount > 0}
          busy={busy}
          pendingScenario={pendingAction?.kind === 'scenario' ? pendingAction.id : null}
          pendingPayment={pendingAction?.kind === 'payment' ? pendingAction.id : null}
          pendingReset={pendingAction?.kind === 'reset'}
          onSelectScenario={handleSelectScenario}
          onChangePayment={handleChangePayment}
          onReset={handleReset}
        />
      )}

      <main className="main-content">
        <div className="container">
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={retrying}
                onClick={() => void load(true)}
              >
                {retrying && <IconSpinner size={12} />}
                <span>Повторить</span>
              </button>
            </div>
          )}

          {loading && !order ? (
            <OrderSkeleton />
          ) : order ? (
            <div className={`workspace-grid${busy ? ' workspace-grid--syncing' : ''}`}>
              <div className="workspace-main">
                <OrderHeader
                  order={order}
                  downloadingPdf={downloadingPdf}
                  onDownloadInvoice={handleDownloadInvoice}
                />

                <StageStepper
                  stages={order.stages}
                  busy={busy}
                  pendingStage={pendingAction?.kind === 'stage' ? pendingAction.id : null}
                  onSelectStage={handleSelectStage}
                />

                <PositionsTable
                  items={order.items}
                  processedCount={order.processedCount}
                  pendingCount={order.pendingCount}
                  totalKopecks={order.totalKopecks}
                  isTotalFinal={order.isTotalFinal}
                  syncing={busy}
                  onAskAboutItem={handleAskAboutItem}
                />
              </div>

              <SummarySidebar
                order={order}
                syncing={busy}
                downloadingPdf={downloadingPdf}
                selectedItemForQuestion={selectedItem}
                onClearSelectedItem={() => setSelectedItem(null)}
                onDownloadInvoice={handleDownloadInvoice}
                onSubmitComment={handleSubmitComment}
                onNotify={showToast}
              />
            </div>
          ) : null}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <span>Заявка № {order?.number ?? DEFAULT_ORDER_NUMBER}</span>
          <span>Демо-данные и счёт, не предназначены для реальных платежей</span>
        </div>
      </footer>

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          <IconCheck size={13} className="toast__icon" />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
