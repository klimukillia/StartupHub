# StartupHub — архітектура та діаграми

Діаграми написані мовою [Mermaid](https://mermaid.js.org/): GitHub показує їх як зображення. Щоб вставити діаграму в пояснювальну записку, скопіюйте код у [mermaid.live](https://mermaid.live) і експортуйте PNG чи SVG.

## 1. Загальна архітектура

```mermaid
flowchart LR
    subgraph Client["Клієнт — React 19 SPA / PWA"]
        UI["Сторінки та компоненти<br/>(React Router, i18next)"]
        SW["Service Worker<br/>(Workbox: кеш, push)"]
        IO_C["Socket.IO client"]
        AX["axios + JWT"]
    end

    subgraph Server["Сервер — Node.js + Express 5"]
        MW["Middleware<br/>helmet · CORS · rate limit · JWT · логування"]
        R["REST API<br/>auth · ideas · users · offers · chat<br/>notifications · reports · admin · images"]
        RT["Socket.IO<br/>(чат, «друкує…», онлайн, сповіщення)"]
        NS["Сервіс сповіщень"]
        DOCS["Swagger UI /api/docs"]
    end

    DB[("MongoDB<br/>Mongoose")]
    PUSH["Web Push сервіси<br/>(FCM / Mozilla / Apple)"]
    SMTP["SMTP<br/>(листи)"]

    AX -- "HTTPS /api" --> MW --> R
    IO_C -- "WebSocket /socket.io" --> RT
    R --> DB
    RT --> DB
    R --> NS
    NS -- "подія" --> RT
    NS -- "VAPID" --> PUSH -- "push" --> SW
    R -- "підтвердження email,<br/>відновлення пароля" --> SMTP
    SW -. "кеш інтерфейсу та ідей" .-> UI
```

**Розгортання:** один сервіс на Render. Express віддає API, Socket.IO і зібраний фронтенд (`client/client/dist`) на одній HTTPS-адресі. База даних — MongoDB Atlas. У режимі розробки фронтенд працює на Vite (порт 5173) і проксує `/api` та `/socket.io` на backend (порт 5000).

## 2. Модель даних (ER-діаграма)

```mermaid
erDiagram
    USER ||--o{ IDEA : "публікує"
    USER ||--o{ INTEREST : "виявляє"
    IDEA ||--o{ INTEREST : "містить"
    USER }o--o{ IDEA : "обране (favorites)"
    USER ||--o{ OFFER : "надсилає (from)"
    USER ||--o{ OFFER : "отримує (to)"
    IDEA ||--o{ OFFER : "стосується"
    USER }|--|{ CONVERSATION : "учасник"
    CONVERSATION ||--o{ MESSAGE : "містить"
    USER ||--o{ MESSAGE : "надсилає"
    MESSAGE |o--o| IMAGE : "вкладення"
    IDEA |o--o| IMAGE : "обкладинка"
    USER |o--o| IMAGE : "аватар"
    USER ||--o{ NOTIFICATION : "отримує"
    USER ||--o{ REVIEW : "пише (author)"
    USER ||--o{ REVIEW : "отримує (target)"
    USER ||--o{ REPORT : "скаржиться"
    IDEA ||--o{ REPORT : "на ідею"

    USER {
        ObjectId _id
        string name
        string email UK
        string password "bcrypt"
        string role "founder|investor|both"
        string language "uk|pl|en"
        bool isAdmin
        bool blocked
        bool emailVerified
        string[] subscribedCategories
        object[] pushSubscriptions
        date passwordChangedAt
    }
    IDEA {
        ObjectId _id
        string title
        string description
        string category
        string stage "idea|prototype|mvp|revenue"
        number price
        number fundingGoal
        string team
        string website
        number views
        number favoritesCount
        bool sold
    }
    INTEREST {
        ObjectId user
        string type "invest|buy"
        date createdAt
    }
    OFFER {
        ObjectId idea
        ObjectId from
        ObjectId to
        string type "invest|buy"
        number amount
        number share
        string status "pending|accepted|rejected|withdrawn"
    }
    CONVERSATION {
        ObjectId[] participants
        ObjectId idea
        string lastMessage
        date lastMessageAt
    }
    MESSAGE {
        ObjectId conversation
        ObjectId sender
        string text
        object attachment
        ObjectId[] readBy
    }
    NOTIFICATION {
        ObjectId user
        string type
        ObjectId actor
        ObjectId idea
        number count
        bool read
    }
    REVIEW {
        ObjectId author
        ObjectId target
        int rating "1..5"
        string text
    }
    REPORT {
        ObjectId reporter
        string targetType "idea|user"
        string reason
        string status "open|resolved|dismissed"
    }
    IMAGE {
        ObjectId owner
        string contentType
        binary data
        number size
    }
```

> `INTEREST` — вкладений масив документа `ideas`. Обране зберігається як масив `favorites` у користувача.

## 3. Реєстрація та підтвердження email

```mermaid
sequenceDiagram
    actor U as Користувач
    participant C as Клієнт (React)
    participant S as Сервер (Express)
    participant DB as MongoDB
    participant M as SMTP

    U->>C: заповнює форму реєстрації
    C->>C: перевірка пароля (8+ символів, A-Z, a-z, 0-9, символ)
    C->>S: POST /api/auth/register
    S->>S: rate limit · валідація · bcrypt.hash
    S->>DB: створити користувача (emailVerified=false)
    S->>DB: зберегти SHA-256 хеш одноразового токена (24 год)
    S->>M: лист із посиланням /verify-email?token=…
    S-->>C: 201 { token (JWT), user }
    C-->>U: банер «Підтвердіть email»
    U->>C: відкриває посилання з листа
    C->>S: POST /api/auth/verify { token }
    S->>DB: знайти за хешем, emailVerified=true
    S-->>C: 200
    C-->>U: «Email підтверджено» ✓
```

## 4. Пропозиція угоди

```mermaid
sequenceDiagram
    actor I as Інвестор
    actor A as Автор ідеї
    participant S as Сервер
    participant RT as Socket.IO
    participant P as Web Push

    I->>S: POST /api/offers { ideaId, type: invest, amount, share }
    S->>S: перевірки: не своя ідея, не продана, немає дубліката
    S->>RT: notification:new → кімната user:A
    alt автор не в мережі
        S->>P: push «Нова пропозиція»
    end
    S-->>I: 201 (status: pending)
    A->>S: POST /api/offers/:id/accept
    alt type = buy
        S->>S: ідея sold=true, інші пропозиції купівлі → rejected
    end
    S->>RT: notification:new (offer_accepted) → user:I
    S-->>A: 200 (status: accepted)
```

## 5. Повідомлення в чаті в реальному часі

```mermaid
sequenceDiagram
    actor B as Bob
    participant CB as Клієнт Bob
    participant S as Сервер
    participant CA as Клієнт Alice
    actor A as Alice

    CB->>S: socket: typing { conversationId, true }
    S->>S: перевірка: Bob — учасник діалогу
    S-->>CA: typing → «друкує…»
    B->>CB: Enter
    CB->>S: POST /api/conversations/:id/messages
    S->>S: зберегти повідомлення + сповіщення
    S-->>CA: message:new
    S-->>CB: message:new (інші вкладки Bob)
    CA->>S: POST /api/conversations/:id/read
    S-->>CB: messages:read → ✓✓
```

## 6. Захист

| Загроза | Захист |
|---|---|
| Перебір паролів | `express-rate-limit`: 10 невдалих входів за 15 хв з IP; реєстрація / відновлення — 10 за годину |
| Спам | Ліміт 30 записів за хвилину; повторна скарга не створюється; одна активна пропозиція одного типу |
| Слабкі паролі | 8+ символів, велика й мала літера, цифра, спецсимвол (перевірка на сервері й у формі) |
| Викрадення сесії | JWT 7 днів; після зміни пароля старі токени недійсні (`passwordChangedAt`); заблокований користувач відключається |
| Витік даних | Email не віддається в публічних відповідях; паролі — bcrypt; токени скидання / підтвердження зберігаються як SHA-256 |
| XSS / clickjacking | `helmet`: Content-Security-Policy, X-Frame-Options, nosniff; React екранує текст; посилання на сайт — лише `http(s)` |
| Шкідливі файли | Тип файлу перевіряється за вмістом (JPEG / PNG / WebP / PDF); PDF віддається з `CSP: sandbox` |
| Доступ до чужого | Перевірка власника (ідея, пропозиція, діалог, файл); адмін-маршрути — `requireAdmin` |
| NoSQL-ін'єкції | Валідація ObjectId, екранування регулярних виразів, приведення типів у фільтрах |

## 7. Тестування

| Рівень | Інструменти | Що перевіряє | Кількість |
|---|---|---|---|
| API (інтеграційні) | node:test + supertest | усі маршрути, права доступу, валідація, сповіщення | 79 |
| Реальний час | socket.io-client | доставка повідомлень, «друкує…», онлайн-статус | у складі 79 |
| Захист | node:test | rate limit, заголовки, приховування email | у складі 79 |
| Компоненти інтерфейсу | Vitest + Testing Library | форма пароля, картка ідеї, пошук, пропозиція, рейтинг | 18 |
| Наскрізні (e2e) | Playwright | реєстрація, угода між двома користувачами, чат, пошук, мобільна версія | 6 |

Усі тести автоматично запускаються на GitHub Actions (`.github/workflows/ci.yml`) при кожному оновленні коду.
