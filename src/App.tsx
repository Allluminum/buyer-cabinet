import { useCallback, useEffect, useRef, useState } from 'react';
import type { DemoScenarioId, OrderItem, OrderStage, OrderViewResponse, PaymentStatus } from '../shared/types';
import { fetchOrder, resetDemoOrder, submitOrderComment, updateDemoState } from './api';
import { DemoBar } from './components/DemoBar';
import { OrderHeader } from './components/OrderHeader';
import { PositionsTable } from './components/PositionsTable';
import { StageStepper } from './components/StageStepper';
import { SummarySidebar } from './components/SummarySidebar';

const DEFAULT_ORDER_NUMBER = '853933';

export function App() {
  const [order, setOrder] = useState<OrderViewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<OrderItem | null>(null);
  const downloadRefreshTimerRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchOrder(DEFAULT_ORDER_NUMBER);
      setOrder(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить заявку');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      if (downloadRefreshTimerRef.current !== null) {
        window.clearTimeout(downloadRefreshTimerRef.current);
      }
    };
  }, [load]);

  const runMutation = async (
    action: (orderNumber: string) => Promise<OrderViewResponse>,
    fallbackError: string,
    onSuccess?: () => void,
  ) => {
    if (!order) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await action(order.number);
      setOrder(updated);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallbackError);
    } finally {
      setBusy(false);
    }
  };

  const handleSelectScenario = (scenario: DemoScenarioId) =>
    runMutation((num) => updateDemoState(num, { scenario }), 'Не удалось переключить состояние');

  const handleSelectStage = (stage: OrderStage) => {
    if (!order || stage === order.stage) return;
    void runMutation((num) => updateDemoState(num, { stage }), 'Не удалось переключить этап');
  };

  const handleChangePayment = (paymentStatus: PaymentStatus) => {
    if (!order || paymentStatus === order.paymentStatus) return;
    void runMutation((num) => updateDemoState(num, { paymentStatus }), 'Не удалось изменить статус оплаты');
  };

  const handleReset = () =>
    runMutation((num) => resetDemoOrder(num), 'Не удалось сбросить состояние', () => setSelectedItem(null));

  const handleDownloadInvoice = () => {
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
    await submitOrderComment(order.number, { itemId, message });
    const updated = await fetchOrder(order.number);
    setOrder(updated);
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
      </header>

      <main className="main-content">
        <div className="container">
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => void load()}>
                Повторить
              </button>
            </div>
          )}

          {loading && !order ? (
            <div className="loading-box">Загрузка заявки № {DEFAULT_ORDER_NUMBER}…</div>
          ) : order ? (
            <div className="workspace-grid">
              <div className="workspace-main">
                <OrderHeader
                  order={order}
                  busy={busy}
                  onDownloadInvoice={handleDownloadInvoice}
                  onChangePayment={handleChangePayment}
                />

                <StageStepper
                  stages={order.stages}
                  busy={busy}
                  onSelectStage={handleSelectStage}
                />

                <PositionsTable
                  items={order.items}
                  processedCount={order.processedCount}
                  pendingCount={order.pendingCount}
                  totalKopecks={order.totalKopecks}
                  isTotalFinal={order.isTotalFinal}
                  onAskAboutItem={handleAskAboutItem}
                />
              </div>

              <SummarySidebar
                order={order}
                selectedItemForQuestion={selectedItem}
                onClearSelectedItem={() => setSelectedItem(null)}
                onDownloadInvoice={handleDownloadInvoice}
                onSubmitComment={handleSubmitComment}
              />
            </div>
          ) : null}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <span>Заявка № {order?.number ?? DEFAULT_ORDER_NUMBER}</span>
          <span>Учебные данные и счёт, не предназначены для реальных платежей</span>
        </div>
      </footer>

      {order && (
        <DemoBar
          scenarios={order.scenarios}
          activeScenario={order.activeScenario}
          canReset={!order.isDefaultState || order.comments.length > 0 || order.invoice.downloadCount > 0}
          busy={busy}
          onSelectScenario={handleSelectScenario}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
