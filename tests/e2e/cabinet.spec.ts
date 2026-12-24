import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 1: Шапка заявки и реквизиты', () => {
  test('BC-HD-01, BC-HD-02, BC-HD-03, BC-HD-08, BC-HD-09, BC-HD-10 — заголовок, реквизиты, метаданные и подвал', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));

    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page).toHaveTitle('Заявка № 853933 — Кабинет покупателя');
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /^data:image\/svg\+xml/);
    await expect(page.locator('.brand')).toContainText('Гектор');
    await expect(page.locator('.brand')).toContainText('Кабинет покупателя');
    await expect(page.locator('.order-header')).toContainText('ООО Учебный покупатель');
    await expect(page.locator('.order-header')).toContainText('ИНН 0000000000');

    const payer = page.locator('#payer');
    await expect(payer).toContainText('ООО Учебный покупатель');
    await expect(payer).toContainText('0000000000 / 000000000');
    await expect(payer).toContainText('Учебный адрес, дом 0');
    await expect(payer.getByRole('link', { name: 'buyer@example.com' })).toHaveAttribute('href', 'mailto:buyer@example.com');
    await expect(payer).toContainText('Учебные');
    await expect(payer).toContainText('Вымышленные учебные реквизиты. Не для реальных платежей.');

    await expect(page.locator('.site-footer')).toContainText('Заявка № 853933');
    await expect(page.locator('.site-footer')).toContainText('не предназначены для оплаты');
    expect(errors).toEqual([]);
    await cab.shot('BC-HD-01-1');
  });

  test('BC-HD-04, BC-HD-05, BC-HD-06 — копирование ИНН, якоря навигации и PDF на первом экране', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const cab = new CabinetPage(page);
    await cab.open();

    // Навигация ведёт к существующим секциям
    for (const [label, id] of [['Позиции', '#positions'], ['Счёт и итог', '#invoice'], ['Реквизиты', '#payer'], ['Вопрос менеджеру', '#manager']]) {
      const link = page.locator('.topbar-nav').getByRole('link', { name: label });
      await expect(link).toHaveAttribute('href', id);
      await expect(page.locator(id)).toBeVisible();
    }

    // Ссылка PDF видна на первом экране без прокрутки
    const dlLink = page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ });
    await expect(dlLink).toBeVisible();
    const box = await dlLink.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);

    // Копирование ИНН/КПП
    const copyBtn = page.locator('#payer .copy-btn');
    await copyBtn.click();
    await expect(copyBtn).toContainText('Скопировано');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBe('0000000000 / 000000000');
  });

  test('BC-HD-07, BC-HD-11 — первый экран 390px и перенос ИНН без точки на 360px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    const dlLink = page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ });
    const box = await dlLink.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);

    await page.setViewportSize({ width: 360, height: 844 });
    await expect(page.locator('.order-header__sep')).toBeHidden();
  });

  test('BC-HD-12, BC-HD-13 — прямой доступ без авторизации и маршруты /order/853933 (с query и trailing slash)', async ({ page }) => {
    const cab = new CabinetPage(page);
    for (const url of ['/order/853933', '/order/853933/', '/order/853933?utm_source=review']) {
      await cab.open(url);
      await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
    }
  });
});

