# AGENTS.md — Руководство для разработки и сопровождения проекта «Кабинет покупателя»

Документ описывает архитектуру, контракты, правила расчётов, дизайн-систему, тест-кейсы и сценарии проверки fullstack-прототипа кабинета покупателя (заявка № `853933`).

---

## 1. Назначение и границы проекта

**Цель:** предоставить покупателю B2B-заявки понятный веб-кабинет по прямой ссылке (без авторизации), где с первого экрана видны:
- статус обработки заявки и статус оплаты как **две независимые оси**;
- все 10 товарных позиций с явной связкой «позиция клиента → предложение поставщика + артикул»;
- прозрачное выделение необработанной 10-й позиции (`Тройник DN160/110 45°`, `4 шт.`) и объяснение, почему итог `131 786 ₽` предварительный;
- скачивание и предпросмотр реального PDF-счёта (`DEMO-853933`);
- реквизиты плательщика с пометкой об учебных данных;
- форма «Вопрос менеджеру» с привязкой к конкретной позиции или к заявке целиком;
- панель переключения 6 демонстрационных сценариев с изоляцией состояния по браузерной сессии.

**Осознанные ограничения прототипа:**
- один учебный заказ (`853933`) из `data/order.json` и `data/positions.csv`;
- статичный учебный PDF `data/invoice-demo.pdf` (`79 481` байт);
- на этапах `offer_ready` / `in_fulfillment` / `shipped` подбор 10-й позиции моделируется (`SIMULATED_TENTH_ITEM_MATCH`, `4 960 ₽`, итого `136 746 ₽`) с явной меткой «демо-подбор» в UI;
- авторизация намеренно отсутствует по условию задания.

---

## 2. Технологический стек

| Слой | Технологии |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite 6, чистый CSS (Custom Properties) |
| Шрифты | Самохостинговые `@fontsource/golos-text` и `@fontsource/ibm-plex-mono` (**0 внешних CDN-запросов**) |
| Backend | Node.js 24, Fastify 5, `@fastify/static`, TypeScript, Zod 3 |
| Хранилище | Встроенный `node:sqlite` (`DatabaseSync`, WAL, `FOREIGN KEY = ON`, транзакционный сид и сброс) |
| Автотесты | Vitest (`Fastify.inject` + юнит-тесты), Playwright (Chromium E2E + скриншоты) |
| Контейнеризация | Multi-stage `Dockerfile` (`node:24-slim`, `USER node`, `HEALTHCHECK`), `docker-compose.yml` |

---

## 3. Карта файлов репозитория

