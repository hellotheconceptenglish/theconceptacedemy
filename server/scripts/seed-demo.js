import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { connectDB } from '../config/db.js';
import { User } from '../models/model.user.js';
import { Announcement } from '../models/model.announcement.js';
import { Course } from '../models/model.course.js';
import { StudyMaterial } from '../models/model.studyMaterial.js';
import { Enrollment } from '../models/model.enrollment.js';
import { MaterialEnrollment } from '../models/model.materialEnrollment.js';
import { Test } from '../models/model.test.js';
import { OnlineTest } from '../models/model.onlineTest.js';
import { TestSubmission } from '../models/model.testSubmission.js';
import { Attendance } from '../models/model.attendance.js';
import { COURSES_DIR, MATERIALS_DIR, TESTS_DIR } from '../utils/util.pdf.js';
import { isGDriveConfigured, persistUploadedPdf } from '../utils/util.storage.js';
import { parseFeeNumber } from '../utils/util.validators.js';

const CRIMSON = rgb(0.314, 0.035, 0.055); // #50090E
const GOLD = rgb(0.714, 0.541, 0.243); // #B68A3E
const SLATE = rgb(0.28, 0.32, 0.38);
const LINE = rgb(0.89, 0.84, 0.77);

function pdfSafe(text) {
  return String(text || '')
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '|')
    .replace(/\u00D7/g, 'x')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

async function generateAndStorePdf({ bucket, localName, originalName, title, subtitle, badge, pages }) {
  const dir =
    bucket === 'tests' ? TESTS_DIR : bucket === 'materials' ? MATERIALS_DIR : COURSES_DIR;
  fs.mkdirSync(dir, { recursive: true });

  const doc = await PDFDocument.create();
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const sans = await doc.embedFont(StandardFonts.Helvetica);

  const width = 595.28;
  const height = 841.89;

  for (let i = 0; i < pages.length; i++) {
    const page = doc.addPage([width, height]);
    const item = pages[i];

    let y = height - 72;
    if (i === 0) {
      page.drawRectangle({ x: 0, y: height - 138, width, height: 138, color: CRIMSON });
      page.drawRectangle({ x: 0, y: height - 142, width, height: 4, color: GOLD });

      page.drawText(pdfSafe('THE CONCEPT'), {
        x: 50,
        y: height - 58,
        size: 26,
        font: serifBold,
        color: rgb(1, 1, 1),
      });
      page.drawText(pdfSafe('ENGLISH LANGUAGE & LITERATURE ACADEMY  |  MEDINIPUR'), {
        x: 50,
        y: height - 80,
        size: 9,
        font: sansBold,
        color: rgb(0.95, 0.87, 0.67),
      });
      page.drawText(pdfSafe(badge.toUpperCase()), {
        x: 50,
        y: height - 114,
        size: 9.5,
        font: sansBold,
        color: rgb(0.92, 0.88, 0.84),
      });

      page.drawText(pdfSafe(title), {
        x: 50,
        y: height - 196,
        size: 20,
        font: serifBold,
        color: CRIMSON,
        maxWidth: width - 100,
      });
      page.drawText(pdfSafe(subtitle), {
        x: 50,
        y: height - 236,
        size: 11.5,
        font: serif,
        color: SLATE,
        maxWidth: width - 100,
      });
      page.drawRectangle({ x: 50, y: height - 258, width: width - 100, height: 1, color: LINE });
      y = height - 294;
    } else {
      page.drawRectangle({ x: 0, y: height - 48, width, height: 48, color: CRIMSON });
      page.drawRectangle({ x: 0, y: height - 51, width, height: 3, color: GOLD });
      page.drawText(pdfSafe(title), {
        x: 50,
        y: height - 30,
        size: 10,
        font: sansBold,
        color: rgb(1, 1, 1),
      });
      y = height - 92;
    }

    page.drawText(pdfSafe(item.heading), {
      x: 50,
      y,
      size: 14,
      font: serifBold,
      color: CRIMSON,
      maxWidth: width - 100,
    });
    y -= 30;

    for (const para of item.paragraphs) {
      page.drawText(pdfSafe(para), {
        x: 50,
        y,
        size: 11.5,
        font: serif,
        color: rgb(0.18, 0.16, 0.16),
        maxWidth: width - 100,
        lineHeight: 17.5,
      });
      const approxLines = Math.max(2, Math.ceil(para.length / 82));
      y -= approxLines * 17.5 + 18;
    }

    page.drawRectangle({ x: 50, y: 52, width: width - 100, height: 0.75, color: LINE });
    page.drawText(pdfSafe('THE CONCEPT Academy  |  Demo Study Edition'), {
      x: 50,
      y: 35,
      size: 8.5,
      font: sans,
      color: SLATE,
    });
    page.drawText(pdfSafe(`Page ${i + 1} of ${pages.length}`), {
      x: width - 115,
      y: 35,
      size: 8.5,
      font: sansBold,
      color: CRIMSON,
    });
  }

  const bytes = await doc.save();
  const outPath = path.join(dir, localName);
  fs.writeFileSync(outPath, bytes);

  const storedRef = await persistUploadedPdf({
    bucket,
    localFilename: localName,
    originalName,
  });

  return { storedRef, sizeBytes: bytes.length, totalPages: pages.length };
}

function isoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

