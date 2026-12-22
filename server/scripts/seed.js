import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { connectDB } from '../config/db.js';
import { User } from '../models/model.user.js';
import { Announcement } from '../models/model.announcement.js';
import { Course } from '../models/model.course.js';
import { Test } from '../models/model.test.js';
import {
  COURSES_DIR,
  TESTS_DIR,
} from '../utils/util.pdf.js';
import { DEFAULT_ADMIN_RECOVERY_EMAIL } from '../utils/util.validators.js';

const NAVY = rgb(0.086, 0.141, 0.243);
const GOLD = rgb(0.651, 0.486, 0.18);
const SLATE = rgb(0.28, 0.34, 0.42);
const CREAM = rgb(0.98, 0.973, 0.957);
const LINE = rgb(0.87, 0.85, 0.81);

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

async function buildSamplePdf({ title, subtitle, badge, pagesContent, outPath }) {
  const doc = await PDFDocument.create();
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const width = 595.28; // A4
  const height = 841.89;

  for (let i = 0; i < pagesContent.length; i++) {
    const page = doc.addPage([width, height]);
    const item = pagesContent[i];

    // Background band on page 1
    if (i === 0) {
      page.drawRectangle({ x: 0, y: height - 150, width, height: 150, color: NAVY });
      page.drawRectangle({ x: 0, y: height - 154, width, height: 4, color: GOLD });

      page.drawText(pdfSafe('THE CONCEPT'), {
        x: 52,
        y: height - 62,
        size: 28,
        font: serifBold,
        color: rgb(1, 1, 1),
      });
      page.drawText(pdfSafe('ENGLISH LANGUAGE & LITERATURE ACADEMY  |  MEDINIPUR'), {
        x: 52,
        y: height - 86,
        size: 9.5,
        font: sansBold,
        color: rgb(0.91, 0.81, 0.56),
      });
      page.drawText(pdfSafe(badge.toUpperCase()), {
        x: 52,
        y: height - 122,
        size: 9.5,
        font: sansBold,
        color: rgb(0.85, 0.89, 0.94),
      });

      page.drawText(pdfSafe(title), {
        x: 52,
        y: height - 220,
        size: 21,
        font: serifBold,
        color: NAVY,
        maxWidth: width - 104,
      });
      page.drawText(pdfSafe(subtitle), {
        x: 52,
        y: height - 260,
        size: 12,
        font: serif,
        color: SLATE,
        maxWidth: width - 104,
      });

      page.drawRectangle({ x: 52, y: height - 285, width: width - 104, height: 1, color: LINE });

      let cursorY = height - 320;
      page.drawText(pdfSafe(item.heading), {
        x: 52,
        y: cursorY,
        size: 14,
        font: serifBold,
        color: NAVY,
      });
      cursorY -= 26;

      for (const para of item.paragraphs) {
        page.drawText(pdfSafe(para), {
          x: 52,
          y: cursorY,
          size: 11.5,
          font: serif,
          color: rgb(0.14, 0.19, 0.27),
          lineHeight: 17,
          maxWidth: width - 104,
        });
        cursorY -= Math.max(48, Math.ceil(para.length / 76) * 17 + 16);
      }

      page.drawRectangle({ x: 52, y: 74, width: width - 104, height: 42, color: CREAM });
      page.drawText(pdfSafe('Maintaining Legacy. Delivering Success.  |  WhatsApp: +91 97339 51297'), {
        x: 68,
        y: 91,
        size: 9.5,
        font: sans,
        color: SLATE,
      });
    } else {
      // Inner page header
      page.drawText(pdfSafe('THE CONCEPT  |  ' + title.slice(0, 52)), {
        x: 52,
        y: height - 48,
        size: 9,
        font: sansBold,
        color: SLATE,
      });
      page.drawRectangle({ x: 52, y: height - 58, width: width - 104, height: 1, color: GOLD });

      let cursorY = height - 98;
      page.drawText(pdfSafe(item.heading), {
        x: 52,
        y: cursorY,
        size: 16,
        font: serifBold,
        color: NAVY,
      });
      cursorY -= 32;

      for (const para of item.paragraphs) {
        page.drawText(pdfSafe(para), {
          x: 52,
          y: cursorY,
          size: 11.5,
          font: serif,
          color: rgb(0.14, 0.19, 0.27),
          lineHeight: 18,
          maxWidth: width - 104,
        });
        cursorY -= Math.max(52, Math.ceil(para.length / 74) * 18 + 18);
      }
    }

    // Footer
    page.drawRectangle({ x: 52, y: 50, width: width - 104, height: 0.75, color: LINE });
    page.drawText(pdfSafe(`Page ${i + 1} of ${pagesContent.length}`), {
      x: width - 130,
      y: 34,
      size: 9,
      font: sans,
      color: SLATE,
    });
    page.drawText(pdfSafe('(c) THE CONCEPT Academy, Medinipur'), {
      x: 52,
      y: 34,
      size: 9,
      font: sans,
      color: SLATE,
    });
  }

  const bytes = await doc.save();
  await fs.promises.writeFile(outPath, bytes);
  return bytes.length;
}

