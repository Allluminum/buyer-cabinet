import type { DemoScenarioId, DemoScenarioOption } from '../../shared/types';
import { IconReset } from './Icons';

interface DemoBarProps {
  scenarios: DemoScenarioOption[];
  activeScenario: DemoScenarioId;
  canReset: boolean;
  busy: boolean;
  onSelectScenario: (id: DemoScenarioId) => void;
  onReset: () => void;
}

export function DemoBar({
  scenarios,
  activeScenario,
  canReset,
  busy,
  onSelectScenario,
  onReset,
}: DemoBarProps) {
  return (
    <aside className="demo-bar" aria-label="Переключатель демонстрационных состояний заявки">
      <div className="container demo-bar__inner">
        <div className="demo-bar__meta">
          <span className="demo-bar__label">Сценарий для проверки</span>
          <span className="demo-bar__hint">сохраняется в SQLite для вашей сессии</span>
        </div>

        <div className="demo-bar__controls" role="group" aria-label="Состояния заявки">
          {scenarios.map((sc) => {
            const active = sc.id === activeScenario;
            return (
              <button
                key={sc.id}
                type="button"
                className={`demo-chip${active ? ' demo-chip--active' : ''}`}
                aria-pressed={active}
                disabled={busy}
                onClick={() => onSelectScenario(sc.id)}
                title={sc.label}
              >
                {sc.shortLabel}
              </button>
            );
          })}

          {canReset && (
            <button
              type="button"
              className="demo-reset"
              disabled={busy}
              onClick={onReset}
              title="Вернуть исходные данные из order.json (9/10 позиций, 131 786 ₽)"
            >
              <IconReset size={13} />
              <span>Исходные 9/10</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
