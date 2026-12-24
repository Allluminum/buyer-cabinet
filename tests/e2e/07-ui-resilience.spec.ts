import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 7: Адаптивность, вёрстка и отказоустойчивость (BC-UI-01..BC-UI-11)', () => {
  test('BC-UI-01 — Отсутствие горизонтальной прокрутки на всех 6 контрольных ширинах (360–1920px)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `Горизонтальный скролл на ширине ${width}`).toBe(0);
    }
  });

  test('BC-UI-02 — Размер основного шрифта >= 16px, поля ввода >= 16px на мобильном, шрифты локальные', async ({ page }) => {
    const fontRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('.woff')) fontRequests.push(req.url());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    expect(fontRequests.length).toBeGreaterThan(0);
    const mobMetrics = await page.evaluate(() => ({
      bodyFont: parseFloat(getComputedStyle(document.body).fontSize),
      searchFont: parseFloat(getComputedStyle(document.querySelector('input[type="search"]')!).fontSize),
      textareaFont: parseFloat(getComputedStyle(document.querySelector('#manager-question-input')!).fontSize),
    }));
    expect(mobMetrics.bodyFont).toBeGreaterThanOrEqual(16);
    expect(mobMetrics.searchFont).toBeGreaterThanOrEqual(16);
    expect(mobMetrics.textareaFont).toBeGreaterThanOrEqual(16);
  });

  test('BC-UI-03 — Нулевое число запросов к сторонним доменам (без CDN и Google Fonts)', async ({ page }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith('http://127.0.0.1:') && !u.startsWith('data:')) externalRequests.push(u);
    });

    const cab = new CabinetPage(page);
    await cab.open();
    expect(externalRequests).toEqual([]);
  });

  test('BC-UI-04 — Отсутствие ошибок консоли и pageerror при прохождении основного сценария', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));

    const cab = new CabinetPage(page);
    await cab.open();
    await cab.selectScenario('Готово 10/10');
    await cab.selectFilter('Подобраны 10');
    await cab.searchInput.fill('Тройник');
    await cab.resetScenario();

    expect(errors).toEqual([]);
  });

  test('BC-UI-05 — Планшетный брейкпоинт (768px и 1024px): корректная перестройка степпера и сайдбара', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(page.locator('.table-wrap')).toBeVisible();

    await page.setViewportSize({ width: 768, height: 900 });
    await expect(page.locator('.mobile-items')).toBeVisible();
  });

  test('BC-UI-06 — На ширине <= 680px скрывается верхняя навигация, но сохраняется полный доступ к функциям', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.topbar-nav')).toBeHidden();
    await expect(page.locator('#positions')).toBeVisible();
    await expect(page.locator('#invoice')).toBeVisible();
    await expect(page.locator('#payer')).toBeVisible();
    await expect(page.locator('#manager')).toBeVisible();
  });

  test('BC-UI-07 — Ошибка API 500 при загрузке показывает понятный баннер и кнопку «Повторить»', async ({ page }) => {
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
  });

  test('BC-UI-08 — Ошибка API 500 при переключении сценария не ломает интерфейс и показывает сообщение', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await page.route('**/api/orders/853933/demo-state', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Ошибка PATCH' }) }),
    );
    await page.locator('.demo-bar').getByRole('button', { name: 'Сборка', exact: true }).click();
    await expect(page.locator('.error-banner')).toContainText('Ошибка PATCH');
    await expect(page.locator('.summary-amount__value')).toHaveText('131\u00A0786\u00A0₽');
  });

  test('BC-UI-09 — Защита от двойного нажатия при отправке вопроса менеджеру', async ({ page }) => {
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

  test('BC-UI-10 — Режим prefers-reduced-motion: reduce отключает плавные переходы и прокрутку', async ({ page }) => {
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

  test('BC-UI-11 — В строке 10-й позиции текст «Не в итоге» не слипается, а иконка IconClock не сжимается', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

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

    await page.setViewportSize({ width: 390, height: 844 });
    const mobSvgW = await page.evaluate(
      () => document.querySelector('.mobile-item--pending .item-pair__pending svg')!.getBoundingClientRect().width,
    );
    expect(Math.round(mobSvgW)).toBe(14);
  });
});
