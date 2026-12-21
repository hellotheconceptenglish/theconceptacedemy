import mongoose from 'mongoose';
import { OnlineTest } from '../models/model.onlineTest.js';
import { TestSubmission } from '../models/model.testSubmission.js';
import { isValidEmail, normalizeEmail, sanitizeString } from '../utils/util.validators.js';

function normalizeBlankAnswer(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function checkFillBlank(studentAns, acceptedRaw) {
  const norm = normalizeBlankAnswer(studentAns);
  if (!norm) return false;
  const accepted = String(acceptedRaw || '')
    .split(/[|,]/)
    .map((s) => normalizeBlankAnswer(s))
    .filter(Boolean);
  return accepted.includes(norm);
}

function parseQuestions(rawQuestions) {
  if (!Array.isArray(rawQuestions)) return [];
  const parsed = [];
  for (const q of rawQuestions) {
    const type = ['mcq', 'fill_blank', 'short_answer'].includes(q?.type) ? q.type : null;
    const prompt = sanitizeString(q?.prompt, 1200);
    const marks = Number(q?.marks);
    if (!type || !prompt || !Number.isFinite(marks) || marks <= 0) continue;

    if (type === 'mcq') {
      const options = Array.isArray(q.options)
        ? q.options.slice(0, 4).map((o) => sanitizeString(o, 300))
        : [];
      if (options.length !== 4 || options.some((o) => !o)) {
        throw new Error(`MCQ "${prompt.slice(0, 40)}" must have exactly 4 non-empty options.`);
      }
      const correctIndex = Math.floor(Number(q.correctIndex));
      if (!Number.isFinite(correctIndex) || correctIndex < 0 || correctIndex > 3) {
        throw new Error(`MCQ "${prompt.slice(0, 40)}" must have a valid correct option selected.`);
      }
      parsed.push({
        type,
        prompt,
        marks: Math.min(100, marks),
        options,
        correctIndex,
        correctAnswer: '',
        rubricNote: '',
      });
    } else if (type === 'fill_blank') {
      const correctAnswer = sanitizeString(q.correctAnswer, 300);
      if (!correctAnswer) {
        throw new Error(`Fill-in-the-blank "${prompt.slice(0, 40)}" must include an accepted answer.`);
      }
      parsed.push({
        type,
        prompt,
        marks: Math.min(100, marks),
        options: [],
        correctIndex: null,
        correctAnswer,
        rubricNote: '',
      });
    } else {
      parsed.push({
        type,
        prompt,
        marks: Math.min(100, marks),
        options: [],
        correctIndex: null,
        correctAnswer: '',
        rubricNote: sanitizeString(q.rubricNote, 600),
      });
    }
  }
  return parsed;
}

function parseRegisteredStudents(rawStudents) {
  if (!Array.isArray(rawStudents)) return [];
  const seen = new Set();
  const list = [];
  for (const s of rawStudents) {
    const email = normalizeEmail(s?.email);
    const name = sanitizeString(s?.name, 120) || email.split('@')[0];
    if (!isValidEmail(email) || seen.has(email)) continue;
    seen.add(email);
    list.push({ name, email });
  }
  return list;
}

function isStudentRegistered(test, email) {
  const target = normalizeEmail(email);
  return (test.registeredStudents || []).some((s) => normalizeEmail(s.email) === target);
}

function computeTestPhase(test, nowMs = Date.now()) {
  const startMs = new Date(test.startTime).getTime();
  const endMs = test.endTime ? new Date(test.endTime).getTime() : null;
  if (nowMs < startMs) return 'upcoming';
  if (endMs && nowMs > endMs) return 'closed';
  return 'live';
}

function gradeSubmission(test, rawAnswers = []) {
  const answerMap = new Map();
  if (Array.isArray(rawAnswers)) {
    for (const a of rawAnswers) {
      if (a?.questionId) answerMap.set(String(a.questionId), a);
    }
  }

  let autoMarks = 0;
  let needsManualReview = false;
  let maxMarks = 0;

  const gradedAnswers = (test.questions || []).map((q) => {
    const qId = String(q._id);
    const incoming = answerMap.get(qId) || {};
    maxMarks += Number(q.marks) || 0;

    if (q.type === 'mcq') {
      const sel =
        incoming.selectedIndex !== undefined &&
        incoming.selectedIndex !== null &&
        incoming.selectedIndex !== ''
          ? Math.floor(Number(incoming.selectedIndex))
          : null;
      const validSel = sel !== null && sel >= 0 && sel <= 3 ? sel : null;
      const isCorrect = validSel !== null && validSel === Number(q.correctIndex);
      const awarded = isCorrect ? Number(q.marks) : 0;
      autoMarks += awarded;
      return {
        questionId: q._id,
        selectedIndex: validSel,
        textAnswer: '',
        isAutoGraded: true,
        isCorrect,
        marksAwarded: awarded,
        feedback: '',
      };
    }

    if (q.type === 'fill_blank') {
      const text = sanitizeString(incoming.textAnswer, 500);
      const isCorrect = checkFillBlank(text, q.correctAnswer);
      const awarded = isCorrect ? Number(q.marks) : 0;
      autoMarks += awarded;
      return {
        questionId: q._id,
        selectedIndex: null,
        textAnswer: text,
        isAutoGraded: true,
        isCorrect,
        marksAwarded: awarded,
        feedback: '',
      };
    }

    // Short answer — left to teacher review
    needsManualReview = true;
    return {
      questionId: q._id,
      selectedIndex: null,
      textAnswer: sanitizeString(incoming.textAnswer, 4000),
      isAutoGraded: false,
      isCorrect: null,
      marksAwarded: null,
      feedback: '',
    };
  });

  const roundedAuto = Math.round(autoMarks * 100) / 100;
  return {
    answers: gradedAnswers,
    autoMarks: roundedAuto,
    manualMarks: 0,
    totalAwarded: roundedAuto,
    maxMarks: Math.round(maxMarks * 100) / 100,
    needsManualReview,
    status: needsManualReview ? 'submitted' : 'graded',
  };
}

// ==================== ADMIN ENDPOINTS ====================

export async function adminListOnlineTests(_req, res) {
  try {
    const tests = await OnlineTest.find().sort({ startTime: -1, createdAt: -1 }).lean();
    const testIds = tests.map((t) => t._id);
    const submissions =
      testIds.length > 0
        ? await TestSubmission.find({ testId: { $in: testIds } })
            .select('testId studentEmail status needsManualReview totalAwarded maxMarks submittedAt')
            .lean()
        : [];

    const byTest = new Map();
    for (const sub of submissions) {
      const key = String(sub.testId);
      if (!byTest.has(key)) byTest.set(key, []);
      byTest.get(key).push(sub);
    }

    const enriched = tests.map((t) => {
      const subs = byTest.get(String(t._id)) || [];
      const submittedCount = subs.filter((s) => s.status !== 'in_progress').length;
      const pendingReviewCount = subs.filter(
        (s) => s.status === 'submitted' && s.needsManualReview
      ).length;
      return {
        ...t,
        phase: computeTestPhase(t),
        stats: {
          registeredCount: t.registeredStudents?.length || 0,
          questionCount: t.questions?.length || 0,
          inProgressCount: subs.filter((s) => s.status === 'in_progress').length,
          submittedCount,
          pendingReviewCount,
        },
      };
    });

    return res.status(200).json({ tests: enriched });
  } catch (err) {
    console.error('[ONLINE_TEST adminList]', err);
    return res.status(500).json({ error: 'Failed to load online tests.' });
  }
}

export async function adminCreateOnlineTest(req, res) {
  try {
    const title = sanitizeString(req.body?.title, 180);
    if (!title) return res.status(400).json({ error: 'Test title is required.' });

    const startTime = new Date(req.body?.startTime);
    if (Number.isNaN(startTime.getTime())) {
      return res.status(400).json({ error: 'Please choose a valid start date and time.' });
    }

    let endTime = null;
    if (req.body?.endTime) {
      const parsedEnd = new Date(req.body.endTime);
      if (Number.isNaN(parsedEnd.getTime())) {
        return res.status(400).json({ error: 'Invalid end date and time.' });
      }
      if (parsedEnd.getTime() <= startTime.getTime()) {
        return res.status(400).json({ error: 'End time must be after the start time.' });
      }
      endTime = parsedEnd;
    }

    const durationMinutes = Math.floor(Number(req.body?.durationMinutes));
    if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
      return res.status(400).json({ error: 'Duration must be between 1 and 300 minutes.' });
    }

    let questions;
    try {
      questions = parseQuestions(req.body?.questions);
    } catch (qErr) {
      return res.status(400).json({ error: qErr.message });
    }
    if (questions.length === 0) {
      return res.status(400).json({ error: 'Please add at least one question to the test.' });
    }

    const registeredStudents = parseRegisteredStudents(req.body?.registeredStudents);
    if (registeredStudents.length === 0) {
      return res.status(400).json({ error: 'Please register at least one student (name & email ID).' });
    }

    const totalMarks = Math.round(questions.reduce((sum, q) => sum + q.marks, 0) * 100) / 100;

    const test = await OnlineTest.create({
      title,
      board: sanitizeString(req.body?.board, 80) || 'All Boards',
      subject: sanitizeString(req.body?.subject, 120) || 'English Language & Literature',
      description: sanitizeString(req.body?.description, 1000),
      startTime,
      endTime,
      durationMinutes,
      totalMarks,
      questions,
      registeredStudents,
      marksPublished: false,
      createdBy: req.user._id,
    });

    return res.status(201).json({ test, message: 'Online mock test created successfully.' });
  } catch (err) {
    console.error('[ONLINE_TEST create]', err);
    return res.status(500).json({ error: 'Failed to create online test.' });
  }
}