```text
.
├── shared/
│   └── types.ts                   # Общие TypeScript-контракты, formatRub(), pluralPositions()
├── server/
│   ├── index.ts                   # Точка входа HTTP-сервера (HOST/PORT/DB_PATH)
│   ├── app.ts                     # Fastify-приложение, REST API, кэш PDF, SPA-раздача и 404
│   ├── db.ts                      # SQLite-схема, транзакционный сид из data/order.json, сессии/комментарии/счётчик PDF
│   └── statusMachine.ts           # Конечный автомат 5×4, 6 демо-сценариев, проекция позиций, расчёт итогов в копейках
├── src/
│   ├── main.tsx                   # Монтирование React + импорт локальных шрифтов
│   ├── App.tsx                    # Контейнер состояния, runMutation, загрузка и координация секций
│   ├── api.ts                     # HTTP-клиент с X-Demo-Session и извлечением ошибок Zod (formErrors/fieldErrors)
│   ├── components/
│   │   ├── DemoBar.tsx            # Панель переключения 6 сценариев + кнопка сброса «Исходные 9/10»
│   │   ├── OrderHeader.tsx        # Шапка заявки, две оси статусов, переключатель оплаты, кнопка PDF, подсказка шага
│   │   ├── StageStepper.tsx       # Интерактивная шкала 5 этапов обработки
│   │   ├── PositionsTable.tsx     # Таблица (≥860px) и карточки (<860px), фильтры, поиск, 10-я позиция, итог
│   │   ├── SummarySidebar.tsx     # Финансовая сводка, сроки отгрузки, блок PDF, реквизиты, форма «Вопрос менеджеру»
│   │   └── Icons.tsx              # Минималистичные inline SVG-иконки
│   └── styles/main.css            # Дизайн-токены, сетка, адаптив 360–1920px, prefers-reduced-motion
├── data/
│   ├── order.json                 # Канонические учебные данные заявки № 853933
│   ├── positions.csv              # Табличный дубль 10 позиций (сверяется с order.json в unit-тесте)
│   └── invoice-demo.pdf           # Учебный PDF-счёт DEMO-853933 (79 481 байт)
├── tests/
│   ├── statusMachine.test.ts      # 8 unit-тестов (статусы, копейки, сверка CSV/JSON, formatRub, pluralPositions)
│   ├── db.test.ts                 # 3 unit-теста SQLite (файловая БД, сид, defaultStage, транзакционный reset)
│   ├── apiClient.test.ts          # 3 unit-теста клиентского src/api.ts (сессии, заголовки, разбор ошибок Zod)
│   ├── api.test.ts                # 18 API-тестов (Fastify.inject + :memory: SQLite, 200/201/400/404/409/422/429)
│   └── e2e/
│       ├── pages/CabinetPage.ts   # Page Object модели кабинета + снятие скриншотов (animations: 'disabled')
│       ├── 01-header.spec.ts      # 13 E2E-тестов (BC-HD-01..BC-HD-13)
│       ├── 02-statuses.spec.ts    # 25 E2E-тестов (BC-ST-01..BC-ST-25)
│       ├── 03-positions.spec.ts   # 23 E2E-теста  (BC-IT-01..BC-IT-23)
│       ├── 04-invoice.spec.ts     # 15 E2E-тестов (BC-IN-01..BC-IN-15)
│       ├── 05-comments.spec.ts    # 13 E2E-тестов (BC-CM-01..BC-CM-13)
│       ├── 06-api.spec.ts         # 17 E2E-тестов (BC-AP-01..BC-AP-17)
│       └── 07-ui-resilience.spec.ts # 11 E2E-тестов (BC-UI-01..BC-UI-11)
├── cases/BC/
│   ├── cases.json                 # Машиночитаемый реестр 117 тест-кейсов (7 сьютов)
│   ├── cases.md                   # Оформленная документация тест-кейсов со сводкой и скриншотами
│   ├── qase.csv                   # Экспорт для импорта в Qase (CSV)
│   ├── qase-api.json              # Экспорт для Qase API v1 (JSON)
│   └── shots/                     # 8 актуальных скриншотов эталонных состояний
├── Dockerfile                     # Multi-stage сборка (builder + runner под непривилегированным node)
├── docker-compose.yml             # Локальный/серверный запуск с volume для SQLite
└── README.md                      # Описание решения, стек, локальный запуск, production-архитектура
```

---

## 4. Инварианты и бизнес-правила (не нарушать)

1. **Деньги — только целые копейки.**
   - Все поля цен и сумм (`unitPriceKopecks`, `lineTotalKopecks`, `totalKopecks`) хранятся и складываются строго в целых копейках (`integer`).
   - Исходный предварительный итог по 9 позициям: `13178600` копеек (`131 786 ₽`).
   - Итог при 10/10 (с демо-подбором 10-й позиции `124000 × 4 = 496000`): `13674600` копеек (`136 746 ₽`).
   - Форматирование только через `formatRub(kopecks, forceKopecks?)` из `shared/types.ts` (неразрывные пробелы `\u00A0`).
2. **Необработанная позиция никогда не отображается как `0 ₽` и как ошибка.**
   - В `PositionsTable.tsx` для `status === 'pending'` выводятся бейдж/текст «Ожидает подбора», «Уточняется», «Не в итоге», «После подбора».
   - На этапе `received` (0/10) в `SummarySidebar` и `tfoot` выводится «Оценивается» / «Позиции ожидают оценки».
