export type OrderStage =
  | 'received'
  | 'matching'
  | 'offer_ready'
  | 'in_fulfillment'
  | 'shipped';

export type PaymentStatus =
  | 'not_invoiced'
  | 'unpaid'
  | 'partially_paid'
  | 'paid';

export type ItemStatus = 'matched' | 'pending';

export type ActionOwner = 'company' | 'buyer' | 'none';

export type DemoScenarioId =
  | 'received'
  | 'matching'
  | 'matching_partial_paid'
  | 'offer_ready'
  | 'in_fulfillment'
  | 'shipped';

export interface OrderPayer {
  name: string;
  inn: string;
  kpp: string;
  address: string;
  email: string;
  isFictional: boolean;
  note: string;
}

export interface OrderInvoice {
  number: string;
  filename: string;
  downloadUrl: string;
  previewUrl: string;
  available: boolean;
  isPreliminary: boolean;
  isTraining: boolean;
  note: string;
  downloadCount: number;
  lastDownloadedAt: string | null;
}

export interface OrderItem {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: ItemStatus;
  isSimulated?: boolean;
}

export interface OrderComment {
  id: number;
  itemId: number | null;
  author: string;
  message: string;
  createdAt: string;
}

export interface StageStepInfo {
  id: OrderStage;
  index: number;
  title: string;
  shortTitle: string;
  description: string;
  nextStep: string;
  actionOwner: ActionOwner;
  actionRequiredText: string | null;
  state: 'completed' | 'current' | 'upcoming';
}

export interface PaymentInfo {
  status: PaymentStatus;
  title: string;
  description: string;
  tone: 'neutral' | 'attention' | 'partial' | 'success';
}

export interface ShippingBucket {
  eta: string;
  count: number;
}

export interface DemoScenarioOption {
  id: DemoScenarioId;
  label: string;
  shortLabel: string;
  stage: OrderStage;
  paymentStatus: PaymentStatus;
  isDefault?: boolean;
}

export interface OrderViewResponse {
  number: string;
  currency: string;
  stage: OrderStage;
  paymentStatus: PaymentStatus;
  activeScenario: DemoScenarioId;
  isDefaultState: boolean;
  processedCount: number;
  pendingCount: number;
  totalCount: number;
  totalKopecks: number;
  isTotalFinal: boolean;
  totalNote: string;
  payer: OrderPayer;
  invoice: OrderInvoice;
  stages: StageStepInfo[];
  currentStageInfo: StageStepInfo;
  paymentInfo: PaymentInfo;
  allowedPaymentStatuses: PaymentStatus[];
  shippingBuckets: ShippingBucket[];
  items: OrderItem[];
  comments: OrderComment[];
  scenarios: DemoScenarioOption[];
  updatedAt: string;
}

export function formatRub(kopecks: number, forceKopecks = false): string {
  const rubles = kopecks / 100;
  const hasFraction = kopecks % 100 !== 0;
  const formatted = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: forceKopecks || hasFraction ? 2 : 0,
    maximumFractionDigits: forceKopecks || hasFraction ? 2 : 0,
  }).format(rubles);
  return `${formatted}\u00A0₽`;
}

export function pluralPositions(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} позиция`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} позиции`;
  return `${count} позиций`;
}
