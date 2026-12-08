/**
 * Follow-up questions for each problem type, so the department gets what it needs to act.
 * The first question of a type is required; the rest are optional. Answers are stored and put in the
 * resident's email in English (for City staff); the form shows them in the resident's language.
 * No server imports: shared by the form and the server. es/ht are drafts pending City translator review.
 */
import type { ConcernCategory } from './concernCategories'
import type { Locale } from './strings'

export type Question = { key: string; options?: readonly string[] } // no options = short text answer

export const QUESTIONS: Record<ConcernCategory, readonly Question[]> = {
  pothole: [{ key: 'size', options: ['small', 'medium', 'large'] }, { key: 'where', options: ['travel_lane', 'crosswalk', 'parking_lane', 'shoulder'] }],
  streetlight: [{ key: 'problem', options: ['out', 'flickering', 'on_daytime', 'damaged_pole'] }, { key: 'pole' }],
  trash: [{ key: 'what', options: ['garbage', 'recycling', 'bulk', 'yard_waste'] }, { key: 'when', options: ['today', 'yesterday', 'earlier'] }],
  dumping: [{ key: 'what', options: ['furniture', 'mattress', 'tires', 'debris', 'bags', 'other'] }, { key: 'where', options: ['sidewalk', 'street', 'vacant_lot', 'park'] }],
  sidewalk: [{ key: 'problem', options: ['cracked', 'raised', 'missing', 'blocked', 'snow_ice'] }],
  tree: [{ key: 'problem', options: ['fallen', 'hanging_limb', 'dead', 'roots', 'blocking_sign'] }, { key: 'blocking', options: ['road', 'sidewalk', 'no'] }],
  property: [{ key: 'problem', options: ['overgrown', 'trash_yard', 'vacant_open', 'unsafe', 'graffiti'] }, { key: 'occupied', options: ['occupied', 'vacant', 'unsure'] }],
  construction: [{ key: 'what', options: ['building', 'demolition', 'roofing', 'fence_deck', 'other'] }, { key: 'when', options: ['now', 'recently', 'after_hours'] }],
  health: [{ key: 'problem', options: ['rodents', 'food_business', 'sanitation', 'standing_water'] }],
  animal: [{ key: 'kind', options: ['dog', 'cat', 'wildlife', 'dead'] }, { key: 'behavior', options: ['aggressive', 'injured', 'calm'] }],
  vehicle: [{ key: 'problem', options: ['abandoned', 'blocking_driveway', 'illegal_parking', 'no_plates'] }, { key: 'plate' }],
  noise: [{ key: 'source', options: ['music_party', 'construction', 'business', 'alarm', 'other'] }, { key: 'when', options: ['now', 'nights', 'days'] }],
  other: [],
}

type Labels = Record<string, string> // `${cat}.${key}` = question, `${cat}.${key}.${option}` = option