async function seedDemo() {
  await connectDB();
  console.log(
    `[SEED DEMO] Connected. Storage backend: ${
      isGDriveConfigured() ? 'Google Drive (PRIVATE)' : 'Local disk'
    }`
  );

  // 1. Find existing admin (do NOT overwrite existing admin credentials!)
  let admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    const adminId = (process.env.ADMIN_ID || process.env.ADMIN_EMAIL || 'admin')
      .trim()
      .toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'ConceptAdmin@2026';
    admin = await User.create({
      name: process.env.ADMIN_NAME || 'Principal Administrator',
      email: adminId,
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: 'admin',
      isEmailVerified: true,
    });
    console.log(`[SEED DEMO] Created fallback admin ID: ${adminId}`);
  } else {
    console.log(`[SEED DEMO] Keeping existing admin account: ${admin.email}`);
  }

  // 2. Demo Students (password for all demo students: Student@123)
  const studentPasswordHash = await bcrypt.hash('Student@123', 10);
  const demoStudentDefs = [
    { name: 'Riya Sen', email: 'riya.sen@example.com', phone: '9830011201', board: 'ICSE', studentClass: 'Class X' },
    { name: 'Arjun Mukherjee', email: 'arjun.mukherjee@example.com', phone: '9830011202', board: 'ISC', studentClass: 'Class XI' },
    { name: 'Debolina Ghosh', email: 'debolina.ghosh@example.com', phone: '9830011203', board: 'CBSE', studentClass: 'Class XII' },
    { name: 'Soumik Chatterjee', email: 'soumik.chatterjee@example.com', phone: '9830011204', board: 'ICSE', studentClass: 'Class IX' },
    { name: 'Ananya Roy', email: 'ananya.roy@example.com', phone: '9830011205', board: 'ISC', studentClass: 'Class XII' },
    { name: 'Rohan Das', email: 'rohan.das@example.com', phone: '9830011206', board: 'West Bengal Board', studentClass: 'Class X' },
    { name: 'Megha Paul', email: 'megha.paul@example.com', phone: '9830011207', board: 'CBSE', studentClass: 'Class XI' },
    { name: 'Kabir Bose', email: 'kabir.bose@example.com', phone: '9830011208', board: 'Competitive Edge', studentClass: 'Graduate' },
  ];

  const studentsByEmail = new Map();
  let newStudents = 0;
  for (const s of demoStudentDefs) {
    let user = await User.findOne({ email: s.email });
    if (!user) {
      user = await User.create({
        ...s,
        passwordHash: studentPasswordHash,
        role: 'student',
        isEmailVerified: true,
        lastLoginAt: new Date(Date.now() - Math.floor(Math.random() * 5) * 86400_000),
      });
      newStudents++;
    }
    studentsByEmail.set(s.email, user);
  }
  console.log(`[SEED DEMO] Students ready (${newStudents} created, ${demoStudentDefs.length - newStudents} existing).`);

  // 3. Announcements
  const announcementDefs = [
    {
      title: 'Admissions Open for Academic Session 2026–27 (ICSE, ISC, CBSE & WB Board)',
      category: 'Admission',
      pinned: true,
      dateLabel: 'Session 2026–27',
      content:
        'New batches for Classes VI–XII and Competitive Edge English are open at our Medinipur centre. Contact us on WhatsApp (+91 97339 51297) for batch timings and manual enrollment.',
    },
    {
      title: 'Sunday Weekly Online Timed Test — Prepositions & Concord',
      category: 'Schedule',
      pinned: true,
      dateLabel: 'Every Sunday, 9:00 AM',
      content:
        'Registered students can attempt live timed tests directly from their Student Dashboard under Online Timed Tests. Questions unlock automatically at the scheduled start time.',
    },
    {
      title: 'ISC & CBSE Class XII Analytical Writing Workshop',
      category: 'Exam Update',
      pinned: false,
      dateLabel: 'This Saturday',
      content:
        'Special classroom clinic covering argumentative essays, directed writing, unseen passages, and integrated textual quotation analysis for board candidates.',
    },
    {
      title: 'Winter Break Schedule & Extra Revision Clinics',
      category: 'Holiday',
      pinned: false,
      dateLabel: '25 Dec – 2 Jan',
      content:
        'Regular classes pause for Christmas & New Year break. Optional doubt-clearing sessions will be notified right here and on WhatsApp.',
    },
    {
      title: 'New Solved Prepositions & Cheat Sheet Study Materials Added',
      category: 'Notice',
      pinned: false,
      dateLabel: 'New Release',
      content:
        'Explore both free quick-reference sheets and paid deep-practice packs inside the Courses & Study Materials page.',
    },
  ];

  let newAnns = 0;
  for (const a of announcementDefs) {
    const exists = await Announcement.findOne({ title: a.title }).lean();
    if (!exists) {
      await Announcement.create({ ...a, createdBy: admin._id });
      newAnns++;
    }
  }
  console.log(`[SEED DEMO] Announcements ready (${newAnns} created).`);

  // 4. Courses (with real stored PDFs)
  const courseDefs = [
    {
      title: 'ISC English Literature — Analytical Essay & Drama Companion',
      board: 'ISC',
      level: 'Classes XI–XII',
      feeLabel: '₹499',
      previewPages: 3,
      localName: 'demo-isc-literature.pdf',
      originalName: 'ISC_Literature_Analytical_Companion.pdf',
      description:
        'Structured study companion covering dramatic structure, character psychology, thematic essays, and high-scoring textual answers for ISC candidates.',
      pages: [
        { heading: 'Chapter 1: Foundations of Literary Analysis', paragraphs: ['Effective literature answers move decisively beyond plot summary. Examiners reward precise textual reference, thematic awareness, and ordered argument.', 'Every response follows the Claim - Evidence - Analysis method: crisp interpretive claim, short embedded quote, and focused analytical commentary.'] },
        { heading: 'Chapter 2: Tracking Dramatic Tension & Motifs', paragraphs: ['Follow recurring motifs such as storm, silence, mercy, ambition, and illusion across acts. Observe shifts between elevated verse and sharp prose.', 'Practice Drill: Underline three action verbs in a soliloquy that convey inner hesitation and explain how meter amplifies the mood.'] },
        { heading: 'Chapter 3: Structuring a 10-Mark Evaluative Essay', paragraphs: ['Opening paragraph (3-4 sentences): Define the central dramatic tension without copying the prompt word for word.', 'End of free preview pages. Enrolled students unlock Chapters 4-6 including complete model essays and examiner tips.'] },
        { heading: 'Chapter 4: Model Essay — Authority & Redemption', paragraphs: ['Full Edition: Complete annotated essay showing disciplined paragraph transitions and balanced textual evidence.', 'Compare outward command against moral vulnerability using scene-by-scene contrast.'] },
        { heading: 'Chapter 5: Quotation Bank & Contextual Integration', paragraphs: ['Full Edition: Short high-impact quotations grouped by theme (power, loyalty, deceit, reconciliation) with ready-to-adapt framing stems.'] },
        { heading: 'Chapter 6: Examiner Checklist & Time Budgeting', paragraphs: ['Full Edition: 45-minute essay allocation guide, common analytical pitfalls, and final revision checklist.'] },
      ],
    },
    {
      title: 'ICSE English Grammar & Transformation Workbook',
      board: 'ICSE',
      level: 'Classes IX–X',
      feeLabel: '₹349',
      previewPages: 2,
      localName: 'demo-icse-grammar.pdf',
      originalName: 'ICSE_Grammar_Transformation_Workbook.pdf',
      description:
        'Comprehensive grammar workbook with solved drills on prepositions, tenses, synthesis of sentences, and board-pattern transformations.',
      pages: [
        { heading: 'Unit 1: Fixed Prepositions & Phrasal Verbs', paragraphs: ['Accuracy in prepositions separates average papers from distinction scripts. Group verbs by dependent preposition rather than memorizing isolated lines.', 'Examples: abstain from, comply with, proficient in, susceptible to, congratulate on.'] },
        { heading: 'Unit 2: Conjunctions & Inversion Structures', paragraphs: ['Watch subject-verb inversion carefully in "Hardly had...when", "No sooner had...than", and "Not only...but also".', 'End of free preview pages. Full workbook unlocks 120 solved transformation exercises and board papers.'] },
        { heading: 'Unit 3: Active & Passive Voice Nuances', paragraphs: ['Full Edition: Handling imperative sentences, modal verbs, double objects, and interrogative passive forms with zero tense drift.'] },
        { heading: 'Unit 4: Direct & Indirect Speech Conversion', paragraphs: ['Full Edition: Tense backshifting exceptions for universal truths, time-expression mapping, and exclamatory reporting verbs.'] },
        { heading: 'Unit 5: Synthesis Without Using And / But / So', paragraphs: ['Full Edition: Using participles, infinitives, nominative absolutes, and adverbial clauses to join pairs crisply.'] },
      ],
    },
    {
      title: 'CBSE & Competitive Writing Mastery Pack',
      board: 'CBSE',
      level: 'Classes XI–XII',
      feeLabel: '₹399',
      previewPages: 2,
      localName: 'demo-cbse-writing.pdf',
      originalName: 'CBSE_Competitive_Writing_Mastery.pdf',
      description:
        'Step-by-step templates for analytical paragraphs, formal letters, reports, articles, and unseen inference passages.',
      pages: [
        { heading: 'Module 1: Formal Letter & Editorial Precision', paragraphs: ['Strong letters lead with purpose inside the very first two sentences. Eliminate redundant clichés and maintain courteous, decisive register.'] },
        { heading: 'Module 2: Article & Report Architecture', paragraphs: ['Pair a sharp headline with a single-line thesis hook, three cohesive body sections, and an actionable closing recommendation.', 'End of free preview pages. Full edition unlocks 15 model articles, reports, and data-interpretation paragraphs.'] },
        { heading: 'Module 3: Unseen Passage Inference Skills', paragraphs: ['Full Edition: Distinguishing stated facts from implied tone, author stance, and vocabulary-in-context distractors.'] },
        { heading: 'Module 4: Precis & Note-Making Frameworks', paragraphs: ['Full Edition: Abbreviation conventions, indentation rules, and compressing 400-word prose cleanly under 50 words.'] },
      ],
    },
  ];

  const coursesByTitle = new Map();
  let newCourses = 0;
  for (const def of courseDefs) {
    let course = await Course.findOne({ title: def.title });
    if (!course) {
      const { storedRef, sizeBytes, totalPages } = await generateAndStorePdf({
        bucket: 'courses',
        localName: def.localName,
        originalName: def.originalName,
        title: def.title,
        subtitle: `${def.board} | ${def.level} | Listed Fee: ${def.feeLabel}`,
        badge: 'Course Book Edition',
        pages: def.pages,
      });
      course = await Course.create({
        title: def.title,
        board: def.board,
        level: def.level,
        description: def.description,
        feeLabel: def.feeLabel,
        previewPages: def.previewPages,
        totalPages,
        pdfFilename: storedRef,
        originalFilename: def.originalName,
        fileSizeBytes: sizeBytes,
        isPublished: true,
        createdBy: admin._id,
      });
      newCourses++;
    }
    coursesByTitle.set(def.title, course);
  }
  console.log(`[SEED DEMO] Courses ready (${newCourses} created).`);

  // 5. Study Materials (linked + standalone, free + paid)
  const iscCourse = coursesByTitle.get('ISC English Literature — Analytical Essay & Drama Companion');
  const icseCourse = coursesByTitle.get('ICSE English Grammar & Transformation Workbook');

  const materialDefs = [
    {
      title: 'ISC Drama Quotation Bank & Key Themes',
      board: 'ISC',
      level: 'Classes XI–XII',
      isFree: false,
      feeLabel: '₹199',
      previewPages: 2,
      linkedToCourse: true,
      courseId: iscCourse?._id || null,
      localName: 'demo-mat-isc-quotes.pdf',
      originalName: 'ISC_Drama_Quotation_Bank.pdf',
      description: 'Annotated high-scoring quotes organized by theme, speaker tone, and exam prompt type.',
      pages: [
        { heading: 'Theme 1: Ambition & Conscience', paragraphs: ['Curated textual phrases paired with concise one-line analytical commentary for quick last-minute revision.'] },
        { heading: 'Theme 2: Loyalty & Betrayal', paragraphs: ['Compare contrasting speeches showing how betrayal fractures dramatic alliances.', 'End of preview. Full PDF unlocks Themes 3-6 and exam practice prompts.'] },
        { heading: 'Theme 3: Appearance vs. Reality', paragraphs: ['Full Edition: Detailed quote pairing matrix across major dramatic turning points.'] },
        { heading: 'Theme 4: Justice, Mercy & Redemption', paragraphs: ['Full Edition: Closing arguments and evaluator rubric pointers for 10-mark answers.'] },
      ],
    },
    {
      title: 'ICSE Transformation Quick Cheat Sheet',
      board: 'ICSE',
      level: 'Classes IX–X',
      isFree: true,
      feeLabel: '',
      previewPages: 2,
      linkedToCourse: true,
      courseId: icseCourse?._id || null,
      localName: 'demo-mat-icse-cheatsheet.pdf',
      originalName: 'ICSE_Transformation_Cheat_Sheet.pdf',
      description: 'Free 2-page revision card covering the 12 most tested sentence transformation formulas.',
      pages: [
        { heading: 'Top 6 Transformation Rules', paragraphs: ['1. Too...to -> So...that + cannot/could not.', '2. Hardly had + S + V3...when + S + V2.', '3. No sooner had + S + V3...than + S + V2.'] },
        { heading: 'Rules 7–12: Voice & Narration', paragraphs: ['Always preserve aspect (continuous/perfect) when switching active to passive. Verify pronoun shifts in indirect speech.'] },
      ],
    },
    {
      title: 'Fixed Prepositions — 200 Solved Practice Items',
      board: 'Specialised Grammar',
      level: 'All Classes',
      isFree: false,
      feeLabel: '₹149',
      previewPages: 1,
      linkedToCourse: false,
      courseId: null,
      localName: 'demo-mat-prepositions.pdf',
      originalName: 'Fixed_Prepositions_200_Solved.pdf',
      description: 'Standalone practice pack featuring 200 exam-frequent preposition blanks with full answer explanations.',
      pages: [
        { heading: 'Set A: Items 1–25 (Preview)', paragraphs: ['1. He abstained ___ spicy food. (from)', '2. She is proficient ___ analytical writing. (in)', '3. They complied ___ the academy rules. (with)'] },
        { heading: 'Set B: Items 26–100 (Full Edition)', paragraphs: ['Full Edition: Extended drills covering phrasal verbs with break, bring, call, put, and take.'] },
        { heading: 'Set C: Items 101–200 & Solutions', paragraphs: ['Full Edition: Complete annotated answer key with usage notes on commonly confused pairs.'] },
      ],
    },
    {
      title: 'Academic Essay Connectors & Transition Guide',
      board: 'Exercise-Based Learning',
      level: 'Classes VIII–XII',
      isFree: true,
      feeLabel: '',
      previewPages: 2,
      linkedToCourse: false,
      courseId: null,
      localName: 'demo-mat-connectors.pdf',
      originalName: 'Academic_Essay_Connectors.pdf',
      description: 'Free standalone guide to cohesive transition phrases for contrast, emphasis, cause, and conclusion.',
      pages: [
        { heading: 'Contrast & Concession Transitions', paragraphs: ['Replace repeated "but" with: nonetheless, conversely, whereas, albeit, notwithstanding.'] },
        { heading: 'Cause, Evidence & Conclusion', paragraphs: ['Use: consequently, thereby, notably, in light of, ultimately, on balance.'] },
      ],
    },
  ];

  const materialsByTitle = new Map();
  let newMats = 0;
  for (const def of materialDefs) {
    let mat = await StudyMaterial.findOne({ title: def.title });
    if (!mat) {
      const { storedRef, sizeBytes, totalPages } = await generateAndStorePdf({
        bucket: 'materials',
        localName: def.localName,
        originalName: def.originalName,
        title: def.title,
        subtitle: `${def.board} | ${def.isFree ? 'Free Edition' : `Paid Edition (${def.feeLabel})`}`,
        badge: def.linkedToCourse ? 'Course-Linked Material' : 'Standalone Study Material',
        pages: def.pages,
      });
      mat = await StudyMaterial.create({
        title: def.title,
        board: def.board,
        level: def.level,
        description: def.description,
        isFree: def.isFree,
        feeLabel: def.feeLabel,
        previewPages: def.previewPages,
        totalPages,
        pdfFilename: storedRef,
        originalFilename: def.originalName,
        fileSizeBytes: sizeBytes,
        linkedToCourse: def.linkedToCourse,
        courseId: def.courseId,
        isPublished: true,
        createdBy: admin._id,
      });
      newMats++;
    }
    materialsByTitle.set(def.title, mat);
  }
  console.log(`[SEED DEMO] Study materials ready (${newMats} created).`);

  // 6. Course & Material Enrollments (with realistic custom prices for revenue testing!)
  const icseGrammar = coursesByTitle.get('ICSE English Grammar & Transformation Workbook');
  const cbseWriting = coursesByTitle.get('CBSE & Competitive Writing Mastery Pack');
  const iscQuotes = materialsByTitle.get('ISC Drama Quotation Bank & Key Themes');
  const prepPack = materialsByTitle.get('Fixed Prepositions — 200 Solved Practice Items');

  const enrollmentSeeds = [
    { email: 'riya.sen@example.com', course: icseGrammar, amountPaid: 300, note: 'Cash discount at centre' },
    { email: 'riya.sen@example.com', course: iscCourse, amountPaid: 400, note: 'Bundle discount' },
    { email: 'arjun.mukherjee@example.com', course: iscCourse, amountPaid: null, note: 'Full cash payment' },
    { email: 'debolina.ghosh@example.com', course: cbseWriting, amountPaid: 350, note: 'UPI received' },
    { email: 'soumik.chatterjee@example.com', course: icseGrammar, amountPaid: null, note: 'Paid at desk' },
    { email: 'ananya.roy@example.com', course: iscCourse, amountPaid: 450, note: 'Sibling concession' },
    { email: 'megha.paul@example.com', course: cbseWriting, amountPaid: null, note: 'UPI received' },
    { email: 'kabir.bose@example.com', course: cbseWriting, amountPaid: null, note: 'Paid online' },
    { email: 'guest.student@example.com', course: icseGrammar, amountPaid: 349, note: 'Offline cash (not registered yet)' },
  ];

  let newEnrollments = 0;
  for (const e of enrollmentSeeds) {
    if (!e.course) continue;
    const exists = await Enrollment.findOne({ email: e.email, courseId: e.course._id }).lean();
    if (!exists) {
      await Enrollment.create({
        email: e.email,
        courseId: e.course._id,
        listedPrice: parseFeeNumber(e.course.feeLabel),
        amountPaid: e.amountPaid,
        note: e.note,
        grantedBy: admin._id,
        grantedAt: new Date(Date.now() - Math.floor(Math.random() * 14) * 86400_000),
      });
      newEnrollments++;
    }
  }

  const materialGrantSeeds = [
    { email: 'riya.sen@example.com', material: iscQuotes, amountPaid: 150, note: 'Combo offer' },
    { email: 'arjun.mukherjee@example.com', material: iscQuotes, amountPaid: null, note: 'Cash received' },
    { email: 'debolina.ghosh@example.com', material: prepPack, amountPaid: null, note: 'UPI received' },
    { email: 'soumik.chatterjee@example.com', material: prepPack, amountPaid: 120, note: 'Festive discount' },
    { email: 'ananya.roy@example.com', material: iscQuotes, amountPaid: null, note: 'Paid at centre' },
  ];

  let newMatGrants = 0;
  for (const g of materialGrantSeeds) {
    if (!g.material) continue;
    const exists = await MaterialEnrollment.findOne({
      email: g.email,
      materialId: g.material._id,
    }).lean();
    if (!exists) {
      await MaterialEnrollment.create({
        email: g.email,
        materialId: g.material._id,
        listedPrice: parseFeeNumber(g.material.feeLabel),
        amountPaid: g.amountPaid,
        note: g.note,
        grantedBy: admin._id,
        grantedAt: new Date(Date.now() - Math.floor(Math.random() * 10) * 86400_000),
      });
      newMatGrants++;
    }
  }
  console.log(`[SEED DEMO] Grants ready (${newEnrollments} course, ${newMatGrants} material).`);

  // 7. PDF Mock Test (with real Q/A PDFs and email-matched results)
  const pdfTestTitle = 'Weekly Mock Test #05 — Clauses, Synthesis & Precis';
  const existingPdfTest = await Test.findOne({ title: pdfTestTitle }).lean();
  if (!existingPdfTest) {
    const qPdf = await generateAndStorePdf({
      bucket: 'tests',
      localName: 'demo-mock-05-questions.pdf',
      originalName: 'Mock_Test_05_Question_Paper.pdf',
      title: 'Weekly Mock Test #05 — Question Paper',
      subtitle: 'ICSE / ISC Combined | Full Marks: 50 | Time: 60 Minutes',
      badge: 'Mock Test Question Paper',
      pages: [
        { heading: 'Section A: Clauses & Synthesis (25 Marks)', paragraphs: ['1. Combine each pair of sentences without using "and", "but", or "so".', '2. Identify the subordinate clause type (noun, adjective, or adverbial) in each sentence.'] },
        { heading: 'Section B: Comprehension & Precis (25 Marks)', paragraphs: ['3. Read the passage and answer all inferential prompts concisely in your own words.', '4. Write a clear summary in 50 words.'] },
      ],
    });
    const aPdf = await generateAndStorePdf({
      bucket: 'tests',
      localName: 'demo-mock-05-answers.pdf',
      originalName: 'Mock_Test_05_Answer_Sheet.pdf',
      title: 'Weekly Mock Test #05 — Answer Sheet',
      subtitle: 'Marking Scheme & Model Solutions | Full Marks: 50',
      badge: 'Mock Test Answer Key',
      pages: [
        { heading: 'Section A: Model Solutions', paragraphs: ['1. Participial and nominative absolute constructions earn full credit when punctuation is accurate.', '2. Explanations provided for clause modifiers and antecedent agreement.'] },
        { heading: 'Section B: Sample Precis', paragraphs: ['Discipline transforms scattered ambition into lasting fluency: learners who write daily, revise critically, and read actively master precision far faster than passive memorizers.'] },
      ],
    });
    await Test.create({
      title: pdfTestTitle,
      board: 'ICSE / ISC',
      subject: 'English Language',
      testDate: new Date(Date.now() - 4 * 86400_000),
      totalMarks: 50,
      description: 'Weekly paper evaluating sentence synthesis, clause analysis, and concise precis writing.',
      questionPdfFilename: qPdf.storedRef,
      questionOriginalName: 'Mock_Test_05_Question_Paper.pdf',
      questionFileSize: qPdf.sizeBytes,
      answerPdfFilename: aPdf.storedRef,
      answerOriginalName: 'Mock_Test_05_Answer_Sheet.pdf',
      answerFileSize: aPdf.sizeBytes,
      showResultsPublicly: true,
      results: [
        { studentName: 'Riya Sen', email: 'riya.sen@example.com', marks: 46.5, remarks: 'Distinction' },
        { studentName: 'Arjun Mukherjee', email: 'arjun.mukherjee@example.com', marks: 44, remarks: 'Excellent Synthesis' },
        { studentName: 'Debolina Ghosh', email: 'debolina.ghosh@example.com', marks: 42, remarks: 'Very Good' },
        { studentName: 'Ananya Roy', email: 'ananya.roy@example.com', marks: 40, remarks: 'Good Precis' },
        { studentName: 'Soumik Chatterjee', email: 'soumik.chatterjee@example.com', marks: 37, remarks: 'Revise Adverb Clauses' },
        { studentName: 'Rohan Das', email: 'rohan.das@example.com', marks: 34.5, remarks: 'Steady Progress' },
      ],
      createdBy: admin._id,
    });
    console.log('[SEED DEMO] Created PDF Mock Test #05.');
  } else {
    console.log('[SEED DEMO] PDF Mock Test #05 already exists.');
  }

  // 8. Online Timed Tests (Published + Needs Review + Live Now + Upcoming!)
  const regAll = demoStudentDefs.map((s) => ({ name: s.name, email: s.email }));
  const now = Date.now();

  // 8a. Published Test with Graded Submissions
  let otPublished = await OnlineTest.findOne({ title: 'Weekly Online Test #01 — Prepositions & Concord' });
  if (!otPublished) {
    otPublished = await OnlineTest.create({
      title: 'Weekly Online Test #01 — Prepositions & Concord',
      board: 'ICSE',
      subject: 'English Language',
      description: 'Covers fixed prepositions, subject-verb concord, and one brief explanation.',
      startTime: new Date(now - 9 * 86400_000),
      endTime: new Date(now - 8 * 86400_000),
      durationMinutes: 25,
      totalMarks: 10,
      marksPublished: true,
      publishedAt: new Date(now - 7 * 86400_000),
      registeredStudents: regAll,
      questions: [
        { type: 'mcq', prompt: 'Neither the principal nor the teachers ___ present yesterday.', marks: 2, options: ['was', 'were', 'is', 'has been'], correctIndex: 1 },
        { type: 'mcq', prompt: 'He decided to abstain ___ all distractions before boards.', marks: 2, options: ['of', 'with', 'from', 'by'], correctIndex: 2 },
        { type: 'fill_blank', prompt: 'Hardly had the bell rung ___ the students rushed outside.', marks: 1, correctAnswer: 'when' },
        { type: 'fill_blank', prompt: 'She is proficient ___ analytical essay writing.', marks: 1, correctAnswer: 'in' },
        { type: 'short_answer', prompt: 'In 2–3 sentences, explain why proximity governs the verb in "neither...nor" sentences.', marks: 4, rubricNote: 'Mention nearest subject agreement + brief example.' },
      ],
      createdBy: admin._id,
    });

    const [q1, q2, q3, q4, q5] = otPublished.questions;
    const pubSubDefs = [
      { email: 'riya.sen@example.com', m1: 1, m2: 2, b1: 'when', b2: 'in', sa: 'In neither...nor constructions, the verb agrees with the subject placed closer to it. For example: Neither the coach nor the players were late.', saMarks: 4, fb: 'Crisp rule and accurate example!', remark: 'Top score — excellent clarity.' },
      { email: 'arjun.mukherjee@example.com', m1: 1, m2: 2, b1: 'when', b2: 'in', sa: 'The verb matches whichever noun comes right before it after "nor".', saMarks: 3, fb: 'Right rule; add an example next time.', remark: 'Strong conceptual grasp.' },
      { email: 'debolina.ghosh@example.com', m1: 1, m2: 2, b1: 'than', b2: 'in', sa: 'We look at the nearest subject after nor to choose singular or plural.', saMarks: 3.5, fb: 'Good explanation.', remark: 'Watch "hardly...when" vs "no sooner...than".' },
      { email: 'ananya.roy@example.com', m1: 0, m2: 2, b1: 'when', b2: 'in', sa: 'Proximity means the closer noun decides the verb number.', saMarks: 3, fb: 'Accurate summary.', remark: 'Good effort — revise plural concord.' },
      { email: 'soumik.chatterjee@example.com', m1: 1, m2: 0, b1: 'when', b2: 'at', sa: 'It matches the second noun.', saMarks: 2, fb: 'Too brief — elaborate with an example.', remark: 'Revise fixed prepositions pack.' },
    ];
    for (const d of pubSubDefs) {
      const stu = studentsByEmail.get(d.email);
      const q1Ok = d.m1 === q1.correctIndex;
      const q2Ok = d.m2 === q2.correctIndex;
      const q3Ok = d.b1 === q3.correctAnswer;
      const q4Ok = d.b2 === q4.correctAnswer;
      const auto = (q1Ok ? 2 : 0) + (q2Ok ? 2 : 0) + (q3Ok ? 1 : 0) + (q4Ok ? 1 : 0);
      await TestSubmission.create({
        testId: otPublished._id,
        studentId: stu._id,
        studentEmail: stu.email,
        studentName: stu.name,
        status: 'graded',
        startedAt: new Date(now - 9 * 86400_000 + 60_000),
        expiresAt: new Date(now - 9 * 86400_000 + 26 * 60_000),
        submittedAt: new Date(now - 9 * 86400_000 + 18 * 60_000),
        gradedAt: new Date(now - 8 * 86400_000),
        autoMarks: auto,
        manualMarks: d.saMarks,
        totalAwarded: auto + d.saMarks,
        maxMarks: 10,
        needsManualReview: false,
        teacherRemarks: d.remark,
        answers: [
          { questionId: q1._id, selectedIndex: d.m1, isAutoGraded: true, isCorrect: q1Ok, marksAwarded: q1Ok ? 2 : 0 },
          { questionId: q2._id, selectedIndex: d.m2, isAutoGraded: true, isCorrect: q2Ok, marksAwarded: q2Ok ? 2 : 0 },
          { questionId: q3._id, textAnswer: d.b1, isAutoGraded: true, isCorrect: q3Ok, marksAwarded: q3Ok ? 1 : 0 },
          { questionId: q4._id, textAnswer: d.b2, isAutoGraded: true, isCorrect: q4Ok, marksAwarded: q4Ok ? 1 : 0 },
          { questionId: q5._id, textAnswer: d.sa, isAutoGraded: false, isCorrect: null, marksAwarded: d.saMarks, feedback: d.fb },
        ],
      });
    }
    console.log('[SEED DEMO] Created published Online Test #01 with 5 graded submissions.');
  }

  // 8b. Test with Pending Short-Answer Reviews (lights up Admin Pending Reviews badge!)
  let otReview = await OnlineTest.findOne({ title: 'Weekly Online Test #02 — Tenses & Literary Analysis' });
  if (!otReview) {
    otReview = await OnlineTest.create({
      title: 'Weekly Online Test #02 — Tenses & Literary Analysis',
      board: 'ISC',
      subject: 'English Literature & Grammar',
      description: 'Marks stay hidden until manual review is complete and published.',
      startTime: new Date(now - 2 * 86400_000),
      endTime: new Date(now - 1 * 86400_000),
      durationMinutes: 30,
      totalMarks: 10,
      marksPublished: false,
      registeredStudents: regAll.slice(0, 6),
      questions: [
        { type: 'mcq', prompt: 'By next June, she ___ her monograph for three years.', marks: 2, options: ['writes', 'will have been writing', 'wrote', 'is writing'], correctIndex: 1 },
        { type: 'fill_blank', prompt: 'No sooner did the curtain rise ___ the audience hushed.', marks: 2, correctAnswer: 'than' },
        { type: 'short_answer', prompt: 'Explain how dramatic irony heightens suspense in a tragedy.', marks: 3, rubricNote: 'Audience knows more than character; builds dread.' },
        { type: 'short_answer', prompt: 'Rewrite clearly: "He told me that he will come tomorrow." and justify your changes.', marks: 3, rubricNote: 'would come the next day / following day.' },
      ],
      createdBy: admin._id,
    });
    const [r1, r2, r3, r4] = otReview.questions;
    const pendingSubs = [
      { email: 'riya.sen@example.com', m: 1, b: 'than', sa1: 'Dramatic irony makes the audience aware of danger before the character realizes it, creating tension and sympathy.', sa2: 'He told me that he would come the next day. "Will" backshifts to "would" and "tomorrow" changes to "the next day".' },
      { email: 'arjun.mukherjee@example.com', m: 1, b: 'than', sa1: 'Because spectators know the secret fate already, every innocent remark on stage feels tense and tragic.', sa2: 'He told me that he would come the following day because reporting past tense shifts both modal and time words.' },
    ];
    for (const p of pendingSubs) {
      const stu = studentsByEmail.get(p.email);
      await TestSubmission.create({
        testId: otReview._id,
        studentId: stu._id,
        studentEmail: stu.email,
        studentName: stu.name,
        status: 'submitted',
        startedAt: new Date(now - 2 * 86400_000 + 120_000),
        expiresAt: new Date(now - 2 * 86400_000 + 32 * 60_000),
        submittedAt: new Date(now - 2 * 86400_000 + 24 * 60_000),
        autoMarks: 4,
        manualMarks: 0,
        totalAwarded: 4,
        maxMarks: 10,
        needsManualReview: true,
        answers: [
          { questionId: r1._id, selectedIndex: p.m, isAutoGraded: true, isCorrect: true, marksAwarded: 2 },
          { questionId: r2._id, textAnswer: p.b, isAutoGraded: true, isCorrect: true, marksAwarded: 2 },
          { questionId: r3._id, textAnswer: p.sa1, isAutoGraded: false, isCorrect: null, marksAwarded: null },
          { questionId: r4._id, textAnswer: p.sa2, isAutoGraded: false, isCorrect: null, marksAwarded: null },
        ],
      });
    }
    console.log('[SEED DEMO] Created Online Test #02 with 2 submissions pending manual review.');
  }

  // 8c. Live Right Now Test (students can immediately click "Start Test Now"!)
  const liveExists = await OnlineTest.findOne({ title: 'Live Practice Test — Active & Passive Voice' }).lean();
  if (!liveExists) {
    await OnlineTest.create({
      title: 'Live Practice Test — Active & Passive Voice',
      board: 'All Boards',
      subject: 'English Grammar',
      description: 'Open right now for demo practice! Test timer auto-submits when time runs out.',
      startTime: new Date(now - 15 * 60_000),
      endTime: new Date(now + 12 * 3600_000),
      durationMinutes: 15,
      totalMarks: 6,
      marksPublished: false,
      registeredStudents: regAll,
      questions: [
        { type: 'mcq', prompt: 'Choose the correct passive form: "The committee approved the draft."', marks: 2, options: ['The draft is approved by the committee.', 'The draft was approved by the committee.', 'The draft has been approved.', 'The committee was approved.'], correctIndex: 1 },
        { type: 'fill_blank', prompt: 'Change to passive: "Open the window." -> Let the window ___ opened.', marks: 1, correctAnswer: 'be' },
        { type: 'short_answer', prompt: 'When should a writer prefer active voice over passive voice? Give one example pair.', marks: 3, rubricNote: 'Directness, clarity, agency vs unknown doer.' },
      ],
      createdBy: admin._id,
    });
    console.log('[SEED DEMO] Created LIVE Online Practice Test.');
  }

  // 8d. Upcoming Scheduled Test (questions locked until startTime)
  const upcomingExists = await OnlineTest.findOne({ title: 'Weekly Online Test #03 — Unseen Inference & Voice' }).lean();
  if (!upcomingExists) {
    await OnlineTest.create({
      title: 'Weekly Online Test #03 — Unseen Inference & Voice',
      board: 'CBSE',
      subject: 'Reading & Grammar',
      description: 'Questions stay locked until the countdown reaches zero.',
      startTime: new Date(now + 2 * 86400_000),
      endTime: new Date(now + 3 * 86400_000),
      durationMinutes: 30,
      totalMarks: 8,
      marksPublished: false,
      registeredStudents: regAll,
      questions: [
        { type: 'mcq', prompt: 'Choose the closest synonym of "LUCID":', marks: 2, options: ['obscure', 'clear', 'harsh', 'brief'], correctIndex: 1 },
        { type: 'mcq', prompt: 'Identify the tone of a passage praising steady patience.', marks: 2, options: ['cynical', 'appreciative', 'sarcastic', 'alarmist'], correctIndex: 1 },
        { type: 'fill_blank', prompt: 'A stitch in time saves ___.', marks: 1, correctAnswer: 'nine' },
        { type: 'short_answer', prompt: 'Summarize the difference between summary and inference in two sentences.', marks: 3, rubricNote: 'Explicit text vs logical deduction.' },
      ],
      createdBy: admin._id,
    });
    console.log('[SEED DEMO] Created upcoming Online Test #03.');
  }

  // 9. Attendance Sessions (7 recent days for crisp Attendance Pulse bar chart!)
  const attendancePatterns = [
    { daysAgo: 12, batch: 'Sunday Foundation Batch', statuses: ['present', 'present', 'present', 'present', 'present', 'late', 'present', 'absent'] },
    { daysAgo: 10, batch: 'Weekday Grammar Drill', statuses: ['present', 'present', 'absent', 'present', 'present', 'present', 'present', 'present'] },
    { daysAgo: 8, batch: 'ISC Literature Seminar', statuses: ['present', 'present', 'present', 'late', 'present', 'present', 'absent', 'present'] },
    { daysAgo: 6, batch: 'Sunday Foundation Batch', statuses: ['present', 'late', 'present', 'present', 'present', 'present', 'present', 'present'] },
    { daysAgo: 4, batch: 'Mock Test Discussion', statuses: ['present', 'present', 'present', 'present', 'absent', 'present', 'late', 'present'] },
    { daysAgo: 2, batch: 'Writing Clinic', statuses: ['present', 'present', 'present', 'present', 'present', 'absent', 'present', 'present'] },
    { daysAgo: 1, batch: 'Weekend Revision Batch', statuses: ['present', 'present', 'late', 'present', 'present', 'present', 'present', 'present'] },
  ];

  let newAttDays = 0;
  for (const day of attendancePatterns) {
    const dateStr = isoDateDaysAgo(day.daysAgo);
    const exists = await Attendance.findOne({ date: dateStr }).lean();
    if (!exists) {
      const records = demoStudentDefs.map((s, idx) => ({
        studentEmail: s.email,
        studentName: s.name,
        status: day.statuses[idx] || 'present',
        note:
          day.statuses[idx] === 'late'
            ? 'Arrived 10 mins late'
            : day.statuses[idx] === 'absent'
              ? 'Informed prior'
              : '',
      }));
      await Attendance.create({
        date: dateStr,
        batchLabel: day.batch,
        records,
        markedBy: admin._id,
      });
      newAttDays++;
    }
  }
  console.log(`[SEED DEMO] Attendance ready (${newAttDays} day(s) created).`);

  console.log('\n=================================================');
  console.log('DEMO SEED COMPLETE! (Safe to re-run anytime)');
  console.log(`Admin login ID   : ${admin.email} (unchanged)`);
  console.log('Demo Student Logins (NO OTP needed to sign in):');
  console.log('  Email          : riya.sen@example.com');
  console.log('  Email          : arjun.mukherjee@example.com');
  console.log('  Password       : Student@123');
  console.log('=================================================');
  process.exit(0);
}

seedDemo().catch((err) => {
  console.error('[SEED DEMO ERROR]', err);
  process.exit(1);
});
