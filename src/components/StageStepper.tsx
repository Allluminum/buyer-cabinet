import type { OrderStage, StageStepInfo } from '../../shared/types';
import { IconCheck } from './Icons';

interface StageStepperProps {
  stages: StageStepInfo[];
  busy: boolean;
  onSelectStage: (stage: OrderStage) => void;
}

export function StageStepper({ stages, busy, onSelectStage }: StageStepperProps) {
  return (
    <section className="stepper-section" aria-label="Этапы обработки заявки">
      <div className="stepper-section__head">
        <h2 className="eyebrow-title">Этапы обработки</h2>
        <span className="stepper-section__hint">Выберите этап для просмотра состояния</span>
      </div>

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
                <span className="stepper__top">
                  <span className="stepper__marker" aria-hidden="true">
                    {isDone ? <IconCheck size={12} /> : <span className="mono">0{step.index + 1}</span>}
                  </span>
                  <span className="stepper__sub">
                    {isDone ? 'Пройден' : isCurrent ? 'Сейчас' : 'Далее'}
                  </span>
                </span>
                <span className="stepper__title">{step.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
