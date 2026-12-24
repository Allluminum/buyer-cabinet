import type { OrderStage, StageStepInfo } from '../../shared/types';
import { IconCheck, IconSpinner } from './Icons';

interface StageStepperProps {
  stages: StageStepInfo[];
  busy: boolean;
  pendingStage: OrderStage | null;
  onSelectStage: (stage: OrderStage) => void;
}

export function StageStepper({ stages, busy, pendingStage, onSelectStage }: StageStepperProps) {
  return (
    <nav className="stepper-section reveal reveal--2" aria-label="Этапы обработки заявки">
      <ol className="stepper">
        {stages.map((step) => {
          const isCurrent = step.state === 'current';
          const isDone = step.state === 'completed';
          const isPending = step.id === pendingStage;
          return (
            <li
              key={step.id}
              className={`stepper__item stepper__item--${step.state}${isPending ? ' stepper__item--pending' : ''}`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <button
                type="button"
                className="stepper__btn"
                disabled={busy}
                onClick={() => onSelectStage(step.id)}
              >
                <span className="stepper__dot" aria-hidden="true">
                  {isPending ? <IconSpinner size={10} /> : isDone ? <IconCheck size={10} /> : null}
                </span>
                <span className="stepper__title">{step.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
