# Участие в разработке / Contributing to Voprosimus

[Русский](#русский) · [English](#english)

---

## Русский

Спасибо за интерес к развитию Voprosimus. Приветствуются сообщения о воспроизводимых ошибках, тестовые сценарии, улучшения документации и Pull Request с понятной областью изменений.

### Перед созданием Issue

- Проверьте, нет ли уже обращения с такой же проблемой или предложением.
- Для сообщения об ошибке укажите браузер и его версию, операционную систему, шаги воспроизведения, ожидаемое и фактическое поведение, а также относящиеся к проблеме ошибки консоли.
- Не публикуйте в Issue личные данные, SDP-приглашения и ответы подключения, TURN-учётные данные или другие секреты.

### Подготовка среды разработки

1. Установите Node.js 22 или новее.
2. Получите копию репозитория через fork или clone.
3. Выполните `npm start` и откройте адрес локального сервера, который будет выведен в терминале.
4. Перед отправкой Pull Request выполните `npm run check`.

Сторонние npm-зависимости, этап компиляции и сборщик проекта не требуются.

### Правила проекта

- Используйте относительные пути к ресурсам браузерной части. Приложение является статическим сайтом и должно работать из корневого каталога и из подкаталога.
- Сохраняйте порядок подключения классических скриптов в `index.html`. Многие файлы добавляют API в глобальный объект `window` и не являются ES-модулями.
- Размещайте вопросы и переводы в существующих файлах категорий и локализации. Не смешивайте автоматически формируемые данные с кодом времени выполнения.
- Делайте изменения узкими и понятными. При изменении поведения добавляйте или обновляйте регрессионный тест.
- Используйте описательные имена файлов и кодировку UTF-8. Для исходных файлов предпочтительны окончания строк LF.
- Не добавляйте в коммиты учётные данные, частные приглашения, пользовательские данные, локальные настройки редактора или временные результаты тестов.

### Контрольный список Pull Request

- [ ] Изменение имеет понятное описание и обоснование.
- [ ] `npm run check` завершается успешно.
- [ ] Для нового или изменённого поведения добавлены регрессионные проверки, если это практически возможно.
- [ ] Пользовательские тексты обновлены на русском и английском языках.
- [ ] Проверены относительные пути и порядок подключения скриптов в `index.html`.
- [ ] При необходимости обновлена документация о сетевом режиме и приватности.

Для существенных изменений игрового процесса укажите шаги ручной проверки и известные ограничения отдельных браузеров.

---

## English

Thank you for helping improve Voprosimus. Reproducible bug reports, test cases, documentation improvements, and focused pull requests are welcome.

### Before opening an issue

- Search existing issues for the same problem or request.
- For a bug report, include the browser and its version, operating system, reproduction steps, expected and actual behaviour, and any relevant console errors.
- Do not publish personal information, SDP connection offers or answers, TURN credentials, or other secrets in an issue.

### Development setup

1. Install Node.js 22 or newer.
2. Obtain a copy of the repository through a fork or clone.
3. Run `npm start` and open the local server address printed in the terminal.
4. Run `npm run check` before submitting a pull request.

The project does not require third-party npm dependencies, compilation, or a build tool.

### Project conventions

- Keep browser-facing asset paths relative. The app is a static site and should work from both the root path and a subdirectory.
- Preserve the dependency order of classic scripts in `index.html`. Many files attach APIs to the global `window` object and are not ES modules.
- Keep questions and translations in the existing category and localization files. Do not mix generated data with runtime logic.
- Keep changes focused and easy to review. Add or update a regression test when changing behaviour.
- Use descriptive file names and UTF-8 text. Prefer LF line endings for source files.
- Do not commit credentials, private invitations, user data, local editor settings, or temporary test output.

### Pull request checklist

- [ ] The change has a clear description and rationale.
- [ ] `npm run check` passes.
- [ ] New or changed behaviour has regression coverage where practical.
- [ ] User-facing text is updated in both Russian and English.
- [ ] Relative asset paths and script loading order in `index.html` have been checked.
- [ ] Networking and privacy documentation is updated when relevant.

For substantial gameplay changes, include manual test steps and note any browser-specific limitations.
