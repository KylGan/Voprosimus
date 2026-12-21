/* Regression audit for every player-facing question/category field in English mode. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const jsRoot = path.join(root, 'js');
const context = { console, setTimeout, clearTimeout, setInterval, clearInterval };
context.window = context;
context.globalThis = context;
vm.createContext(context);

function run(relativePath) {
  const file = path.join(jsRoot, relativePath);
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: relativePath });
}

run('data.js');
run('flags.js');
run('category-registry.js');
for (const name of [
  'mathematics', 'biology', 'physics', 'chemistry', 'astronomy',
  'history', 'literature', 'informatics', 'geography', 'logic'
]) run('categories/' + name + '.js');
run('secret-assignments.js');
run('i18n.js');
for (const file of fs.readdirSync(jsRoot).filter((name) => /^i18n.*\.js$/.test(name) && name !== 'i18n.js').sort()) run(file);
context.GameI18n.setLanguage('en');

const cyrillic = /[А-Яа-яЁё]/;
const untranslated = [];
let checked = 0;
function check(label, value) {
  if (typeof value !== 'string' || !value.trim()) return;
  checked++;
  const translated = context.GameI18n.t(value);
  if (cyrillic.test(translated)) untranslated.push({ label, source: value, translated });
}

const categories = context.QuestionCategoryRegistry.getAll();
for (const category of categories) {
  check(category.id + '.name', category.name);
  check(category.id + '.description', category.description);
  for (const q of category.questions) {
    check(category.id + '/' + q.id + '.question', q.question);
    check(category.id + '/' + q.id + '.explanation', q.explanation);
    for (const option of q.options || []) check(category.id + '/' + q.id + '/option:' + option.id, option.text);
  }
}

const dynamicSamples = [
  'Сейчас выбирает Игрок 1',
  'Сейчас выбирает Игрок 2',
  'Сейчас выбирает Компьютер',
  'Соединение установлено. Вы — Правый игрок',
  'Осталось 7,5 с. Не сделанный выбор автоматически станет осторожным.',
  'Осталось 7,5 с. По истечении времени автоматически фиксируется «Не успеет».',
  'Время: 7,5 с',
  'Ответ принят (1,2 с)',
  'Ответ принят: 2 вариантов',
  'Порядок собран: 2 · не подтверждён',
  'Выбрано: 2 · не подтверждено',
  'Отказ зафиксирован · −0,5 очков',
  'Точная последовательность · 3/4 позиций',
  'Нет верных позиций · 0/4',
  'Позиция 1 в последовательности игрока 2',
  'Игрок 1 (Лёгкая) выбирает сложность для области «Биология»',
  'Прогноз соперника о твоём ответе: «Вариант 1» · Игрок 2',
  'Ваш прогноз зафиксирован: «Вариант 1». Ожидается выбор соперника.',
  'Выбор соперника показан пометкой «Выбрано». Варианты доступны для просмотра, но выбор соперника скрыт.',
  'Вы ожидаете подтверждения выбора соперником…',
  'Ожидаем подтверждения выбора соперником…',
  'Ожидается выбор соперника…',
  'Компьютер выбирает сложность…',
  'В выбранных областях знаний нет доступных вопросов. Выберите другие категории или сложности.',
  'Выберите хотя бы одну область знаний или вернитесь к категориям обычной игры.',
  'Цифры 0–9: 1 · 2 · 3',
  'Подтвердить: Enter · очистить: Backspace',
  'МАТЕМАТИЧЕСКИЙ РАУНД ЗАВЕРШЁН',
  'КОНТРОЛЬНЫЙ ВОПРОС ЗАВЕРШЁН',
  'Событий 4 · включая начальную точку',
  'Итоговый счёт: 10 : 9 · разница: 1 · обычных раундов: 8 · контрольных: 2 · всего завершено: 10 · продолжительность 1:20',
  'Одиночных побед Левого игрока: 3 · Правого игрока: 4 · оба ответили правильно: 2 · одновременные правильные ответы: 1.',
  'Сыграно игр: 2 из 5 · победы 1 · ничьи 0 · поражения 1',
  'Обычный раунд 3 · сыграно 2',
  'Временная дуэль · раунд 2',
  'Игра 2 из 5 · серия продолжается',
  'Перейти к игре 2 →',
  'Настроить игру 2 из 5',
  '2 вопроса',
  'МАТЕМАТИКА · ПРИМЕРЫ · СРЕДНИЙ',
  'Механика «Право на риск» не использовалась.',
  'Случайный выбор областей знаний: доступно 10 вопросов',
  'Не удалось запустить матч. Проверьте настройки.'
];
for (const sample of dynamicSamples) check('runtime:' + sample, sample);

// Audit generated secret assignments across categories, difficulties, and objective types.
const assignmentConfig = {
  secretAssignmentsOptionCount: 5,
  secretAssignmentsIncludeCategories: true,
  secretAssignmentsIncludeDifficulties: true,
  secretAssignmentsIncludeMechanics: true,
  secretAssignmentsIncludeUniversal: true,
  mathQuestionsEnabled: true,
  winStreakEnabled: true,
  riskEnabled: true,
  answerOrRefusalEnabled: true,
  specialQuestionsEnabled: true
};
const assignmentContext = {
  estimatedRounds: 10,
  estimatedNormalRounds: 8,
  expectedSpecialRounds: 2,
  expectedMathRounds: 2,
  categories,
  difficulties: [{ id: 'easy' }, { id: 'medium' }, { id: 'hard' }],
  soloMode: false,
  specialPoolAvailable: 10
};
let assignmentSeed = 1234567;
function seededRandom() {
  assignmentSeed = (assignmentSeed * 48271) % 2147483647;
  return assignmentSeed / 2147483647;
}
const generatedAssignments = new Map();
for (let i = 0; i < 1000; i++) {
  const options = context.GeoSecretAssignments.generateOptions(assignmentConfig, assignmentContext, seededRandom);
  for (const assignment of options) generatedAssignments.set(assignment.type + '|' + assignment.title, assignment);
}
for (const assignment of generatedAssignments.values()) {
  check('secret-assignment:' + assignment.type + '.title', assignment.title);
  check('secret-assignment:' + assignment.type + '.description', assignment.description);
}

// Full runtime strings composed by app.js from labels, values, and keyboard bindings.
const runtimeComposedSamples = [
  'PERSONAL OBJECTIVE · ONLINE DUEL',
  'ЛИЧНАЯ ЦЕЛЬ · СЕТЕВАЯ ДУЭЛЬ',
  'ЛИЧНАЯ ЦЕЛЬ · ОДИНОЧНАЯ ИГРА',
  'ЛИЧНАЯ ЦЕЛЬ · ПОДГОТОВКА К ИГРЕ',
  'Выберите одну личную цель из одного варианта. Задание будет действовать до конца этой игры.',
  'Выберите одну личную цель из 5 вариантов. Задание будет действовать до конца этой игры.',
  'Игрок 2 выбирает одну цель из 5 вариантов. Задание будет действовать до конца этой игры.',
  'Сейчас секретное задание выбирает соперник.',
  'Сейчас секретное задание выбирает вы.',
  'Сейчас секретное задание выбирает Игрок 2.',
  'Компьютер выбирает личную цель.',
  'Компьютер выбирает секретное задание',
  'Соперник выбирает секретное задание',
  'Вы выбираете секретное задание',
  'Соперник выбирает один из вариантов',
  'Промежуточный выбор компьютера скрыт.',
  'Компьютер просматривает доступные цели и подтвердит одну из них.',
  'Список вариантов и содержание выбора скрыты настройками комнаты. Игра начнётся автоматически после подтверждения.',
  'Ожидайте, пока игрок подтвердит один из вариантов.',
  'Ожидаем выбора подключённого игрока…',
  'Ожидаем выбора игрока 2…',
  'Ожидаем вашего выбора…',
  'Выбор сейчас делает игрок 2.',
  'ArrowUp / ArrowDown — выбор задания · Enter — подтвердить',
  'ArrowUp / ArrowDown — перемещение · Enter — подтвердить',
  'ArrowUp / ArrowDown — прогноз · Enter — подтвердить',
  'Сейчас прогноз выбирает Левый игрок.',
  'Сейчас прогноз выбирает Правый игрок.',
  'Компьютер выбирает прогноз…',
  'Компьютер принимает решение…',
  'Ожидаем подтверждения вашего прогноза…',
  'Ожидаем, пока подключённый игрок 2 подтвердит прогноз…',
  'Прогноз предыдущего игрока зафиксирован и скрыт до завершения вопроса.',
  'Прогноз соперника зафиксирован и скрыт до раскрытия результата.',
  'Прогноз соперника зафиксирован; содержание скрыто до раскрытия результата.',
  'Вы фиксируете собственный прогноз до начала вопроса.',
  'Оба игрока по очереди фиксируют прогноз до начала вопроса.',
  'Ваш прогноз', 'Прогноз соперника', 'Прогноз компьютера', 'ВЫБРАНО',
  'Случайный выбор областей знаний: доступно 10 вопросов',
  'В доступном пуле 50 обычных вопросов, а с учётом контрольных и математических раундов требуется 60. Уменьшите число раундов или выберите больше областей/уровней сложности.',
  'Следующий раунд автоматически запустит создатель комнаты',
  'Следующий раунд →', 'Начать одиночную игру →', 'Начать игру с компьютером →', 'Начать дуэль →',
  'Цель матча — 25 очков', 'ДОПОЛНИТЕЛЬНАЯ ИГРА · преимущество по счёту определит победителя',
  'Компьютер думает', 'Ожидание ответа...', 'Числовой ответ принят',
  'Соберите последовательность', 'Последовательность подтверждена',   'Отказался от ответа', 'Введите число и подтвердите ответ',
  'Не удалось скопировать. Выделите текст вручную.', '5 доступно'
];
for (const sample of runtimeComposedSamples) check('runtime-composed:' + sample, sample);

// Audit all geography capital notes after composition with country/capital templates.
for (const country of context.GeoData.COUNTRIES) {
  if (!country.capitalNote) continue;
  const explanation1 = '«' + country.capital + '» — столица государства «' + country.name + '». ' + country.capitalNote;
  const explanation2 = 'Столица государства «' + country.name + '» — «' + country.capital + '». ' + country.capitalNote;
  check('geography-note:' + country.id + ':1', explanation1);
  check('geography-note:' + country.id + ':2', explanation2);
}

if (untranslated.length) {
  console.error('Untranslated player-facing strings: ' + untranslated.length + ' / ' + checked);
  for (const row of untranslated.slice(0, 100)) console.error(JSON.stringify(row));
  process.exitCode = 1;
} else {
  console.log('English localisation audit passed: ' + checked + ' question, answer, explanation, category, geography-note, generated secret-assignment, and runtime strings checked (' + generatedAssignments.size + ' generated assignments).');
}
