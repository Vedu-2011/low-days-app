// Spanish for lib/i18n/actions.ts (the "do it for me" tools, the first-screen claim and the install / offline bits).
// MACHINE-WRITTEN, not yet read by a native speaker or a nurse. Same keys, same function shapes as `act`;
// ct1 110 changed remind.help, google, none, eventTitle, sampleTitle, alarm, helpers.weekOf, helpers.none and added remind.platinum, questions.careDaysLow: ct3 to review.
// tests/es/unit/actions.test.ts fails if a key is missing or extra. Voice: "usted", like the rest of /es.
import type { act } from "./actions";

/** `act` with every string widened to string, so a Spanish line can differ from the English one. */
type Widen<T> = T extends string ? string
  : T extends (...args: infer A) => string ? (...args: A) => string
  : { readonly [K in keyof T]: Widen<T[K]> };

export const actEs: Widen<typeof act> = {
  title: "Yo me encargo del trabajo",
  lede: "Tres cosas que puede hacer con un toque. Nada sale de su teléfono hasta que usted oprima enviar.",
  remind: {
    title: "Poner mis recordatorios",
    help: "Pone sus días de defensas bajas en el calendario de su teléfono, con lo que puede hacer y la línea de la fiebre.",
    button: "Agregar a mi calendario",
    done: (n: number) => (n === 1 ? "Listo. Se guardó 1 recordatorio en sus descargas. Ábralo para agregarlo a su calendario." : `Listo. Se guardaron ${n} recordatorios en sus descargas. Abra el archivo para agregarlos a su calendario.`),
    google: "¿Usa Google Calendar? Agréguelos uno por uno:",
    googleLink: (range: string) => `Google Calendar: ${range}`,
    none: "No hay días de defensas bajas marcados para las fechas de quimio que escribió, así que no tengo recordatorios que hacer. Eso no es una promesa: una infección grave puede pasar cualquier día.",
    privacy: "El archivo se hace en este teléfono. Ningún servidor ve sus fechas. (Los enlaces de Google Calendar van a Google cuando los oprime.)",
    eventTitle: "Low Days: días de defensas bajas",
    sampleTitle: "EJEMPLO Low Days: días de defensas bajas",
    marked: (range: string) => `Marcado en su plan: ${range}.`,
    ask: "Pregunte a su equipo de atención cuáles son sus propios días bajos.",
    platinum: "Con sus medicamentos, las defensas pueden estar más bajas después de estos días. Pregunte a su equipo de atención cuáles son sus días.",
    notAdvice: "Low Days no es consejo médico.",
    alarm: "Los días de defensas bajas empiezan mañana.",
    fileName: "low-days-recordatorios.ics",
  },
  helpers: {
    title: "Pedir ayuda a mis ayudantes",
    help: "Mensajes listos para enviar sobre el mercado, los traslados y “por favor no venga si está enfermo(a)”. Cámbielos y luego envíelos.",
    button: "Escribir mis mensajes",
    pageTitle: "Pedir ayuda a mis ayudantes",
    lede: "Elija un mensaje, cambie las palabras que quiera y luego envíelo. Su teléfono abre sus mensajes. Esta página no envía nada.",
    weekOf: (range: string) => `Días de defensas bajas: ${range}`,
    groceries: "Mercado",
    rides: "Un traslado",
    stayAway: "Por favor no venga si está enfermo(a)",
    send: "Enviar como mensaje de texto",
    copy: "Copiar el texto",
    copied: "Texto copiado.",
    pressToCopy: "Mantenga oprimido el texto para copiarlo.",
    editLabel: (what: string) => `Mensaje para: ${what}. Puede cambiarlo.`,
    none: "No hay días de defensas bajas marcados para las fechas de quimio que escribió, así que todavía no hay mensajes que escribir. Eso no es una promesa: una infección grave puede pasar cualquier día.",
    back: "Volver a mi plan",
    note: "Estos mensajes no llevan nombre, código postal ni números de virus. Solo los días que usted decida enviar.",
    groceriesBody: (range: string) => `¡Hola! Estoy en quimioterapia y me cuido más ${range}. ¿Me puedes ayudar con el mercado o a recoger algo en la farmacia esa semana? Dejar las bolsas en la puerta está perfecto. ¡Gracias!`,
    ridesBody: (range: string) => `¡Hola! Estoy en quimioterapia y me cuido más ${range}. ¿Me puedes llevar a una cita o a hacer una diligencia esa semana? Si no puedes, solo avísame. ¡Gracias!`,
    stayAwayBody: (range: string) => `¡Hola! Estoy en quimioterapia y me cuido más ${range}. Por favor no vengas a verme esa semana si estás enfermo(a), aunque sea un resfriado leve o tos. Una llamada o un mensaje está muy bien. ¡Gracias por entender!`,
  },
  questions: {
    title: "Preguntas para mi equipo de atención",
    help: "Una lista corta hecha con su plan, para llevar a su próxima cita o llamada. Solo preguntas.",
    button: "Hacer mi lista",
    pageTitle: "Preguntas para mi equipo de atención",
    lede: "Lleve esto a su próxima cita o llamada. Son preguntas para hacer, no consejos.",
    copy: "Copiar la lista",
    copied: "Lista copiada.",
    pressToCopy: "Mantenga oprimida la lista para copiarla.",
    back: "Volver a mi plan",
    heading: "Preguntas para mi equipo de atención",
    note: "Hecha con mi plan en Low Days. Low Days no es consejo médico.",
    lowDays: "¿Cuántos días después de cada quimio están más bajas mis defensas? La página usa los días habituales, de 7 a 12. ¿Me puede decir cuáles son mis propios días?",
    lowDaysHave: (from: number, to: number) => `Usé los días que me dieron: del día ${from} al día ${to}. ¿Siguen siendo correctos para mis medicamentos y mi dosis?`,
    platinum: (drug: string) => `Mi quimio puede incluir ${drug}. Con ese medicamento las defensas pueden estar más bajas después del día 12. ¿Cuáles son mis días?`,
    platinumGeneric: "Mi quimio puede incluir cisplatino o carboplatino. Con esos medicamentos las defensas pueden estar más bajas después del día 12. ¿Cuáles son mis días?",
    cold: "¿Mi quimio incluye oxaliplatino? ¿Me aplica el cuidado con el frío?",
    coldYes: "Mi quimio tiene oxaliplatino. ¿Qué debo hacer con el frío y cuándo debo llamarlos por hormigueo o dolor?",
    careDays: (range: string) => `Mi plan marca ${range} como días de cuidado extra porque la gripe, el COVID o el VSR están altos cerca de mí. ¿Quiere que haga algo distinto esos días?`,
    careDaysLow: (range: string) => `Mi plan marca ${range} como mis días de defensas bajas. ¿Quiere que haga algo distinto esos días?`,
    ownVax: "¿Qué vacunas debo ponerme (gripe, COVID, VSR) y cuándo es el mejor momento según mis días de quimio?",
    householdVax: "¿Qué vacunas deben ponerse las personas que viven conmigo?",
    override: "Si su consejo es distinto de mi plan, ¿cuál debo seguir?",
    fever: "¿A qué número llamo si tengo fiebre, de día o de noche? ¿A dónde voy si no puedo comunicarme con ustedes?",
  },
  manifest: {
    name: "Low Days",
    shortcutStart: "Hacer mi plan",
    shortcutSample: "Ver el plan de ejemplo de Sam",
  },
  samplePill: "Plan de EJEMPLO, paciente inventado",
  hero: {
    about: "Cerca de",
    line: "fechas de inicio de quimio del invierno pasado pusieron los días habituales de defensas bajas en una semana de nivel Alto o Muy alto de gripe, COVID o VSR.",
    where: "Fechas de inicio modeladas, no pacientes reales. Días de defensas bajas tomados como los días 7 a 12. Condado promedio de EE. UU. con un sitio de prueba de agua de alcantarillado, de nov. de 2025 a feb. de 2026. Es un aviso, no una predicción.",
    hospital: (stays: string) => `${stays} hospitalizaciones en EE. UU. en 2012 fueron por pocas células que combaten infecciones (neutropenia) o fiebre relacionadas con el cáncer. Fuente: Tai et al., J Oncol Pract 2017.`,
    more: "Cómo obtuve este número",
  },
  install: {
    offlineTitle: "No tiene internet",
    offlineLede: "Ahora no hay internet. Su último plan se guardó en este teléfono, así que todavía puede abrirlo.",
    openPlan: "Abrir mi último plan",
    noPlan: "Todavía no hay un plan guardado en este teléfono. Conéctese a internet y haga uno.",
    start: "Hacer mi plan",
    clear: "Quitar mi plan guardado de este teléfono",
    cleared: "Listo. Se quitó su plan guardado de este teléfono. Si vuelve a abrir su plan, este teléfono lo guarda de nuevo.",
    saved: "Guardado en este teléfono para que abra sin internet.",
    description: "Sepa qué días debe cuidarse más durante la quimio.",
  },
};

/** The big number on the first screen, in Spanish ("6 de cada 10"). The English one is `${whole} in 10` (lib/data/claim.ts). */
export const claimWordsEs = (whole: number): string => `${whole} de cada 10`;
