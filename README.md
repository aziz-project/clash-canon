# CLASH//CANON

Сайт на русском языке для сравнения двух персонажей по загруженным изображениям. ИИ распознаёт бойцов, выполняет веб-поиск, сравнивает канонные версии и возвращает характеристики, победителя, короткий вердикт и ссылки на источники.

## Что внутри

- React + Vite — адаптивный анимированный интерфейс.
- Node.js + Express — серверный API; ключ ИИ не попадает в браузер.
- Google Gemini Vision + открытые API Wikipedia и Fandom с полными текстами статей.
- Проверка результата: ответ без фактического веб-поиска отклоняется.
- Проверка файлов: JPG, PNG, WEBP, до 6 МБ каждый.
- Ограничение: 10 анализов с одного IP за 10 минут.
- В production Express отдаёт фронтенд, поэтому нужен только один хостинг.

> Характеристики являются относительной оценкой внутри выбранной пары. Официального объективного исхода у битв персонажей разных вселенных нет: сервис показывает аргументированный сценарий и источники, а не абсолютный факт.

## Бесплатный режим Gemini

По умолчанию используется `gemini-3.5-flash-lite`: входной текст и изображения бесплатны в пределах квоты. Исследование выполняется через открытые API Wikipedia и Fandom и не требует второго ключа. Банковская карта не нужна. Актуальные условия Gemini: [цены](https://ai.google.dev/gemini-api/docs/pricing) и [лимиты](https://ai.google.dev/gemini-api/docs/rate-limits).

Сервер находит профили персонажей и страницы способностей, читает их содержимое и передаёт Gemini как доказательный материал. Это не безлимитный сервис: Gemini и энциклопедии могут временно ограничивать запросы с одного IP.

На бесплатном тарифе Google может использовать отправленные данные для улучшения продуктов. Не загружайте личные или конфиденциальные изображения.

## 1. Локальный запуск

Требуется Node.js 20 или новее.

```bash
npm install
cp .env.example .env
```

Создайте бесплатный ключ в [Google AI Studio](https://aistudio.google.com/api-keys) и впишите его в `.env`:

```env
GEMINI_API_KEY=ваш_бесплатный_ключ
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=3001
```

Запуск в режиме разработки:

```bash
npm run dev
```

Откройте **http://localhost:5173**. Vite перенаправляет `/api` на backend с портом 3001.

Production-режим:

```bash
npm run build
npm start
```

Откройте **http://localhost:3001**.

## 2. Как опубликовать сайт через Render

Один бесплатный Web Service запускает сайт и API.

### Шаг 1. Создайте репозиторий GitHub

Создайте пустой репозиторий на [github.com/new](https://github.com/new), например `clash-canon`. Затем выполните в папке проекта, заменив `ВАШ_ЛОГИН`:

```bash
git init
git add .
git commit -m "Initial CLASH CANON release"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/clash-canon.git
git push -u origin main
```

Файл `.env` уже добавлен в `.gitignore` и **не должен попадать на GitHub**.

### Шаг 2. Подключите репозиторий к Render

1. Зарегистрируйтесь на [render.com](https://render.com/) через GitHub.
2. Нажмите **New → Blueprint** и выберите репозиторий `clash-canon`.
3. Render прочитает готовый `render.yaml`.
4. В секретной переменной `GEMINI_API_KEY` вставьте ключ Gemini.
5. Нажмите **Apply / Deploy** и дождитесь **Live**.
6. Откройте адрес вида `https://clash-canon.onrender.com`.

Если Blueprint недоступен, выберите **New → Web Service** и укажите:

| Настройка | Значение |
|---|---|
| Runtime | Node |
| Build Command | `npm ci && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Environment Variable | `GEMINI_API_KEY=ваш_ключ` |
| Environment Variable | `GEMINI_MODEL=gemini-3.5-flash-lite` |
| Environment Variable | `NODE_VERSION=22.14.0` |

### Шаг 3. Обновление сайта

```bash
git add .
git commit -m "Update site"
git push
```

Render автоматически опубликует новую версию.

### Важно перед публикацией

- Бесплатный Render может «засыпать» без посетителей; первый запрос после простоя выполняется дольше.
- Бесплатные квоты Gemini ограничены по числу запросов в минуту и день. Они не гарантируют безлимитную работу при большом числе посетителей.
- Не переносите `GEMINI_API_KEY` в `src/`, HTML или другие frontend-файлы. Он хранится только в Environment Variables хостинга.
- Для публичного запуска добавьте правила использования, политику конфиденциальности и предупреждение о передаче изображений в Google Gemini. Приложение не сохраняет их на диск.

## 3. Ошибки и лимиты

- **401 / 403 / API key not valid:** проверьте ключ и проект AI Studio.
- **404 / модель недоступна:** проверьте название модели и её доступность в AI Studio.
- **429:** исчерпана минутная или дневная бесплатная квота Gemini. Дневные лимиты обычно обновляются в полночь по тихоокеанскому времени.
- **SEARCH_UNAVAILABLE:** Wikipedia и Fandom временно недоступны или ограничили запросы с этого IP. Повторите попытку позже.
- **SEARCH_NOT_USED:** поиск не вернул источников, поэтому сервер отклонил неподтверждённый результат.
- После изменения `.env` перезапустите сервер.

## 4. Проверки

```bash
npm test
npm run build
```

Health check backend:

```bash
curl http://localhost:3001/api/health
```

Ответ `{"ok":true,"aiConfigured":true}` означает, что сервер запущен и ключ найден. Это не заменяет тестовый анализ двух изображений.

## Структура

```text
src/                  React-интерфейс и стили
server/index.js       Express API, загрузка файлов, production static
server/battle.js      Gemini Vision, сравнение и проверка результата
server/research.js     Wikipedia и Fandom, извлечение текста
server/battle.test.js Модульные тесты
render.yaml           Конфигурация публичного деплоя
.env.example          Пример серверных переменных окружения
```
