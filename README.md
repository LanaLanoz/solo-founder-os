# Solo Founder OS (MVP)

Операционная система для соло-основателя: бриф, 6 AI-агентов, артефакты, дашборд метрик.

## Стек

- **Next.js 15** (App Router, TypeScript)
- **Tailwind CSS + shadcn/ui**
- **Prisma** (SQLite локально, PostgreSQL в production)
- **NextAuth/Auth.js v5** (Credentials, JWT)
- **OpenAI-совместимый API + Vercel AI SDK** (стриминг; по умолчанию Ollama)

## Две конфигурации БД

Каноническая схема `prisma/schema.prisma` — **PostgreSQL** (production).
Для локальной разработки поддерживается **SQLite**: скрипт `scripts/prisma.mjs`
автоматически генерирует `prisma/schema.sqlite.prisma` по `DATABASE_URL`.

| `DATABASE_URL` | Режим | Команды |
|---|---|---|
| `file:./dev.db` | SQLite, локально | `npm run db:push` |
| `postgresql://...` | PostgreSQL | `npm run db:migrate`, `npm run db:deploy` |

> Важно: запускайте Prisma через npm-скрипты (`npm run db:*`), а не напрямую
> через `npx prisma`, иначе выбранная схема не применится.
> Миграции в `prisma/migrations` — только для PostgreSQL. Локальный SQLite
> синхронизируется через `db push`.
> На Windows перед `npm run db:push` / `npm run db:generate` остановите
> dev-сервер, чтобы он не держал файл Prisma Engine.

## Быстрый старт (SQLite, без установки БД)

### 1. Требования
- Node.js 20+
- npm

### 2. Установка
```powershell
npm install
Copy-Item .env.example .env
```

В `.env` для локального режима:
```env
DATABASE_URL="file:./dev.db"
AUTH_SECRET="сгенерируй-случайную-строку"
AUTH_URL="http://localhost:3000"
AUTH_TRUST_HOST=true
DEV_PASSWORDLESS=false
OPENAI_BASE_URL="http://localhost:11434/v1"
OPENAI_API_KEY="ollama"
OPENAI_MODEL="qwen3.5-9b:q4_k_m"
```

Сгенерировать `AUTH_SECRET`:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 3. Создать таблицы и запустить
```powershell
npm run db:push
npm run dev
```
Открой http://localhost:3000

> Если `.env` был создан уже после `npm install`, сначала выполните
> `npm run db:generate`, чтобы Prisma Client соответствовал выбранной БД.

## Быстрый старт (PostgreSQL локально)

Подойдёт Docker Desktop / Docker Engine:

```powershell
docker compose up -d
```

