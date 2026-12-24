import type { OrderStage, StageStepInfo } from '../../shared/types';
import { IconCheck } from './Icons';

interface StageStepperProps {
  stages: StageStepInfo[];
  busy: boolean;
  onSelectStage: (stage: OrderStage) => void;
}

export function StageStepper({ stages, busy, onSelectStage }: StageStepperProps) {
  return (
    <nav className="stepper-section" aria-label="Этапы обработки заявки">
      <ol className="stepper">
        {stages.map((step) => {
          const isCurrent = step.state === 'current';
          const isDone = step.state === 'completed';
          return (
            <li
              key={step.id}
              className={`stepper__item stepper__item--${step.state}`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <button
                type="button"
                className="stepper__btn"
                disabled={busy}
                onClick={() => onSelectStage(step.id)}
              >
                <span className="stepper__dot" aria-hidden="true">
                  {isDone ? <IconCheck size={10} /> : null}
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
