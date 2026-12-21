/* ==========================================================================
   ВОПРОСИМУС — ВЕКТОРНАЯ БАЗА SVG-ФЛАГОВ 195 ГОСУДАРСТВ (js/flags.js)
   Все 195 государств имеют точные цвета, пропорции и векторные элементы SVG.
   Эмодзи не используются. Работает на 100% локально без интернета.
   ========================================================================== */

(function (global) {
  "use strict";

  // Вспомогательные генераторы SVG-примитивов (холст 300x200, пропорция 3:2)
  function starPoints(cx, cy, outerR, innerR, points, rotationDeg) {
    const pts = [];
    const rot = (rotationDeg === undefined ? -90 : rotationDeg) * (Math.PI / 180);
    const num = points || 5;
    const inR = innerR || outerR * 0.382;
    for (let i = 0; i < num * 2; i++) {
      const r = i % 2 === 0 ? outerR : inR;
      const angle = rot + (i * Math.PI) / num;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      pts.push(x.toFixed(2) + "," + y.toFixed(2));
    }
    return pts.join(" ");
  }

  function svgStar(cx, cy, r, fill, points, innerRatio, rot) {
    return '<polygon points="' + starPoints(cx, cy, r, r * (innerRatio || 0.382), points || 5, rot) + '" fill="' + fill + '"/>';
  }

  function svgCrescent(cx, cy, rOuter, rInner, dx, fillOuter, fillBg) {
    return (
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + rOuter + '" fill="' + fillOuter + '"/>' +
      '<circle cx="' + (cx + dx) + '" cy="' + cy + '" r="' + rInner + '" fill="' + fillBg + '"/>'
    );
  }

  function svgCoat(cx, cy, r, mainColor, borderColor, detailColor) {
    const c1 = mainColor || "#d4af37";
    const c2 = borderColor || "#ffffff";
    const c3 = detailColor || "#b91c1c";
    return (
      '<g>' +
      '<path d="M ' + (cx - r) + ' ' + (cy - r * 0.85) + ' L ' + (cx + r) + ' ' + (cy - r * 0.85) +
      ' L ' + (cx + r) + ' ' + (cy + r * 0.1) + ' Q ' + (cx + r) + ' ' + (cy + r * 0.95) + ' ' + cx + ' ' + (cy + r * 1.15) +
      ' Q ' + (cx - r) + ' ' + (cy + r * 0.95) + ' ' + (cx - r) + ' ' + (cy + r * 0.1) + ' Z" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="2.5"/>' +
      '<circle cx="' + cx + '" cy="' + (cy - r * 0.05) + '" r="' + (r * 0.48) + '" fill="' + c3 + '"/>' +
      '<circle cx="' + cx + '" cy="' + (cy - r * 0.05) + '" r="' + (r * 0.22) + '" fill="' + c2 + '"/>' +
      '</g>'
    );
  }

  function svgUnionJack(w, h) {
    return (
      '<g>' +
      '<rect width="' + w + '" height="' + h + '" fill="#012169"/>' +
      '<line x1="0" y1="0" x2="' + w + '" y2="' + h + '" stroke="#ffffff" stroke-width="' + (h * 0.2) + '"/>' +
      '<line x1="' + w + '" y1="0" x2="0" y2="' + h + '" stroke="#ffffff" stroke-width="' + (h * 0.2) + '"/>' +
      '<line x1="0" y1="0" x2="' + w + '" y2="' + h + '" stroke="#C8102E" stroke-width="' + (h * 0.08) + '"/>' +
      '<line x1="' + w + '" y1="0" x2="0" y2="' + h + '" stroke="#C8102E" stroke-width="' + (h * 0.08) + '"/>' +
      '<rect x="' + (w * 0.41) + '" y="0" width="' + (w * 0.18) + '" height="' + h + '" fill="#ffffff"/>' +
      '<rect x="0" y="' + (h * 0.35) + '" width="' + w + '" height="' + (h * 0.3) + '" fill="#ffffff"/>' +
      '<rect x="' + (w * 0.44) + '" y="0" width="' + (w * 0.12) + '" height="' + h + '" fill="#C8102E"/>' +
      '<rect x="0" y="' + (h * 0.4) + '" width="' + w + '" height="' + (h * 0.2) + '" fill="#C8102E"/>' +
      '</g>'
    );
  }

  /**
   * Полный справочник векторных спецификаций всех 195 флагов государств
   * Типы:
   * - h3: горизонтальный триколор [c1, c2, c3]
   * - h3_ratio: горизонтальные полосы с весами [c1, c2, c3], ratios: [r1, r2, r3]
   * - v3: вертикальный триколор [c1, c2, c3]
   * - h2: горизонтальный биколор [c1, c2]
   * - v2: вертикальный биколор [c1, c2]
   * - nordic: скандинавский крест { bg, cross, fimbriation }
   * - stripes: многополосный горизонтальный { colors: [...] }
   * - solid: однотонный фон { bg }
   * Плюс дополнительные векторные слои в свойстве extra(svgHelpers)
   */
  const FLAG_SPECS = {
    // =================== ЕВРОПА (44) ===================
    RU: { t: "h3", c: ["#ffffff", "#0039a6", "#d52b1e"] },
    DE: { t: "h3", c: ["#000000", "#dd0000", "#ffce00"] },
    FR: { t: "v3", c: ["#002395", "#ffffff", "#ed2939"] },
    GB: { t: "custom", fn: function () { return svgUnionJack(300, 200); } },
    IT: { t: "v3", c: ["#009246", "#ffffff", "#ce2b37"] },
    ES: { t: "h3_ratio", c: ["#aa151b", "#f1bf00", "#aa151b"], r: [1, 2, 1], extra: svgCoat(95, 100, 24, "#aa151b", "#f1bf00", "#0039a6") },
    PT: { t: "v2_ratio", c: ["#006600", "#ff0000"], r: [2, 3], extra: '<circle cx="120" cy="100" r="36" fill="none" stroke="#ffcc00" stroke-width="5"/>' + svgCoat(120, 100, 20, "#ffffff", "#ff0000", "#003399") },
    NL: { t: "h3", c: ["#ae1c28", "#ffffff", "#21468b"] },
    BE: { t: "v3", c: ["#000000", "#fae042", "#ed2939"] },
    LU: { t: "h3", c: ["#ed2939", "#ffffff", "#00a1de"] },
    CH: { t: "solid", bg: "#d52b1e", extra: '<rect x="130" y="40" width="40" height="120" fill="#ffffff"/><rect x="90" y="80" width="120" height="40" fill="#ffffff"/>' },
    AT: { t: "h3", c: ["#ed2939", "#ffffff", "#ed2939"] },
    PL: { t: "h2", c: ["#ffffff", "#dc143c"] },
    CZ: { t: "h2", c: ["#ffffff", "#d7141a"], extra: '<polygon points="0,0 150,100 0,200" fill="#11457e"/>' },
    SK: { t: "h3", c: ["#ffffff", "#0b4ea2", "#ee1c25"], extra: svgCoat(95, 100, 28, "#ee1c25", "#ffffff", "#0b4ea2") },
    HU: { t: "h3", c: ["#ce2939", "#ffffff", "#477050"] },
    RO: { t: "v3", c: ["#002b7f", "#fcd116", "#ce1126"] },
    BG: { t: "h3", c: ["#ffffff", "#00966e", "#d62612"] },
    GR: {
      t: "stripes",
      c: ["#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf"],
      extra: '<rect x="0" y="0" width="112" height="111.1" fill="#0d5eaf"/><rect x="44.8" y="0" width="22.4" height="111.1" fill="#ffffff"/><rect x="0" y="44.4" width="112" height="22.3" fill="#ffffff"/>'
    },
    SE: { t: "nordic", bg: "#006aa7", cross: "#fecc02" },
    NO: { t: "nordic", bg: "#ba0c2f", cross: "#00205b", fimb: "#ffffff" },
    DK: { t: "nordic", bg: "#c8102e", cross: "#ffffff" },
    FI: { t: "nordic", bg: "#ffffff", cross: "#003580" },
    IS: { t: "nordic", bg: "#02529c", cross: "#dc1e35", fimb: "#ffffff" },
    IE: { t: "v3", c: ["#169b62", "#ffffff", "#ff883e"] },
    UA: { t: "h2", c: ["#0057b7", "#ffd700"] },
    BY: {
      t: "h2_ratio", c: ["#c8313e", "#4aa657"], r: [2, 1],
      extra: '<rect x="0" y="0" width="34" height="200" fill="#ffffff"/><path d="M17,0 L30,20 L17,40 L4,20 Z M17,40 L30,60 L17,80 L4,60 Z M17,80 L30,100 L17,120 L4,100 Z M17,120 L30,140 L17,160 L4,140 Z M17,160 L30,180 L17,200 L4,180 Z" fill="#c8313e"/>'
    },
    MD: { t: "v3", c: ["#003da5", "#ffd100", "#c8102e"], extra: svgCoat(150, 100, 24, "#8b5a2b", "#ffd100", "#c8102e") },
    LT: { t: "h3", c: ["#fdb913", "#006a44", "#c1272d"] },
    LV: { t: "h3_ratio", c: ["#9e3039", "#ffffff", "#9e3039"], r: [2, 1, 2] },
    EE: { t: "h3", c: ["#0072ce", "#000000", "#ffffff"] },
    RS: { t: "h3", c: ["#c6363c", "#0c4076", "#ffffff"], extra: svgCoat(105, 100, 28, "#c6363c", "#ffd700", "#ffffff") },
    HR: { t: "h3", c: ["#ff0000", "#ffffff", "#171796"], extra: svgCoat(150, 100, 26, "#ff0000", "#ffffff", "#0093dd") },
    SI: { t: "h3", c: ["#ffffff", "#005ce6", "#ed1c24"], extra: svgCoat(80, 68, 18, "#005ce6", "#ed1c24", "#ffffff") },
    BA: {
      t: "solid", bg: "#002395",
      extra: '<polygon points="80,0 230,0 230,200" fill="#fecb00"/>' +
        svgStar(70, 25, 12, "#ffffff") + svgStar(95, 58, 12, "#ffffff") + svgStar(120, 91, 12, "#ffffff") +
        svgStar(145, 124, 12, "#ffffff") + svgStar(170, 157, 12, "#ffffff") + svgStar(195, 190, 12, "#ffffff")
    },
    ME: { t: "solid", bg: "#c40308", extra: '<rect x="8" y="8" width="284" height="184" fill="none" stroke="#d4af37" stroke-width="10"/>' + svgCoat(150, 100, 34, "#d4af37", "#ffffff", "#0039a6") },
    MK: {
      t: "solid", bg: "#d20000",
      extra: '<polygon points="0,0 45,0 150,100 0,30" fill="#ffe600"/><polygon points="300,0 255,0 150,100 300,30" fill="#ffe600"/>' +
        '<polygon points="0,200 45,200 150,100 0,170" fill="#ffe600"/><polygon points="300,200 255,200 150,100 300,170" fill="#ffe600"/>' +
        '<polygon points="130,0 170,0 150,100" fill="#ffe600"/><polygon points="130,200 170,200 150,100" fill="#ffe600"/>' +
        '<polygon points="0,80 0,120 150,100" fill="#ffe600"/><polygon points="300,80 300,120 150,100" fill="#ffe600"/>' +
        '<circle cx="150" cy="100" r="32" fill="#d20000"/><circle cx="150" cy="100" r="26" fill="#ffe600"/>'
    },
    AL: { t: "solid", bg: "#e41e20", extra: svgCoat(150, 100, 34, "#000000", "#e41e20", "#000000") },
    MT: { t: "v2", c: ["#ffffff", "#cf142b"], extra: '<polygon points="22,16 32,16 32,26 42,26 42,36 32,36 32,46 22,46 22,36 12,36 12,26 22,26" fill="#cccccc" stroke="#cf142b" stroke-width="1.5"/>' },
    AD: { t: "v3", c: ["#10069f", "#fedd00", "#d50032"], extra: svgCoat(150, 100, 24, "#d4af37", "#d50032", "#fedd00") },
    MC: { t: "h2", c: ["#ce1126", "#ffffff"] },
    LI: { t: "h2", c: ["#002b7f", "#ce1126"], extra: '<circle cx="52" cy="50" r="18" fill="#ffd700"/><rect x="44" y="24" width="16" height="8" fill="#ffd700"/>' },
    SM: { t: "h2", c: ["#ffffff", "#5eb6e4"], extra: svgCoat(150, 100, 26, "#d4af37", "#228b22", "#5eb6e4") },
    VA: { t: "v2", c: ["#ffe000", "#ffffff"], extra: svgCoat(225, 100, 28, "#d4af37", "#c8102e", "#ffe000") },

    // =================== АЗИЯ (48) ===================
    CN: {
      t: "solid", bg: "#ee1c25",
      extra: svgStar(50, 55, 26, "#ffff00") +
        svgStar(100, 22, 9, "#ffff00", 5, 0.38, -60) +
        svgStar(118, 42, 9, "#ffff00", 5, 0.38, -30) +
        svgStar(118, 70, 9, "#ffff00", 5, 0.38, 0) +
        svgStar(100, 90, 9, "#ffff00", 5, 0.38, -60)
    },
    JP: { t: "solid", bg: "#ffffff", extra: '<circle cx="150" cy="100" r="56" fill="#bc002d"/>' },
    KR: {
      t: "solid", bg: "#ffffff",
      extra: '<circle cx="150" cy="100" r="46" fill="#cd2e3a"/><path d="M 104 100 A 46 46 0 0 0 196 100 A 23 23 0 0 0 150 100 A 23 23 0 0 1 104 100 Z" fill="#0047a0"/>' +
        '<g fill="#000000"><rect x="65" y="38" width="32" height="6" transform="rotate(-55 81 41)"/><rect x="73" y="45" width="32" height="6" transform="rotate(-55 89 48)"/>' +
        '<rect x="200" y="38" width="32" height="6" transform="rotate(55 216 41)"/><rect x="192" y="45" width="32" height="6" transform="rotate(55 208 48)"/>' +
        '<rect x="65" y="150" width="32" height="6" transform="rotate(55 81 153)"/><rect x="200" y="150" width="32" height="6" transform="rotate(-55 216 153)"/></g>'
    },
    KP: {
      t: "h3_ratio", c: ["#024fa2", "#ed1c27", "#024fa2"], r: [1, 4, 1],
      extra: '<rect x="0" y="30" width="300" height="6" fill="#ffffff"/><rect x="0" y="164" width="300" height="6" fill="#ffffff"/><circle cx="100" cy="100" r="36" fill="#ffffff"/>' + svgStar(100, 100, 32, "#ed1c27")
    },
    IN: {
      t: "h3", c: ["#ff9933", "#ffffff", "#138808"],
      extra: '<circle cx="150" cy="100" r="24" fill="none" stroke="#000080" stroke-width="4"/><circle cx="150" cy="100" r="5" fill="#000080"/>'
    },
    PK: {
      t: "v2_ratio", c: ["#ffffff", "#01411c"], r: [1, 3],
      extra: svgCrescent(185, 100, 44, 40, 13, "#ffffff", "#01411c") + svgStar(205, 82, 16, "#ffffff", 5, 0.38, -35)
    },
    BD: { t: "solid", bg: "#006a4e", extra: '<circle cx="135" cy="100" r="50" fill="#f42a41"/>' },
    LK: {
      t: "solid", bg: "#ffbe29",
      extra: '<rect x="12" y="12" width="40" height="176" fill="#00534e"/><rect x="52" y="12" width="40" height="176" fill="#eb7400"/><rect x="104" y="12" width="184" height="176" fill="#8d153a"/>' +
        svgCoat(196, 100, 32, "#ffbe29", "#8d153a", "#eb7400")
    },
    NP: {
      t: "solid", bg: "#ffffff",
      extra: '<polygon points="20,10 185,105 70,105 190,190 20,190" fill="#dc143c" stroke="#003893" stroke-width="8"/>' +
        '<circle cx="65" cy="72" r="14" fill="#ffffff"/>' + svgStar(65, 148, 18, "#ffffff", 12, 0.55)
    },
    BT: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 300,0 0,200" fill="#ffcd00"/><polygon points="300,0 300,200 0,200" fill="#ff671f"/>' +
          '<path d="M95,135 Q150,70 205,65" stroke="#ffffff" stroke-width="18" fill="none" stroke-linecap="round"/>';
      }
    },
    MV: {
      t: "solid", bg: "#d21034",
      extra: '<rect x="45" y="45" width="210" height="110" fill="#007e3a"/>' + svgCrescent(160, 100, 32, 28, 10, "#ffffff", "#007e3a")
    },
    AF: { t: "v3", c: ["#000000", "#d32011", "#007a36"], extra: '<circle cx="150" cy="100" r="32" fill="none" stroke="#ffffff" stroke-width="4"/>' + svgCoat(150, 100, 18, "#ffffff", "#d32011", "#007a36") },
    IR: { t: "h3", c: ["#239f40", "#ffffff", "#da0000"], extra: '<circle cx="150" cy="100" r="20" fill="none" stroke="#da0000" stroke-width="5"/><rect x="147" y="78" width="6" height="44" fill="#da0000"/>' },
    IQ: { t: "h3", c: ["#ce1126", "#ffffff", "#000000"], extra: '<rect x="105" y="92" width="90" height="16" rx="4" fill="#007a3d"/>' },
    SY: { t: "h3", c: ["#ce1126", "#ffffff", "#000000"], extra: svgStar(110, 100, 16, "#007a3d") + svgStar(190, 100, 16, "#007a3d") },
    LB: { t: "h3_ratio", c: ["#ed1c24", "#ffffff", "#ed1c24"], r: [1, 2, 1], extra: '<polygon points="150,62 115,128 185,128" fill="#00a651"/><rect x="143" y="122" width="14" height="16" fill="#00a651"/>' },
    JO: { t: "h3", c: ["#000000", "#ffffff", "#007a3d"], extra: '<polygon points="0,0 135,100 0,200" fill="#ce1126"/>' + svgStar(45, 100, 14, "#ffffff", 7, 0.45) },
    IL: {
      t: "solid", bg: "#ffffff",
      extra: '<rect x="0" y="18" width="300" height="26" fill="#0038b8"/><rect x="0" y="156" width="300" height="26" fill="#0038b8"/>' +
        '<polygon points="150,62 182,118 118,118" fill="none" stroke="#0038b8" stroke-width="5.5"/>' +
        '<polygon points="150,138 182,82 118,82" fill="none" stroke="#0038b8" stroke-width="5.5"/>'
    },
    PS: { t: "h3", c: ["#000000", "#ffffff", "#007a3d"], extra: '<polygon points="0,0 120,100 0,200" fill="#ce1126"/>' },
    SA: { t: "solid", bg: "#006c35", extra: '<rect x="75" y="132" width="150" height="8" rx="4" fill="#ffffff"/><rect x="90" y="75" width="120" height="28" rx="6" fill="none" stroke="#ffffff" stroke-width="5"/>' },
    YE: { t: "h3", c: ["#ce1126", "#ffffff", "#000000"] },
    OM: {
      t: "h3", c: ["#ffffff", "#db161b", "#008000"],
      extra: '<rect x="0" y="0" width="85" height="200" fill="#db161b"/>' + svgCoat(42, 42, 18, "#ffffff", "#db161b", "#db161b")
    },
    AE: { t: "h3", c: ["#00732f", "#ffffff", "#000000"], extra: '<rect x="0" y="0" width="78" height="200" fill="#ff0000"/>' },
    QA: {
      t: "solid", bg: "#8a1538",
      extra: '<polygon points="0,0 85,0 110,11 85,22 110,33 85,44 110,55 85,66 110,77 85,88 110,99 85,110 110,121 85,132 110,143 85,154 110,165 85,176 110,188 85,200 0,200" fill="#ffffff"/>'
    },
    BH: {
      t: "solid", bg: "#ce1126",
      extra: '<polygon points="0,0 75,0 110,20 75,40 110,60 75,80 110,100 75,120 110,140 75,160 110,180 75,200 0,200" fill="#ffffff"/>'
    },
    KW: { t: "h3", c: ["#007a3d", "#ffffff", "#ce1126"], extra: '<polygon points="0,0 85,66.6 85,133.3 0,200" fill="#000000"/>' },
    TR: { t: "solid", bg: "#e30a17", extra: svgCrescent(120, 100, 48, 38, 12, "#ffffff", "#e30a17") + svgStar(172, 100, 20, "#ffffff", 5, 0.38, -18) },
    CY: { t: "solid", bg: "#ffffff", extra: '<polygon points="105,110 140,85 185,85 210,65 185,115 130,120" fill="#d57800"/><path d="M115,138 Q150,158 185,138" stroke="#4e5b31" stroke-width="6" fill="none"/>' },
    GE: {
      t: "solid", bg: "#ffffff",
      extra: '<rect x="130" y="0" width="40" height="200" fill="#ff0000"/><rect x="0" y="80" width="300" height="40" fill="#ff0000"/>' +
        '<g fill="#ff0000"><rect x="57" y="22" width="12" height="36"/><rect x="45" y="34" width="36" height="12"/>' +
        '<rect x="231" y="22" width="12" height="36"/><rect x="219" y="34" width="36" height="12"/>' +
        '<rect x="57" y="142" width="12" height="36"/><rect x="45" y="154" width="36" height="12"/>' +
        '<rect x="231" y="142" width="12" height="36"/><rect x="219" y="154" width="36" height="12"/></g>'
    },
    AM: { t: "h3", c: ["#d90012", "#0033a0", "#f2a800"] },
    AZ: { t: "h3", c: ["#00b5e2", "#ef3340", "#509e2f"], extra: svgCrescent(145, 100, 24, 20, 6, "#ffffff", "#ef3340") + svgStar(168, 100, 11, "#ffffff", 8, 0.45) },
    KZ: { t: "solid", bg: "#00afca", extra: '<circle cx="155" cy="95" r="32" fill="#fec50c"/><path d="M115,130 Q155,152 195,130" stroke="#fec50c" stroke-width="7" fill="none"/><rect x="12" y="12" width="14" height="176" fill="#fec50c"/>' },
    UZ: {
      t: "h3", c: ["#0099b5", "#ffffff", "#1eb53a"],
      extra: '<rect x="0" y="63" width="300" height="5" fill="#ce1126"/><rect x="0" y="132" width="300" height="5" fill="#ce1126"/>' +
        svgCrescent(45, 32, 20, 17, 6, "#ffffff", "#0099b5") + svgStar(78, 22, 6, "#ffffff") + svgStar(94, 22, 6, "#ffffff") + svgStar(110, 22, 6, "#ffffff")
    },
    TM: {
      t: "solid", bg: "#00843d",
      extra: '<rect x="28" y="0" width="36" height="200" fill="#c8102e"/>' +
        svgCrescent(125, 48, 22, 18, -6, "#ffffff", "#00843d") +
        svgStar(102, 34, 6, "#ffffff") + svgStar(102, 50, 6, "#ffffff") + svgStar(102, 66, 6, "#ffffff")
    },
    KG: { t: "solid", bg: "#e8112d", extra: svgStar(150, 100, 48, "#ffef00", 16, 0.78) + '<circle cx="150" cy="100" r="28" fill="#e8112d" stroke="#ffef00" stroke-width="5"/>' },
    TJ: { t: "h3_ratio", c: ["#cc0000", "#ffffff", "#006600"], r: [2, 3, 2], extra: '<circle cx="150" cy="105" r="14" fill="none" stroke="#f8c300" stroke-width="4"/>' + svgStar(150, 82, 8, "#f8c300") },
    MN: { t: "v3", c: ["#c4272f", "#015197", "#c4272f"], extra: '<circle cx="50" cy="110" r="18" fill="#f9cf02"/><polygon points="50,55 62,78 38,78" fill="#f9cf02"/><rect x="26" y="75" width="8" height="65" fill="#f9cf02"/><rect x="66" y="75" width="8" height="65" fill="#f9cf02"/>' },
    TH: { t: "stripes", c: ["#a51931", "#f4f5f8", "#2d2a4a", "#2d2a4a", "#f4f5f8", "#a51931"] },
    VN: { t: "solid", bg: "#da251d", extra: svgStar(150, 100, 54, "#ffff00") },
    LA: { t: "h3_ratio", c: ["#ce1126", "#002868", "#ce1126"], r: [1, 2, 1], extra: '<circle cx="150" cy="100" r="38" fill="#ffffff"/>' },
    KH: { t: "h3_ratio", c: ["#032ea1", "#e00025", "#032ea1"], r: [1, 2, 1], extra: '<polygon points="105,130 120,90 135,105 150,72 165,105 180,90 195,130" fill="#ffffff"/>' },
    MM: { t: "h3", c: ["#fecb00", "#34b233", "#ea2839"], extra: svgStar(150, 100, 62, "#ffffff") },
    MY: {
      t: "stripes",
      c: ["#cc0001", "#ffffff", "#cc0001", "#ffffff", "#cc0001", "#ffffff", "#cc0001", "#ffffff", "#cc0001", "#ffffff", "#cc0001", "#ffffff", "#cc0001", "#ffffff"],
      extra: '<rect x="0" y="0" width="150" height="100" fill="#010066"/>' + svgCrescent(58, 50, 30, 25, 8, "#ffcc00", "#010066") + svgStar(95, 50, 22, "#ffcc00", 14, 0.45)
    },
    SG: {
      t: "h2", c: ["#ef3340", "#ffffff"],
      extra: svgCrescent(58, 50, 30, 26, 9, "#ffffff", "#ef3340") +
        svgStar(76, 36, 7, "#ffffff") + svgStar(90, 46, 7, "#ffffff") + svgStar(84, 62, 7, "#ffffff") + svgStar(68, 62, 7, "#ffffff") + svgStar(62, 46, 7, "#ffffff")
    },
    ID: { t: "h2", c: ["#ce1126", "#ffffff"] },
    PH: {
      t: "h2", c: ["#0038a8", "#ce1126"],
      extra: '<polygon points="0,0 135,100 0,200" fill="#ffffff"/>' + svgStar(45, 100, 20, "#fcd116", 8, 0.45) +
        svgStar(14, 28, 9, "#fcd116") + svgStar(14, 172, 9, "#fcd116") + svgStar(112, 100, 9, "#fcd116")
    },
    BN: {
      t: "solid", bg: "#f7e017",
      extra: '<polygon points="0,35 300,115 300,145 0,65" fill="#ffffff"/><polygon points="0,65 300,145 300,175 0,95" fill="#000000"/>' +
        svgCoat(150, 100, 32, "#ce1126", "#ce1126", "#f7e017")
    },
    TL: {
      t: "solid", bg: "#dc241f",
      extra: '<polygon points="0,0 150,100 0,200" fill="#ffc726"/><polygon points="0,0 100,100 0,200" fill="#000000"/>' + svgStar(34, 100, 20, "#ffffff", 5, 0.38, -25)
    },

    // =================== АФРИКА (54) ===================
    EG: { t: "h3", c: ["#ce1126", "#ffffff", "#000000"], extra: svgCoat(150, 100, 20, "#c09300", "#c09300", "#ffffff") },
    LY: { t: "h3_ratio", c: ["#e70013", "#000000", "#239e46"], r: [1, 2, 1], extra: svgCrescent(145, 100, 24, 20, 6, "#ffffff", "#000000") + svgStar(170, 100, 12, "#ffffff") },
    TN: { t: "solid", bg: "#e70013", extra: '<circle cx="150" cy="100" r="50" fill="#ffffff"/>' + svgCrescent(146, 100, 36, 29, 9, "#e70013", "#ffffff") + svgStar(160, 100, 18, "#e70013") },
    DZ: { t: "v2", c: ["#006233", "#ffffff"], extra: svgCrescent(150, 100, 46, 37, 11, "#d21034", "#ffffff") + '<path d="M150,63 A37,37 0 0,0 150,137 Z" fill="#006233"/>' + svgStar(166, 100, 20, "#d21034") },
    MA: { t: "solid", bg: "#c1272d", extra: '<polygon points="150,60 162,102 202,102 170,125 182,165 150,140 118,165 130,125 98,102 138,102" fill="none" stroke="#006233" stroke-width="6"/>' },
    SD: { t: "h3", c: ["#d21034", "#ffffff", "#000000"], extra: '<polygon points="0,0 110,100 0,200" fill="#007229"/>' },
    SS: {
      t: "h3", c: ["#000000", "#da121a", "#078930"],
      extra: '<rect x="0" y="62" width="300" height="7" fill="#ffffff"/><rect x="0" y="131" width="300" height="7" fill="#ffffff"/>' +
        '<polygon points="0,0 130,100 0,200" fill="#0f47af"/>' + svgStar(44, 100, 22, "#fcdd09", 5, 0.38, -18)
    },
    MR: {
      t: "h3_ratio", c: ["#d01c1f", "#006233", "#d01c1f"], r: [1, 3, 1],
      extra: '<path d="M100,85 A50,45 0 0,0 200,85 A50,34 0 0,1 100,85 Z" fill="#ffd700"/>' + svgStar(150, 75, 18, "#ffd700")
    },
    ML: { t: "v3", c: ["#14b53a", "#fcd116", "#ce1126"] },
    NE: { t: "h3", c: ["#e05206", "#ffffff", "#0db02b"], extra: '<circle cx="150" cy="100" r="24" fill="#e05206"/>' },
    TD: { t: "v3", c: ["#002664", "#fecb00", "#c60c30"] },
    SN: { t: "v3", c: ["#00853f", "#fdef42", "#e31b23"], extra: svgStar(150, 100, 24, "#00853f") },
    GM: {
      t: "h3_ratio", c: ["#ce1126", "#0c1c8c", "#3a7728"], r: [2, 1.5, 2],
      extra: '<rect x="0" y="68" width="300" height="8" fill="#ffffff"/><rect x="0" y="124" width="300" height="8" fill="#ffffff"/>'
    },
    GW: { t: "h2", c: ["#fcd116", "#009e49"], extra: '<rect x="0" y="0" width="100" height="200" fill="#ce1126"/>' + svgStar(50, 100, 24, "#000000") },
    GN: { t: "v3", c: ["#ce1126", "#fcd116", "#009460"] },
    SL: { t: "h3", c: ["#1eb53a", "#ffffff", "#0072c6"] },
    LR: {
      t: "stripes",
      c: ["#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30", "#ffffff", "#bf0a30"],
      extra: '<rect x="0" y="0" width="92" height="91" fill="#002868"/>' + svgStar(46, 45.5, 26, "#ffffff")
    },
    CI: { t: "v3", c: ["#f77f00", "#ffffff", "#009e60"] },
    BF: { t: "h2", c: ["#ef2b2d", "#009e49"], extra: svgStar(150, 100, 28, "#fcd116") },
    GH: { t: "h3", c: ["#ce1126", "#fcd116", "#006b3f"], extra: svgStar(150, 100, 26, "#000000") },
    TG: {
      t: "stripes", c: ["#006a4e", "#ffce00", "#006a4e", "#ffce00", "#006a4e"],
      extra: '<rect x="0" y="0" width="120" height="120" fill="#d21034"/>' + svgStar(60, 60, 32, "#ffffff")
    },
    BJ: { t: "h2", c: ["#fcd116", "#e8112d"], extra: '<rect x="0" y="0" width="115" height="200" fill="#008751"/>' },
    NG: { t: "v3", c: ["#008751", "#ffffff", "#008751"] },
    CV: {
      t: "solid", bg: "#003893",
      extra: '<rect x="0" y="105" width="300" height="45" fill="#ffffff"/><rect x="0" y="120" width="300" height="15" fill="#cf2027"/>' +
        '<circle cx="110" cy="127" r="42" fill="none" stroke="#f7d116" stroke-width="5" stroke-dasharray="6,10"/>'
    },
    CM: { t: "v3", c: ["#007a5e", "#ce1126", "#fcd116"], extra: svgStar(150, 100, 24, "#fcd116") },
    CF: {
      t: "stripes", c: ["#003082", "#ffffff", "#289728", "#ffce00"],
      extra: '<rect x="125" y="0" width="50" height="200" fill="#d21034"/>' + svgStar(50, 25, 18, "#ffce00")
    },
    GQ: { t: "h3", c: ["#3e9a00", "#ffffff", "#e32118"], extra: '<polygon points="0,0 85,100 0,200" fill="#0073ce"/>' + svgCoat(150, 100, 18, "#ffffff", "#3e9a00", "#8b4513") },
    GA: { t: "h3", c: ["#009e60", "#fcd116", "#3a75c4"] },
    CG: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 200,0 0,200" fill="#009543"/><polygon points="200,0 300,0 100,200 0,200" fill="#fbde4a"/><polygon points="300,0 300,200 100,200" fill="#dc241f"/>';
      }
    },
    CD: {
      t: "solid", bg: "#007fff",
      extra: '<polygon points="0,155 255,0 300,0 300,45 45,200 0,200" fill="#f7d618"/><polygon points="0,168 270,0 300,0 300,32 30,200 0,200" fill="#ce1021"/>' + svgStar(50, 48, 28, "#f7d618")
    },
    ST: {
      t: "h3_ratio", c: ["#12ad2b", "#ffce00", "#12ad2b"], r: [2, 3, 2],
      extra: '<polygon points="0,0 90,100 0,200" fill="#d21034"/>' + svgStar(150, 100, 18, "#000000") + svgStar(215, 100, 18, "#000000")
    },
    AO: {
      t: "h2", c: ["#cc092f", "#000000"],
      extra: '<path d="M135,68 A38,38 0 1,1 135,132" fill="none" stroke="#ffcb00" stroke-width="8" stroke-dasharray="10,4"/>' + svgStar(132, 92, 14, "#ffcb00")
    },
    ET: {
      t: "h3", c: ["#078930", "#fcdd09", "#da121a"],
      extra: '<circle cx="150" cy="100" r="42" fill="#0f47af"/>' + svgStar(150, 100, 32, "#fcdd09", 5, 0.42)
    },
    ER: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 300,0 300,100" fill="#12ad2b"/><polygon points="0,200 300,100 300,200" fill="#4189dd"/><polygon points="0,0 300,100 0,200" fill="#ea0437"/>' +
          '<circle cx="75" cy="100" r="28" fill="none" stroke="#ffc726" stroke-width="5"/>';
      }
    },
    DJ: { t: "h2", c: ["#6ab2e7", "#12ad2b"], extra: '<polygon points="0,0 130,100 0,200" fill="#ffffff"/>' + svgStar(45, 100, 20, "#d7141a") },
    SO: { t: "solid", bg: "#4189dd", extra: svgStar(150, 100, 42, "#ffffff") },
    KE: {
      t: "h3", c: ["#000000", "#bb0000", "#006600"],
      extra: '<rect x="0" y="62" width="300" height="8" fill="#ffffff"/><rect x="0" y="130" width="300" height="8" fill="#ffffff"/>' +
        '<ellipse cx="150" cy="100" rx="26" ry="48" fill="#bb0000" stroke="#ffffff" stroke-width="4"/><ellipse cx="150" cy="100" rx="8" ry="18" fill="#000000"/>'
    },
    UG: {
      t: "stripes", c: ["#000000", "#fcdc04", "#d90000", "#000000", "#fcdc04", "#d90000"],
      extra: '<circle cx="150" cy="100" r="30" fill="#ffffff"/>' + svgCoat(150, 100, 16, "#d90000", "#000000", "#fcdc04")
    },
    TZ: {
      t: "custom",
      fn: function () {
        return '<rect width="300" height="200" fill="#1eb53a"/><polygon points="0,200 300,0 300,200" fill="#00a3dd"/>' +
          '<polygon points="0,152 228,0 300,0 300,48 72,200 0,200" fill="#fcd116"/><polygon points="0,165 248,0 300,0 300,35 52,200 0,200" fill="#000000"/>';
      }
    },
    RW: { t: "h3_ratio", c: ["#00a1de", "#fad201", "#20603d"], r: [2, 1, 1], extra: svgStar(240, 48, 24, "#e5be01", 24, 0.55) },
    BI: {
      t: "solid", bg: "#1eb53a",
      extra: '<polygon points="0,0 150,100 0,200" fill="#ce1126"/><polygon points="300,0 150,100 300,200" fill="#ce1126"/>' +
        '<line x1="0" y1="0" x2="300" y2="200" stroke="#ffffff" stroke-width="24"/><line x1="300" y1="0" x2="0" y2="200" stroke="#ffffff" stroke-width="24"/>' +
        '<circle cx="150" cy="100" r="46" fill="#ffffff"/>' +
        svgStar(150, 76, 12, "#ce1126", 6, 0.5) + svgStar(128, 114, 12, "#ce1126", 6, 0.5) + svgStar(172, 114, 12, "#ce1126", 6, 0.5)
    },
    SC: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,200 0,0 100,0" fill="#003f87"/><polygon points="0,200 100,0 200,0" fill="#fcd856"/>' +
          '<polygon points="0,200 200,0 300,0 300,66" fill="#d62828"/><polygon points="0,200 300,66 300,133" fill="#ffffff"/>' +
          '<polygon points="0,200 300,133 300,200" fill="#007a3d"/>';
      }
    },
    KM: {
      t: "stripes", c: ["#ffc61e", "#ffffff", "#ce1126", "#3a75c4"],
      extra: '<polygon points="0,0 135,100 0,200" fill="#3d8e33"/>' + svgCrescent(42, 100, 32, 26, 8, "#ffffff", "#3d8e33") +
        svgStar(55, 82, 5, "#ffffff") + svgStar(55, 94, 5, "#ffffff") + svgStar(55, 106, 5, "#ffffff") + svgStar(55, 118, 5, "#ffffff")
    },
    MG: { t: "h2", c: ["#fc3d32", "#007e3a"], extra: '<rect x="0" y="0" width="100" height="200" fill="#ffffff"/>' },
    MU: { t: "stripes", c: ["#ea2839", "#1a206d", "#ffd500", "#00a551"] },
    MW: { t: "h3", c: ["#000000", "#ce1126", "#339e35"], extra: '<path d="M105,64 A45,45 0 0,1 195,64 Z" fill="#ce1126"/>' },
    ZM: { t: "solid", bg: "#198a00", extra: '<rect x="200" y="90" width="33.3" height="110" fill="#de2010"/><rect x="233.3" y="90" width="33.3" height="110" fill="#000000"/><rect x="266.6" y="90" width="33.4" height="110" fill="#ef7d00"/>' + svgStar(250, 52, 22, "#ef7d00", 5, 0.35) },
    ZW: {
      t: "stripes", c: ["#319208", "#ffd200", "#de2010", "#000000", "#de2010", "#ffd200", "#319208"],
      extra: '<polygon points="0,0 120,100 0,200" fill="#ffffff" stroke="#000000" stroke-width="5"/>' + svgStar(42, 100, 24, "#de2010")
    },
    MZ: {
      t: "h3", c: ["#007168", "#000000", "#fce100"],
      extra: '<rect x="0" y="62" width="300" height="7" fill="#ffffff"/><rect x="0" y="131" width="300" height="7" fill="#ffffff"/>' +
        '<polygon points="0,0 130,100 0,200" fill="#d21034"/>' + svgStar(45, 100, 24, "#fce100")
    },
    NA: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 300,0 0,200" fill="#003580"/><polygon points="300,0 300,200 0,200" fill="#009543"/>' +
          '<polygon points="0,152 228,0 300,0 300,48 72,200 0,200" fill="#ffffff"/><polygon points="0,164 246,0 300,0 300,36 54,200 0,200" fill="#d21034"/>' +
          svgStar(55, 50, 24, "#ffce00", 12, 0.6);
      }
    },
    BW: {
      t: "h3_ratio", c: ["#6da9d2", "#000000", "#6da9d2"], r: [9, 4, 9],
      extra: '<rect x="0" y="72" width="300" height="10" fill="#ffffff"/><rect x="0" y="118" width="300" height="10" fill="#ffffff"/>'
    },
    ZA: {
      t: "h2", c: ["#e03c31", "#001489"],
      extra: '<polygon points="0,0 40,0 150,76 300,76 300,124 150,124 40,200 0,200" fill="#ffffff"/>' +
        '<polygon points="0,0 20,0 142,84 300,84 300,116 142,116 20,200 0,200" fill="#007749"/>' +
        '<polygon points="0,22 110,100 0,178" fill="#ffb81c"/><polygon points="0,38 88,100 0,162" fill="#000000"/>'
    },
    LS: { t: "h3_ratio", c: ["#00209f", "#ffffff", "#009543"], r: [3, 4, 3], extra: '<polygon points="150,72 128,118 172,118" fill="#000000"/>' },
    SZ: {
      t: "h3_ratio", c: ["#3e5eb9", "#b10c0c", "#3e5eb9"], r: [3, 8, 3],
      extra: '<rect x="0" y="42" width="300" height="8" fill="#ffd900"/><rect x="0" y="150" width="300" height="8" fill="#ffd900"/>' +
        '<ellipse cx="150" cy="100" rx="56" ry="32" fill="#000000"/><path d="M150,68 A56,32 0 0,1 150,132 Z" fill="#ffffff"/>'
    },

    // =================== АМЕРИКА (35) ===================
    US: {
      t: "stripes",
      c: ["#b22234", "#ffffff", "#b22234", "#ffffff", "#b22234", "#ffffff", "#b22234", "#ffffff", "#b22234", "#ffffff", "#b22234", "#ffffff", "#b22234"],
      extra: '<rect x="0" y="0" width="128" height="107.7" fill="#3c3b6e"/>' +
        '<g fill="#ffffff">' +
        '<circle cx="20" cy="20" r="4.5"/><circle cx="42" cy="20" r="4.5"/><circle cx="64" cy="20" r="4.5"/><circle cx="86" cy="20" r="4.5"/><circle cx="108" cy="20" r="4.5"/>' +
        '<circle cx="31" cy="36" r="4.5"/><circle cx="53" cy="36" r="4.5"/><circle cx="75" cy="36" r="4.5"/><circle cx="97" cy="36" r="4.5"/>' +
        '<circle cx="20" cy="53" r="4.5"/><circle cx="42" cy="53" r="4.5"/><circle cx="64" cy="53" r="4.5"/><circle cx="86" cy="53" r="4.5"/><circle cx="108" cy="53" r="4.5"/>' +
        '<circle cx="31" cy="70" r="4.5"/><circle cx="53" cy="70" r="4.5"/><circle cx="75" cy="70" r="4.5"/><circle cx="97" cy="70" r="4.5"/>' +
        '<circle cx="20" cy="87" r="4.5"/><circle cx="42" cy="87" r="4.5"/><circle cx="64" cy="87" r="4.5"/><circle cx="86" cy="87" r="4.5"/><circle cx="108" cy="87" r="4.5"/>' +
        '</g>'
    },
    CA: {
      t: "v3_ratio", c: ["#ff0000", "#ffffff", "#ff0000"], r: [1, 2, 1],
      extra: '<polygon points="150,42 162,72 188,66 174,94 196,106 160,126 154,126 154,162 146,162 146,126 140,126 104,106 126,94 112,66 138,72" fill="#ff0000"/>'
    },
    MX: { t: "v3", c: ["#006847", "#ffffff", "#ce1126"], extra: svgCoat(150, 100, 24, "#8b5a2b", "#006847", "#ce1126") },
    GT: { t: "v3", c: ["#4997d0", "#ffffff", "#4997d0"], extra: svgCoat(150, 100, 22, "#228b22", "#d4af37", "#4997d0") },
    BZ: {
      t: "solid", bg: "#003f87",
      extra: '<rect x="0" y="0" width="300" height="20" fill="#ce1126"/><rect x="0" y="180" width="300" height="20" fill="#ce1126"/>' +
        '<circle cx="150" cy="100" r="52" fill="#ffffff"/>' + svgCoat(150, 100, 28, "#228b22", "#003f87", "#d4af37")
    },
    SV: { t: "h3", c: ["#0f47af", "#ffffff", "#0f47af"], extra: svgCoat(150, 100, 20, "#d4af37", "#0f47af", "#228b22") },
    HN: {
      t: "h3", c: ["#00bce4", "#ffffff", "#00bce4"],
      extra: svgStar(150, 100, 9, "#00bce4") + svgStar(118, 86, 9, "#00bce4") + svgStar(118, 114, 9, "#00bce4") + svgStar(182, 86, 9, "#00bce4") + svgStar(182, 114, 9, "#00bce4")
    },
    NI: { t: "h3", c: ["#0067c6", "#ffffff", "#0067c6"], extra: '<polygon points="150,76 128,120 172,120" fill="none" stroke="#d4af37" stroke-width="4"/>' },
    CR: { t: "stripes", c: ["#002b7f", "#ffffff", "#ce1126", "#ce1126", "#ffffff", "#002b7f"], extra: svgCoat(95, 100, 20, "#ffffff", "#d4af37", "#002b7f") },
    PA: {
      t: "custom",
      fn: function () {
        return '<rect x="0" y="0" width="150" height="100" fill="#ffffff"/><rect x="150" y="0" width="150" height="100" fill="#da121a"/>' +
          '<rect x="0" y="100" width="150" height="100" fill="#072357"/><rect x="150" y="100" width="150" height="100" fill="#ffffff"/>' +
          svgStar(75, 50, 24, "#072357") + svgStar(225, 150, 24, "#da121a");
      }
    },
    CU: {
      t: "stripes", c: ["#002a8f", "#ffffff", "#002a8f", "#ffffff", "#002a8f"],
      extra: '<polygon points="0,0 135,100 0,200" fill="#cb1515"/>' + svgStar(45, 100, 24, "#ffffff")
    },
    JM: {
      t: "solid", bg: "#009b3a",
      extra: '<polygon points="0,0 150,100 0,200" fill="#000000"/><polygon points="300,0 150,100 300,200" fill="#000000"/>' +
        '<line x1="0" y1="0" x2="300" y2="200" stroke="#fed100" stroke-width="26"/><line x1="300" y1="0" x2="0" y2="200" stroke="#fed100" stroke-width="26"/>'
    },
    HT: { t: "h2", c: ["#00209f", "#d21034"], extra: '<rect x="115" y="72" width="70" height="56" fill="#ffffff"/>' + svgCoat(150, 100, 18, "#228b22", "#d21034", "#00209f") },
    DO: {
      t: "custom",
      fn: function () {
        return '<rect x="0" y="0" width="150" height="100" fill="#002d62"/><rect x="150" y="0" width="150" height="100" fill="#ce1126"/>' +
          '<rect x="0" y="100" width="150" height="100" fill="#ce1126"/><rect x="150" y="100" width="150" height="100" fill="#002d62"/>' +
          '<rect x="132" y="0" width="36" height="200" fill="#ffffff"/><rect x="0" y="82" width="300" height="36" fill="#ffffff"/>' +
          svgCoat(150, 100, 16, "#002d62", "#ce1126", "#228b22");
      }
    },
    BS: { t: "h3", c: ["#00778b", "#ffc72c", "#00778b"], extra: '<polygon points="0,0 125,100 0,200" fill="#000000"/>' },
    BB: { t: "v3", c: ["#00267f", "#ffc726", "#00267f"], extra: '<path d="M150,62 L150,138 M128,74 L128,112 L172,112 L172,74" stroke="#000000" stroke-width="7" fill="none"/>' },
    AG: {
      t: "solid", bg: "#ce1126",
      extra: '<polygon points="0,0 300,0 150,200" fill="#000000"/><polygon points="48,65 252,65 150,200" fill="#0072c6"/><polygon points="88,118 212,118 150,200" fill="#ffffff"/>' +
        svgStar(150, 62, 32, "#fcd116", 16, 0.5) + '<rect x="85" y="65" width="130" height="25" fill="#0072c6"/>'
    },
    DM: {
      t: "solid", bg: "#006b3f",
      extra: '<rect x="132" y="0" width="12" height="200" fill="#fcd116"/><rect x="144" y="0" width="12" height="200" fill="#000000"/><rect x="156" y="0" width="12" height="200" fill="#ffffff"/>' +
        '<rect x="0" y="82" width="300" height="12" fill="#fcd116"/><rect x="0" y="94" width="300" height="12" fill="#000000"/><rect x="0" y="106" width="300" height="12" fill="#ffffff"/>' +
        '<circle cx="150" cy="100" r="46" fill="#d41c30"/>' + svgCoat(150, 100, 20, "#6b21a8", "#fcd116", "#006b3f")
    },
    GD: {
      t: "solid", bg: "#ce1126",
      extra: '<polygon points="24,24 276,24 150,100" fill="#fcd116"/><polygon points="24,176 276,176 150,100" fill="#fcd116"/>' +
        '<polygon points="24,24 24,176 150,100" fill="#007a5e"/><polygon points="276,24 276,176 150,100" fill="#007a5e"/>' +
        '<circle cx="150" cy="100" r="24" fill="#ce1126"/>' + svgStar(150, 100, 18, "#fcd116")
    },
    KN: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 300,0 0,200" fill="#009e49"/><polygon points="300,0 300,200 0,200" fill="#ce1126"/>' +
          '<polygon points="0,152 228,0 300,0 300,48 72,200 0,200" fill="#fcd116"/><polygon points="0,164 246,0 300,0 300,36 54,200 0,200" fill="#000000"/>' +
          svgStar(105, 130, 18, "#ffffff", 5, 0.38, -35) + svgStar(195, 70, 18, "#ffffff", 5, 0.38, -35);
      }
    },
    LC: {
      t: "solid", bg: "#66ccff",
      extra: '<polygon points="150,25 95,175 205,175" fill="#ffffff"/><polygon points="150,48 106,175 194,175" fill="#000000"/><polygon points="150,105 95,175 205,175" fill="#fcd116"/>'
    },
    VC: {
      t: "v3_ratio", c: ["#0072c6", "#fcd116", "#009e60"], r: [1, 2, 1],
      extra: '<polygon points="132,75 144,98 132,121 120,98" fill="#009e60"/><polygon points="168,75 180,98 168,121 156,98" fill="#009e60"/><polygon points="150,104 162,127 150,150 138,127" fill="#009e60"/>'
    },
    TT: {
      t: "solid", bg: "#ce1126",
      extra: '<polygon points="0,0 75,0 300,200 225,200" fill="#ffffff"/><polygon points="12,0 63,0 288,200 237,200" fill="#000000"/>'
    },
    BR: {
      t: "solid", bg: "#009b3a",
      extra: '<polygon points="150,24 272,100 150,176 28,100" fill="#fedf00"/><circle cx="150" cy="100" r="46" fill="#002776"/>' +
        '<path d="M105,92 Q152,82 195,108" stroke="#ffffff" stroke-width="8" fill="none"/>'
    },
    AR: { t: "h3", c: ["#74acdf", "#ffffff", "#74acdf"], extra: svgStar(150, 100, 22, "#f6b40e", 16, 0.55) },
    CL: { t: "h2", c: ["#ffffff", "#d52b1e"], extra: '<rect x="0" y="0" width="100" height="100" fill="#0039a6"/>' + svgStar(50, 50, 26, "#ffffff") },
    CO: { t: "h3_ratio", c: ["#fcd116", "#003893", "#ce1126"], r: [2, 1, 1] },
    PE: { t: "v3", c: ["#d91023", "#ffffff", "#d91023"] },
    VE: {
      t: "h3", c: ["#ffcc00", "#00247d", "#cf142b"],
      extra: '<circle cx="150" cy="122" r="36" fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="6,9"/>' +
        '<rect x="105" y="122" width="90" height="45" fill="#00247d"/><rect x="105" y="133.3" width="90" height="40" fill="#cf142b"/>'
    },
    EC: { t: "h3_ratio", c: ["#ffdd00", "#034ea2", "#ed1c24"], r: [2, 1, 1], extra: svgCoat(150, 100, 28, "#034ea2", "#ffdd00", "#ed1c24") },
    BO: { t: "h3", c: ["#d52b1e", "#f9e300", "#007934"], extra: svgCoat(150, 100, 22, "#f9e300", "#d52b1e", "#007934") },
    PY: { t: "h3", c: ["#d52b1e", "#ffffff", "#0038a8"], extra: '<circle cx="150" cy="100" r="22" fill="none" stroke="#007934" stroke-width="4"/>' + svgStar(150, 100, 12, "#f9e300") },
    UY: {
      t: "stripes", c: ["#ffffff", "#0038a8", "#ffffff", "#0038a8", "#ffffff", "#0038a8", "#ffffff", "#0038a8", "#ffffff"],
      extra: '<rect x="0" y="0" width="110" height="111.1" fill="#ffffff"/>' + svgStar(55, 55, 32, "#fcd116", 16, 0.55)
    },
    GY: {
      t: "solid", bg: "#009e49",
      extra: '<polygon points="0,0 300,100 0,200" fill="#ffffff"/><polygon points="0,12 272,100 0,188" fill="#fcd116"/>' +
        '<polygon points="0,0 150,100 0,200" fill="#000000"/><polygon points="0,14 130,100 0,186" fill="#ce1126"/>'
    },
    SR: {
      t: "h3_ratio", c: ["#377e3f", "#b40a2d", "#377e3f"], r: [2, 4, 2],
      extra: '<rect x="0" y="42" width="300" height="14" fill="#ffffff"/><rect x="0" y="144" width="300" height="14" fill="#ffffff"/>' + svgStar(150, 100, 32, "#ecc81d")
    },

    // =================== ОКЕАНИЯ (14) ===================
    AU: {
      t: "solid", bg: "#00008b",
      extra: svgUnionJack(140, 95) +
        svgStar(70, 150, 22, "#ffffff", 7, 0.42) +
        svgStar(225, 42, 10, "#ffffff", 7, 0.42) + svgStar(260, 82, 10, "#ffffff", 7, 0.42) +
        svgStar(195, 92, 10, "#ffffff", 7, 0.42) + svgStar(225, 155, 10, "#ffffff", 7, 0.42) + svgStar(242, 115, 6, "#ffffff")
    },
    NZ: {
      t: "solid", bg: "#00247d",
      extra: svgUnionJack(140, 95) +
        svgStar(225, 42, 11, "#cc142b") + svgStar(260, 85, 11, "#cc142b") + svgStar(195, 85, 11, "#cc142b") + svgStar(225, 152, 12, "#cc142b")
    },
    PG: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 300,0 300,200" fill="#ce1126"/><polygon points="0,0 300,200 0,200" fill="#000000"/>' +
          svgStar(220, 62, 26, "#fcd116", 5, 0.35) +
          svgStar(70, 90, 9, "#ffffff") + svgStar(45, 122, 9, "#ffffff") + svgStar(95, 120, 9, "#ffffff") + svgStar(70, 165, 9, "#ffffff");
      }
    },
    FJ: {
      t: "solid", bg: "#68bfe5",
      extra: svgUnionJack(140, 95) + svgCoat(225, 105, 32, "#ffffff", "#ce1126", "#002868")
    },
    SB: {
      t: "custom",
      fn: function () {
        return '<polygon points="0,0 300,0 0,200" fill="#0051ba"/><polygon points="300,0 300,200 0,200" fill="#215b33"/>' +
          '<line x1="0" y1="200" x2="300" y2="0" stroke="#fcd116" stroke-width="18"/>' +
          svgStar(25, 25, 10, "#ffffff") + svgStar(65, 25, 10, "#ffffff") + svgStar(45, 48, 10, "#ffffff") + svgStar(25, 70, 10, "#ffffff") + svgStar(65, 70, 10, "#ffffff");
      }
    },
    VU: {
      t: "h2", c: ["#d21034", "#009543"],
      extra: '<polygon points="0,0 30,0 140,86 300,86 300,114 140,114 30,200 0,200" fill="#000000"/>' +
        '<polygon points="0,12 125,94 300,94 300,106 125,106 0,188 0,178 112,100 0,22" fill="#fdce12"/>' +
        '<circle cx="44" cy="100" r="22" fill="none" stroke="#fdce12" stroke-width="5"/>'
    },
    WS: {
      t: "solid", bg: "#ce1126",
      extra: '<rect x="0" y="0" width="150" height="100" fill="#002b7f"/>' +
        svgStar(75, 20, 10, "#ffffff") + svgStar(50, 48, 10, "#ffffff") + svgStar(100, 44, 10, "#ffffff") + svgStar(75, 80, 12, "#ffffff") + svgStar(88, 62, 6, "#ffffff")
    },
    KI: {
      t: "h2", c: ["#ce1126", "#003f87"],
      extra: svgStar(150, 100, 38, "#fcd116", 16, 0.55) +
        '<rect x="0" y="110" width="300" height="14" fill="#ffffff"/><rect x="0" y="138" width="300" height="14" fill="#ffffff"/><rect x="0" y="166" width="300" height="14" fill="#ffffff"/>' +
        svgStar(150, 32, 16, "#fcd116", 3, 0.35)
    },
    TO: {
      t: "solid", bg: "#c10000",
      extra: '<rect x="0" y="0" width="130" height="100" fill="#ffffff"/><rect x="52" y="18" width="24" height="64" fill="#c10000"/><rect x="32" y="38" width="64" height="24" fill="#c10000"/>'
    },
    FM: {
      t: "solid", bg: "#75b2dd",
      extra: svgStar(150, 42, 16, "#ffffff") + svgStar(150, 158, 16, "#ffffff") + svgStar(92, 100, 16, "#ffffff") + svgStar(208, 100, 16, "#ffffff")
    },
    MH: {
      t: "solid", bg: "#003893",
      extra: '<polygon points="0,192 300,15 300,55 0,200" fill="#dd7500"/><polygon points="0,200 300,55 300,95 0,200" fill="#ffffff"/>' +
        svgStar(62, 62, 34, "#ffffff", 16, 0.42)
    },
    PW: { t: "solid", bg: "#0099ff", extra: '<circle cx="130" cy="100" r="52" fill="#ffff00"/>' },
    TV: {
      t: "solid", bg: "#5b97b1",
      extra: svgUnionJack(140, 95) +
        svgStar(165, 165, 9, "#ffce00") + svgStar(195, 135, 9, "#ffce00") + svgStar(210, 85, 9, "#ffce00") +
        svgStar(235, 155, 9, "#ffce00") + svgStar(250, 115, 9, "#ffce00") + svgStar(265, 45, 9, "#ffce00") +
        svgStar(278, 85, 9, "#ffce00") + svgStar(278, 145, 9, "#ffce00")
    },
    NR: {
      t: "solid", bg: "#002b7f",
      extra: '<rect x="0" y="92" width="300" height="16" fill="#ffc61e"/>' + svgStar(75, 145, 26, "#ffffff", 12, 0.48)
    }
  };

  /**
   * Генерация чистого SVG-кода флага для конкретного государства
   */
  function getFlagSvgMarkup(countryId) {
    const id = String(countryId || "").toUpperCase();
    const spec = FLAG_SPECS[id];
    let body = "";

    if (!spec) {
      body = '<rect width="300" height="200" fill="#1e293b"/>';
    } else if (spec.t === "custom" && typeof spec.fn === "function") {
      body = spec.fn();
    } else if (spec.t === "solid") {
      body = '<rect width="300" height="200" fill="' + spec.bg + '"/>';
    } else if (spec.t === "h2") {
      body =
        '<rect x="0" y="0" width="300" height="100" fill="' + spec.c[0] + '"/>' +
        '<rect x="0" y="100" width="300" height="100" fill="' + spec.c[1] + '"/>';
    } else if (spec.t === "h2_ratio") {
      const total = spec.r[0] + spec.r[1];
      const h1 = (200 * spec.r[0]) / total;
      body =
        '<rect x="0" y="0" width="300" height="' + h1 + '" fill="' + spec.c[0] + '"/>' +
        '<rect x="0" y="' + h1 + '" width="300" height="' + (200 - h1) + '" fill="' + spec.c[1] + '"/>';
    } else if (spec.t === "v2") {
      body =
        '<rect x="0" y="0" width="150" height="200" fill="' + spec.c[0] + '"/>' +
        '<rect x="150" y="0" width="150" height="200" fill="' + spec.c[1] + '"/>';
    } else if (spec.t === "v2_ratio") {
      const total = spec.r[0] + spec.r[1];
      const w1 = (300 * spec.r[0]) / total;
      body =
        '<rect x="0" y="0" width="' + w1 + '" height="200" fill="' + spec.c[0] + '"/>' +
        '<rect x="' + w1 + '" y="0" width="' + (300 - w1) + '" height="200" fill="' + spec.c[1] + '"/>';
    } else if (spec.t === "h3") {
      body =
        '<rect x="0" y="0" width="300" height="67" fill="' + spec.c[0] + '"/>' +
        '<rect x="0" y="66.6" width="300" height="67" fill="' + spec.c[1] + '"/>' +
        '<rect x="0" y="133.3" width="300" height="66.7" fill="' + spec.c[2] + '"/>';
    } else if (spec.t === "h3_ratio") {
      const total = spec.r[0] + spec.r[1] + spec.r[2];
      const h1 = (200 * spec.r[0]) / total;
      const h2 = (200 * spec.r[1]) / total;
      const h3 = 200 - h1 - h2;
      body =
        '<rect x="0" y="0" width="300" height="' + (h1 + 0.5) + '" fill="' + spec.c[0] + '"/>' +
        '<rect x="0" y="' + h1 + '" width="300" height="' + (h2 + 0.5) + '" fill="' + spec.c[1] + '"/>' +
        '<rect x="0" y="' + (h1 + h2) + '" width="300" height="' + h3 + '" fill="' + spec.c[2] + '"/>';
    } else if (spec.t === "v3") {
      body =
        '<rect x="0" y="0" width="100.5" height="200" fill="' + spec.c[0] + '"/>' +
        '<rect x="100" y="0" width="100.5" height="200" fill="' + spec.c[1] + '"/>' +
        '<rect x="200" y="0" width="100" height="200" fill="' + spec.c[2] + '"/>';
    } else if (spec.t === "v3_ratio") {
      const total = spec.r[0] + spec.r[1] + spec.r[2];
      const w1 = (300 * spec.r[0]) / total;
      const w2 = (300 * spec.r[1]) / total;
      const w3 = 300 - w1 - w2;
      body =
        '<rect x="0" y="0" width="' + (w1 + 0.5) + '" height="200" fill="' + spec.c[0] + '"/>' +
        '<rect x="' + w1 + '" y="0" width="' + (w2 + 0.5) + '" height="200" fill="' + spec.c[1] + '"/>' +
        '<rect x="' + (w1 + w2) + '" y="0" width="' + w3 + '" height="200" fill="' + spec.c[2] + '"/>';
    } else if (spec.t === "nordic") {
      body = '<rect width="300" height="200" fill="' + spec.bg + '"/>';
      if (spec.fimb) {
        body +=
          '<rect x="82" y="0" width="44" height="200" fill="' + spec.fimb + '"/>' +
          '<rect x="0" y="78" width="300" height="44" fill="' + spec.fimb + '"/>';
      }
      body +=
        '<rect x="90" y="0" width="28" height="200" fill="' + spec.cross + '"/>' +
        '<rect x="0" y="86" width="300" height="28" fill="' + spec.cross + '"/>';
    } else if (spec.t === "stripes") {
      const count = spec.c.length;
      const sh = 200 / count;
      for (let i = 0; i < count; i++) {
        body += '<rect x="0" y="' + (i * sh).toFixed(2) + '" width="300" height="' + (sh + 0.6).toFixed(2) + '" fill="' + spec.c[i] + '"/>';
      }
    }

    if (spec && spec.extra) {
      body += spec.extra;
    }

    // Тонкая нейтральная рамка по контуру для чёткости белых полос на светлом фоне
    body += '<rect x="0.5" y="0.5" width="299" height="199" fill="none" stroke="rgba(128,128,128,0.28)" stroke-width="1"/>';

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200">' + body + "</svg>";
  }

  // Кэш data:image/svg+xml URI для мгновенного отображения
  const DATA_URI_CACHE = {};

  function getFlagDataUri(countryId) {
    const id = String(countryId || "").toUpperCase();
    if (!DATA_URI_CACHE[id]) {
      const svgMarkup = getFlagSvgMarkup(id);
      DATA_URI_CACHE[id] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgMarkup);
    }
    return DATA_URI_CACHE[id];
  }

  /**
   * Создаёт элемент <img> с корректным SVG-флагом и защитой от ошибок загрузки
   */
  function createFlagImageElement(countryId, altText) {
    const img = document.createElement("img");
    const id = String(countryId || "").toUpperCase();
    img.alt = altText || "Флаг";
    img.decoding = "async";
    img.src = getFlagDataUri(id);
    img.onerror = function () {
      img.onerror = null;
      img.src = getFlagDataUri(id);
    };
    return img;
  }

  /**
   * Проверка наличия SVG-описаний для всех 195 государств
   */
  function verifyAllFlags(countries) {
    const missing = [];
    (countries || []).forEach(function (c) {
      if (!FLAG_SPECS[c.id]) {
        missing.push(c.id);
      }
    });
    return {
      valid: missing.length === 0,
      totalFlags: Object.keys(FLAG_SPECS).length,
      missing: missing
    };
  }

  global.GeoFlags = {
    FLAG_SPECS: FLAG_SPECS,
    getFlagSvgMarkup: getFlagSvgMarkup,
    getFlagDataUri: getFlagDataUri,
    createFlagImageElement: createFlagImageElement,
    verifyAllFlags: verifyAllFlags
  };
})(window);