const en: Labels = {
  'pothole.size': 'How big is it?', 'pothole.size.small': 'Smaller than a dinner plate', 'pothole.size.medium': 'About the size of a tire', 'pothole.size.large': 'Bigger than a tire',
  'pothole.where': 'Where in the road?', 'pothole.where.travel_lane': 'In a travel lane', 'pothole.where.crosswalk': 'In a crosswalk', 'pothole.where.parking_lane': 'In the parking lane', 'pothole.where.shoulder': 'At the curb or shoulder',
  'streetlight.problem': 'What is wrong with the light?', 'streetlight.problem.out': 'It is out', 'streetlight.problem.flickering': 'It flickers or cycles on and off', 'streetlight.problem.on_daytime': 'It stays on during the day', 'streetlight.problem.damaged_pole': 'The pole is damaged or leaning',
  'streetlight.pole': 'Pole number (on a tag on the pole, if you can see it)',
  'trash.what': 'What was not picked up?', 'trash.what.garbage': 'Garbage', 'trash.what.recycling': 'Recycling', 'trash.what.bulk': 'Bulk items', 'trash.what.yard_waste': 'Yard waste or leaves',
  'trash.when': 'When was it missed?', 'trash.when.today': 'Today', 'trash.when.yesterday': 'Yesterday', 'trash.when.earlier': 'Earlier than yesterday',
  'dumping.what': 'What was dumped?', 'dumping.what.furniture': 'Furniture', 'dumping.what.mattress': 'Mattress', 'dumping.what.tires': 'Tires', 'dumping.what.debris': 'Construction debris', 'dumping.what.bags': 'Bags of trash', 'dumping.what.other': 'Something else',
  'dumping.where': 'Where is it?', 'dumping.where.sidewalk': 'On the sidewalk', 'dumping.where.street': 'In the street', 'dumping.where.vacant_lot': 'On a vacant lot', 'dumping.where.park': 'In a park',
  'sidewalk.problem': 'What is the problem?', 'sidewalk.problem.cracked': 'Cracked or broken', 'sidewalk.problem.raised': 'Raised or uneven (trip hazard)', 'sidewalk.problem.missing': 'Missing section', 'sidewalk.problem.blocked': 'Blocked', 'sidewalk.problem.snow_ice': 'Not cleared of snow or ice',
  'tree.problem': 'What is the problem?', 'tree.problem.fallen': 'Tree or large branch down', 'tree.problem.hanging_limb': 'Branch hanging or about to fall', 'tree.problem.dead': 'Tree looks dead', 'tree.problem.roots': 'Roots lifting the sidewalk', 'tree.problem.blocking_sign': 'Blocking a sign or light',
  'tree.blocking': 'Is it blocking the street or sidewalk?', 'tree.blocking.road': 'Blocking the street', 'tree.blocking.sidewalk': 'Blocking the sidewalk', 'tree.blocking.no': 'Not blocking',
  'property.problem': 'What is the problem?', 'property.problem.overgrown': 'Overgrown grass or weeds', 'property.problem.trash_yard': 'Trash or junk in the yard', 'property.problem.vacant_open': 'Vacant building left open', 'property.problem.unsafe': 'Building looks unsafe', 'property.problem.graffiti': 'Graffiti',
  'property.occupied': 'Does anyone live there?', 'property.occupied.occupied': 'Yes', 'property.occupied.vacant': 'No, it is vacant', 'property.occupied.unsure': 'Not sure',
  'construction.what': 'What kind of work?', 'construction.what.building': 'New building or addition', 'construction.what.demolition': 'Demolition', 'construction.what.roofing': 'Roofing or siding', 'construction.what.fence_deck': 'Fence, deck or driveway', 'construction.what.other': 'Something else',
  'construction.when': 'When is the work happening?', 'construction.when.now': 'Right now', 'construction.when.recently': 'In the last few days', 'construction.when.after_hours': 'At night or on weekends',
  'health.problem': 'What is the problem?', 'health.problem.rodents': 'Rats or mice', 'health.problem.food_business': 'A restaurant or food business', 'health.problem.sanitation': 'Garbage or sewage smell', 'health.problem.standing_water': 'Standing water or mosquitoes',
  'animal.kind': 'What kind of animal?', 'animal.kind.dog': 'Dog', 'animal.kind.cat': 'Cat', 'animal.kind.wildlife': 'Wildlife (raccoon, deer…)', 'animal.kind.dead': 'Dead animal',
  'animal.behavior': 'How is it acting?', 'animal.behavior.aggressive': 'Aggressive', 'animal.behavior.injured': 'Injured or sick', 'animal.behavior.calm': 'Loose but calm',
  'vehicle.problem': 'What is the problem?', 'vehicle.problem.abandoned': 'Looks abandoned', 'vehicle.problem.blocking_driveway': 'Blocking a driveway', 'vehicle.problem.illegal_parking': 'Parked illegally', 'vehicle.problem.no_plates': 'No license plates',
  'vehicle.plate': 'License plate and color/make (if you can see them)',
  'noise.source': 'What is making the noise?', 'noise.source.music_party': 'Music or a party', 'noise.source.construction': 'Construction', 'noise.source.business': 'A business', 'noise.source.alarm': 'A car or building alarm', 'noise.source.other': 'Something else',
  'noise.when': 'When does it happen?', 'noise.when.now': 'Right now', 'noise.when.nights': 'Regularly at night', 'noise.when.days': 'Regularly during the day',
}

