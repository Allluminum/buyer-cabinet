import type { DemoScenarioId, OrderComment, OrderStage, OrderViewResponse, PaymentStatus } from '../shared/types';

const SESSION_KEY = 'buyer_cabinet_demo_session_v1';

export function getDemoSessionId(): string {
  try {
    let existing = window.sessionStorage.getItem(SESSION_KEY);
    if (!existing) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
          : Math.random().toString(36).slice(2, 14);
      existing = `s_${rand}`;
      window.sessionStorage.setItem(SESSION_KEY, existing);
    }
    return existing;
  } catch {
    return 'default';
  }
}

declare global {
  interface Window {
    __INITIAL_ORDER_FETCH__?: {
      orderNumber: string;
      promise: Promise<Response>;
    };
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errText = `Ошибка сервера (${res.status})`;
    try {
      const data = (await res.json()) as {
        error?: string;
        details?: {
          formErrors?: string[];
          fieldErrors?: Record<string, string[] | undefined>;
        };
      };
      const detailMsg =
        data.details?.formErrors?.find(Boolean) ??
        (data.details?.fieldErrors
          ? Object.values(data.details.fieldErrors).flat().find(Boolean)
          : undefined);
      if (detailMsg) {
        errText = detailMsg;
      } else if (data.error) {
        errText = data.error;
      }
    } catch {
      // оставляем текст по умолчанию
    }
    throw new Error(errText);
  }
  return (await res.json()) as T;
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('X-Demo-Session', getDemoSessionId());
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  return parseJsonResponse<T>(res);
}

export async function fetchOrder(orderNumber = '853933'): Promise<OrderViewResponse> {
  if (
    typeof window !== 'undefined' &&
    window.__INITIAL_ORDER_FETCH__ &&
    window.__INITIAL_ORDER_FETCH__.orderNumber === orderNumber
  ) {
    const prefetched = window.__INITIAL_ORDER_FETCH__.promise;
    window.__INITIAL_ORDER_FETCH__ = undefined;
    const res = await prefetched;
    return parseJsonResponse<OrderViewResponse>(res);
  }
  return apiRequest<OrderViewResponse>(`/api/orders/${encodeURIComponent(orderNumber)}`);
}

export function updateDemoState(
  orderNumber: string,
  payload: { scenario?: DemoScenarioId; stage?: OrderStage; paymentStatus?: PaymentStatus },
): Promise<OrderViewResponse> {
  return apiRequest<OrderViewResponse>(`/api/orders/${encodeURIComponent(orderNumber)}/demo-state`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function resetDemoOrder(orderNumber: string): Promise<OrderViewResponse> {
  return apiRequest<OrderViewResponse>(`/api/orders/${encodeURIComponent(orderNumber)}/reset`, {
    method: 'POST',
  });
}

export function submitOrderComment(
  orderNumber: string,
  payload: { itemId?: number | null; author?: string; message: string },
): Promise<OrderComment> {
  return apiRequest<OrderComment>(`/api/orders/${encodeURIComponent(orderNumber)}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
