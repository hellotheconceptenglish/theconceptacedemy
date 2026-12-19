export const SITE = {
  name: 'THE CONCEPT',
  subtitle: 'English Language & Literature Academy',
  competitiveBrand: 'THE CONCEPT – COMPETITIVE EDGE',
  motto: 'Maintaining Legacy. Delivering Success.',
  location: 'Medinipur, West Bengal',
  address: 'Station Road, Near Midnapore College Gate, Medinipur, West Bengal 721101',
  phoneDisplay: '+91 97339 51297',
  whatsappNumber: '919733951297',
  email: 'info@theconceptmedinipur.in',
  hours: 'Monday – Sunday: 7:00 AM – 8:30 PM (Sunday Mock Tests: 9:00 AM)',
  sessionLabel: 'Academic Session 2026–27',
};

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildCourseWhatsAppUrl({ title, board, level, feeLabel, student }) {
  const lines = [
    `Hello Sir/Ma'am, I would like to purchase full access to the following course at THE CONCEPT:`,
    ``,
    `Course: ${title}`,
    board ? `Board/Category: ${board}` : null,
    level ? `Level: ${level}` : null,
    feeLabel ? `Listed Fee: ${feeLabel}` : null,
    student?.name ? `Student Name: ${student.name}` : null,
    student?.email ? `Student Email (for portal access): ${student.email}` : null,
    ``,
    `Please guide me on the manual payment & access activation process.`,
  ].filter((l) => l !== null);
  return buildWhatsAppUrl(lines.join('\n'));
}

export const COURSE_BOARDS = [
  'ICSE',
  'ISC',
  'CBSE',
  'West Bengal Board',
  'Specialised Grammar',
  'Exercise-Based Learning',
  'Competitive Edge',
];

/**
 * The 10 structured academic programmes requested by the client,
 * organised cleanly by board and level.
 */
