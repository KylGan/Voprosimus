/* Live UI localisation for text assembled by the app while a match is running. */
(function (global) {
  "use strict";
  if (!global.GameI18n || typeof global.GameI18n.addPatterns !== "function") return;

  global.GameI18n.addTranslations([
    ["Пробел", "Space"],
    ["перемещение", "move"],
    ["подтвердить", "confirm"],
    ["выбор задания", "assignment selection"],
    ["прогноз", "prediction"],
    ["тот же игрок", "the same player"],
    ["другой игрок", "the other player"],
    ["выбранной области", "selected category"],
    ["область знаний", "knowledge category"],
    ["сложность", "difficulty"],
    ["Счёт серии:", "Series score:"]
  ]);

  global.GameI18n.addPatterns([
    [/^Начать серию из (\d+) игр →$/i, function (_, count) { return "Start a series of " + count + " games →"; }],
    [/^Начать игру (\d+) из (\d+) →$/i, function (_, game, total) { return "Start Game " + game + " of " + total + " →"; }],
    [/^Начать игру (\d+) →$/i, function (_, game) { return "Start Game " + game + " →"; }],
    [/^(ОБЫЧНЫЙ ВОПРОС|КОНТРОЛЬНЫЙ ВОПРОС) · ВЫБОР ПЕРЕД РАУНДОМ$/i, function (_, type) {
      return (type.toUpperCase() === "ОБЫЧНЫЙ ВОПРОС" ? "STANDARD QUESTION" : "CHALLENGE QUESTION") + " · PRE-ROUND SELECTION";
    }],
    [/^Игрок (\d+) выбирает область знаний\. Сложность будет подобрана автоматически\.$/i, function (_, player) {
      return "Player " + player + " is choosing a knowledge category. Difficulty will be selected automatically.";
    }],
    [/^Игрок (\d+) выбирает сложность\. Область знаний будет подобрана автоматически\.$/i, function (_, player) {
      return "Player " + player + " is choosing the difficulty. The knowledge category will be selected automatically.";
    }],
    [/^Игрок (\d+) выбирает область знаний\.$/i, function (_, player) { return "Player " + player + " is choosing a knowledge category."; }],
    [/^Игрок (\d+) выбирает сложность\.$/i, function (_, player) { return "Player " + player + " is choosing the difficulty."; }],
    [/^Компьютер выбирает область знаний\. Сложность будет подобрана автоматически\.$/i, function () {
      return "The CPU is choosing a knowledge category. Difficulty will be selected automatically.";
    }],
    [/^Компьютер выбирает сложность\. Область знаний будет подобрана автоматически\.$/i, function () {
      return "The CPU is choosing the difficulty. The knowledge category will be selected automatically.";
    }],
    [/^Компьютер выбирает область знаний\.$/i, function () { return "The CPU is choosing a knowledge category."; }],
    [/^Компьютер выбирает сложность\.$/i, function () { return "The CPU is choosing the difficulty."; }],
    [/^Вы выбираете область знаний\. Сложность будет подобрана автоматически\.$/i, function () {
      return "You are choosing a knowledge category. Difficulty will be selected automatically.";
    }],
    [/^Вы выбираете сложность\. Область знаний будет подобрана автоматически\.$/i, function () {
      return "You are choosing the difficulty. The knowledge category will be selected automatically.";
    }],
    [/^Вы выбираете область знаний\.$/i, function () { return "You are choosing a knowledge category."; }],
    [/^Вы выбираете сложность\.$/i, function () { return "You are choosing the difficulty."; }],
    [/^Вы выбираете сложность для области «(.+)»\.$/i, function (_, category) {
      return "You are choosing the difficulty for “" + global.GameI18n.t(category) + "”.";
    }],
    [/^Игрок (\d+) \((тот же игрок|другой игрок)\) выбирает сложность для области «(.+)»\.$/i, function (_, player, chooser, category) {
      return "Player " + player + " (" + global.GameI18n.t(chooser) + ") is choosing the difficulty for “" + global.GameI18n.t(category) + "”.";
    }],
    [/^Компьютер \((тот же игрок|другой игрок)\) выбирает сложность для области «(.+)»\.$/i, function (_, chooser, category) {
      return "The CPU (" + global.GameI18n.t(chooser) + ") is choosing the difficulty for “" + global.GameI18n.t(category) + "”.";
    }],
    [/^(.+?) \/ (.+?) — перемещение · (.+?) — (?:подтвердить|confirm)$/i, function (_, up, down, confirm) {
      return global.GameI18n.t(up) + " / " + global.GameI18n.t(down) + " — move · " + global.GameI18n.t(confirm) + " — confirm";
    }],
    [/^(.+?) \/ (.+?) — выбор задания · (.+?) — (?:подтвердить|confirm)$/i, function (_, up, down, confirm) {
      return global.GameI18n.t(up) + " / " + global.GameI18n.t(down) + " — choose assignment · " + global.GameI18n.t(confirm) + " — confirm";
    }],
    [/^(.+?) \/ (.+?) — прогноз · (.+?) — (?:подтвердить|confirm)$/i, function (_, up, down, confirm) {
      return global.GameI18n.t(up) + " / " + global.GameI18n.t(down) + " — make prediction · " + global.GameI18n.t(confirm) + " — confirm";
    }],
    [/^Игра (\d+) из (\d+) · серия продолжается$/i, function (_, game, total) { return "Game " + game + " of " + total + " · series continues"; }],
    [/^Игра (\d+) из (\d+)$/i, function (_, game, total) { return "Game " + game + " of " + total; }],
    [/^Игра (\d+)$/i, function (_, game) { return "Game " + game; }],
    [/^Завершено игр: (\d+) \/ (\d+)$/i, function (_, done, total) { return "Games completed: " + done + " / " + total; }],
    [/^Сыграно игр: (\d+) из (\d+) · победы (\d+) · ничьи (\d+) · поражения (\d+)$/i, function (_, played, total, wins, draws, losses) {
      return "Games played: " + played + " of " + total + " · wins " + wins + " · draws " + draws + " · losses " + losses;
    }],
    // Strings surfaced by the deeper settings, prediction and analytics audit.
    [/^Все области выбраны · доступно (\d+) вопросов?$/i, function (_, count) {
      return "All categories selected · " + count + " questions available";
    }],
    [/^(\d+) из (\d+) областей выбрано · доступно (\d+) вопросов?$/i, function (_, selected, total, count) {
      return selected + " of " + total + " categories selected · " + count + " questions available";
    }],
    [/^Ввести цифру (\d)$/i, function (_, digit) { return "Enter digit " + digit; }],
    [/^Игрок (\d+) прогнозирует, как ответит (Левый игрок|Правый игрок|Компьютер)\. Выбор делается до показа вопроса\.$/i, function (_, player, target) {
      const targetName = target === "Левый игрок" ? "Player 1" : target === "Правый игрок" ? "Player 2" : "the CPU";
      return "Player " + player + " predicts how " + targetName + " will answer. The prediction is made before the question is shown.";
    }],
    [/^Компьютер прогнозирует результат следующего ответа\. Выбор делается до показа вопроса\.$/i, function () {
      return "The CPU predicts the outcome of the next answer. The prediction is made before the question is shown.";
    }],
    [/^Сыграно игр: (\d+) из (\d+)(?: · ничьих: (\d+))?$/i, function (_, played, total, draws) {
      return "Games played: " + played + " of " + total + (draws == null ? "" : " · draws: " + draws);
    }],
    [/^Счёт серии: (\d+) : (\d+) · сыграно (\d+) из (\d+)$/i, function (_, p1, p2, played, total) {
      return "Series score: " + p1 + " : " + p2 + " · games played: " + played + " of " + total;
    }],
    [/^Счёт по играм: (\d+) : (\d+) · ничьих: (\d+) · сыграно игр: (\d+) из (\d+) · счёт последней игры: ([^·]+)$/i, function (_, p1, p2, draws, played, total, lastScore) {
      return "Series score: " + p1 + " : " + p2 + " · draws: " + draws + " · games played: " + played + " of " + total + " · last game score: " + lastScore.trim();
    }],
    [/^(\d+) точных из (\d+) вопросов?$/i, function (_, correct, total) {
      return correct + " exact out of " + total + " questions";
    }],
    [/^(\d+)\/(\d+) точных · ([\d.,]+)%((?: · частичных \d+)?) · ошибок (\d+) · отказов (\d+) · тайм-аутов (\d+) · ср\. ([\d.,]+) с$/i, function (_, correct, total, accuracy, partial, errors, passes, timeouts, average) {
      const partialMatch = partial.match(/частичных (\d+)/);
      return correct + "/" + total + " exact · " + accuracy.replace(",", ".") + "%" +
        (partialMatch ? " · partial " + partialMatch[1] : "") +
        " · incorrect " + errors + " · passes " + passes + " · timeouts " + timeouts +
        " · avg. " + average.replace(",", ".") + " s";
    }],
    [/^([\d.,]+) с$/i, function (_, seconds) { return seconds.replace(",", ".") + " s"; }],
    [/^Формат заданий: примеры (\d+) · уравнения (\d+) · уровни: лёгкий (\d+), средний (\d+), сложный (\d+)$/i, function (_, calculations, equations, easy, medium, hard) {
      return "Problem formats: calculations " + calculations + " · equations " + equations + " · difficulty: Easy " + easy + ", Medium " + medium + ", Hard " + hard;
    }],
    [/^Сыграно \/ подтверждено (\d+) \/ (\d+)$/i, function (_, played, submitted) { return "Played / submitted " + played + " / " + submitted; }],
    [/^Верные \/ неверные ответы (\d+) \/ (\d+)$/i, function (_, correct, incorrect) { return "Correct / incorrect answers " + correct + " / " + incorrect; }],
    [/^Победы \/ ничьи (\d+) \/ (\d+)$/i, function (_, wins, draws) { return "Wins / draws " + wins + " / " + draws; }],
    [/^Отказы \/ тайм-ауты (\d+) \/ (\d+)$/i, function (_, passes, timeouts) { return "Passes / timeouts " + passes + " / " + timeouts; }],
    [/^Победы в быстрых ответах (\d+) \(обычные: (\d+), контрольные: (\d+), математика: (\d+)\)$/i, function (_, total, standard, challenge, maths) {
      return "Fast-answer wins " + total + " (standard: " + standard + ", challenge: " + challenge + ", maths: " + maths + ")";
    }],
    [/^Одновременные ответы (\d+) \(обычные: (\d+), контрольные: (\d+), математика: (\d+)\)$/i, function (_, total, standard, challenge, maths) {
      return "Simultaneous answers " + total + " (standard: " + standard + ", challenge: " + challenge + ", maths: " + maths + ")";
    }],
    [/^Ост\.: (.+) · Увер\.: (.+)$/i, function (_, cautious, confident) { return "Cautious: " + cautious + " · Confident: " + confident; }],
    [/^Точность считается только внутри соответствующего выбора\. В скобках указано число правильных ответов \/ число завершённых выборов; пропуски входят в знаменатель\.$/i, function () {
      return "Accuracy is calculated only within the corresponding choice. Values in parentheses show correct answers / completed choices; passes are included in the denominator.";
    }],

  ]);
})(window);