const es: Labels = {
  'pothole.size': '¿Qué tan grande es?', 'pothole.size.small': 'Más pequeño que un plato', 'pothole.size.medium': 'Del tamaño de una llanta', 'pothole.size.large': 'Más grande que una llanta',
  'pothole.where': '¿En qué parte de la calle?', 'pothole.where.travel_lane': 'En un carril de circulación', 'pothole.where.crosswalk': 'En un cruce peatonal', 'pothole.where.parking_lane': 'En el carril de estacionamiento', 'pothole.where.shoulder': 'Junto a la acera',
  'streetlight.problem': '¿Qué le pasa a la farola?', 'streetlight.problem.out': 'Está apagada', 'streetlight.problem.flickering': 'Parpadea o se apaga y prende', 'streetlight.problem.on_daytime': 'Se queda prendida de día', 'streetlight.problem.damaged_pole': 'El poste está dañado o inclinado',
  'streetlight.pole': 'Número del poste (en una etiqueta del poste, si lo ve)',
  'trash.what': '¿Qué no se recogió?', 'trash.what.garbage': 'Basura', 'trash.what.recycling': 'Reciclaje', 'trash.what.bulk': 'Objetos grandes', 'trash.what.yard_waste': 'Restos de jardín u hojas',
  'trash.when': '¿Cuándo no se recogió?', 'trash.when.today': 'Hoy', 'trash.when.yesterday': 'Ayer', 'trash.when.earlier': 'Antes de ayer',
  'dumping.what': '¿Qué se tiró?', 'dumping.what.furniture': 'Muebles', 'dumping.what.mattress': 'Colchón', 'dumping.what.tires': 'Llantas', 'dumping.what.debris': 'Escombros de construcción', 'dumping.what.bags': 'Bolsas de basura', 'dumping.what.other': 'Otra cosa',
  'dumping.where': '¿Dónde está?', 'dumping.where.sidewalk': 'En la acera', 'dumping.where.street': 'En la calle', 'dumping.where.vacant_lot': 'En un lote baldío', 'dumping.where.park': 'En un parque',
  'sidewalk.problem': '¿Cuál es el problema?', 'sidewalk.problem.cracked': 'Agrietada o rota', 'sidewalk.problem.raised': 'Levantada o desnivelada (peligro de tropiezo)', 'sidewalk.problem.missing': 'Falta un tramo', 'sidewalk.problem.blocked': 'Bloqueada', 'sidewalk.problem.snow_ice': 'Sin limpiar de nieve o hielo',
  'tree.problem': '¿Cuál es el problema?', 'tree.problem.fallen': 'Árbol o rama grande caída', 'tree.problem.hanging_limb': 'Rama colgando o a punto de caer', 'tree.problem.dead': 'El árbol parece muerto', 'tree.problem.roots': 'Las raíces levantan la acera', 'tree.problem.blocking_sign': 'Tapa una señal o una luz',
  'tree.blocking': '¿Bloquea la calle o la acera?', 'tree.blocking.road': 'Bloquea la calle', 'tree.blocking.sidewalk': 'Bloquea la acera', 'tree.blocking.no': 'No bloquea',
  'property.problem': '¿Cuál es el problema?', 'property.problem.overgrown': 'Césped o maleza crecidos', 'property.problem.trash_yard': 'Basura o chatarra en el patio', 'property.problem.vacant_open': 'Edificio vacío abierto', 'property.problem.unsafe': 'El edificio parece inseguro', 'property.problem.graffiti': 'Grafiti',
  'property.occupied': '¿Vive alguien allí?', 'property.occupied.occupied': 'Sí', 'property.occupied.vacant': 'No, está vacío', 'property.occupied.unsure': 'No sé',
  'construction.what': '¿Qué tipo de obra?', 'construction.what.building': 'Edificio nuevo o ampliación', 'construction.what.demolition': 'Demolición', 'construction.what.roofing': 'Techo o revestimiento', 'construction.what.fence_deck': 'Cerca, terraza o entrada de autos', 'construction.what.other': 'Otra cosa',
  'construction.when': '¿Cuándo se hace la obra?', 'construction.when.now': 'Ahora mismo', 'construction.when.recently': 'En los últimos días', 'construction.when.after_hours': 'De noche o los fines de semana',
  'health.problem': '¿Cuál es el problema?', 'health.problem.rodents': 'Ratas o ratones', 'health.problem.food_business': 'Un restaurante o negocio de comida', 'health.problem.sanitation': 'Olor a basura o aguas negras', 'health.problem.standing_water': 'Agua estancada o mosquitos',
  'animal.kind': '¿Qué tipo de animal?', 'animal.kind.dog': 'Perro', 'animal.kind.cat': 'Gato', 'animal.kind.wildlife': 'Animal silvestre (mapache, venado…)', 'animal.kind.dead': 'Animal muerto',
  'animal.behavior': '¿Cómo se comporta?', 'animal.behavior.aggressive': 'Agresivo', 'animal.behavior.injured': 'Herido o enfermo', 'animal.behavior.calm': 'Suelto pero tranquilo',
  'vehicle.problem': '¿Cuál es el problema?', 'vehicle.problem.abandoned': 'Parece abandonado', 'vehicle.problem.blocking_driveway': 'Bloquea una entrada de autos', 'vehicle.problem.illegal_parking': 'Estacionado ilegalmente', 'vehicle.problem.no_plates': 'Sin placas',
  'vehicle.plate': 'Placa y color/marca (si los ve)',
  'noise.source': '¿Qué hace el ruido?', 'noise.source.music_party': 'Música o una fiesta', 'noise.source.construction': 'Construcción', 'noise.source.business': 'Un negocio', 'noise.source.alarm': 'Una alarma de auto o edificio', 'noise.source.other': 'Otra cosa',
  'noise.when': '¿Cuándo ocurre?', 'noise.when.now': 'Ahora mismo', 'noise.when.nights': 'Con frecuencia de noche', 'noise.when.days': 'Con frecuencia de día',
}