export const ACADEMIC_PROGRAMMES = [
  {
    id: 1,
    board: 'ICSE',
    level: 'Classes VI–VIII',
    title: 'ICSE Foundation English',
    focus: 'Core Grammar, Reading Comprehension & Guided Writing',
    description:
      'Builds conceptual grounding in sentence structure, vocabulary building, tense discipline, and clear paragraph composition early in secondary school.',
    schedule: '2 classes / week • Bi-weekly worksheets',
  },
  {
    id: 2,
    board: 'ICSE',
    level: 'Classes IX–X',
    title: 'ICSE Board Mastery — Language & Literature',
    focus: 'Transformation, Composition, Drama & Prose Analysis',
    description:
      'Intensive board preparation covering Paper 1 (functional grammar, essays, letters, precis) and Paper 2 (contextual literature answers with quoted textual support).',
    schedule: '3 classes / week • Weekly mock drills',
  },
  {
    id: 3,
    board: 'ISC',
    level: 'Classes XI–XII',
    title: 'ISC English Language Excellence',
    focus: 'Argumentative Writing, Directed Writing & Grammar Precision',
    description:
      'Trains senior secondary learners in logical persuasion, proposal & report writing, unseen critical comprehension, and error-free syntax.',
    schedule: '2 classes / week • Evaluated writing labs',
  },
  {
    id: 4,
    board: 'ISC',
    level: 'Classes XI–XII',
    title: 'ISC English Literature Intensive',
    focus: 'Shakespearean Drama, Modern Prose & Poetry Critique',
    description:
      'Analytical exploration of dramatic motifs, character psychology, poetic devices, and structured 10-mark evaluative responses aligned with ISC rubrics.',
    schedule: '2 classes / week • Textual mock exams',
  },
  {
    id: 5,
    board: 'CBSE',
    level: 'Classes IX–X',
    title: 'CBSE Secondary English (Language & Literature)',
    focus: 'Competency-Based Reading, Grammar & NCERT Texts',
    description:
      'Systematic alignment with CBSE analytical paragraphs, formal correspondence, integrated grammar editing, and inference-based literature answers.',
    schedule: '2 classes / week • NCERT worksheet bank',
  },
  {
    id: 6,
    board: 'CBSE',
    level: 'Classes XI–XII',
    title: 'CBSE Senior Core English',
    focus: 'Notice/Report Writing, Reading Fluency & Literary Interpretation',
    description:
      'Focused board preparation combining crisp creative writing formats, unseen passage accuracy, and character-driven responses across Flamingo & Vistas.',
    schedule: '2 classes / week • Pre-board mock series',
  },
  {
    id: 7,
    board: 'West Bengal Board',
    level: 'Classes IX–X (Madhyamik)',
    title: 'WBBSE Madhyamik English Programme',
    focus: 'Bliss Texts, Writing Skills & Essential Grammar',
    description:
      'Clear bilingual conceptual support where needed, with disciplined practice in seen/unseen comprehension, process writing, letters, and board pattern tests.',
    schedule: '3 classes / week • Monthly progress reports',
  },
  {
    id: 8,
    board: 'West Bengal Board',
    level: 'Classes XI–XII (HS)',
    title: 'WBCHSE Higher Secondary English',
    focus: 'Prose, Poetry, Drama & Precis/Editorial Writing',
    description:
      'Structured classroom lectures and model answer booklets targeting both MCQ accuracy and polished descriptive writing for Higher Secondary exams.',
    schedule: '2 classes / week • Full-syllabus mock tests',
  },
  {
    id: 9,
    board: 'Specialised Grammar',
    level: 'Open Level (All Boards)',
    title: 'Comprehensive English Grammar & Composition',
    focus: 'Tenses, Prepositions, Voice, Narration & Synthesis',
    description:
      'Standalone mastery course designed to eliminate recurring grammatical mistakes and cultivate confident academic and formal written expression.',
    schedule: '2 classes / week • Rulebook PDFs & drills',
  },
  {
    id: 10,
    board: 'Competitive Edge',
    level: 'Graduates & Aspirants',
    title: 'THE CONCEPT – COMPETITIVE EDGE',
    focus: 'SSC, WBCS, Banking, Railways & Defence English',
    description:
      'High-yield competitive English preparation covering error spotting, cloze tests, para-jumbles, vocabulary roots, comprehension, and timed mock analysis.',
    schedule: '3 classes / week • Weekly Sunday mock tests',
  },
];

export const COMPETITIVE_EXAMS = [
  { name: 'SSC (CGL / CHSL / MTS)', detail: 'Error detection, idioms, cloze tests, active–passive & direct–indirect.' },
  { name: 'WBCS (Prelims & Mains)', detail: 'Objective English, précis, editorial essay & formal letter writing.' },
  { name: 'Banking (IBPS / SBI PO & Clerk)', detail: 'Reading comprehension speed, para-jumbles, fillers & inference MCQs.' },
  { name: 'Railways & State PSC', detail: 'Core grammar rules, synonyms/antonyms & one-word substitutions.' },
  { name: 'Defence (NDA / CDS)', detail: 'Spotting errors, ordering of sentences, comprehension & usage.' },
  { name: 'Descriptive Writing Special', detail: 'Structured analytical essays, reports & precision translation drills.' },
];

export const PRACTICE_MCQS = [
  {
    id: 'q1',
    topic: 'Subject–Verb Concord',
    question: 'Neither the principal nor the teachers _____ present at the rehearsal yesterday.',
    options: ['was', 'were', 'has been', 'is'],
    answerIndex: 1,
    explanation: 'With "neither...nor", the verb agrees with the nearest subject ("the teachers" — plural).',
  },
  {
    id: 'q2',
    topic: 'Correlative Conjunctions',
    question: 'Hardly had the examination begun _____ the bell rang for the first interval.',
    options: ['than', 'then', 'when', 'so'],
    answerIndex: 2,
    explanation: '"Hardly / Scarcely" is always paired with "when", never "than".',
  },
  {
    id: 'q3',
    topic: 'Fixed Prepositions',
    question: 'He decided to abstain _____ all distractions during the final month of preparation.',
    options: ['of', 'with', 'from', 'by'],
    answerIndex: 2,
    explanation: 'The correct fixed collocation is "abstain from" something.',
  },
  {
    id: 'q4',
    topic: 'Vocabulary in Context',
    question: 'Choose the closest synonym of "LUCID":',
    options: ['obscure', 'clear', 'harsh', 'brief'],
    answerIndex: 1,
    explanation: 'From the Latin root "luc-" (light), "lucid" means expressed clearly and easy to understand.',
  },
];