В `.env`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/solo_founder_os?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/solo_founder_os?schema=public"
```

Применить миграции:
```powershell
npm run db:deploy
npm run dev
```

## Переменные окружения

Минимально нужны:

```env
DATABASE_URL=...
DIRECT_URL=...            # только для PostgreSQL: прямая строка для миграций
AUTH_SECRET=...
AUTH_URL=http://localhost:3000
AUTH_TRUST_HOST=true
DEV_PASSWORDLESS=false
REGISTRATION_MODE=invite
REGISTRATION_INVITE_CODES=SOLO-2026
EMAIL_FROM="Solo Founder OS <noreply@example.com>"
RESEND_API_KEY=
OPENAI_API_KEY=...
OPENAI_BASE_URL=...
OPENAI_MODEL=...
```

`DEV_PASSWORDLESS=true` включает вход по email без пароля **только при
`NODE_ENV !== "production"`**. В production этот режим отключён всегда,
даже если переменная случайно осталась включённой.

Если аккаунт был создан в режиме без пароля, после отключения флага задайте
ему пароль:
```powershell
node scripts/set-password.mjs your@email.com
```
Скрипт сгенерирует случайный пароль и выведет его в консоль.

## Регистрация по приглашению

Открытую регистрацию можно ограничить через `REGISTRATION_MODE`:

| Значение | Поведение |
|---|---|
| `open` | регистрация свободная |
| `invite` | нужен действующий инвайт-код |
| `closed` | регистрация полностью закрыта |

Есть два источника кодов:

1. **Персональные коды из админки** (`/admin/invites`) — основной способ.
   У кода есть лимит использований и срок действия; видно, кто и когда
   зарегистрировался. Хранятся в БД (`InviteCode`/`InviteUsage`).
2. **Legacy-коды из `.env`** (`REGISTRATION_INVITE_CODES`) — только для
   bootstrap (первый администратор). Сравнение без учёта регистра, коды
   задаются через запятую:

   ```env
   REGISTRATION_MODE="invite"
   REGISTRATION_INVITE_CODES="SOLO-2026,beta-team-42"
   ```

На странице `/register` поле кода появляется автоматически, а параметр
`?invite=...` подставляет код в форму. API проверяет код повторно, поэтому
обойти форму нельзя.

Инвайт из админки списывается атомарно в транзакции: два одновременных
запроса не смогут превысить `maxUses`. Legacy-код в `InviteUsage` не пишется.

### Создание кода из консоли

Пока нет ни одного администратора, код можно создать скриптом:

```powershell
npm run invite:create                       # 1 использование, 30 дней
npm run invite:create -- "для Марии" 5 30   # заметка, лимит, срок в днях
```

## Администрирование

Роль хранится в `User.role` (`USER` | `ADMIN`). Проверка идёт по БД на
сервере (`getSessionUser` / `requireAdmin`), а не только по JWT.

- `/admin/invites` — создание, список и отзыв инвайт-кодов (только ADMIN);
- `/api/admin/invites` — тот же CRUD; не-админ получает `403`;
- ссылка «Админка» в шапке видна только администраторам.

Выдать или забрать роль:

```powershell
npm run user:role -- me@example.com ADMIN
npm run user:role -- me@example.com USER
```

Скрипт увеличивает `tokenVersion`, поэтому пользователю нужно войти заново —
так новая роль гарантированно попадёт в JWT.

## Безопасность

- **Rate limit** (in-memory, fixed window): вход — 5 попыток/15 мин на email;
  регистрация — 5/час на IP; запрос сброса — 5/15 мин на IP и 3/15 мин на
  email; сброс пароля — 10/час на IP; смена пароля — 10/час на пользователя;
  смена email — 5/час на пользователя. Для нескольких инстансов нужен
  внешний счётчик (Redis/Upstash).
- **Инвалидация сессий**: у `User` есть `tokenVersion`. При смене/сбросе
  пароля и подтверждении нового email версия увеличивается, и старые
  JWT-сессии перестают проходить проверку (`getSessionUser` сравнивает
  версию из токена с БД).

## Смена email и восстановление пароля

- `/forgot-password` — запрос ссылки на сброс пароля.
- `/reset-password?token=...` — установка нового пароля (ссылка живёт 1 час).
- `/profile` → «Смена email» — запрос подтверждения нового адреса
  (требуется текущий пароль; ссылка живёт 1 час).
- `/confirm-email?token=...` — подтверждение нового email.

Токены одноразовые, в БД хранится только SHA-256-хеш. Ссылка на смену email
отправляется на **новый** адрес — так проверяется, что он существует.

### Отправка писем

По умолчанию почтовый провайдер не настроен: письма не уходят, а ссылки
печатаются в консоль сервера и показываются прямо в интерфейсе (dev-режим).
Это позволяет полностью тестировать сценарии локально.

Для реальной отправки задайте Resend:

```env
EMAIL_FROM="Solo Founder OS <noreply@your-domain.com>"
RESEND_API_KEY="re_..."
```

`EMAIL_FROM` должен быть на домене, верифицированном в Resend. В production
без `RESEND_API_KEY` письма не отправляются — ссылки в UI не показываются.

## Деплой на Vercel

1. Залей репозиторий в GitHub/GitLab/Bitbucket.
2. Импортируй проект в [Vercel](https://vercel.com/new).
3. В **Environment Variables** добавь:
   - `DATABASE_URL` — pooled-строка Neon/Supabase
   - `DIRECT_URL` — прямая строка БД
   - `AUTH_SECRET` — случайная строка (`openssl rand -base64 32`)
   - `AUTH_URL` — `https://your-app.vercel.app`
   - `AUTH_TRUST_HOST=true`
   - `DEV_PASSWORDLESS=false`
   - `OPENAI_API_KEY` — ключ провайдера
   - `OPENAI_BASE_URL` — при необходимости (Ollama/Groq/OpenAI)
4. `vercel.json` использует `npm run build:vercel`: сборка сама применяет
   миграции (`prisma migrate deploy`) и затем собирает Next.js.

Если миграции нужно применять вручную:
```powershell
# локально, с production DATABASE_URL/DIRECT_URL в .env
npm run db:deploy
```

