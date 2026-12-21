// Reglas laborales y fiscales de Israel, versionadas por fecha de vigencia.
// Cada versión rige desde "from" hasta la siguiente. status: official | provisional.
// Para actualizar: añade una versión aquí o desde la app (Ajustes → Reglas legales).
const TAX_SRC = 'https://www.gov.il/he/pages/income-tax-monthly-deductions-booklet';
const BTL_SRC = 'https://www.btl.gov.il/Insurance/Rates/Pages/%D7%9C%D7%A2%D7%95%D7%91%D7%93%D7%99%D7%9D%20%D7%A9%D7%9B%D7%99%D7%A8%D7%99%D7%9D.aspx';
const MIN_SRC = 'https://www.btl.gov.il/Mediniyut/GeneralData/Pages/%D7%A9%D7%9B%D7%A8%20%D7%9E%D7%99%D7%A0%D7%99%D7%9E%D7%95%D7%9D.aspx';

export const RULES = {
  incomeTax: [
    { from: '2025-01-01', status: 'official', src: TAX_SRC, v: { b1: 7010, r1: 10, b2: 10060, r2: 14, b3: 16150, r3: 20, b4: 22440, r4: 31, b5: 46690, r5: 35, r6: 47, surtaxFrom: 60130, surtax: 3, creditPoint: 242, pensionCredit: 35, pensionCreditCap: 9700, pensionCreditPct: 7, studyCap: 15712 } },
    { from: '2026-01-01', status: 'official', src: TAX_SRC, v: { b1: 7010, r1: 10, b2: 10060, r2: 14, b3: 19000, r3: 20, b4: 25100, r4: 31, b5: 46690, r5: 35, r6: 47, surtaxFrom: 60130, surtax: 3, creditPoint: 242, pensionCredit: 35, pensionCreditCap: 9700, pensionCreditPct: 7, studyCap: 15712 } }
  ],
  nationalInsurance: [
    { from: '2025-01-01', status: 'official', src: BTL_SRC, v: { threshold: 7522, ceiling: 50695, niLow: 1.04, niHigh: 7, healthLow: 3.23, healthHigh: 5.16, erLow: 4.51, erHigh: 7.6 } },
    { from: '2025-02-01', status: 'official', src: BTL_SRC, v: { threshold: 7522, ceiling: 50695, niLow: 1.04, niHigh: 7, healthLow: 3.23, healthHigh: 5.17, erLow: 4.51, erHigh: 7.6 } },
    { from: '2026-01-01', status: 'official', src: BTL_SRC, v: { threshold: 7703, ceiling: 51910, niLow: 1.04, niHigh: 7, healthLow: 3.23, healthHigh: 5.17, erLow: 4.51, erHigh: 7.6 } },
    // La subida temporal vence el 31-12-2026. El 17-12-2026 Hacienda publicó un borrador para prorrogarla en 2027;
    // los umbrales de 2027 se publican a principios de año. Hasta entonces se usan los de 2026, marcados como provisionales.
    { from: '2027-01-01', status: 'provisional', src: BTL_SRC, v: { threshold: 7703, ceiling: 51910, niLow: 1.04, niHigh: 7, healthLow: 3.23, healthHigh: 5.17, erLow: 4.51, erHigh: 7.6 } }
  ],
  minimumWage: [
    { from: '2024-04-01', status: 'official', src: MIN_SRC, v: { month: 5880.02, hour182: 32.31, hour186: 31.61 } },
    { from: '2025-04-01', status: 'official', src: MIN_SRC, v: { month: 6247.67, hour182: 34.32, hour186: 33.58 } },
    { from: '2026-04-01', status: 'official', src: MIN_SRC, v: { month: 6443.85, hour182: 35.4, hour186: 34.64 } }
  ],
  workingTime: [
    { from: '2018-04-01', status: 'official', src: 'https://www.gov.il/he/pages/n2-extra-hours', v: { weekly: 42, monthHours: 182, day6: 8, day5: 8.6, day5short: 7.6, eve: 7, night: 7, nightMin: 2, tier1Hours: 2, ot1: 125, ot2: 150, rest: 150, restOt1: 175, restOt2: 200, maxDay: 12, maxWeekOt: 16 } }
  ],
  pension: [
    { from: '2017-01-01', status: 'official', src: 'https://www.gov.il/he/pages/n1-pension', v: { employee: 6, employer: 6.5, severance: 6, waitNew: 6, waitPrior: 3, ageM: 21, ageF: 20 } }
  ],
  recreation: [
    { from: '2023-07-01', status: 'official', src: 'https://www.gov.il/he/pages/extension-order', v: { day: 418 } },
    { from: '2026-01-01', status: 'official', src: 'https://www.gov.il/he/pages/extension-order', v: { day: 451.5 } }
  ],
  sick: [{ from: '2011-01-01', status: 'official', src: 'https://www.nevo.co.il/law_html/law00/71572.htm', v: { perMonth: 1.5, cap: 90, day1: 0, day23: 50, day4: 100 } }],
  travel: [{ from: '2016-02-01', status: 'official', src: 'https://www.kolzchut.org.il/he/%D7%94%D7%97%D7%96%D7%A8_%D7%94%D7%95%D7%A6%D7%90%D7%95%D7%AA_%D7%A0%D7%A1%D7%99%D7%A2%D7%94', v: { dayMax: 22.6 } }]
};
export const NI_2024 = { niLow: 0.4, erLow: 3.55 };

let custom = [];
export const setCustomRules = list => { custom = Array.isArray(list) ? list.filter(r => RULES[r.domain] && /^\d{4}-\d\d-\d\d$/.test(r.from) && r.v && Object.values(r.v).every(Number.isFinite)) : []; };
export const versions = domain => [...RULES[domain], ...custom.filter(r => r.domain === domain).map(r => ({ ...r, status: 'custom' }))].sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : a.status === 'custom' ? 1 : -1);
/** Versión vigente en una fecha. early=true si la fecha es anterior a la primera versión conocida. */
export function ruleAt(domain, date) {
  const list = versions(domain); let r = list[0];
  for (const x of list) if (x.from <= date) r = x;
  return { ...r, early: date < list[0].from };
}
export const brackets = v => [[v.b1, v.r1], [v.b2, v.r2], [v.b3, v.r3], [v.b4, v.r4], [v.b5, v.r5], [Infinity, v.r6]];

/* Tablas legales por antigüedad */
export const recreationDays = y => y <= 0 ? 0 : y <= 1 ? 5 : y <= 3 ? 6 : y <= 10 ? 7 : y <= 15 ? 8 : y <= 19 ? 9 : 10;
/** Vacaciones: días brutos de la ley (incluyen descanso semanal) y días netos de trabajo según semana de 5 o 6 días. */
export function vacationDays(year, week) { const g = year <= 5 ? 16 : year === 6 ? 18 : Math.min(28, 21 + year - 7); return { gross: g, net: Math.floor(g / 7) * week + Math.min(g % 7, week) }; }
/** נקודות זיכוי por hijo según la edad que cumple en el año fiscal. main = quien recibe קצבת ילדים. */
export function childPoints(age, main) { if (age < 0 || age > 18) return 0; if (age === 0) return 2.5; if (age <= 2) return 4.5; if (age === 3) return 3.5; if (age <= 5) return 2.5; if (age <= 17) return main ? 2 : 1; return main ? 0.5 : 0; }