export const ACHIEVEMENT_HIGHLIGHTS = [
  {
    year: '2026',
    title: 'Consistent 90%+ Board Distinctions',
    detail: 'Students across ICSE, ISC, CBSE, and West Bengal Board achieving top-band scores in English Language and Literature.',
  },
  {
    year: '2025',
    title: 'Medinipur Academic Excellence Mentions',
    detail: 'Multiple academy learners ranked among school toppers in ISC Literature and Madhyamik English.',
  },
  {
    year: '2024',
    title: 'Competitive Edge Selections',
    detail: 'Dedicated mock-test practice helped aspirants clear English qualifying cut-offs in SSC, WBCS, and Banking exams.',
  },
];

export const ACADEMY_STATS = [
  { value: '10', label: 'Structured Programmes', sub: 'ICSE • ISC • CBSE • WB Board' },
  { value: '4', label: 'Major Boards Covered', sub: 'Classes VI–XII & Graduates' },
  { value: '52+', label: 'Sunday Mock Tests / Yr', sub: 'With Answer Keys & Rankings' },
  { value: '1:1', label: 'Direct Mentor Support', sub: 'Small Focused Batches' },
];

export const STUDENT_TESTIMONIALS = [
  {
    name: 'Riya Sen',
    meta: 'ISC Class XII • Literature & Language',
    quote:
      'Learning the Claim-Evidence-Analysis method completely transformed how I write 10-mark drama answers. Every mock test feedback note showed me exactly where to improve.',
    badge: '47 / 50 Mock Topper',
  },
  {
    name: 'Arjun Mukherjee',
    meta: 'ICSE Class X • English Mastery',
    quote:
      'I used to lose marks in prepositions and transformation of sentences. The weekly drills and grammar workbooks built real clarity instead of rote memorisation.',
    badge: '95% Board Target Batch',
  },
  {
    name: 'Debolina Ghosh',
    meta: 'WBCS & SSC Aspirant • Competitive Edge',
    quote:
      'Root-word vocabulary sheets and timed Sunday mock tests gave me the confidence to attempt error spotting and cloze passages quickly without second-guessing.',
    badge: 'Competitive Edge Wing',
  },
];

export const BOARD_SHOWCASE = [
  {
    board: 'ICSE',
    range: 'Classes VI–X',
    tagline: 'Precision grammar, composition & textual drama mastery.',
    accent: 'from-[#16243E] to-[#243B64]',
  },
  {
    board: 'ISC',
    range: 'Classes XI–XII',
    tagline: 'Critical essays, Shakespeare & high-scoring evaluative writing.',
    accent: 'from-[#6D2634] to-[#4A1722]',
  },
  {
    board: 'CBSE',
    range: 'Classes IX–XII',
    tagline: 'Competency reading, analytical paragraphs & NCERT depth.',
    accent: 'from-[#1A5643] to-[#0F392C]',
  },
  {
    board: 'West Bengal Board',
    range: 'Madhyamik & HS',
    tagline: 'Clear conceptual guidance, writing formats & mock series.',
    accent: 'from-[#85601B] to-[#5E4312]',
  },
];

export const TICKER_ITEMS = [
  'Admissions Open • Academic Session 2026–27',
  'Limited Seats in ICSE, ISC, CBSE & WB Board Batches',
  'Every Sunday 9:00 AM — Weekly Mock Tests & Published Marks',
  'New: THE CONCEPT – COMPETITIVE EDGE (SSC • WBCS • Banking • Defence)',
  'Preview First 2–3 Pages of Any Study PDF Free • Unlock via WhatsApp',
  'Small Batches • Personal Copy Evaluation • Medinipur Centre',
];