const ht: Labels = {
  'pothole.size': 'Ki gwosè li?', 'pothole.size.small': 'Pi piti pase yon asyèt', 'pothole.size.medium': 'Gwosè yon kawotchou', 'pothole.size.large': 'Pi gwo pase yon kawotchou',
  'pothole.where': 'Ki kote nan lari a?', 'pothole.where.travel_lane': 'Nan yon liy machin yo pase', 'pothole.where.crosswalk': 'Nan yon pasaj pyeton', 'pothole.where.parking_lane': 'Nan liy pakin lan', 'pothole.where.shoulder': 'Bò twotwa a',
  'streetlight.problem': 'Kisa ki pa bon ak limyè a?', 'streetlight.problem.out': 'Li etenn', 'streetlight.problem.flickering': 'Li tranble oswa li limen-etenn', 'streetlight.problem.on_daytime': 'Li rete limen lajounen', 'streetlight.problem.damaged_pole': 'Poto a domaje oswa li panche',
  'streetlight.pole': 'Nimewo poto a (sou yon etikèt sou poto a, si ou wè l)',
  'trash.what': 'Kisa yo pa ranmase?', 'trash.what.garbage': 'Fatra', 'trash.what.recycling': 'Resiklaj', 'trash.what.bulk': 'Gwo bagay', 'trash.what.yard_waste': 'Fatra lakou oswa fèy',
  'trash.when': 'Ki lè yo pa t ranmase l?', 'trash.when.today': 'Jodi a', 'trash.when.yesterday': 'Yè', 'trash.when.earlier': 'Anvan yè',
  'dumping.what': 'Kisa yo jete?', 'dumping.what.furniture': 'Mèb', 'dumping.what.mattress': 'Matla', 'dumping.what.tires': 'Kawotchou', 'dumping.what.debris': 'Debri konstriksyon', 'dumping.what.bags': 'Sache fatra', 'dumping.what.other': 'Lòt bagay',
  'dumping.where': 'Ki kote li ye?', 'dumping.where.sidewalk': 'Sou twotwa a', 'dumping.where.street': 'Nan lari a', 'dumping.where.vacant_lot': 'Sou yon tèren vid', 'dumping.where.park': 'Nan yon pak',
  'sidewalk.problem': 'Ki pwoblèm nan?', 'sidewalk.problem.cracked': 'Fann oswa kase', 'sidewalk.problem.raised': 'Leve oswa pa plat (moun ka bite)', 'sidewalk.problem.missing': 'Gen yon moso ki manke', 'sidewalk.problem.blocked': 'Bloke', 'sidewalk.problem.snow_ice': 'Yo pa retire nèj oswa glas',
  'tree.problem': 'Ki pwoblèm nan?', 'tree.problem.fallen': 'Pyebwa oswa gwo branch tonbe', 'tree.problem.hanging_limb': 'Branch ki pann oswa prèt pou tonbe', 'tree.problem.dead': 'Pyebwa a sanble li mouri', 'tree.problem.roots': 'Rasin yo ap leve twotwa a', 'tree.problem.blocking_sign': 'Li kache yon pankat oswa yon limyè',
  'tree.blocking': 'Èske li bloke lari a oswa twotwa a?', 'tree.blocking.road': 'Li bloke lari a', 'tree.blocking.sidewalk': 'Li bloke twotwa a', 'tree.blocking.no': 'Li pa bloke anyen',
  'property.problem': 'Ki pwoblèm nan?', 'property.problem.overgrown': 'Zèb oswa raje twò wo', 'property.problem.trash_yard': 'Fatra oswa vye bagay nan lakou a', 'property.problem.vacant_open': 'Bilding vid ki rete louvri', 'property.problem.unsafe': 'Bilding nan sanble danjere', 'property.problem.graffiti': 'Grafiti',
  'property.occupied': 'Èske gen moun ki rete la?', 'property.occupied.occupied': 'Wi', 'property.occupied.vacant': 'Non, li vid', 'property.occupied.unsure': 'Mwen pa konnen',
  'construction.what': 'Ki kalite travay?', 'construction.what.building': 'Nouvo bilding oswa agrandisman', 'construction.what.demolition': 'Demolisyon', 'construction.what.roofing': 'Do kay oswa revètman', 'construction.what.fence_deck': 'Lantouraj, galri oswa antre machin', 'construction.what.other': 'Lòt bagay',
  'construction.when': 'Ki lè travay la ap fèt?', 'construction.when.now': 'Kounye a', 'construction.when.recently': 'Nan dènye jou yo', 'construction.when.after_hours': 'Lannwit oswa nan wikenn',
  'health.problem': 'Ki pwoblèm nan?', 'health.problem.rodents': 'Rat oswa sourit', 'health.problem.food_business': 'Yon restoran oswa biznis manje', 'health.problem.sanitation': 'Sant fatra oswa twalèt', 'health.problem.standing_water': 'Dlo ki kanpe oswa moustik',
  'animal.kind': 'Ki kalite bèt?', 'animal.kind.dog': 'Chen', 'animal.kind.cat': 'Chat', 'animal.kind.wildlife': 'Bèt sovaj (raton, sèf…)', 'animal.kind.dead': 'Bèt mouri',
  'animal.behavior': 'Kijan li aji?', 'animal.behavior.aggressive': 'Li agresif', 'animal.behavior.injured': 'Li blese oswa malad', 'animal.behavior.calm': 'Li lage men li kalm',
  'vehicle.problem': 'Ki pwoblèm nan?', 'vehicle.problem.abandoned': 'Li sanble abandone', 'vehicle.problem.blocking_driveway': 'Li bloke yon antre machin', 'vehicle.problem.illegal_parking': 'Li pake ilegalman', 'vehicle.problem.no_plates': 'Li pa gen plak',
  'vehicle.plate': 'Plak la ak koulè/mak machin nan (si ou wè yo)',
  'noise.source': 'Kisa k ap fè bri a?', 'noise.source.music_party': 'Mizik oswa yon fèt', 'noise.source.construction': 'Konstriksyon', 'noise.source.business': 'Yon biznis', 'noise.source.alarm': 'Yon alam machin oswa bilding', 'noise.source.other': 'Lòt bagay',
  'noise.when': 'Ki lè sa rive?', 'noise.when.now': 'Kounye a', 'noise.when.nights': 'Souvan lannwit', 'noise.when.days': 'Souvan lajounen',
}

