/* География использует прежнюю базу стран и SVG-флаги, но выдаёт универсальные вопросы. */
(function (global) {
  "use strict";
  const countries = global.GeoData.COUNTRIES;
  const SOURCE = { title: "CIA World Factbook — country profiles and capital-city reference", url: "https://www.cia.gov/the-world-factbook/countries/" };

  function shuffle(items) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function uniqueDistractors(target, mode) {
    const capitalMode = mode === "capital_to_country" || mode === "country_to_capital";
    const pool = countries.filter(function (c) {
      if (c.id === target.id) return false;
      if (capitalMode) {
        const cCap = c.capital.toLocaleLowerCase("ru");
        const tCap = target.capital.toLocaleLowerCase("ru");
        if (cCap === tCap) return false;
        if ((target.capitalAliases || []).some(function (x) { return x.toLocaleLowerCase("ru") === cCap; })) return false;
        if ((c.capitalAliases || []).some(function (x) { return x.toLocaleLowerCase("ru") === tCap; })) return false;
      }
      return true;
    });
    const preferred = shuffle(pool.filter(function (c) { return c.region === target.region; }));
    const others = shuffle(pool.filter(function (c) { return c.region !== target.region; }));
    const ordered = preferred.slice(0, 2).concat(others, preferred.slice(2));
    const key = capitalMode ? "capital" : "name";
    const used = new Set([target[key].toLocaleLowerCase("ru")]);
    const result = [];
    ordered.forEach(function (candidate) {
      const label = candidate[key].toLocaleLowerCase("ru");
      if (!used.has(label) && result.length < 3) { used.add(label); result.push(candidate); }
    });
    return result;
  }
  function makeOptions(target, distractors, mode) {
    const all = shuffle([target].concat(distractors));
    return all.map(function (c, index) {
      const flagOption = mode === "country_to_flag";
      const text = mode === "country_to_capital" ? c.capital : c.name;
      return {
        id: "opt_" + index,
        text: flagOption ? c.name : text,
        media: flagOption ? { type: "flag", countryId: c.id } : null,
        _countryId: c.id
      };
    });
  }
  const modes = ["flag_to_country", "country_to_flag", "capital_to_country", "country_to_capital"];
  const questions = [];

  countries.forEach(function (target, idx) {
    modes.forEach(function (mode) {
      const distractors = uniqueDistractors(target, mode);
      if (distractors.length !== 3) return;
      const options = makeOptions(target, distractors, mode);
      const correct = options.find(function (o) { return o._countryId === target.id; });
      const targetFlag = mode === "flag_to_country";
      const flagOptions = mode === "country_to_flag";
      let question = "";
      let media = null;
      let explanation = "";
      if (targetFlag) {
        question = "Какому государству принадлежит этот флаг?";
        media = { type: "flag", countryId: target.id };
        explanation = "Этот флаг принадлежит государству «" + target.name + "».";
      } else if (flagOptions) {
        question = "Какой флаг принадлежит государству «" + target.name + "»?";
        explanation = "Флаг государства «" + target.name + "» выбран верно.";
      } else if (mode === "capital_to_country") {
        question = "Столицей какого государства является город «" + target.capital + "»?";
        explanation = "«" + target.capital + "» — столица государства «" + target.name + "»." + (target.capitalNote ? " " + target.capitalNote : "");
      } else {
        question = "Какова столица государства «" + target.name + "»?";
        explanation = "Столица государства «" + target.name + "» — «" + target.capital + "»." + (target.capitalNote ? " " + target.capitalNote : "");
      }
      options.forEach(function (o) { delete o._countryId; });
      questions.push({
        id: "geo_" + mode + "_" + target.id.toLowerCase(),
        categoryId: "geography",
        difficulty: idx % 4 === 0 ? "hard" : (idx < 91 ? "medium" : "easy"),
        question: question,
        media: media,
        options: options,
        correctOptionId: correct.id,
        explanation: explanation,
        sources: [SOURCE]
      });
    });
  });

  global.QuestionCategoryRegistry.register({
    id: "geography", name: "География", description: "Страны, столицы, флаги и географические объекты",
    icon: "◎", color: "#2dd4bf", questions: questions
  });
})(window);
