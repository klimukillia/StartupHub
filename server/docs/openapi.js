// Специфікація OpenAPI 3 для StartupHub. Інтерактивна сторінка: /api/docs, JSON: /api/openapi.json
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ "application/json": { schema } });
const ok = (description, schema) => ({ description, ...(schema ? { content: json(schema) } : {}) });
const err = (description) => ({ description, content: json(ref("Error")) });
const body = (schema, required = true) => ({ required, content: json(schema) });
const idParam = { name: "id", in: "path", required: true, schema: { type: "string", example: "6b03755fbf1a63ed91641e58" } };
const q = (name, schema, description) => ({ name, in: "query", schema, description });
const secured = [{ bearerAuth: [] }];

const S = { type: "string" };
const N = { type: "number" };
const B = { type: "boolean" };
const ID = { type: "string", example: "6b03755fbf1a63ed91641e53" };
const DATE = { type: "string", format: "date-time" };
const obj = (properties, required) => ({ type: "object", properties, ...(required ? { required } : {}) });
const arr = (items) => ({ type: "array", items });

const common = {
    401: err("Потрібна авторизація або токен недійсний"),
    403: err("Недостатньо прав / акаунт заблоковано"),
    404: err("Не знайдено")
};

function op(tag, summary, { auth = false, params, requestBody, responses = {}, description } = {}) {
    return {
        tags: [tag],
        summary,
        ...(description ? { description } : {}),
        ...(auth ? { security: secured } : {}),
        ...(params ? { parameters: params } : {}),
        ...(requestBody ? { requestBody } : {}),
        responses: { ...responses, ...(auth ? { 401: common[401] } : {}) }
    };
}