export const QUESTION_LABELS: Record<Locale, Labels> = { en, es, ht }

/** Form field name for a follow-up answer. */
export const answerField = (key: string) => `d_${key}`

/**
 * Checks the follow-up answers for a category. Returns English "Question: answer" lines for the
 * email and the request, or the first missing/invalid field.
 */
export function readAnswers(category: ConcernCategory, raw: Record<string, unknown>):
  { ok: true; lines: { question: string; answer: string }[] } | { ok: false; field: string } {
  const lines: { question: string; answer: string }[] = []
  for (const [i, q] of QUESTIONS[category].entries()) {
    const v = String(raw[answerField(q.key)] ?? '').trim().slice(0, 200)
    if (!v) { if (i === 0) return { ok: false, field: answerField(q.key) }; continue }
    if (q.options && !q.options.includes(v)) return { ok: false, field: answerField(q.key) }
    lines.push({ question: en[`${category}.${q.key}`], answer: q.options ? en[`${category}.${q.key}.${v}`] : v })
  }
  return { ok: true, lines }
}

/**
 * "Help me choose": what the problem is about, then "is it closer to this or this?" between the
 * problem types that are easy to confuse. Ends on one type, which the resident confirms.
 */
export const TRIAGE: readonly { key: string; options: readonly ConcernCategory[] }[] = [
  { key: 'street', options: ['pothole', 'streetlight'] },
  { key: 'sidewalk_tree', options: ['sidewalk', 'tree'] },
  { key: 'trash', options: ['trash', 'dumping'] },
  { key: 'property', options: ['property', 'construction', 'health'] },
  { key: 'animals', options: ['animal', 'health'] },
  { key: 'vehicle_noise', options: ['vehicle', 'noise'] },
  { key: 'other', options: ['other'] },
]

