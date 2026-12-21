/* =====================================================================
   ВОПРОСИМУС — ГЕНЕРАТОР МАТЕМАТИЧЕСКИХ ЗАДАНИЙ
   Независимая механика: арифметические выражения и линейные уравнения.
   Генератор не использует eval/Function и возвращает только целые ответы
   в диапазоне 100–9999.
   ===================================================================== */
(function (global) {
  "use strict";

  let sequence = 0;
  const LEVELS = Object.freeze(["easy", "medium", "hard"]);
  const TYPES = Object.freeze(["examples", "equations"]);

  function randomUnit(randomFn) {
    const value = typeof randomFn === "function" ? Number(randomFn()) : Math.random();
    return Number.isFinite(value) ? Math.max(0, Math.min(0.999999999999, value)) : Math.random();
  }
  function integer(min, max, randomFn) {
    return Math.floor(randomUnit(randomFn) * (max - min + 1)) + min;
  }
  function choose(items, randomFn) { return items[integer(0, items.length - 1, randomFn)]; }
  function validAnswer(value, level) {
    if (!Number.isSafeInteger(value)) return false;
    if (level === "easy") return value >= 100 && value <= 999;
    if (level === "medium") return value >= 1000 && value <= 4999;
    return value >= 5000 && value <= 9999;
  }
  function fmt(value) { return String(Math.round(value)); }

  function makeExpression(level, randomFn) {
    // Основа всегда содержит скобки и четыре арифметических действия:
    // ((a + b) × (c − d)) ÷ e, причём деление выполняется без остатка.
    for (let attempt = 0; attempt < 3000; attempt++) {
      const a = integer(9, 42, randomFn);
      const b = integer(9, 42, randomFn);
      const sum = a + b;
      const e = integer(2, 6, randomFn);
      const d = integer(4, 24, randomFn);
      let minBase;
      let maxBase;
      if (level === "easy") {
        minBase = 100;
        maxBase = 999;
      } else if (level === "medium") {
        minBase = 1050;
        maxBase = 4550;
      } else {
        minBase = 5300;
        maxBase = 9400;
      }
      const minK = Math.max(1, Math.ceil(minBase / sum));
      const maxK = Math.floor(maxBase / sum);
      if (minK > maxK) continue;
      const k = integer(minK, maxK, randomFn);
      const c = d + e * k;
      const base = sum * k;
      let answer = base;
      let prompt = "((" + a + " + " + b + ") × (" + c + " − " + d + ")) ÷ " + e;
      let operationCount = 4;

      if (level === "medium") {
        const powerBase = choose([2, 3], randomFn);
        const power = integer(3, 5, randomFn);
        const root = integer(5, 20, randomFn);
        answer = base + Math.pow(powerBase, power) - root;
        prompt = "(" + prompt + ") + (" + powerBase + "^" + power + " − √(" + (root * root) + "))";
        operationCount = 8;
      } else if (level === "hard") {
        const powerBase = choose([2, 3, 4], randomFn);
        const power = integer(2, 4, randomFn);
        const root1 = integer(6, 18, randomFn);
        const root2 = integer(3, 12, randomFn);
        const root3 = integer(4, 14, randomFn);
        const divisor = integer(2, 6, randomFn);
        const multiplier = integer(2, 8, randomFn);
        const factor = divisor * multiplier;
        const extraProduct = factor * root2;
        const finalPower = 3 * 3;
        answer = base + Math.pow(powerBase, power) - root1 + extraProduct / divisor - root3 + finalPower;
        prompt = "(" + prompt + ") + (" + powerBase + "^" + power + " − √(" + (root1 * root1) + ")) + ((" + factor + " × " + root2 + ") ÷ " + divisor + ") − √(" + (root3 * root3) + ") + (3^2)";
        operationCount = 15;
      }
      if (!Number.isInteger(answer) || !validAnswer(answer, level)) continue;
      return { prompt: prompt, answer: answer, operationCount: operationCount };
    }
    throw new Error("Не удалось сгенерировать корректное арифметическое выражение.");
  }

  function makeEquation(level, randomFn) {
    for (let attempt = 0; attempt < 3000; attempt++) {
      if (level === "easy") {
        const x = integer(100, 999, randomFn);
        const divisor = integer(2, 5, randomFn);
        const coefficient = integer(2, 7, randomFn);
        const offset = integer(4, 30, randomFn);
        const a = coefficient * divisor;
        const b = offset * divisor;
        const right = coefficient * x + offset;
        return {
          prompt: "((" + a + " × x) + " + b + ") ÷ " + divisor + " = " + right,
          answer: x,
          operationCount: 3
        };
      }
      if (level === "medium") {
        const x = integer(1000, 4999, randomFn);
        const divisor = integer(2, 5, randomFn);
        const coefficient = integer(2, 7, randomFn);
        const offset = integer(10, 55, randomFn);
        const powerBase = choose([2, 3], randomFn);
        const power = integer(2, 4, randomFn);
        const root = integer(4, 15, randomFn);
        const a = coefficient * divisor;
        const b = offset * divisor;
        const right = coefficient * x + offset + Math.pow(powerBase, power) - root;
        return {
          prompt: "((" + a + " × x) + " + b + ") ÷ " + divisor + " + (" + powerBase + "^" + power + " − √(" + (root * root) + ")) = " + right,
          answer: x,
          operationCount: 7
        };
      }
      const x = integer(5000, 9999, randomFn);
      const leftDivisor = integer(2, 5, randomFn);
      const rightDivisor = integer(2, 5, randomFn);
      const leftCoefficient = integer(2, 7, randomFn);
      const rightCoefficient = leftCoefficient + integer(2, 8, randomFn);
      const offset = integer(5, 35, randomFn);
      const powerBase = choose([2, 3], randomFn);
      const power = integer(2, 4, randomFn);
      const root = integer(5, 16, randomFn);
      const powerValue = Math.pow(powerBase, power);
      // Коэффициенты и свободные члены строятся алгебраически так, чтобы
      // заданное четырёхзначное x было точным решением уравнения.
      const correction = (rightCoefficient - leftCoefficient) * x + root - offset - powerValue;
      if (correction <= 0) continue;
      const a = leftCoefficient * leftDivisor;
      const b = offset * leftDivisor;
      const d = rightCoefficient * rightDivisor;
      const e = correction * rightDivisor;
      return {
        prompt: "((" + a + " × x) + " + b + ") ÷ " + leftDivisor + " + " + powerBase + "^" + power + " = ((" + d + " × x) − " + e + ") ÷ " + rightDivisor + " + √(" + (root * root) + ")",
        answer: x,
        operationCount: 9,
        verificationValue: leftCoefficient * x + offset + powerValue
      };
    }
    throw new Error("Не удалось сгенерировать корректное уравнение.");
  }

  function normalizeConfig(config) {
    const cfg = config || {};
    const type = TYPES.indexOf(cfg.type) !== -1 ? cfg.type : "examples";
    const level = LEVELS.indexOf(cfg.difficulty) !== -1 ? cfg.difficulty : "medium";
    return { type: type, difficulty: level };
  }

  function generate(config, randomFn) {
    const cfg = normalizeConfig(config);
    const generated = cfg.type === "equations" ? makeEquation(cfg.difficulty, randomFn) : makeExpression(cfg.difficulty, randomFn);
    sequence += 1;
    const label = cfg.type === "equations" ? "Уравнение" : "Математический пример";
    return {
      id: "math_" + Date.now().toString(36) + "_" + sequence.toString(36),
      type: "math",
      mathType: cfg.type,
      mathDifficulty: cfg.difficulty,
      difficulty: "math",
      categoryId: null,
      categoryName: "Математика",
      question: generated.prompt,
      prompt: generated.prompt,
      options: [],
      correctValue: generated.answer,
      mathOperationCount: generated.operationCount,
      mathLabel: label,
      explanation: "Правильный ответ: " + fmt(generated.answer)
    };
  }

  function evaluate(question, rawAnswer) {
    const answerText = String(rawAnswer == null ? "" : rawAnswer).trim();
    if (!/^\d{1,4}$/.test(answerText)) return { valid: false, value: null, isCorrect: false, distance: null };
    const value = Number(answerText);
    if (!Number.isSafeInteger(value)) return { valid: false, value: null, isCorrect: false, distance: null };
    const correct = Number(question && question.correctValue);
    if (!Number.isSafeInteger(correct)) throw new TypeError("Математический вопрос не содержит целочисленный правильный ответ.");
    const distance = Math.abs(value - correct);
    return { valid: true, value: value, isCorrect: value === correct, distance: distance };
  }

  global.GeoMathQuestions = Object.freeze({ generate: generate, evaluate: evaluate, levels: LEVELS, types: TYPES, normalizeConfig: normalizeConfig });
})(window);
