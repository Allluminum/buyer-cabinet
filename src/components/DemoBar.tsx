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
    <aside className="demo-bar" aria-label="Демо-сценарии заявки">
      <div className="demo-bar__pill">
        <span className="demo-bar__tag">Демо</span>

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
        </div>

        {canReset && (
          <button
            type="button"
            className="demo-reset"
            disabled={busy}
            onClick={onReset}
            title="Вернуть исходные данные (9/10 позиций, 131 786 ₽)"
          >
            <IconReset size={12} />
            <span>Сброс</span>
          </button>
        )}
      </div>
    </aside>
  );
}