test.describe('Сьют 2: Статусы обработки и оплаты', () => {
  test('BC-ST-01..BC-ST-08 — исходное состояние и все 6 демо-сценариев', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    // Исходное состояние
    const axes = page.locator('.status-axis');
    await expect(axes.nth(0)).toContainText('Подбираем товары');
    await expect(axes.nth(0)).toContainText('9 из 10 поз.');
    await expect(axes.nth(0)).toContainText('1 позиция в подборе');
    await expect(axes.nth(1)).toContainText('Ожидает оплаты');
    await expect(axes.nth(1)).toContainText('131\u00A0786\u00A0₽');
    await expect(axes.nth(1)).toContainText('Счёт сформирован');
    await expect(page.locator('.stepper__item--completed')).toHaveCount(1);
    await expect(page.locator('.stepper__item--current')).toContainText('Подбираем товары');
    await cab.shot('BC-ST-01-1');

    // Принята
    await cab.selectScenario('Принята');
    await expect(axes.nth(0)).toContainText('Заявка принята');
    await expect(axes.nth(0)).toContainText('0 из 10 поз.');
    await expect(axes.nth(1)).toContainText('Счёт не выставлен');
    await expect(page.locator('.invoice-unavailable')).toContainText('Счёт появится после подбора позиций');
    await expect(page.locator('.payment-switch')).toHaveCount(0);
    await cab.shot('BC-ST-04-1');

    // Частично оплачена
    await cab.selectScenario('Частично оплачена');
    await expect(axes.nth(0)).toContainText('Подбираем товары');
    await expect(axes.nth(1)).toContainText('Оплачено частично');
    await expect(page.locator('.guidance-box')).toContainText('Предварительный счёт за 9 позиций оплачен');
    await cab.shot('BC-ST-05-1');

    // Готово 10/10
    await cab.selectScenario('Готово 10/10');
    await expect(axes.nth(0)).toContainText('Предложение готово');
    await expect(axes.nth(0)).toContainText('10 из 10 поз.');
    await expect(page.locator('.guidance-box__action-label')).toHaveText('Требуется ваше действие');
    await expect(page.locator('.guidance-box__action p')).toHaveText('Проверьте подобранные товары, сроки отгрузки и оплатите счёт.');
    await cab.shot('BC-ST-06-1');

    // Сборка
    await cab.selectScenario('Сборка');
    await expect(axes.nth(0)).toContainText('Комплектуем заказ');
    await expect(axes.nth(1)).toContainText('Оплачено полностью');
    await expect(page.locator('.guidance-box__action')).toHaveCount(0);
    await expect(page.locator('.payment-switch')).toHaveCount(0);

    // Отгрузка
    await cab.selectScenario('Отгрузка');
    await expect(axes.nth(0)).toContainText('Готово к отгрузке');
    await expect(page.locator('.guidance-box__action')).toContainText('Согласуйте с менеджером дату получения');
  });

  test('BC-ST-09..BC-ST-15, BC-ST-20, BC-ST-21 — степпер, переключатель оплаты и отсутствие лишних PATCH', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let patchCount = 0;
    page.on('request', (req) => {
      if (req.method() === 'PATCH' && req.url().includes('/demo-state')) patchCount += 1;
    });

    // Повторный клик по активному этапу и активной оплате не шлёт PATCH
    await page.locator('.stepper').getByRole('button', { name: /Подбираем товары/ }).click();
    await page.locator('.payment-switch').getByRole('button', { name: 'Ожидает оплаты' }).click();
    expect(patchCount).toBe(0);

    // Переключение оплаты внутри matching
    await page.locator('.payment-switch').getByRole('button', { name: 'Частично' }).click();
    await expect(page.locator('.status-axis').nth(1)).toContainText('Оплачено частично');

    // Переход на offer_ready кликом по степперу + проверка частично оплаченной ветки (BC-ST-13)
    await page.locator('.stepper').getByRole('button', { name: /Предложение готово/ }).click();
    await expect(page.locator('.guidance-box')).toContainText('доплатите остаток');

    // Переключение на Оплачено внутри offer_ready (BC-ST-12)
    await page.locator('.payment-switch').getByRole('button', { name: 'Оплачено' }).click();
    await expect(page.locator('.guidance-box')).toContainText('передаём заявку в комплектацию');
    await expect(page.locator('.guidance-box__action')).toHaveCount(0);

    // Клик по шагу 5 синхронизирует demo-chip--active в DemoBar (BC-ST-20)
    await page.locator('.stepper').getByRole('button', { name: /Готово к отгрузке/ }).click();
    await expect(cab.demoBar.getByRole('button', { name: 'Отгрузка', exact: true })).toHaveClass(/demo-chip--active/);
  });

  test('BC-ST-16, BC-ST-17, BC-ST-18 — сохранение в SQLite после reload, сброс и изоляция между сессиями', async ({ browser }) => {
    const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    const cabA = new CabinetPage(pageA);
    const cabB = new CabinetPage(pageB);

    await cabA.open();
    await expect(cabA.demoBar.getByRole('button', { name: 'Исходные 9/10' })).toHaveCount(0);
    await cabA.selectScenario('Сборка');
    await expect(cabA.demoBar.getByRole('button', { name: 'Исходные 9/10' })).toBeVisible();

    // Reload сохраняет состояние в сессии A
    await pageA.reload({ waitUntil: 'networkidle' });
    await expect(pageA.locator('.status-axis').nth(0)).toContainText('Комплектуем заказ');

    // Сессия B видит исходные 9/10 и 131 786 ₽
    await cabB.open();
    await expect(pageB.locator('.status-axis').nth(0)).toContainText('Подбираем товары');
    await expect(cabB.summaryAmount).toHaveText('131\u00A0786\u00A0₽');

    // Сброс в сессии A
    await cabA.resetScenario();
    await expect(cabA.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
    await expect(cabA.demoBar.getByRole('button', { name: 'Исходные 9/10' })).toHaveCount(0);

    await ctxA.close();
    await ctxB.close();
  });
});

