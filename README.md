# ТРВП-013 — Демо-приложение «Троллейбусная маршрутная сеть»

Клиент-серверное приложение для домашнего задания по курсу **«Технологии разработки веб-приложений»** (вариант **ТРВП-013**).

## Стек
- **Клиент:** HTML, CSS, JavaScript (без тяжёлых фреймворков) + интерактивная SVG-схема сети
- **Сервер:** Node.js + Express (REST-like API)
- **База данных:** MySQL (`mysql2/promise`, готовые `database/schema.sql` и `database/seed.sql` для **MySQL Workbench**) и режим `json` (`data/db.json`) для быстрого демо без настройки MySQL

## Структура проекта
```text
trvp-013-demo/
├── database/
│   ├── schema.sql      # Создание БД и таблиц (для MySQL Workbench)
│   └── seed.sql        # Справочник остановок, связи и демо-маршруты
├── public/
│   ├── index.html      # Интерфейс личного кабинета
│   ├── styles.css      # Стили
│   └── app.js          # Логика клиента, REST-запросы, SVG-карта
├── server/
│   ├── db.js           # Адаптер хранилища (MySQL / JSON)
│   ├── seedData.js     # Начальные данные (синхронны с seed.sql)
│   ├── server.js       # Express-сервер и REST-like API
│   └── validator.js    # Проверка связности и дубликатов (включая кольцевые маршруты)
├── .env.example        # Пример настроек окружения
└── package.json
```

## Что нужно для запуска

> При проверке на компьютере найден **MySQL** (`/usr/local/mysql/bin/mysql`), но не найден **Node.js / npm**.

1. Установите **Node.js LTS** (через официальный сайт https://nodejs.org или Homebrew):
   ```bash
   brew install node
   ```
2. Откройте папку `trvp-013-demo` в **VS Code** и в терминале выполните:
   ```bash
   npm install
   ```

### Вариант A — быстрый запуск демо (без настройки MySQL)
```bash
npm run start:json
```
Откройте в браузере: `http://localhost:3000`

### Вариант B — запуск с MySQL (через MySQL Workbench)
1. В **MySQL Workbench** подключитесь к своему локальному серверу MySQL.
2. Откройте и выполните файл `database/schema.sql`.
3. Откройте и выполните файл `database/seed.sql`.
4. Скопируйте `.env.example` в `.env` и заполните параметры подключения:
   ```env
   DB_MODE=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=ВАШ_ПАРОЛЬ
   DB_NAME=trvp_013
   ```
5. Запустите сервер:
   ```bash
   npm run start:mysql
   ```
6. Откройте в браузере: `http://localhost:3000`

## Основные REST-like API эндпоинты
| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/health` | Проверка сервера и текущего режима БД |
| `GET` | `/api/catalog` | Справочник остановок и списки смежности |
| `GET` | `/api/routes` | Список всех маршрутов с остановками |
| `POST` | `/api/routes` | Создать маршрут (`{ number }`) |
| `PUT` | `/api/routes/:routeId` | Изменить номер маршрута (`{ number }`) |
| `DELETE` | `/api/routes/:routeId` | Удалить маршрут |
| `POST` | `/api/routes/:routeId/stops` | Добавить остановку (`{ stopCode, position? }`) |
| `PUT` | `/api/routes/:routeId/stops/:stopInstanceId` | Изменить остановку (`{ stopCode }`) |
| `POST` | `/api/routes/:routeId/stops/:stopInstanceId/move` | Переместить остановку внутри маршрута (`{ targetPosition }`) |
| `DELETE` | `/api/routes/:routeId/stops/:stopInstanceId` | Удалить остановку из маршрута |
| `POST` | `/api/stops/:stopInstanceId/transfer` | Перенести остановку в другой маршрут (`{ targetRouteId, targetPosition? }`) |


