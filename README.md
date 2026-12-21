# Вопросимус / Voprosimus

**Браузерная интеллектуальная викторина** для одиночной игры, матча с ботом, дуэли на одном устройстве и сетевой игры по WebRTC P2P.

[Русский](#русский) · [English](#english)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Русский

### Возможности

- **Три локальных формата:** одиночная игра, дуэль двух игроков за одним устройством и матч против настраиваемого бота.
- **Сетевая игра:** прямое WebRTC P2P-соединение с ручным обменом приглашением и ответом — без собственного игрового сервера и сервера сигнализации.
- **10 категорий знаний:** астрономия, биология, география, история, информатика, математика, физика, химия, литература и логика.
- **2 780 заданий**, включая обычные вопросы, задания с несколькими ответами и последовательностями.
- **Русский и английский языки**, несколько тем оформления, звук, переназначаемые клавиши и подробная статистика матчей.
- **Настраиваемые правила:** таймеры, серии, механики раундов, пресеты и отдельные профили для локальных режимов.

### Быстрый запуск

Требуется современный браузер. Для локального HTTP-сервера выберите один из вариантов:

**Вариант 1 — Node.js (Windows, macOS, Linux)**

```bash
npm start
```

Откройте адрес `http://127.0.0.1:4173/`. Для остановки сервера нажмите `Ctrl+C`.

**Вариант 2 — Python 3**

```bash
python -m http.server 8000
```

На Windows при установленном Python Launcher также можно запустить `start-game-windows.bat`: он проверит доступность порта, поднимет локальный сервер и откроет игру в браузере.

Игра также может открываться напрямую через `index.html`, но локальный HTTP-сервер — рекомендуемый способ запуска и проверки.

### Публикация в GitHub

1. Создайте на GitHub **пустой** репозиторий (не добавляйте к нему автоматически README, лицензию или `.gitignore` — они уже подготовлены здесь).
2. Распакуйте этот архив, откройте терминал в папке проекта и выполните:

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
   git push -u origin main
   ```

3. В настройках репозитория укажите краткое описание и при желании добавьте topics: `quiz`, `html5-game`, `javascript`, `webrtc`, `multiplayer`, `education`.

Для запуска игры непосредственно с GitHub можно отдельно включить GitHub Pages: приложение статическое и не требует сборки. Это необязательная настройка; сам репозиторий и CI работают без Pages.

### Сетевая игра и приватность

Сетевой режим использует WebRTC DataChannel. Игроки обмениваются SDP-приглашением и ответом вручную. Для обнаружения сетевых адресов настроен публичный STUN Google; собственного сервера сигнализации и TURN-сервера в проекте нет.

- Прямое соединение может быть недоступно из-за NAT или настроек firewall.
- WebRTC P2P может раскрыть собеседнику ваш публичный IP-адрес. Подключайтесь только к людям, которым доверяете.
- TURN можно настроить через `window.VOPROSIMUS_TURN_SERVERS` до загрузки `js/network.js`. Для надёжного публичного развёртывания используйте TURN-провайдера и краткоживущие credentials, выдаваемые серверной частью. Не добавляйте постоянные секреты в публичный репозиторий.
- Если канал окончательно закрывается или ICE переходит в `failed`, в текущей схеме потребуется создать новую комнату и повторно обменяться данными подключения.

Для сетевой игры используйте только соединения с людьми, которым доверяете; не публикуйте приглашения, ответы SDP и временные TURN-credentials.

### Разработка и тесты

Зависимости npm не требуются. Нужен Node.js 22 или новее.

```bash
npm start           # локальный сервер разработки
npm test            # полный набор автоматических проверок
npm run check:syntax # синтаксис всех JavaScript-файлов
npm run check       # синтаксис + полный набор тестов
```

Тесты запускаются непосредственно на Node.js и находятся в `tests/`. Для добавления регрессионной проверки создайте файл `tests/validate-<feature>.js`: общий runner автоматически найдёт его.

Перед отправкой pull request рекомендуется выполнить `npm run check` и вручную проверить основной пользовательский сценарий в браузере.

### Структура проекта

```text
.
├── assets/                 # favicon и локальные ресурсы
├── css/                    # стили приложения
├── js/                     # игровые модули, данные и локализация
│   └── categories/          # наборы вопросов по категориям
├── tests/                  # автономные регрессионные проверки
├── tools/                  # локальный сервер и служебные скрипты
├── .github/                # CI и шаблоны GitHub Issues
├── index.html              # точка входа приложения
├── package.json            # команды разработки без npm-зависимостей
└── start-game-windows.bat  # лаунчер для Windows
```

**Важно:** порядок `<script>`-подключений в конце `index.html` намеренный. Модули используют общие глобальные объекты, поэтому при добавлении или перестановке файлов сначала проверьте зависимости и запустите весь набор тестов.

### Участие в проекте

Сообщения об ошибках и предложения по улучшению можно отправлять через GitHub Issues. Перед созданием issue проверьте, не существует ли уже похожего обращения. Правила разработки описаны в [CONTRIBUTING.md](CONTRIBUTING.md), сведения о безопасности — в [SECURITY.md](SECURITY.md).

### Лицензия

Проект распространяется по лицензии [MIT](LICENSE). Она разрешает использовать, копировать, изменять, объединять, публиковать, распространять, сублицензировать и продавать копии проекта при сохранении уведомления об авторских правах и текста лицензии. Условия и отказ от гарантий приведены полностью в файле `LICENSE`.

---

## English

**Voprosimus** is a browser-based quiz game for solo play, matches against a configurable bot, two-player local duels, and peer-to-peer online matches.

### Features

- Solo mode, same-device two-player duels, and configurable bot matches.
- WebRTC P2P multiplayer with manual offer/answer exchange; no game server or signaling server is included.
- 10 knowledge categories and **2,780 questions/tasks**, including standard, multiple-answer, and sequence-based rounds.
- Russian and English UI, themes, audio, remappable keyboard controls, and match analytics.
- Configurable timers, match formats, round mechanics, presets, and per-mode local profiles.

### Run locally

Requires a modern browser. With Node.js 22 or newer:

```bash
npm start
```

Open `http://127.0.0.1:4173/` and press `Ctrl+C` to stop the server. Alternatively, use `python -m http.server 8000` or run `start-game-windows.bat` on Windows with Python 3 installed.

### Publish to GitHub

Create an empty GitHub repository, extract the archive, and run these commands from the project directory (replace the remote URL with your repository):

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Optionally enable GitHub Pages in the repository settings to host the static game. No build step is needed.

### Tests

No npm packages are required. Run `npm test` for the full regression suite, `npm run check:syntax` for JavaScript syntax checks, or `npm run check` for both.

### Networking and privacy

The online mode uses direct WebRTC DataChannel connections and manual SDP exchange. A public Google STUN server is configured; no TURN or signaling service is bundled. NAT/firewall rules may prevent direct connectivity. A peer-to-peer connection may expose your public IP address to the other participant. Share connection data only with trusted players, and never commit SDP data or temporary TURN credentials.

### Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). This project is distributed under the [MIT License](LICENSE), which permits use, copying, modification, distribution, sublicensing, and sale of copies, provided that the copyright and license notices are retained. The complete terms and warranty disclaimer are included in `LICENSE`.
