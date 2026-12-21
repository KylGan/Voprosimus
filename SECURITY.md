# Политика безопасности / Security Policy

[Русский](#русский) · [English](#english)

---

## Русский

### Поддерживаемая версия

Исправления безопасности предполагаются для последней версии в основной ветке репозитория. Отдельные релизные ветки и гарантированные сроки поддержки версий пока не объявлены.

### Как сообщить об уязвимости

Пожалуйста, не публикуйте сведения об эксплуатируемых уязвимостях в открытых GitHub Issues. Используйте функцию GitHub **Report a vulnerability** на вкладке **Security**, если в репозитории включена приватная отправка сообщений об уязвимостях.

Если эта функция недоступна, свяжитесь с владельцем репозитория приватным способом, опубликованным в его профиле GitHub. Не раскрывайте технические подробности публично до согласования безопасного канала связи.

В сообщении укажите затронутый файл или компонент, возможное влияние проблемы и краткие шаги для её воспроизведения. Не включайте персональные данные реальных пользователей, частные SDP-приглашения и ответы подключения или действующие TURN-учётные данные.

### Примечание о приватности сетевого режима

Сетевой режим создаёт прямое WebRTC-соединение между участниками. В зависимости от настроек браузера и сети другой участник может узнать ваш публичный IP-адрес. Подключайтесь только к людям, которым доверяете. TURN-учётные данные должны быть краткоживущими и никогда не должны попадать в репозиторий.

---

## English

### Supported versions

Security fixes are intended for the latest version on the repository's default branch. Separate release branches and version-specific support guarantees have not been announced.

### Reporting a vulnerability

Please do not disclose exploitable vulnerabilities in public GitHub Issues. Use GitHub's **Report a vulnerability** feature in the **Security** tab if private vulnerability reporting is enabled for this repository.

If that feature is unavailable, contact the repository owner privately through a contact method published on their GitHub profile. Do not disclose technical details publicly before a private reporting channel has been agreed upon.

Include the affected file or component, the potential impact, and concise reproduction steps. Do not include real users' personal data, private SDP connection offers or answers, or active TURN credentials.

### Multiplayer privacy note

The online mode creates a direct WebRTC connection between participants. Depending on browser and network configuration, the other participant may learn your public IP address. Connect only to people you trust. TURN credentials must be short-lived and must never be committed to this repository.