test.describe('Сьют 3: Товарные позиции, фильтры и поиск', () => {
  test('BC-IT-01..BC-IT-10, BC-IT-21 — 10 позиций, 10-я необработанная, tfoot в 3 режимах', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(cab.positionsTableRows).toHaveCount(10);
    await expect(cab.positionsTableRows.nth(0)).toContainText('Труба НПВХ для наружной канализации SN4 Ду110, 3 м');
    await expect(cab.positionsTableRows.nth(0)).toContainText('Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм');
    await expect(cab.positionsTableRows.nth(0)).toContainText('DEMO-001');
    await expect(cab.positionsTableRows.nth(0)).toContainText('16\u00A0304\u00A0₽');
    await expect(cab.positionsTableRows.nth(7)).toContainText('48\u00A0700\u00A0₽');
    await expect(cab.positionsTableRows.nth(7)).toContainText('5-7 рабочих дней после оплаты');
    await expect(cab.positionsTableRows.nth(8)).toContainText('17\u00A0242\u00A0₽');

    // 10-я позиция
    const row10 = cab.positionsTableRows.nth(9);
    await expect(row10).toHaveClass(/pos-row--pending/);
    await expect(row10).toContainText('Тройник DN160/110 45°');
    await expect(row10).toContainText('Ожидает подбора у поставщиков — цена и срок уточняются');
    await expect(row10).toContainText('Уточняется');
    await expect(row10).toContainText('Не в итоге');
    await expect(row10).toContainText('После подбора');
    await expect(row10).not.toContainText('0\u00A0₽');
    await expect(page.locator('.pending-callout')).toContainText('1 позиция ещё в подборе');
    await expect(page.locator('tfoot')).toContainText('Предварительный итог по 9 оценённым позициям');
    await cab.shot('BC-IT-06-1');

    // Режим Готово 10/10
    await cab.selectScenario('Готово 10/10');
    await expect(page.locator('.pending-callout')).toHaveCount(0);
    await expect(row10).toContainText('DEMO-010');
    await expect(row10).toContainText('демо-подбор');
    await expect(row10).toContainText('4\u00A0960\u00A0₽');
    await expect(page.locator('tfoot')).toContainText('Итого по всем 10 позициям');

    // Режим Принята
    await cab.selectScenario('Принята');
    await expect(page.locator('.pending-callout')).toHaveCount(0);
    await expect(page.locator('tbody tr.pos-row--pending')).toHaveCount(10);
    await expect(page.locator('tfoot')).toContainText('Позиции ожидают оценки');
    await expect(page.locator('tbody')).not.toContainText('0\u00A0₽');
  });

  test('BC-IT-11..BC-IT-19 — фильтры, поиск по названию/поставщику/артикулу/id и пустой результат', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectFilter('Подобраны 9');
    await expect(cab.positionsTableRows).toHaveCount(9);

    await cab.selectFilter('Ожидают 1');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Тройник DN160/110 45°');

    // Совместная работа фильтра и поиска (BC-IT-19)
    await cab.searchInput.fill('Sinikon');
    await expect(page.locator('.empty-state')).toContainText('По текущему фильтру позиций нет.');
    await cab.searchInput.fill('Тройник');
    await expect(cab.positionsTableRows).toHaveCount(1);

    await cab.selectFilter('Все 10');
    await cab.searchInput.fill('  клапан  ');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Клапан обратный DN110');

    await cab.searchInput.fill('Sinikon');
    await expect(cab.positionsTableRows).toHaveCount(1);

    await cab.searchInput.fill('DEMO-008');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Труба DN160, 3 м');

    await cab.searchInput.fill('абракадабра999');
    await page.getByRole('button', { name: 'Показать все позиции' }).click();
    await expect(cab.positionsTableRows).toHaveCount(10);

    // Точный поиск по номеру строки id=9 на этапе Принята (BC-IT-17): цифры «9» нет ни в одном clientName
    await cab.selectScenario('Принята');
    await cab.searchInput.fill('9');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Клапан обратный DN110');
  });

  test('BC-IT-20, BC-IN-14 — мобильные карточки и мобильная сводка (390×844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.table-wrap')).toBeHidden();
    await expect(cab.mobileItems).toHaveCount(10);
    await expect(cab.mobileItems.nth(9)).toContainText('Ожидает подбора');
    await expect(cab.mobileItems.nth(9)).toContainText('Менеджер подбирает товар у поставщиков');
    await expect(page.locator('.mobile-summary')).toContainText('Предварительно (9 из 10)');
    await expect(page.locator('.mobile-summary')).toContainText('131\u00A0786\u00A0₽');
    await cab.shot('BC-IT-20-1', true);

    await cab.selectScenario('Готово 10/10');
    await expect(page.locator('.mobile-summary')).toContainText('Итого (10 поз.)');
    await expect(page.locator('.mobile-summary')).toContainText('136\u00A0746\u00A0₽');
  });
});

