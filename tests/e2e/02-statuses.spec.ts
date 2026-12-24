import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 2: Статусы обработки и оплаты (BC-ST-01..BC-ST-25)', () => {
  test('BC-ST-01 — Исходное состояние при первом открытии: «Подбираем товары» + «Ожидает оплаты»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Подбираем товары');
    await expect(axes.nth(0)).toContainText('9 из 10');
    await expect(axes.nth(0)).toContainText('1 позиция в подборе');
    await expect(axes.nth(1)).toContainText('Ожидает оплаты');
    await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
    await cab.shot('BC-ST-01-1');
  });

  test('BC-ST-02 — Раздельное отображение осей обработки и оплаты', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const axes = page.locator('.status-axis');
    await expect(axes).toHaveCount(2);
    await expect(axes.nth(0)).toContainText('Обработка');
    await expect(axes.nth(1)).toContainText('Оплата');
  });

  test('BC-ST-03 — Дорожка из 5 этапов показывает пройденные, текущий и будущие этапы', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.stepper__item')).toHaveCount(5);
    await expect(page.locator('.stepper__item--completed')).toHaveCount(1);
    await expect(page.locator('.stepper__item--current')).toHaveCount(1);
    await expect(page.locator('.stepper__item--current')).toContainText('Подбираем товары');
    await expect(page.locator('.stepper__item--upcoming')).toHaveCount(3);
  });

  test('BC-ST-04 — Переключение в сценарий «Принята» (received / not_invoiced)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Принята');
    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Заявка принята');
    await expect(axes.nth(0)).toContainText('0 из 10');
    await expect(axes.nth(1)).toContainText('Счёт не выставлен');
    await expect(page.locator('.invoice-wait')).toContainText('Счёт сформируется после оценки первых позиций');
    await cab.shot('BC-ST-04-1');
  });

  test('BC-ST-05 — Переключение в состояние «Частично оплачено» на этапе «Подбор 9/10» (matching / partially_paid)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectPayment('Частично');
    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Подбираем товары');
    await expect(axes.nth(1)).toContainText('Оплачено частично');
    await expect(page.locator('.order-summary-line')).toContainText('Предварительный счёт за 9 позиций оплачен');
    await cab.shot('BC-ST-05-1');
  });

  test('BC-ST-06 — Переключение в сценарий «Готово 10/10» (offer_ready / unpaid)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Предложение готово');
    await expect(axes.nth(0)).toContainText('10 из 10');
    await expect(page.locator('.order-summary-line--action strong')).toHaveText(
      'Проверьте подобранные товары, сроки отгрузки и оплатите счёт.',
    );
    await cab.shot('BC-ST-06-1');
  });

  test('BC-ST-07 — Переключение в сценарий «Сборка» (in_fulfillment / paid)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Сборка');
    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Комплектуем заказ');
    await expect(axes.nth(1)).toContainText('Оплачено полностью');
    await expect(page.locator('.order-summary-line--action')).toHaveCount(0);
  });

  test('BC-ST-08 — Переключение в сценарий «Отгрузка» (shipped / paid)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Отгрузка');
    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Готово к отгрузке');
    await expect(axes.nth(1)).toContainText('Оплачено полностью');
    await expect(page.locator('.order-summary-line--action')).toContainText('Согласуйте с менеджером дату получения');
  });

  test('BC-ST-09 — Трекер этапов (StageStepper) отображает ход заявки без кликабельных псевдо-табов', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.stepper button')).toHaveCount(0);
    await cab.selectScenario('Сборка');
    await expect(page.locator('.stepper__item--current')).toContainText('Комплектуем заказ');
    await expect(page.locator('.status-axis').nth(0)).toContainText('Комплектуем заказ');
    await expect(page.locator('.status-axis').nth(1)).toContainText('Оплачено полностью');
  });

  test('BC-ST-10 — Повторный клик по уже активному этапу в демо-меню не шлёт лишний запрос', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let patchCount = 0;
    page.on('request', (req) => {
      if (req.method() === 'PATCH' && req.url().includes('/demo-state')) patchCount += 1;
    });

    await cab.openDemoMenu();
    await cab.demoBar.getByRole('button', { name: 'Подбор 9/10', exact: true }).click();
    await page.waitForTimeout(150);
    expect(patchCount).toBe(0);
  });

  test('BC-ST-11 — Переключение статуса оплаты внутри этапа «Подбор 9/10»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectPayment('Частично');
    await expect(page.locator('.status-axis').nth(1)).toContainText('Оплачено частично');
    await cab.selectPayment('Ожидает оплаты');
    await expect(page.locator('.status-axis').nth(1)).toContainText('Ожидает оплаты');
  });

  test('BC-ST-12 — Переключение статуса оплаты внутри этапа «Предложение готово» (3 варианта)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    await cab.openDemoMenu();
    const btns = page.locator('.payment-switch button');
    await expect(btns).toHaveCount(3);
    await page.locator('.payment-switch').getByRole('button', { name: 'Оплачено' }).click();
    await cab.closeDemoMenu();
    await expect(page.locator('.order-summary-line')).toContainText('передаём заявку в комплектацию');
    await expect(page.locator('.order-summary-line--action')).toHaveCount(0);
  });

  test('BC-ST-13 — Состояние «Предложение готово» + «Оплачено частично» показывает требование доплаты', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    await cab.selectPayment('Частично');
    await expect(page.locator('.order-summary-line--action')).toContainText('доплатите остаток');
  });

  test('BC-ST-14 — На этапах received, in_fulfillment, shipped переключатель оплаты скрыт', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    for (const sc of ['Принята', 'Сборка', 'Отгрузка']) {
      await cab.selectScenario(sc);
      await cab.openDemoMenu();
      await expect(page.locator('.payment-switch')).toHaveCount(0);
      await cab.closeDemoMenu();
    }
  });

  test('BC-ST-15 — Повторный клик по уже активному статусу оплаты не шлёт лишний PATCH-запрос', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let patchCount = 0;
    page.on('request', (req) => {
      if (req.method() === 'PATCH' && req.url().includes('/demo-state')) patchCount += 1;
    });

    await cab.openDemoMenu();
    await page.locator('.payment-switch').getByRole('button', { name: 'Ожидает оплаты' }).click();
    await page.waitForTimeout(150);
    expect(patchCount).toBe(0);
  });

  test('BC-ST-16 — Кнопка «Сброс» появляется только при отличии от исходного состояния', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.openDemoMenu();
    const resetBtn = cab.demoBar.getByRole('button', { name: 'Сброс' });
    await expect(resetBtn).toHaveCount(0);
    await cab.closeDemoMenu();

    await cab.selectScenario('Сборка');
    await cab.openDemoMenu();
    await expect(resetBtn).toBeVisible();
    await cab.closeDemoMenu();

    await cab.resetScenario();
    await cab.openDemoMenu();
    await expect(resetBtn).toHaveCount(0);
  });

  test('BC-ST-17 — Сохранение выбранного демо-состояния в SQLite после перезагрузки страницы', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Сборка');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.status-axis').nth(0)).toContainText('Комплектуем заказ');
    await expect(page.locator('.status-axis').nth(1)).toContainText('Оплачено полностью');
  });

  test('BC-ST-18 — Изоляция демо-состояний между двумя независимыми сессиями браузера', async ({ browser }) => {
    const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const cabA = new CabinetPage(await ctxA.newPage());
    const cabB = new CabinetPage(await ctxB.newPage());

    await cabA.open();
    await cabA.selectScenario('Отгрузка');

    await cabB.open();
    await expect(cabB.page.locator('.status-axis').nth(0)).toContainText('Подбираем товары');
    await expect(cabB.summaryAmount).toHaveText('131\u00A0786\u00A0₽');

    await ctxA.close();
    await ctxB.close();
  });

  test('BC-ST-19 — Блок «Что происходит / Дальше» обновляется на каждом из 5 этапов', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const expectations: [string, string][] = [
      ['Принята', 'Заявка зарегистрирована в учётной системе'],
      ['Подбор 9/10', 'Подобраны и оценены 9 из 10 позиций'],
      ['Готово 10/10', 'Все 10 позиций подобраны у поставщиков'],
      ['Сборка', 'Оплата подтверждена'],
      ['Отгрузка', 'Все 10 позиций укомплектованы'],
    ];

    for (const [sc, expectedText] of expectations) {
      await cab.selectScenario(sc);
      await expect(page.locator('.order-summary-line')).toContainText(expectedText);
    }
  });

  test('BC-ST-20 — Синхронизация трекера и фиксированного бейджа оплаты на этапе «Отгрузка»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Отгрузка');
    await expect(page.locator('.stepper__item--current')).toContainText('Готово к отгрузке');
    await cab.openDemoMenu();
    await expect(cab.demoBar.getByRole('button', { name: 'Отгрузка', exact: true })).toHaveClass(/demo-chip--active/);
    await expect(page.locator('.demo-payment-fixed')).toContainText('Оплачено');
  });

  test('BC-ST-21 — Статус оплаты обновляется для всех 4 статусов', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const payAxis = page.locator('.status-axis').nth(1);
    await expect(payAxis).toContainText('Ожидает оплаты');

    await cab.selectScenario('Принята');
    await expect(payAxis).toContainText('Счёт не выставлен');

    await cab.selectScenario('Подбор 9/10');
    await cab.selectPayment('Частично');
    await expect(payAxis).toContainText('Оплачено частично');

    await cab.selectScenario('Сборка');
    await expect(payAxis).toContainText('Оплачено полностью');
  });

  test('BC-ST-22 — E2E проверка порядка 5 этапов через UI и API на каждом этапе', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const scenarios: [string, number, number][] = [
      ['Принята', 0, 4],
      ['Подбор 9/10', 1, 3],
      ['Готово 10/10', 2, 2],
      ['Сборка', 3, 1],
      ['Отгрузка', 4, 0],
    ];
    for (const [label, completed, upcoming] of scenarios) {
      await cab.selectScenario(label);
      await expect(page.locator('.stepper__item--completed')).toHaveCount(completed);
      await expect(page.locator('.stepper__item--current')).toHaveCount(1);
      await expect(page.locator('.stepper__item--upcoming')).toHaveCount(upcoming);
    }
  });

  test('BC-ST-23 — E2E проверка допустимых пар stage × paymentStatus через живой сервер', async ({ request }) => {
    const sid = 'e2e-st23';
    const invalid = [
      { stage: 'received', paymentStatus: 'paid' },
      { stage: 'matching', paymentStatus: 'paid' },
      { stage: 'in_fulfillment', paymentStatus: 'unpaid' },
      { stage: 'shipped', paymentStatus: 'partially_paid' },
    ];
    for (const payload of invalid) {
      const r = await request.patch('/api/orders/853933/demo-state', {
        headers: { 'x-demo-session': sid },
        data: payload,
      });
      expect(r.status()).toBe(422);
    }
    const ok = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': sid },
      data: { stage: 'offer_ready', paymentStatus: 'paid' },
    });
    expect(ok.status()).toBe(200);
  });

  test('BC-ST-24 — E2E проверка автоматической нормализации оплаты при смене этапа', async ({ request }) => {
    const sid = 'e2e-st24';
    const r1 = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': sid },
      data: { stage: 'in_fulfillment' },
    });
    expect((await r1.json()).paymentStatus).toBe('paid');

    const r2 = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': sid },
      data: { stage: 'received' },
    });
    expect((await r2.json()).paymentStatus).toBe('not_invoiced');
  });

  test('BC-ST-25 — E2E проверка вычисления activeScenario по паре (stage, paymentStatus)', async ({ request }) => {
    const sid = 'e2e-st25';
    const r = await request.patch('/api/orders/853933/demo-state', {
      headers: { 'x-demo-session': sid },
      data: { stage: 'matching', paymentStatus: 'partially_paid' },
    });
    expect((await r.json()).activeScenario).toBe('matching_partial_paid');
  });
});
