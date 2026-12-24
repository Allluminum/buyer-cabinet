import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 4: Итог, сроки отгрузки и счёт PDF (BC-IN-01..BC-IN-15)', () => {
  test('BC-IN-01 — Итог 131 786 ₽ одинаково выведен в шапке, tfoot таблицы и правой сводке', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.status-axis').nth(1)).toContainText('131\u00A0786\u00A0₽');
    await expect(page.locator('tfoot')).toContainText('131\u00A0786\u00A0₽');
    await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
  });

  test('BC-IN-02 — Пояснение, почему итог может измениться', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('#invoice')).toContainText('Предварительный итог по 9 из 10 позиций');
    await expect(page.locator('#invoice')).toContainText('после её оценки итоговая сумма увеличится');
  });

  test('BC-IN-03 — Переход итога из предварительного в финальный на этапе «Готово 10/10»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    await expect(cab.summaryAmount).toHaveText('136\u00A0746\u00A0₽');
    await expect(page.locator('#invoice')).toContainText('Финальная сумма');
    await expect(page.locator('#summary-heading')).toHaveText('Итог и счёт');
  });

  test('BC-IN-04 — Сводка ориентировочных сроков отгрузки в исходном состоянии (7 / 2 / 1)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const buckets = page.locator('.shipping-list__item');
    await expect(buckets).toHaveCount(3);
    await expect(buckets.nth(0)).toContainText('2-3 рабочих дня после оплаты');
    await expect(buckets.nth(0)).toContainText('7 позиций');
    await expect(buckets.nth(1)).toContainText('5-7 рабочих дней после оплаты');
    await expect(buckets.nth(1)).toContainText('2 позиции');
    await expect(buckets.nth(2)).toContainText('Уточняется (ожидает подбора)');
    await expect(buckets.nth(2)).toContainText('1 позиция');
  });

  test('BC-IN-05 — Сводка сроков отгрузки обновляется на этапе «Готово 10/10» (7 / 3)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    const buckets = page.locator('.shipping-list__item');
    await expect(buckets).toHaveCount(2);
    await expect(buckets.nth(0)).toContainText('7 позиций');
    await expect(buckets.nth(1)).toContainText('3 позиции');
  });

  test('BC-IN-06 — Скачивание PDF-счёта по ссылке в шапке заявки', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ }).click(),
    ]);
    expect(dl.suggestedFilename()).toBe('invoice-DEMO-853933.pdf');
    const p = await dl.path();
    expect(p).toBeTruthy();
    const bytes = fs.readFileSync(p!);
    expect(bytes.subarray(0, 4).toString('utf-8')).toBe('%PDF');
    expect(bytes.length).toBe(79481);
  });

  test('BC-IN-07 — Скачивание PDF-счёта по ссылке в правой карточке сводки', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#invoice').getByRole('link', { name: /Скачать PDF/ }).click(),
    ]);
    expect(dl.suggestedFilename()).toBe('invoice-DEMO-853933.pdf');
    const p = await dl.path();
    expect(p).toBeTruthy();
    expect(fs.readFileSync(p!).subarray(0, 4).toString('utf-8')).toBe('%PDF');
  });

  test('BC-IN-08 — Счётчик скачиваний счёта увеличивается и сохраняется в SQLite', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await Promise.all([
      page.waitForEvent('download'),
      page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ }).click(),
    ]);
    await expect(page.locator('.invoice-box__footnote')).toContainText('Скачиваний/просмотров в сессии: 1');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.invoice-box__footnote')).toContainText('Скачиваний/просмотров в сессии: 1');
  });

  test('BC-IN-09 — Предпросмотр PDF в новой вкладке (?inline=1) увеличивает счётчик и отдаёт inline', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const previewLink = page.locator('#invoice').getByRole('link', { name: /Открыть в новой вкладке/ });
    await expect(previewLink).toHaveAttribute('target', '_blank');
    const href = await previewLink.getAttribute('href');
    expect(href).toContain('inline=1');

    const resp = await page.request.get(href!);
    expect(resp.status()).toBe(200);
    expect(resp.headers()['content-type']).toBe('application/pdf');
    expect(resp.headers()['content-disposition']).toContain('inline;');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.invoice-box__footnote')).toContainText('Скачиваний/просмотров в сессии: 1');
  });

  test('BC-IN-10 — На этапе «Принята» ссылки скачивания PDF скрыты, выведено объяснение', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Принята');
    await expect(page.locator('#invoice').getByRole('link', { name: /Скачать PDF/ })).toHaveCount(0);
    await expect(page.locator('.invoice-box__wait')).toContainText('счёт ещё не сформирован');
    await expect(page.locator('.invoice-unavailable')).toContainText('Счёт появится после подбора позиций');
  });

  test('BC-IN-11 — Номер счёта DEMO-853933 и предупреждение об учебном счёте видны', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.invoice-box__num')).toHaveText('DEMO-853933');
    await expect(page.locator('.invoice-box__footnote')).toContainText('Учебный счёт. Не для реальных платежей.');
  });

  test('BC-IN-12 — E2E проверка форматирования сумм через неразрывные пробелы \\u00A0 в интерфейсе', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
    await expect(cab.positionsTableRows.nth(0)).toContainText('2\u00A0038\u00A0₽');
    await expect(cab.positionsTableRows.nth(0)).toContainText('16\u00A0304\u00A0₽');
  });

  test('BC-IN-13 — E2E проверка склонений «позиция / позиции / позиций» в интерфейсе', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.shipping-list')).toContainText('7 позиций');
    await expect(page.locator('.shipping-list')).toContainText('2 позиции');
    await expect(page.locator('.shipping-list')).toContainText('1 позиция');
  });

  test('BC-IN-14 — Мобильная сводка .mobile-summary под карточками позиций во всех 3 режимах (390×844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.mobile-summary')).toContainText('Предварительно (9 из 10)');
    await expect(page.locator('.mobile-summary')).toContainText('131\u00A0786\u00A0₽');

    await cab.selectScenario('Готово 10/10');
    await expect(page.locator('.mobile-summary')).toContainText('Итого (10 поз.)');
    await expect(page.locator('.mobile-summary')).toContainText('136\u00A0746\u00A0₽');

    await cab.selectScenario('Принята');
    await expect(page.locator('.mobile-summary')).toContainText('Итог');
    await expect(page.locator('.mobile-summary')).toContainText('Оценивается');
  });

  test('BC-IN-15 — Прямой GET /api/orders/853933/invoice на этапе «Принята» возвращает 409 Conflict', async ({ request }) => {
    const sid = 'e2e-in15';
    await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': sid },
      data: { scenario: 'received' },
    });
    const r1 = await request.get(`/api/orders/853933/invoice?session=${sid}`);
    const r2 = await request.get(`/api/orders/853933/invoice?inline=1&session=${sid}`);
    expect(r1.status()).toBe(409);
    expect(r2.status()).toBe(409);
    expect((await r1.json()).error).toContain('Заявка принята');
  });
});
