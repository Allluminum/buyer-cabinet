import type {
  ActionOwner,
  DemoScenarioId,
  DemoScenarioOption,
  OrderItem,
  OrderStage,
  PaymentInfo,
  PaymentStatus,
  ShippingBucket,
  StageStepInfo,
} from '../shared/types.js';

export interface StageDefinition {
  id: OrderStage;
  index: number;
  title: string;
  shortTitle: string;
  description: string;
  nextStep: string;
  actionOwner: ActionOwner;
  actionRequiredText: string | null;
}

export const STAGE_ORDER: readonly OrderStage[] = [
  'received',
  'matching',
  'offer_ready',
  'in_fulfillment',
  'shipped',
] as const;

export const STAGE_DEFINITIONS: Record<OrderStage, StageDefinition> = {
  received: {
    id: 'received',
    index: 0,
    title: 'Заявка принята',
    shortTitle: 'Принята',
    description:
      'Заявка зарегистрирована в учётной системе. Менеджер разбирает список номенклатуры и отправляет запросы поставщикам.',
    nextStep: 'Как только появятся первые предложения поставщиков, позиции начнут заполняться ценами и сроками отгрузки.',
    actionOwner: 'company',
    actionRequiredText: null,
  },
  matching: {
    id: 'matching',
    index: 1,
    title: 'Подбираем товары',
    shortTitle: 'Подбор',
    description:
      'Подобраны и оценены 9 из 10 позиций. По 1 позиции («Тройник DN160/110 45°», 4 шт.) менеджер уточняет наличие и цену у поставщиков.',
    nextStep: 'После подбора оставшейся позиции обновим состав предложения и выставим итоговый счёт на все 10 позиций.',
    actionOwner: 'company',
    actionRequiredText:
      'Можно уже сейчас проверить 9 подобранных позиций и скачать предварительный счёт — либо дождаться оценки 10-й позиции.',
  },
  offer_ready: {
    id: 'offer_ready',
    index: 2,
    title: 'Предложение готово',
    shortTitle: 'К оплате',
    description:
      'Все 10 позиций подобраны у поставщиков, цены и сроки отгрузки зафиксированы. Счёт готов к оплате.',
    nextStep: 'После поступления оплаты передадим заказ в закупку и на комплектацию склада.',
    actionOwner: 'buyer',
    actionRequiredText: 'Проверьте подобранные товары, сроки отгрузки и оплатите счёт.',
  },
  in_fulfillment: {
    id: 'in_fulfillment',
    index: 3,
    title: 'Комплектуем заказ',
    shortTitle: 'Сборка',
    description:
      'Оплата подтверждена. Позиции со сроком 2–3 рабочих дня уже в комплектации на складе, позиции со сроком 5–7 дней поступают от поставщика.',
    nextStep: 'Когда все 10 позиций будут собраны на складе, уведомим вас и согласуем время отгрузки.',
    actionOwner: 'company',
    actionRequiredText: null,
  },
  shipped: {
    id: 'shipped',
    index: 4,
    title: 'Готово к отгрузке',
    shortTitle: 'Отгрузка',
    description:
      'Все 10 позиций укомплектованы, отгрузочные документы (УПД и счёт) подготовлены к передаче.',
    nextStep: 'Заказ можно забрать со склада или принять доставкой по согласованному адресу.',
    actionOwner: 'buyer',
    actionRequiredText: 'Согласуйте с менеджером дату получения или доверенность на водителя.',
  },
};

export const PAYMENT_DEFINITIONS: Record<PaymentStatus, PaymentInfo> = {
  not_invoiced: {
    status: 'not_invoiced',
    title: 'Счёт не выставлен',
    description: 'Счёт сформируется после оценки позиций у поставщиков.',
    tone: 'neutral',
  },
  unpaid: {
    status: 'unpaid',
    title: 'Ожидает оплаты',
    description: 'Счёт сформирован. После зачисления оплаты начнём комплектацию заказа.',
    tone: 'attention',
  },
  partially_paid: {
    status: 'partially_paid',
    title: 'Оплачено частично',
    description: 'Поступила оплата по предварительному счёту за 9 позиций. После подбора 10-й позиции потребуется доплата.',
    tone: 'partial',
  },
  paid: {
    status: 'paid',
    title: 'Оплачено полностью',
    description: 'Оплата по счёту подтверждена, заказ запущен в поставку.',
    tone: 'success',
  },
};

/** Допустимые статусы оплаты для каждого этапа обработки заявки. */
export const ALLOWED_PAYMENTS_BY_STAGE: Record<OrderStage, PaymentStatus[]> = {
  received: ['not_invoiced'],
  matching: ['unpaid', 'partially_paid'],
  offer_ready: ['unpaid', 'partially_paid', 'paid'],
  in_fulfillment: ['paid'],
  shipped: ['paid'],
};

export const DEMO_SCENARIOS: DemoScenarioOption[] = [
  {
    id: 'received',
    label: '1. Заявка принята',
    shortLabel: 'Принята',
    stage: 'received',
    paymentStatus: 'not_invoiced',
  },
  {
    id: 'matching',
    label: '2. Подбор 9/10 (исходные данные)',
    shortLabel: 'Подбор 9/10',
    stage: 'matching',
    paymentStatus: 'unpaid',
    isDefault: true,
  },
  {
    id: 'matching_partial_paid',
    label: '3. Подбор 9/10 · частичная оплата',
    shortLabel: 'Частично оплачена',
    stage: 'matching',
    paymentStatus: 'partially_paid',
  },
  {
    id: 'offer_ready',
    label: '4. Предложение готово (10/10)',
    shortLabel: 'Готово 10/10',
    stage: 'offer_ready',
    paymentStatus: 'unpaid',
  },
  {
    id: 'in_fulfillment',
    label: '5. Оплачено · сборка',
    shortLabel: 'Сборка',
    stage: 'in_fulfillment',
    paymentStatus: 'paid',
  },
  {
    id: 'shipped',
    label: '6. Готово к отгрузке',
    shortLabel: 'Отгрузка',
    stage: 'shipped',
    paymentStatus: 'paid',
  },
];

