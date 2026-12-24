import { useMemo, useState } from 'react';
import type { OrderItem } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconArrowCorner, IconClock, IconMessage, IconSearch } from './Icons';

type FilterMode = 'all' | 'matched' | 'pending';

interface PositionsTableProps {
  items: OrderItem[];
  processedCount: number;
  pendingCount: number;
  totalKopecks: number;
  isTotalFinal: boolean;
  onAskAboutItem: (item: OrderItem) => void;
}

export function PositionsTable({
  items,
  processedCount,
  pendingCount,
  totalKopecks,
  isTotalFinal,
  onAskAboutItem,
}: PositionsTableProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'matched' && item.status !== 'matched') return false;
      if (filter === 'pending' && item.status !== 'pending') return false;
      if (!q) return true;
      return (
        item.clientName.toLowerCase().includes(q) ||
        (item.supplierName ?? '').toLowerCase().includes(q) ||
        (item.supplierSku ?? '').toLowerCase().includes(q) ||
        String(item.id) === q
      );
    });
  }, [items, filter, query]);

  return (
    <section className="sheet positions-section" id="positions" aria-labelledby="positions-heading">
      <div className="positions-section__header">
        <div>
          <h2 id="positions-heading" className="section-title">
            Товарные позиции
          </h2>
          <p className="positions-section__subtitle">
            Показано соответствие строк вашей заявки и подобранных товаров поставщика
          </p>
        </div>

        <div className="positions-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="Фильтр позиций">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`filter-tab${filter === 'all' ? ' filter-tab--active' : ''}`}
              onClick={() => setFilter('all')}
            >
              Все <span className="mono">{items.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'matched'}
              className={`filter-tab${filter === 'matched' ? ' filter-tab--active' : ''}`}
              onClick={() => setFilter('matched')}
            >
              Подобраны <span className="mono">{processedCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'pending'}
              className={`filter-tab${filter === 'pending' ? ' filter-tab--active' : ''}`}
              onClick={() => setFilter('pending')}
            >
              Ожидают <span className="mono">{pendingCount}</span>
            </button>
          </div>

          <label className="search-field">
            <IconSearch size={15} className="search-field__icon" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Название или артикул"
              aria-label="Поиск по товарным позициям"
            />
          </label>
        </div>
      </div>

      {pendingCount > 0 && processedCount > 0 && (
        <div className="pending-callout" role="status">
          <IconClock size={16} className="pending-callout__icon" />
          <p>
            <strong>{pluralPositions(pendingCount)} ещё в подборе.</strong> Отсутствие цены означает, что менеджер
            запрашивает предложение у поставщиков — это не ошибка и не бесплатный товар. После оценки итоговая сумма
            будет пересчитана.
          </p>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>По текущему фильтру позиций нет.</p>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              setFilter('all');
              setQuery('');
            }}
          >
            Показать все позиции
          </button>
        </div>
      ) : (
        <>
          {/* Десктопная ведомость */}
          <div className="table-wrap">
            <table className="positions-table">
              <thead>
                <tr>
                  <th className="col-num">№</th>
                  <th className="col-name">Заявка клиента и предложение поставщика</th>
                  <th className="col-qty">Кол-во</th>
                  <th className="col-price">Цена</th>
                  <th className="col-total">Сумма</th>
                  <th className="col-eta">Отгрузка</th>
                  <th className="col-act">
                    <span className="sr-only">Действия</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const isPending = item.status === 'pending';
                  return (
                    <tr
                      key={item.id}
                      className={isPending ? 'pos-row pos-row--pending' : 'pos-row'}
                    >
                      <td className="col-num mono">{item.id}</td>
                      <td className="col-name">
                        <div className="item-pair">
                          <div className="item-pair__client">
                            <span className="item-pair__tag">Заявка</span>
                            <span className="item-pair__client-text">{item.clientName}</span>
                          </div>

                          {isPending ? (
                            <div className="item-pair__pending">
                              <IconClock size={14} />
                              <span>Ожидает подбора у поставщиков — цена и срок уточняются</span>
                            </div>
                          ) : (
                            <div className="item-pair__supplier">
                              <IconArrowCorner size={14} className="item-pair__arrow" />
                              <div className="item-pair__supplier-body">
                                <span className="item-pair__supplier-name">{item.supplierName}</span>
                                <span className="item-pair__meta">
                                  {item.supplierSku && <span className="mono sku-chip">{item.supplierSku}</span>}
                                  {item.isSimulated && <span className="sim-chip">демо-подбор</span>}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="col-qty mono">
                        {item.quantity} {item.unit}
                      </td>

                      <td className="col-price mono">
                        {isPending || item.unitPriceKopecks === null ? (
                          <span className="pending-price">Уточняется</span>
                        ) : (
                          formatRub(item.unitPriceKopecks)
                        )}
                      </td>

                      <td className="col-total mono">
                        {isPending || item.lineTotalKopecks === null ? (
                          <span className="pending-total">Не в итоге</span>
                        ) : (
                          <strong>{formatRub(item.lineTotalKopecks)}</strong>
                        )}
                      </td>

                      <td className="col-eta">
                        {isPending || !item.shippingEta ? (
                          <span className="eta-pending">После подбора</span>
                        ) : (
                          <span className="eta-text">{item.shippingEta}</span>
                        )}
                      </td>

                      <td className="col-act">
                        <button
                          type="button"
                          className="row-ask-btn"
                          onClick={() => onAskAboutItem(item)}
                          title={`Задать вопрос менеджеру по позиции №${item.id}`}
                          aria-label={`Вопрос по позиции №${item.id}`}
                        >
                          <IconMessage size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="table-summary-row">
                  <td colSpan={4} className="table-summary-row__label">
                    {processedCount === 0
                      ? 'Позиции ожидают оценки'
                      : isTotalFinal
                        ? `Итого по всем ${processedCount} позициям`
                        : `Предварительный итог по ${processedCount} оценённым позициям (+ ${pluralPositions(pendingCount)} на подборе)`}
                  </td>
                  <td className="col-total mono table-summary-row__value">
                    {processedCount > 0 ? formatRub(totalKopecks) : 'Оценивается'}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Мобильный список позиций (без горизонтального скролла) */}
          <div className="mobile-items">
            {filtered.map((item) => {
              const isPending = item.status === 'pending';
              return (
                <article
                  key={item.id}
                  className={isPending ? 'mobile-item mobile-item--pending' : 'mobile-item'}
                >
                  <div className="mobile-item__top">
                    <span className="mono mobile-item__num">№ {item.id}</span>
                    {isPending ? (
                      <span className="mobile-item__status mobile-item__status--pending">
                        Ожидает подбора
                      </span>
                    ) : (
                      <span className="mono mobile-item__sku">
                        {item.supplierSku}
                        {item.isSimulated ? ' · демо' : ''}
                      </span>
                    )}
                  </div>

                  <div className="mobile-item__client">
                    <span className="item-pair__tag">Заявка</span>
                    <p>{item.clientName}</p>
                  </div>

                  {isPending ? (
                    <div className="item-pair__pending">
                      <IconClock size={14} />
                      <span>Менеджер подбирает товар у поставщиков; в текущий итог не входит.</span>
                    </div>
                  ) : (
                    <div className="mobile-item__supplier">
                      <span className="item-pair__tag item-pair__tag--matched">Подобрано</span>
                      <p>{item.supplierName}</p>
                    </div>
                  )}

                  <dl className="mobile-item__grid">
                    <div>
                      <dt>Количество</dt>
                      <dd className="mono">
                        {item.quantity} {item.unit}
                      </dd>
                    </div>
                    <div>
                      <dt>Цена</dt>
                      <dd className="mono">
                        {isPending || item.unitPriceKopecks === null ? 'Уточняется' : formatRub(item.unitPriceKopecks)}
                      </dd>
                    </div>
                    <div>
                      <dt>Сумма</dt>
                      <dd className="mono">
                        {isPending || item.lineTotalKopecks === null ? (
                          <span className="pending-total">Не в итоге</span>
                        ) : (
                          <strong>{formatRub(item.lineTotalKopecks)}</strong>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Отгрузка</dt>
                      <dd>{isPending || !item.shippingEta ? 'После подбора' : item.shippingEta}</dd>
                    </div>
                  </dl>

                  <div className="mobile-item__footer">
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onAskAboutItem(item)}
                    >
                      <IconMessage size={14} />
                      <span>Уточнить по позиции</span>
                    </button>
                  </div>
                </article>
              );
            })}

            <div className="mobile-summary">
              <div className="mobile-summary__row">
                <span>
                  {processedCount === 0
                    ? 'Итог'
                    : isTotalFinal
                      ? `Итого (${processedCount} поз.)`
                      : `Предварительно (${processedCount} из ${items.length})`}
                </span>
                <strong className="mono">
                  {processedCount > 0 ? formatRub(totalKopecks) : 'Оценивается'}
                </strong>
              </div>
              {pendingCount > 0 && processedCount > 0 && (
                <p className="mobile-summary__note">
                  Ещё {pluralPositions(pendingCount)} на подборе — итог обновится после оценки.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
