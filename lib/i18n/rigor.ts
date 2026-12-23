// The "how sturdy is this?" parts of /research and /method, in English and Spanish, side by side so the two never drift apart.
// The Spanish is MACHINE-WRITTEN with AI help and NOT read by a native speaker (the pages show xEs.reviewNote).
// Every number is a token, never typed: {n:id} = one number, {r:id} = its range (lo–hi), {w:id} = "54% (48–61%)".
// tests/data/rigor.test.ts checks that every id exists, both languages use the same ids, and no digit is typed by hand.

export type WindowId = "default" | "wide" | "narrow" | "folfox" | "ac" | "cisplatin-pemetrexed" | "carboplatin-single";
export const WINDOW_IDS: readonly WindowId[] = ["default", "wide", "narrow", "folfox", "ac", "cisplatin-pemetrexed", "carboplatin-single"];

export interface RigorText {
  windows: Record<WindowId, string>;
  /** "days 7 to 12" / "day 21" */
  days: string; to: string; day: string;
  states: string; counties: string;
  not: { title: string; items: ReadonlyArray<{ b: string; t: string }> };
  cover: { headline: string; ceiling: string; validation: string; viruses: string; standIn: string; replication: string; lag: string; hosp: string };
  sens: {
    title: string; intro: string; quirk: string; read: string; platinum: string; draws: string;
    colWindow: string; colSat: string; colSatCt: string; colWk: string; colWkCt: string; caption: string; chartLabel: string; chartCaption: string; full: string;
  };
  held: {
    title: string; intro: string; cdc: string; verdict: string; cover: string;
    label: string; caption: string; colPlaces: string; colOld: string; colOldCt: string; colNew: string; colNewCt: string; colDiff: string; both: string; points: string;
  };
}