export async function adminUpdateOnlineTest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid test ID.' });
    }
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ error: 'Online test not found.' });

    if (req.body?.title !== undefined) {
      const title = sanitizeString(req.body.title, 180);
      if (!title) return res.status(400).json({ error: 'Test title cannot be empty.' });
      test.title = title;
    }
    if (req.body?.board !== undefined) test.board = sanitizeString(req.body.board, 80) || 'All Boards';
    if (req.body?.subject !== undefined) test.subject = sanitizeString(req.body.subject, 120);
    if (req.body?.description !== undefined) test.description = sanitizeString(req.body.description, 1000);

    if (req.body?.startTime !== undefined) {
      const st = new Date(req.body.startTime);
      if (Number.isNaN(st.getTime())) return res.status(400).json({ error: 'Invalid start time.' });
      test.startTime = st;
    }
    if (req.body?.endTime !== undefined) {
      if (!req.body.endTime) {
        test.endTime = null;
      } else {
        const et = new Date(req.body.endTime);
        if (Number.isNaN(et.getTime())) return res.status(400).json({ error: 'Invalid end time.' });
        if (et.getTime() <= test.startTime.getTime()) {
          return res.status(400).json({ error: 'End time must be after start time.' });
        }
        test.endTime = et;
      }
    }
    if (req.body?.durationMinutes !== undefined) {
      const d = Math.floor(Number(req.body.durationMinutes));
      if (!Number.isFinite(d) || d < 1 || d > 300) {
        return res.status(400).json({ error: 'Duration must be between 1 and 300 minutes.' });
      }
      test.durationMinutes = d;
    }
    if (req.body?.registeredStudents !== undefined) {
      const reg = parseRegisteredStudents(req.body.registeredStudents);
      if (reg.length === 0) {
        return res.status(400).json({ error: 'At least one registered student is required.' });
      }
      test.registeredStudents = reg;
    }
    if (req.body?.questions !== undefined) {
      const subCount = await TestSubmission.countDocuments({ testId: test._id });
      if (subCount > 0) {
        return res.status(400).json({
          error: 'Questions cannot be modified after students have started attempting this test.',
        });
      }
      let questions;
      try {
        questions = parseQuestions(req.body.questions);
      } catch (qErr) {
        return res.status(400).json({ error: qErr.message });
      }
      if (questions.length === 0) {
        return res.status(400).json({ error: 'At least one question is required.' });
      }
      test.questions = questions;
      test.totalMarks = Math.round(questions.reduce((sum, q) => sum + q.marks, 0) * 100) / 100;
    }

    await test.save();
    return res.status(200).json({ test, message: 'Online test updated.' });
  } catch (err) {
    console.error('[ONLINE_TEST update]', err);
    return res.status(500).json({ error: 'Failed to update online test.' });
  }
}

