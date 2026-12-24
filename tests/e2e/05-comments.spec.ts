import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 5: Вопросы менеджеру (BC-CM-01..BC-CM-13)', () => {
  test('BC-CM-01 — Отправка общего вопроса по заявке и отображение в списке', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.commentInput.fill('Подскажите возможную дату доставки');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);
    await expect(cab.commentItems.first()).toContainText('По всей заявке');
    await expect(cab.commentItems.first()).toContainText('Подскажите возможную дату доставки');
    await expect(cab.commentInput).toHaveValue('');
    await cab.shot('BC-CM-01-1');
  });

  test('BC-CM-02 — Сохранённый вопрос переживает перезагрузку страницы (SQLite)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.commentInput.fill('Проверка сохранения в SQLite');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(cab.commentItems).toHaveCount(1);
    await expect(cab.commentItems.first()).toContainText('Проверка сохранения в SQLite');
  });

  test('BC-CM-03 — Привязка вопроса к конкретной позиции с десктопной строки таблицы', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.positionsTableRows.nth(9).locator('.row-ask-btn').click();
    await expect(page.locator('.comment-context')).toContainText('По позиции №10');
    await cab.commentInput.fill('Уточните срок по тройнику');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);
    await expect(cab.commentItems.first()).toContainText('Позиция №10');
    await expect(page.locator('.comment-context')).toHaveCount(0);
  });

  test('BC-CM-04 — Привязка вопроса к позиции на мобильной ширине (390×844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.mobileItems.nth(9).getByRole('button', { name: /Уточнить|Вопрос/ }).click();
    await expect(page.locator('.comment-context')).toContainText('По позиции №10');
    await cab.commentInput.fill('Мобильный вопрос по 10-й позиции');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);
    await expect(cab.commentItems.first()).toContainText('Позиция №10');
  });

  test('BC-CM-05 — Снятие привязки позиции кнопкой «Убрать»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.positionsTableRows.nth(9).locator('.row-ask-btn').click();
    await expect(page.locator('.comment-context')).toContainText('По позиции №10');
    await page.locator('.comment-context__clear').click();
    await expect(page.locator('.comment-context')).toHaveCount(0);
  });

  test('BC-CM-06 — Валидация пустого, пробельного и 1-символьного сообщения на клиенте', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let postCount = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/comments')) postCount += 1;
    });

    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Напишите хотя бы пару слов.');

    await cab.commentInput.fill('   ');
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Напишите хотя бы пару слов.');

    await cab.commentInput.fill('а');
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Напишите хотя бы пару слов.');

    expect(postCount).toBe(0);
  });

  test('BC-CM-07 — Несколько вопросов отображаются в обратном хронологическом порядке (новые сверху)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.commentInput.fill('Первый вопрос');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);

    await cab.commentInput.fill('Второй вопрос');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(2);

    await expect(cab.commentItems.nth(0)).toContainText('Второй вопрос');
    await expect(cab.commentItems.nth(1)).toContainText('Первый вопрос');
  });

  test('BC-CM-08 — Защита от XSS: HTML-теги в комментарии рендерятся как обычный текст', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let dialogFired = false;
    page.on('dialog', () => { dialogFired = true; });

    const xssPayload = '<img src=x onerror=alert(1)><b>тест</b>';
    await cab.commentInput.fill(xssPayload);
    await cab.commentSubmit.click();

    await expect(cab.commentItems).toHaveCount(1);
    await expect(cab.commentItems.first().locator('.comment-item__text')).toHaveText(xssPayload);
    expect(dialogFired).toBe(false);
  });

  test('BC-CM-09 — Сброс сессии очищает состояние, комментарии, счётчик скачиваний и выбранную позицию', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.commentInput.fill('Вопрос перед сбросом');
    await cab.commentSubmit.click();
    await expect(cab.commentItems).toHaveCount(1);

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

  test('BC-CM-10 — Комментарии изолированы между разными сессиями', async ({ browser }) => {
    const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const cabA = new CabinetPage(await ctxA.newPage());
    const cabB = new CabinetPage(await ctxB.newPage());

    await cabA.open();
    await cabA.commentInput.fill('Личный вопрос сессии A');
    await cabA.commentSubmit.click();
    await expect(cabA.commentItems).toHaveCount(1);

    await cabB.open();
    await expect(cabB.commentItems).toHaveCount(0);

    await ctxA.close();
    await ctxB.close();
  });

  test('BC-CM-11 — Ошибка сервера HTTP 500 при отправке вопроса сохраняет введённый текст', async ({ page }) => {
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

  test('BC-CM-12 — Лимит 30 комментариев на одну демо-сессию (HTTP 429) и независимость другой сессии', async ({ request }) => {
    const sidA = 'e2e-cm12-a';
    const sidB = 'e2e-cm12-b';
    await request.post('/api/orders/853933/reset', { headers: { 'x-demo-session': sidA } });
    await request.post('/api/orders/853933/reset', { headers: { 'x-demo-session': sidB } });

    for (let i = 1; i <= 30; i += 1) {
      const r = await request.post('/api/orders/853933/comments', {
        headers: { 'x-demo-session': sidA },
        data: { message: `E2E сообщение #${i}` },
      });
      expect(r.status()).toBe(201);
    }

    const over = await request.post('/api/orders/853933/comments', {
      headers: { 'x-demo-session': sidA },
      data: { message: '31-е сообщение' },
    });
    expect(over.status()).toBe(429);
    expect((await over.json()).error).toContain('30');

    const other = await request.post('/api/orders/853933/comments', {
      headers: { 'x-demo-session': sidB },
      data: { message: 'Независимая сессия B' },
    });
    expect(other.status()).toBe(201);
  });

  test('BC-CM-13 — Клиентская валидация формы «Вопрос менеджеру» при превышении лимита 1000 символов (1001 символ)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    let postCount = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/comments')) postCount += 1;
    });

    await cab.commentInput.fill('я'.repeat(1001));
    await cab.commentSubmit.click();
    await expect(page.locator('.form-error')).toHaveText('Максимум 1000 символов (сейчас 1001).');
    expect(postCount).toBe(0);
  });
});