const en: RigorText = {
  windows: {
    default: "The app’s usual range",
    wide: "Wider range",
    narrow: "One day later start",
    folfox: "FOLFOX (fluorouracil label)",
    ac: "AC (doxorubicin label)",
    "cisplatin-pemetrexed": "Cisplatin with pemetrexed (later)",
    "carboplatin-single": "Carboplatin alone, middle day (later)",
  },
  days: "days", to: "to", day: "day",
  states: "States and territories", counties: "Counties with a site",
  not: {
    title: "What this does NOT show",
    items: [
      { b: "What happened to patients.", t: "I had no patient records. This can’t say who got sick, who had a fever, or whether Low Days helps anyone." },
      { b: "Your own chance of getting sick.", t: "The numbers are about areas and weeks. Taking a number about an area and reading it as one person’s risk is a mistake (its name is the ecological fallacy)." },
      { b: "Real chemo dates.", t: "Every start date is made up, on a fixed list of days. Real doses move, and real low-count days are found with a blood test, not a calendar." },
      { b: "That an unmarked day is a promise.", t: "Serious infections can happen on any day. A temperature of {n:m.fever}°F (38°C) or higher means call your care team now, day or night." },
      { b: "Everyone.", t: "{n:cov.nosite.any} of people live in a county with no sewer site in the data, and some other counties had too few weeks of readings to count. The county numbers say nothing about people in either group." },
      { b: "Next winter, or a reason to change chemo.", t: "It is a look back, not a forecast. Treatment dates are for you and your care team." },
    ],
  },
  cover: {
    headline: "Who these numbers cover: {n:sens.n.2025-26.state} states and territories, and {n:sens.n.2025-26.county} counties where {n:sens.people.2025-26} of people live. For {n:sens.default.2025-26.state.sat.ct} of start dates in the average state, and {n:sens.default.2025-26.county.sat.ct} in the average county, I can’t tell: no high week was seen, but a reading was missing.",
    ceiling: "I count “can’t tell” as not a hit. If every one of them had been a hit, the two numbers would be {n:sens.ceiling.state} and {n:sens.ceiling.county}.",
    validation: "What this table covers: the counties counted hold {n:sens.people.2025-26} of people. With one infusion, the can’t-tell share is {n:sens.default.2025-26.state.sat.ct} for states and {n:sens.default.2025-26.county.sat.ct} for counties. For a course of four infusions it is {n:cyc.2025-26.state.q14x4.ct} (every two weeks) or {n:cyc.2025-26.state.q21x4.ct} (every three weeks) for states, and {n:cyc.2025-26.county.q14x4.ct} or {n:cyc.2025-26.county.q21x4.ct} for counties. These shares count every place the same.",
    viruses: "What this covers: only places with readings for that virus. I did not work out the can’t-tell share for one virus at a time.",
    standIn: "What this test covers: {n:fb.state.counties} of {n:cov.counties.all} counties, where {n:fb.state.people} of people live. {n:fb.state.ungraded} of the readings could not be tested, because the state had too few other counties. The test can’t say anything about counties with no site, which are the ones that need the stand-in.",
    replication: "Counties in the table hold {n:sens.people.2023-24}, {n:sens.people.2024-25} and {n:sens.people.2025-26} of people, oldest winter first.",
    lag: "What this covers: {n:lag.COVID.states} states for COVID, {n:lag.FluA.states} for flu A and {n:lag.RSV.states} for RSV. The rest had too few patients in hospital, or too few weeks with both numbers, to test.",
    hosp: "What this covers: {n:hosp.COVID.states} states for COVID, {n:hosp.FluA.states} for flu A and {n:hosp.RSV.states} for RSV.",
  },
  sens: {
    title: "Does the answer depend on the days I picked?",
    intro: "Some. The app marks days {n:win.default.lo} to {n:win.default.hi} by default. Here is the same replay of winter 2025–26 with a wider range, a later start, and the days on four drug labels. I also ran it with a dose on every weekday, because most people do not get chemo on a Saturday.",
    quirk: "Read the weekday column to compare ranges. A CDC week ends on Saturday. With Saturday doses, days {n:win.default.lo} to {n:win.default.hi} and days {n:win.wide.lo} to {n:win.wide.hi} touch the very same two CDC weeks, so they give the same answer. Starting on day {n:win.narrow.lo} drops one of those weeks, so the number falls. That is the calendar, not the medicine.",
    read: "With weekday doses, the average state goes from {n:sens.range.state.wk.lo} to {n:sens.range.state.wk.hi} across all seven ranges, and the average county from {n:sens.range.county.wk.lo} to {n:sens.range.county.wk.hi}. The lowest is the one-day range, which can only touch one week. The calendar shows up here too: with weekday doses, days {n:win.default.lo} to {n:win.default.hi} and days {n:win.narrow.lo} to {n:win.narrow.hi} always touch the same weeks, so those two match. That does not prove the first day makes no difference to a person.",
    platinum: "Platinum drugs often have later low days, so the app’s usual days may be wrong for them. Yours may be later: ask your care team.",
    draws: "The ranges here come from {n:sens.boot.n} resamples of states. The headline used {n:m.boot.n}, so an end of a range can differ by one point.",
    colWindow: "Low-count days used",
    colSat: "Saturday doses (main method)",
    colSatCt: "Can’t tell, Saturdays",
    colWk: "Weekday doses",
    colWkCt: "Can’t tell, weekdays",
    caption: "Share of start dates with a hit, winter 2025–26 (95% interval in brackets), with the share I can’t tell next to it",
    chartLabel: "Share of start dates with a hit, by low-count range, weekday doses, in the average state",
    chartCaption: "Seven ranges of low-count days, with weekday doses, in the average state. The thin dark bar is the 95% interval. The can’t-tell share is {r:sens.ct.state.wk}.",
    full: "See every range for states and counties",
  },
  held: {
    title: "Does it hold in winters I had not looked at?",
    intro: "I wrote the rule while looking at winter 2025–26. After that I downloaded winters 2023–24 and 2024–25, both at once, and ran the same rule on each. I changed nothing: same days, same CDC cutoffs, same Saturdays from November to February.",
    cdc: "These winters are held out from my choices, not from CDC’s. CDC re-set its cutoffs in August 2026 with about the last two years of data, which include winter 2024–25, and it rescores old weeks.",
    verdict: "The size did not hold in either one. In the same places, winter 2024–25 came out {n:held.2024-25.state.diff} points higher for states (95% interval {r:held.2024-25.state.diff}) and {n:held.2024-25.county.diff} points higher for counties ({r:held.2024-25.county.diff}). Winter 2023–24 was further off: {n:held.2023-24.state.diff} points higher for states ({r:held.2023-24.state.diff}) and {n:held.2023-24.county.diff} for counties ({r:held.2023-24.county.diff}). Meeting a high-virus week was common in all three winters, but how common depends on the winter. So I would not use any of these numbers for another year.",
    cover: "Each row uses only places counted in both winters, so the 2025–26 numbers can differ a little from the headline. The counties compared hold {n:held.2023-24.county.people} of people for 2023–24 and {n:held.2024-25.county.people} for 2024–25. Differences are worked out before rounding.",
    label: "The same rule in two older winters, next to the winter it was written on",
    caption: "Share of start dates with a hit (95% interval in brackets), one dose, days {n:win.default.lo} to {n:win.default.hi}, same places in both winters",
    colPlaces: "Older winter and places",
    colOld: "Older winter",
    colOldCt: "Can’t tell, older winter",
    colNew: "2025–26, the winter I wrote it on",
    colNewCt: "Can’t tell, 2025–26",
    colDiff: "Difference",
    both: "in both winters",
    points: "points",
  },
};