export async function adminDeleteOnlineTest(req, res) {
  try {
    const deleted = await OnlineTest.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Online test not found.' });
    await TestSubmission.deleteMany({ testId: deleted._id });
    return res.status(200).json({ message: 'Online test and its submissions deleted.' });
  } catch (err) {
    console.error('[ONLINE_TEST delete]', err);
    return res.status(500).json({ error: 'Failed to delete online test.' });
  }
}

export async function adminGetSubmissions(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid test ID.' });
    }
    const test = await OnlineTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ error: 'Online test not found.' });

    const submissions = await TestSubmission.find({ testId: test._id })
      .sort({ totalAwarded: -1, submittedAt: 1 })
      .lean();

    const subByEmail = new Map(submissions.map((s) => [normalizeEmail(s.studentEmail), s]));

    const roster = (test.registeredStudents || []).map((rs) => ({
      name: rs.name,
      email: rs.email,
      submission: subByEmail.get(normalizeEmail(rs.email)) || null,
    }));

    return res.status(200).json({ test, roster, submissions });
  } catch (err) {
    console.error('[ONLINE_TEST submissions]', err);
    return res.status(500).json({ error: 'Failed to load test submissions.' });
  }
}

export async function adminGradeSubmission(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.submissionId)) {
      return res.status(400).json({ error: 'Invalid submission ID.' });
    }
    const submission = await TestSubmission.findById(req.params.submissionId);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    const test = await OnlineTest.findById(submission.testId).lean();
    if (!test) return res.status(404).json({ error: 'Parent test not found.' });

    const qMap = new Map(test.questions.map((q) => [String(q._id), q]));
    const gradeUpdates = Array.isArray(req.body?.grades) ? req.body.grades : [];
    const gradeMap = new Map(gradeUpdates.map((g) => [String(g.questionId), g]));

    let autoMarks = 0;
    let manualMarks = 0;

    for (const ans of submission.answers) {
      const q = qMap.get(String(ans.questionId));
      if (!q) continue;
      if (q.type === 'short_answer') {
        const g = gradeMap.get(String(ans.questionId));
        if (g !== undefined) {
          const val = Number(g.marksAwarded);
          if (!Number.isFinite(val) || val < 0 || val > q.marks) {
            return res.status(400).json({
              error: `Marks for "${q.prompt.slice(0, 40)}" must be between 0 and ${q.marks}.`,
            });
          }
          ans.marksAwarded = Math.round(val * 100) / 100;
          ans.feedback = sanitizeString(g.feedback, 600);
        }
        manualMarks += Number(ans.marksAwarded || 0);
      } else {
        autoMarks += Number(ans.marksAwarded || 0);
      }
    }

    submission.autoMarks = Math.round(autoMarks * 100) / 100;
    submission.manualMarks = Math.round(manualMarks * 100) / 100;
    submission.totalAwarded = Math.round((autoMarks + manualMarks) * 100) / 100;
    submission.teacherRemarks = sanitizeString(req.body?.teacherRemarks, 1000);
    submission.needsManualReview = false;
    submission.status = 'graded';
    submission.gradedAt = new Date();
    await submission.save();

    return res.status(200).json({
      submission,
      message: `Evaluation saved for ${submission.studentName} (${submission.totalAwarded} / ${submission.maxMarks}).`,
    });
  } catch (err) {
    console.error('[ONLINE_TEST grade]', err);
    return res.status(500).json({ error: 'Failed to save marks.' });
  }
}

