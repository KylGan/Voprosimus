/* ==========================================================================
   ВОПРОСИМУС — БАЗА ДАННЫХ 195 ГОСУДАРСТВ МИРА (js/data.js)
   193 государства — члена ООН + Святой Престол (Ватикан) + Государство Палестина
   ========================================================================== */

(function (global) {
  "use strict";

  const COUNTRIES_RAW = [
    // ======================= ЕВРОПА (44 государства) =======================
    { id: "RU", name: "Россия", nameEnglish: "Russia", capital: "Москва", capitalEnglish: "Moscow", region: "Европа", alternativeNames: ["Российская Федерация"], capitalAliases: [], capitalNote: "" },
    { id: "DE", name: "Германия", nameEnglish: "Germany", capital: "Берлин", capitalEnglish: "Berlin", region: "Европа", alternativeNames: ["ФРГ"], capitalAliases: [], capitalNote: "" },
    { id: "FR", name: "Франция", nameEnglish: "France", capital: "Париж", capitalEnglish: "Paris", region: "Европа", alternativeNames: ["Французская Республика"], capitalAliases: [], capitalNote: "" },
    { id: "GB", name: "Великобритания", nameEnglish: "United Kingdom", capital: "Лондон", capitalEnglish: "London", region: "Европа", alternativeNames: ["Соединённое Королевство"], capitalAliases: [], capitalNote: "" },
    { id: "IT", name: "Италия", nameEnglish: "Italy", capital: "Рим", capitalEnglish: "Rome", region: "Европа", alternativeNames: ["Итальянская Республика"], capitalAliases: [], capitalNote: "" },
    { id: "ES", name: "Испания", nameEnglish: "Spain", capital: "Мадрид", capitalEnglish: "Madrid", region: "Европа", alternativeNames: ["Королевство Испания"], capitalAliases: [], capitalNote: "" },
    { id: "PT", name: "Португалия", nameEnglish: "Portugal", capital: "Лиссабон", capitalEnglish: "Lisbon", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "NL", name: "Нидерланды", nameEnglish: "Netherlands", capital: "Амстердам", capitalEnglish: "Amsterdam", region: "Европа", alternativeNames: ["Голландия"], capitalAliases: ["Гаага"], capitalNote: "Амстердам — официальная столица по конституции, однако правительство, парламент и королевский двор располагаются в Гааге." },
    { id: "BE", name: "Бельгия", nameEnglish: "Belgium", capital: "Брюссель", capitalEnglish: "Brussels", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LU", name: "Люксембург", nameEnglish: "Luxembourg", capital: "Люксембург", capitalEnglish: "Luxembourg", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CH", name: "Швейцария", nameEnglish: "Switzerland", capital: "Берн", capitalEnglish: "Bern", region: "Европа", alternativeNames: ["Швейцарская Конфедерация"], capitalAliases: [], capitalNote: "Де-юре Швейцария не имеет официальной столицы; Берн имеет статус федерального города, где заседают правительство и парламент." },
    { id: "AT", name: "Австрия", nameEnglish: "Austria", capital: "Вена", capitalEnglish: "Vienna", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "PL", name: "Польша", nameEnglish: "Poland", capital: "Варшава", capitalEnglish: "Warsaw", region: "Европа", alternativeNames: ["Республика Польша"], capitalAliases: [], capitalNote: "" },
    { id: "CZ", name: "Чехия", nameEnglish: "Czechia", capital: "Прага", capitalEnglish: "Prague", region: "Европа", alternativeNames: ["Чешская Республика"], capitalAliases: [], capitalNote: "" },
    { id: "SK", name: "Словакия", nameEnglish: "Slovakia", capital: "Братислава", capitalEnglish: "Bratislava", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "HU", name: "Венгрия", nameEnglish: "Hungary", capital: "Будапешт", capitalEnglish: "Budapest", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "RO", name: "Румыния", nameEnglish: "Romania", capital: "Бухарест", capitalEnglish: "Bucharest", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BG", name: "Болгария", nameEnglish: "Bulgaria", capital: "София", capitalEnglish: "Sofia", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GR", name: "Греция", nameEnglish: "Greece", capital: "Афины", capitalEnglish: "Athens", region: "Европа", alternativeNames: ["Греческая Республика"], capitalAliases: [], capitalNote: "" },
    { id: "SE", name: "Швеция", nameEnglish: "Sweden", capital: "Стокгольм", capitalEnglish: "Stockholm", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "NO", name: "Норвегия", nameEnglish: "Norway", capital: "Осло", capitalEnglish: "Oslo", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "DK", name: "Дания", nameEnglish: "Denmark", capital: "Копенгаген", capitalEnglish: "Copenhagen", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "FI", name: "Финляндия", nameEnglish: "Finland", capital: "Хельсинки", capitalEnglish: "Helsinki", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "IS", name: "Исландия", nameEnglish: "Iceland", capital: "Рейкьявик", capitalEnglish: "Reykjavik", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "IE", name: "Ирландия", nameEnglish: "Ireland", capital: "Дублин", capitalEnglish: "Dublin", region: "Европа", alternativeNames: ["Республика Ирландия"], capitalAliases: [], capitalNote: "" },
    { id: "UA", name: "Украина", nameEnglish: "Ukraine", capital: "Киев", capitalEnglish: "Kyiv", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BY", name: "Беларусь", nameEnglish: "Belarus", capital: "Минск", capitalEnglish: "Minsk", region: "Европа", alternativeNames: ["Белоруссия", "Республика Беларусь"], capitalAliases: [], capitalNote: "" },
    { id: "MD", name: "Молдова", nameEnglish: "Moldova", capital: "Кишинёв", capitalEnglish: "Chisinau", region: "Европа", alternativeNames: ["Молдавия"], capitalAliases: ["Кишинев"], capitalNote: "" },
    { id: "LT", name: "Литва", nameEnglish: "Lithuania", capital: "Вильнюс", capitalEnglish: "Vilnius", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LV", name: "Латвия", nameEnglish: "Latvia", capital: "Рига", capitalEnglish: "Riga", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "EE", name: "Эстония", nameEnglish: "Estonia", capital: "Таллин", capitalEnglish: "Tallinn", region: "Европа", alternativeNames: [], capitalAliases: ["Таллинн"], capitalNote: "" },
    { id: "RS", name: "Сербия", nameEnglish: "Serbia", capital: "Белград", capitalEnglish: "Belgrade", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "HR", name: "Хорватия", nameEnglish: "Croatia", capital: "Загреб", capitalEnglish: "Zagreb", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SI", name: "Словения", nameEnglish: "Slovenia", capital: "Любляна", capitalEnglish: "Ljubljana", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BA", name: "Босния и Герцеговина", nameEnglish: "Bosnia and Herzegovina", capital: "Сараево", capitalEnglish: "Sarajevo", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ME", name: "Черногория", nameEnglish: "Montenegro", capital: "Подгорица", capitalEnglish: "Podgorica", region: "Европа", alternativeNames: [], capitalAliases: ["Цетине"], capitalNote: "Подгорица — официальная столица, а Цетине имеет статус исторической и культурной столицы (резиденция президента)." },
    { id: "MK", name: "Северная Македония", nameEnglish: "North Macedonia", capital: "Скопье", capitalEnglish: "Skopje", region: "Европа", alternativeNames: ["Македония"], capitalAliases: [], capitalNote: "" },
    { id: "AL", name: "Албания", nameEnglish: "Albania", capital: "Тирана", capitalEnglish: "Tirana", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MT", name: "Мальта", nameEnglish: "Malta", capital: "Валлетта", capitalEnglish: "Valletta", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AD", name: "Андорра", nameEnglish: "Andorra", capital: "Андорра-ла-Велья", capitalEnglish: "Andorra la Vella", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MC", name: "Монако", nameEnglish: "Monaco", capital: "Монако", capitalEnglish: "Monaco", region: "Европа", alternativeNames: ["Княжество Монако"], capitalAliases: [], capitalNote: "Город-государство." },
    { id: "LI", name: "Лихтенштейн", nameEnglish: "Liechtenstein", capital: "Вадуц", capitalEnglish: "Vaduz", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SM", name: "Сан-Марино", nameEnglish: "San Marino", capital: "Сан-Марино", capitalEnglish: "San Marino", region: "Европа", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "VA", name: "Ватикан", nameEnglish: "Vatican City", capital: "Ватикан", capitalEnglish: "Vatican City", region: "Европа", alternativeNames: ["Святой Престол", "Государство-город Ватикан"], capitalAliases: [], capitalNote: "Суверенное государство-анклав внутри Рима." },

    // ======================= АЗИЯ (48 государств) =======================
    { id: "CN", name: "Китай", nameEnglish: "China", capital: "Пекин", capitalEnglish: "Beijing", region: "Азия", alternativeNames: ["КНР", "Китайская Народная Республика"], capitalAliases: [], capitalNote: "" },
    { id: "JP", name: "Япония", nameEnglish: "Japan", capital: "Токио", capitalEnglish: "Tokyo", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KR", name: "Южная Корея", nameEnglish: "South Korea", capital: "Сеул", capitalEnglish: "Seoul", region: "Азия", alternativeNames: ["Республика Корея"], capitalAliases: ["Седжон"], capitalNote: "" },
    { id: "KP", name: "КНДР", nameEnglish: "North Korea", capital: "Пхеньян", capitalEnglish: "Pyongyang", region: "Азия", alternativeNames: ["Северная Корея"], capitalAliases: [], capitalNote: "" },
    { id: "IN", name: "Индия", nameEnglish: "India", capital: "Нью-Дели", capitalEnglish: "New Delhi", region: "Азия", alternativeNames: ["Республика Индия"], capitalAliases: ["Дели"], capitalNote: "" },
    { id: "PK", name: "Пакистан", nameEnglish: "Pakistan", capital: "Исламабад", capitalEnglish: "Islamabad", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BD", name: "Бангладеш", nameEnglish: "Bangladesh", capital: "Дакка", capitalEnglish: "Dhaka", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LK", name: "Шри-Ланка", nameEnglish: "Sri Lanka", capital: "Шри-Джаяварденепура-Котте", capitalEnglish: "Sri Jayawardenepura Kotte", region: "Азия", alternativeNames: [], capitalAliases: ["Коломбо"], capitalNote: "Шри-Джаяварденепура-Котте — официальная и законодательная столица; Коломбо — фактическая деловая и исполнительная столица." },
    { id: "NP", name: "Непал", nameEnglish: "Nepal", capital: "Катманду", capitalEnglish: "Kathmandu", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BT", name: "Бутан", nameEnglish: "Bhutan", capital: "Тхимпху", capitalEnglish: "Thimphu", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MV", name: "Мальдивы", nameEnglish: "Maldives", capital: "Мале", capitalEnglish: "Male", region: "Азия", alternativeNames: ["Мальдивская Республика"], capitalAliases: [], capitalNote: "" },
    { id: "AF", name: "Афганистан", nameEnglish: "Afghanistan", capital: "Кабул", capitalEnglish: "Kabul", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "IR", name: "Иран", nameEnglish: "Iran", capital: "Тегеран", capitalEnglish: "Tehran", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "IQ", name: "Ирак", nameEnglish: "Iraq", capital: "Багдад", capitalEnglish: "Baghdad", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SY", name: "Сирия", nameEnglish: "Syria", capital: "Дамаск", capitalEnglish: "Damascus", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LB", name: "Ливан", nameEnglish: "Lebanon", capital: "Бейрут", capitalEnglish: "Beirut", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "JO", name: "Иордания", nameEnglish: "Jordan", capital: "Амман", capitalEnglish: "Amman", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "IL", name: "Израиль", nameEnglish: "Israel", capital: "Иерусалим", capitalEnglish: "Jerusalem", region: "Азия", alternativeNames: [], capitalAliases: ["Тель-Авив"], capitalNote: "Иерусалим объявлен столицей Израиля; большинство дипломатических миссий расположено в Тель-Авиве." },
    { id: "PS", name: "Палестина", nameEnglish: "Palestine", capital: "Рамалла", capitalEnglish: "Ramallah", region: "Азия", alternativeNames: ["Государство Палестина"], capitalAliases: ["Восточный Иерусалим"], capitalNote: "Заявленной столицей является Восточный Иерусалим, фактическим административным центром — Рамалла." },
    { id: "SA", name: "Саудовская Аравия", nameEnglish: "Saudi Arabia", capital: "Эр-Рияд", capitalEnglish: "Riyadh", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "YE", name: "Йемен", nameEnglish: "Yemen", capital: "Сана", capitalEnglish: "Sanaa", region: "Азия", alternativeNames: [], capitalAliases: ["Аден"], capitalNote: "Сана — конституционная столица; Аден выступает временным административным центром." },
    { id: "OM", name: "Оман", nameEnglish: "Oman", capital: "Маскат", capitalEnglish: "Muscat", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AE", name: "ОАЭ", nameEnglish: "United Arab Emirates", capital: "Абу-Даби", capitalEnglish: "Abu Dhabi", region: "Азия", alternativeNames: ["Объединённые Арабские Эмираты"], capitalAliases: [], capitalNote: "" },
    { id: "QA", name: "Катар", nameEnglish: "Qatar", capital: "Доха", capitalEnglish: "Doha", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BH", name: "Бахрейн", nameEnglish: "Bahrain", capital: "Манама", capitalEnglish: "Manama", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KW", name: "Кувейт", nameEnglish: "Kuwait", capital: "Эль-Кувейт", capitalEnglish: "Kuwait City", region: "Азия", alternativeNames: [], capitalAliases: ["Кувейт"], capitalNote: "" },
    { id: "TR", name: "Турция", nameEnglish: "Turkey", capital: "Анкара", capitalEnglish: "Ankara", region: "Азия", alternativeNames: ["Турецкая Республика"], capitalAliases: [], capitalNote: "" },
    { id: "CY", name: "Кипр", nameEnglish: "Cyprus", capital: "Никосия", capitalEnglish: "Nicosia", region: "Азия", alternativeNames: ["Республика Кипр"], capitalAliases: [], capitalNote: "" },
    { id: "GE", name: "Грузия", nameEnglish: "Georgia", capital: "Тбилиси", capitalEnglish: "Tbilisi", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AM", name: "Армения", nameEnglish: "Armenia", capital: "Ереван", capitalEnglish: "Yerevan", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AZ", name: "Азербайджан", nameEnglish: "Azerbaijan", capital: "Баку", capitalEnglish: "Baku", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KZ", name: "Казахстан", nameEnglish: "Kazakhstan", capital: "Астана", capitalEnglish: "Astana", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "UZ", name: "Узбекистан", nameEnglish: "Uzbekistan", capital: "Ташкент", capitalEnglish: "Tashkent", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TM", name: "Туркменистан", nameEnglish: "Turkmenistan", capital: "Ашхабад", capitalEnglish: "Ashgabat", region: "Азия", alternativeNames: ["Туркмения"], capitalAliases: [], capitalNote: "" },
    { id: "KG", name: "Кыргызстан", nameEnglish: "Kyrgyzstan", capital: "Бишкек", capitalEnglish: "Bishkek", region: "Азия", alternativeNames: ["Киргизия"], capitalAliases: [], capitalNote: "" },
    { id: "TJ", name: "Таджикистан", nameEnglish: "Tajikistan", capital: "Душанбе", capitalEnglish: "Dushanbe", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MN", name: "Монголия", nameEnglish: "Mongolia", capital: "Улан-Батор", capitalEnglish: "Ulaanbaatar", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TH", name: "Таиланд", nameEnglish: "Thailand", capital: "Бангкок", capitalEnglish: "Bangkok", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "VN", name: "Вьетнам", nameEnglish: "Vietnam", capital: "Ханой", capitalEnglish: "Hanoi", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LA", name: "Лаос", nameEnglish: "Laos", capital: "Вьентьян", capitalEnglish: "Vientiane", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KH", name: "Камбоджа", nameEnglish: "Cambodia", capital: "Пномпень", capitalEnglish: "Phnom Penh", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MM", name: "Мьянма", nameEnglish: "Myanmar", capital: "Нейпьидо", capitalEnglish: "Naypyidaw", region: "Азия", alternativeNames: ["Бирма"], capitalAliases: [], capitalNote: "" },
    { id: "MY", name: "Малайзия", nameEnglish: "Malaysia", capital: "Куала-Лумпур", capitalEnglish: "Kuala Lumpur", region: "Азия", alternativeNames: [], capitalAliases: ["Путраджая"], capitalNote: "Куала-Лумпур — официальная и королевская столица; Путраджая — административный центр, где расположено правительство." },
    { id: "SG", name: "Сингапур", nameEnglish: "Singapore", capital: "Сингапур", capitalEnglish: "Singapore", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "Город-государство." },
    { id: "ID", name: "Индонезия", nameEnglish: "Indonesia", capital: "Джакарта", capitalEnglish: "Jakarta", region: "Азия", alternativeNames: [], capitalAliases: ["Нусантара"], capitalNote: "" },
    { id: "PH", name: "Филиппины", nameEnglish: "Philippines", capital: "Манила", capitalEnglish: "Manila", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BN", name: "Бруней", nameEnglish: "Brunei", capital: "Бандар-Сери-Бегаван", capitalEnglish: "Bandar Seri Begawan", region: "Азия", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TL", name: "Восточный Тимор", nameEnglish: "Timor-Leste", capital: "Дили", capitalEnglish: "Dili", region: "Азия", alternativeNames: ["Тимор-Лешти"], capitalAliases: [], capitalNote: "" },

    // ======================= АФРИКА (54 государства) =======================
    { id: "EG", name: "Египет", nameEnglish: "Egypt", capital: "Каир", capitalEnglish: "Cairo", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LY", name: "Ливия", nameEnglish: "Libya", capital: "Триполи", capitalEnglish: "Tripoli", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TN", name: "Тунис", nameEnglish: "Tunisia", capital: "Тунис", capitalEnglish: "Tunis", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "DZ", name: "Алжир", nameEnglish: "Algeria", capital: "Алжир", capitalEnglish: "Algiers", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MA", name: "Марокко", nameEnglish: "Morocco", capital: "Рабат", capitalEnglish: "Rabat", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SD", name: "Судан", nameEnglish: "Sudan", capital: "Хартум", capitalEnglish: "Khartoum", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SS", name: "Южный Судан", nameEnglish: "South Sudan", capital: "Джуба", capitalEnglish: "Juba", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MR", name: "Мавритания", nameEnglish: "Mauritania", capital: "Нуакшот", capitalEnglish: "Nouakchott", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ML", name: "Мали", nameEnglish: "Mali", capital: "Бамако", capitalEnglish: "Bamako", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "NE", name: "Нигер", nameEnglish: "Niger", capital: "Ниамей", capitalEnglish: "Niamey", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TD", name: "Чад", nameEnglish: "Chad", capital: "Нджамена", capitalEnglish: "N'Djamena", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SN", name: "Сенегал", nameEnglish: "Senegal", capital: "Дакар", capitalEnglish: "Dakar", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GM", name: "Гамбия", nameEnglish: "Gambia", capital: "Банжул", capitalEnglish: "Banjul", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GW", name: "Гвинея-Бисау", nameEnglish: "Guinea-Bissau", capital: "Бисау", capitalEnglish: "Bissau", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GN", name: "Гвинея", nameEnglish: "Guinea", capital: "Конакри", capitalEnglish: "Conakry", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SL", name: "Сьерра-Леоне", nameEnglish: "Sierra Leone", capital: "Фритаун", capitalEnglish: "Freetown", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LR", name: "Либерия", nameEnglish: "Liberia", capital: "Монровия", capitalEnglish: "Monrovia", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CI", name: "Кот-д’Ивуар", nameEnglish: "Ivory Coast", capital: "Ямусукро", capitalEnglish: "Yamoussoukro", region: "Африка", alternativeNames: ["Берег Слоновой Кости"], capitalAliases: ["Абиджан"], capitalNote: "Ямусукро — официальная политическая столица; Абиджан остаётся крупнейшим деловым и фактическим административным центром." },
    { id: "BF", name: "Буркина-Фасо", nameEnglish: "Burkina Faso", capital: "Уагадугу", capitalEnglish: "Ouagadougou", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GH", name: "Гана", nameEnglish: "Ghana", capital: "Аккра", capitalEnglish: "Accra", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TG", name: "Того", nameEnglish: "Togo", capital: "Ломе", capitalEnglish: "Lome", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BJ", name: "Бенин", nameEnglish: "Benin", capital: "Порто-Ново", capitalEnglish: "Porto-Novo", region: "Африка", alternativeNames: [], capitalAliases: ["Котону"], capitalNote: "Порто-Ново — официальная столица, но резиденция правительства и большинства министерств находится в Котону." },
    { id: "NG", name: "Нигерия", nameEnglish: "Nigeria", capital: "Абуджа", capitalEnglish: "Abuja", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CV", name: "Кабо-Верде", nameEnglish: "Cabo Verde", capital: "Прая", capitalEnglish: "Praia", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CM", name: "Камерун", nameEnglish: "Cameroon", capital: "Яунде", capitalEnglish: "Yaounde", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CF", name: "ЦАР", nameEnglish: "Central African Republic", capital: "Банги", capitalEnglish: "Bangui", region: "Африка", alternativeNames: ["Центральноафриканская Республика"], capitalAliases: [], capitalNote: "" },
    { id: "GQ", name: "Экваториальная Гвинея", nameEnglish: "Equatorial Guinea", capital: "Малабо", capitalEnglish: "Malabo", region: "Африка", alternativeNames: [], capitalAliases: ["Сьюдад-де-ла-Пас"], capitalNote: "Малабо — историческая и действующая столица; строится новая конституционная столица Сьюдад-де-ла-Пас (Ойяла)." },
    { id: "GA", name: "Габон", nameEnglish: "Gabon", capital: "Либревиль", capitalEnglish: "Libreville", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CG", name: "Республика Конго", nameEnglish: "Republic of the Congo", capital: "Браззавиль", capitalEnglish: "Brazzaville", region: "Африка", alternativeNames: ["Конго-Браззавиль"], capitalAliases: [], capitalNote: "" },
    { id: "CD", name: "ДР Конго", nameEnglish: "DR Congo", capital: "Киншаса", capitalEnglish: "Kinshasa", region: "Африка", alternativeNames: ["Демократическая Республика Конго"], capitalAliases: [], capitalNote: "" },
    { id: "ST", name: "Сан-Томе и Принсипи", nameEnglish: "Sao Tome and Principe", capital: "Сан-Томе", capitalEnglish: "Sao Tome", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AO", name: "Ангола", nameEnglish: "Angola", capital: "Луанда", capitalEnglish: "Luanda", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ET", name: "Эфиопия", nameEnglish: "Ethiopia", capital: "Аддис-Абеба", capitalEnglish: "Addis Ababa", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ER", name: "Эритрея", nameEnglish: "Eritrea", capital: "Асмэра", capitalEnglish: "Asmara", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "DJ", name: "Джибути", nameEnglish: "Djibouti", capital: "Джибути", capitalEnglish: "Djibouti", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SO", name: "Сомали", nameEnglish: "Somalia", capital: "Могадишо", capitalEnglish: "Mogadishu", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KE", name: "Кения", nameEnglish: "Kenya", capital: "Найроби", capitalEnglish: "Nairobi", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "UG", name: "Уганда", nameEnglish: "Uganda", capital: "Кампала", capitalEnglish: "Kampala", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TZ", name: "Танзания", nameEnglish: "Tanzania", capital: "Додома", capitalEnglish: "Dodoma", region: "Африка", alternativeNames: [], capitalAliases: ["Дар-эс-Салам"], capitalNote: "Додома — официальная столица и место заседания парламента; в Дар-эс-Саламе остаётся часть правительственных учреждений и посольств." },
    { id: "RW", name: "Руанда", nameEnglish: "Rwanda", capital: "Кигали", capitalEnglish: "Kigali", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BI", name: "Бурунди", nameEnglish: "Burundi", capital: "Гитега", capitalEnglish: "Gitega", region: "Африка", alternativeNames: [], capitalAliases: ["Бужумбура"], capitalNote: "Гитега — официальная политическая столица с 2019 года; Бужумбура — экономическая столица." },
    { id: "SC", name: "Сейшельские Острова", nameEnglish: "Seychelles", capital: "Виктория", capitalEnglish: "Victoria", region: "Африка", alternativeNames: ["Сейшелы"], capitalAliases: [], capitalNote: "" },
    { id: "KM", name: "Коморы", nameEnglish: "Comoros", capital: "Морони", capitalEnglish: "Moroni", region: "Африка", alternativeNames: ["Коморские Острова"], capitalAliases: [], capitalNote: "" },
    { id: "MG", name: "Мадагаскар", nameEnglish: "Madagascar", capital: "Антананариву", capitalEnglish: "Antananarivo", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MU", name: "Маврикий", nameEnglish: "Mauritius", capital: "Порт-Луи", capitalEnglish: "Port Louis", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MW", name: "Малави", nameEnglish: "Malawi", capital: "Лилонгве", capitalEnglish: "Lilongwe", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ZM", name: "Замбия", nameEnglish: "Zambia", capital: "Лусака", capitalEnglish: "Lusaka", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ZW", name: "Зимбабве", nameEnglish: "Zimbabwe", capital: "Хараре", capitalEnglish: "Harare", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MZ", name: "Мозамбик", nameEnglish: "Mozambique", capital: "Мапуту", capitalEnglish: "Maputo", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "NA", name: "Намибия", nameEnglish: "Namibia", capital: "Виндхук", capitalEnglish: "Windhoek", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BW", name: "Ботсвана", nameEnglish: "Botswana", capital: "Габороне", capitalEnglish: "Gaborone", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "ZA", name: "ЮАР", nameEnglish: "South Africa", capital: "Претория", capitalEnglish: "Pretoria", region: "Африка", alternativeNames: ["Южно-Африканская Республика"], capitalAliases: ["Кейптаун", "Блумфонтейн"], capitalNote: "В ЮАР три столицы: Претория (административная), Кейптаун (законодательная) и Блумфонтейн (судебная)." },
    { id: "LS", name: "Лесото", nameEnglish: "Lesotho", capital: "Масеру", capitalEnglish: "Maseru", region: "Африка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SZ", name: "Эсватини", nameEnglish: "Eswatini", capital: "Мбабане", capitalEnglish: "Mbabane", region: "Африка", alternativeNames: ["Свазиленд"], capitalAliases: ["Лобамба"], capitalNote: "Мбабане — административная столица; Лобамба — королевская и законодательная столица." },

    // ======================= АМЕРИКА (35 государств) =======================
    { id: "US", name: "США", nameEnglish: "United States", capital: "Вашингтон", capitalEnglish: "Washington, D.C.", region: "Америка", alternativeNames: ["Соединённые Штаты Америки"], capitalAliases: [], capitalNote: "" },
    { id: "CA", name: "Канада", nameEnglish: "Canada", capital: "Оттава", capitalEnglish: "Ottawa", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "MX", name: "Мексика", nameEnglish: "Mexico", capital: "Мехико", capitalEnglish: "Mexico City", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GT", name: "Гватемала", nameEnglish: "Guatemala", capital: "Гватемала", capitalEnglish: "Guatemala City", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BZ", name: "Белиз", nameEnglish: "Belize", capital: "Бельмопан", capitalEnglish: "Belmopan", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SV", name: "Сальвадор", nameEnglish: "El Salvador", capital: "Сан-Сальвадор", capitalEnglish: "San Salvador", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "HN", name: "Гондурас", nameEnglish: "Honduras", capital: "Тегусигальпа", capitalEnglish: "Tegucigalpa", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "NI", name: "Никарагуа", nameEnglish: "Nicaragua", capital: "Манагуа", capitalEnglish: "Managua", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CR", name: "Коста-Рика", nameEnglish: "Costa Rica", capital: "Сан-Хосе", capitalEnglish: "San Jose", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "PA", name: "Панама", nameEnglish: "Panama", capital: "Панама", capitalEnglish: "Panama City", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CU", name: "Куба", nameEnglish: "Cuba", capital: "Гавана", capitalEnglish: "Havana", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "JM", name: "Ямайка", nameEnglish: "Jamaica", capital: "Кингстон", capitalEnglish: "Kingston", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "HT", name: "Гаити", nameEnglish: "Haiti", capital: "Порт-о-Пренс", capitalEnglish: "Port-au-Prince", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "DO", name: "Доминиканская Республика", nameEnglish: "Dominican Republic", capital: "Санто-Доминго", capitalEnglish: "Santo Domingo", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BS", name: "Багамские Острова", nameEnglish: "Bahamas", capital: "Нассау", capitalEnglish: "Nassau", region: "Америка", alternativeNames: ["Багамы"], capitalAliases: [], capitalNote: "" },
    { id: "BB", name: "Барбадос", nameEnglish: "Barbados", capital: "Бриджтаун", capitalEnglish: "Bridgetown", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AG", name: "Антигуа и Барбуда", nameEnglish: "Antigua and Barbuda", capital: "Сент-Джонс", capitalEnglish: "Saint John's", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "DM", name: "Доминика", nameEnglish: "Dominica", capital: "Розо", capitalEnglish: "Roseau", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GD", name: "Гренада", nameEnglish: "Grenada", capital: "Сент-Джорджес", capitalEnglish: "Saint George's", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KN", name: "Сент-Китс и Невис", nameEnglish: "Saint Kitts and Nevis", capital: "Бастер", capitalEnglish: "Basseterre", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "LC", name: "Сент-Люсия", nameEnglish: "Saint Lucia", capital: "Кастри", capitalEnglish: "Castries", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "VC", name: "Сент-Винсент и Гренадины", nameEnglish: "Saint Vincent and the Grenadines", capital: "Кингстаун", capitalEnglish: "Kingstown", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "TT", name: "Тринидад и Тобаго", nameEnglish: "Trinidad and Tobago", capital: "Порт-оф-Спейн", capitalEnglish: "Port of Spain", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BR", name: "Бразилия", nameEnglish: "Brazil", capital: "Бразилиа", capitalEnglish: "Brasilia", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "AR", name: "Аргентина", nameEnglish: "Argentina", capital: "Буэнос-Айрес", capitalEnglish: "Buenos Aires", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "CL", name: "Чили", nameEnglish: "Chile", capital: "Сантьяго", capitalEnglish: "Santiago", region: "Америка", alternativeNames: [], capitalAliases: ["Вальпараисо"], capitalNote: "Сантьяго — официальная столица, но Национальный конгресс Чили заседает в Вальпараисо." },
    { id: "CO", name: "Колумбия", nameEnglish: "Colombia", capital: "Богота", capitalEnglish: "Bogota", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "PE", name: "Перу", nameEnglish: "Peru", capital: "Лима", capitalEnglish: "Lima", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "VE", name: "Венесуэла", nameEnglish: "Venezuela", capital: "Каракас", capitalEnglish: "Caracas", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "EC", name: "Эквадор", nameEnglish: "Ecuador", capital: "Кито", capitalEnglish: "Quito", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "BO", name: "Боливия", nameEnglish: "Bolivia", capital: "Сукре", capitalEnglish: "Sucre", region: "Америка", alternativeNames: [], capitalAliases: ["Ла-Пас"], capitalNote: "Сукре — конституционная и судебная столица Боливии; в Ла-Пасе находятся резиденция президента, правительство и парламент." },
    { id: "PY", name: "Парагвай", nameEnglish: "Paraguay", capital: "Асунсьон", capitalEnglish: "Asuncion", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "UY", name: "Уругвай", nameEnglish: "Uruguay", capital: "Монтевидео", capitalEnglish: "Montevideo", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "GY", name: "Гайана", nameEnglish: "Guyana", capital: "Джорджтаун", capitalEnglish: "Georgetown", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SR", name: "Суринам", nameEnglish: "Suriname", capital: "Парамарибо", capitalEnglish: "Paramaribo", region: "Америка", alternativeNames: [], capitalAliases: [], capitalNote: "" },

    // ======================= ОКЕАНИЯ (14 государств) =======================
    { id: "AU", name: "Австралия", nameEnglish: "Australia", capital: "Канберра", capitalEnglish: "Canberra", region: "Океания", alternativeNames: ["Австралийский Союз"], capitalAliases: [], capitalNote: "" },
    { id: "NZ", name: "Новая Зеландия", nameEnglish: "New Zealand", capital: "Веллингтон", capitalEnglish: "Wellington", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "PG", name: "Папуа — Новая Гвинея", nameEnglish: "Papua New Guinea", capital: "Порт-Морсби", capitalEnglish: "Port Moresby", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "FJ", name: "Фиджи", nameEnglish: "Fiji", capital: "Сува", capitalEnglish: "Suva", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "SB", name: "Соломоновы Острова", nameEnglish: "Solomon Islands", capital: "Хониара", capitalEnglish: "Honiara", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "VU", name: "Вануату", nameEnglish: "Vanuatu", capital: "Порт-Вила", capitalEnglish: "Port Vila", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "WS", name: "Самоа", nameEnglish: "Samoa", capital: "Апиа", capitalEnglish: "Apia", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "KI", name: "Кирибати", nameEnglish: "Kiribati", capital: "Южная Тарава", capitalEnglish: "South Tarawa", region: "Океания", alternativeNames: [], capitalAliases: ["Тарава"], capitalNote: "" },
    { id: "TO", name: "Тонга", nameEnglish: "Tonga", capital: "Нукуалофа", capitalEnglish: "Nuku'alofa", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "FM", name: "Микронезия", nameEnglish: "Micronesia", capital: "Паликир", capitalEnglish: "Palikir", region: "Океания", alternativeNames: ["Федеративные Штаты Микронезии"], capitalAliases: [], capitalNote: "" },
    { id: "MH", name: "Маршалловы Острова", nameEnglish: "Marshall Islands", capital: "Маджуро", capitalEnglish: "Majuro", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "PW", name: "Палау", nameEnglish: "Palau", capital: "Нгерулмуд", capitalEnglish: "Ngerulmud", region: "Океания", alternativeNames: [], capitalAliases: ["Корор"], capitalNote: "Нгерулмуд — официальная столица с 2006 года; крупнейший город — Корор." },
    { id: "TV", name: "Тувалу", nameEnglish: "Tuvalu", capital: "Фунафути", capitalEnglish: "Funafuti", region: "Океания", alternativeNames: [], capitalAliases: [], capitalNote: "" },
    { id: "NR", name: "Науру", nameEnglish: "Nauru", capital: "Ярен", capitalEnglish: "Yaren", region: "Океания", alternativeNames: ["Республика Науру"], capitalAliases: [], capitalNote: "У Науру нет официальной столицы; округ Ярен является фактическим административным центром, где расположен парламент." }
  ];

  // Формируем нормализованную коллекцию с привязкой к SVG-файлу флага
  const COUNTRIES = COUNTRIES_RAW.map(function (item) {
    const codeLower = item.id.toLowerCase();
    return {
      id: item.id,
      name: item.name,
      nameEnglish: item.nameEnglish,
      capital: item.capital.trim(),
      capitalEnglish: item.capitalEnglish.trim(),
      region: item.region,
      flag: codeLower + ".svg",
      flagPath: "assets/flags/" + codeLower + ".svg",
      alternativeNames: Array.isArray(item.alternativeNames) ? item.alternativeNames : [],
      capitalAliases: Array.isArray(item.capitalAliases) ? item.capitalAliases : [],
      capitalNote: item.capitalNote || ""
    };
  });

  // Индекс по ID
  const COUNTRY_BY_ID = {};
  COUNTRIES.forEach(function (c) {
    COUNTRY_BY_ID[c.id] = c;
  });

  /**
   * Автоматическая проверка целостности географической базы данных (Раздел 7.4 и 19.4)
   */
  function verifyGeographicDatabase() {
    const errors = [];
    const seenIds = new Set();
    const seenNames = new Set();

    if (COUNTRIES.length !== 195) {
      errors.push("Ожидалось ровно 195 государств, найдено: " + COUNTRIES.length);
    }

    COUNTRIES.forEach(function (country, idx) {
      if (!country.id || typeof country.id !== "string" || country.id.length !== 2) {
        errors.push("Некорректный ID у записи #" + idx);
      }
      if (seenIds.has(country.id)) {
        errors.push("Дублирующийся ID государства: " + country.id);
      }
      seenIds.add(country.id);

      if (!country.name || typeof country.name !== "string") {
        errors.push("Отсутствует название у государства: " + country.id);
      }
      if (seenNames.has(country.name)) {
        errors.push("Дублирующееся название государства: " + country.name);
      }
      seenNames.add(country.name);

      if (!country.capital || typeof country.capital !== "string") {
        errors.push("Отсутствует столица у государства: " + country.name);
      }
      if (!country.flag || !country.flag.endsWith(".svg")) {
        errors.push("Некорректная привязка флага у государства: " + country.name);
      }
    });

    return {
      valid: errors.length === 0,
      totalCountries: COUNTRIES.length,
      errors: errors
    };
  }

  global.GeoData = {
    COUNTRIES: COUNTRIES,
    COUNTRY_BY_ID: COUNTRY_BY_ID,
    verifyGeographicDatabase: verifyGeographicDatabase
  };
})(window);