const es: RigorText = {
  windows: {
    default: "Los días habituales de la app",
    wide: "Más días",
    narrow: "Empieza un día después",
    folfox: "FOLFOX (etiqueta del fluorouracilo)",
    ac: "AC (etiqueta de la doxorrubicina)",
    "cisplatin-pemetrexed": "Cisplatino con pemetrexed (más tarde)",
    "carboplatin-single": "Carboplatino solo, día del medio (más tarde)",
  },
  days: "días", to: "a", day: "día",
  states: "Estados y territorios", counties: "Condados con sitio de aguas residuales",
  not: {
    title: "Lo que esto NO muestra",
    items: [
      { b: "Lo que les pasó a los pacientes.", t: "No tuve datos de pacientes. Esto no puede decir quién se enfermó, quién tuvo fiebre, ni si Low Days ayuda a alguien." },
      { b: "Su propia posibilidad de enfermarse.", t: "Los números son de zonas y semanas. Leer un número de una zona como el riesgo de una persona es un error (se llama falacia ecológica)." },
      { b: "Fechas reales de quimio.", t: "Todas las fechas de inicio son inventadas, en una lista fija de días. Las dosis reales se mueven, y los días reales de defensas bajas se encuentran con un análisis de sangre, no con un calendario." },
      { b: "Que un día sin marca sea una promesa.", t: "Las infecciones graves pueden pasar cualquier día. Si tiene {n:m.fever}°F (38°C) o más, llame a su equipo de atención ahora, de día o de noche." },
      { b: "A todas las personas.", t: "El {n:cov.nosite.any} de las personas vive en un condado sin sitio de aguas residuales en los datos, y otros condados tenían muy pocas semanas de lecturas para contarlos. Los números de condados no dicen nada de las personas de ninguno de los dos grupos." },
      { b: "El próximo invierno, ni una razón para cambiar la quimio.", t: "Es una mirada al pasado, no un pronóstico. Las fechas del tratamiento las deciden usted y su equipo de atención." },
    ],
  },
  cover: {
    headline: "A quién cubren estos números: {n:sens.n.2025-26.state} estados y territorios, y {n:sens.n.2025-26.county} condados donde vive el {n:sens.people.2025-26} de las personas. En el {n:sens.default.2025-26.state.sat.ct} de las fechas de inicio en el estado promedio, y en el {n:sens.default.2025-26.county.sat.ct} en el condado promedio, no se puede saber: no se vio una semana alta, pero faltaba una lectura.",
    ceiling: "Cuento “no se puede saber” como si no hubiera coincidencia. Si todas hubieran coincidido, los dos números serían {n:sens.ceiling.state} y {n:sens.ceiling.county}.",
    validation: "Lo que cubre esta tabla: en los condados contados vive el {n:sens.people.2025-26} de las personas. Con una infusión, la parte que no se puede saber es el {n:sens.default.2025-26.state.sat.ct} en los estados y el {n:sens.default.2025-26.county.sat.ct} en los condados. Con cuatro infusiones seguidas es el {n:cyc.2025-26.state.q14x4.ct} (cada dos semanas) o el {n:cyc.2025-26.state.q21x4.ct} (cada tres semanas) en los estados, y el {n:cyc.2025-26.county.q14x4.ct} o el {n:cyc.2025-26.county.q21x4.ct} en los condados. Aquí todos los lugares cuentan igual.",
    viruses: "Lo que cubre: solo lugares con lecturas de ese virus. No calculé la parte que no se puede saber para cada virus por separado.",
    standIn: "Lo que cubre esta prueba: {n:fb.state.counties} de {n:cov.counties.all} condados, donde vive el {n:fb.state.people} de las personas. El {n:fb.state.ungraded} de las lecturas no se pudo probar, porque el estado tenía muy pocos otros condados. La prueba no puede decir nada de los condados sin sitio, que son los que necesitan el sustituto.",
    replication: "En los condados de la tabla vive el {n:sens.people.2023-24}, el {n:sens.people.2024-25} y el {n:sens.people.2025-26} de las personas, del invierno más antiguo al más nuevo.",
    lag: "Lo que cubre: {n:lag.COVID.states} estados para el COVID, {n:lag.FluA.states} para la gripe A y {n:lag.RSV.states} para el VSR. Los demás tenían muy pocos pacientes en el hospital, o muy pocas semanas con los dos números, para probarlos.",
    hosp: "Lo que cubre: {n:hosp.COVID.states} estados para el COVID, {n:hosp.FluA.states} para la gripe A y {n:hosp.RSV.states} para el VSR.",
  },
  sens: {
    title: "¿Cambia la respuesta según los días que elegí?",
    intro: "En parte. La app marca los días {n:win.default.lo} a {n:win.default.hi}, si no se cambia nada. Aquí está la misma prueba del invierno 2025–26 con más días, con un inicio más tarde y con los días de cuatro etiquetas de medicamentos. También la hice con una dosis en cada día de lunes a viernes, porque la mayoría de las personas no recibe quimio un sábado.",
    quirk: "Para comparar, lea la columna de lunes a viernes. La semana del CDC termina el sábado. Con dosis en sábado, los días {n:win.default.lo} a {n:win.default.hi} y los días {n:win.wide.lo} a {n:win.wide.hi} tocan las mismas dos semanas del CDC, así que dan la misma respuesta. Empezar el día {n:win.narrow.lo} deja fuera una de esas semanas, y el número baja. Eso es el calendario, no la medicina.",
    read: "Con dosis de lunes a viernes, el estado promedio va del {n:sens.range.state.wk.lo} al {n:sens.range.state.wk.hi} en las siete opciones, y el condado promedio del {n:sens.range.county.wk.lo} al {n:sens.range.county.wk.hi}. La más baja es la de un solo día, que solo puede tocar una semana. Aquí también influye el calendario: con dosis de lunes a viernes, los días {n:win.default.lo} a {n:win.default.hi} y los días {n:win.narrow.lo} a {n:win.narrow.hi} siempre tocan las mismas semanas, así que esos dos resultados son iguales. Eso no prueba que el primer día no importe para una persona.",
    platinum: "Con los medicamentos de platino, los días bajos suelen llegar más tarde, así que los días habituales de la app pueden no servir. Los suyos pueden ser más tarde: pregunte a su equipo de atención.",
    draws: "Los rangos de esta parte vienen de {n:sens.boot.n} remuestreos de estados. El número principal usó {n:m.boot.n}, así que un extremo puede cambiar en un punto.",
    colWindow: "Días de defensas bajas usados",
    colSat: "Dosis en sábado (método principal)",
    colSatCt: "No se puede saber, sábados",
    colWk: "Dosis de lunes a viernes",
    colWkCt: "No se puede saber, lunes a viernes",
    caption: "Porcentaje de fechas de inicio con coincidencia, invierno 2025–26 (intervalo del 95% entre paréntesis), y al lado la parte que no se puede saber",
    chartLabel: "Porcentaje de fechas de inicio con coincidencia, según los días usados, dosis de lunes a viernes, en el estado promedio",
    chartCaption: "Siete opciones de días de defensas bajas, con dosis de lunes a viernes, en el estado promedio. La barra oscura delgada es el intervalo del 95%. La parte que no se puede saber es {r:sens.ct.state.wk}.",
    full: "Ver todas las opciones para estados y condados",
  },
  held: {
    title: "¿Se mantiene en inviernos que yo no había mirado?",
    intro: "Escribí la regla mirando el invierno 2025–26. Después bajé los datos de los inviernos 2023–24 y 2024–25, los dos a la vez, y usé la misma regla en cada uno. No cambié nada: los mismos días, los mismos cortes del CDC y los mismos sábados de noviembre a febrero.",
    cdc: "Estos inviernos quedaron fuera de mis decisiones, no de las del CDC. El CDC volvió a fijar sus cortes en agosto de 2026 con datos de más o menos los últimos dos años, que incluyen el invierno 2024–25, y vuelve a calcular las semanas viejas.",
    verdict: "El tamaño no se mantuvo en ninguno de los dos. En los mismos lugares, el invierno 2024–25 salió {n:held.2024-25.state.diff} puntos más alto en los estados (intervalo del 95%: {r:held.2024-25.state.diff}) y {n:held.2024-25.county.diff} puntos más alto en los condados ({r:held.2024-25.county.diff}). El invierno 2023–24 quedó aún más lejos: {n:held.2023-24.state.diff} puntos más alto en los estados ({r:held.2023-24.state.diff}) y {n:held.2023-24.county.diff} en los condados ({r:held.2023-24.county.diff}). Coincidir con una semana de mucho virus fue común en los tres inviernos, pero qué tan común es depende del invierno. Por eso no usaría ninguno de estos números para otro año.",
    cover: "Cada fila usa solo lugares contados en los dos inviernos, así que los números de 2025–26 pueden ser un poco distintos del número principal. En los condados comparados vive el {n:held.2023-24.county.people} de las personas para 2023–24 y el {n:held.2024-25.county.people} para 2024–25. Las diferencias se calculan antes de redondear.",
    label: "La misma regla en dos inviernos más antiguos, junto al invierno en que se escribió",
    caption: "Porcentaje de fechas de inicio con coincidencia (intervalo del 95% entre paréntesis), una dosis, días {n:win.default.lo} a {n:win.default.hi}, los mismos lugares en los dos inviernos",
    colPlaces: "Invierno más antiguo y lugares",
    colOld: "Invierno más antiguo",
    colOldCt: "No se puede saber, invierno más antiguo",
    colNew: "2025–26, el invierno en que la escribí",
    colNewCt: "No se puede saber, 2025–26",
    colDiff: "Diferencia",
    both: "en los dos inviernos",
    points: "puntos",
  },
};

export const rigor = { en, es } as const;