export async function adminTogglePublishMarks(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid test ID.' });
    }
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ error: 'Online test not found.' });

    const nextState =
      req.body?.marksPublished !== undefined
        ? Boolean(req.body.marksPublished)
        : !test.marksPublished;

    test.marksPublished = nextState;
    test.publishedAt = nextState ? new Date() : null;
    await test.save();

    return res.status(200).json({
      marksPublished: test.marksPublished,
      message: test.marksPublished
        ? `Marks published! Students can now view their scores for "${test.title}".`
        : `Marks hidden from students for "${test.title}".`,
    });
  } catch (err) {
    console.error('[ONLINE_TEST publish]', err);
    return res.status(500).json({ error: 'Failed to toggle marks visibility.' });
  }
}

// ==================== STUDENT ENDPOINTS ====================

export async function studentListMyOnlineTests(req, res) {
  try {
    const email = normalizeEmail(req.user.email);
    const tests = await OnlineTest.find({ 'registeredStudents.email': email })
      .sort({ startTime: -1, createdAt: -1 })
      .lean();

    const testIds = tests.map((t) => t._id);
    const mySubs =
      testIds.length > 0
        ? await TestSubmission.find({ testId: { $in: testIds }, studentEmail: email }).lean()
        : [];
    const subMap = new Map(mySubs.map((s) => [String(s.testId), s]));

    // For published tests, compute student's rank & class stats
    const publishedIds = tests.filter((t) => t.marksPublished).map((t) => t._id);
    const allPublishedSubs =
      publishedIds.length > 0
        ? await TestSubmission.find({
            testId: { $in: publishedIds },
            status: { $in: ['submitted', 'graded'] },
          })
            .select('testId studentEmail totalAwarded maxMarks')
            .sort({ totalAwarded: -1 })
            .lean()
        : [];

    const statsByTest = new Map();
    for (const s of allPublishedSubs) {
      const k = String(s.testId);
      if (!statsByTest.has(k)) statsByTest.set(k, []);
      statsByTest.get(k).push(s);
    }

    const nowMs = Date.now();
    const payload = tests.map((t) => {
      const phase = computeTestPhase(t, nowMs);
      const sub = subMap.get(String(t._id)) || null;

      let myStatus = 'upcoming';
      if (sub) {
        if (sub.status === 'in_progress') {
          myStatus = nowMs > new Date(sub.expiresAt).getTime() ? 'submitted' : 'in_progress';
        } else {
          myStatus = t.marksPublished ? 'published' : 'submitted';
        }
      } else if (phase === 'live') {
        myStatus = 'available';
      } else if (phase === 'closed') {
        myStatus = 'missed';
      }

      // Strictly hide questions, answers, and marks before publish!
      let publishedResult = null;
      if (t.marksPublished && sub && sub.status !== 'in_progress') {
        const boardList = statsByTest.get(String(t._id)) || [];
        const rankIdx = boardList.findIndex((x) => normalizeEmail(x.studentEmail) === email);
        const highest = boardList.length
          ? Math.max(...boardList.map((x) => Number(x.totalAwarded) || 0))
          : null;
        const average = boardList.length
          ? Number(
              (
                boardList.reduce((sum, x) => sum + (Number(x.totalAwarded) || 0), 0) /
                boardList.length
              ).toFixed(1)
            )
          : null;

        publishedResult = {
          totalAwarded: sub.totalAwarded,
          maxMarks: sub.maxMarks || t.totalMarks,
          percentage:
            (sub.maxMarks || t.totalMarks) > 0
              ? Math.round((sub.totalAwarded / (sub.maxMarks || t.totalMarks)) * 100)
              : 0,
          autoMarks: sub.autoMarks,
          manualMarks: sub.manualMarks,
          teacherRemarks: sub.teacherRemarks || '',
          rank: rankIdx >= 0 ? rankIdx + 1 : null,
          participants: boardList.length,
          highest,
          average,
        };
      }

      return {
        _id: t._id,
        title: t.title,
        board: t.board,
        subject: t.subject,
        description: t.description,
        startTime: t.startTime,
        endTime: t.endTime,
        durationMinutes: t.durationMinutes,
        totalMarks: t.totalMarks,
        questionCount: t.questions?.length || 0,
        hasShortAnswer: (t.questions || []).some((q) => q.type === 'short_answer'),
        marksPublished: Boolean(t.marksPublished),
        phase,
        myStatus,
        submittedAt: sub?.submittedAt || null,
        expiresAt: sub?.status === 'in_progress' ? sub.expiresAt : null,
        publishedResult,
      };
    });

    return res.status(200).json({ tests: payload, serverTime: new Date(nowMs).toISOString() });
  } catch (err) {
    console.error('[ONLINE_TEST studentList]', err);
    return res.status(500).json({ error: 'Failed to load your online tests.' });
  }
}

