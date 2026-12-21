# Вопросимус / Voprosimus

**Билингвальная браузерная интеллектуальная викторина** для одиночной игры, матчей с ботом, дуэлей на одном устройстве и сетевых матчей через WebRTC P2P.

[Русский](#русский) · [English](#english)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Русский

### О проекте

**Вопросимус (Voprosimus)** — браузерная интеллектуальная игра, в которой участники отвечают на вопросы и выполняют задания из разных областей знаний. Игра поддерживает одиночный режим, матчи против компьютерного соперника, дуэли двух игроков на одном устройстве и сетевые матчи между двумя игроками.

Проект создан на HTML, CSS и JavaScript. Для запуска не требуются сторонние npm-пакеты, сборщик или обязательный backend-сервер.

### Игровые режимы

- **Соло:** один участник играет самостоятельно.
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

Банк содержит **2 780 вопросов и заданий**. В игре используются обычные вопросы, задания с несколькими правильными ответами, задания на последовательность и математические задания. Дополнительные механики включают специальные раунды, секретные задания, способности, механику риска, серии матчей и режим личного банка времени.

### Возможности

- Русский и английский языки интерфейса и игрового контента.
- Несколько тем оформления и настройки звука.
- Переназначаемые клавиши управления.
- Настраиваемые правила, таймеры, сложность и форматы матчей.
- Сохранение настроек и отдельных локальных профилей в браузере.
- Статистика текущего матча и аналитика результатов.
- Автоматические проверки игровой логики, данных, локализации и основных сценариев интерфейса.

### Локальный запуск

Требуется современный браузер. Для встроенного локального сервера на Node.js требуется **Node.js 22 или новее**.

```bash
npm start
```

Откройте в браузере `http://127.0.0.1:4173/`. Для остановки сервера нажмите `Ctrl+C` в терминале.

Альтернативный вариант при установленном Python 3:

```bash
python -m http.server 8000
```

Затем откройте `http://127.0.0.1:8000/`. В Windows также можно запустить `start-game-windows.bat`: для него требуются Python 3 и Python Launcher (`py`). Скрипт запускает локальный сервер и открывает игру в браузере.

### Разработка и тестирование

Сторонние npm-зависимости не требуются. Доступные команды:

| Команда | Назначение |
|---|---|
| `npm start` | Запуск локального HTTP-сервера на Node.js |
| `npm test` | Запуск набора автоматических регрессионных тестов |
| `npm run check:syntax` | Проверка синтаксиса JavaScript |
| `npm run check` | Проверка синтаксиса и запуск всех тестов |

Тесты находятся в каталоге `tests/`. Общий запускатель автоматически находит файлы с именами `validate-*.js`.

GitHub Actions запускает `npm run check` при отправке изменений (`push`), создании или обновлении Pull Request, а также вручную. CI проверяет проект на Node.js 22, 24 и 26.

### Сетевая игра: архитектура и ограничения

Сетевой режим использует **WebRTC DataChannel** для прямой передачи данных между двумя браузерами. Для установления соединения игроки вручную обмениваются SDP-приглашением и ответом.

В проекте настроен публичный STUN-сервер Google. Собственный сервер сигнализации и TURN-сервер в комплект не входят. TURN-сервер можно передать через `window.VOPROSIMUS_TURN_SERVERS` до загрузки `js/network.js`. Для публичного развёртывания используйте TURN с краткоживущими учётными данными, выдаваемыми серверной частью.

Известные ограничения сетевого режима:

- Прямое P2P-соединение может не установиться из-за NAT, firewall или сетевых ограничений.
- Без TURN-ретранслятора доступность соединения зависит от сетевых условий у обоих игроков.
- WebRTC P2P может раскрыть другому участнику ваш **публичный IP-адрес**. Подключайтесь только к людям, которым доверяете.
- После окончательного сбоя или закрытия соединения может потребоваться создать новое приглашение и повторить обмен данными подключения.
- Встроенного автоматического подбора соперников и централизованного каталога комнат нет.

Не публикуйте SDP-приглашения, ответы подключения и временные TURN-учётные данные. Не добавляйте постоянные секреты в открытый репозиторий.

### Хранение данных и другие ограничения

- Настройки и отдельные локальные профили хранятся в `localStorage` браузера. Они не синхронизируются между устройствами или разными браузерами. Очистка данных сайта может удалить эти сохранения.
- Статистика текущего матча и всей открытой сессии хранится в памяти приложения. Сессионная статистика сохраняется между матчами, пока страница остаётся открытой, но сбрасывается после перезагрузки.
- В проекте нет пользовательских аккаунтов, облачного сохранения, централизованной базы данных или серверного рейтинга.
- Игровая логика выполняется на стороне клиента. Отдельного авторитетного игрового сервера, который независимо проверяет результаты сетевых матчей, нет. Поэтому текущую версию не следует считать соревновательной платформой с серверной проверкой результатов и античит-системой.
- Приложение использует обычные JavaScript-файлы, подключённые через `index.html` в определённом порядке. Порядок важен, поскольку скрипты используют общие глобальные объекты. Меняйте его только после проверки зависимостей и запуска тестов.
- Автоматические тесты запускаются в Node.js и не заменяют проверку приложения в целевых браузерах, на мобильных устройствах и в сетях с разными настройками NAT и firewall.

Автоматические проверки контролируют структуру банка вопросов и локализацию. Они не заменяют редакционную проверку фактической точности, актуальности и однозначности каждого задания.

### Структура проекта

```text
.
├── .github/                # GitHub Actions, шаблоны Issues и Pull Request
├── assets/                 # favicon и локальные ресурсы, включая флаги
├── css/                    # стили приложения
├── js/                     # игровые модули, данные и локализация
│   └── categories/         # банки вопросов по 10 категориям
├── tests/                  # автоматические проверки
├── tools/                  # локальный сервер и служебные скрипты
├── index.html              # точка входа приложения
├── package.json            # команды проекта и требование к Node.js
├── README.md               # основная документация
├── CONTRIBUTING.md         # правила участия в разработке
├── SECURITY.md             # политика безопасности
├── LICENSE                 # оригинальный текст лицензии MIT
└── LICENSE.ru.md           # неофициальный перевод лицензии MIT
```

### Участие в проекте

Сообщения об ошибках и предложения по улучшению можно отправлять через GitHub Issues. Перед созданием обращения проверьте, нет ли уже похожего. Правила разработки описаны в [CONTRIBUTING.md](CONTRIBUTING.md), сведения о сообщении об уязвимостях — в [SECURITY.md](SECURITY.md).

### Лицензия

Проект распространяется по [лицензии MIT](LICENSE). Файл `LICENSE` сохраняет стандартный английский текст лицензии. Для удобства доступен [неофициальный перевод на русский язык](LICENSE.ru.md); при расхождениях приоритет имеет оригинальный текст `LICENSE`.

---

## English

### About the project

**Voprosimus** is a browser-based quiz game in which players answer questions and complete tasks across multiple knowledge areas. It supports solo play, matches against a computer opponent, two-player duels on one device, and online matches between two players.

The project is built with HTML, CSS, and JavaScript. It does not require third-party npm packages, a build tool, or a mandatory backend server.

### Game modes

- **Solo:** one player plays independently.
- **Bot match:** play against a configurable computer opponent.
- **Local duel:** two players share one device.
- **Online duel:** two players connect directly through WebRTC P2P.

### Categories and question types

The game includes 10 knowledge categories:

1. Astronomy.
2. Biology.
3. Geography.
4. History.
5. Computer Science.
6. Mathematics.
7. Physics.
8. Chemistry.
9. Literature.
10. Logic.

The question bank contains **2,780 questions and tasks**. It includes standard questions, multiple-answer tasks, sequence tasks, and mathematical challenges. Additional mechanics include special rounds, secret assignments, abilities, risk mechanics, match series, and a personal time-bank mode.

### Features

- Russian and English interface and game content.
- Multiple visual themes and audio settings.
- Remappable keyboard controls.
- Configurable rules, timers, difficulty, and match formats.
- Browser storage for settings and separate local profiles.
- Current-match statistics and match analytics.
- Automated checks for game logic, data, localization, and key interface scenarios.

### Run locally

A modern browser is required. The included Node.js development server requires **Node.js 22 or newer**.

```bash
npm start
```

Open `http://127.0.0.1:4173/` in your browser. Press `Ctrl+C` in the terminal to stop the server.

Alternatively, with Python 3 installed:

```bash
python -m http.server 8000
```

Then open `http://127.0.0.1:8000/`. On Windows, you can also run `start-game-windows.bat`; it requires Python 3 and the Python Launcher (`py`). The script starts a local server and opens the game in a browser.

### Development and testing

No third-party npm dependencies are required. Available commands:

| Command | Purpose |
|---|---|
| `npm start` | Start the local Node.js HTTP server |
| `npm test` | Run the automated regression test suite |
| `npm run check:syntax` | Check JavaScript syntax |
| `npm run check` | Check syntax and run all tests |

Tests are located in `tests/`. The shared test runner automatically discovers files named `validate-*.js`.

GitHub Actions runs `npm run check` on pushes, when a Pull Request is opened or updated, and on manual dispatch. CI tests the project on Node.js 22, 24, and 26.

### Networking: architecture and limitations

Online matches use **WebRTC DataChannel** for direct data transfer between two browsers. Players manually exchange an SDP offer and answer to establish the connection.

The project is configured to use the public Google STUN server. It does not include its own signaling server or a TURN server. A TURN server can be supplied through `window.VOPROSIMUS_TURN_SERVERS` before `js/network.js` loads. For public deployments, use TURN with short-lived credentials issued by a backend service.

Known networking limitations:

- A direct P2P connection may fail because of NAT, firewall, or network restrictions.
- Without a TURN relay, connection availability depends on both players' network conditions.
- WebRTC P2P may expose your **public IP address** to the other participant. Connect only to people you trust.
- After a final connection failure or channel closure, players may need to create a new invitation and exchange connection data again.
- There is no built-in matchmaking service or centralized room directory.

Do not publish SDP offers, answers, or temporary TURN credentials. Never commit permanent secrets to a public repository.

### Data storage and other limitations

- Settings and separate local profiles are stored in the browser's `localStorage`. They are not synchronized across devices or browsers. Clearing site data may remove these saved settings and profiles.
- Current-match and open-session statistics are held in application memory. Session statistics persist between matches while the page remains open, but are reset when the page is reloaded.
- The project does not include user accounts, cloud saves, a centralized database, or a server-side leaderboard.
- Game logic runs on the client. There is no authoritative game server that independently verifies online match results. This version should therefore not be considered a competitive platform with server-side result verification or anti-cheat.
- The application uses regular JavaScript files loaded by `index.html` in a specific order. The order matters because scripts share global objects. Change it only after checking dependencies and running the tests.
- Automated tests run in Node.js. They do not replace testing in target browsers, on mobile devices, or across networks with different NAT and firewall configurations.

Automated checks validate question-bank structure and localization. They do not replace editorial review of the factual accuracy, freshness, and clarity of every task.

### Project structure

```text
.
├── .github/                # GitHub Actions, issue and pull request templates
├── assets/                 # favicon and local assets, including flags
├── css/                    # application styles
├── js/                     # game modules, data, and localization
│   └── categories/         # question banks for the 10 categories
├── tests/                  # automated checks
├── tools/                  # local server and utility scripts
├── index.html              # application entry point
├── package.json            # project commands and Node.js requirement
├── README.md               # main documentation
├── CONTRIBUTING.md         # contribution guidelines
├── SECURITY.md             # security policy
├── LICENSE                 # original MIT license text
└── LICENSE.ru.md           # unofficial Russian translation of the MIT license
```

### Contributing

Bug reports and feature proposals can be submitted through GitHub Issues. Check for an existing report before opening a new one. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and [SECURITY.md](SECURITY.md) for vulnerability reporting.

### License

This project is distributed under the [MIT License](LICENSE). The `LICENSE` file retains the standard English license text. An [unofficial Russian translation](LICENSE.ru.md) is provided for convenience; the original `LICENSE` text takes precedence in case of any discrepancy.
