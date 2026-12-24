import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 1: Шапка заявки и реквизиты (BC-HD-01..BC-HD-13)', () => {
  test('BC-HD-01 — Отображение номера заявки и организации на первом экране (десктоп)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));

    const cab = new CabinetPage(page);
    await cab.open();

    await expect(cab.title).toContainText('Заявка №');
    await expect(cab.title).toContainText('853933');
    await expect(page.locator('.order-header')).toContainText('ООО Учебный покупатель');
    await expect(page.locator('.order-header')).toContainText('ИНН 0000000000');
    expect(errors).toEqual([]);
    await cab.shot('BC-HD-01-1');
  });

  test('BC-HD-02 — Отображение всех реквизитов плательщика в блоке «Реквизиты плательщика»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const payer = page.locator('#payer');
    await expect(payer).toContainText('ООО Учебный покупатель');
    await expect(payer).toContainText('0000000000 / 000000000');
    await expect(payer).toContainText('Учебный адрес, дом 0');
    await expect(payer).toContainText('buyer@example.com');
    await expect(payer).toContainText('Учебные');
    await expect(payer).toContainText('Вымышленные учебные реквизиты. Не для реальных платежей.');
  });

  test('BC-HD-03 — Кликабельная ссылка электронной почты плательщика (mailto)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const mailLink = page.locator('#payer').getByRole('link', { name: 'buyer@example.com' });
    await expect(mailLink).toHaveAttribute('href', 'mailto:buyer@example.com');
  });

  test('BC-HD-04 — Копирование ИНН и КПП по кнопке «Копировать»', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const cab = new CabinetPage(page);
    await cab.open();

    const copyBtn = page.locator('#payer .copy-btn');
    await copyBtn.click();
    await expect(copyBtn).toContainText('Скопировано');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBe('0000000000 / 000000000');
  });

  test('BC-HD-05 — Навигация в верхней панели ведёт к существующим секциям (десктоп > 680px)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    for (const [label, id] of [
      ['Позиции', '#positions'],
      ['Счёт и итог', '#invoice'],
      ['Реквизиты', '#payer'],
      ['Вопрос менеджеру', '#manager'],
    ]) {
      const link = page.locator('.topbar-nav').getByRole('link', { name: label });
      await expect(link).toHaveAttribute('href', id);
      await expect(page.locator(id)).toBeVisible();
    }
  });

  test('BC-HD-06 — Ссылка скачивания счёта доступна на первом экране в 1 клик (1440×900)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const dlLink = page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ });
    await expect(dlLink).toBeVisible();
    const box = await dlLink.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);
  });

  test('BC-HD-07 — Ссылка скачивания счёта доступна на первом экране в 1 клик (390×844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    const dlLink = page.locator('.order-header__actions').getByRole('link', { name: /Скачать предварительный счёт/ });
    await expect(dlLink).toBeVisible();
    const box = await dlLink.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  });

  test('BC-HD-08 — Корректные title, meta description и inline SVG favicon', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page).toHaveTitle('Заявка № 853933 — Кабинет покупателя');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /853933/);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /^data:image\/svg\+xml/);
  });

  test('BC-HD-09 — Дисклеймер об учебных данных в подвале страницы', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const footer = page.locator('.site-footer');
    await expect(footer).toContainText('Заявка № 853933');
    await expect(footer).toContainText('не предназначены для оплаты');
  });

  test('BC-HD-10 — Бренд и название раздела в верхней полосе', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const brand = page.locator('.brand');
    await expect(brand).toContainText('Гектор');
    await expect(brand).toContainText('Кабинет покупателя');
  });

  test('BC-HD-11 — На мобильном (360px) реквизит ИНН переносится чисто без висячей точки', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.order-header__sep')).toBeHidden();
    await expect(page.locator('.order-header')).toContainText('ООО Учебный покупатель');
    await expect(page.locator('.order-header')).toContainText('ИНН 0000000000');
  });

  test('BC-HD-12 — Отсутствие авторизации при открытии демо-страницы', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open('/');

    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
  });

  test('BC-HD-13 — Второй валидный веб-маршрут /order/853933 (вкл. trailing slash и query-параметры) открывает кабинет', async ({ page }) => {
    const cab = new CabinetPage(page);
    for (const url of ['/order/853933', '/order/853933/', '/order/853933?utm_source=review']) {
      await cab.open(url);
      await expect(cab.summaryAmount).toHaveText('131\u00A0786\u00A0₽');
    }
  });
});