/** Демо-подбор 10-й позиции для этапов после завершения подбора (offer_ready / in_fulfillment / shipped). */
export const SIMULATED_TENTH_ITEM_MATCH = {
  supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
  supplierSku: 'DEMO-010',
  unitPriceKopecks: 124000, // 1 240 ₽ × 4 шт. = 4 960 ₽
  shippingEta: '5-7 рабочих дней после оплаты',
};

export function isValidStagePayment(stage: OrderStage, paymentStatus: PaymentStatus): boolean {
  return ALLOWED_PAYMENTS_BY_STAGE[stage].includes(paymentStatus);
}

export function normalizePaymentForStage(stage: OrderStage, requested?: PaymentStatus): PaymentStatus {
  const allowed = ALLOWED_PAYMENTS_BY_STAGE[stage];
  if (requested && allowed.includes(requested)) {
    return requested;
  }
  return allowed[0];
}

export function resolveScenarioId(stage: OrderStage, paymentStatus: PaymentStatus): DemoScenarioId {
  const exact = DEMO_SCENARIOS.find((s) => s.stage === stage && s.paymentStatus === paymentStatus);
  if (exact) return exact.id;
  if (stage === 'matching') return paymentStatus === 'partially_paid' ? 'matching_partial_paid' : 'matching';
  return stage;
}

export function buildStagesList(currentStage: OrderStage, paymentStatus: PaymentStatus): StageStepInfo[] {
  const currentIdx = STAGE_DEFINITIONS[currentStage].index;
  return STAGE_ORDER.map((id) => {
    const def = STAGE_DEFINITIONS[id];
    const state: StageStepInfo['state'] =
      def.index < currentIdx ? 'completed' : def.index === currentIdx ? 'current' : 'upcoming';

    let description = def.description;
    let actionRequiredText = def.actionRequiredText;
    let actionOwner = def.actionOwner;

    if (id === 'matching' && paymentStatus === 'partially_paid') {
      description =
        'Предварительный счёт за 9 позиций оплачен. По 10-й позиции («Тройник DN160/110 45°», 4 шт.) менеджер завершает подбор у поставщиков.';
      actionRequiredText = 'Оплаченные 9 позиций уже зарезервированы; после оценки 10-й позиции выставим доплату.';
    } else if (id === 'offer_ready' && paymentStatus === 'partially_paid') {
      description = 'Все 10 позиций подобраны, предварительная часть по 9 позициям уже оплачена.';
      actionOwner = 'buyer';
      actionRequiredText = 'Проверьте 10-ю позицию и доплатите остаток по обновлённому счёту.';
    } else if (id === 'offer_ready' && paymentStatus === 'paid') {
      description = 'Все 10 позиций подобраны, счёт оплачен — передаём заявку в комплектацию.';
      actionOwner = 'company';
      actionRequiredText = null;
    }

    return {
      id: def.id,
      index: def.index,
      title: def.title,
      shortTitle: def.shortTitle,
      description,
      nextStep: def.nextStep,
      actionOwner,
      actionRequiredText,
      state,
    };
  });
}

export function projectItemsForStage(baseItems: OrderItem[], stage: OrderStage): OrderItem[] {
  if (stage === 'received') {
    return baseItems.map((item) => ({
      ...item,
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
      status: 'pending',
    }));
  }
  if (stage === 'matching') {
    return baseItems.map((item) => ({ ...item }));
  }
  // Для этапов после завершения подбора (offer_ready, in_fulfillment, shipped) закрываем 10-ю позицию
  return baseItems.map((item) => {
    if (item.status === 'pending') {
      return {
        ...item,
        ...SIMULATED_TENTH_ITEM_MATCH,
        lineTotalKopecks: SIMULATED_TENTH_ITEM_MATCH.unitPriceKopecks * item.quantity,
        status: 'matched',
        isSimulated: true,
      };
    }
    return { ...item };
  });
}

export function calculateTotals(items: OrderItem[]): {
  processedCount: number;
  pendingCount: number;
  totalCount: number;
  totalKopecks: number;
} {
  let processedCount = 0;
  let pendingCount = 0;
  let totalKopecks = 0;

  for (const item of items) {
    if (item.status === 'matched' && item.lineTotalKopecks !== null) {
      processedCount += 1;
      totalKopecks += item.lineTotalKopecks;
    } else {
      pendingCount += 1;
    }
  }

  return {
    processedCount,
    pendingCount,
    totalCount: items.length,
    totalKopecks,
  };
}

export function buildShippingBuckets(items: OrderItem[]): ShippingBucket[] {
  const counts = new Map<string, number>();
  let pending = 0;

  for (const item of items) {
    if (item.status === 'matched' && item.shippingEta) {
      counts.set(item.shippingEta, (counts.get(item.shippingEta) ?? 0) + 1);
    } else {
      pending += 1;
    }
  }

  const buckets: ShippingBucket[] = Array.from(counts.entries()).map(([eta, count]) => ({ eta, count }));
  if (pending > 0) {
    buckets.push({ eta: 'Уточняется (ожидает подбора)', count: pending });
  }
  return buckets;
}