export async function studentStartOrResumeTest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid test ID.' });
    }
    const test = await OnlineTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ error: 'Online test not found.' });

    const email = normalizeEmail(req.user.email);
    if (!isStudentRegistered(test, email)) {
      return res.status(403).json({ error: 'You are not registered for this test.' });
    }

    const nowMs = Date.now();
    const startMs = new Date(test.startTime).getTime();
    if (nowMs < startMs) {
      return res.status(403).json({
        error: 'This test has not started yet. Questions unlock automatically at the scheduled start time.',
      });
    }

    let sub = await TestSubmission.findOne({ testId: test._id, studentEmail: email });
    if (sub && sub.status !== 'in_progress') {
      return res.status(409).json({
        error: 'You have already submitted this test.',
      });
    }

    const endMs = test.endTime ? new Date(test.endTime).getTime() : null;
    if (!sub) {
      if (endMs && nowMs > endMs) {
        return res.status(403).json({ error: 'The window for this test has already closed.' });
      }
      const rawExpiry = nowMs + test.durationMinutes * 60 * 1000;
      const expiresAt = new Date(endMs ? Math.min(rawExpiry, endMs) : rawExpiry);

      sub = await TestSubmission.create({
        testId: test._id,
        studentId: req.user._id,
        studentEmail: email,
        studentName: req.user.name || email.split('@')[0],
        status: 'in_progress',
        startedAt: new Date(nowMs),
        expiresAt,
        maxMarks: test.totalMarks,
        answers: [],
      });
    } else if (nowMs > sub.expiresAt.getTime() + 60_000) {
      // Auto-finalize stale expired attempt with empty/saved answers
      const graded = gradeSubmission(test, sub.answers);
      Object.assign(sub, graded, { submittedAt: sub.expiresAt });
      await sub.save();
      return res.status(409).json({
        error: 'Your test time has expired and your attempt has been finalized.',
      });
    }

    // Strip ALL answer keys and rubrics before sending questions to student!
    const safeQuestions = (test.questions || []).map((q) => ({
      _id: q._id,
      type: q.type,
      prompt: q.prompt,
      marks: q.marks,
      options: q.type === 'mcq' ? q.options : [],
    }));

    return res.status(200).json({
      test: {
        _id: test._id,
        title: test.title,
        board: test.board,
        subject: test.subject,
        description: test.description,
        durationMinutes: test.durationMinutes,
        totalMarks: test.totalMarks,
        questions: safeQuestions,
      },
      attempt: {
        startedAt: sub.startedAt,
        expiresAt: sub.expiresAt,
        serverTime: new Date(nowMs).toISOString(),
        savedAnswers: sub.answers.map((a) => ({
          questionId: String(a.questionId),
          selectedIndex: a.selectedIndex,
          textAnswer: a.textAnswer,
        })),
      },
    });
  } catch (err) {
    console.error('[ONLINE_TEST start]', err);
    return res.status(500).json({ error: 'Failed to start test.' });
  }
}