async function seed() {
  await connectDB();

  // 1. Admin Account
  const adminEmail = (process.env.ADMIN_ID || process.env.ADMIN_EMAIL || 'admin').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ConceptAdmin@2026';
  const adminName = process.env.ADMIN_NAME || 'Principal Administrator';

  let admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      recoveryEmail: DEFAULT_ADMIN_RECOVERY_EMAIL,
      passwordHash,
      role: 'admin',
      isEmailVerified: true,
    });
    console.log(`[SEED] Created Admin account: ${adminEmail}`);
  } else {
    console.log(`[SEED] Admin account already exists: ${admin.email}`);
  }

  // 2. Announcements
  const existingAnnouncements = await Announcement.countDocuments();
  if (existingAnnouncements === 0) {
    await Announcement.insertMany([
      {
        title: 'Admissions Open for Academic Session 2026–27 (ICSE, ISC, CBSE & WB Board)',
        category: 'Admission',
        pinned: true,
        dateLabel: 'Session 2026–27',
        content:
          'New batches for Classes VI–XII and Competitive Edge English are now open at our Medinipur centre. Enquiries and manual enrollment are handled directly at the academy or via WhatsApp (+91 97339 51297).',
        createdBy: admin._id,
      },
      {
        title: 'Weekly Mock Test Schedule — Grammar, Comprehension & Literature',
        category: 'Schedule',
        pinned: true,
        dateLabel: 'Every Sunday, 9:00 AM',
        content:
          'Weekly evaluation tests are conducted every Sunday morning. Question papers, answer sheets, and student marks lists are published on the portal within 48 hours of evaluation.',
        createdBy: admin._id,
      },
      {
        title: 'ISC & CBSE Class XII Pre-Board Analytical Writing Workshop',
        category: 'Exam Update',
        pinned: false,
        dateLabel: 'Upcoming Batch',
        content:
          'Focused classroom practice covering argumentative essays, directed writing, unseen passages, and textual quotation analysis for board candidates.',
        createdBy: admin._id,
      },
      {
        title: 'Specialised Grammar & Exercise Practice Sets Now Available',
        category: 'Notice',
        pinned: false,
        dateLabel: 'New Resource',
        content:
          'Students can preview the first 2–3 pages of published course PDFs directly under Learning Resources or the Student Dashboard. To unlock full editions, contact the academy via WhatsApp.',
        createdBy: admin._id,
      },
    ]);
    console.log('[SEED] Inserted 4 sample announcements.');
  }

  // 3. Sample Courses (with real multi-page PDFs!)
  const existingCourses = await Course.countDocuments();
  if (existingCourses === 0) {
    const courseDefinitions = [
      {
        filename: 'sample-isc-literature.pdf',
        originalFilename: 'ISC_Literature_Analytical_Companion.pdf',
        title: 'ISC English Literature — Analytical Essay & Drama Companion',
        board: 'ISC',
        level: 'Classes XI–XII',
        feeLabel: '₹499',
        previewPages: 3,
        description:
          'A structured study companion covering dramatic structure, character psychology, thematic essays, and high-scoring textual answer writing for ISC candidates.',
        pagesContent: [
          {
            heading: 'Chapter 1: Foundations of Literary Analysis',
            paragraphs: [
              'Effective literature answers move decisively beyond plot summary. Examiners reward precise textual reference, thematic awareness, and an ordered analytical argument.',
              'At THE CONCEPT, every response follows the Claim — Evidence — Analysis (CEA) method. Begin with a crisp interpretive statement, anchor it in brief embedded quotation, and unpack the dramatic or poetic effect.',
            ],
          },
          {
            heading: 'Chapter 2: Reading Dramatic Tension & Motifs',
            paragraphs: [
              'Track recurring motifs such as storm, power, mercy, silence, and illusion across scenes. Note where diction shifts between elevated verse and sharp prose.',
              'Sample Exercise: Select a twenty-line soliloquy. Underline three verbs that reveal the speaker’s inner conflict and explain why their cadence reinforces hesitation.',
            ],
          },
          {
            heading: 'Chapter 3: Structuring a 10-Mark Evaluative Answer (End of Free Preview)',
            paragraphs: [
              'Opening paragraph (3–4 sentences): Define the central tension of the prompt without repeating the question word for word.',
              'Body paragraphs (2–3 balanced units): Devote each paragraph to a distinct shift in character, tone, or dramatic irony, citing short textual phrases organically.',
              'NOTE: This concludes the free preview pages. Full enrolled students can view Chapters 4–6 covering Complete Model Essays, Examiner Tips, and Past-Paper Breakdowns.',
            ],
          },
          {
            heading: 'Chapter 4: Model Essay — Power, Authority & Redemption (Full Edition)',
            paragraphs: [
              'Unlocked Content — Complete annotated essay examining how moral authority matures through restraint rather than vengeance.',
              'Notice the disciplined paragraph transitions: "Yet this outward command conceals a deeper vulnerability..." — clarity of syntax elevates conceptual persuasion.',
            ],
          },
          {
            heading: 'Chapter 5: Quotation Bank & Contextual Usage (Full Edition)',
            paragraphs: [
              'Short, memorable phrases outperform lengthy copied blocks. Pair every quote with immediate commentary explaining rhythm, metaphor, or tone.',
              'Revision Drill: Condense each major theme into five anchor phrases you can weave effortlessly under exam timing pressure.',
            ],
          },
          {
            heading: 'Chapter 6: Timed Practice Prompts & Marking Rubric (Full Edition)',
            paragraphs: [
              'Practice Set A (45 minutes): Evaluate the role of secondary characters in advancing the central moral dilemma.',
              'Rubric Breakdown: Conceptual Depth (40%), Textual Support (30%), Structural Coherence (15%), Language Precision (15%).',
            ],
          },
        ],
      },
      {
        filename: 'sample-icse-grammar.pdf',
        originalFilename: 'ICSE_Grammar_Transformation_Workbook.pdf',
        title: 'ICSE English Grammar & Transformation Workbook',
        board: 'ICSE',
        level: 'Classes IX–X',
        feeLabel: '₹399',
        previewPages: 2,
        description:
          'Exercise-driven workbook focused on sentence transformation, prepositions, sequence of tenses, synthesis, and precise functional writing for ICSE students.',
        pagesContent: [
          {
            heading: 'Unit 1: Sequence of Tenses — Core Rules',
            paragraphs: [
              'When the reporting verb in the main clause is in the past tense, verbs in the subordinate clause ordinarily shift into a corresponding past form.',
              'Exception Rule: Universal truths, habitual scientific facts, and timeless observations retain the simple present tense regardless of the main verb.',
            ],
          },
          {
            heading: 'Unit 2: Guided Preposition Drills (End of Free Preview)',
            paragraphs: [
              'Distinguish carefully between fixed collocations: abstain from, comply with, proficient in, blind to, and indifferent to.',
              'Practice (1–5): Fill in the blanks with accurate prepositions before checking the full unlocked key.',
              'NOTE: Full edition unlocks Units 3–5 containing 120 solved sentence transformations, synthesis exercises, and board mock worksheets.',
            ],
          },
          {
            heading: 'Unit 3: Transformation of Sentences (Full Edition)',
            paragraphs: [
              'Master interchangeable patterns: Too...to / So...that, No sooner...than / Hardly...when, Degrees of Comparison, and Active–Passive conversions.',
              'Always preserve the exact truth value and tense of the original sentence when transforming.',
            ],
          },
          {
            heading: 'Unit 4: Synthesis Without "And", "But", or "So" (Full Edition)',
            paragraphs: [
              'Combine clauses fluently using participles, infinitives, noun phrases in apposition, or adverbial subordinators such as although, whereas, and despite.',
              'Check punctuation carefully so the joined sentence reads in one graceful, grammatically airtight breath.',
            ],
          },
          {
            heading: 'Unit 5: Complete Answer Key & Revision Checklist (Full Edition)',
            paragraphs: [
              'Includes step-by-step explanations for every transformation and preposition exercise, highlighting common board exam pitfalls to avoid.',
            ],
          },
        ],
      },
      {
        filename: 'sample-competitive-edge.pdf',
        originalFilename: 'Competitive_Edge_Error_Spotting_Vocab.pdf',
        title: 'Competitive Edge — Error Spotting & Precision Vocabulary',
        board: 'Competitive Edge',
        level: 'SSC, WBCS, Banking & Railways',
        feeLabel: '₹599',
        previewPages: 3,
        description:
          'High-yield competitive English module featuring subject–verb concord, modifier placement, contextual synonyms, idioms, and timed MCQ sets.',
        pagesContent: [
          {
            heading: 'Module 1: Subject–Verb Concord Traps',
            paragraphs: [
              'Distinguish compound subjects joined by "and" from parenthetical phrases introduced by "along with", "as well as", or "in addition to". The verb agrees strictly with the head noun.',
              'With correlative pairs such as "neither...nor" or "either...or", the verb agrees with the nearest subject.',
            ],
          },
          {
            heading: 'Module 2: Precision Vocabulary by Root Families',
            paragraphs: [
              'Root "LUC/LUM" (light): lucid, elucidate, luminous, pellucid. Grouping vocabulary by etymological root triples retention speed.',
              'Root "VER" (truth): verify, verisimilitude, aver, veracity. Study usage inside full exam-style sentences rather than isolated word lists.',
            ],
          },
          {
            heading: 'Module 3: Mini Error-Spotting Drill (End of Free Preview)',
            paragraphs: [
              'Q1. Neither the captain nor his players (a) / was willing to surrender (b) / the advantage they had earned. (c) / No error (d)',
              'Q2. Hardly had the lecture begun (a) / than the lights went out (b) / across the entire auditorium. (c) / No error (d)',
              'Unlock the complete module via WhatsApp to access Modules 4–5 with 250+ solved MCQs, full explanatory keys, and cloze-test strategies.',
            ],
          },
          {
            heading: 'Module 4: Dangling Modifiers & Parallelism (Full Edition)',
            paragraphs: [
              'An introductory participial phrase must logically describe the grammatical subject immediately following the comma. Parallel items in a list must share the same grammatical form.',
            ],
          },
          {
            heading: 'Module 5: Cloze Test Strategy & Solved Answer Key (Full Edition)',
            paragraphs: [
              'Always skim the entire passage once for tone, polarity (positive/negative shift), and tense consistency before filling blanks. Q1 Answer: (b) were; Q2 Answer: (b) when.',
            ],
          },
        ],
      },
    ];

    for (const def of courseDefinitions) {
      const outPath = path.join(COURSES_DIR, def.filename);
      const size = await buildSamplePdf({
        title: def.title,
        subtitle: `${def.board} • ${def.level} • Informational Fee: ${def.feeLabel}`,
        badge: `${def.board} Study Edition`,
        pagesContent: def.pagesContent,
        outPath,
      });

      await Course.create({
        title: def.title,
        board: def.board,
        level: def.level,
        description: def.description,
        feeLabel: def.feeLabel,
        previewPages: def.previewPages,
        totalPages: def.pagesContent.length,
        pdfFilename: def.filename,
        originalFilename: def.originalFilename,
        fileSizeBytes: size,
        isPublished: true,
        createdBy: admin._id,
      });
    }
    console.log('[SEED] Created 3 sample published courses with real PDFs & previews.');
  }

  // 4. Sample Weekly Mock Test
  const existingTests = await Test.countDocuments();
  if (existingTests === 0) {
    const qName = 'sample-mock-test-04-questions.pdf';
    const aName = 'sample-mock-test-04-answers.pdf';

    const qSize = await buildSamplePdf({
      title: 'Weekly Mock Test #04 — Question Paper',
      subtitle: 'ICSE & ISC Combined Foundation • Full Marks: 50 • Time: 60 Minutes',
      badge: 'Mock Test Question Paper',
      outPath: path.join(TESTS_DIR, qName),
      pagesContent: [
        {
          heading: 'Section A: Grammar & Sentence Transformation (20 Marks)',
          paragraphs: [
            '1. Rewrite as directed (10 × 1 = 10): Use "Hardly...when", "No sooner...than", passive voice, and indirect speech transformations.',
            '2. Fill in the blanks with appropriate prepositions (10 × 1 = 10): Focus on idiomatic phrasal verbs and accurate collocational usage.',
          ],
        },
        {
          heading: 'Section B: Unseen Comprehension & Precis (30 Marks)',
          paragraphs: [
            '3. Read the provided analytical prose passage carefully and answer the inferential questions in your own words without copying verbatim.',
            '4. Summarize the author’s central argument in no more than 50 words using clear, cohesive academic English.',
          ],
        },
      ],
    });

    const aSize = await buildSamplePdf({
      title: 'Weekly Mock Test #04 — Official Answer Sheet',
      subtitle: 'Marking Scheme & Model Responses • Full Marks: 50',
      badge: 'Mock Test Answer Key',
      outPath: path.join(TESTS_DIR, aName),
      pagesContent: [
        {
          heading: 'Section A: Solutions & Explanations (20 Marks)',
          paragraphs: [
            '1. Verify tense consistency strictly. Half a mark is deducted for punctuation errors in direct-to-indirect conversion or omitted auxiliary inversion in "Hardly had...when".',
            '2. Accepted prepositions are listed alongside common incorrect distractors reviewed during Sunday’s feedback discussion.',
          ],
        },
        {
          heading: 'Section B: Model Precis & Evaluation Notes (30 Marks)',
          paragraphs: [
            'Model 50-word Summary: True education cultivates disciplined enquiry rather than passive repetition, equipping learners to weigh evidence, express ideas concisely, and apply principles confidently across unfamiliar contexts.',
          ],
        },
      ],
    });

    await Test.create({
      title: 'Weekly Mock Test #04 — Grammar & Comprehension',
      board: 'ICSE / ISC',
      subject: 'English Language',
      testDate: new Date('2026-12-13'),
      totalMarks: 50,
      description:
        'Sunday assessment testing sentence transformation, prepositional accuracy, and analytical comprehension.',
      questionPdfFilename: qName,
      questionOriginalName: 'Mock_Test_04_Question_Paper.pdf',
      questionFileSize: qSize,
      answerPdfFilename: aName,
      answerOriginalName: 'Mock_Test_04_Answer_Sheet.pdf',
      answerFileSize: aSize,
      showResultsPublicly: true,
      results: [
        { studentName: 'Riya Sen', marks: 47, remarks: 'Distinction' },
        { studentName: 'Arjun Mukherjee', marks: 45, remarks: 'Excellent' },
        { studentName: 'Debolina Ghosh', marks: 43, remarks: 'Very Good' },
        { studentName: 'Soumik Chatterjee', marks: 41, remarks: 'Good' },
        { studentName: 'Ananya Roy', marks: 39, remarks: 'Steady Progress' },
        { studentName: 'Rohan Das', marks: 36, remarks: 'Needs Drill on Prepositions' },
      ],
      createdBy: admin._id,
    });
    console.log('[SEED] Created 1 sample Weekly Mock Test with question/answer PDFs & marks.');
  }

  console.log('\n[SEED] Done! Admin credentials:');
  console.log(`       Email   : ${adminEmail}`);
  console.log(`       Password: ${adminPassword}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});