/**
 * Answers that suggest a different problem type: the form asks the resident
 * "Is your issue closer to <current> or <this>?" before going on.
 */
export const CLOSER: Readonly<Record<string, ConcernCategory>> = {
  'trash.what.bulk': 'dumping',
  'dumping.where.vacant_lot': 'property',
  'property.problem.trash_yard': 'dumping',
  'tree.problem.roots': 'sidewalk',
  'noise.source.construction': 'construction',
  'construction.when.after_hours': 'noise',
  'health.problem.sanitation': 'property',
  'property.problem.unsafe': 'construction',
}

/** Staff-entered code citation (City Services → Code references), matched on a type or a specific answer. */
export type CodeReference = { match: string; citation: string; url?: string | null }

/** All values a code reference can match on, with English labels (for the admin select). */
export const CODE_MATCH_OPTIONS = (Object.keys(QUESTIONS) as ConcernCategory[]).flatMap((cat) => [
  { value: cat, label: `${cat} (any)` },
  ...QUESTIONS[cat].filter((q) => q.options).flatMap((q) => q.options!.map((o) => ({ value: `${cat}.${q.key}.${o}`, label: `${cat}: ${en[`${cat}.${q.key}.${o}`]}` }))),
])

/** The most specific reference for a report: one matching an answer first, else the problem type. */
export function codeReferenceFor(refs: readonly CodeReference[] | null | undefined, category: string, answers: Record<string, string>): CodeReference | null {
  const list = (refs ?? []).filter((r) => r.match && r.citation)
  for (const q of QUESTIONS[category as ConcernCategory] ?? []) {
    const hit = list.find((r) => r.match === `${category}.${q.key}.${answers[answerField(q.key)] ?? ''}`)
    if (hit) return hit
  }
  return list.find((r) => r.match === category) ?? null
}
