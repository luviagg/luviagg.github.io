/* =========================================================
   DATA — Fechas patrias, feriados y días especiales por país.
   Soporta fechas fijas, Pascua/Carnaval (Computus) y n-ésimo
   día de la semana (ej. Día del Padre / Día de la Madre).
   ========================================================= */

/**
 * Calcula el Domingo de Pascua gregoriano para un año dado (algoritmo de Meeus/Jones/Butcher).
 * @param {number} year
 * @returns {Date}
 */
export function getEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Mar, 4=Abr
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Calcula el n-ésimo día de la semana de un mes (month: 1-12, weekday: 0=Dom..6=Sáb, nth: 1..5 o -1 para último).
 */
export function getNthWeekdayOfMonth(year, month, weekday, nth) {
  if (nth > 0) {
    const first = new Date(year, month - 1, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    const day = 1 + offset + (nth - 1) * 7;
    return new Date(year, month - 1, day, 0, 0, 0, 0);
  }
  // Último día de la semana del mes
  const last = new Date(year, month, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return new Date(year, month - 1, last.getDate() - offset, 0, 0, 0, 0);
}

/**
 * Resuelve la fecha exacta (00:00 local) de una regla de evento para un año dado.
 */
export function resolveRuleDate(rule, year) {
  if (rule.type === "fixed") {
    return new Date(year, rule.month - 1, rule.day, rule.hour || 0, rule.minute || 0, 0, 0);
  }
  if (rule.type === "easter") {
    const easter = getEasterSunday(year);
    const d = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + (rule.offsetDays || 0), 0, 0, 0, 0);
    return d;
  }
  if (rule.type === "nthWeekday") {
    return getNthWeekdayOfMonth(year, rule.month, rule.weekday, rule.nth);
  }
  return new Date(year, 0, 1, 0, 0, 0, 0);
}

export const COUNTRIES = [
  {
    code: "AR",
    name: "Argentina",
    flag: "🇦🇷",
    color: "#38bdf8",
    description: "Feriados nacionales inamovibles, trasladables y fechas especiales de Argentina.",
    events: [
      { id: "ar-ano-nuevo", title: "Año Nuevo", kind: "Feriado inamovible", type: "fixed", month: 1, day: 1 },
      { id: "ar-reyes", title: "Día de Reyes", kind: "Fecha especial", type: "fixed", month: 1, day: 6 },
      { id: "ar-san-valentin", title: "Día de los Enamorados", kind: "Fecha especial", type: "fixed", month: 2, day: 14 },
      { id: "ar-carnaval-1", title: "Lunes de Carnaval", kind: "Feriado inamovible", type: "easter", offsetDays: -48 },
      { id: "ar-carnaval-2", title: "Martes de Carnaval", kind: "Feriado inamovible", type: "easter", offsetDays: -47 },
      { id: "ar-memoria", title: "Día Nacional de la Memoria por la Verdad y la Justicia", kind: "Feriado inamovible", type: "fixed", month: 3, day: 24 },
      { id: "ar-jueves-santo", title: "Jueves Santo", kind: "Día no laborable", type: "easter", offsetDays: -3 },
      { id: "ar-viernes-santo", title: "Viernes Santo", kind: "Feriado inamovible", type: "easter", offsetDays: -2 },
      { id: "ar-pascua", title: "Domingo de Pascua", kind: "Fecha especial", type: "easter", offsetDays: 0 },
      { id: "ar-malvinas", title: "Día del Veterano y de los Caídos en la Guerra de Malvinas", kind: "Feriado inamovible", type: "fixed", month: 4, day: 2 },
      { id: "ar-trabajador", title: "Día Internacional del Trabajador", kind: "Feriado inamovible", type: "fixed", month: 5, day: 1 },
      { id: "ar-revolucion", title: "Día de la Revolución de Mayo", kind: "Feriado inamovible", type: "fixed", month: 5, day: 25 },
      { id: "ar-guemes", title: "Paso a la Inmortalidad del Gral. Martín Miguel de Güemes", kind: "Feriado trasladable", type: "fixed", month: 6, day: 17 },
      { id: "ar-bandera", title: "Día de la Bandera (Gral. Manuel Belgrano)", kind: "Feriado inamovible", type: "fixed", month: 6, day: 20 },
      { id: "ar-padre", title: "Día del Padre (AR)", kind: "Fecha especial", type: "nthWeekday", month: 6, weekday: 0, nth: 3 },
      { id: "ar-invierno", title: "Comienzo del Invierno", kind: "Estación", type: "fixed", month: 6, day: 21 },
      { id: "ar-independencia", title: "Día de la Independencia", kind: "Feriado inamovible", type: "fixed", month: 7, day: 9 },
      { id: "ar-amigo", title: "Día del Amigo", kind: "Fecha especial", type: "fixed", month: 7, day: 20 },
      { id: "ar-ninez", title: "Día de las Infancias (AR)", kind: "Fecha especial", type: "nthWeekday", month: 8, weekday: 0, nth: 3 },
      { id: "ar-san-martin", title: "Paso a la Inmortalidad del Gral. José de San Martín", kind: "Feriado trasladable", type: "fixed", month: 8, day: 17 },
      { id: "ar-maestro", title: "Día del Maestro", kind: "Fecha especial", type: "fixed", month: 9, day: 11 },
      { id: "ar-primavera", title: "Día de la Primavera y del Estudiante", kind: "Fecha especial", type: "fixed", month: 9, day: 21 },
      { id: "ar-diversidad", title: "Día del Respeto a la Diversidad Cultural", kind: "Feriado trasladable", type: "fixed", month: 10, day: 12 },
      { id: "ar-madre", title: "Día de la Madre (AR)", kind: "Fecha especial", type: "nthWeekday", month: 10, weekday: 0, nth: 3 },
      { id: "ar-halloween", title: "Halloween", kind: "Fecha especial", type: "fixed", month: 10, day: 31 },
      { id: "ar-soberania", title: "Día de la Soberanía Nacional", kind: "Feriado trasladable", type: "fixed", month: 11, day: 20 },
      { id: "ar-inmaculada", title: "Día de la Inmaculada Concepción de María", kind: "Feriado inamovible", type: "fixed", month: 12, day: 8 },
      { id: "ar-verano", title: "Comienzo del Verano", kind: "Estación", type: "fixed", month: 12, day: 21 },
      { id: "ar-nochebuena", title: "Nochebuena", kind: "Fecha especial", type: "fixed", month: 12, day: 24 },
      { id: "ar-navidad", title: "Navidad", kind: "Feriado inamovible", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "UY",
    name: "Uruguay",
    flag: "🇺🇾",
    color: "#60a5fa",
    description: "Feriados nacionales y fechas patrias de Uruguay.",
    events: [
      { id: "uy-ano-nuevo", title: "Año Nuevo (UY)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "uy-reyes", title: "Día de los Niños / Reyes (UY)", kind: "Feriado", type: "fixed", month: 1, day: 6 },
      { id: "uy-carnaval", title: "Carnaval (UY)", kind: "Feriado", type: "easter", offsetDays: -48 },
      { id: "uy-desembarco", title: "Desembarco de los Treinta y Tres Orientales", kind: "Fecha patria", type: "fixed", month: 4, day: 19 },
      { id: "uy-trabajador", title: "Día de los Trabajadores (UY)", kind: "Feriado", type: "fixed", month: 5, day: 1 },
      { id: "uy-piedras", title: "Batalla de Las Piedras", kind: "Fecha patria", type: "fixed", month: 5, day: 18 },
      { id: "uy-artigas", title: "Natalicio de José Gervasio Artigas", kind: "Fecha patria", type: "fixed", month: 6, day: 19 },
      { id: "uy-constitucion", title: "Jura de la Constitución", kind: "Fecha patria", type: "fixed", month: 7, day: 18 },
      { id: "uy-independencia", title: "Declaratoria de la Independencia (UY)", kind: "Fecha patria", type: "fixed", month: 8, day: 25 },
      { id: "uy-familia", title: "Día de la Familia / Navidad (UY)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "CL",
    name: "Chile",
    flag: "🇨🇱",
    color: "#f43f5e",
    description: "Feriados legales y Fiestas Patrias de Chile.",
    events: [
      { id: "cl-ano-nuevo", title: "Año Nuevo (CL)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "cl-viernes-santo", title: "Viernes Santo (CL)", kind: "Feriado", type: "easter", offsetDays: -2 },
      { id: "cl-trabajador", title: "Día Nacional del Trabajo (CL)", kind: "Feriado", type: "fixed", month: 5, day: 1 },
      { id: "cl-glorias", title: "Día de las Glorias Navales", kind: "Fecha patria", type: "fixed", month: 5, day: 21 },
      { id: "cl-independencia", title: "Independencia Nacional (Fiestas Patrias)", kind: "Fecha patria", type: "fixed", month: 9, day: 18 },
      { id: "cl-ejercito", title: "Día de las Glorias del Ejército", kind: "Fecha patria", type: "fixed", month: 9, day: 19 },
      { id: "cl-navidad", title: "Navidad (CL)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "MX",
    name: "México",
    flag: "🇲🇽",
    color: "#10b981",
    description: "Días festivos oficiales y fechas patrias de México.",
    events: [
      { id: "mx-ano-nuevo", title: "Año Nuevo (MX)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "mx-constitucion", title: "Día de la Constitución Mexicana", kind: "Fecha patria", type: "fixed", month: 2, day: 5 },
      { id: "mx-juarez", title: "Natalicio de Benito Juárez", kind: "Fecha patria", type: "fixed", month: 3, day: 21 },
      { id: "mx-trabajador", title: "Día del Trabajo (MX)", kind: "Feriado", type: "fixed", month: 5, day: 1 },
      { id: "mx-puebla", title: "Batalla de Puebla", kind: "Fecha patria", type: "fixed", month: 5, day: 5 },
      { id: "mx-independencia", title: "Día de la Independencia de México", kind: "Fecha patria", type: "fixed", month: 9, day: 16 },
      { id: "mx-muertos", title: "Día de Muertos", kind: "Fecha especial", type: "fixed", month: 11, day: 2 },
      { id: "mx-revolucion", title: "Día de la Revolución Mexicana", kind: "Fecha patria", type: "fixed", month: 11, day: 20 },
      { id: "mx-navidad", title: "Navidad (MX)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "CO",
    name: "Colombia",
    flag: "🇨🇴",
    color: "#facc15",
    description: "Festivos nacionales y fechas patrias de Colombia.",
    events: [
      { id: "co-ano-nuevo", title: "Año Nuevo (CO)", kind: "Festivo", type: "fixed", month: 1, day: 1 },
      { id: "co-viernes-santo", title: "Viernes Santo (CO)", kind: "Festivo", type: "easter", offsetDays: -2 },
      { id: "co-trabajador", title: "Día del Trabajo (CO)", kind: "Festivo", type: "fixed", month: 5, day: 1 },
      { id: "co-independencia", title: "Día de la Independencia de Colombia", kind: "Fecha patria", type: "fixed", month: 7, day: 20 },
      { id: "co-boyaca", title: "Batalla de Boyacá", kind: "Fecha patria", type: "fixed", month: 8, day: 7 },
      { id: "co-cartagena", title: "Independencia de Cartagena", kind: "Fecha patria", type: "fixed", month: 11, day: 11 },
      { id: "co-velitas", title: "Día de las Velitas / Inmaculada", kind: "Festivo", type: "fixed", month: 12, day: 8 },
      { id: "co-navidad", title: "Navidad (CO)", kind: "Festivo", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "PE",
    name: "Perú",
    flag: "🇵🇪",
    color: "#ef4444",
    description: "Feriados nacionales y Fiestas Patrias de Perú.",
    events: [
      { id: "pe-ano-nuevo", title: "Año Nuevo (PE)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "pe-viernes-santo", title: "Viernes Santo (PE)", kind: "Feriado", type: "easter", offsetDays: -2 },
      { id: "pe-trabajador", title: "Día del Trabajo (PE)", kind: "Feriado", type: "fixed", month: 5, day: 1 },
      { id: "pe-fiestas-1", title: "Día de la Independencia del Perú", kind: "Fecha patria", type: "fixed", month: 7, day: 28 },
      { id: "pe-fiestas-2", title: "Fiestas Patrias del Perú", kind: "Fecha patria", type: "fixed", month: 7, day: 29 },
      { id: "pe-angamos", title: "Combate de Angamos", kind: "Fecha patria", type: "fixed", month: 10, day: 8 },
      { id: "pe-ayacucho", title: "Batalla de Ayacucho", kind: "Fecha patria", type: "fixed", month: 12, day: 9 },
      { id: "pe-navidad", title: "Navidad (PE)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "ES",
    name: "España",
    flag: "🇪🇸",
    color: "#f59e0b",
    description: "Festivos nacionales de España.",
    events: [
      { id: "es-ano-nuevo", title: "Año Nuevo (ES)", kind: "Festivo", type: "fixed", month: 1, day: 1 },
      { id: "es-reyes", title: "Epifanía del Señor / Reyes (ES)", kind: "Festivo", type: "fixed", month: 1, day: 6 },
      { id: "es-viernes-santo", title: "Viernes Santo (ES)", kind: "Festivo", type: "easter", offsetDays: -2 },
      { id: "es-trabajador", title: "Fiesta del Trabajo (ES)", kind: "Festivo", type: "fixed", month: 5, day: 1 },
      { id: "es-asuncion", title: "Asunción de la Virgen (ES)", kind: "Festivo", type: "fixed", month: 8, day: 15 },
      { id: "es-fiesta-nacional", title: "Fiesta Nacional de España", kind: "Fecha patria", type: "fixed", month: 10, day: 12 },
      { id: "es-constitucion", title: "Día de la Constitución Española", kind: "Fecha patria", type: "fixed", month: 12, day: 6 },
      { id: "es-navidad", title: "Navidad (ES)", kind: "Festivo", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "BR",
    name: "Brasil",
    flag: "🇧🇷",
    color: "#22c55e",
    description: "Feriados nacionales de Brasil.",
    events: [
      { id: "br-ano-nuevo", title: "Confraternización Universal (BR)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "br-carnaval", title: "Carnaval de Brasil", kind: "Fecha especial", type: "easter", offsetDays: -47 },
      { id: "br-tiradentes", title: "Día de Tiradentes", kind: "Fecha patria", type: "fixed", month: 4, day: 21 },
      { id: "br-independencia", title: "Independencia de Brasil", kind: "Fecha patria", type: "fixed", month: 9, day: 7 },
      { id: "br-republica", title: "Proclamación de la República (BR)", kind: "Fecha patria", type: "fixed", month: 11, day: 15 },
      { id: "br-navidad", title: "Navidad (BR)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "PY",
    name: "Paraguay",
    flag: "🇵🇾",
    color: "#fb7185",
    description: "Feriados nacionales y fechas patrias de Paraguay.",
    events: [
      { id: "py-ano-nuevo", title: "Año Nuevo (PY)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "py-heroes", title: "Día de los Héroes (PY)", kind: "Fecha patria", type: "fixed", month: 3, day: 1 },
      { id: "py-independencia-1", title: "Independencia de Paraguay", kind: "Fecha patria", type: "fixed", month: 5, day: 14 },
      { id: "py-independencia-2", title: "Día de la Independencia y la Madre (PY)", kind: "Fecha patria", type: "fixed", month: 5, day: 15 },
      { id: "py-chaco", title: "Paz del Chaco", kind: "Fecha patria", type: "fixed", month: 6, day: 12 },
      { id: "py-caacupe", title: "Virgen de Caacupé", kind: "Feriado", type: "fixed", month: 12, day: 8 },
      { id: "py-navidad", title: "Navidad (PY)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  },
  {
    code: "US",
    name: "Estados Unidos",
    flag: "🇺🇸",
    color: "#818cf8",
    description: "Feriados federales principales de Estados Unidos.",
    events: [
      { id: "us-ano-nuevo", title: "New Year's Day (US)", kind: "Feriado", type: "fixed", month: 1, day: 1 },
      { id: "us-memorial", title: "Memorial Day (US)", kind: "Feriado", type: "nthWeekday", month: 5, weekday: 1, nth: -1 },
      { id: "us-independencia", title: "Independence Day (4 de Julio)", kind: "Fecha patria", type: "fixed", month: 7, day: 4 },
      { id: "us-thanksgiving", title: "Thanksgiving (Acción de Gracias)", kind: "Feriado", type: "nthWeekday", month: 11, weekday: 4, nth: 4 },
      { id: "us-navidad", title: "Christmas Day (US)", kind: "Feriado", type: "fixed", month: 12, day: 25 }
    ]
  }
];

export const COUNTRY_MAP = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));