3. **Конечный автомат статусов (5 этапов × 4 статуса оплаты).**
   - `received`: `['not_invoiced']`
   - `matching`: `['unpaid', 'partially_paid']`
   - `offer_ready`: `['unpaid', 'partially_paid', 'paid']`
   - `in_fulfillment`: `['paid']`
   - `shipped`: `['paid']`
   - Противоречивые комбинации в `PATCH /api/orders/:number/demo-state` отклоняются с HTTP `422` и списком `allowedPaymentStatuses`.
   - Одновременная передача `scenario` вместе со `stage` или `paymentStatus` запрещена (HTTP `400`).
4. **Изоляция демо-сессий.**
   - Сессия передаётся заголовком `X-Demo-Session` (или query `?session=...` для прямых ссылок скачивания PDF), санитизируется регуляркой `[^a-zA-Z0-9_-]` до 64 символов.
   - Таблицы `demo_sessions`, `order_comments`, `invoice_downloads` изолированы по `(session_id, order_number)`.
   - `POST /api/orders/:number/reset` выполняется в SQLite-транзакции (`BEGIN`/`COMMIT`/`ROLLBACK`) и очищает состояние, комментарии и статистику скачиваний только для текущей сессии.
5. **PDF-счёт и маршрутизация.**
   - `GET /api/orders/:number/invoice` кэширует байты `data/invoice-demo.pdf` при старте `createApp`, отдаёт `Content-Type: application/pdf`, `Cache-Control: no-store`, `Content-Disposition: attachment` (или `inline` при `?inline=1`).
   - На этапе `received` прямой запрос `/invoice` возвращает HTTP `409 Conflict` и не увеличивает счётчик скачиваний.
   - `app.setNotFoundHandler` регистрируется всегда (вне зависимости от наличия `dist/`): `/api` и `/api/*` → `404 JSON`, валидные SPA-маршруты `/` и `/order/853933` (с любыми query-параметрами и хвостовыми `/`) → `200 index.html`, прочие пути → аккуратная `404 HTML`-страница.
6. **Валидация вопросов менеджеру.**
   - Длина `message` после `.trim()`: от `2` до `1000` символов (проверяется и на клиенте в `SummarySidebar.tsx`, и на сервере через Zod).
   - Лимит на одну демо-сессию: `30` сообщений (сверх лимита — HTTP `429`).
   - При ошибке отправки текст в `textarea` сохраняется, кнопка разблокируется.

---

## 5. Дизайн-система и доступность

- **Эстетика и композиция (Stripe Invoice / Mercury):** чистый двухколоночный лист — белая рабочая зона заявки и ведомости (`#FFFFFF`) слева и спокойная финансовая рельса (`#FAFAFA`, `border-left: 1px solid #EBEBEA`) справа, без вложенных карточек, без дублей статусов, без нравоучительных баннеров и дублирующихся кнопок PDF.
- **Типографика:** `Golos Text` для всего интерфейса и крупных сумм (`font-variant-numeric: tabular-nums`), `IBM Plex Mono` только для кодов (`DEMO-001`, ИНН, номер счёта). Главная кнопка — матовый угольный `#111110`.
- **Демо-переключатель:** компактная плавающая капсула внизу экрана, не ломающая верхнюю композицию продукта.
- **Композиция первого экрана:** на 1440×900 без прокрутки видны шапка заявки, пара строк статусов (Обработка / Оплата), 1-строчная шкала 5 этапов, первые 5 товарных позиций, итог `131 786 ₽` и главная кнопка PDF; на 390×844 — компактный CTA с суммой и кнопкой PDF на первом экране.
- **Типографика:** `Golos Text` для интерфейса и `IBM Plex Mono` (`font-variant-numeric: tabular-nums`) для номеров, артикулов, ИНН и сумм; в `.pending-price` и `.pending-total` сброшен `word-spacing: normal` для читаемости кириллицы.
- **Адаптивность:** проверено без горизонтального скролла (`scrollWidth === clientWidth`) на `360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`. На `< 860px` таблица перестраивается в карточки, поля ввода имеют `font-size >= 16px` (без автозума iOS Safari).
- **Motion:** `@media (prefers-reduced-motion: reduce)` отключает анимации, переходы и плавный скролл.

