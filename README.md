# StartupHub

Багатомовна вебплатформа для публікації стартап-ідей, пошуку інвесторів і покупців та спілкування між користувачами.

**Стек:** React 19 + Vite, React Router, i18next, PWA (vite-plugin-pwa / Workbox), Socket.IO, Web Push · Node.js + Express 5 · MongoDB + Mongoose · JWT + bcrypt

## Запуск

Потрібно: Node.js 20+ і запущений MongoDB (`mongodb://127.0.0.1:27017`).

1. Backend:

   ```powershell
   cd server
   npm install
   npm run seed   # необов'язково: демо-користувачі та ідеї
   npm start      # http://localhost:5000
   ```

   Налаштування — у `server/.env` (зразок: `server/.env.example`).

2. Frontend (в окремому терміналі):

   ```powershell
   cd client/client
   npm install
   npm run dev    # http://localhost:5173
   ```

3. Мобільний застосунок (PWA) — production-збірка з service worker:

   ```powershell
   cd client/client
   npm run mobile   # збірка + сервер http://localhost:4173 (і за IP комп'ютера в локальній мережі)
   ```

   Детальніше — у розділі [Мобільна версія (PWA)](#мобільна-версія-pwa).

4. Тести API (використовують окрему базу `startuphub_test`):

   ```powershell
   cd server
   npm test
   ```

### Демо-акаунти (після `npm run seed`)

| Email | Роль | Пароль |
|---|---|---|
| olena@demo.com | автор ідей | demo123 |
| marek@demo.com | інвестор | demo123 |
| john@demo.com | автор і інвестор | demo123 |
| admin@demo.com | **адміністратор** | demo123 |

### Адміністратор

Стати адміном через реєстрацію неможливо. Права видаються скриптом (користувач має бути вже зареєстрований):

```powershell
cd server
npm run make-admin -- email@example.com            # видати права адміна
npm run make-admin -- email@example.com --remove   # забрати
```

Після цього в меню з'являється пункт **🛡️ Адмін** (сторінка `/admin`) — потрібно перезайти в акаунт.

## Функціональність

1. **Список ідей** — пошук за назвою/описом, фільтр за категорією, сортування (нові / популярні).
2. **Сторінка ідеї** — повний опис, автор, ціна, лічильники та список зацікавлених користувачів.
3. **Реєстрація та вхід** — паролі зберігаються як bcrypt-хеш, сесія через JWT (7 днів). Старі акаунти з відкритим паролем автоматично перехешовуються при вході.
4. **Профіль** — інформація про користувача, його ідеї, ідеї, якими він цікавиться; редагування імені, опису, ролі та мови.
5. **Зацікавленість** — кнопки «Зацікавлений в інвестуванні» та «Хочу придбати ідею» (перемикачі), підрахунок кількості.
6. **Чат у реальному часі** (Socket.IO) — повідомлення приходять миттєво, індикатор «друкує…», статус «в мережі / не в мережі», лічильник непрочитаних у меню. Якщо WebSocket-з'єднання немає — запасний режим з періодичним оновленням.
7. **Багатомовність** — українська, польська, англійська (react-i18next); мова зберігається в профілі.
8. **Адаптивний дизайн і PWA** — мобільний інтерфейс з нижньою панеллю вкладок, встановлення на телефон як застосунок, робота без інтернету (див. [Мобільна версія](#мобільна-версія-pwa)).
9. **Тестування** — 41 інтеграційний тест: REST API (`server/tests/api.test.js`) і Socket.IO (`server/tests/realtime.test.js`).
10. **Права доступу** — редагувати та видаляти ідею може лише її автор (або адмін); читати діалог — лише його учасники.
11. **Адмін-панель** (`/admin`):
    - *Огляд* — статистика: користувачі, ідеї (і нові за тиждень), інтерес інвесторів і покупців, діалоги, повідомлення, адміни, заблоковані, діаграма ідей за категоріями;
    - *Користувачі* — пошук, блокування / розблокування, видача та зняття прав адміна, видалення користувача разом з його ідеями та чатами;
    - *Ідеї* — пошук, редагування та видалення будь-якої ідеї (модерація).

    Заблокований користувач не може увійти, а його старий токен перестає діяти. Адмін не може заблокувати чи видалити сам себе.
12. **Сповіщення** — дзвіночок 🔔 у меню: «хтось хоче інвестувати / придбати вашу ідею», нові повідомлення (з одного діалогу збираються в одне сповіщення). Приходять миттєво, зі спливаючою підказкою.
13. **Push-сповіщення** (Web Push) — системні сповіщення на телефоні чи комп'ютері, навіть коли застосунок закритий. Вмикаються кнопкою в списку сповіщень; при виході з акаунта підписка цього пристрою видаляється.

## Мобільна версія (PWA)

StartupHub — це Progressive Web App: його можна встановити на телефон (Android, iPhone) або комп'ютер як окремий застосунок, без магазинів застосунків.

- **Маніфест** (`vite.config.js` → `manifest.webmanifest`): назва, іконки (звичайні та maskable для Android), колір теми, повноекранний режим `standalone`, стартова сторінка `/ideas`, ярлики «Ідеї», «Повідомлення», «Додати ідею» (довге натискання на іконку).
- **Service worker** (vite-plugin-pwa + Workbox): кешує інтерфейс — застосунок відкривається миттєво і без інтернету; публічні дані API (ідеї, профілі, статистика) кешуються за стратегією *NetworkFirst*, тож без мережі видно останні завантажені ідеї. Оновлення встановлюються автоматично.
- **Мобільний інтерфейс**: нижня панель вкладок (Ідеї · Додати · Повідомлення з лічильником · Профіль), врахування «чубчика» та жестової панелі (`safe-area-inset`), великі області натискання, без автозбільшення полів на iOS, чат на весь екран.
- **Банер «Встановіть StartupHub»**: на Android/Chrome відкриває системне вікно встановлення, на iPhone підказує «Поділитися → На початковий екран».
- **Офлайн-банер**: повідомляє, що немає інтернету і показано збережені дані.

### Як відкрити на телефоні

1. Телефон і комп'ютер — в одній Wi-Fi мережі; запущені backend і `npm run mobile` (або `npm run dev`).
2. Дізнайтеся IP комп'ютера (`ipconfig` → IPv4, напр. `192.168.0.105`) і відкрийте на телефоні `http://192.168.0.105:4173`. Якщо не відкривається — дозвольте Node.js у брандмауері Windows для приватних мереж.
3. Встановлювати PWA браузери дозволяють лише через **HTTPS** (або localhost). Для локальної демонстрації в Chrome на Android відкрийте `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, впишіть `http://192.168.0.105:4173`, увімкніть і перезапустіть Chrome. Після цього з'явиться банер «Встановити» (або меню ⋮ → «Встановити застосунок»).
4. Після розгортання на хостинг з HTTPS (Vercel, Netlify, Render тощо) додаткові налаштування не потрібні.

Клієнт надсилає запити на `/api` того ж сайту, а Vite проксує їх на backend (`localhost:5000`), тому все працює з будь-якої адреси. Для окремо розміщеного backend задайте `VITE_API_URL`.

## Чат у реальному часі та сповіщення

- **Socket.IO** працює на тому ж порту, що й API (`server/services/realtime.js`). Підключення автентифікується тим самим JWT; кожен користувач потрапляє у власну «кімнату» `user:<id>`, тож події отримують лише адресати.
- Події сервера: `message:new`, `conversation:read`, `typing`, `presence` / `presence:list`, `notification:new`, `notification:read`. Клієнт надсилає лише `typing` (сервер перевіряє, що відправник — учасник діалогу).
- **Сповіщення** (`server/services/notifications.js`) зберігаються в колекції `notifications`, одразу надсилаються через сокет, а якщо користувач не в мережі — push-сповіщенням.
- **Web Push**: ключі VAPID у `server/.env` (`npm run vapid` генерує нову пару). Service worker обробляє push у `client/client/public/push-sw.js`. Push працює лише на HTTPS або localhost — тобто після публікації або через тунель (`npm run tunnel`).

## Публікація в інтернеті (Render + MongoDB Atlas)

У production сервер віддає і API, і Socket.IO, і зібраний фронтенд — тому достатньо **одного безкоштовного сервісу** з HTTPS-адресою, де PWA і push працюють без жодних налаштувань.

1. **База даних** — створіть безкоштовний кластер M0 у [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), користувача БД і в *Network Access* дозвольте `0.0.0.0/0`. Скопіюйте рядок підключення `mongodb+srv://…/startuphub`.
2. **Код** — завантажте проєкт у репозиторій GitHub (файл `.env` у репозиторій не потрапляє).
3. **Сервіс** — у [Render](https://render.com): *New → Blueprint* → виберіть репозиторій. Render прочитає `render.yaml` і попросить значення:
   - `MONGO_URI` — рядок з Atlas;
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` — з `npm run vapid` (у папці `server`);
   - `JWT_SECRET` згенерується автоматично.
4. Після збірки сайт буде доступний за адресою `https://startuphub-….onrender.com`. Демо-дані: у Render → *Shell* виконайте `cd server && npm run seed`.

Перевірити production-режим локально: `cd client/client && npm run build`, потім `cd server` і `$env:NODE_ENV="production"; npm start` → http://localhost:5000.

> На безкоштовному тарифі Render сервіс «засинає» після 15 хв без запитів, і перше відкриття займає ~30–50 с.

## Архітектура

```
DiplomaProject/
├── server/                  REST API
│   ├── index.js             запуск сервера
│   ├── app.js               налаштування Express, маршрути, обробка помилок
│   ├── db.js                підключення до MongoDB + міграція старих даних
│   ├── seed.js              демо-дані
│   ├── make-admin.js        видача прав адміністратора
│   ├── middleware/          auth.js (JWT, requireAdmin), validateId.js
│   ├── models/              User, Idea, Conversation, Message, Notification
│   ├── routes/              auth, ideas, users, conversations, admin, notifications, push
│   ├── services/            realtime.js (Socket.IO), notifications.js, push.js (Web Push)
│   └── tests/               інтеграційні тести (node:test + supertest + socket.io-client)
└── client/client/           SPA на React
    └── src/
        ├── api.js           axios-клієнт з JWT
        ├── context/         AuthContext (поточний користувач), SocketContext (Socket.IO)
        ├── push.js          підписка на Web Push
        ├── i18n/            uk.json, pl.json, en.json
        ├── components/      Navbar, TabBar, NotificationBell, InstallPrompt, OfflineBanner,
        │                    IdeaCard, IdeaForm, ProtectedRoute, AdminRoute, Loader
        └── pages/           Landing, Login, Register, Ideas, IdeaDetails,
                             CreateIdea, EditIdea, Profile, Messages, Admin, NotFound
```

## Структура бази даних

| Колекція | Поля |
|---|---|
| **users** | name, email (унікальний), password (bcrypt), bio, role (founder / investor / both), language (uk / pl / en), isAdmin, blocked, pushSubscriptions[] { endpoint, keys }, createdAt |
| **ideas** | title, description, category, price, owner → users, author (email), interests[] { user → users, type: invest / buy, createdAt }, createdAt, updatedAt |
| **conversations** | participants[] → users, idea → ideas, lastMessage, lastMessageAt |
| **messages** | conversation → conversations, sender → users, text, readBy[] → users, createdAt |
| **notifications** | user → users, type (interest_invest / interest_buy / message), actor → users, idea → ideas, conversation → conversations, text, count, read, createdAt, updatedAt |

## REST API

Префікс: `/api`. 🔒 — потрібен заголовок `Authorization: Bearer <token>`.

| Метод | Маршрут | Опис |
|---|---|---|
| POST | /auth/register | реєстрація → `{ token, user }` |
| POST | /auth/login | вхід → `{ token, user }` |
| GET 🔒 | /auth/me | поточний користувач |
| GET | /ideas?search=&category=&sort= | список ідей |
| GET | /ideas/:id | ідея + зацікавлені користувачі |
| POST 🔒 | /ideas | створити ідею |
| PUT 🔒 | /ideas/:id | редагувати (лише автор) |
| DELETE 🔒 | /ideas/:id | видалити (лише автор) |
| POST 🔒 | /ideas/:id/interest | `{ type: "invest" \| "buy" }` — додати / прибрати інтерес |
| GET | /users/:id | профіль та ідеї користувача |
| PUT 🔒 | /users/me | редагувати профіль |
| GET 🔒 | /users/me/interests | ідеї, якими цікавиться користувач |
| GET 🔒 | /conversations | список діалогів |
| GET 🔒 | /conversations/unread | кількість непрочитаних |
| POST 🔒 | /conversations | `{ userId, ideaId? }` — знайти або створити діалог |
| GET 🔒 | /conversations/:id | повідомлення діалогу |
| POST 🔒 | /conversations/:id/messages | надіслати повідомлення (+ подія Socket.IO і сповіщення) |
| POST 🔒 | /conversations/:id/read | позначити діалог прочитаним |
| GET 🔒 | /notifications | останні 50 сповіщень + кількість непрочитаних |
| POST 🔒 | /notifications/read-all | позначити всі прочитаними |
| POST 🔒 | /notifications/:id/read | позначити одне прочитаним |
| GET | /push/key | публічний VAPID-ключ |
| POST 🔒 | /push/subscribe | `{ subscription }` — увімкнути push на пристрої |
| POST 🔒 | /push/unsubscribe | `{ endpoint }` — вимкнути push на пристрої |
| GET | /stats | статистика платформи |
| GET 🛡️ | /admin/stats | розширена статистика |
| GET 🛡️ | /admin/users?search= | усі користувачі |
| PATCH 🛡️ | /admin/users/:id | `{ blocked?, isAdmin? }` |
| DELETE 🛡️ | /admin/users/:id | видалити користувача з ідеями та чатами |
| GET 🛡️ | /admin/ideas?search= | усі ідеї |
| DELETE 🛡️ | /admin/ideas/:id | видалити ідею |

🛡️ — лише для адміністратора.
