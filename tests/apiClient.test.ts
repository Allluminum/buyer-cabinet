import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchOrder,
  getDemoSessionId,
  resetDemoOrder,
  submitOrderComment,
  updateDemoState,
} from '../src/api.js';

describe('Unit: клиентский модуль src/api.ts', () => {
  const store = new Map<string, string>();
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        sessionStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => { store.set(k, v); },
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('getDemoSessionId генерирует, кэширует в sessionStorage и возвращает default при сбое storage', () => {
    const id1 = getDemoSessionId();
    const id2 = getDemoSessionId();
    expect(id1).toMatch(/^s_[a-zA-Z0-9]+$/);
    expect(id2).toBe(id1);

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        get sessionStorage() {
          throw new Error('blocked');
        },
      },
    });
    expect(getDemoSessionId()).toBe('default');
  });

  it('передаёт X-Demo-Session и Content-Type для мутаций и парсит JSON-ответы', async () => {
    const calls: Array<{ url: string; method?: string; headers: Headers; body?: string }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(input),
        method: init?.method,
        headers: new Headers(init?.headers),
        body: init?.body ? String(init.body) : undefined,
      });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    await fetchOrder('853933');
    await updateDemoState('853933', { scenario: 'shipped' });
    await resetDemoOrder('853933');
    await submitOrderComment('853933', { itemId: 10, message: 'Тест' });

    expect(calls).toHaveLength(4);
    expect(calls[0].url).toBe('/api/orders/853933');
    expect(calls[0].headers.get('X-Demo-Session')).toMatch(/^s_/);
    expect(calls[0].headers.get('Content-Type')).toBeNull();
    expect(calls[1].method).toBe('PATCH');
    expect(calls[1].headers.get('Content-Type')).toBe('application/json');
    expect(calls[2].method).toBe('POST');
    expect(calls[3].url).toBe('/api/orders/853933/comments');
  });

  it('извлекает приоритетные ошибки из details.formErrors, details.fieldErrors, error и fallback статуса', async () => {
    const mockErr = (status: number, body: string) => {
      globalThis.fetch = vi.fn(async () => new Response(body, { status })) as typeof fetch;
    };

    mockErr(400, JSON.stringify({ error: 'Общая', details: { formErrors: ['Ошибка формы'] } }));
    await expect(fetchOrder('853933')).rejects.toThrow('Ошибка формы');

    mockErr(400, JSON.stringify({ error: 'Общая', details: { fieldErrors: { message: ['Максимум 1000 символов'] } } }));
    await expect(fetchOrder('853933')).rejects.toThrow('Максимум 1000 символов');

    mockErr(422, JSON.stringify({ error: 'Несовместимый статус' }));
    await expect(fetchOrder('853933')).rejects.toThrow('Несовместимый статус');

    mockErr(502, '<html>Bad Gateway</html>');
    await expect(fetchOrder('853933')).rejects.toThrow('Ошибка сервера (502)');
  });
});