---

## 6. Команды разработки, проверки и деплоя

```bash
# Установка зависимостей
npm install

# Режим разработки (Vite :5173 + Fastify API :3001)
npm run dev

# Проверка типов (клиент + сервер)
npm run typecheck

# Сборка production (dist/ + dist-server/)
npm run build

# Запуск production-сервера (http://127.0.0.1:3001)
npm start

# Автотесты
npm test              # 32 unit + API теста (Vitest; работает без предварительного build)
npm run test:coverage # Замер v8-покрытия (98.36% строк, 100% функций)
npm run test:e2e      # 117 отдельных E2E-тестов 1-в-1 с тест-кейсами (Playwright Chromium, 4 воркера)
npm run test:all      # Полный конвейер: typecheck -> build -> Vitest -> Playwright E2E
```

### Продакшен-развёртывание
- Живой адрес: `https://cabinet.porcospinus.ru/`
- Репозиторий: `https://github.com/Allluminum/buyer-cabinet`
- Контейнер запускается на `127.0.0.1:29455 -> :3001` с постоянным Docker volume для `/app/state/cabinet.sqlite` и reverse-proxy Nginx с TLS (Let's Encrypt).
- В `Dockerfile` используется `npm ci --ignore-scripts`, чтобы избежать ошибки `esbuild ETXTBSY` на Linux overlayfs.

---

## 7. Тест-кейсы и покрытие автотестами

- **Реестр тест-кейсов:** `cases/BC/cases.json` → экспортирован в `cases/BC/cases.md`, `cases/BC/qase.csv`, `cases/BC/qase-api.json`.
- **Объём:** **117 тест-кейсов** в 7 сьютах:
  1. Шапка заявки и реквизиты (`BC-HD-*`)
  2. Статусы обработки и оплаты (`BC-ST-*`)
  3. Товарные позиции и фильтрация (`BC-IT-*`)
  4. Итог, сроки и PDF-счёт (`BC-IN-*`)
  5. Вопросы менеджеру (`BC-CM-*`)
  6. REST API и бэкенд (`BC-AP-*`)
  7. Адаптивность, вёрстка и отказоустойчивость (`BC-UI-*`)
- **Автотесты (149 тестов: 117 E2E + 32 unit/API):**
  - **Playwright E2E (`tests/e2e/01-header.spec.ts` … `07-ui-resilience.spec.ts`)** — **117 отдельных E2E-тестов** (строго 1 тест на 1 тест-кейс `BC-XX-NN`), запускаются параллельно на 4 воркерах с изолированными сессиями (~31 с);
  - **Vitest unit + API (`tests/*.test.ts`)** — **32 теста** (`statusMachine.test.ts` — 8, `db.test.ts` — 3, `apiClient.test.ts` — 3, `api.test.ts` — 18) с v8-покрытием **98.36% строк / 100% функций** (`shared/types.ts` и `server/statusMachine.ts` — 100%).

---

## 8. Чеклист перед любым коммитом / релизом

1. Все денежные изменения проверены в целых копейках; `npm run typecheck` — 0 ошибок.
2. `npm test` проходит даже при удалённом `dist/` (`rm -rf dist && npm test`).
3. `npm run test:coverage` и `npm run test:all` зелёные (Vitest 32/32 + Playwright E2E 117/117).
4. При добавлении/изменении поведения обновлены `cases/BC/cases.json` и переэкспортированы `cases.md`, `qase.csv`, `qase-api.json`.
5. Обновлён этот `AGENTS.md`, если изменились архитектура, контракты API или команды запуска.