export async function studentSubmitTest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid test ID.' });
    }
    const test = await OnlineTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ error: 'Online test not found.' });

    const email = normalizeEmail(req.user.email);
    if (!isStudentRegistered(test, email)) {
      return res.status(403).json({ error: 'You are not registered for this test.' });
    }

    const sub = await TestSubmission.findOne({ testId: test._id, studentEmail: email });
    if (!sub) {
      return res.status(400).json({ error: 'No active test attempt found. Please start the test first.' });
    }
    if (sub.status !== 'in_progress') {
      return res.status(409).json({ error: 'This test has already been submitted.' });
    }

    const graded = gradeSubmission(test, req.body?.answers);
    sub.answers = graded.answers;
    sub.autoMarks = graded.autoMarks;
    sub.manualMarks = graded.manualMarks;
    sub.totalAwarded = graded.totalAwarded;
    sub.maxMarks = graded.maxMarks;
    sub.needsManualReview = graded.needsManualReview;
    sub.status = graded.status;
    sub.submittedAt = new Date();
    await sub.save();

    // NEVER return marks/answers on submit — teacher publishes marks later!
    return res.status(200).json({
      submitted: true,
      submittedAt: sub.submittedAt,
      message: 'Test finished and submitted! Your marks will appear here once published by your teacher.',
    });
  } catch (err) {
    console.error('[ONLINE_TEST submit]', err);
    return res.status(500).json({ error: 'Failed to submit test.' });
  }
}