test.describe('Сьют 4: Итог, сроки и PDF-счёт', () => {
  test('BC-IN-01..BC-IN-11 — итог, сроки отгрузки, реальное скачивание PDF и счётчик', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
    await expect(page.locator('#invoice')).toContainText('Предварительный итог по 9 из 10 позиций');
    await expect(page.locator('#invoice')).toContainText('DEMO-853933');

    const buckets = page.locator('.shipping-list__item');
    await expect(buckets).toHaveCount(3);
    await expect(buckets.nth(0)).toContainText('2-3 рабочих дня после оплаты');
    await expect(buckets.nth(0)).toContainText('7 позиций');
    await expect(buckets.nth(1)).toContainText('5-7 рабочих дней после оплаты');
    await expect(buckets.nth(1)).toContainText('2 позиции');
    await expect(buckets.nth(2)).toContainText('Уточняется (ожидает подбора)');
    await expect(buckets.nth(2)).toContainText('1 позиция');

    // Скачивание PDF из шапки
    const [dl1] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ }).click(),
    ]);
    expect(dl1.suggestedFilename()).toBe('invoice-DEMO-853933.pdf');
    const p1 = await dl1.path();
    expect(p1).toBeTruthy();
    const bytes = fs.readFileSync(p1!);
    expect(bytes.subarray(0, 4).toString('utf-8')).toBe('%PDF');
    expect(bytes.length).toBe(79481);

    // Счётчик обновляется и переживает reload
    await expect(page.locator('.invoice-box__footnote')).toContainText('Скачиваний/просмотров в сессии: 1');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.invoice-box__footnote')).toContainText('Скачиваний/просмотров в сессии: 1');

    // Скачивание из боковой панели
    const [dl2] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#invoice').getByRole('link', { name: /Скачать PDF/ }).click(),
    ]);
    expect(dl2.suggestedFilename()).toBe('invoice-DEMO-853933.pdf');

    // Открытие в новой вкладке (?inline=1)
    const previewLink = page.locator('#invoice').getByRole('link', { name: /Открыть в новой вкладке/ });
    await expect(previewLink).toHaveAttribute('target', '_blank');
    const previewHref = await previewLink.getAttribute('href');
    expect(previewHref).toContain('inline=1');
    const previewResp = await page.request.get(previewHref!);
    expect(previewResp.status()).toBe(200);
    expect(previewResp.headers()['content-type']).toBe('application/pdf');
    expect(previewResp.headers()['content-disposition']).toContain('inline;');

    // Переключение в Готово 10/10 меняет итог и сроки
    await cab.selectScenario('Готово 10/10');
    await expect(cab.summaryAmount).toHaveText('136\u00A0746\u00A0₽');
    await expect(page.locator('#invoice')).toContainText('Финальная сумма');
    await expect(page.locator('.shipping-list__item')).toHaveCount(2);
    await expect(page.locator('.shipping-list__item').nth(1)).toContainText('3 позиции');
  });
});

