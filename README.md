# Вопросимус / Voprosimus

**Билингвальная браузерная интеллектуальная викторина** для одиночной игры, матчей с ботом, дуэлей на одном устройстве и сетевой игры по WebRTC P2P.

[Русский](#русский) · [English](#english)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Русский

### О проекте

**Вопросимус (Voprosimus)** — браузерная интеллектуальная игра, в которой участники отвечают на вопросы и выполняют задания из разных областей знаний. Игра поддерживает одиночный режим, матчи против компьютерного соперника, дуэли двух игроков на одном устройстве и сетевые матчи между двумя игроками.

Проект создан на HTML, CSS и JavaScript. Для запуска не требуются сторонние npm-пакеты, сборщик или обязательный backend-сервер.

### Игровые режимы

- **Соло:** игра одного участника.
- **Против бота:** матч с настраиваемым компьютерным соперником.
- **Локальная дуэль:** два игрока используют одно устройство.
- **Сетевая дуэль:** два игрока соединяются напрямую через WebRTC P2P.

### Категории и задания

В игре представлены 10 категорий знаний:

1. Астрономия.
2. Биология.
3. География.
4. История.
5. Информатика.
6. Математика.
7. Физика.
8. Химия.
9. Литература.
10. Логика.

Банк содержит **2 780 вопросов и заданий**. В игре используются обычные вопросы, задания с несколькими правильными ответами, задания на последовательность и математические задания.

Дополнительные игровые механики включают специальные раунды, секретные задания, способности, риск-механики, серии матчей и режим личного банка времени.

### Возможности

- Русский и английский языки интерфейса и игрового контента.
- Несколько тем оформления и настройка звука.
- Переназначаемые клавиши управления.
- Настраиваемые правила, таймеры, сложность и форматы матчей.
- Сохранение пользовательских настроек и отдельных локальных профилей в браузере.
- Статистика текущего матча и аналитика результатов.
- Автоматические проверки логики, данных, локализации и основных интерфейсных сценариев.

### Локальный запуск

Требуется современный браузер. Для запуска через встроенный локальный сервер нужен **Node.js 22 или новее**.

```bash
npm start
```

Откройте в браузере:

```text
http://127.0.0.1:4173/
```

Для остановки сервера нажмите `Ctrl+C` в терминале.

Альтернативный вариант при установленном Python 3:

```bash
python -m http.server 8000
```

После этого откройте `http://127.0.0.1:8000/`. В Windows также можно запустить `start-game-windows.bat`: скрипт использует Python Launcher (`py -3`), запускает локальный сервер и открывает игру в браузере.

### Разработка и тестирование

Внешние npm-зависимости не требуются. Команды проекта:

| Команда | Назначение |
|---|---|
| `npm start` | Запуск локального HTTP-сервера |
| `npm test` | Запуск полного набора автоматических проверок |
| `npm run check:syntax` | Проверка синтаксиса JavaScript |
| `npm run check` | Проверка синтаксиса и запуск всех тестов |

Тесты находятся в каталоге `tests/`. Для добавления регрессионной проверки используйте имя файла `tests/validate-<feature>.js`: общий runner автоматически находит такие файлы.

GitHub Actions настроен на запуск `npm run check` при push, pull request и вручную. CI проверяет проект на Node.js 22, 24 и 26.

### Сетевая игра: архитектура и ограничения

Сетевой режим использует **WebRTC DataChannel** для прямой передачи данных между двумя браузерами. Для установления соединения игроки вручную обмениваются SDP-приглашением и ответом.

В текущую поставку включён публичный STUN Google. Собственный сервер сигнализации и TURN-сервер в проект не входят. При необходимости TURN-сервер можно передать через `window.VOPROSIMUS_TURN_SERVERS` до загрузки `js/network.js`; для публичного развёртывания следует использовать краткоживущие учётные данные, выдаваемые серверной частью.

Ограничения сетевого режима:

- Прямое P2P-соединение может не установиться из-за NAT, firewall или сетевых ограничений.
- Без TURN-ретранслятора доступность соединения зависит от сети обоих участников.
- WebRTC P2P может раскрыть собеседнику ваш **публичный IP-адрес**. Подключайтесь только к людям, которым доверяете.
- При окончательном отказе или закрытии соединения может потребоваться создать новое приглашение и повторить обмен данными подключения.
- Встроенного автоматического подбора соперников и централизованной системы комнат нет.

Не публикуйте SDP-приглашения, ответы подключения и временные TURN-credentials. Не добавляйте постоянные секреты в открытый репозиторий.

### Хранение данных и другие ограничения

- Настройки и отдельные локальные профили хранятся в `localStorage` браузера. Они не синхронизируются между устройствами или разными браузерами. Очистка данных сайта может удалить эти сохранения.
- Статистика матча и статистика открытой сессии рассчитываются в памяти приложения. Сессионные показатели сохраняются между матчами в пределах одной открытой страницы, но сбрасываются после перезагрузки.
- В проекте нет пользовательских аккаунтов, облачного сохранения, централизованной базы данных или серверного рейтинга.
- Игровая логика выполняется на стороне клиента. Отдельного авторитетного игрового сервера, который проверяет результаты сетевых матчей, нет; поэтому текущую версию не следует считать защищённой соревновательной платформой с серверной античит-системой.
- Приложение использует обычные JavaScript-файлы, подключённые в определённом порядке через `index.html`. Порядок подключений важен: скрипты используют общие глобальные объекты. Изменять порядок следует только вместе с проверкой зависимостей и тестов.
- Автоматические тесты запускаются в Node.js и не заменяют ручную проверку приложения в целевых браузерах, на мобильных устройствах и в сетях с разными настройками NAT/firewall.

База вопросов проходит автоматические проверки структуры и локализации. Это не заменяет редакционную проверку фактической точности, актуальности и однозначности формулировок каждого задания.

### Структура проекта

```text
.
├── .github/                # GitHub Actions, шаблоны Issues и Pull Request
├── assets/                 # favicon и локальные ресурсы
├── css/                    # стили приложения
├── js/                     # игровые модули, данные и локализация
│   └── categories/         # вопросы по категориям
├── tests/                  # автоматические проверки
├── tools/                  # локальный сервер и служебные скрипты
├── index.html              # точка входа приложения
├── package.json            # команды проекта
├── README.md               # документация
├── CONTRIBUTING.md         # правила участия в разработке
├── SECURITY.md             # политика безопасности
└── LICENSE                 # лицензия MIT
```

### Участие в проекте

Сообщения об ошибках и предложения по улучшению можно отправлять через GitHub Issues. Перед созданием обращения проверьте, не существует ли уже похожего. Правила разработки описаны в [CONTRIBUTING.md](CONTRIBUTING.md), сведения о безопасности — в [SECURITY.md](SECURITY.md).

### Лицензия

Проект распространяется по лицензии [MIT](LICENSE). Она разрешает использовать, копировать, изменять, объединять, публиковать, распространять, сублицензировать и продавать копии проекта при сохранении уведомления об авторских правах и текста лицензии. Полные условия и отказ от гарантий приведены в файле `LICENSE`.

---

## English

### About

**Voprosimus** is a bilingual browser-based quiz game. Players answer questions and complete tasks across multiple knowledge areas. The game supports solo play, matches against a configurable bot, two-player duels on one device, and direct peer-to-peer online matches.

The project is built with HTML, CSS, and JavaScript. It does not require third-party npm packages, a build tool, or a mandatory backend server.

### Game modes

- **Solo:** one player plays independently.
- **Bot match:** play against a configurable computer opponent.
- **Local duel:** two players share one device.
- **Online duel:** two players connect directly through WebRTC P2P.

### Categories and question types

The game includes 10 knowledge categories: Astronomy, Biology, Geography, History, Computer Science, Mathematics, Physics, Chemistry, Literature, and Logic.

The question bank contains **2,780 questions and tasks**, including standard questions, multiple-answer tasks, sequence tasks, and mathematical challenges. Additional mechanics include special rounds, secret assignments, abilities, risk mechanics, match series, and a personal time-bank mode.

### Features

- Russian and English interface and game content.
- Multiple visual themes and audio settings.
- Remappable keyboard controls.
- Configurable rules, timers, difficulty, and match formats.
- Browser-based storage for settings and separate local profiles.
- Current-match statistics and match analytics.
- Automated checks for game logic, data, localization, and key interface scenarios.

### Run locally

A modern browser is required. The included development server requires **Node.js 22 or newer**.

```bash
npm start
```

Open `http://127.0.0.1:4173/` in your browser. Press `Ctrl+C` in the terminal to stop the server.

Alternatively, with Python 3 installed:

```bash
python -m http.server 8000
```

Then open `http://127.0.0.1:8000/`. On Windows, `start-game-windows.bat` can also be used; it relies on the Python Launcher (`py -3`), starts a local server, and opens the game in a browser.

### Development and tests

No third-party npm dependencies are required. Available commands:

| Command | Purpose |
|---|---|
| `npm start` | Start the local HTTP server |
| `npm test` | Run the automated test suite |
| `npm run check:syntax` | Check JavaScript syntax |
| `npm run check` | Check syntax and run all tests |

Tests are located in `tests/`. Add regression checks as `tests/validate-<feature>.js`; the test runner discovers matching files automatically.

GitHub Actions runs `npm run check` on pushes, pull requests, and manual dispatches. CI uses Node.js 22, 24, and 26.

### Networking: architecture and limitations

Online matches use **WebRTC DataChannel** for direct data transfer between two browsers. Players manually exchange an SDP offer and answer to establish the connection.

The project includes the public Google STUN server. It does not include its own signaling server or a TURN server. A TURN server can be supplied through `window.VOPROSIMUS_TURN_SERVERS` before `js/network.js` loads. For public deployments, use short-lived credentials issued by a backend service.

Known limitations:

- A direct P2P connection may fail because of NAT, firewall, or network restrictions.
- Without a TURN relay, connection availability depends on both players' networks.
- WebRTC P2P may expose your **public IP address** to the other participant. Connect only to people you trust.
- After a final connection failure or channel closure, players may need to create a new invitation and exchange connection data again.
- There is no built-in matchmaking service or centralized room directory.

Do not publish SDP offers/answers or temporary TURN credentials. Never commit permanent secrets to a public repository.

### Data storage and other limitations

- Settings and separate local profiles are stored in the browser's `localStorage`. They are not synchronized across devices or browsers, and clearing site data may remove them.
- Match statistics and open-session statistics are held in application memory. Session statistics persist between matches while the page remains open, but are reset when the page is reloaded.
- The project does not include user accounts, cloud saves, a centralized database, or a server-side leaderboard.
- Game logic runs on the client. There is no authoritative game server that independently verifies online match results, so this version should not be considered a server-protected competitive platform with server-side anti-cheat.
- The application uses regular JavaScript files loaded in a specific order by `index.html`. The order matters because scripts share global objects. Change it only after checking dependencies and running the test suite.
- Automated tests run in Node.js. They do not replace manual testing in target browsers, on mobile devices, or across networks with different NAT/firewall configurations.

Automated checks validate question-bank structure and localization. They do not replace editorial review of the factual accuracy, freshness, and clarity of every question.

### Project structure

```text
.
├── .github/                # GitHub Actions, issue and pull request templates
├── assets/                 # favicon and local assets
├── css/                    # application styles
├── js/                     # game modules, data, and localization
│   └── categories/         # category question banks
├── tests/                  # automated checks
├── tools/                  # local server and utility scripts
├── index.html              # application entry point
├── package.json            # project commands
├── README.md               # documentation
├── CONTRIBUTING.md         # contribution guidelines
├── SECURITY.md             # security policy
└── LICENSE                 # MIT license
```

### Contributing

Bug reports and feature proposals can be submitted through GitHub Issues. Check for an existing report before opening a new one. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and [SECURITY.md](SECURITY.md) for security reporting.

### License

This project is distributed under the [MIT License](LICENSE). The license permits use, copying, modification, merging, publication, distribution, sublicensing, and sale of copies, provided that the copyright notice and license text are retained. The complete terms and warranty disclaimer are included in `LICENSE`.