export async function studentGetPublishedResult(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid test ID.' });
    }
    const test = await OnlineTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ error: 'Online test not found.' });

    if (!test.marksPublished) {
      return res.status(403).json({
        error: 'Marks for this test have not been published yet by your teacher.',
      });
    }

    const email = normalizeEmail(req.user.email);
    const sub = await TestSubmission.findOne({
      testId: test._id,
      studentEmail: email,
      status: { $in: ['submitted', 'graded'] },
    }).lean();
    if (!sub) return res.status(404).json({ error: 'No submission found for your account.' });

    const ansMap = new Map(sub.answers.map((a) => [String(a.questionId), a]));
    const breakdown = (test.questions || []).map((q) => {
      const a = ansMap.get(String(q._id)) || {};
      return {
        _id: q._id,
        type: q.type,
        prompt: q.prompt,
        marks: q.marks,
        options: q.type === 'mcq' ? q.options : [],
        correctIndex: q.type === 'mcq' ? q.correctIndex : null,
        correctAnswer: q.type === 'fill_blank' ? q.correctAnswer : '',
        selectedIndex: a.selectedIndex ?? null,
        textAnswer: a.textAnswer || '',
        isCorrect: a.isCorrect ?? null,
        marksAwarded: a.marksAwarded ?? 0,
        feedback: a.feedback || '',
      };
    });

    const boardList = await TestSubmission.find({
      testId: test._id,
      status: { $in: ['submitted', 'graded'] },
    })
      .select('studentEmail totalAwarded')
      .sort({ totalAwarded: -1 })
      .lean();
    const rankIdx = boardList.findIndex((x) => normalizeEmail(x.studentEmail) === email);

    return res.status(200).json({
      title: test.title,
      board: test.board,
      subject: test.subject,
      submittedAt: sub.submittedAt,
      totalAwarded: sub.totalAwarded,
      maxMarks: sub.maxMarks || test.totalMarks,
      percentage:
        (sub.maxMarks || test.totalMarks) > 0
          ? Math.round((sub.totalAwarded / (sub.maxMarks || test.totalMarks)) * 100)
          : 0,
      autoMarks: sub.autoMarks,
      manualMarks: sub.manualMarks,
      teacherRemarks: sub.teacherRemarks || '',
      rank: rankIdx >= 0 ? rankIdx + 1 : null,
      participants: boardList.length,
      breakdown,
    });
  } catch (err) {
    console.error('[ONLINE_TEST result]', err);
    return res.status(500).json({ error: 'Failed to load published result.' });
  }
}
