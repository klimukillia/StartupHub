// Демо-дані StartupHub: користувачі, ідеї, взаємодії. Використовуються в seed.js.
// cover — назва файлу обкладинки в seed/covers (генеруються скриптом seed/make-covers.js)

const USERS = [
    { key: "olena", name: "Olena Kovalenko", email: "olena@demo.com", role: "founder", bio: "Засновниця кількох EdTech-проєктів. 8 років у продуктовій розробці.", subscribedCategories: ["education"] },
    { key: "marek", name: "Marek Nowak", email: "marek@demo.com", role: "investor", language: "pl", bio: "Anioł biznesu: fintech i e-commerce. Zainwestował w 12 startupów w Polsce i Ukrainie.", subscribedCategories: ["fintech", "ecommerce"] },
    { key: "john", name: "John Smith", email: "john@demo.com", role: "both", language: "en", bio: "Product manager and part-time investor. Loves travel tech.", subscribedCategories: ["travel"] },
    { key: "admin", name: "Administrator", email: "admin@demo.com", role: "both", bio: "Адміністратор платформи.", isAdmin: true },
    { key: "iryna", name: "Iryna Bondar", email: "iryna@demo.com", role: "investor", bio: "Партнерка венчурного фонду. Цікавлюся HealthTech та AgriTech.", subscribedCategories: ["health", "food"] },
    { key: "taras", name: "Taras Melnyk", email: "taras@demo.com", role: "founder", bio: "Інженер, будую продукти для малого бізнесу та ритейлу." },
    { key: "anna", name: "Anna Wiśniewska", email: "anna@demo.com", role: "both", language: "pl", bio: "UX designer i założycielka studia projektowego." }
];

const IDEAS = [
    {
        owner: "olena", cover: "lingua", category: "education", stage: "mvp", price: 15000, fundingGoal: 60000,
        title: "LinguaBuddy — мовний обмін з AI",
        description: "Мобільний застосунок, що поєднує людей для мовного обміну, а AI-помічник пропонує теми для розмови та виправляє помилки в реальному часі.\n\nMVP: 1 200 активних користувачів, утримання на 30-й день — 34%. Модель — підписка 4,99 $/міс.",
        team: "Olena — продукт, 2 розробники (React Native, Node.js), лінгвіст-методист",
        website: "https://linguabuddy.example.com"
    },
    {
        owner: "olena", cover: "farm", category: "food", stage: "prototype", price: null, fundingGoal: 40000,
        title: "FarmBox — підписка на фермерські продукти",
        description: "Щотижнева доставка сезонних продуктів від локальних фермерів. Платформа бере комісію 12% і веде логістику.\n\nПілот у Львові: 40 сімей, 6 фермерських господарств.",
        team: "Olena, логіст, 2 кур'єри на пілоті"
    },
    {
        owner: "john", cover: "trip", category: "travel", stage: "revenue", price: 8000, fundingGoal: null,
        title: "SplitTrip — спільний бюджет подорожей",
        description: "Сервіс для груп мандрівників: облік спільних витрат, конвертація валют та автоматичний розрахунок боргів.\n\n9 000 завантажень, дохід з преміум-функцій — 600 $/міс.",
        team: "John (solo founder), freelance designer",
        website: "https://splittrip.example.com"
    },
    {
        owner: "taras", cover: "pay", category: "fintech", stage: "mvp", price: null, fundingGoal: 120000,
        title: "PayFlow — миттєві виплати фрилансерам",
        description: "Платформа для агенцій: виплати підрядникам у 30+ країнах за хвилини, автоматичні інвойси та податкові звіти.\n\nMVP працює з 14 агенціями, оборот 85 000 $/міс.",
        team: "Taras — CTO, фінансовий аналітик, юрист з валютного контролю",
        website: "https://payflow.example.com"
    },
    {
        owner: "taras", cover: "shelf", category: "ecommerce", stage: "prototype", price: 20000, fundingGoal: null,
        title: "SmartShelf — облік товарів для малих магазинів",
        description: "Камера над полицею розпізнає залишки товарів і сама формує замовлення постачальнику. Працює зі звичайним смартфоном.",
        team: "Taras, ML-інженер"
    },
    {
        owner: "iryna", cover: "health", category: "health", stage: "idea", price: null, fundingGoal: 80000,
        title: "MediQueue — онлайн-черга в поліклініках",
        description: "Пацієнт бачить реальну чергу до лікаря в застосунку і приходить вчасно. Для клінік — аналітика навантаження та менше скарг.",
        team: "Шукаю технічного співзасновника"
    },
    {
        owner: "anna", cover: "design", category: "it", stage: "revenue", price: 35000, fundingGoal: null,
        title: "UXAudit — автоматичний аудит зручності сайтів",
        description: "Сервіс аналізує сайт за 50+ правилами доступності та UX і формує звіт з пріоритетами виправлень. 40 платних клієнтів.",
        team: "Anna — UX, 2 frontend-розробники",
        website: "https://uxaudit.example.com"
    },
    {
        owner: "anna", cover: "eco", category: "other", stage: "idea", price: 3000, fundingGoal: null,
        title: "ReWear — обмін дитячим одягом",
        description: "Батьки обмінюються одягом, з якого діти виросли: бали замість грошей, доставка поштоматами. Мета — менше відходів текстилю."
    },
    {
        owner: "john", cover: "study", category: "education", stage: "prototype", price: null, fundingGoal: 25000,
        title: "CodeMentor — рев’ю коду для студентів",
        description: "Студенти отримують рев’ю свого коду від досвідчених розробників за 24 години. Ментори заробляють, університети купують пакети.",
        team: "John, 15 менторів на пілоті"
    },
    {
        owner: "olena", cover: "kids", category: "education", stage: "idea", price: 5000, fundingGoal: null,
        title: "STEMbox — набори для дитячих експериментів",
        description: "Щомісячна коробка з набором для наукових експериментів і відеоуроком. Для дітей 7–12 років."
    }
];

