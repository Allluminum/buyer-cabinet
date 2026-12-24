import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { CabinetPage } from './pages/CabinetPage';

test.describe('Сьют 3: Товарные позиции и фильтрация (BC-IT-01..BC-IT-23)', () => {
  test('BC-IT-01 — В исходной таблице отображаются ровно 10 товарных позиций', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(cab.positionsTableRows).toHaveCount(10);
  });

  test('BC-IT-02 — Позиция 1: корректная связь «Заявка → Товар поставщика», артикул, кол-во, цена, сумма, срок', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const row1 = cab.positionsTableRows.nth(0);
    await expect(row1).toContainText('Труба НПВХ для наружной канализации SN4 Ду110, 3 м');
    await expect(row1).toContainText('Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм');
    await expect(row1).toContainText('DEMO-001');
    await expect(row1).toContainText('8');
    await expect(row1).toContainText('2\u00A0038\u00A0₽');
    await expect(row1).toContainText('16\u00A0304\u00A0₽');
    await expect(row1).toContainText('2-3 рабочих дня после оплаты');
  });

  test('BC-IT-03 — Позиция 2: длинное название поставщика читается целиком без обрезания', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const row2 = cab.positionsTableRows.nth(1);
    await expect(row2).toContainText('Труба НПВХ SN4 Ду110, 2 м');
    await expect(row2).toContainText('Труба ПВХ для наружной канализации DN110 SN4, 2000 мм');
    await expect(row2).toContainText('DEMO-002');
    await expect(row2).toContainText('32 шт.');
    await expect(row2).toContainText('28\u00A0960\u00A0₽');
    const overflow = await row2.evaluate((el) => el.scrollWidth > el.clientWidth + 2);
    expect(overflow).toBe(false);
  });

  test('BC-IT-04 — Позиции 3–7 (фитинги DN110): точные количества, цены, суммы и сроки 2–3 дня', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const expected = [
      ['DEMO-003', '12 шт.', '4\u00A0920\u00A0₽'],
      ['DEMO-004', '10 шт.', '4\u00A0550\u00A0₽'],
      ['DEMO-005', '6 шт.', '5\u00A0880\u00A0₽'],
      ['DEMO-006', '14 шт.', '3\u00A0710\u00A0₽'],
      ['DEMO-007', '8 шт.', '1\u00A0520\u00A0₽'],
    ];
    for (let i = 0; i < expected.length; i += 1) {
      const row = cab.positionsTableRows.nth(i + 2);
      await expect(row).toContainText(expected[i][0]);
      await expect(row).toContainText(expected[i][1]);
      await expect(row).toContainText(expected[i][2]);
      await expect(row).toContainText('2-3 рабочих дня после оплаты');
    }
  });

  test('BC-IT-05 — Позиции 8–9 (Труба DN160 и Клапан обратный): срок отгрузки 5–7 рабочих дней', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const row8 = cab.positionsTableRows.nth(7);
    const row9 = cab.positionsTableRows.nth(8);
    await expect(row8).toContainText('48\u00A0700\u00A0₽');
    await expect(row8).toContainText('5-7 рабочих дней после оплаты');
    await expect(row9).toContainText('17\u00A0242\u00A0₽');
    await expect(row9).toContainText('5-7 рабочих дней после оплаты');
  });

  test('BC-IT-06 — Позиция 10 (ожидает подбора): не выглядит как 0 ₽ или ошибка', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    const row10 = cab.positionsTableRows.nth(9);
    await expect(row10).toHaveClass(/pos-row--pending/);
    await expect(row10).toContainText('Тройник DN160/110 45°');
    await expect(row10).toContainText('Ожидает подбора у поставщиков — цена и срок уточняются');
    await expect(row10).toContainText('Уточняется');
    await expect(row10).toContainText('Не в итоге');
    await expect(row10).toContainText('После подбора');
    await expect(row10).not.toContainText('0\u00A0₽');
    await cab.shot('BC-IT-06-1');
  });

  test('BC-IT-07 — Поясняющий баннер над таблицей при наличии неоценённых позиций', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.pending-callout')).toBeVisible();
    await expect(page.locator('.pending-callout')).toContainText('1 позиция ещё в подборе');
  });

  test('BC-IT-08 — Баннер неоценённых позиций скрывается, когда все 10 позиций подобраны', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    await expect(page.locator('.pending-callout')).toHaveCount(0);
  });

  test('BC-IT-09 — Позиция 10 в сценарии «Готово 10/10» получает демо-подбор с прозрачной меткой', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Готово 10/10');
    const row10 = cab.positionsTableRows.nth(9);
    await expect(row10).not.toHaveClass(/pos-row--pending/);
    await expect(row10).toContainText('DEMO-010');
    await expect(row10).toContainText('демо-подбор');
    await expect(row10).toContainText('4\u00A0960\u00A0₽');
  });

  test('BC-IT-10 — На этапе «Принята» все 10 позиций показаны как «Ожидает подбора» без 0 ₽ и без баннера', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Принята');
    await expect(page.locator('.pending-callout')).toHaveCount(0);
    await expect(page.locator('tbody tr.pos-row--pending')).toHaveCount(10);
    await expect(page.locator('tbody')).not.toContainText('0\u00A0₽');
  });

  test('BC-IT-11 — Фильтр «Подобраны» оставляет только 9 подобранных позиций', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectFilter('Подобраны 9');
    await expect(cab.positionsTableRows).toHaveCount(9);
    await expect(page.locator('tbody tr.pos-row--pending')).toHaveCount(0);
  });

  test('BC-IT-12 — Фильтр «Ожидают» оставляет только 1 необработанную позицию', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectFilter('Ожидают 1');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Тройник DN160/110 45°');
  });

  test('BC-IT-13 — Фильтр «Все» восстанавливает отображение всех 10 позиций', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectFilter('Ожидают 1');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await cab.selectFilter('Все 10');
    await expect(cab.positionsTableRows).toHaveCount(10);
  });

  test('BC-IT-14 — Поиск по наименованию клиента (регистронезависимый и с пробелами по краям)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.searchInput.fill('  клапан  ');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Клапан обратный DN110');
  });

  test('BC-IT-15 — Поиск по наименованию поставщика («Sinikon»)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.searchInput.fill('Sinikon');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('DEMO-001');
  });

  test('BC-IT-16 — Поиск по артикулу поставщика («DEMO-008»)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.searchInput.fill('DEMO-008');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Труба DN160, 3 м');
  });

  test('BC-IT-17 — Поиск по точному номеру строки id (на этапе «Принята», без артикулов)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectScenario('Принята');
    await cab.searchInput.fill('9');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Клапан обратный DN110');
  });

  test('BC-IT-18 — Пустой результат поиска и сброс кнопкой «Показать все позиции»', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.searchInput.fill('абракадабра999');
    await expect(page.locator('.empty-state')).toContainText('По текущему фильтру позиций нет.');
    await page.getByRole('button', { name: 'Показать все позиции' }).click();
    await expect(cab.positionsTableRows).toHaveCount(10);
  });

  test('BC-IT-19 — Совместная работа фильтра «Ожидают» и поиска', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await cab.selectFilter('Ожидают 1');
    await cab.searchInput.fill('Sinikon');
    await expect(page.locator('.empty-state')).toContainText('По текущему фильтру позиций нет.');
    await cab.searchInput.fill('Тройник');
    await expect(cab.positionsTableRows).toHaveCount(1);
    await expect(cab.positionsTableRows.first()).toContainText('Тройник DN160/110 45°');
  });

  test('BC-IT-20 — Мобильное отображение позиций карточками без горизонтального скролла (390×844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('.table-wrap')).toBeHidden();
    await expect(cab.mobileItems).toHaveCount(10);
    await expect(cab.mobileItems.nth(9)).toContainText('Ожидает подбора');
    await expect(cab.mobileItems.nth(9)).toContainText('Менеджер подбирает товар у поставщиков');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
    await cab.shot('BC-IT-20-1', true);
  });

  test('BC-IT-21 — Тексты итоговой строки таблицы tfoot во всех 3 режимах оценки (received / matching / offer_ready)', async ({ page }) => {
    const cab = new CabinetPage(page);
    await cab.open();

    await expect(page.locator('tfoot')).toContainText('Предварительный итог по 9 оценённым позициям');

    await cab.selectScenario('Готово 10/10');
    await expect(page.locator('tfoot')).toContainText('Итого по всем 10 позициям');

    await cab.selectScenario('Принята');
    await expect(page.locator('tfoot')).toContainText('Позиции ожидают оценки');
  });

  test('BC-IT-22 — E2E сверка сумм строк таблицы с итогом 131 786 ₽ в копейках', async ({ request }) => {
    const resp = await request.get('/api/orders/853933', { headers: { 'x-demo-session': 'e2e-it22' } });
    const data = await resp.json();
    const matched = data.items.filter((i: { status: string }) => i.status === 'matched');
    expect(matched).toHaveLength(9);
    const sum = matched.reduce((acc: number, i: { quantity: number; unitPriceKopecks: number; lineTotalKopecks: number }) => {
      expect(i.lineTotalKopecks).toBe(i.quantity * i.unitPriceKopecks);
      return acc + i.lineTotalKopecks;
    }, 0);
    expect(sum).toBe(13178600);
    expect(data.totalKopecks).toBe(13178600);
  });

  test('BC-IT-23 — E2E сверка отображаемых 10 позиций с файлом data/positions.csv', async ({ page }) => {
    const csvLines = fs
      .readFileSync(path.join(process.cwd(), 'data', 'positions.csv'), 'utf-8')
      .trim()
      .split(/\r?\n/)
      .slice(1);
    expect(csvLines).toHaveLength(10);

    const cab = new CabinetPage(page);
    await cab.open();
    for (let i = 0; i < 10; i += 1) {
      const m = csvLines[i].match(/^\d+,("([^"]+)"|([^,]+))/);
      const clientName = m ? (m[2] ?? m[3]) : '';
      await expect(cab.positionsTableRows.nth(i)).toContainText(clientName);
    }
  });
});
