import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const SHOTS_DIR = path.join(process.cwd(), 'cases', 'BC', 'shots');

export class CabinetPage {
  readonly page: Page;
  readonly title: Locator;
  readonly demoTrigger: Locator;
  readonly demoBar: Locator;
  readonly positionsTableRows: Locator;
  readonly mobileItems: Locator;
  readonly searchInput: Locator;
  readonly summaryAmount: Locator;
  readonly commentInput: Locator;
  readonly commentSubmit: Locator;
  readonly commentItems: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.locator('#order-title');
    this.demoTrigger = page.locator('.demo-trigger');
    this.demoBar = page.locator('.demo-bar');
    this.positionsTableRows = page.locator('table.positions-table tbody tr.pos-row');
    this.mobileItems = page.locator('.mobile-items .mobile-item');
    this.searchInput = page.getByLabel('Поиск по товарным позициям');
    this.summaryAmount = page.locator('.summary-amount__value');
    this.commentInput = page.locator('#manager-question-input');
    this.commentSubmit = page.locator('.comment-form button[type="submit"]');
    this.commentItems = page.locator('.comments-list .comment-item');
  }

  async open(url = '/'): Promise<void> {
    await test.step(`Открыть ${url}`, async () => {
      await this.page.goto(url, { waitUntil: 'networkidle' });
      await expect(this.title).toContainText('Заявка №');
      await expect(this.title).toContainText('853933');
    });
  }

  async openDemoMenu(): Promise<void> {
    if (!(await this.demoBar.isVisible())) {
      await this.demoTrigger.click();
      await expect(this.demoBar).toBeVisible();
    }
  }

  async closeDemoMenu(): Promise<void> {
    if (await this.demoBar.isVisible()) {
      await this.page.keyboard.press('Escape');
      await expect(this.demoBar).toBeHidden();
    }
  }

  async selectScenario(shortLabel: string): Promise<void> {
    await test.step(`Выбрать демо-этап «${shortLabel}»`, async () => {
      await this.openDemoMenu();
      const btn = this.demoBar.getByRole('button', { name: shortLabel, exact: true });
      await btn.click();
      await expect(btn).toHaveClass(/demo-chip--active/);
      await this.closeDemoMenu();
    });
  }

  async selectPayment(label: string): Promise<void> {
    await test.step(`Выбрать статус оплаты «${label}»`, async () => {
      await this.openDemoMenu();
      const btn = this.demoBar.locator('.payment-switch').getByRole('button', { name: label });
      await btn.click();
      await expect(btn).toHaveClass(/payment-switch__btn--active/);
      await this.closeDemoMenu();
    });
  }

  async resetScenario(): Promise<void> {
    await test.step('Сбросить сценарий к исходным данным', async () => {
      await this.openDemoMenu();
      await this.demoBar.getByRole('button', { name: 'Сброс' }).click();
      await expect(this.demoBar.getByRole('button', { name: 'Подбор 9/10', exact: true })).toHaveClass(
        /demo-chip--active/,
      );
      await this.closeDemoMenu();
    });
  }

  async selectFilter(name: string): Promise<void> {
    await test.step(`Выбрать фильтр «${name}»`, async () => {
      await this.page.getByRole('tab', { name }).click();
    });
  }

  async shot(name: string, fullPage = false): Promise<void> {
    await this.page.screenshot({
      path: path.join(SHOTS_DIR, `${name}.png`),
      fullPage,
      animations: 'disabled',
    });
  }
}