### Neon
1. Создай проект на https://neon.tech
2. Возьми **pooled** строку для `DATABASE_URL` и **direct** для `DIRECT_URL`.

### Supabase
1. Создай проект на https://supabase.com
2. `DATABASE_URL` — pooler (6543, `?pgbouncer=true`),
   `DIRECT_URL` — прямой (5432).

## Несколько пользователей и личный кабинет

Приложение рассчитано на многопользовательский режим:

- каждый регистрируется на `/register` и входит на `/login` по email и паролю;
- сессия хранится в JWT-cookie, данные в БД привязаны к `userId`;
- брифы, чаты, артефакты и метрики одного пользователя недоступны другим;
- в шапке показывается имя пользователя со ссылкой на `/profile`.

В личном кабинете `/profile` можно:

- посмотреть email и дату регистрации;
- увидеть статистику (заполнен ли бриф, число чатов/артефактов/метрик);
- изменить имя;
- сменить или задать пароль (текущий пароль обязателен, если он уже установлен);
- выйти из аккаунта.

> Если нужно запретить открытую регистрацию, переведите `REGISTRATION_MODE`
> в `invite` (по умолчанию) или `closed`, а коды создавайте в `/admin/invites`.

## Маршруты

- `/` — серверный редирект: нет сессии → `/login`, нет брифа → `/onboarding`, иначе → `/dashboard`
- `/register` — регистрация (по коду приглашения, если включено)
- `/login` — вход
- `/forgot-password` — запрос сброса пароля
- `/reset-password` — установка нового пароля по ссылке
- `/confirm-email` — подтверждение нового email
- `/profile` — личный кабинет (данные аккаунта, имя, email, пароль)
- `/admin/invites` — инвайт-коды (только ADMIN)
- `/onboarding` — бриф основателя (7 ключевых вопросов)
- `/dashboard` — метрики + агенты
- `/agents/[id]` — чат с агентом (`cfo|cpo|cmo|cto|coo|risk`)
- `/artifacts` — Рабочий стол (сохранённые артефакты)

Middleware (`middleware.ts`) защищает `/`, `/dashboard`, `/agents/*`,
`/artifacts`, `/onboarding`, `/profile`, `/admin/*` и редиректит
неавторизованных на `/login?next=...`. Роль ADMIN дополнительно проверяется
на сервере в самой админ-странице и в API-роутах.

## Скрипты

```powershell
npm run dev          # dev-сервер
npm run build        # prisma generate + next build
npm run build:vercel # generate + migrate deploy + next build (production)
npm run start        # прод-запуск
npm run db:generate  # сгенерировать Prisma Client под текущую БД
npm run db:push      # синхронизировать схему (SQLite / dev) + generate
npm run db:migrate   # создать миграцию (только PostgreSQL, dev)
npm run db:deploy    # применить миграции (только PostgreSQL) + generate
npm run db:studio    # Prisma Studio

# задать пароль существующему пользователю (полезно после отключения dev-входа)
node scripts/set-password.mjs admin@local.dev
node scripts/set-password.mjs admin@local.dev "новый-пароль"

# выдать/забрать роль администратора
npm run user:role -- me@example.com ADMIN

# создать инвайт-код из консоли (заметка, лимит, срок в днях)
npm run invite:create -- "для Марии" 5 30
```

CI (`.github/workflows/ci.yml`) проверяет обе конфигурации:
- PostgreSQL: миграции + `tsc --noEmit` + `next build`
- SQLite: `db push` + `tsc --noEmit` + `next build`

## Ограничения MVP

- Auth: Credentials (email+пароль), JWT-сессия. OAuth-провайдеры не подключены.
- Rate limit и счётчики хранятся в памяти процесса — для нескольких
  инстансов нужен Redis/Upstash.
- Нет rate limiting для AI-эндпоинта.
- Артефакты: создание, список, просмотр, удаление (без редактирования).
- Метрики: добавление и история (без редактирования/удаления).
- Один экземпляр приложения; файлы и папки артефактов хранятся в БД.

## Соседний проект `cylinders`

В соседней папке `../cylinders/` лежит независимый дашборд «Цилиндры ·
Контроль прохождения» (Node.js + общий JSON-файл, без сборки). Он не входит
в Solo Founder OS и не деплоится вместе с ним. Его данные и бэкапы находятся
в `../cylinders/data/` и исключены из git.
