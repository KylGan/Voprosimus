/* Voprosimus language layer. Russian remains the source/default language. */
(function (global) {
  "use strict";

  const STORAGE_KEY = "voprosimus_language_v1";
  const translations = new Map();
  let sortedTranslationKeys = null;
  const phraseTranslations = new Map();
  const textRecords = new WeakMap();
  const attributeRecords = new WeakMap();
  let language = "ru";
  let observer = null;
  let applying = false;

  function normalize(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function addPairs(rows) {
    rows.forEach(function (pair) {
      if (Array.isArray(pair) && pair.length > 1) {
        translations.set(normalize(pair[0]), String(pair[1]));
        sortedTranslationKeys = null;
      }
    });
  }

  addPairs([
    ["Вопросимус — интеллектуальная дуэль для двух игроков", "Voprosimus — a knowledge duel for two players"],
    ["ВОПРОСИМУС", "VOPROSIMUS"],
    ["Вопросимус", "Voprosimus"],
    ["Интеллектуальная дуэль для двух игроков", "A knowledge duel for two players"],
    ["Интеллектуальная игра для одного или двух игроков. Проверьте знания и реакцию.", "A quiz game for one or two players. Test your knowledge and quick thinking."],
    ["Играть онлайн", "Play Online"], ["Играть", "Play"], ["Играть с ботом", "Play vs. CPU"], ["Играть по сети", "Play Online"],
    ["Играть в одиночку", "Play Solo"], ["Свой (соло)", "Solo Custom"], ["Свой (с ботом)", "CPU Custom"], ["Настройки", "Settings"], ["Правила игры", "How to Play"],
    ["Свой профиль: параметры матча задаются вручную и сохраняются отдельно для дуэли двух игроков.", "Custom profile: match parameters are configured manually and saved separately for two-player duels."],
    ["Свой профиль соло: настройки одиночной игры хранятся локально и отдельно от остальных режимов.", "Solo custom profile: your solo-game settings are saved locally and kept separate from other modes."],
    ["Свой профиль игры с ботом: настройки сохраняются локально и отдельно от остальных режимов.", "CPU custom profile: your bot-match settings are saved locally and kept separate from other modes."],
    ["Скрывать выбор соперника до завершения раунда", "Hide the opponent's selection until the round ends"],
    ["В дуо скрываются обе подсветки выбора; с ботом — только выбор компьютера.", "In local two-player mode, both selections stay hidden; against the CPU, only the CPU's selection is hidden."],
    ["Завершить матч", "End Match"], ["· пауза", "· pause"], ["· продолжить", "· resume"],
    ["Язык игры", "Game Language"],
    ["Выберите язык интерфейса, игровых сообщений и заданий. По умолчанию используется русский.", "Choose the language for the interface, game messages, and questions. Russian is selected by default."],
    ["Русский", "Russian"], ["English", "English"],

    ["Экран ручного P2P-подключения: приглашение/ответ передаются между игроками вручную.", "Manual peer-to-peer setup: players exchange an invitation and a response themselves."],
    ["Игра по сети", "Online Game"], ["← Назад в меню", "← Back to Menu"], ["← В главное меню", "← Main Menu"],
    ["Подключение к другу без игрового сервера", "Connect to a Friend — No Game Server Required"],
    ["Создатель комнаты отправляет приглашение. Второй игрок вставляет его сюда, получает ответ и отправляет его создателю. После подтверждения браузеры соединяются напрямую.", "The room host sends an invitation. The other player pastes it here, generates a response, and sends that response back to the host. Once confirmed, the browsers connect directly."],
    ["Создатель нажимает «Создать игру», выбирает свою сторону и отправляет приглашение.", "The host selects “Create Game”, chooses a side, and sends the invitation."],
    ["Второй игрок вставляет приглашение, нажимает «Подключиться к другу» и отправляет создателю сформированный ответ.", "The guest pastes the invitation, selects “Connect to Friend”, and sends the generated response to the host."],
    ["Создатель вставляет ответ в настройки матча и нажимает «Подтвердить подключение».", "The host pastes the response into the match setup and selects “Confirm Connection”."],
    ["Собственный игровой сервер, сервер сигнализации и TURN не используются; для установления прямого соединения применяется публичный STUN Google. Если NAT или firewall одной из сетей блокирует P2P, подключение может не состояться. В онлайне порог одновременного ответа адаптируется к задержке связи (10–150 мс); локальный режим сохраняет 10 мс.", "The game does not use a dedicated game server, signalling server, or TURN relay. A public Google STUN server is used to establish a direct connection. A network's NAT or firewall may prevent a peer-to-peer connection. Online simultaneous-answer tolerance adapts to network latency (10–150 ms); local matches use a fixed 10 ms threshold."],
    ["Приватность:", "Privacy:"],
    ["прямое WebRTC-соединение может раскрыть вашему собеседнику публичный IP-адрес. Подключайтесь только к человеку, которому доверяете, и не пересылайте приглашение незнакомым людям.", "A direct WebRTC connection may reveal your public IP address to the other player. Connect only with people you trust, and do not share invitations with strangers."],
    ["Приглашение от создателя комнаты", "Room Invitation"], ["Подключиться к другу", "Connect to Friend"], ["Создать игру", "Create Game"],
    ["Чтобы пригласить друга, создайте игру. Чтобы присоединиться — вставьте приглашение.", "Create a game to invite a friend. To join a game, paste the invitation here."],
    ["Ваш ответ для создателя комнаты", "Your Response for the Host"], ["Скопировать ответ", "Copy Response"],
    ["Отправьте этот текст создателю. Подключение завершится, когда он вставит ответ в свою комнату.", "Send this text to the host. The connection will be established when they paste the response into their room."],
    ["Настройка матча", "Match Setup"], ["Начать Дуэль →", "Start Duel →"],
    ["Сетевая комната · приглашение", "Online Room · Invitation"], ["Создаём приглашение…", "Creating invitation…"],
    ["Какой стороной будете играть вы?", "Which side will you play on?"], ["Левый игрок", "Player 1"], ["Правый игрок", "Player 2"],
    ["Подключившийся игрок автоматически получит противоположную сторону. Изменение стороны не требует пересоздания приглашения.", "The joining player is automatically assigned the opposite side. Changing your side does not require a new invitation."],
    ["Приглашение для второго игрока", "Invitation for the Other Player"], ["Скопировать приглашение", "Copy Invitation"],
    ["Ответ второго игрока", "Guest Response"], ["Подтвердить подключение", "Confirm Connection"],
    ["Игра запускается только после установления соединения. Настройки темы, громкости и звуковых эффектов остаются индивидуальными на каждом компьютере.", "The game starts only after the connection is established. Theme, volume, and sound-effect settings remain local to each computer."],

    ["Настройки компьютера", "CPU Settings"], ["Профиль компьютера действует только в режиме «Играть с ботом».", "CPU settings apply only to Play vs. CPU mode."],
    ["Сила бота", "CPU Strength"], ["Лёгкая", "Easy"], ["Средняя", "Medium"], ["Высокая", "Hard"],
    ["Влияет на вероятность верных решений, но не на скорость и не на склонность рисковать.", "Controls the CPU's answer accuracy, but does not affect its speed or willingness to take risks."],
    ["Скорость бота", "CPU Speed"], ["Медленная", "Slow"], ["Быстрая", "Fast"],
    ["Задаёт время размышления и интервалы между действиями.", "Controls thinking time and the pauses between actions."],
    ["Уверенность бота", "CPU Confidence"], ["Неуверенный", "Cautious"], ["Сбалансированный", "Balanced"], ["Уверенный", "Confident"],
    ["Влияет на отказ, право на риск и готовность отвечать при сомнении.", "Affects answer refusals, risk-taking, and the CPU's willingness to answer when uncertain."],
    ["Видимость действий бота", "CPU Action Visibility"], ["Скрывать использование способностей", "Hide ability use"],
    ["Скрывать выбор скрытого прогноза", "Hide hidden predictions"], ["Скрывать выбор области знаний и сложности", "Hide category and difficulty selection"],
    ["Скрывать выбор секретного задания", "Hide secret assignment selection"],

    ["Пресет настроек", "Match Preset"], ["Случайный", "Random"], ["Обычный", "Standard"], ["Свой", "Custom"],

    ["Свой (онлайн)", "Online Custom"],
    ["Свой онлайн-профиль: параметры и приватность онлайн-матча сохраняются отдельно от обычной игры.", "Online custom profile: match settings and online privacy are stored separately from standard play."],
    ["Общие правила приватности онлайн-матча", "Shared online match privacy rules"],
    ["Скрывать использование способностей у обоих игроков", "Hide ability usage for both players"],
    ["Скрывать количество доступных способностей у обоих игроков", "Hide remaining ability counts for both players"],
    ["Скрывать выборы обоих игроков в механике «Право на риск»", "Hide both players' choices in Risk It"],
    ["Скрывать выбор игрока в механике «Выбор категории и сложности»", "Hide the active player's category and difficulty choice from the opponent"],
    ["Правила применяются симметрично к обоим участникам. Список возможных вариантов остаётся видимым.", "These rules apply equally to both players. Available options remain visible."],
    ["В множественных и последовательных вопросах засчитывается только полностью правильный ответ.", "In multiple-answer and sequence questions, only a fully correct answer counts."],
    [" — действие P2; ", " — P2 action; "],
    [" — сброс P2.", " — reset P2."],
    ["множественные и последовательные ответы с неполным совпадением", "multiple-answer and sequence responses with partial credit"],
    ["Выбранная формулировка: ", "Selected question: "],
    [" — отдельный счётчик, а не штраф и не дополнительное начисление очков. В вопросе с одним ответом и в математике неправильный ответ увеличивает счётчик, правильный сбрасывает. В множественном задании чистый результат меньше 1 увеличивает его, точный ответ сбрасывает, положительный частичный результат не меняет. В последовательности ноль совпадений увеличивает счётчик, точный ответ сбрасывает, положительный частичный результат не меняет. Тайм-аут сбрасывает счётчик, отказ сохраняет. Контрольные вопросы на него не влияют.", " — a separate counter, not a penalty or extra score. In single-answer and maths questions, an incorrect answer increases the counter and a correct answer resets it. In multiple-answer questions, a net result below 1 increases it, an exact answer resets it, and a positive partial result leaves it unchanged. In sequence questions, zero correct positions increases the counter, an exact answer resets it, and a positive partial result leaves it unchanged. A timeout resets the counter; passing leaves it unchanged. Quiz questions do not affect it."],
    ["В контрольном множественном вопросе используется чистый результат — число выбранных правильных вариантов минус число выбранных неправильных: значения +1 / +2 / +3 / +4 дают +1,5 / +2 / +2,5 / +3, а значение меньше +1 даёт −5. Если правильных вариантов нет и игрок подтвердил пустой набор, это точный ответ за +1,5. В контрольной последовательности за 1 / 2 / 3 / 4 совпавшие позиции,  Ноль совпадений или тайм-аут — −5; отказ — −3. Если оба игрока подтвердили составные ответы, их личные результаты распределяются по времени и числу правильных элементов.", "In a quiz multiple-answer question, the net result is the number of correct options selected minus the number of incorrect options selected: results of +1 / +2 / +3 / +4 award +1.5 / +2 / +2.5 / +3, while a result below +1 gives −5. If there are no correct options and the player submits an empty selection, it is an exact answer worth +1.5. In a quiz sequence, 1 / 2 / 3 / 4 correctly placed items award +1.5 / +2 / +2.5 / +3. Zero correct positions or a timeout gives −5; passing gives −3. If both players submit multi-part answers, their individual results are allocated by response time and the number of correct elements."],

    ["Свой профиль: параметры матча настраиваются вручную.", "Custom preset: configure match settings manually."],
    ["Формат игры", "Game Format"], ["Одна игра", "Single Game"], ["Серия игр", "Game Series"], ["Количество игр в серии", "Games in Series"],
    ["Допустимо: 2–20 игр", "Allowed: 2–20 games"],
    ["Не открывать настройки между играми — перейти к экрану запуска следующей игры", "Skip settings between games and go straight to the next game's launch screen"],
    ["Продолжительность матча", "Match Length"], ["По количеству раундов", "By Number of Rounds"],
    ["До определённого количества очков", "Until a Target Score Is Reached"], ["До окончания времени", "Timed Match"],
    ["1–999 всего раундов, включая контрольные вопросы", "1–999 total rounds, including challenge rounds"], ["Допустимо: 1–999", "Allowed: 1–999"],
    ["Начальный запас времени каждого игрока", "Starting Time Bank for Each Player"], ["Фиксированное", "Fixed"],
    ["Время на каждого игрока", "Time per Player"], ["секунд", "seconds"], ["Случайное время от", "Random time from"], ["до", "to"],
    ["Перевод оставшегося времени в очки", "Convert Remaining Time into Points"], ["секунд = 1 очко", "seconds = 1 point"],
    ["Время на игрока: 1–3600 с · перевод в очки: 1–600 с.", "Time per player: 1–3,600 sec · conversion rate: 1–600 sec per point."],
    ["Серии ответов", "Answer Streaks"], ["Настройте отслеживание серий.", "Configure streak tracking."],
    ["Серия побед", "Win Streak"], ["Бонусы за серию правильных ответов.", "Bonuses for consecutive correct answers."],
    ["Серия поражений", "Loss Streak"], ["Отображение серии неправильных ответов.", "Track consecutive incorrect answers."],
    ["Шанс серии побед", "Win Streak Chance"], ["от", "from"], ["Шанс серии поражений", "Loss Streak Chance"],
    ["Допустимый шанс: 0–100%.", "Allowed chance: 0–100%."],

    ["Универсальный выбор категорий вопросов", "Question Category Selection"], ["Области знаний", "Categories"], ["Выбрать все", "Select All"], ["Снять все", "Clear All"],
    ["Сложность вопросов", "Question Difficulty"], ["0 вопросов", "0 questions"], ["Множественная", "Multiple Choice"],
    ["Последовательная", "Ordering"], ["Время на лёгкий вопрос", "Easy Question Time"],
    ["1–180 сек.", "1–180 sec"], ["Время на средний вопрос", "Medium Question Time"], ["Время на сложный вопрос", "Hard Question Time"],
    ["Время на множественный вопрос", "Multiple-Choice Question Time"], ["Время на последовательный вопрос", "Ordering Question Time"],
    ["Автоматически запускать следующий раунд", "Automatically Start the Next Round"],
    ["Перед матчем случайно выбрать непустой набор областей знаний из отмеченных", "Randomly choose a non-empty set of selected categories before the match"],
    ["Перед матчем случайно выбрать непустой набор сложностей из отмеченных", "Randomly choose a non-empty set of selected difficulty levels before the match"],
    ["Последовательная: количество ответов", "Ordering: number of items"], ["Загружаются категории…", "Loading categories…"],

    ["Настройки контрольных вопросов: частота и длительность задаются независимо.", "Challenge-round settings: frequency and duration are configured independently."],
    ["Контрольные вопросы", "Challenge Rounds"], ["Включить", "Enable"], ["Частота появления", "Frequency"], ["Каждые", "Every"],
    ["раундов матча", "match rounds"], ["Шанс от", "Chance from"], ["Интервал: 1–999 раундов · шанс: 0–100%.", "Interval: 1–999 rounds · chance: 0–100%."],
    ["Время на ответ", "Answer Time"], ["Секунд", "Seconds"], ["От", "From"], ["Время: 1–180 секунд", "Time: 1–180 seconds"],
    ["Допустимые сложности контрольных вопросов", "Allowed Challenge-Round Difficulties"],
    ["Использовать те же области знаний, что выбраны для обычной игры", "Use the same categories selected for the regular game"],
    ["Отдельный набор областей знаний для контрольных вопросов", "Choose separate categories for challenge rounds"], ["Все", "All"],
    ["Независимая механика математических раундов: не входит в список сложностей и областей знаний.", "Math rounds are a separate game mechanic and are not part of the regular difficulty or category lists."],
    ["Математические раунды", "Math Rounds"], ["Тип математических заданий", "Math Problem Type"], ["Примеры", "Calculations"], ["Уравнения", "Equations"],
    ["Примеры · уровень сложности", "Calculations · Difficulty"], ["Лёгкий", "Easy"], ["Средний", "Medium"], ["Сложный", "Hard"],
    ["Время на пример", "Time per Calculation"], ["секунд (1–180)", "seconds (1–180)"],
    ["Уравнения · уровень сложности", "Equations · Difficulty"], ["Время на уравнение", "Time per Equation"],

    ["Настройки механики «Право на риск».", "Configure the Risk option mechanic."], ["Право на риск", "Risk Option"],
    ["Каждый", "Every"], ["обычный раунд", "regular round"], ["Время на выбор уверенности", "Time to Choose Confidence"],
    ["Настройки механики «Скрытый прогноз».", "Configure the Hidden Prediction mechanic."], ["Скрытый прогноз", "Hidden Prediction"],
    ["Перед каждым", "Before each"], ["раундом", "round"], ["Время на прогноз", "Prediction Time"], ["Время", "Time"],
    ["В сетевой игре скрывать мой прогноз от оппонента до раскрытия результата", "In online matches, hide my prediction from the opponent until the result is revealed"],
    ["Допустимый интервал: 1–999 раундов · шанс: 0–100%.", "Allowed interval: 1–999 rounds · chance: 0–100%."],

    ["Выбор области знаний и сложности перед выбранными раундами.", "Choose a category and difficulty before selected rounds."],
    ["Выбор области и сложности", "Category and Difficulty Selection"],
    ["Перед вопросом игроки по очереди выбирают область знаний и сложность.", "Before a question, players take turns selecting the category and difficulty."],
    ["Включить механику", "Enable Mechanic"],
    ["Выбирать из всех областей знаний, а не только выбранных перед матчем", "Choose from all categories, not just those selected before the match"],
    ["Выбирать из всех сложностей, а не только выбранных перед матчем", "Choose from all difficulty levels, not just those selected before the match"],
    ["Выбирать только область знаний (сложность подбирается автоматически)", "Choose the category only (difficulty is selected automatically)"],
    ["Выбирать только сложность (область знаний подбирается автоматически)", "Choose the difficulty only (category is selected automatically)"],
    ["Один игрок выбирает и область знаний, и сложность", "One player chooses both the category and difficulty"],
    ["Регулярность появления", "Frequency"], ["вопросом", "question"],
    ["Новый шанс проверяется перед каждым вопросом · 0–100%", "A new chance is checked before each question · 0–100%"],
    ["Фиксированный интервал: 1–999 вопросов.", "Fixed interval: 1–999 questions."],

    ["Секретные задания: общее количество вариантов задаётся настройкой матча; выбор Левого и затем Правого игрока.", "Secret assignments: the number of options is set in match settings; Player 1 chooses first, followed by Player 2."],
    ["Секретные задания", "Secret Assignments"], ["Перед каждой игрой каждый игрок выбирает одну личную цель.", "Before each game, every player chooses a personal objective."],
    ["Какие категории заданий включать в случайный список?", "Which assignment categories should be included in the random pool?"],
    ["Задания по областям знаний", "Category-based assignments"], ["Задания по сложностям вопросов", "Difficulty-based assignments"],
    ["Задания по игровым механикам", "Mechanic-based assignments"], ["Универсальные задания", "General assignments"],
    ["Количество доступных заданий", "Number of Available Assignments"], ["Показывать", "Show"], ["вариантов", "options"], ["Случайно от", "Randomly from"],
    ["Допустимое количество: 1–5 вариантов. Случайное значение выбирается один раз перед началом игры.", "Allowed: 1–5 options. A random value is selected once before each game."],
    ["Случайно выбирать непустой набор отмеченных категорий заданий перед матчем", "Randomly choose a non-empty set of selected assignment categories before the match"],
    ["Случайный шанс появления секретных заданий", "Random chance of a secret assignment"], ["Шанс: 0–100%.", "Chance: 0–100%."],
    ["Ограничить время выбора задания", "Set a time limit for choosing an assignment"],
    ["В онлайне показывать оппоненту список доступных заданий", "Show the opponent the available assignments in online matches"],
    ["В онлайне показывать оппоненту, какое задание я выбрал (доступно при показе списка)", "In online matches, show the opponent which assignment I selected (available when the list is visible)"],

    ["Механика «Ответ или отказ»: отдельный переключатель и собственная частота появления.", "Answer or Pass is an independent mechanic with its own toggle and frequency settings."],
    ["Ответ или отказ", "Answer or Pass"], ["раундов", "rounds"],
    ["Способности: независимые запасы и восстановление для каждого игрока.", "Abilities: each player has a separate charge pool and recharge schedule."],
    ["Способности", "Abilities"],
    ["Запас: 0–99 для каждого игрока · восстановление: 1–999 раундов · лимит запаса: 1–99 · использование: 1 раз за раунд.", "Charges: 0–99 per player · recharge: 1–999 rounds · capacity: 1–99 · one use per round."],
    ["Выбор набора на матч", "Ability Set for This Match"], ["Выбранные вручную", "Selected Manually"], ["Случайная комбинация", "Random Combination"],
    ["В случайном режиме выбирается непустая комбинация отмеченных способностей.", "In random mode, a non-empty combination of enabled abilities is selected."],
    ["Оставляет два варианта: верный и неверный.", "Leaves two options: one correct and one incorrect."], ["Начальный запас", "Starting Charges"],
    ["Фикс.", "Fixed"], ["Случ.", "Random"], ["шт.", "charges"], ["Восстановление", "Recharge"], ["раундов", "rounds"],
    ["Лимит запаса", "Charge Limit"], ["Проверка ответа", "Answer Check"],
    ["Проверяет выбор, порядок, соответствие или число.", "Checks a selected option, order, match, or number."], ["Щит", "Shield"],
    ["Отменяет списание очков один раз.", "Cancels a point penalty once."], ["Приватность в онлайн-матче", "Online Match Privacy"],
    ["Левый игрок скрывает запас и применение способностей", "Player 1 hides ability charges and usage"],
    ["Правый игрок скрывает запас и применение способностей", "Player 2 hides ability charges and usage"],
    ["Скрытое применение не даёт преимущество в 1 секунду.", "Hidden ability use does not grant the one-second advantage."],

    ["Отдельная фаза выбора области знаний и сложности до подготовки вопроса.", "A separate category and difficulty selection phase takes place before the question is prepared."],
    ["Время на выбор", "Selection Time"], ["15,0 с", "15.0 sec"], ["ЛИЧНАЯ ЦЕЛЬ · ПОДГОТОВКА К ИГРЕ", "PERSONAL OBJECTIVE · GAME SETUP"],
    ["Выбор секретного задания", "Choose a Secret Assignment"], ["Левый игрок выбирает одну из предложенных целей.", "Player 1 chooses one of the proposed objectives."],
    ["Игрок выбирает секретное задание", "Player Selects a Secret Assignment"], ["Содержание выбора пока не показывается.", "The selection is hidden for now."],
    ["Клавиши перемещения и подтверждения назначаются в настройках", "Navigation and confirmation keys can be configured in Settings"],
    ["Выбрать задание ↵", "Select Assignment ↵"], ["ПОДГОТОВКА ВОПРОСА", "QUESTION SETUP"],
    ["Выбор области знаний", "Choose a Category"], ["Игрок выбирает область знаний.", "The player chooses a category."],
    ["1 · Область", "1 · Category"], ["2 · Сложность", "2 · Difficulty"], ["Подтвердить выбор ↵", "Confirm Selection ↵"],
    ["Ожидаем выбора второго игрока…", "Waiting for Player 2 to make a selection…"],
    ["Заставка контрольного раунда: таймер не запускается до её завершения.", "Challenge-round intro: the timer starts after the intro ends."],
    ["Контрольный вопрос", "Challenge Question"],

    ["Верхняя панель очков игроков и общего таймера", "Player scores and shared timer"], ["Ожидание ответа...", "Waiting for an answer..."],
    ["Серия побед: 0", "Win streak: 0"], ["Серия поражений: 0", "Loss streak: 0"], ["Осталось: 90,0 с", "Time left: 90.0 sec"],
    ["Проверка", "Check"], ["Раунд 1 из 10", "Round 1 of 10"], ["Цель матча — 30 очков", "Match target: 30 points"],
    ["Л", "P1"], ["П", "P2"], ["ДОПОЛНИТЕЛЬНАЯ ИГРА · преимущество по счёту определит победителя", "OVERTIME · the player in the lead wins"],
    ["Фаза скрытого прогноза: игроки по очереди прогнозируют результат соперника до вопроса и права на риск.", "Hidden prediction phase: players take turns predicting their opponent's outcome before the question and risk decision."],
    ["Тактическое предсказание", "Tactical Prediction"], ["ПРЕДСКАЖИ ИСХОД ОТВЕТА СОПЕРНИКА", "PREDICT YOUR OPPONENT'S RESULT"],
    ["Выбери, как, по твоему мнению, ответит соперник.", "Predict how you think your opponent will answer."],
    ["Сейчас выбирает Левый игрок", "Player 1 is choosing"], ["Ожидаем, пока соперник сделает прогноз…", "Waiting for your opponent to make a prediction…"],
    ["Подтвердить прогноз", "Confirm Prediction"],
    ["Фаза выбора уверенности: до её завершения вопрос и варианты не выводятся в интерфейс.", "Confidence phase: the question and answer options remain hidden until this phase ends."],
    ["Тактическое решение", "Tactical Decision"], ["ОЦЕНИ СВОЮ УВЕРЕННОСТЬ", "ASSESS YOUR CONFIDENCE"], ["Выбери уровень риска.", "Choose your risk level."],
    ["Осторожно", "Cautious"], ["Обычная награда · ошибка −1", "Normal reward · incorrect answer −1"],
    ["Уверенно", "Confident"], ["Правильно +0,5 · ошибка −1,5", "Correct +0.5 · incorrect −1.5"], ["Ожидается выбор", "Waiting for selection"],
    ["Область вопроса", "Question Category"], ["Категория", "Category"], ["Вопрос", "Question"],
    ["Четыре вертикальные карточки вариантов ответа (структура Раздела 11.1)", "Four vertically stacked answer cards"],
    ["Карточка №1", "Card 1"], ["Карточка №2", "Card 2"], ["Карточка №3", "Card 3"], ["Карточка №4", "Card 4"],
    ["Варианты ответа", "Answer Options"], ["Цифры и подтверждение настраиваются отдельно", "Number keys and confirmation are configured separately"],
    ["Введите ответ", "Enter your answer"], ["Очистить ответ", "Clear Answer"], ["Подтвердить выбор", "Confirm Answer"],
    ["Правильных ответов нет", "None of the answers are correct"], ["Можно отметить несколько вариантов.", "You can select more than one option."],
    ["Отказаться от ответа", "Pass"],

    ["Раунд завершён", "Round Complete"], ["Следующий раунд →", "Next Round →"], ["Правильный ответ", "Correct Answer"],
    ["Карточка результата Левого игрока", "Player 1 Results"], ["Выбранный ответ:", "Your Answer:"], ["Результат:", "Result:"],
    ["Время реакции:", "Response Time:"], ["Очки за раунд:", "Round Points:"], ["Текущий счёт в матче:", "Current Match Score:"],
    ["Карточка результата Правого игрока", "Player 2 Results"],
    ["СЕРИЯ ИГР", "GAME SERIES"], ["Игра 2", "Game 2"], ["Подготовка следующей игры", "Preparing the Next Game"],
    ["Настройки применяются к следующей игре. Предыдущий результат уже сохранён в итогах серии.", "Settings will apply to the next game. The previous result has already been saved to the series."],
    ["Начать следующую игру →", "Start Next Game →"], ["Вернуться в меню", "Return to Menu"], ["Ожидаем запуска создателя комнаты…", "Waiting for the room host to start the game…"],

    ["Сыграть ещё раз", "Play Again"], ["Настройки матча", "Match Settings"], ["В главное меню", "Main Menu"],
    ["Матч завершён", "Match Complete"], ["Победитель", "Winner"], ["Игра", "Game"], ["Счёт", "Score"],
    ["Результат", "Result"], ["Общая статистика по всем играм", "Overall Statistics"], ["Показатель", "Metric"],
    ["Прогресс: 0 / 0", "Progress: 0 / 0"], ["Аналитика матча", "Match Analytics"],
    ["Расчёты построены по журналу фактически завершённых раундов. Контрольные вопросы входят в общую результативность, но выделены отдельно.", "Statistics are calculated from completed rounds. Challenge rounds count towards overall performance and are also reported separately."],
    ["Изменение счёта по ходу матча", "Score Progression"], ["◆ Контрольный вопрос", "◆ Challenge Question"],
    ["Результативность по категориям", "Performance by Category"], ["Результативность по сложности", "Performance by Difficulty"],
    ["Сложность", "Difficulty"],
    ["Высокая сложность включает обычные вопросы и контрольные вопросы. Ниже они показаны раздельно, а общий результат рассчитан по всем фактически сыгранным вопросам.", "Hard difficulty includes both regular and challenge questions. They are shown separately below, while the overall result includes every question actually played."],
    ["Математические задания", "Math Problems"], ["Право на риск — статистика уверенности", "Risk Option — Confidence Statistics"],
    ["Скорость и одновременность ответов", "Response Speed and Simultaneous Answers"], ["Серии и компенсации", "Streaks and Adjustments"], ["История матча", "Match History"],

    ["Настройки управления, звука и оформления", "Controls, Audio, and Appearance"], ["Системные действия матча", "Match Controls"],
    ["— поставить раунд на паузу ·", "— pause the round ·"], ["— продолжить. Назначения можно изменить ниже.", "— resume. You can change these bindings below."],
    ["В сетевой игре паузой и продолжением управляет только создатель комнаты.", "In online matches, only the room host can pause or resume the game."],
    ["Управление для двоих", "Two-Player Controls"], ["Управление для одного", "Solo Controls"],
    ["Управление Левого игрока", "Player 1 Controls"], ["Управление: Левый игрок", "Controls: Player 1"],
    ["Нажмите «Изменить», чтобы назначить удобную клавишу (работает в любой раскладке)", "Select “Change” to assign a key (works with any keyboard layout)"],
    ["Управление Правого игрока", "Player 2 Controls"], ["Управление: Правый игрок", "Controls: Player 2"],
    ["Конфликты клавиш между игроками и системные клавиши автоматически блокируются", "Conflicting player bindings and system keys are blocked automatically"],
    ["Управление: Игрок", "Controls: Player"], ["Отдельный набор клавиш для одиночной игры. Он не конфликтует с назначениями дуо-режима.", "Solo mode has its own key bindings and does not conflict with the two-player controls."],
    ["Сбросить все назначения клавиш к стандартным значениям", "Reset All Key Bindings to Defaults"],
    ["Настройки звука", "Audio Settings"], ["Фоновая музыка", "Background Music"], ["Громкость музыки:", "Music Volume:"],
    ["Характер звукового оформления", "Audio Style"], ["Спокойный", "Calm"], ["Аркадный", "Arcade"], ["Минималистичный", "Minimal"],
    ["Стиль меняет плотность и характер музыки и эффектов, не отключая важные сигналы игры.", "This changes the density and character of music and effects without disabling important game cues."],
    ["Звуковые эффекты (ответы, таймер)", "Sound Effects (Answers, Timer)"], ["Громкость эффектов:", "Effects Volume:"], ["Проверить звук", "Test Sound"],
    ["Визуальные темы", "Visual Themes"], ["Визуальное оформление (Темы)", "Visual Appearance (Themes)"],
    ["Выберите цветовую палитру интерфейса", "Choose the interface colour palette"],
    ["Тёмно-синий и бирюзовый", "Navy and Teal"], ["Светлая нейтральная палитра", "Light Neutral Palette"],
    ["Космический индиго и фиолетовый", "Space Indigo and Violet"], ["Изумрудный и старинное золото", "Emerald and Antique Gold"],
    ["Бордовый и алый акценты", "Burgundy with Crimson Accents"], ["Тёплый графит и янтарь", "Warm Graphite and Amber"],
    ["Ледяной синий и циан", "Icy Blue and Cyan"], ["Королевский фиолетовый и розовый", "Royal Violet and Pink"],
    ["Монохромный графит и сталь", "Monochrome Graphite and Steel"], ["Закатный оранжевый и неон", "Sunset Orange and Neon"],
    ["Упростить анимации и визуальные переходы", "Reduce Animations and Visual Transitions"]
  ]);

  addPairs([
    ["Настройка одиночной игры", "Solo Game Setup"], ["Настройка игры против компьютера", "CPU Match Setup"],
    ["Настройка матча", "Match Setup"], ["Одиночный игровой раунд", "Solo Round"],
    ["Игровой раунд против компьютера", "Round vs. CPU"], ["Дуэльный игровой раунд", "Duel Round"],
    ["Вопросимус — одиночная игра", "Voprosimus — Solo Game"], ["Вопросимус — игра против компьютера", "Voprosimus — Game vs. CPU"],
    ["Вопросимус — интеллектуальная дуэль для двух игроков", "Voprosimus — a knowledge duel for two players"],
    ["Начать одиночную игру →", "Start Solo Game →"], ["Начать игру с компьютером →", "Start Game vs. CPU →"], ["Начать дуэль →", "Start Duel →"],
    ["Зона компьютера — управляется автоматически", "CPU area — controlled automatically"],
    ["Клик правой половины — ответ Правого игрока", "Click the right half to answer for Player 2"],
    ["График изменения результата одиночной игры", "Solo Game Score Progression"],
    ["График изменения счёта Левого игрока и ", "Score progression for Player 1 and "],
    ["КОНТРОЛЬНЫЙ ВОПРОС · МНОЖЕСТВЕННАЯ СЛОЖНОСТЬ", "CHALLENGE QUESTION · MULTIPLE CHOICE"],
    ["МНОЖЕСТВЕННЫЙ ВОПРОС · ВЫБЕРИТЕ ВСЕ ПОДХОДЯЩИЕ ВАРИАНТЫ", "MULTIPLE-CHOICE QUESTION · SELECT ALL THAT APPLY"],
    ["КОНТРОЛЬНЫЙ ВОПРОС · СОБЕРИТЕ ПОСЛЕДОВАТЕЛЬНОСТЬ И ПОДТВЕРДИТЕ", "CHALLENGE QUESTION · ARRANGE THE ITEMS AND CONFIRM"],
    ["ПОСЛЕДОВАТЕЛЬНЫЙ ВОПРОС · СОБЕРИТЕ ЭЛЕМЕНТЫ В ПРАВИЛЬНОМ ПОРЯДКЕ", "ORDERING QUESTION · ARRANGE THE ITEMS IN THE CORRECT ORDER"],
            [" с. Не сделанный выбор автоматически станет осторожным.", " sec. If no selection is made, the cautious option is selected automatically."],
    ["Не удалось синхронизировать состояние матча: ", "Could not synchronise match state: "],
    ["Следующий раунд автоматически запустит создатель комнаты", "The room host will start the next round automatically"],
    ["Отправить создателю команду перехода к следующему раунду", "Send the host a request to start the next round"],
    ["Вы — Левый игрок. Друг — Правый игрок.", "You are Player 1. Your friend is Player 2."],
    ["Вы — Правый игрок. Друг — Левый игрок.", "You are Player 2. Your friend is Player 1."],
    ["Сторона выбрана. Ожидается подключение друга.", "Side selected. Waiting for your friend to connect."], ["Не удалось изменить сторону.", "Could not change sides."],
    ["Браузер не разрешил копирование. Выделите текст вручную.", "Your browser blocked copying. Select and copy the text manually."],
    ["Не удалось скопировать. Выделите текст вручную.", "Could not copy. Select and copy the text manually."],
    ["Связь с создателем потеряна. Ответ не отправлен.", "Connection to the host was lost. The answer was not sent."],
    ["Связь с создателем потеряна. Способность не активирована.", "Connection to the host was lost. The ability was not activated."],
    ["Введите число от 1 до 9999 перед подтверждением.", "Enter a number from 1 to 9,999 before confirming."],
    ["Связь с создателем потеряна. Отказ не отправлен.", "Connection to the host was lost. The pass was not sent."],
    ["Связь с создателем потеряна. Прогноз не отправлен.", "Connection to the host was lost. The prediction was not sent."],
    ["Связь с создателем потеряна. Выбор не отправлен.", "Connection to the host was lost. The selection was not sent."],
    ["Числовой ответ принят", "Numeric answer submitted"], ["Отказался от ответа", "Passed"], ["Время вышло", "Time is up"],
    ["Введите число и подтвердите ответ", "Enter a number and confirm your answer"],
    ["Соединение установлено. Вы — ", "Connection established. You are "],
    [". Ожидайте, пока создатель настроит и запустит матч.", ". Wait for the host to configure and start the match."],
    ["Особый раунд пропущен.", "Special round skipped."], ["Создатель комнаты завершил сетевой сеанс.", "The room host ended the online session."],
    ["Второй игрок покинул комнату.", "Player 2 left the room."],
    ["Друг подключён. Настройте матч и нажмите «Начать дуэль».", "Friend connected. Configure the match and select “Start Duel”."],
    ["Соединение с другом потеряно. Создайте новую комнату.", "Connection to your friend was lost. Create a new room."],
    ["Соединение временно прервано. Ожидается восстановление канала…", "Connection interrupted. Waiting for the data channel to recover…"],
    ["Связь восстановлена. Состояние матча синхронизировано. Матч приостановлен — хост может продолжить игру.", "Connection restored. Match state is synchronized. The match is paused — the host can resume the game."],
    ["Связь восстановлена. Состояние матча синхронизировано.", "Connection restored. Match state is synchronized."],
    ["Связь восстановлена. Актуальное состояние матча отправлено второму игроку.", "Connection restored. The latest match state has been sent to the other player."],
    ["Связь восстановлена. Результат завершённого матча отправлен второму игроку.", "Connection restored. The completed match result has been sent to the other player."],
    ["Соединение восстановлено. Получаем актуальное состояние матча…", "Connection restored. Receiving the latest match state…"],
    ["P2P-соединение установлено. Ожидайте запуска матча создателем.", "Peer-to-peer connection established. Wait for the host to start the match."],
    ["Соединение с создателем потеряно. В этой версии автоматическое переподключение не предусмотрено.", "Connection to the host was lost. This version does not support automatic reconnection."],
    ["Соединение с создателем потеряно. Если канал не восстановится, потребуется новая комната и повторный обмен приглашением.", "Connection to the host was lost. If the channel does not recover, create a new room and exchange a new invitation."],
    ["Ошибка сетевого подключения.", "Network connection error."], ["Текущий режим", "Current mode"], ["Переключить режим", "Switch mode"],
    ["Нажмите, чтобы изменить режим", "Click to change mode"], ["Выбрать режим", "Select mode"],
    ["Цель матча — ", "Match target: "], [" очков", " points"],
    [" · серия продолжается", " · the series continues"], ["Завершено игр: ", "Games completed: "],
    ["Ожидайте создателя комнаты", "Wait for the room host"], ["Начать игру ", "Start Game "],
    ["Не удалось запустить следующую игру.", "Could not start the next game."], ["Настройка игры ", "Game Setup "],
    ["Настройка игры с компьютером", "CPU Match Setup"], ["Начать серию из ", "Start a series of "], [" игр →", " games →"],
    ["Ожидайте запуска создателем", "Wait for the host to start the game"], ["Следующую игру запускает создатель комнаты", "The room host starts the next game"],
    ["Начать новую игру с текущими настройками", "Start a new game with the current settings"],
    ["Ожидайте следующую игру", "Wait for the next game"], ["Продолжение серии запускает создатель комнаты", "The room host starts the next game in the series"],
    ["Перейти к игре ", "Go to Game "], ["Настроить игру ", "Configure Game "],
    ["Перейти к экрану ручного запуска следующей игры", "Go to the screen for manually starting the next game"],
    ["Открыть настройки следующей игры", "Open the next game's settings"], ["Ожидайте новую серию", "Wait for the new series"],
    ["Начать новую серию", "Start a New Series"], ["Новую серию запускает создатель комнаты", "The room host starts the new series"],
    ["Настроить и запустить новую серию", "Configure and start a new series"], ["Итоги серии", "Series Results"],
    ["Промежуточный счёт серии", "Series Standings"], [" · настройки между играми пропускаются, запуск — вручную", " · settings are skipped between games; the next game is started manually"],
    ["Сыграно игр: ", "Games played: "], [" · ничьих: ", " · draws: "], ["Игра завершена", "Game complete"],
    ["Результаты игр появятся здесь.", "Game results will appear here."], ["Суммарные очки за все игры", "Total points across all games"],
    ["Точные ответы / взвешенная точность", "Correct answers / weighted accuracy"],
    ["Частично верные множественные и последовательные ответы", "Partially correct multiple-choice and ordering answers"],
    ["Неправильные ответы", "Incorrect answers"], ["Отказы", "Passes"], ["Тайм-ауты", "Time-outs"],
    ["Среднее время ответа", "Average response time"], ["Максимальная серия побед", "Longest win streak"],
    ["Случайный профиль: механики, категории, сложности, таймеры и частоты подобраны для полноценного матча. Нажмите повторно, чтобы получить другой набор.", "Random preset: mechanics, categories, difficulty levels, timers, and frequencies are selected for a complete match. Select again to generate a different setup."],
    ["Обычный профиль: базовые правила без случайного выбора дополнительных механик и параметров.", "Standard preset: core rules without random selection of extra mechanics or settings."],
    ["Свой профиль: параметры матча задаются вручную; ваши собственные значения сохраняются.", "Custom preset: configure match settings manually; your values are saved."],
    ["вопрос", "question"], ["вопроса", "questions"], ["вопросов", "questions"],
    ["Выберите способ определения продолжительности матча.", "Choose how the match duration is determined."],
    ["Проверьте время на игрока (1–3600 секунд), диапазон и соотношение секунд к одному очку (1–600).", "Check each player's time bank (1–3,600 seconds), the configured range, and the seconds-per-point conversion rate (1–600)."],
    ["Укажите целое количество очков от 1 до 999.", "Enter a whole-number target score from 1 to 999."],
    ["Укажите целое количество раундов от 1 до 999.", "Enter a whole number of rounds from 1 to 999."],
    ["Укажите количество игр в серии от 2 до 20.", "Set the series length to between 2 and 20 games."],
    ["Проверьте индивидуальные таймеры всех шести сложностей (1–180 секунд).", "Check the individual timers for all six question types (1–180 seconds)."],
    ["Выберите хотя бы одну область знаний.", "Select at least one category."],
    ["Выберите хотя бы один уровень сложности и хотя бы одну длину последовательности (2, 3 или 4).", "Select at least one difficulty level and one sequence length (2, 3, or 4)."],
    ["Выберите хотя бы один уровень сложности.", "Select at least one difficulty level."],
    ["В выбранных областях знаний нет доступных вопросов.", "There are no questions available in the selected categories."],
    ["Уменьшите число раундов или выберите больше областей/уровней сложности.", "Reduce the number of rounds or select more categories or difficulty levels."],
    ["Проверьте частоту контрольных вопросов: фиксированный интервал 1–999 или диапазон шанса 0–100%.", "Check challenge-round frequency: use a fixed interval of 1–999 rounds or a chance range of 0–100%."],
    ["Выберите время контрольного вопроса и проверьте его значение или диапазон (1–180 секунд).", "Set the challenge-round timer and check its value or range (1–180 seconds)."],
    ["Для контрольных вопросов выберите хотя бы одну допустимую сложность.", "Select at least one allowed difficulty for challenge rounds."],
    ["Для контрольных вопросов выберите хотя бы одну область знаний или вернитесь к категориям обычной игры.", "Select at least one category for challenge rounds, or use the regular game's categories."],
    ["Проверьте частоту «Права на риск» (фиксированный интервал или диапазон шанса 0–100%) и время выбора (1–180 секунд).", "Check Risk Option frequency (a fixed interval or a 0–100% chance range) and selection time (1–180 seconds)."],
    ["Проверьте частоту и время «Скрытого прогноза»: интервал/шанс 0–100% и время 1–180 секунд.", "Check Hidden Prediction frequency and timer: interval/chance settings and a timer of 1–180 seconds."],
    ["Проверьте частоту выбора области и сложности: фиксированный интервал 1–999 или диапазон шанса 0–100%.", "Check category and difficulty selection frequency: a fixed interval of 1–999 or a chance range of 0–100%."],
    ["Проверьте отдельные диапазоны шанса серий побед и поражений (0–100%).", "Check the separate win-streak and loss-streak chance ranges (0–100%)."],
    ["Проверьте количество доступных секретных заданий (1–5), диапазон вероятности (0–100%) и таймер выбора (1–180 секунд).", "Check the number of available secret assignments (1–5), probability range (0–100%), and selection timer (1–180 seconds)."],
    ["Проверьте настройки математических раундов: частоту (интервал или диапазон шанса 0–100%), тип задания, уровни и таймеры (1–180 секунд).", "Check math-round settings: frequency (interval or 0–100% chance range), problem type, difficulty, and timers (1–180 seconds)."],
    ["Все области выбраны", "All categories selected"], [" областей выбрано", " categories selected"], [" · доступно ", " · available "],
    ["Иллюстрация к вопросу", "Question illustration"], ["ЛИЧНАЯ ЦЕЛЬ · ", "PERSONAL OBJECTIVE · "],
    ["СЕТЕВАЯ ДУЭЛЬ", "ONLINE DUEL"], ["ОДИНОЧНАЯ ИГРА", "SOLO GAME"], ["ПОДГОТОВКА К ИГРЕ", "GAME SETUP"],
    ["Выберите секретное задание", "Choose a Secret Assignment"], ["Выбор секретного задания", "Secret Assignment Selection"],
    ["одного варианта", "one option"], [" вариантов", " options"],
    ["Задание будет действовать до конца этой игры.", "The assignment remains active until the end of this game."],
    ["Компьютер выбирает личную цель.", "The CPU is choosing a personal objective."],
    ["Сейчас секретное задание выбирает ", "Secret assignment selection: "], ["соперник", "opponent"],
    ["ВЫБРАНО", "SELECTED"], ["Компьютер выбирает секретное задание", "The CPU is choosing a secret assignment"],
    ["Соперник выбирает секретное задание", "Your opponent is choosing a secret assignment"],
    ["Вы выбираете секретное задание", "You are choosing a secret assignment"], ["Промежуточный выбор компьютера скрыт.", "The CPU's interim selection is hidden."],
    ["Компьютер просматривает доступные цели и подтвердит одну из них.", "The CPU is reviewing the available objectives and will confirm one."],
    ["Список вариантов и содержание выбора скрыты настройками комнаты. Игра начнётся автоматически после подтверждения.", "The option list and selection details are hidden by the room settings. The game will start automatically once the selection is confirmed."],
    ["Ожидайте, пока игрок подтвердит один из вариантов.", "Wait for the player to confirm one of the options."],

    ["Соперник выбирает один из вариантов", "Your opponent is choosing one of the options"],
    ["Выбор соперника показан пометкой «Выбрано».", "Your opponent's choice is marked as “Selected”."],
    ["Варианты доступны для просмотра, но выбор соперника скрыт.", "The options are visible, but your opponent's selection is hidden."],
    ["Ожидаем подтверждения выбора соперником…", "Waiting for your opponent to confirm their choice…"],
    ["Секретная цель · ", "Secret Objective · "], ["Цель соперника · ", "Opponent's Objective · "],
    ["Выбор области знаний", "Category Selection"], ["Выбор сложности", "Difficulty Selection"],
    ["Вы выбираете область знаний. Сложность будет подобрана автоматически.", "You are choosing a knowledge category. Difficulty will be selected automatically."],
    ["Вы выбираете сложность. Область знаний будет подобрана автоматически.", "You are choosing the difficulty. The category will be selected automatically."],
    ["Вы выбираете область знаний.", "You are choosing a knowledge category."],
    ["выбранной области", "selected category"], ["другой игрок", "the other player"], ["тот же игрок", "the same player"],
    ["Подтвердить область ↵", "Confirm Category ↵"], ["Подтвердить сложность ↵", "Confirm Difficulty ↵"],
    ["Компьютер принимает решение…", "The CPU is making a decision…"], ["Ожидаем вашего выбора…", "Waiting for your selection…"],
    ["Ожидаем выбора подключённого игрока…", "Waiting for the connected player to choose…"],
    ["Отвечу правильно", "I will answer correctly"], ["Ответит правильно", "Will answer correctly"],
    ["Отвечу неправильно", "I will answer incorrectly"], ["Ответит неправильно", "Will answer incorrectly"],
    ["Откажусь", "I will pass"], ["Откажется", "Will pass"], ["Не успею", "I will run out of time"], ["Не успеет", "Will run out of time"],
    ["Отвечу не в полном объёме", "I will give a partial answer"], ["Ответит не в полном объёме", "Will give a partial answer"],
    ["Прогноз не выбран", "No prediction selected"], ["ПРЕДСКАЖИ ИСХОД СВОЕГО ОТВЕТА", "PREDICT YOUR OWN RESULT"],
    ["ПРЕДСКАЖИ ИСХОД ОТВЕТА СОПЕРНИКА", "PREDICT YOUR OPPONENT'S RESULT"],
    ["Спрогнозируйте собственный результат следующего ответа до показа вопроса.", "Predict the outcome of your next answer before the question is shown."],
    ["Компьютер прогнозирует результат следующего ответа. Выбор делается до показа вопроса.", "The CPU is predicting the outcome of its next answer before the question is shown."],
    ["Ваш прогноз", "Your Prediction"], ["Сейчас выбирает Компьютер", "The CPU is choosing"],
    ["Прогноз предыдущего игрока зафиксирован и скрыт до завершения вопроса.", "The previous player's prediction is locked and hidden until the question is complete."],
    ["Ожидается выбор соперника.", "Waiting for your opponent's selection."],
    ["Прогноз соперника зафиксирован и скрыт до раскрытия результата.", "Your opponent's prediction is locked and hidden until the result is revealed."],
    ["Прогноз соперника зафиксирован; содержание скрыто до раскрытия результата.", "Your opponent's prediction is locked; its contents remain hidden until the result is revealed."],
    ["Компьютер выбирает прогноз…", "The CPU is choosing a prediction…"], ["Ожидаем подтверждения вашего прогноза…", "Waiting for you to confirm your prediction…"],
    ["Подтвердить прогноз", "Confirm Prediction"], ["Скрытый прогноз · до права на риск и вопроса", "Hidden Prediction · Before the Risk Option and Question"],
    ["Вы фиксируете собственный прогноз до начала вопроса.", "You lock in your prediction before the question starts."],
    ["Оба игрока по очереди фиксируют прогноз до начала вопроса.", "Both players take turns locking in a prediction before the question starts."],
    ["Прогноз соперника", "Opponent's Prediction"], ["Прогноз компьютера", "CPU Prediction"],
    ["Право на риск · выберите уверенность до вопроса", "Risk Option · Choose Your Confidence Before the Question"],
    ["Выбор уверенности", "Confidence Selection"], ["Выбор сделан", "Selection made"],
    ["Таймер выбора приостановлен из-за потери фокуса. Возобновите матч, чтобы продолжить.", "The selection timer was paused because the game window lost focus. Resume the match to continue."],
    ["Выберите осторожный или уверенный вариант. Если время истечёт, автоматически будет выбран осторожный вариант.", "Choose Cautious or Confident. If time runs out, Cautious is selected automatically."],
    ["Выборы скрыты до тех пор, пока оба игрока не подтвердят решение. Через ", "Selections remain hidden until both players confirm. In "],
    ["Выбор каждого игрока виден сопернику сразу после фиксации. Через ", "Each player's choice is visible to the opponent as soon as it is submitted. In "],
    [" секунд оставшиеся выборы автоматически станут осторожными.", " seconds, any remaining choices will automatically default to Cautious."],
    ["Отказ на контрольном вопросе — −3 очка", "Passing a challenge question: −3 points"],
    ["Уверенный отказ — −1 очко", "Passing with Confident selected: −1 point"], ["Первый отказ — 0 очков", "First consecutive pass: 0 points"],
    ["Повторный отказ — −0,5 очка", "Each additional consecutive pass: −0.5 points"], ["Ответ принят", "Answer submitted"],
    ["Время истекло", "Time expired"], ["Ответ принят: нет правильных ответов", "Answer submitted: none of the options are correct"],
    ["Выбор не сделан", "No selection made"], ["Последовательность подтверждена", "Sequence confirmed"],
    ["Порядок собран: ", "Sequence arranged: "], ["Соберите последовательность", "Arrange the sequence"],
        ["Подтвердить последовательность ", "Confirm Sequence "],
    ["Сбросить последовательность ", "Reset Sequence "], ["Компьютер выполняет свой выбор самостоятельно.", "The CPU makes its selections automatically."],
    ["Нажимайте варианты в нужном порядке. Повторное нажатие отменяет выбранный элемент.", "Select the options in the required order. Select an item again to remove it."],
    ["Отметьте все подходящие варианты. ", "Select all options that apply. "], ["Правильных ответов нет ", "None of the answers are correct "],
    ["Введите число", "Enter a number"], ["Выберите вариант для проверки", "Select an option to check"],
    ["Не работает в этой сложности", "Not available for this question type"], ["Компьютер думает", "The CPU is thinking"],
    ["Контрольный вопрос · раунд ", "Challenge Question · Round "], ["Обычный раунд ", "Regular Round "],
    ["Временная дуэль · раунд ", "Timed Duel · Round "], ["Уравнение", "Equation"], ["Пример", "Calculation"],
    ["МАТЕМАТИКА · ", "MATHEMATICS · "], ["Материал варианта ", "Option Material "], ["Ответ принят (", "Answer submitted ("],
    ["Базовый результат: ", "Base result: "], ["Отказ от ответа: применено отдельное правило отказа · итог: ", "Pass: the separate passing rule applies · total: "],
    ["До уверенности: ", "Before confidence adjustment: "], [" · бонус уверенности: ", " · confidence bonus: "], [" · итого: ", " · total: "],
    [" · дополнительная потеря за уверенную ошибку: ", " · additional penalty for a confident incorrect answer: "],
    ["Осторожный выбор: базовый результат ", "Cautious choice: base result "],
    ["Выбор «Осторожно» установлен автоматически.", "Cautious was selected automatically."],
    ["МАТЕМАТИЧЕСКИЙ РАУНД ЗАВЕРШЁН", "MATH ROUND COMPLETE"],
    ["КОНТРОЛЬНЫЙ ВОПРОС ЗАВЕРШЁН", "CHALLENGE QUESTION COMPLETE"],
    ["Вопрос завершён · временная дуэль", "Question complete · timed duel"], ["Дополнительный раунд ", "Overtime Round "],
    ["Правильный числовой ответ", "Correct Numerical Answer"], ["Правильные ответы", "Correct Answers"],
    ["Правильная последовательность", "Correct Sequence"],
    ["Верные варианты (", "Correct Options ("], ["Правильных ответов нет (0 из 4)", "None of the answers are correct (0 of 4)"],
    ["Материал правильного ответа", "Correct Answer Material"],
    ["Оба игрока достигли цели ", "Both players reached the target "],
    [" с равным счётом. Начинается дополнительная игра: победит игрок, который после завершения раунда окажется впереди.", " with a tied score. Overtime begins; the player in the lead after a round wins."],
    ["Целевое количество очков достигнуто. После просмотра результата одиночная игра будет завершена.", "The target score has been reached. The solo game will end after you view the result."],
    ["Целевое количество очков достигнуто. После просмотра результата матч будет завершён.", "The target score has been reached. The match will end after you view the result."],
    ["Продолжается дополнительная игра. Текущий счёт: ", "Overtime continues. Current score: "],
    ["Угадали · +1 очко", "Correct prediction · +1 point"], ["Не угадали · −1 очко", "Incorrect prediction · −1 point"],
    ["Показать итоги матча →", "Show Match Results →"], ["Контрольный вопрос →", "Challenge Question →"],
    ["Продолжить дополнительную игру →", "Continue Overtime →"], ["Нет ответа", "No answer"], ["Тайм-аут", "Time out"],
    ["Общее время истекло", "The time bank has run out"], ["Раунд прерван завершением матча", "Round interrupted because the match ended"],
    ["Точная последовательность · ", "Exact sequence · "], ["Нет верных позиций · 0/", "No correct positions · 0/"],
    ["Точный ответ", "Exact answer"], ["Неверно", "Incorrect"], ["Правильно", "Correct"], ["Неправильно", "Incorrect"],
    ["Победил Левый игрок!", "Player 1 wins!"], ["Победил Компьютер!", "The CPU wins!"], ["Победил Правый игрок!", "Player 2 wins!"], ["Ничья!", "It's a draw!"],
    ["Ваш результат: ", "Your result: "], ["Итоговый счёт: ", "Final score: "], [" · разница: ", " · difference: "],
    [" · обычных раундов: ", " · regular rounds: "], [" · контрольных: ", " · challenge rounds: "], [" · всего завершено: ", " · completed in total: "],
    ["Серия одиночных игр завершена", "Solo Game Series Complete"], ["СЕРИЯ ОДИНОЧНЫХ ИГР ЗАВЕРШЕНА", "SOLO GAME SERIES COMPLETE"],
    ["СЕРИЯ ИГР ЗАВЕРШЕНА", "GAME SERIES COMPLETE"], ["Левый игрок выиграл серию!", "Player 1 won the series!"],
    ["Серия завершилась вничью!", "The series ended in a draw!"], ["Счёт по играм: ", "Game scores: "],
    ["Формат заданий: примеры ", "Problem format: calculations "], [" · уравнения ", " · equations "], [" · уровни: лёгкий ", " · difficulty: easy "],
    [", средний ", ", medium "], [", сложный ", ", hard "],
    ["Сыграно / подтверждено", "Played / Submitted"], ["Верные / неверные ответы", "Correct / Incorrect Answers"],
    ["Победы / ничьи", "Wins / Draws"], ["Отказы / тайм-ауты", "Passes / Time-outs"],
    ["Среднее отклонение от ответа", "Average Answer Deviation"], ["Очки за математические раунды", "Points from Math Rounds"],
    ["Победы в быстрых ответах", "Wins by Faster Answer"], ["Одновременные ответы", "Simultaneous Answers"],
    ["Нет сыгранных вопросов по категориям", "No questions played in these categories"],
    ["Обычные вопросы высокой сложности", "Regular Hard Questions"], ["Контрольные вопросы высокой сложности", "Hard Challenge Questions"],
    ["Максимальная серия", "Longest Streak"], ["Достигнуто серий длиной от 3", "Streaks of 3 or More"],
    ["Количество бонусных начислений", "Number of Bonuses Awarded"], ["Бонусные очки за серии", "Streak Bonus Points"],
    ["Компенсированные штрафы −0,5", "Penalties Reduced by 0.5"], ["Сэкономлено благодаря компенсации", "Points Saved by Compensation"],
    ["Всего отказов", "Total Passes"], ["Бесплатные отказы", "Free Passes"], ["Повторные отказы −0,5", "Repeated Passes −0.5"],
    ["Уверенные отказы −1", "Confident Passes −1"], ["Отказы после выбора «Осторожно»", "Passes after choosing Cautious"],
    ["Отказы без активного «Права на риск»", "Passes without an active Risk Option"], ["Отказы на контрольных −3", "Challenge-Round Passes −3"],
    ["Потеряно очков из-за отказов", "Points Lost to Passes"], ["Бесплатный отказ восстановлен после ответа", "Free pass restored after an answer"],
    ["Бесплатный отказ восстановлен после тайм-аута", "Free pass restored after a time-out"],
    ["Механика «Право на риск» в этом матче не использовалась.", "The Risk Option mechanic was not used in this match."],
    ["В этом матче не было раундов, в которых выпал выбор уверенности, поэтому статистики решений нет.", "No rounds triggered a confidence choice in this match, so there are no decision statistics."],
    ["Точность осторожных решений", "Accuracy of Cautious Decisions"], ["Точность уверенных решений", "Accuracy of Confident Decisions"],
    ["Бонусы / дополнительные потери / чистый эффект", "Bonuses / Additional Penalties / Net Effect"],
    ["Точность считается только внутри соответствующего выбора. В скобках указано число правильных ответов / число завершённых выборов; пропуски входят в знаменатель.", "Accuracy is calculated only for the corresponding choice. Values in parentheses show correct answers / completed choices; passes are included in the denominator."],
    ["Средняя точность множественных", "Average Multiple-Choice Accuracy"], ["Средняя точность последовательностей", "Average Ordering Accuracy"],
    ["Награды +10 / +7 / +5 / +3", "Rewards +10 / +7 / +5 / +3"], ["Штрафы −5", "Penalties −5"],
    ["Очки получено / потеряно / итог", "Points Earned / Lost / Net"],
    ["Результат одного игрока рассчитан по правилам контрольного вопроса без соперника.", "A solo player's result is calculated using challenge-question scoring rules, without an opponent."],
    ["Подробная аналитика недоступна: в сохранённой версии матча нет журнала завершённых раундов.", "Detailed analytics are unavailable because the saved match does not contain a completed-round log."],
    ["Нет сохранённой истории раундов", "No saved round history"], ["В этом матче не было завершённых раундов.", "No rounds were completed in this match."],

    ["Нажмите новую клавишу", "Press a new key"], ["Отмена (Esc)", "Cancel (Esc)"], ["Игра на паузе", "Game Paused"],
    ["Таймер раунда приостановлен с сохранением оставшегося времени. Нажмите", "The round timer is paused with the remaining time preserved. Press"],
    ["или кнопку ниже, чтобы продолжить. В сетевой игре управлять паузой может только создатель комнаты.", "or use the button below to resume. In online matches, only the room host can control the pause."],
    ["Продолжить раунд", "Resume Round"],

    ["Вставьте данные подключения, полученные от второго игрока.", "Paste the connection data received from the other player."],
    ["Данные подключения слишком большие или повреждены.", "The connection data is too large or corrupted."],
    ["Не удалось прочитать данные подключения. Скопируйте весь текст целиком.", "Could not read the connection data. Copy the entire text."],
    ["Формат данных подключения неверен. Убедитесь, что скопировали нужное приглашение.", "The connection data has an invalid format. Make sure you copied the correct invitation."],
    ["Браузер не сформировал корректное описание соединения.", "The browser did not generate a valid connection description."],
    ["Сформированные данные подключения превышают допустимый размер.", "The generated connection data exceeds the size limit."],
    ["Не удалось собрать сетевые кандидаты за отведённое время. Проверьте подключение к интернету и повторите попытку.", "Network candidates could not be gathered in time. Check your internet connection and try again."],
    ["Этот браузер не поддерживает WebRTC. Откройте игру в актуальной версии Chrome, Edge или Firefox.", "This browser does not support WebRTC. Open the game in a current version of Chrome, Edge, or Firefox."],
    ["Прямое соединение не удалось. Возможно, одна из сетей не допускает P2P без TURN.", "A direct connection could not be established. One of the networks may require a TURN relay for peer-to-peer connections."],
    ["Не удалось установить прямое P2P-соединение. Эта версия не использует TURN-ретранслятор.", "A direct peer-to-peer connection could not be established. This version does not use a TURN relay."],
    ["ICE-подключение не удалось.", "ICE connection failed."], ["Канал передачи данных закрыт.", "The data channel was closed."],
    ["Ошибка канала WebRTC. Проверьте стабильность соединения.", "WebRTC data channel error. Check your connection stability."],
    ["Сначала создайте комнату и сформируйте приглашение.", "Create a room and generate an invitation first."],
    ["Ответ уже принят или состояние соединения изменилось. Создайте новое приглашение.", "The response has already been accepted or the connection state has changed. Create a new invitation."],
    ["Сторона игрока должна быть левой или правой.", "The player side must be either Player 1 or Player 2."],
    ["Сетевое сообщение превышает допустимый размер.", "The network message exceeds the allowed size."],
    ["Получено некорректное или слишком большое сетевое сообщение.", "An invalid or oversized network message was received."],
    ["Получено повреждённое сетевое сообщение.", "A corrupted network message was received."],

    ["Пробел", "Space"], ["Неизвестная способность.", "Unknown ability."], ["Неизвестное действие механики.", "Unknown mechanic action."],
    ["Допустимы только цифры от 0 до 9.", "Only digits from 0 to 9 are allowed."], ["Неизвестное системное действие.", "Unknown system action."],
    ["Неизвестное сетевое действие.", "Unknown network action."], ["Неизвестный игрок или область назначения.", "Unknown player or target scope."],
    ["Левому игроку", "Player 1"], ["Правому игроку", "Player 2"], ["профилю одиночной игры", "solo profile"],
    ["Нельзя зарегистрировать вопрос без ID.", "A question cannot be registered without an ID."],
    ["Некорректный диапазон случайного целого значения.", "Invalid random integer range."],
    ["Неверно", "Incorrect"], ["Введите ответ и подтвердите его", "Enter an answer and confirm it"],
    ["Ответ правильный", "Correct answer"], ["Ответ неверный", "Incorrect answer"],
    ["Нет ответа", "No answer"], ["Истекло общее время игрока", "The player's total time has run out"],
    ["Матч завершён по времени соперника", "The match ended because the opponent's time ran out"],
    ["Выбранный пул контрольных вопросов закончился. Этот выбор пропущен без штрафа.", "The selected challenge-question pool is empty. This selection was skipped without penalty."],
    ["Для последовательных вопросов выберите хотя бы одну длину последовательности: 2, 3 или 4.", "For ordering questions, select at least one sequence length: 2, 3, or 4."],
    ["Проверьте настройки математических раундов: тип заданий, частоту, уровни сложности и таймеры.", "Check the math-round settings: problem type, frequency, difficulty levels, and timers."],
    ["Время на лёгкий вопрос", "Easy Question Time"], ["Время на средний вопрос", "Medium Question Time"],
    ["Время на сложный вопрос", "Hard Question Time"], ["Время на множественный вопрос", "Multiple-Choice Question Time"],
    ["Время на последовательный вопрос", "Ordering Question Time"],
    ["Проверьте диапазон вероятности серии побед: от 0 до 100%.", "Check the win-streak probability range: 0–100%."],
    ["Проверьте диапазон вероятности серии поражений: от 0 до 100%.", "Check the loss-streak probability range: 0–100%."],
    ["Не выбрана ни одна категория вопросов.", "No question categories have been selected."],
    ["Выберите режим частоты контрольных вопросов.", "Choose a challenge-round frequency mode."],
    ["Выберите режим времени на контрольный вопрос.", "Choose a challenge-question timer mode."],
    ["Выберите режим частоты механики «Право на риск».", "Choose a Risk Option frequency mode."],
    ["Проверьте настройки вероятности и времени выбора секретного задания.", "Check the secret-assignment probability and selection timer settings."],
    ["Задание не выбрано", "No assignment selected"],
    ["Ответ или отказ", "Answer or Pass"], ["Ответ принят: ", "Answer submitted: "], ["Выбрано: ", "Selected: "],
    ["Выбор не сделан", "No selection made"], ["Соперник выбирает один из вариантов", "Your opponent is choosing one of the options"],
    ["Компьютер думает", "The CPU is thinking"], ["Ответ принят", "Answer submitted"], ["Отказ от ответа", "Pass"],
    ["Поставить матч на паузу", "Pause the Match"], ["Продолжить матч", "Resume the Match"],
    ["Подтвердить выбор", "Confirm Selection"], ["Перемещение вверх", "Move Up"], ["Перемещение вниз", "Move Down"],
    ["Выбор области и сложности", "Category and Difficulty Selection"], ["Подтвердить задание", "Confirm Assignment"],
    ["Скрытый прогноз", "Hidden Prediction"], ["Право на риск", "Risk Option"], ["Осторожный выбор", "Choose Cautious"],
    ["Уверенный выбор", "Choose Confident"], ["Множественные / последовательные", "Multiple Choice / Ordering"],
    ["Подтвердить / отменить последнее действие", "Confirm / Undo Last Action"], ["Нет вариантов / сбросить выбор", "None Apply / Clear Selection"],
    ["Математические вопросы", "Math Questions"], ["Подтвердить число", "Confirm Number"], ["Удалить последний символ", "Delete Last Character"],
    ["Очистить всё число", "Clear Number"], ["Поставить матч на паузу", "Pause the Match"], ["Системные действия", "System Actions"],
    ["Общие сетевые действия", "Common Network Actions"], ["Проверка ответа", "Answer Check"],
    ["Сначала создайте комнату и сформируйте приглашение.", "Create a room and generate an invitation first."],
    ["Приглашение готово. Отправьте его другу, затем вставьте сюда ответ, который он пришлёт.", "Invitation ready. Send it to your friend, then paste their response here."],
    ["Не удалось создать приглашение.", "Could not create the invitation."],
    ["Проверяем приглашение и формируем ответ…", "Checking the invitation and generating a response…"],
    ["Ответ готов. Скопируйте его и отправьте создателю комнаты. После его подтверждения соединение установится автоматически.", "Response ready. Copy it and send it to the room host. The connection will be established automatically once the host confirms it."],
    ["Не удалось подключиться по этому приглашению.", "Could not connect using this invitation."],
    ["Ответ скопирован. Отправьте его создателю комнаты.", "Response copied. Send it to the room host."],
    ["Приглашение скопировано. Отправьте его второму игроку.", "Invitation copied. Send it to Player 2."],
    ["Ответ принят. Устанавливаем прямое соединение с другом…", "Response accepted. Establishing a direct connection with your friend…"],
    ["Не удалось принять ответ.", "Could not accept the response."],
    ["Сначала подключите второго игрока и дождитесь статуса «Подключён».", "Connect Player 2 first and wait for the “Connected” status."],
    ["Соединение установлено. Подождите несколько секунд, пока синхронизируются часы игроков.", "Connection established. Wait a few seconds for the players' clocks to synchronise."],
    ["Не удалось запустить матч. Проверьте настройки.", "Could not start the match. Check the settings."],
    ["Следующую игру или новую серию может запустить только создатель комнаты.", "Only the room host can start the next game or a new series."]
  ]);

  // Common labels and message fragments used by runtime-generated UI.
  [
    ["Математика", "Mathematics"], ["Биология", "Biology"], ["Физика", "Physics"], ["Химия", "Chemistry"],
    ["Астрономия", "Astronomy"], ["История", "History"], ["Литература", "Literature"], ["Информатика", "Computer Science"],
    ["География", "Geography"], ["Логика", "Logic"], ["Лёгкая", "Easy"], ["Средняя", "Medium"], ["Высокая", "Hard"],
    ["Одиночная игра", "Solo Game"], ["Сетевая дуэль", "Online Duel"], ["Дуэль", "Duel"], ["Игрок", "Player"],
    ["Левый игрок", "Player 1"], ["Правый игрок", "Player 2"], ["Компьютер", "CPU"], ["Соперник", "Opponent"],
    ["Выбрано", "Selected"], ["ВЫБРАНО", "SELECTED"], ["Не выбрано", "Not selected"], ["Выполнено", "Completed"],
    ["Не выполнено", "Not completed"], ["Задание", "Assignment"], ["Вопросов", "Questions"], ["доступно", "available"],
    ["Ожидание", "Waiting"], ["Ожидает", "Waiting"], ["Ответил", "Answered"], ["Ответила", "Answered"],
    ["Отказался от ответа", "Passed"], ["Отказалась от ответа", "Passed"], ["Время вышло", "Time is up"],
    ["Матч завершён", "Match ended"], ["Ответ завершён", "Answer submitted"], ["Верно", "Correct"], ["Неверно", "Incorrect"],
    ["Ошибка", "Incorrect"], ["Тайм-аут", "Time out"], ["Частичный ответ", "Partial answer"],
    ["Ответит не в полном объёме", "Will give a partial answer"], ["Правильный ответ:", "Correct answer:"],
    ["Ваш ответ:", "Your answer:"], ["Ответ соперника:", "Opponent's answer:"], ["Выбранный ответ:", "Your answer:"],
    ["Результат:", "Result:"], ["Время реакции:", "Response time:"], ["Очки за раунд:", "Round points:"],
    ["Текущий счёт в матче:", "Current match score:"], ["Прогресс:", "Progress:"], ["Осталось:", "Remaining:"],
    ["Раунд", "Round"], ["из", "of"], ["Игра", "Game"], ["из ", "of "],
    ["Пауза", "Paused"], ["Продолжить", "Resume"], ["Начать", "Start"], ["Отмена", "Cancel"],
    ["Подтвердить", "Confirm"], ["Закрыть", "Close"], ["Назад", "Back"], ["Далее", "Next"],
    ["Сохранить", "Save"], ["Сбросить", "Reset"], ["Изменить", "Change"], ["Выбрать", "Select"],
    ["Отправить", "Submit"], ["Скопировать", "Copy"], ["Скопировано", "Copied"], ["Не удалось скопировать", "Could not copy"],
    ["Подключение установлено", "Connection established"], ["Соединение установлено", "Connection established"],
    ["Подключение потеряно", "Connection lost"], ["Ожидание подключения", "Waiting for connection"],
    ["Создатель комнаты", "Room host"], ["Гость", "Guest"], ["Приглашение", "Invitation"], ["Ответ", "Response"],
    ["Секунд", "seconds"], ["сек.", "sec"], ["с", "sec"], ["очков", "points"], ["очко", "point"],
    ["штраф", "penalty"], ["бонус", "bonus"], ["Серия побед:", "Win streak:"], ["Серия поражений:", "Loss streak:"],
    ["Новый раунд", "New Round"], ["Следующий раунд", "Next Round"], ["Начать игру", "Start Game"],
    ["Итоги серии", "Series Results"], ["Промежуточный счёт серии", "Series Standings"], ["Итог матча", "Match Summary"],
    ["Загрузка", "Loading"], ["Загружается", "Loading"], ["Нет доступных вопросов", "No questions available"],
    ["Нет доступных заданий", "No assignments available"], ["Выберите хотя бы одну область знаний.", "Select at least one category."],
    ["Выберите хотя бы одну сложность.", "Select at least one difficulty level."], ["Настройки сохранены.", "Settings saved."],
    ["Настройки сброшены.", "Settings reset."], ["Недопустимое значение.", "Invalid value."],
    ["Не удалось запустить игру.", "Could not start the game."], ["Не удалось запустить следующую игру.", "Could not start the next game."],
    ["Проверьте настройки матча.", "Check the match settings."], ["Выполните выбор.", "Make a selection."],
    ["Ожидаем ответа второго игрока…", "Waiting for Player 2's answer…"], ["Ожидаем создателя комнаты…", "Waiting for the room host…"]
  ].forEach(function (pair) { phraseTranslations.set(normalize(pair[0]), pair[1]); });

  addPairs([
    ["Вставьте сюда полный текст приглашения, полученный от друга", "Paste the full invitation received from your friend here"],
    ["Вставьте сюда ответ, который прислал подключающийся игрок", "Paste the response sent by the joining player here"],
    ["Горячие клавиши паузы", "Pause keyboard shortcuts"], ["Главное меню", "Main menu"],
    ["Настройка сетевой комнаты", "Online room setup"], ["Пресет настроек матча", "Match settings preset"],
    ["Формат состязания", "Match format"], ["Выбор формата состязания", "Choose match format"],
    ["Количество игр в серии", "Number of games in the series"], ["Увеличить количество игр в серии", "Increase the number of games in the series"],
    ["Уменьшить количество игр в серии", "Decrease the number of games in the series"], ["Продолжительность матча", "Match duration"],
    ["Режим продолжительности матча", "Match duration mode"], ["Количество раундов", "Number of rounds"],
    ["Увеличить количество раундов", "Increase the number of rounds"], ["Уменьшить количество раундов", "Decrease the number of rounds"],
    ["Количество очков для завершения матча", "Target score to end the match"], ["Увеличить целевое количество очков", "Increase the target score"],
    ["Уменьшить целевое количество очков", "Decrease the target score"], ["Режим времени на игрока", "Player time-bank mode"],
    ["Фиксированное время на игрока в секундах", "Fixed time per player in seconds"], ["Увеличить время на игрока", "Increase time per player"],
    ["Уменьшить время на игрока", "Decrease time per player"], ["Минимальное случайное время на игрока", "Minimum random time per player"],
    ["Увеличить минимальное время", "Increase the minimum time"], ["Уменьшить минимальное время", "Decrease the minimum time"],
    ["Максимальное случайное время на игрока", "Maximum random time per player"], ["Увеличить максимальное время", "Increase the maximum time"],
    ["Уменьшить максимальное время", "Decrease the maximum time"], ["Количество секунд за одно очко преимущества", "Seconds converted into one bonus point"],
    ["Увеличить количество секунд за очко", "Increase seconds per point"], ["Уменьшить количество секунд за очко", "Decrease seconds per point"],
    ["Настройки серий ответов", "Answer streak settings"], ["Минимальный шанс серии побед", "Minimum win-streak chance"],
    ["Максимальный шанс серии побед", "Maximum win-streak chance"], ["Минимальный шанс серии поражений", "Minimum loss-streak chance"],
    ["Максимальный шанс серии поражений", "Maximum loss-streak chance"], ["Выбор категорий", "Category selection"],
    ["Выбор уровней сложности", "Difficulty selection"], ["Время на вопросы отдельных типов сложности", "Time limits for each question type"],
    ["Время на лёгкий вопрос в секундах", "Time limit for an easy question in seconds"],
    ["Время на средний вопрос в секундах", "Time limit for a medium question in seconds"],
    ["Время на сложный вопрос в секундах", "Time limit for a hard question in seconds"],
    ["Время на множественный вопрос в секундах", "Time limit for a multiple-choice question in seconds"],
    ["Время на последовательный вопрос в секундах", "Time limit for an ordering question in seconds"],
        ["Случайный выбор областей и сложностей на матч", "Randomly choose categories and difficulty levels for the match"],
    ["Количество ответов в последовательном вопросе", "Number of items in an ordering question"],
    ["Режим частоты контрольных вопросов", "Challenge-round frequency mode"],
    ["Интервал контрольных вопросов в обычных раундах", "Interval between challenge rounds, counted in regular rounds"],
    ["Минимальный шанс контрольного вопроса", "Minimum chance of a challenge round"], ["Максимальный шанс контрольного вопроса", "Maximum chance of a challenge round"],
    ["Режим времени контрольного вопроса", "Challenge-round timer mode"], ["Время на контрольный вопрос в секундах", "Challenge-question time limit in seconds"],
    ["Минимальное время контрольного вопроса", "Minimum challenge-question time"], ["Максимальное время контрольного вопроса", "Maximum challenge-question time"],
    ["Сложность контрольных вопросов", "Challenge-question difficulty"], ["Категории контрольных вопросов", "Challenge-question categories"],
    ["Режим частоты математических раундов", "Math-round frequency mode"], ["Фиксированный интервал математических раундов", "Fixed interval between math rounds"],
    ["Минимальный шанс математического раунда", "Minimum chance of a math round"], ["Максимальный шанс математического раунда", "Maximum chance of a math round"],
    ["Тип математических заданий", "Math problem type"], ["Сложность математических примеров", "Calculation difficulty"],
    ["Время на математический пример в секундах", "Time limit for a calculation in seconds"], ["Сложность математических уравнений", "Equation difficulty"],
    ["Время на математическое уравнение в секундах", "Time limit for an equation in seconds"],
    ["Режим частоты права на риск", "Risk Option frequency mode"], ["Периодичность права на риск", "Risk Option interval"],
    ["Минимальный шанс появления права на риск", "Minimum chance of a Risk Option"], ["Максимальный шанс появления права на риск", "Maximum chance of a Risk Option"],
    ["Режим времени выбора уверенности", "Confidence selection timer mode"], ["Фиксированное время выбора уверенности в секундах", "Fixed confidence selection time in seconds"],
    ["Минимальное время выбора уверенности", "Minimum confidence selection time"], ["Максимальное время выбора уверенности", "Maximum confidence selection time"],
    ["Режим частоты скрытого прогноза", "Hidden Prediction frequency mode"], ["Фиксированный интервал скрытого прогноза", "Fixed Hidden Prediction interval"],
    ["Минимальный шанс скрытого прогноза", "Minimum chance of a Hidden Prediction"], ["Максимальный шанс скрытого прогноза", "Maximum chance of a Hidden Prediction"],
    ["Режим времени на скрытый прогноз", "Hidden Prediction timer mode"], ["Время на скрытый прогноз", "Hidden Prediction time limit"],
    ["Минимальное случайное время скрытого прогноза", "Minimum random Hidden Prediction time"], ["Максимальное случайное время скрытого прогноза", "Maximum random Hidden Prediction time"],
    ["Режим частоты выбора области и сложности", "Category and difficulty selection frequency mode"],
    ["Интервал появления выбора области и сложности", "Interval between category and difficulty selections"],
    ["Минимальный шанс выбора области и сложности", "Minimum chance of category and difficulty selection"],
    ["Максимальный шанс выбора области и сложности", "Maximum chance of category and difficulty selection"],
    ["Категории секретных заданий", "Secret-assignment categories"], ["Количество доступных секретных заданий", "Number of available secret assignments"],
    ["Режим количества секретных заданий", "Secret-assignment count mode"], ["Фиксированное количество доступных заданий", "Fixed number of available assignments"],
    ["Минимальное случайное количество доступных заданий", "Minimum random number of available assignments"],
    ["Максимальное случайное количество доступных заданий", "Maximum random number of available assignments"],
    ["Минимальный шанс секретного задания", "Minimum chance of a secret assignment"], ["Максимальный шанс секретного задания", "Maximum chance of a secret assignment"],
    ["Режим времени выбора секретного задания", "Secret-assignment timer mode"], ["Фиксированное время выбора секретного задания", "Fixed secret-assignment selection time"],
    ["Минимальное случайное время выбора задания", "Minimum random assignment selection time"], ["Максимальное случайное время выбора задания", "Maximum random assignment selection time"],
    ["Частота появления отказа", "Pass frequency"], ["Фиксированная частота появления отказа", "Fixed pass frequency"],
    ["Минимальный шанс механики ответа или отказа", "Minimum chance of the Answer or Pass mechanic"],
    ["Максимальный шанс механики ответа или отказа", "Maximum chance of the Answer or Pass mechanic"],
    ["Способ выбора набора способностей", "Ability set selection mode"], ["Начальное количество 50/50", "Starting 50/50 charges"],
    ["Минимум начальных 50/50", "Minimum starting 50/50 charges"], ["Максимум начальных 50/50", "Maximum starting 50/50 charges"],
    ["Восстановление 50/50 в раундах", "50/50 recharge interval in rounds"], ["Минимальный интервал восстановления: 50/50, в раундах", "Minimum 50/50 recharge interval in rounds"],
    ["Максимальный интервал восстановления: 50/50, в раундах", "Maximum 50/50 recharge interval in rounds"],
    ["Фиксированный лимит запаса: 50/50, количество", "Fixed 50/50 charge capacity"], ["Минимальный лимит запаса: 50/50, количество", "Minimum 50/50 charge capacity"],
    ["Максимальный лимит запаса: 50/50, количество", "Maximum 50/50 charge capacity"],
    ["Начальный запас: проверка ответа, количество", "Starting Answer Check charges"], ["Минимальный начальный запас: проверка ответа, количество", "Minimum starting Answer Check charges"],
    ["Максимальный начальный запас: проверка ответа, количество", "Maximum starting Answer Check charges"],
    ["Интервал восстановления: проверка ответа, в раундах", "Answer Check recharge interval in rounds"],
    ["Минимальный интервал восстановления: проверка ответа, в раундах", "Minimum Answer Check recharge interval in rounds"],
    ["Максимальный интервал восстановления: проверка ответа, в раундах", "Maximum Answer Check recharge interval in rounds"],
    ["Фиксированный лимит запаса: проверка ответа, количество", "Fixed Answer Check charge capacity"],
    ["Минимальный лимит запаса: проверка ответа, количество", "Minimum Answer Check charge capacity"],
    ["Максимальный лимит запаса: проверка ответа, количество", "Maximum Answer Check charge capacity"],
    ["Начальный запас: щит, количество", "Starting Shield charges"], ["Минимальный начальный запас: щит, количество", "Minimum starting Shield charges"],
    ["Максимальный начальный запас: щит, количество", "Maximum starting Shield charges"], ["Интервал восстановления: щит, в раундах", "Shield recharge interval in rounds"],
    ["Минимальный интервал восстановления: щит, в раундах", "Minimum Shield recharge interval in rounds"],
    ["Максимальный интервал восстановления: щит, в раундах", "Maximum Shield recharge interval in rounds"],
    ["Фиксированный лимит запаса: щит, количество", "Fixed Shield charge capacity"], ["Минимальный лимит запаса: щит, количество", "Minimum Shield charge capacity"],
    ["Максимальный лимит запаса: щит, количество", "Maximum Shield charge capacity"],
    ["Варианты прогноза", "Prediction options"], ["Ввод ответа на математическое задание", "Math answer input"],
    ["Дополнительные действия для специальных вопросов", "Additional actions for special questions"],
    ["Левый игрок: отказаться от ответа", "Player 1: pass"], ["Правый игрок: отказаться от ответа", "Player 2: pass"],
    ["Результат раунда", "Round result"], ["Переход к следующей игре", "Go to the next game"],
    ["Итоги матча", "Match results"], ["Итоги серии игр", "Game series results"],
    ["Результаты секретных заданий", "Secret-assignment results"], ["Подробная аналитика матча", "Detailed match analytics"],
    ["График изменения счёта Левого игрока и Правого игрока", "Score progression for Player 1 and Player 2"],
    ["Профиль управления", "Control profile"], ["Громкость фоновой музыки", "Background music volume"],
    ["Громкость звуковых эффектов", "Sound-effect volume"], ["Десять цветовых тем", "Ten colour themes"],
    ["Одиночная интеллектуальная игра", "Solo knowledge game"], ["Настройка одиночной игры", "Solo game setup"],
    ["Начальный запас времени каждого игрока", "Each player's starting time bank"], ["Ваш начальный запас времени", "Your starting time bank"],
    ["Ваш запас времени", "Your time bank"], ["Ваш запас времени: 1–3600 с · перевод остатка в очки: 1–600 с.", "Your time bank: 1–3,600 sec · convert remaining time at 1 point per 1–600 sec."],
    ["Перед вопросом вы выбираете область знаний и сложность.", "You choose the category and difficulty before the question."],
    ["Перед каждой игрой вы выбираете одну личную цель.", "Before each game, you choose one personal objective."],
    ["Ваш запас: 0–99 · восстановление: 1–999 раундов · лимит запаса: 1–99 · использование: 1 раз за раунд.", "Your charges: 0–99 · recharge: 1–999 rounds · capacity: 1–99 · one use per round."],
    ["Секретное задание", "Secret Assignment"], ["Игрок", "Player"]
  ]);

  function translateConcatenatedOptions(value) {
    let rest = String(value == null ? "" : value).trim();
    const output = [];
    if (!sortedTranslationKeys) {
      sortedTranslationKeys = Array.from(translations.keys()).sort(function (a, b) { return b.length - a.length; });
    }
    while (rest) {
      rest = rest.replace(/^\s+/, "");
      let matched = null;
      let punctuation = "";
      for (let i = 0; i < sortedTranslationKeys.length; i++) {
        const candidate = sortedTranslationKeys[i];
        if (rest.indexOf(candidate) !== 0) continue;
        const next = rest.charAt(candidate.length);
        const nextAfterPunctuation = rest.charAt(candidate.length + 1);
        if (!next || /\s/.test(next)) {
          matched = candidate;
          break;
        }
        if (/[.!?;:,]/.test(next) && (!nextAfterPunctuation || /\s/.test(nextAfterPunctuation))) {
          matched = candidate;
          punctuation = next;
          break;
        }
      }
      if (!matched) {
        output.push(translateText(rest));
        break;
      }
      output.push(translations.get(matched) + punctuation);
      rest = rest.slice(matched.length + punctuation.length);
    }
    return output.join(" ");
  }

  function translateSequenceSteps(value) {
    const source = String(value == null ? "" : value).replace(/\.\s*$/, "");
    return source.split(/\s*→\s*(?=\d+\.\s*)/).map(function (part) {
      const match = part.match(/^(\d+)\.\s*(.+)$/);
      return match ? match[1] + ". " + translateText(match[2].replace(/\.\s*$/, "")) : translateText(part);
    }).join(" → ");
  }

  const patterns = [
    [/^Какие из этих утверждений о теме «(.+)» верны\?$/i, function (_, topic) { return "Which of the following statements about " + translateText(topic) + " are true?"; }],
    [/^Отметьте все достоверные факты, относящиеся к теме «(.+)»\.$/i, function (_, topic) { return "Select all accurate facts related to " + translateText(topic) + "."; }],
    [/^Какие положения по теме «(.+)» соответствуют действительности\?$/i, function (_, topic) { return "Which statements about " + translateText(topic) + " are correct?"; }],
    [/^Проверьте знания о теме «(.+)»: выберите все верные утверждения\.$/i, function (_, topic) { return "Test your knowledge of " + translateText(topic) + ": select all the true statements."; }],
    [/^Какие из приведённых фактов о теме «(.+)» правильны\?$/i, function (_, topic) { return "Which of the following facts about " + translateText(topic) + " are correct?"; }],
    [/^Выстройте элементы по порядку: «(.+)»\. Критерий: (.+)\.$/i, function (_, topic, criterion) { return "Put the elements in order for " + translateText(topic) + ". Criterion: " + translateText(criterion) + "."; }],
    [/^Определите верную последовательность для темы «(.+)»\. Ориентир: (.+)\.$/i, function (_, topic, criterion) { return "Find the correct sequence for " + translateText(topic) + ". Guide: " + translateText(criterion) + "."; }],
    [/^Расположите элементы в правильном порядке: «(.+)»\. Основание: (.+)\.$/i, function (_, topic, criterion) { return "Arrange the elements in the correct order for " + translateText(topic) + ". Basis: " + translateText(criterion) + "."; }],
    [/^В этом задании все четыре утверждения неверны\. Верных вариантов нет\.$/i, function () { return "All four statements in this question are false. There are no correct options."; }],
    [/^Количество верных вариантов:\s*(\d+)\.\s*(.*)$/i, function (_, count, statements) { return "Number of correct options: " + count + ". " + translateConcatenatedOptions(statements); }],
    [/^Правильная последовательность:\s*(.+)$/i, function (_, steps) { return "Correct order: " + translateSequenceSteps(steps); }],
    [/^Раунд\s+(\d+)\s+из\s+(\d+)$/i, function (_, a, b) { return "Round " + a + " of " + b; }],
    [/^Какому государству принадлежит этот флаг\?$/i, function () { return "Which country does this flag belong to?"; }],
    [/^Какой флаг принадлежит государству «(.+)»\?$/i, function (_, country) { return "Which flag belongs to " + translateText(country) + "?"; }],
    [/^Столицей какого государства является город «(.+)»\?$/i, function (_, capital) { return "Which country's capital is " + translateText(capital) + "?"; }],
    [/^Какова столица государства «(.+)»\?$/i, function (_, country) { return "What is the capital of " + translateText(country) + "?"; }],
    [/^Этот флаг принадлежит государству «(.+)»\.$/i, function (_, country) { return "This flag belongs to " + translateText(country) + "."; }],
    [/^Флаг государства «(.+)» выбран верно\.$/i, function (_, country) { return "The flag of " + translateText(country) + " is correct."; }],
    [/^«(.+)» — столица государства «(.+)»\.$/i, function (_, capital, country) { return translateText(capital) + " is the capital of " + translateText(country) + "."; }],
    [/^Столица государства «(.+)» — «(.+)»\.$/i, function (_, country, capital) { return "The capital of " + translateText(country) + " is " + translateText(capital) + "."; }],
    [/^Цель матча\s*[—–-]\s*(\d+)\s+очков$/i, function (_, n) { return "Match target: " + n + " points"; }],
    [/^Серия побед:\s*(\d+)$/i, function (_, n) { return "Win streak: " + n; }],
    [/^Серия поражений:\s*(\d+)$/i, function (_, n) { return "Loss streak: " + n; }],
    [/^Игра\s+(\d+)\s+из\s+(\d+)$/i, function (_, a, b) { return "Game " + a + " of " + b; }],
    [/^Игра\s+(\d+)$/i, function (_, a) { return "Game " + a; }],
    [/^Вопросов?:\s*(\d+)$/i, function (_, n) { return n + " questions"; }],
    [/^Заданий?:\s*(\d+)$/i, function (_, n) { return n + " assignments"; }],
    [/^Осталось:\s*([\d.,]+)\s*с$/i, function (_, n) { return "Time left: " + n.replace(",", ".") + " sec"; }],
    [/^([\d.,]+)\s*с$/i, function (_, n) { return n.replace(",", ".") + " sec"; }],
    [/^([\d.,]+)\s*секунд?$/i, function (_, n) { return n.replace(",", ".") + " seconds"; }],
    [/^([\d.,]+)\s*очк(о|а|ов)$/i, function (_, n) { return n + " points"; }],
    [/^Победитель:\s*(.+)$/i, function (_, who) { return "Winner: " + translateText(who); }],
    [/^Игрок\s+(\d+)$/i, function (_, n) { return "Player " + n; }],
    [/^Категория:\s*(.+)$/i, function (_, x) { return "Category: " + translateText(x); }],
    [/^Сложность:\s*(.+)$/i, function (_, x) { return "Difficulty: " + translateText(x); }],
    [/^Правильный ответ:\s*(.*)$/i, function (_, x) { return "Correct answer: " + translateText(x); }],
    [/^Время на вопрос:\s*(.*)$/i, function (_, x) { return "Question time: " + translateText(x); }],
    [/^Время выбора:\s*(.*)$/i, function (_, x) { return "Selection time: " + translateText(x); }],
    [/^Прогресс:\s*(\d+)\s*\/\s*(\d+)(.*)$/i, function (_, a, b, tail) { return "Progress: " + a + " / " + b + translateText(tail); }],
    [/^([\d.,]+)\s*из\s*([\d.,]+)$/i, function (_, a, b) { return a + " of " + b; }],
    // Compact labels and fully composed messages generated by the live match UI.
    [/^ЛИЧНАЯ ЦЕЛЬ · (СЕТЕВАЯ ДУЭЛЬ|ОДИНОЧНАЯ ИГРА|ПОДГОТОВКА К ИГРЕ)$/i, function (_, mode) { return "PERSONAL OBJECTIVE · " + ({ "СЕТЕВАЯ ДУЭЛЬ": "ONLINE DUEL", "ОДИНОЧНАЯ ИГРА": "SOLO GAME", "ПОДГОТОВКА К ИГРЕ": "GAME SETUP" }[mode]); }],
    [/^Выберите одну личную цель из (.+)\. Задание будет действовать до конца этой игры\.$/i, function (_, count) { return "Choose one personal objective from " + translateText(count) + ". It will remain active until the end of this game."; }],
    [/^Игрок (\d+) выбирает одну цель из (.+)\. Задание будет действовать до конца этой игры\.$/i, function (_, player, count) { return "Player " + player + " is choosing one objective from " + translateText(count) + ". It will remain active until the end of this game."; }],
    [/^Сейчас секретное задание выбирает (.+)\.$/i, function (_, who) { return "Secret assignment selection: " + translateText(who) + "."; }],
    [/^Компьютер выбирает личную цель\.$/i, function () { return "The CPU is choosing a personal objective."; }],
    [/^Компьютер выбирает секретное задание$/i, function () { return "The CPU is choosing a secret assignment"; }],
    [/^Соперник выбирает секретное задание$/i, function () { return "Your opponent is choosing a secret assignment"; }],
    [/^Вы выбираете секретное задание$/i, function () { return "You are choosing a secret assignment"; }],
    [/^Выберите секретное задание$/i, function () { return "Choose a secret assignment"; }],
    [/^Выбор секретного задания$/i, function () { return "Secret Assignment Selection"; }],
    [/^Соперник выбирает один из вариантов$/i, function () { return "Your opponent is choosing one of the options"; }],
    [/^Промежуточный выбор компьютера скрыт\.$/i, function () { return "The CPU's interim selection is hidden."; }],
    [/^Компьютер просматривает доступные цели и подтвердит одну из них\.$/i, function () { return "The CPU is reviewing the available objectives and will confirm one."; }],
    [/^Список вариантов и содержание выбора скрыты настройками комнаты\. Игра начнётся автоматически после подтверждения\.$/i, function () { return "The room settings hide the options and the selected objective. The game will start automatically once the selection is confirmed."; }],
    [/^Ожидайте, пока игрок подтвердит один из вариантов\.$/i, function () { return "Wait for the player to confirm one of the options."; }],
    [/^Ожидаем выбора подключённого игрока…$/i, function () { return "Waiting for the connected player to choose…"; }],
    [/^Ожидаем выбора игрока (\d+)…$/i, function (_, player) { return "Waiting for Player " + player + " to choose…"; }],
    [/^Ожидаем вашего выбора…$/i, function () { return "Waiting for you to choose…"; }],
    [/^Выбор сейчас делает игрок (\d+)\.$/i, function (_, player) { return "Player " + player + " is making the selection."; }],
    [/^(.+) — (выбор задания|перемещение|прогноз) · (.+) — подтвердить$/i, function (_, navigationKeys, action, confirmKey) { return navigationKeys + " — " + translateText(action) + " · " + confirmKey + " — confirm"; }],
    [/^Сейчас прогноз выбирает (Левый|Правый) игрок\.$/i, function (_, side) { return "Player " + (side === "Левый" ? "1" : "2") + " is making a prediction."; }],
    [/^Компьютер выбирает прогноз…$/i, function () { return "The CPU is choosing a prediction…"; }],
    [/^Компьютер принимает решение…$/i, function () { return "The CPU is deciding…"; }],
    [/^Ожидаем подтверждения вашего прогноза…$/i, function () { return "Waiting for you to confirm your prediction…"; }],
    [/^Ожидаем, пока подключённый игрок (\d+) подтвердит прогноз…$/i, function (_, player) { return "Waiting for connected Player " + player + " to confirm the prediction…"; }],
    [/^Прогноз предыдущего игрока зафиксирован и скрыт до завершения вопроса\.$/i, function () { return "The previous player's prediction is locked and hidden until the question is over."; }],
    [/^Прогноз соперника зафиксирован и скрыт до раскрытия результата\.$/i, function () { return "Your opponent's prediction is locked and hidden until the result is revealed."; }],
    [/^Прогноз соперника зафиксирован; содержание скрыто до раскрытия результата\.$/i, function () { return "Your opponent's prediction is locked; its content remains hidden until the result is revealed."; }],
    [/^Вы фиксируете собственный прогноз до начала вопроса\.$/i, function () { return "You lock in your own prediction before the question appears."; }],
    [/^Оба игрока по очереди фиксируют прогноз до начала вопроса\.$/i, function () { return "Both players take turns locking in their predictions before the question appears."; }],
    [/^Ваш прогноз$/i, function () { return "Your Prediction"; }],
    [/^Прогноз соперника$/i, function () { return "Opponent's Prediction"; }],
    [/^Прогноз компьютера$/i, function () { return "CPU Prediction"; }],
    [/^ВЫБРАНО$/i, function () { return "SELECTED"; }],
    [/^Случайный выбор областей знаний: доступно (\d+) вопросов$/i, function (_, count) { return "Random category selection: " + count + " questions available"; }],
    [/^В доступном пуле (\d+) обычных вопросов, а с учётом контрольных и математических раундов требуется (\d+)\. Уменьшите число раундов или выберите больше областей\/уровней сложности\.$/i, function (_, available, required) { return "The available pool contains " + available + " standard questions, but " + required + " are required for the match, including challenge and maths rounds. Reduce the number of rounds or select more categories and difficulty levels."; }],
    [/^([\d.,]+)\s*с$/i, function (_, n) { return n.replace(",", ".") + " sec"; }],
    [/^(\d+) доступно$/i, function (_, n) { return n + " available"; }],
    [/^(\d+) вариантов?$/i, function (_, n) { return n + (n === "1" ? " option" : " options"); }],
    [/^одного варианта$/i, function () { return "one option"; }],
    [/^Следующий раунд автоматически запустит создатель комнаты$/i, function () { return "The room host will automatically start the next round"; }],
    [/^Следующий раунд →$/i, function () { return "Next Round →"; }],
    [/^Начать одиночную игру →$/i, function () { return "Start Solo Game →"; }],
    [/^Начать игру с компьютером →$/i, function () { return "Play vs. CPU →"; }],
    [/^Начать дуэль →$/i, function () { return "Start Duel →"; }],
    [/^Цель матча — (.+) очков$/i, function (_, score) { return "Match target — " + score + " points"; }],
    [/^ДОПОЛНИТЕЛЬНАЯ ИГРА · преимущество по счёту определит победителя$/i, function () { return "OVERTIME · the higher score determines the winner"; }],
    [/^Компьютер думает$/i, function () { return "CPU is thinking"; }],
    [/^Ожидание ответа\.\.\.$/i, function () { return "Waiting for an answer…"; }],
    [/^Числовой ответ принят$/i, function () { return "Numerical answer submitted"; }],
    [/^Соберите последовательность$/i, function () { return "Arrange the sequence"; }],
    [/^Последовательность подтверждена$/i, function () { return "Sequence submitted"; }],
    [/^Отказался от ответа$/i, function () { return "Passed on the question"; }],
    [/^Введите число и подтвердите ответ$/i, function () { return "Enter a number and submit your answer"; }],
    [/^Проверка$/i, function () { return "Check"; }],
    [/^Щит$/i, function () { return "Shield"; }],
    [/^Не удалось скопировать\. Выделите текст вручную\.$/i, function () { return "Could not copy. Select the text manually."; }],
    // Runtime labels, compact status lines, counters, and round-result summaries.
    [/^Сейчас выбирает Игрок\s+(\d+)$/i, function (_, n) { return "Player " + n + " is choosing"; }],
    [/^Соединение установлено\. Вы — (Левый|Правый) игрок$/i, function (_, side) { return "Connection established. You are " + (side === "Левый" ? "Player 1" : "Player 2") + "."; }],
    [/^Осталось ([\d.,]+) с\. Не сделанный выбор автоматически станет осторожным\.$/i, function (_, n) { return "Time left: " + n.replace(",", ".") + " sec. An unmade choice will default to Cautious."; }],
    [/^Осталось ([\d.,]+) с\. По истечении времени автоматически фиксируется «Не успеет»\.$/i, function (_, n) { return "Time left: " + n.replace(",", ".") + " sec. If time runs out, “Too Slow” will be submitted automatically."; }],
    [/^Время: ([\d.,]+) с$/i, function (_, n) { return "Time: " + n.replace(",", ".") + " sec"; }],
    [/^Ответ принят \(([\d.,]+) с\)$/i, function (_, n) { return "Answer submitted (" + n.replace(",", ".") + " sec)"; }],
    [/^Ответ принят: (\d+) вариантов?$/i, function (_, n) { return "Answer submitted · " + n + (n === "1" ? " option" : " options"); }],
    [/^Порядок собран: (\d+) · не подтверждён$/i, function (_, n) { return "Sequence arranged: " + n + " · not submitted"; }],
    [/^Выбрано: (\d+) · не подтверждено$/i, function (_, n) { return "Selected: " + n + " · not submitted"; }],
    [/^Отказ зафиксирован · ([−-]?[\d.,]+) очков?$/i, function (_, n) { return "Pass recorded · " + n.replace(",", ".") + " points"; }],
    [/^Точная последовательность · (\d+)\/(\d+) позиций$/i, function (_, a, b) { return "Exact sequence · " + a + "/" + b + " positions"; }],
    [/^Нет верных позиций · (\d+)\/(\d+)$/i, function (_, a, b) { return "No correct positions · " + a + "/" + b; }],
    [/^Позиция (\d+) в последовательности игрока (\d+)$/i, function (_, pos, player) { return "Position " + pos + " in Player " + player + "’s sequence"; }],
    [/^Игрок (\d+) \(([^)]+)\) выбирает сложность для области «(.+)»$/i, function (_, player, level, category) { return "Player " + player + " is choosing the difficulty for “" + translateText(category) + "” (" + translateText(level) + ")."; }],
    [/^Прогноз соперника о твоём ответе: «(.+)» · Игрок (\d+)$/i, function (_, prediction, player) { return "Your opponent’s prediction for your answer: “" + translateText(prediction) + "” · Player " + player; }],
    [/^Ваш прогноз зафиксирован: «(.+)»\. Ожидается выбор соперника\.$/i, function (_, prediction) { return "Your prediction has been recorded: “" + translateText(prediction) + "”. Waiting for your opponent to choose."; }],
    [/^Выбор соперника показан пометкой «Выбрано»\. Варианты доступны для просмотра, но выбор соперника скрыт\.$/i, function () { return "Your opponent’s selection is marked as “Selected”. You can view the options, but their choice remains hidden."; }],
    [/^Вы ожидаете подтверждения выбора соперником…$/i, function () { return "Waiting for your opponent to confirm their selection…"; }],
    [/^Ожидаем подтверждения выбора соперником…$/i, function () { return "Waiting for your opponent to confirm their selection…"; }],
    [/^В выбранных областях знаний нет доступных вопросов\. Выберите другие категории или сложности\.$/i, function () { return "No questions are available in the selected categories. Choose different categories or difficulty levels."; }],
    [/^Выберите хотя бы одну область знаний или вернитесь к категориям обычной игры\.$/i, function () { return "Select at least one knowledge category or return to the regular game categories."; }],
    [/^Цифры 0–9: (.+)$/i, function (_, digits) { return "Digits 0–9: " + digits; }],
    [/^Подтвердить: Enter · очистить: Backspace$/i, function () { return "Submit: Enter · clear: Backspace"; }],
    [/^МАТЕМАТИЧЕСКИЙ РАУНД ЗАВЕРШЁН$/i, function () { return "MATH ROUND COMPLETE"; }],
    [/^Математический раунд завершён$/i, function () { return "Math round complete"; }],
    [/^КОНТРОЛЬНЫЙ ВОПРОС ЗАВЕРШЁН$/i, function () { return "CHALLENGE QUESTION COMPLETE"; }],
    [/^Контрольный вопрос завершён$/i, function () { return "Challenge question complete"; }],
    [/^Вопрос завершён · временная дуэль$/i, function () { return "Question complete · timed duel"; }],
    [/^Событий (\d+) · включая начальную точку$/i, function (_, n) { return "Events: " + n + " · including the starting point"; }],
    [/^(\d+) событий · включая начальную точку$/i, function (_, n) { return "Events: " + n + " · including the starting point"; }],
    [/^Итоговый счёт: (.+) · разница: (\d+) · обычных раундов: (\d+) · контрольных: (\d+) · всего завершено: (\d+) · продолжительность (.+)$/i, function (_, score, margin, regular, challenge, total, duration) { return "Final score: " + score + " · margin: " + margin + " · standard rounds: " + regular + " · challenge rounds: " + challenge + " · completed: " + total + " · duration: " + duration; }],
    [/^Одиночных побед Левого игрока: (\d+) · Правого игрока: (\d+) · оба ответили правильно: (\d+) · одновременные правильные ответы: (\d+)\.$/i, function (_, p1, p2, both, simultaneous) { return "Solo wins — Player 1: " + p1 + " · Player 2: " + p2 + " · both answered correctly: " + both + " · simultaneous correct answers: " + simultaneous + "."; }],
    [/^Сыграно игр: (\d+) из (\d+) · победы (\d+) · ничьи (\d+) · поражения (\d+)$/i, function (_, played, total, wins, draws, losses) { return "Games played: " + played + " of " + total + " · wins: " + wins + " · draws: " + draws + " · losses: " + losses; }],
    // Dynamically generated secret-assignment titles.
    [/^Ответить на (\d+) вопросов по области «(.+)»$/i, function (_, n, category) { return "Answer " + n + (n === "1" ? " question" : " questions") + " in “" + translateText(category) + "”"; }],
    [/^Правильно ответить на (\d+) вопросов по области «(.+)»$/i, function (_, n, category) { return "Answer " + n + (n === "1" ? " question" : " questions") + " correctly in “" + translateText(category) + "”"; }],
    [/^Ответить быстрее соперника на (\d+) вопросов по области «(.+)»$/i, function (_, n, category) { return "Beat your opponent's response time on " + n + (n === "1" ? " question" : " questions") + " in “" + translateText(category) + "”"; }],
    [/^Получить положительный результат в (\d+) раундах по области «(.+)»$/i, function (_, n, category) { return "Earn positive points in " + n + " rounds in “" + translateText(category) + "”"; }],
    [/^Ответить быстрее 10 секунд на (\d+) вопросов по области «(.+)»$/i, function (_, n, category) { return "Answer " + n + (n === "1" ? " question" : " questions") + " in “" + translateText(category) + "” within 10 seconds"; }],
    [/^Выиграть (\d+) раундов по области «(.+)»$/i, function (_, n, category) { return "Win " + n + " rounds in “" + translateText(category) + "”"; }],
    [/^Дать (\d+) правильных ответов подряд по области «(.+)»$/i, function (_, n, category) { return "Give " + n + " correct answers in a row in “" + translateText(category) + "”"; }],
    [/^Ответить на (\d+) вопросов (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Answer " + n + (n === "1" ? " question " : " questions ") + translateText(level + " сложности"); }],
    [/^Правильно ответить на (\d+) вопросов (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Answer " + n + (n === "1" ? " question " : " questions ") + "correctly " + translateText(level + " сложности"); }],
    [/^Ответить быстрее соперника на (\d+) вопросов (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Beat your opponent's response time on " + n + (n === "1" ? " question " : " questions ") + translateText(level + " сложности"); }],
    [/^Получить положительный результат в (\d+) раундах (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Earn positive points in " + n + " rounds " + translateText(level + " сложности"); }],
    [/^Ответить быстрее 10 секунд на (\d+) вопросов (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Answer " + n + (n === "1" ? " question " : " questions ") + translateText(level + " сложности") + " within 10 seconds"; }],
    [/^Выиграть (\d+) раундов (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Win " + n + " rounds " + translateText(level + " сложности"); }],
    [/^Дать (\d+) правильных ответов подряд (лёгкой|средней|высокой|множественной|последовательной) сложности$/i, function (_, n, level) { return "Give " + n + " correct answers in a row " + translateText(level + " сложности"); }],
    [/^Ответить быстрее соперника (\d+) раз$/i, function (_, n) { return "Beat your opponent's response time " + n + (n === "1" ? " time" : " times"); }],
    [/^Получить максимальный бонус за серию побед (\d+) раз$/i, function (_, n) { return "Earn the maximum win-streak bonus " + n + (n === "1" ? " time" : " times"); }],
    [/^Выиграть (\d+) раундов$/i, function (_, n) { return "Win " + n + " rounds"; }],
    [/^Правильно ответить на (\d+) вопросов$/i, function (_, n) { return "Answer " + n + (n === "1" ? " question" : " questions") + " correctly"; }],
    [/^Дать (\d+) правильных ответов подряд$/i, function (_, n) { return "Give " + n + " correct answers in a row"; }],
    [/^Дать ответы на (\d+) вопросов$/i, function (_, n) { return "Submit answers to " + n + (n === "1" ? " question" : " questions"); }],
    [/^Выиграть (\d+) математических раундов$/i, function (_, n) { return "Win " + n + " maths rounds"; }],
    [/^Ответить на (\d+) математических заданий$/i, function (_, n) { return "Answer " + n + (n === "1" ? " maths problem" : " maths problems"); }],
    [/^Решить правильно (\d+) математических заданий$/i, function (_, n) { return "Solve " + n + (n === "1" ? " maths problem" : " maths problems") + " correctly"; }],
    [/^Получить положительные очки в (\d+) математических раундах$/i, function (_, n) { return "Earn positive points in " + n + " maths rounds"; }],
    [/^Решить быстрее 10 секунд (\d+) математических заданий$/i, function (_, n) { return "Solve " + n + (n === "1" ? " maths problem" : " maths problems") + " within 10 seconds"; }],
    [/^Ответить на (\d+) контрольных вопросов$/i, function (_, n) { return "Answer " + n + (n === "1" ? " challenge question" : " challenge questions"); }],
    [/^Использовать отказ от ответа (\d+) раз$/i, function (_, n) { return "Pass on " + n + (n === "1" ? " question" : " questions"); }],
    [/^Выбрать «Уверенно» в «Праве на риск» (\d+) раз$/i, function (_, n) { return "Choose “Confident” in the Risk Option " + n + (n === "1" ? " time" : " times"); }],
    [/^Ответить быстрее 10 секунд (\d+) раз$/i, function (_, n) { return "Submit an answer within 10 seconds " + n + (n === "1" ? " time" : " times"); }],
    [/^Получить положительный результат в (\d+) раундах$/i, function (_, n) { return "Earn positive points in " + n + " rounds"; }],
    [/^Обычный раунд (\d+) · сыграно (\d+)$/i, function (_, round, played) { return "Standard round " + round + " · played: " + played; }],
    [/^Временная дуэль · раунд (\d+)$/i, function (_, round) { return "Timed duel · round " + round; }],
    [/^Игра (\d+) из (\d+) · серия продолжается$/i, function (_, game, total) { return "Game " + game + " of " + total + " · series continues"; }],
    [/^Перейти к игре (\d+) →$/i, function (_, n) { return "Go to Game " + n + " →"; }],
    [/^Настроить игру (\d+) из (\d+)$/i, function (_, n, total) { return "Set Up Game " + n + " of " + total; }],
    [/^Игрок (\d+) выбирает секретное задание$/i, function (_, n) { return "Player " + n + " is choosing a secret assignment"; }],
    [/^Ожидайте создателя комнаты$/i, function () { return "Waiting for the room host"; }],
    [/^Ожидайте запуска создателем$/i, function () { return "Waiting for the host to start"; }],
    [/^МАТЕМАТИКА · ПРИМЕРЫ · (ЛЁГКИЙ|СРЕДНИЙ|СЛОЖНЫЙ)$/i, function (_, level) { return "MATHEMATICS · CALCULATIONS · " + ({ "ЛЁГКИЙ": "EASY", "СРЕДНИЙ": "MEDIUM", "СЛОЖНЫЙ": "HARD" }[level.toUpperCase()] || translateText(level)).toUpperCase(); }],
    [/^Вопросов? (\d+)$/i, function (_, n) { return n + " questions"; }],
    [/^(\d+) вопрос(?:а|ов)?$/i, function (_, n) { return n + (n === "1" ? " question" : " questions"); }],
    [/^(\d+) вопросов · лёгкие (\d+) · средние (\d+) · высокие (\d+) · множественные (\d+) · последовательные (\d+)$/i, function (_, total, easy, medium, hard, multiple, sequence) { return total + " questions · Easy " + easy + " · Medium " + medium + " · Hard " + hard + " · Multiple-choice " + multiple + " · Ordering " + sequence; }]
  ];

  // Locale-aware numeric units used in answers, scores, and explanations.
  const unitPatterns = [
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*см²$/i, function (_, n) { return n.replace(/\s+/g, "") .replace(",", ".") + " cm²"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*см³$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " cm³"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*см$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " cm"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*мм²$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " mm²"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*мм³$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " mm³"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*мм$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " mm"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*м²$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " m²"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*м³$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " m³"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*км\/ч$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " km/h"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*км$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " km"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*м$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " m"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*мл$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " ml"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*л$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " L"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*кг$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " kg"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*г$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " g"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*руб(?:ль|ля|лей)$/i, function (_, n) { return n.replace(/\s+/g, "").replace(",", ".") + " roubles"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*день$/i, function (_, n) { return n + " day"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*дня$/i, function (_, n) { return n + " days"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*дней$/i, function (_, n) { return n + " days"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*минут(?:а|ы)?$/i, function (_, n) { return n + " minutes"; }],
    [/^([\d\s\u00a0]+(?:[.,]\d+)?)\s*час(?:а|ов)?$/i, function (_, n) { return n + " hours"; }]
  ];
  Array.prototype.unshift.apply(patterns, unitPatterns);

  let phraseKeys = Array.from(phraseTranslations.keys()).sort(function (a, b) { return b.length - a.length; });

  // Later localisation modules register additional phrase fragments. Keep the
  // substring index in sync; otherwise entries added by i18n-runtime.js are
  // available for exact matches but silently ignored in composed UI strings.
  function addPhrasePairs(rows) {
    (rows || []).forEach(function (pair) {
      if (!Array.isArray(pair) || pair.length < 2) return;
      const source = normalize(pair[0]);
      // Only multi-token phrases are indexed here. Single words are handled by
      // exact matches/patterns to avoid replacing short fragments inside words.
      if (source.length < 5 || !/\s/.test(source)) return;
      phraseTranslations.set(source, String(pair[1]));
    });
    phraseKeys = Array.from(phraseTranslations.keys()).sort(function (a, b) { return b.length - a.length; });
  }

  function translateText(value) {
    const source = String(value == null ? "" : value);
    const key = normalize(source);
    if (!key) return source;
    if (translations.has(key)) return preserveOuterWhitespace(source, translations.get(key));
    const countries = global.GeoData && Array.isArray(global.GeoData.COUNTRIES) ? global.GeoData.COUNTRIES : [];
    // Geography explanations append a country-specific capital note to an otherwise
    // translatable sentence. Translate that suffix independently, then translate the
    // sentence prefix so no explanatory note leaks into the English UI.
    for (let i = 0; i < countries.length; i++) {
      const note = countries[i] && countries[i].capitalNote;
      if (!note) continue;
      const noteKey = normalize(note);
      if (key.endsWith(noteKey) && translations.has(noteKey)) {
        const prefix = source.slice(0, source.length - note.length).replace(/\s+$/, "");
        const translatedPrefix = translateText(prefix);
        const translatedNote = translations.get(noteKey);
        if (translatedPrefix !== prefix || translatedNote !== note) {
          return preserveOuterWhitespace(source, translatedPrefix + (prefix ? " " : "") + translatedNote);
        }
      }
    }
    for (let i = 0; i < countries.length; i++) {
      const country = countries[i];
      if (normalize(country.name) === key && country.nameEnglish) return preserveOuterWhitespace(source, country.nameEnglish);
      if (normalize(country.capital) === key && country.capitalEnglish) return preserveOuterWhitespace(source, country.capitalEnglish);
      if (Array.isArray(country.alternativeNames) && country.nameEnglish && country.alternativeNames.some(function (name) { return normalize(name) === key; })) return preserveOuterWhitespace(source, country.nameEnglish);
      if (Array.isArray(country.capitalAliases) && country.capitalEnglish && country.capitalAliases.some(function (name) { return normalize(name) === key; })) return preserveOuterWhitespace(source, country.capitalEnglish);
    }
    for (let i = 0; i < patterns.length; i++) {
      const match = key.match(patterns[i][0]);
      if (match) return preserveOuterWhitespace(source, patterns[i][1].apply(null, match));
    }
    // Replace known labels/phrases in generated sentences containing dynamic values.
    let output = key;
    let changed = false;
    phraseKeys.forEach(function (phrase) {
      if (output.indexOf(phrase) !== -1) {
        output = output.split(phrase).join(phraseTranslations.get(phrase));
        changed = true;
      }
    });
    if (!changed || /[А-Яа-яЁё]/.test(output)) return source;
    return preserveOuterWhitespace(source, output);
  }

  function preserveOuterWhitespace(source, translated) {
    const leading = (source.match(/^\s*/) || [""])[0];
    const trailing = (source.match(/\s*$/) || [""])[0];
    return leading + translated + trailing;
  }

  function getTextRecord(node) {
    let record = textRecords.get(node);
    const current = node.nodeValue;
    if (!record || current !== record.rendered) {
      record = { original: current, rendered: current };
      textRecords.set(node, record);
    }
    return record;
  }

  function translateNode(node) {
    if (!node || node.nodeType !== 3 || !node.parentNode) return;
    const record = getTextRecord(node);
    const next = language === "en" ? translateText(record.original) : record.original;
    if (node.nodeValue !== next) {
      record.rendered = next;
      node.nodeValue = next;
    } else {
      record.rendered = next;
    }
  }

  function getAttributeRecord(element, name) {
    let records = attributeRecords.get(element);
    if (!records) { records = Object.create(null); attributeRecords.set(element, records); }
    const current = element.getAttribute(name);
    let record = records[name];
    if (!record || current !== record.rendered) {
      record = { original: current, rendered: current };
      records[name] = record;
    }
    return record;
  }

  const TRANSLATABLE_ATTRIBUTES = ["title", "aria-label", "aria-description", "placeholder", "data-duo-text", "data-solo-text", "data-duo-aria-label", "data-solo-aria-label", "data-duo-title", "data-solo-title", "alt"];

  function translateAttributes(element) {
    if (!element || element.nodeType !== 1) return;
    const names = TRANSLATABLE_ATTRIBUTES.slice();
    if (element.matches && element.matches('input[type="button"], input[type="submit"], input[type="reset"]')) names.push("value");
    names.forEach(function (name) {
      if (!element.hasAttribute(name)) return;
      const record = getAttributeRecord(element, name);
      const next = language === "en" ? translateText(record.original) : record.original;
      if (element.getAttribute(name) !== next) {
        record.rendered = next;
        element.setAttribute(name, next);
      } else {
        record.rendered = next;
      }
    });
  }

  function translateTree(root) {
    if (!root) return;
    applying = true;
    try {
      if (root.nodeType === 3) translateNode(root);
      else if (root.nodeType === 1 || root.nodeType === 9 || root.nodeType === 11) {
        if (root.nodeType === 1) translateAttributes(root);
        const doc = root.ownerDocument || root;
        const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) translateNode(node);
        if (root.querySelectorAll) root.querySelectorAll("*").forEach(translateAttributes);
      }
    } finally { applying = false; }
  }

  function setLanguage(nextLanguage) {
    const next = nextLanguage === "en" ? "en" : "ru";
    language = next;
    try { global.localStorage.setItem(STORAGE_KEY, next); } catch (error) { /* Storage is optional. */ }
    if (global.document) {
      global.document.documentElement.lang = next;
      global.document.documentElement.setAttribute("data-language", next);
      const title = next === "en" ? "Voprosimus — a quiz game for solo play and two-player duels" : "Вопросимус — интеллектуальная дуэль для двух игроков";
      global.document.title = title;
      const descriptionMeta = global.document.querySelector('meta[name="description"]');
      if (descriptionMeta) descriptionMeta.setAttribute("content", next === "en"
        ? "Voprosimus is a quiz game for solo play, computer opponents and two-player duels, with 10 knowledge categories and 2,780 questions and challenges."
        : "Вопросимус — интеллектуальная викторина: одиночная игра, дуэль двух игроков, бот, 10 категорий знаний и несколько типов вопросов.");
      const ogTitle = global.document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute("content", next === "en" ? "Voprosimus — a knowledge duel" : "Вопросимус — интеллектуальная дуэль");
      const ogDescription = global.document.querySelector('meta[property="og:description"]');
      if (ogDescription) ogDescription.setAttribute("content", next === "en"
        ? "Play solo, challenge the computer or compete in a two-player duel. Explore 10 knowledge categories and 2,780 questions and challenges."
        : "Проверьте знания в одиночку, с ботом или в дуэли с другом. 10 категорий и 2 780 вопросов и заданий.");
      translateTree(global.document.body);
      global.document.querySelectorAll("[data-game-language]").forEach(function (button) {
        const active = button.getAttribute("data-game-language") === next;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }
    try { global.dispatchEvent(new CustomEvent("game-language-change", { detail: { language: next } })); } catch (error) { /* Older browser. */ }
    return next;
  }

  function getLanguage() { return language; }

  function init() {
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY);
      language = saved === "en" ? "en" : "ru";
    } catch (error) { language = "ru"; }

    if (global.document) {
      global.document.querySelectorAll("[data-game-language]").forEach(function (button) {
        button.addEventListener("click", function () { setLanguage(button.getAttribute("data-game-language")); });
      });
      if (global.MutationObserver && global.document.body) {
        observer = new MutationObserver(function (mutations) {
          if (applying || language !== "en") return;
          mutations.forEach(function (mutation) {
            if (mutation.type === "characterData") translateNode(mutation.target);
            else if (mutation.type === "childList") mutation.addedNodes.forEach(function (node) {
              if (node.nodeType === 3) translateNode(node);
              else translateTree(node);
            });
            else if (mutation.type === "attributes") translateAttributes(mutation.target);
          });
        });
        observer.observe(global.document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: TRANSLATABLE_ATTRIBUTES.concat(["value"]) });
      }
      setLanguage(language);
      // Translate the document metadata and any text added during application startup.
      const description = global.document.querySelector('meta[name="description"]');
      if (description && language === "en") description.setAttribute("content", "A quiz game for one or two players. Test your knowledge and quick thinking.");
    }
  }

  global.GameI18n = {
    getLanguage: getLanguage,
    setLanguage: setLanguage,
    t: translateText,
    addTranslations: function (pairs) { addPairs(pairs || []); addPhrasePairs(pairs || []); if (language === "en" && global.document) translateTree(global.document.body); },
    addPatterns: function (rows) {
      if (Array.isArray(rows) && rows.length) Array.prototype.unshift.apply(patterns, rows);
      if (language === "en" && global.document) translateTree(global.document.body);
    },
    translateTree: translateTree
  };

  if (global.document) {
    if (global.document.readyState === "loading") global.document.addEventListener("DOMContentLoaded", init, { once: true });
    else init();
  }
})(window);
