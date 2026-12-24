export function OrderSkeleton() {
  return (
    <div className="workspace-grid skeleton-shell" role="status" aria-busy="true" aria-label="Загрузка заявки № 853933">
      <span className="sr-only">Загрузка заявки № 853933…</span>

      <div className="workspace-main">
        {/* Шапка */}
        <div className="order-header">
          <div className="sk sk--line" style={{ width: 220, height: 14, marginBottom: 10 }} />
          <div className="sk sk--title" style={{ width: 260, height: 34 }} />

          <div className="status-strip">
            <div className="status-axis">
              <div className="sk sk--line" style={{ width: 64, height: 13 }} />
              <div className="sk sk--line" style={{ width: 240, height: 15 }} />
            </div>
            <div className="status-axis">
              <div className="sk sk--line" style={{ width: 52, height: 13 }} />
              <div className="sk sk--line" style={{ width: 280, height: 22, borderRadius: 6 }} />
            </div>
          </div>

          <div className="sk sk--line" style={{ width: '78%', height: 14, marginTop: 14 }} />
        </div>

        {/* Шкала 5 этапов */}
        <div className="stepper-section">
          <div className="stepper-skeleton">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="sk sk--step" />
            ))}
          </div>
        </div>

        {/* Фильтры и поиск */}
        <div className="positions-section__header">
          <div className="sk-row">
            <div className="sk sk--line" style={{ width: 58, height: 20 }} />
            <div className="sk sk--line" style={{ width: 98, height: 20 }} />
            <div className="sk sk--line" style={{ width: 86, height: 20 }} />
          </div>
          <div className="sk sk--line" style={{ width: 240, height: 34, borderRadius: 6 }} />
        </div>

        {/* Строки таблицы */}
        <div className="table-skeleton">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="table-skeleton__row">
              <div className="sk sk--line" style={{ width: 20, height: 14 }} />
              <div className="table-skeleton__name">
                <div className="sk sk--line" style={{ width: `${62 + ((idx * 13) % 28)}%`, height: 15 }} />
                <div className="sk sk--line" style={{ width: `${44 + ((idx * 17) % 24)}%`, height: 12 }} />
              </div>
              <div className="sk sk--line" style={{ width: 52, height: 14 }} />
              <div className="sk sk--line" style={{ width: 72, height: 14 }} />
              <div className="sk sk--line" style={{ width: 82, height: 15 }} />
            </div>
          ))}
        </div>
      </div>

      {/* Правая финансовая рельса */}
      <aside className="sidebar" aria-hidden="true">
        <div className="rail-section">
          <div className="rail-section__head">
            <div className="sk sk--line" style={{ width: 140, height: 13 }} />
            <div className="sk sk--line" style={{ width: 76, height: 13 }} />
          </div>
          <div className="sk sk--title" style={{ width: 196, height: 38, marginTop: 8 }} />
          <div className="sk sk--line" style={{ width: '92%', height: 13, marginTop: 10 }} />
          <div className="sk sk--line" style={{ width: '74%', height: 13, marginTop: 6 }} />
          <div className="sk sk--btn" style={{ width: '100%', height: 40, marginTop: 18 }} />
          <div className="sk sk--line" style={{ width: 170, height: 13, margin: '12px auto 0' }} />
        </div>

        <div className="rail-section">
          <div className="sk sk--line" style={{ width: 124, height: 13, marginBottom: 12 }} />
          <div className="sk-col">
            <div className="sk sk--line" style={{ width: '100%', height: 15 }} />
            <div className="sk sk--line" style={{ width: '100%', height: 15 }} />
            <div className="sk sk--line" style={{ width: '100%', height: 15 }} />
          </div>
        </div>

        <div className="rail-section rail-section--last">
          <div className="sk sk--line" style={{ width: 96, height: 13, marginBottom: 12 }} />
          <div className="sk-col">
            <div className="sk sk--line" style={{ width: '85%', height: 14 }} />
            <div className="sk sk--line" style={{ width: '72%', height: 14 }} />
            <div className="sk sk--line" style={{ width: '94%', height: 14 }} />
          </div>
        </div>
      </aside>
    </div>
  );
}
