import { useMemo, useState } from 'react';
import type { OrderItem } from '../../shared/types';
import { formatRub, pluralPositions } from '../../shared/types';
import { IconClose, IconMessage, IconSearch } from './Icons';

type FilterMode = 'all' | 'matched' | 'pending';

interface PositionsTableProps {
  items: OrderItem[];
  processedCount: number;
  pendingCount: number;
  totalKopecks: number;
  isTotalFinal: boolean;
  syncing: boolean;
  onAskAboutItem: (item: OrderItem) => void;
}

export function PositionsTable({
  items,
  processedCount,
  pendingCount,
  totalKopecks,
  isTotalFinal,
  syncing,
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
    <section
      className={`positions-section reveal reveal--3${syncing ? ' is-syncing' : ''}`}
      id="positions"
      aria-labelledby="positions-heading"
    >
      <div className="positions-section__header">
        <div className="filter-tabs" role="tablist" aria-label="Фильтр позиций">
          <h2 id="positions-heading" className="sr-only">
            Товарные позиции
          </h2>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            className={`filter-tab${filter === 'all' ? ' filter-tab--active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Все <span>{items.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'matched'}
            className={`filter-tab${filter === 'matched' ? ' filter-tab--active' : ''}`}
            onClick={() => setFilter('matched')}
          >
            Подобраны <span>{processedCount}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'pending'}
            className={`filter-tab${filter === 'pending' ? ' filter-tab--active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            В подборе <span>{pendingCount}</span>
          </button>
        </div>

        <label className="search-field">
          <IconSearch size={14} className="search-field__icon" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Название или артикул"
            aria-label="Поиск по товарным позициям"
          />
          {query.length > 0 && (
            <button
              type="button"
              className="search-field__clear"
              onClick={() => setQuery('')}
              aria-label="Очистить поиск"
            >
              <IconClose size={11} />
            </button>
          )}
        </label>
      </div>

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
          <div className="table-wrap">
            <table className="positions-table">
              <thead>
                <tr>
                  <th className="col-num">#</th>
                  <th className="col-name">Товар</th>
                  <th className="col-qty">Кол-во</th>
                  <th className="col-price">Цена</th>
                  <th className="col-total">Сумма</th>
                  <th className="col-eta">Отгрузка</th>
                  <th className="col-act">
                    <span className="sr-only">Вопрос</span>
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
                      <td className="col-num num">{item.id}</td>
                      <td className="col-name">
                        {isPending ? (
                          <div className="item-cell">
                            <div className="item-cell__primary">{item.clientName}</div>
                            <div className="item-cell__pending">Подбираем у поставщиков</div>
                          </div>
                        ) : (
                          <div className="item-cell">
                            <div className="item-cell__primary">{item.supplierName}</div>
                            <div className="item-cell__secondary">
                              <span>Из заявки: {item.clientName}</span>
                              {item.supplierSku && (
                                <span className="item-cell__sku mono">{item.supplierSku}</span>
                              )}
                              {item.isSimulated && <span className="item-cell__sim">демо</span>}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="col-qty num">
                        {item.quantity} {item.unit}
                      </td>

                      <td className="col-price num">
                        {isPending || item.unitPriceKopecks === null ? (
                          <span className="pending-val">уточняется</span>
                        ) : (
                          formatRub(item.unitPriceKopecks)
                        )}
                      </td>

                      <td className="col-total num">
                        {isPending || item.lineTotalKopecks === null ? (
                          <span className="pending-val">не в итоге</span>
                        ) : (
                          <strong>{formatRub(item.lineTotalKopecks)}</strong>
                        )}
                      </td>

                      <td className="col-eta">
                        {isPending || !item.shippingEta ? (
                          <span className="pending-val">—</span>
                        ) : (
                          <span>{item.shippingEta.replace(' после оплаты', '')}</span>
                        )}
                      </td>

                      <td className="col-act">
                        <button
                          type="button"
                          className="row-ask-btn"
                          onClick={() => onAskAboutItem(item)}
                          title={`Задать вопрос по позиции №${item.id}`}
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
                        ? `Итого по ${processedCount} позициям`
                        : `Предварительно по ${processedCount} позициям · ещё ${pluralPositions(pendingCount)} в подборе`}
                  </td>
                  <td
                    key={`${totalKopecks}-${processedCount}`}
                    className="col-total num table-summary-row__value data-flash"
                  >
                    {processedCount > 0 ? formatRub(totalKopecks) : 'Оценивается'}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Мобильный список позиций */}
          <div className="mobile-items">
            {filtered.map((item) => {
              const isPending = item.status === 'pending';
              return (
                <article
                  key={item.id}
                  className={isPending ? 'mobile-item mobile-item--pending' : 'mobile-item'}
                >
                  <div className="mobile-item__top">
                    <span className="num mobile-item__num">№ {item.id}</span>
                    {isPending ? (
                      <span className="mobile-item__pending-tag">В подборе</span>
                    ) : (
                      <span className="mono mobile-item__sku">
                        {item.supplierSku}
                        {item.isSimulated ? ' · демо' : ''}
                      </span>
                    )}
                  </div>

                  {isPending ? (
                    <>
                      <p className="mobile-item__primary">{item.clientName}</p>
                      <p className="mobile-item__pending-note">Подбираем у поставщиков — в текущий итог не входит</p>
                    </>
                  ) : (
                    <>
                      <p className="mobile-item__primary">{item.supplierName}</p>
                      <p className="mobile-item__client">Из заявки: {item.clientName}</p>
                    </>
                  )}

                  <div className="mobile-item__nums">
                    <div>
                      <span className="mobile-item__k">Кол-во</span>
                      <span className="num">{item.quantity} {item.unit}</span>
                    </div>
                    <div>
                      <span className="mobile-item__k">Цена</span>
                      <span className="num">
                        {isPending || item.unitPriceKopecks === null ? 'уточняется' : formatRub(item.unitPriceKopecks)}
                      </span>
                    </div>
                    <div>
                      <span className="mobile-item__k">Сумма</span>
                      <span className="num">
                        {isPending || item.lineTotalKopecks === null ? (
                          <span className="pending-val">не в итоге</span>
                        ) : (
                          <strong>{formatRub(item.lineTotalKopecks)}</strong>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="mobile-item__bottom">
                    <span className="mobile-item__eta">
                      {isPending || !item.shippingEta ? 'Срок после подбора' : item.shippingEta}
                    </span>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onAskAboutItem(item)}
                    >
                      Уточнить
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
                <strong className="num">
                  {processedCount > 0 ? formatRub(totalKopecks) : 'Оценивается'}
                </strong>
              </div>
              {pendingCount > 0 && processedCount > 0 && (
                <p className="mobile-summary__note">
                  Ещё {pluralPositions(pendingCount)} на подборе — сумма обновится после оценки.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