test.describe('Сьют 5: Вопросы менеджеру', () => {
  test('BC-CM-01..BC-CM-09 — отправка, привязка к позиции, XSS, валидация, reload и сброс', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    // Валидация пустого, 1-символьного и >1000-символьного текста (BC-CM-06, BC-CM-07)
    let commentPosts = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/comments')) commentPosts += 1;
    });
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Напишите хотя бы пару слов.');
    await cab.commentInput.fill('   ');
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Напишите хотя бы пару слов.');
    await cab.commentInput.fill('а');
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Напишите хотя бы пару слов.');
    await cab.commentInput.fill('я'.repeat(1001));
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Максимум 1000 символов (сейчас 1001).');
    expect(commentPosts).toBe(0);

    // Привязка к позиции №10, затем снятие привязки (BC-CM-05)
    await cab.positionsTableRows.nth(9).locator('.row-ask-btn').click();
    await expect(page.locator('.comment-context')).toContainText('По позиции №10');
    await page.locator('.comment-context__clear').click();
    await expect(page.locator('.comment-context')).toHaveCount(0);

    // Общий вопрос (BC-CM-01)
    await cab.commentInput.fill('Подскажите возможную дату доставки');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);
    await expect(cab.commentItems.first()).toContainText('По всей заявке');
    await expect(cab.commentItems.first()).toContainText('Подскажите возможную дату доставки');
    await cab.shot('BC-CM-01-1');

    // Вопрос по позиции №10 (BC-CM-03) + XSS-строка (BC-CM-08)
    await cab.positionsTableRows.nth(9).locator('.row-ask-btn').click();
    const xssPayload = '<img src=x onerror=alert(1)><b>тест</b>';
    await cab.commentInput.fill(xssPayload);
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(2);
    await expect(cab.commentItems.first()).toContainText('Позиция №10');
    await expect(cab.commentItems.first().locator('.comment-item__text')).toHaveText(xssPayload);

    // Переживает reload (BC-CM-02)
    await page.reload({ waitUntil: 'networkidle' });
    await expect(cab.commentItems).toHaveCount(2);

    // Сброс сессии очищает всё, включая счётчик PDF, комментарии и выбранную позицию (BC-CM-09)
    await Promise.all([
      page.waitForEvent('download'),
      page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ }).click(),
    ]);
    await expect(page.locator('.invoice-box__footnote')).toContainText('Скачиваний/просмотров в сессии: 1');
    await cab.positionsTableRows.nth(9).locator('.row-ask-btn').click();
    await cab.selectScenario('Сборка');
    await cab.resetScenario();
    await expect(cab.commentItems).toHaveCount(0);
    await expect(page.locator('.comment-context')).toHaveCount(0);
    await expect(page.locator('.invoice-box__footnote')).not.toContainText('Скачиваний/просмотров в сессии');
  });

  test('BC-CM-11 — ошибка HTTP 500 при отправке вопроса сохраняет текст в textarea', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await page.route('**/api/orders/853933/comments', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Сбой БД' }) }),
    );
    await cab.commentInput.fill('Тест ошибки сервера');
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toContainText('Сбой БД');
    await expect(cab.commentInput).toHaveValue('Тест ошибки сервера');
    await expect(cab.commentSubmit).toBeEnabled();
  });
});