// Взаємодії: інтерес, обране, пропозиції, діалоги, відгуки
const INTERESTS = [
    ["marek", "LinguaBuddy", "invest"], ["iryna", "LinguaBuddy", "invest"], ["john", "LinguaBuddy", "buy"],
    ["marek", "PayFlow", "invest"], ["iryna", "PayFlow", "invest"], ["anna", "PayFlow", "invest"],
    ["iryna", "FarmBox", "invest"], ["marek", "SplitTrip", "buy"], ["taras", "UXAudit", "buy"],
    ["iryna", "MediQueue", "invest"], ["marek", "SmartShelf", "buy"], ["anna", "CodeMentor", "invest"]
];

const FAVORITES = [
    ["marek", "PayFlow"], ["marek", "LinguaBuddy"], ["iryna", "MediQueue"], ["iryna", "FarmBox"],
    ["john", "UXAudit"], ["anna", "LinguaBuddy"], ["taras", "SplitTrip"]
];

const OFFERS = [
    { from: "marek", idea: "PayFlow", type: "invest", amount: 50000, share: 8, status: "accepted", message: "Gotowy wejść jako lead investor tej rundy." },
    { from: "iryna", idea: "LinguaBuddy", type: "invest", amount: 30000, share: 10, status: "pending", message: "Цікавить ваш показник утримання. Готова обговорити умови." },
    { from: "john", idea: "LinguaBuddy", type: "buy", amount: 14000, status: "rejected", message: "I’d like to buy the idea and the codebase." },
    { from: "taras", idea: "UXAudit", type: "buy", amount: 35000, status: "pending", message: "Хочу інтегрувати у свій продукт для ритейлу." },
    { from: "marek", idea: "SplitTrip", type: "buy", amount: 8000, status: "accepted", message: "Kupuję w cenie wywoławczej." }
];

const CONVERSATIONS = [
    {
        between: ["marek", "taras"], idea: "PayFlow",
        messages: [
            ["marek", "Dzień dobry! Bardzo podoba mi się PayFlow. Jaki jest wasz miesięczny wzrost obrotu?"],
            ["taras", "Добрий день! Зростаємо в середньому на 22% щомісяця вже пів року."],
            ["marek", "Świetnie. Wysłałem ofertę — 50 000 $ za 8%."],
            ["taras", "Дякую, прийняв! Надішлю договір сьогодні ввечері."]
        ]
    },
    {
        between: ["iryna", "olena"], idea: "LinguaBuddy",
        messages: [
            ["iryna", "Олено, вітаю! Яка у вас вартість залучення користувача?"],
            ["olena", "Близько 1,8 $ — переважно органіка з TikTok."],
            ["iryna", "Дуже добре. Можете надіслати фінансову модель?"]
        ]
    },
    {
        between: ["john", "anna"], idea: "UXAudit",
        messages: [
            ["john", "Hi Anna! Do you offer white-label reports for agencies?"],
            ["anna", "Hi John! Yes, from the Pro plan — logo and colours are customisable."]
        ]
    }
];

const REVIEWS = [
    ["marek", "taras", 5, "Prawdziwy profesjonalista: szybka komunikacja i przejrzyste dane."],
    ["taras", "marek", 5, "Дуже швидко ухвалив рішення, допоміг з юридичними питаннями."],
    ["marek", "john", 4, "Smooth deal, good documentation."],
    ["iryna", "olena", 5, "Сильна команда і чесні метрики."],
    ["john", "anna", 4, "Helpful and responsive."]
];

module.exports = { USERS, IDEAS, INTERESTS, FAVORITES, OFFERS, CONVERSATIONS, REVIEWS };
