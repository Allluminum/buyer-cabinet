import type { DemoScenarioId, DemoScenarioOption } from '../../shared/types';
import { IconReset, IconSpinner } from './Icons';

interface DemoBarProps {
  scenarios: DemoScenarioOption[];
  activeScenario: DemoScenarioId;
  canReset: boolean;
  busy: boolean;
  pendingScenario: DemoScenarioId | null;
  pendingReset: boolean;
  onSelectScenario: (id: DemoScenarioId) => void;
  onReset: () => void;
}

export function DemoBar({
  scenarios,
  activeScenario,
  canReset,
  busy,
  pendingScenario,
  pendingReset,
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
    </aside>
  );
}
