import type { StageStepInfo } from '../../shared/types';
import { IconCheck } from './Icons';

interface StageStepperProps {
  stages: StageStepInfo[];
}

export function StageStepper({ stages }: StageStepperProps) {
  return (
    <section className="stepper-section reveal reveal--2" aria-label="Ход обработки заявки">
      <ol className="stepper">
        {stages.map((step, index) => {
          const isCurrent = step.state === 'current';
          const isDone = step.state === 'completed';
          const isLast = index === stages.length - 1;
          return (
            <li
              key={step.id}
              className={`stepper__item stepper__item--${step.state}`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div className="stepper__track">
                <span className="stepper__dot" aria-hidden="true">
                  {isDone ? <IconCheck size={10} /> : null}
                </span>
                {!isLast && (
                  <span
                    className={`stepper__line${isDone ? ' stepper__line--filled' : ''}`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="stepper__title">{step.title}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