test.describe('Сьют 7: Адаптивность, вёрстка и отказоустойчивость', () => {
  test('BC-UI-01, BC-UI-02, BC-UI-03, BC-UI-05, BC-UI-06, BC-UI-11 — 6 ширин, 0 CDN, 16px шрифты, иконка и пробелы', async ({ page }) => {
    const externalRequests: string[] = [];
    const fontRequests: string[] = [];
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith('http://127.0.0.1:') && !u.startsWith('data:')) externalRequests.push(u);
      if (u.includes('.woff')) fontRequests.push(u);
    });

    const cab = new CabinetPage(page);
    await cab.open();

    expect(externalRequests).toEqual([]);
    expect(fontRequests.length).toBeGreaterThan(0);

    // Проверка иконки IconClock и word-spacing на десктопе (BC-UI-11)
    const desktopMetrics = await page.evaluate(() => {
      const svg = document.querySelector('.pos-row--pending .item-pair__pending svg');
      const total = document.querySelector('.pos-row--pending .pending-total');
      return {
        svgW: svg ? svg.getBoundingClientRect().width : 0,
        svgH: svg ? svg.getBoundingClientRect().height : 0,
        wordSpacing: total ? getComputedStyle(total).wordSpacing : '',
      };
    });
    expect(Math.round(desktopMetrics.svgW)).toBe(14);
    expect(Math.round(desktopMetrics.svgH)).toBe(14);
    expect(desktopMetrics.wordSpacing).toBe('0px');

    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `Горизонтальный скролл на ширине ${width}`).toBe(0);
    }

    // Брейкпоинт 1024 vs 768 (BC-UI-05)
    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(page.locator('.table-wrap')).toBeVisible();
    await page.setViewportSize({ width: 768, height: 900 });
    await expect(page.locator('.mobile-items')).toBeVisible();

    // Мобильный 390px: шрифты >= 16px, topbar-nav скрыт, иконка IconClock 14x14 (BC-UI-02, BC-UI-06, BC-UI-11)
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.topbar-nav')).toBeHidden();
    const mobMetrics = await page.evaluate(() => ({
      bodyFont: parseFloat(getComputedStyle(document.body).fontSize),
      searchFont: parseFloat(getComputedStyle(document.querySelector('input[type="search"]')!).fontSize),
      textareaFont: parseFloat(getComputedStyle(document.querySelector('#manager-question-input')!).fontSize),
      svgW: document.querySelector('.mobile-item--pending .item-pair__pending svg')!.getBoundingClientRect().width,
    }));
    expect(mobMetrics.bodyFont).toBeGreaterThanOrEqual(16);
    expect(mobMetrics.searchFont).toBeGreaterThanOrEqual(16);
    expect(mobMetrics.textareaFont).toBeGreaterThanOrEqual(16);
    expect(Math.round(mobMetrics.svgW)).toBe(14);
  });

  test('BC-UI-07, BC-UI-08 — восстановление после HTTP 500 при загрузке и при PATCH', async ({ page }) => {
    let failInitial = true;
    await page.route('**/api/orders/853933', (route) => {
      if (failInitial && route.request().method() === 'GET') {
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Временный сбой' }) });
      }
      return route.continue();
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('.error-banner')).toContainText('Временный сбой');
    failInitial = false;
    await page.getByRole('button', { name: 'Повторить' }).click();
    await expect(page.locator('#order-title')).toContainText('853933');
    await expect(page.locator('.error-banner')).toHaveCount(0);

    // Сбой PATCH не ломает текущие данные
    await page.route('**/api/orders/853933/demo-state', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Ошибка PATCH' }) }),
    );
    await page.locator('.demo-bar').getByRole('button', { name: 'Сборка', exact: true }).click();
    await expect(page.locator('.error-banner')).toContainText('Ошибка PATCH');
    await expect(page.locator('.summary-amount__value')).toHaveText('131\u00A0786\u00A0₽');
  });

  test('BC-UI-09 — защита от двойного нажатия при отправке комментария', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let postCount = 0;
    await page.route('**/api/orders/853933/comments', async (route) => {
      postCount += 1;
      await new Promise((r) => setTimeout(r, 350));
      await route.continue();
    });

    await cab.commentInput.fill('Проверка двойного клика');
    const submitBtn = page.locator('.comment-form button[type="submit"]');
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled();
    await expect(submitBtn).toHaveText('Сохраняю…');
    await submitBtn.click({ force: true });
    await expect(cab.commentItems).toHaveCount(1);
    expect(postCount).toBe(1);
  });

  test('BC-UI-10 — prefers-reduced-motion отключает плавные переходы и прокрутку', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const cab = new CabinetPage(page);
    await cab.open();

    const styles = await page.evaluate(() => ({
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      btnTransition: getComputedStyle(document.querySelector('.btn--primary')!).transitionDuration,
    }));
    expect(styles.scrollBehavior).toBe('auto');
    expect(styles.btnTransition).toBe('0s');
  });
});