module.exports = {
    openapi: "3.0.3",
    info: {
        title: "StartupHub API",
        version: "1.0.0",
        description:
            "REST API платформи стартап-ідей: ідеї, інтерес інвесторів і покупців, пропозиції угод, чат, сповіщення, відгуки, скарги, адміністрування.\n\n" +
            "**Авторизація:** `POST /api/auth/login` повертає JWT — натисніть **Authorize** і вставте токен.\n\n" +
            "**Реальний час:** Socket.IO на тому ж сервері (`/socket.io`, `auth: { token }`). Події: `message:new`, `messages:read`, `conversation:read`, `typing`, `presence`, `presence:list`, `notification:new`, `notification:read`.\n\n" +
            "**Помилки** мають вигляд `{ message, code }`; `code` (напр. `weak_password`, `too_many_requests`) клієнт перекладає трьома мовами."
    },
    servers: [{ url: "/" }],
    tags: [
        { name: "Auth", description: "Реєстрація, вхід, паролі, підтвердження email" },
        { name: "Ideas", description: "Ідеї, пошук, фільтри, обране, рекомендації" },
        { name: "Users", description: "Профілі, статистика, відгуки" },
        { name: "Chat", description: "Діалоги та повідомлення" },
        { name: "Offers", description: "Пропозиції інвестиції / купівлі" },
        { name: "Notifications", description: "Сповіщення та Web Push" },
        { name: "Files", description: "Зображення та PDF" },
        { name: "Reports", description: "Скарги" },
        { name: "Admin", description: "Лише для адміністраторів" }
    ],
    components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
        schemas: {
            Error: obj({ message: S, code: { type: "string", example: "invalid_data" }, failed: arr(S) }),
            User: obj({
                _id: ID,
                name: { type: "string", example: "Olena Kovalenko" },
                bio: S,
                role: { type: "string", enum: ["founder", "investor", "both"] },
                language: { type: "string", enum: ["uk", "pl", "en"] },
                isAdmin: B,
                avatar: { type: "string", nullable: true, example: "/api/images/6b0…" },
                emailVerified: B,
                createdAt: DATE
            }),
            Me: {
                allOf: [ref("User"), obj({ email: { type: "string", format: "email" }, subscribedCategories: arr(S) })]
            },
            Session: obj({ token: { type: "string", description: "JWT, діє 7 днів" }, user: ref("Me") }),
            IdeaInput: obj(
                {
                    title: { type: "string", maxLength: 150, example: "FarmBox — підписка на фермерські продукти" },
                    description: { type: "string", maxLength: 10000 },
                    category: { type: "string", enum: ["it", "ecommerce", "fintech", "education", "health", "food", "travel", "other"] },
                    price: { type: "number", nullable: true, description: "Ціна продажу ідеї, $" },
                    stage: { type: "string", enum: ["idea", "prototype", "mvp", "revenue"] },
                    fundingGoal: { type: "number", nullable: true, description: "Потрібні інвестиції, $" },
                    team: S,
                    website: { type: "string", format: "uri" },
                    image: { type: "string", nullable: true, description: "id або url власного завантаженого зображення" }
                },
                ["title", "description"]
            ),
            Idea: {
                allOf: [
                    ref("IdeaInput"),
                    obj({
                        _id: ID,
                        owner: ref("User"),
                        interestCounts: obj({ invest: N, buy: N }),
                        myInterests: arr({ type: "string", enum: ["invest", "buy"] }),
                        isFavorite: B,
                        views: N,
                        favoritesCount: N,
                        sold: B,
                        createdAt: DATE,
                        updatedAt: DATE
                    })
                ]
            },
            IdeaPage: obj({ items: arr(ref("Idea")), total: N, page: N, pages: N }),
            Message: obj({
                _id: ID,
                text: S,
                sender: ID,
                createdAt: DATE,
                readByOther: { type: "boolean", description: "Співрозмовник прочитав (✓✓)" },
                attachment: { ...obj({ url: S, kind: { type: "string", enum: ["image", "file"] }, name: S, size: N }), nullable: true }
            }),
            Offer: obj({
                _id: ID,
                idea: obj({ _id: ID, title: S, price: N, sold: B }),
                from: ref("User"),
                to: ref("User"),
                type: { type: "string", enum: ["invest", "buy"] },
                amount: N,
                share: { type: "number", nullable: true, description: "Частка, % (для інвестиції)" },
                message: S,
                status: { type: "string", enum: ["pending", "accepted", "rejected", "withdrawn"] },
                incoming: B,
                createdAt: DATE
            }),
            Notification: obj({
                _id: ID,
                type: {
                    type: "string",
                    enum: ["interest_invest", "interest_buy", "message", "offer_new", "offer_accepted", "offer_rejected", "review", "new_idea"]
                },
                actor: obj({ _id: ID, name: S }),
                idea: obj({ _id: ID, title: S }),
                conversation: ID,
                text: S,
                count: N,
                read: B,
                updatedAt: DATE
            }),
            Review: obj({ _id: ID, rating: { type: "integer", minimum: 1, maximum: 5 }, text: S, updatedAt: DATE, author: ref("User") })
        }
    },
    paths: {
        "/api/auth/register": {
            post: op("Auth", "Реєстрація", {
                description: "Пароль: ≥ 8 символів, велика й мала літера, цифра, спецсимвол. Надсилає лист для підтвердження email. Ліміт: 10 за годину з IP.",
                requestBody: body(obj({ name: S, email: { type: "string", format: "email" }, password: { type: "string", example: "Startup#2026" }, role: S }, ["name", "email", "password"])),
                responses: { 201: ok("Акаунт створено", ref("Session")), 400: err("Некоректні дані / слабкий пароль (`weak_password`)"), 409: err("Email вже зайнятий"), 429: err("Забагато спроб") }
            })
        },
        "/api/auth/login": {
            post: op("Auth", "Вхід", {
                description: "Ліміт: 10 невдалих спроб за 15 хв з IP.",
                requestBody: body(obj({ email: S, password: S }, ["email", "password"])),
                responses: { 200: ok("Успішний вхід", ref("Session")), 401: err("Неправильний email або пароль"), 403: err("Акаунт заблоковано"), 429: err("Забагато спроб") }
            })
        },
        "/api/auth/me": { get: op("Auth", "Поточний користувач", { auth: true, responses: { 200: ok("Профіль", ref("Me")) } }) },
        "/api/auth/verify": {
            post: op("Auth", "Підтвердити email за посиланням з листа", {
                requestBody: body(obj({ token: S }, ["token"])),
                responses: { 200: ok("Підтверджено", obj({ user: ref("Me") })), 400: err("Посилання недійсне (`verify_invalid`)") }
            })
        },
        "/api/auth/resend-verification": {
            post: op("Auth", "Надіслати лист підтвердження ще раз", { auth: true, responses: { 200: ok("Надіслано") } })
        },
        "/api/auth/forgot": {
            post: op("Auth", "Запит на відновлення пароля", {
                requestBody: body(obj({ email: S }, ["email"])),
                responses: { 200: ok("Однакова відповідь незалежно від існування акаунта") }
            })
        },
        "/api/auth/reset": {
            post: op("Auth", "Новий пароль за одноразовим посиланням", {
                requestBody: body(obj({ token: S, password: S }, ["token", "password"])),
                responses: { 200: ok("Пароль змінено, повертає нову сесію", ref("Session")), 400: err("Посилання недійсне / слабкий пароль") }
            })
        },
        "/api/auth/change-password": {
            post: op("Auth", "Змінити пароль", {
                auth: true,
                description: "Після зміни старі токени на інших пристроях перестають діяти.",
                requestBody: body(obj({ currentPassword: S, newPassword: S }, ["currentPassword", "newPassword"])),
                responses: { 200: ok("Новий токен", obj({ token: S })), 400: err("Неправильний поточний пароль / слабкий пароль") }
            })
        },
        "/api/ideas": {
            get: op("Ideas", "Список ідей: пошук, фільтри, сортування, пагінація", {
                params: [
                    q("search", S, "Пошук у назві та описі (повнотекстовий + частина слова)"),
                    q("category", S),
                    q("sort", { type: "string", enum: ["new", "popular", "views", "price_asc", "price_desc", "relevance"] }),
                    q("minPrice", N),
                    q("maxPrice", N),
                    q("forSale", { type: "string", enum: ["1"] }, "Лише ідеї на продаж"),
                    q("favorites", { type: "string", enum: ["1"] }, "Лише обране (потрібен токен)"),
                    q("owner", S),
                    q("page", { type: "integer", minimum: 1 }, "З цим параметром відповідь — об'єкт з пагінацією"),
                    q("limit", { type: "integer", minimum: 1, maximum: 50 })
                ],
                responses: { 200: ok("Масив ідей або сторінка", { oneOf: [arr(ref("Idea")), ref("IdeaPage")] }) }
            }),
            post: op("Ideas", "Створити ідею", {
                auth: true,
                requestBody: body(ref("IdeaInput")),
                responses: { 201: ok("Створено", ref("Idea")), 400: err("Некоректні дані"), 403: err("Email не підтверджено (якщо увімкнено вимогу)") }
            })
        },
        "/api/ideas/suggest": {
            get: op("Ideas", "Підказки для пошуку", {
                params: [q("q", S, "Мінімум 2 символи")],
                responses: { 200: ok("До 6 назв", arr(obj({ _id: ID, title: S, category: S }))) }
            })
        },
        "/api/ideas/recommended": {
            get: op("Ideas", "«Може вас зацікавити» — за категоріями з обраного, інтересів і підписок", {
                auth: true,
                responses: { 200: ok("Рекомендації", obj({ categories: arr(S), items: arr(ref("Idea")) })) }
            })
        },
        "/api/ideas/{id}": {
            get: op("Ideas", "Ідея + зацікавлені користувачі", { params: [idParam], responses: { 200: ok("Ідея", ref("Idea")), 404: common[404] } }),
            put: op("Ideas", "Редагувати (автор або адмін)", { auth: true, params: [idParam], requestBody: body(ref("IdeaInput")), responses: { 200: ok("Оновлено", ref("Idea")), 403: common[403] } }),
            delete: op("Ideas", "Видалити (автор або адмін)", { auth: true, params: [idParam], responses: { 200: ok("Видалено"), 403: common[403] } })
        },
        "/api/ideas/{id}/similar": {
            get: op("Ideas", "Схожі ідеї (та сама категорія)", { params: [idParam], responses: { 200: ok("До 4 ідей", arr(ref("Idea"))) } })
        },
        "/api/ideas/{id}/interest": {
            post: op("Ideas", "Перемкнути інтерес (інвестувати / купити)", {
                auth: true,
                params: [idParam],
                requestBody: body(obj({ type: { type: "string", enum: ["invest", "buy"] } }, ["type"])),
                responses: { 200: ok("Оновлена ідея", ref("Idea")), 400: err("Власна ідея") }
            })
        },
        "/api/ideas/{id}/favorite": {
            post: op("Ideas", "Додати / прибрати з обраного", { auth: true, params: [idParam], responses: { 200: ok("Стан", obj({ isFavorite: B, favoritesCount: N })) } })
        },
        "/api/ideas/{id}/view": {
            post: op("Ideas", "Зарахувати перегляд (перегляди автора не рахуються)", { params: [idParam], responses: { 200: ok("", obj({ counted: B })) } })
        },
        "/api/users/me": {
            put: op("Users", "Редагувати профіль", {
                auth: true,
                requestBody: body(obj({ name: S, bio: S, role: S, language: S, avatar: { type: "string", nullable: true }, subscribedCategories: arr(S) }), false),
                responses: { 200: ok("Профіль", ref("Me")) }
            })
        },
        "/api/users/me/stats": {
            get: op("Users", "Статистика автора: перегляди, інтерес, обране, динаміка за 14 днів", { auth: true, responses: { 200: ok("Статистика") } })
        },
        "/api/users/me/interests": { get: op("Users", "Ідеї, якими цікавиться користувач", { auth: true, responses: { 200: ok("Список") } }) },
        "/api/users/{id}": {
            get: op("Users", "Публічний профіль та ідеї (без email)", { params: [idParam], responses: { 200: ok("Профіль", obj({ user: ref("User"), ideas: arr(ref("Idea")) })) } })
        },
        "/api/users/{id}/reviews": {
            get: op("Users", "Відгуки та рейтинг", {
                params: [idParam],
                responses: { 200: ok("Відгуки", obj({ rating: obj({ avg: N, count: N }), canReview: B, myReview: { type: "object", nullable: true }, items: arr(ref("Review")) })) }
            }),
            post: op("Users", "Залишити / змінити відгук (після спілкування або угоди)", {
                auth: true,
                params: [idParam],
                requestBody: body(obj({ rating: { type: "integer", minimum: 1, maximum: 5 }, text: S }, ["rating"])),
                responses: { 201: ok("Створено"), 200: ok("Оновлено"), 403: err("Не було взаємодії (`review_not_allowed`)") }
            }),
            delete: op("Users", "Видалити свій відгук", { auth: true, params: [idParam], responses: { 200: ok("Видалено") } })
        },
        "/api/conversations": {
            get: op("Chat", "Діалоги з кількістю непрочитаних", { auth: true, responses: { 200: ok("Список") } }),
            post: op("Chat", "Знайти або створити діалог", {
                auth: true,
                requestBody: body(obj({ userId: ID, ideaId: ID }, ["userId"])),
                responses: { 201: ok("Діалог", obj({ _id: ID })) }
            })
        },
        "/api/conversations/unread": { get: op("Chat", "Кількість непрочитаних", { auth: true, responses: { 200: ok("", obj({ count: N })) } }) },
        "/api/conversations/{id}": {
            get: op("Chat", "Повідомлення діалогу (позначає вхідні прочитаними)", {
                auth: true,
                params: [idParam],
                responses: { 200: ok("Діалог", obj({ _id: ID, other: ref("User"), messages: arr(ref("Message")) })), 403: err("Ви не учасник діалогу") }
            })
        },
        "/api/conversations/{id}/read": { post: op("Chat", "Позначити прочитаним", { auth: true, params: [idParam], responses: { 200: ok("OK") } }) },
        "/api/conversations/{id}/messages": {
            post: op("Chat", "Надіслати повідомлення (текст і/або вкладення)", {
                auth: true,
                params: [idParam],
                requestBody: body(obj({ text: S, attachment: { type: "string", description: "id власного файлу з POST /api/images" } })),
                responses: { 201: ok("Повідомлення", ref("Message")), 400: err("Порожнє повідомлення") }
            })
        },
        "/api/offers": {
            get: op("Offers", "Отримані або надіслані пропозиції", {
                auth: true,
                params: [q("box", { type: "string", enum: ["incoming", "outgoing"] })],
                responses: { 200: ok("Список", obj({ items: arr(ref("Offer")), pendingIncoming: N })) }
            }),
            post: op("Offers", "Зробити пропозицію", {
                auth: true,
                requestBody: body(obj({ ideaId: ID, type: { type: "string", enum: ["invest", "buy"] }, amount: N, share: N, message: S }, ["ideaId", "type", "amount"])),
                responses: { 201: ok("Створено", ref("Offer")), 400: err("Некоректні дані / ідею продано"), 409: err("Така пропозиція вже очікує") }
            })
        },
        "/api/offers/{id}/accept": { post: op("Offers", "Прийняти (автор ідеї)", { auth: true, params: [idParam], responses: { 200: ok("", ref("Offer")), 403: common[403] } }) },
        "/api/offers/{id}/reject": { post: op("Offers", "Відхилити (автор ідеї)", { auth: true, params: [idParam], responses: { 200: ok("", ref("Offer")) } }) },
        "/api/offers/{id}/withdraw": { post: op("Offers", "Відкликати (відправник)", { auth: true, params: [idParam], responses: { 200: ok("", ref("Offer")) } }) },
        "/api/notifications": {
            get: op("Notifications", "Останні 50 сповіщень", { auth: true, responses: { 200: ok("", obj({ items: arr(ref("Notification")), unread: N })) } })
        },
        "/api/notifications/read-all": { post: op("Notifications", "Позначити всі прочитаними", { auth: true, responses: { 200: ok("OK") } }) },
        "/api/notifications/{id}/read": { post: op("Notifications", "Позначити одне прочитаним", { auth: true, params: [idParam], responses: { 200: ok("OK") } }) },
        "/api/push/key": { get: op("Notifications", "Публічний VAPID-ключ для Web Push", { responses: { 200: ok("", obj({ publicKey: S })) } }) },
        "/api/push/subscribe": {
            post: op("Notifications", "Підписати пристрій на push", { auth: true, requestBody: body(obj({ subscription: { type: "object" } })), responses: { 201: ok("OK") } })
        },
        "/api/push/unsubscribe": {
            post: op("Notifications", "Відписати пристрій", { auth: true, requestBody: body(obj({ endpoint: S })), responses: { 200: ok("OK") } })
        },
        "/api/images": {
            post: op("Files", "Завантажити файл (JPEG/PNG/WebP ≤ 2 МБ, PDF ≤ 5 МБ)", {
                auth: true,
                description: "Тіло запиту — сам файл. Тип перевіряється за вмістом. Назву файлу можна передати заголовком `X-File-Name` (encodeURIComponent).",
                requestBody: {
                    required: true,
                    content: {
                        "image/jpeg": { schema: { type: "string", format: "binary" } },
                        "image/png": { schema: { type: "string", format: "binary" } },
                        "image/webp": { schema: { type: "string", format: "binary" } },
                        "application/pdf": { schema: { type: "string", format: "binary" } }
                    }
                },
                responses: { 201: ok("Файл", obj({ _id: ID, url: S, type: S, name: S, size: N })), 400: err("Непідтримуваний файл"), 413: err("Завеликий файл") }
            })
        },
        "/api/images/{id}": { get: op("Files", "Отримати файл", { params: [idParam], responses: { 200: { description: "Файл" } } }) },
        "/api/reports": {
            post: op("Reports", "Поскаржитися на ідею чи користувача", {
                auth: true,
                requestBody: body(obj({ targetType: { type: "string", enum: ["idea", "user"] }, targetId: ID, reason: { type: "string", enum: ["spam", "fraud", "offensive", "other"] }, text: S }, ["targetType", "targetId", "reason"])),
                responses: { 201: ok("Створено"), 200: ok("Така скарга вже є") }
            })
        },
        "/api/stats": { get: op("Ideas", "Загальна статистика платформи", { responses: { 200: ok("", obj({ ideas: N, users: N, interests: N })) } }) },
        "/api/admin/stats": { get: op("Admin", "Розширена статистика", { auth: true, responses: { 200: ok("Статистика"), 403: common[403] } }) },
        "/api/admin/users": { get: op("Admin", "Усі користувачі", { auth: true, params: [q("search", S)], responses: { 200: ok("Список") } }) },
        "/api/admin/users/{id}": {
            patch: op("Admin", "Блокування / права адміна", { auth: true, params: [idParam], requestBody: body(obj({ blocked: B, isAdmin: B })), responses: { 200: ok("Оновлено") } }),
            delete: op("Admin", "Видалити користувача з усіма даними", { auth: true, params: [idParam], responses: { 200: ok("Видалено") } })
        },
        "/api/admin/ideas": { get: op("Admin", "Усі ідеї", { auth: true, params: [q("search", S)], responses: { 200: ok("Список") } }) },
        "/api/admin/ideas/{id}": { delete: op("Admin", "Видалити ідею", { auth: true, params: [idParam], responses: { 200: ok("Видалено") } }) },
        "/api/admin/reports": {
            get: op("Admin", "Скарги", { auth: true, params: [q("status", { type: "string", enum: ["open", "resolved", "dismissed", "all"] })], responses: { 200: ok("Список") } })
        },
        "/api/admin/reports/{id}": {
            patch: op("Admin", "Змінити статус скарги", { auth: true, params: [idParam], requestBody: body(obj({ status: { type: "string", enum: ["open", "resolved", "dismissed"] } })), responses: { 200: ok("Оновлено") } })
        }
    }
};
