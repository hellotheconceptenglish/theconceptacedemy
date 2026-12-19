import mongoose from 'mongoose';
import { Test } from '../models/model.test.js';
import {
  TESTS_DIR,
  deleteFileQuietly,
  resolveSafeStoragePath,
  verifyPdfMagicBytes,
} from '../utils/util.pdf.js';
import {
  evictStoredPdfCache,
  getCleanPdfBytes,
  getStoredPdfPageCount,
  renderProtectedPageWebp,
} from '../utils/util.pdfRenderer.js';
import {
  deleteStoredPdfQuietly,
  persistUploadedPdf,
  storedPdfExistsLocallyOrOnDrive,
} from '../utils/util.storage.js';
import {
  normalizeEmail,
  parseResultsList,
  sanitizeString,
} from '../utils/util.validators.js';

function formatTestSummary(test, viewerUser = null) {
  const results = Array.isArray(test.results) ? test.results : [];
  let myResult = null;
  if (viewerUser && viewerUser.role === 'student') {
    const viewerEmail = normalizeEmail(viewerUser.email);
    const viewerName = String(viewerUser.name || '').trim().toLowerCase();
    myResult =
      results.find((r) => r.email && normalizeEmail(r.email) === viewerEmail) ||
      results.find(
        (r) => String(r.studentName || '').trim().toLowerCase() === viewerName
      ) ||
      null;
  }

  const highest = results.length
    ? Math.max(...results.map((r) => Number(r.marks) || 0))
    : null;
  const average = results.length
    ? Number(
        (
          results.reduce((acc, r) => acc + (Number(r.marks) || 0), 0) /
          results.length
        ).toFixed(1)
      )
    : null;

  return {
    _id: test._id,
    title: test.title,
    board: test.board,
    subject: test.subject,
    testDate: test.testDate,
    totalMarks: test.totalMarks,
    description: test.description,
    hasQuestionPdf: Boolean(test.questionOriginalName),
    questionOriginalName: test.questionOriginalName || '',
    hasAnswerPdf: Boolean(test.answerOriginalName),
    answerOriginalName: test.answerOriginalName || '',
    showResultsPublicly: test.showResultsPublicly !== false,
    results: results.map((r) => ({
      studentName: r.studentName,
      email: viewerUser?.role === 'admin' ? r.email || '' : undefined,
      marks: r.marks,
      remarks: r.remarks || '',
    })),
    myResult: myResult
      ? { studentName: myResult.studentName, marks: myResult.marks, remarks: myResult.remarks || '' }
      : null,
    stats: {
      participants: results.length,
      highest,
      average,
    },
    createdAt: test.createdAt,
  };
}

export async function listPublicTests(_req, res) {
  try {
    const tests = await Test.find({ showResultsPublicly: true })
      .sort({ testDate: -1, createdAt: -1 })
      .limit(40)
      .lean();

    return res.status(200).json({
      tests: tests.map((t) => formatTestSummary(t, null)),
    });
  } catch (err) {
    console.error('[TESTS public]', err);
    return res.status(500).json({ error: 'Failed to load mock tests.' });
  }
}

export async function listAuthenticatedTests(req, res) {
  try {
    const tests = await Test.find().sort({ testDate: -1, createdAt: -1 }).limit(100).lean();
    return res.status(200).json({
      tests: tests.map((t) => formatTestSummary(t, req.user)),
    });
  } catch (err) {
    console.error('[TESTS list]', err);
    return res.status(500).json({ error: 'Failed to load tests.' });
  }
}

export async function getTestViewMeta(req, res) {
  try {
    const { id, kind } = req.params;
    if (!mongoose.isValidObjectId(id) || (kind !== 'question' && kind !== 'answer')) {
      return res.status(400).json({ error: 'Invalid test document request.' });
    }

    const test = await Test.findById(id)
      .select('+questionPdfFilename +answerPdfFilename')
      .lean();
    if (!test) return res.status(404).json({ error: 'Test not found.' });

    const filename = kind === 'question' ? test.questionPdfFilename : test.answerPdfFilename;
    if (!filename) {
      return res.status(404).json({
        error:
          kind === 'question'
            ? 'No Question Paper PDF has been uploaded for this test.'
            : 'No Answer Sheet PDF has been uploaded for this test yet.',
      });
    }

    if (!storedPdfExistsLocallyOrOnDrive({ bucket: 'tests', ref: filename })) {
      return res.status(404).json({ error: 'Test document is unavailable in storage.' });
    }

    const totalPages = await getStoredPdfPageCount({ bucket: 'tests', ref: filename });
    return res.status(200).json({
      testId: String(test._id),
      title:
        kind === 'question'
          ? `${test.title} — Question Paper`
          : `${test.title} — Answer Sheet`,
      totalPages,
      allowedPages: totalPages,
      isPreview: false,
      downloadsDisabled: true,
      documentUrl: `/api/tests/${test._id}/document/${kind}`,
    });
  } catch (err) {
    console.error('[TESTS meta]', err);
    return res.status(500).json({ error: 'Failed to open test document.' });
  }
}

export async function streamTestDocument(req, res) {
  try {
    if (req.get('X-Concept-Viewer') !== '1') {
      return res.status(403).json({
        error: 'Direct downloads are disabled. Open this document inside the official viewer.',
      });
    }
    const { id, kind } = req.params;
    if (!mongoose.isValidObjectId(id) || (kind !== 'question' && kind !== 'answer')) {
      return res.status(400).json({ error: 'Invalid test document request.' });
    }

    const test = await Test.findById(id)
      .select('+questionPdfFilename +answerPdfFilename')
      .lean();
    if (!test) return res.status(404).json({ error: 'Test not found.' });

    const filename = kind === 'question' ? test.questionPdfFilename : test.answerPdfFilename;
    if (!filename) {
      return res.status(404).json({ error: 'PDF document not uploaded for this test.' });
    }

    if (!storedPdfExistsLocallyOrOnDrive({ bucket: 'tests', ref: filename })) {
      return res.status(404).json({ error: 'Document not found in storage.' });
    }

    const { buffer } = await getCleanPdfBytes({
      bucket: 'tests',
      ref: filename,
      maxPages: null,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'private, max-age=120');
    res.setHeader('Vary', 'Cookie');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('[TESTS document]', err);
    return res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Failed to load test document.' });
  }
}

export async function renderTestProtectedPage(req, res) {
  try {
    if (req.get('X-Concept-Viewer') !== '1') {
      return res.status(403).json({
        error: 'Direct downloads are disabled. Open this document inside the official viewer.',
      });
    }
    const { id, kind, pageNum } = req.params;
    if (!mongoose.isValidObjectId(id) || (kind !== 'question' && kind !== 'answer')) {
      return res.status(400).json({ error: 'Invalid test document request.' });
    }

    const test = await Test.findById(id)
      .select('+questionPdfFilename +answerPdfFilename')
      .lean();
    if (!test) return res.status(404).json({ error: 'Test not found.' });

    const filename = kind === 'question' ? test.questionPdfFilename : test.answerPdfFilename;
    if (!filename) {
      return res.status(404).json({ error: 'PDF document not uploaded for this test.' });
    }

    if (!storedPdfExistsLocallyOrOnDrive({ bucket: 'tests', ref: filename })) {
      return res.status(404).json({ error: 'Document not found in storage.' });
    }

    const rendered = await renderProtectedPageWebp({
      bucket: 'tests',
      ref: filename,
      pageNumber: Number(pageNum),
      scale: req.body?.scale || 1.65,
    });

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Allowed-Pages', String(rendered.totalPages));
    res.setHeader('X-Total-Pages', String(rendered.totalPages));
    res.setHeader('X-Is-Preview', 'false');
    return res.status(200).send(rendered.buffer);
  } catch (err) {
    console.error('[TESTS renderPage]', err);
    return res
      .status(err.status || 500)
      .json({ error: err.status ? err.message : 'Failed to render test page.' });
  }
}

export function blockRawTestDownload(_req, res) {
  return res.status(403).json({
    error: 'Downloading PDFs is strictly disabled. Read inside the protected viewer only.',
  });
}

function validateUploadedTestPdf(file) {
  if (!file) return true;
  const fp = resolveSafeStoragePath(TESTS_DIR, file.filename);
  return Boolean(fp && verifyPdfMagicBytes(fp));
}

function cleanupFiles(filesObj) {
  if (!filesObj) return;
  for (const key of ['questionPdf', 'answerPdf']) {
    const f = filesObj[key]?.[0];
    if (f?.filename) deleteFileQuietly(TESTS_DIR, f.filename);
  }
}

export async function adminCreateTest(req, res) {
  try {
    const title = sanitizeString(req.body?.title, 180);
    const totalMarks = Number(req.body?.totalMarks || 50);

    if (!title) {
      cleanupFiles(req.files);
      return res.status(400).json({ error: 'Test title is required.' });
    }
    if (!Number.isFinite(totalMarks) || totalMarks <= 0) {
      cleanupFiles(req.files);
      return res.status(400).json({ error: 'Total marks must be a positive number.' });
    }

    const qFile = req.files?.questionPdf?.[0] || null;
    const aFile = req.files?.answerPdf?.[0] || null;

    if (!validateUploadedTestPdf(qFile) || !validateUploadedTestPdf(aFile)) {
      cleanupFiles(req.files);
      return res.status(400).json({ error: 'One or more uploaded files are not valid PDFs.' });
    }

    const parsedDate = req.body?.testDate ? new Date(req.body.testDate) : new Date();
    const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const results = parseResultsList(req.body?.results, totalMarks);

    const qRef = qFile
      ? await persistUploadedPdf({
          bucket: 'tests',
          localFilename: qFile.filename,
          originalName: qFile.originalname,
        })
      : null;
    const aRef = aFile
      ? await persistUploadedPdf({
          bucket: 'tests',
          localFilename: aFile.filename,
          originalName: aFile.originalname,
        })
      : null;

    const test = await Test.create({
      title,
      board: sanitizeString(req.body?.board, 80) || 'All Boards',
      subject: sanitizeString(req.body?.subject, 120) || 'English Language & Literature',
      testDate: validDate,
      totalMarks,
      description: sanitizeString(req.body?.description, 1000),
      questionPdfFilename: qRef,
      questionOriginalName: qFile ? sanitizeString(qFile.originalname, 180) : '',
      questionFileSize: qFile?.size || 0,
      answerPdfFilename: aRef,
      answerOriginalName: aFile ? sanitizeString(aFile.originalname, 180) : '',
      answerFileSize: aFile?.size || 0,
      results,
      showResultsPublicly:
        req.body?.showResultsPublicly !== 'false' && req.body?.showResultsPublicly !== false,
      createdBy: req.user._id,
    });

    return res.status(201).json({ test: formatTestSummary(test.toObject(), req.user) });
  } catch (err) {
    cleanupFiles(req.files);
    console.error('[TESTS create]', err);
    return res.status(500).json({ error: 'Failed to publish mock test.' });
  }
}

export async function adminUpdateTest(req, res) {
  try {
    const test = await Test.findById(req.params.id).select(
      '+questionPdfFilename +answerPdfFilename'
    );
    if (!test) {
      cleanupFiles(req.files);
      return res.status(404).json({ error: 'Test not found.' });
    }

    const qFile = req.files?.questionPdf?.[0] || null;
    const aFile = req.files?.answerPdf?.[0] || null;

    if (!validateUploadedTestPdf(qFile) || !validateUploadedTestPdf(aFile)) {
      cleanupFiles(req.files);
      return res.status(400).json({ error: 'One or more uploaded files are not valid PDFs.' });
    }

    if (qFile) {
      const oldQ = test.questionPdfFilename;
      const newQ = await persistUploadedPdf({
        bucket: 'tests',
        localFilename: qFile.filename,
        originalName: qFile.originalname,
      });
      evictStoredPdfCache({ bucket: 'tests', ref: oldQ });
      await deleteStoredPdfQuietly({ bucket: 'tests', ref: oldQ });
      test.questionPdfFilename = newQ;
      test.questionOriginalName = sanitizeString(qFile.originalname, 180);
      test.questionFileSize = qFile.size || 0;
    }
    if (aFile) {
      const oldA = test.answerPdfFilename;
      const newA = await persistUploadedPdf({
        bucket: 'tests',
        localFilename: aFile.filename,
        originalName: aFile.originalname,
      });
      evictStoredPdfCache({ bucket: 'tests', ref: oldA });
      await deleteStoredPdfQuietly({ bucket: 'tests', ref: oldA });
      test.answerPdfFilename = newA;
      test.answerOriginalName = sanitizeString(aFile.originalname, 180);
      test.answerFileSize = aFile.size || 0;
    }

    if (req.body?.title !== undefined) {
      const title = sanitizeString(req.body.title, 180);
      if (!title) return res.status(400).json({ error: 'Test title cannot be empty.' });
      test.title = title;
    }
    if (req.body?.board !== undefined) test.board = sanitizeString(req.body.board, 80);
    if (req.body?.subject !== undefined) test.subject = sanitizeString(req.body.subject, 120);
    if (req.body?.description !== undefined)
      test.description = sanitizeString(req.body.description, 1000);
    if (req.body?.testDate !== undefined) {
      const d = new Date(req.body.testDate);
      if (!Number.isNaN(d.getTime())) test.testDate = d;
    }
    if (req.body?.totalMarks !== undefined) {
      const m = Number(req.body.totalMarks);
      if (Number.isFinite(m) && m > 0) test.totalMarks = m;
    }
    if (req.body?.showResultsPublicly !== undefined) {
      test.showResultsPublicly =
        req.body.showResultsPublicly === true || req.body.showResultsPublicly === 'true';
    }
    if (req.body?.results !== undefined) {
      test.results = parseResultsList(req.body.results, test.totalMarks);
    }

    await test.save();
    return res.status(200).json({ test: formatTestSummary(test.toObject(), req.user) });
  } catch (err) {
    cleanupFiles(req.files);
    console.error('[TESTS update]', err);
    return res.status(500).json({ error: 'Failed to update mock test.' });
  }
}

export async function adminDeleteTest(req, res) {
  try {
    const test = await Test.findById(req.params.id).select(
      '+questionPdfFilename +answerPdfFilename'
    );
    if (!test) {
      return res.status(404).json({ error: 'Test not found.' });
    }
    evictStoredPdfCache({ bucket: 'tests', ref: test.questionPdfFilename });
    evictStoredPdfCache({ bucket: 'tests', ref: test.answerPdfFilename });
    await deleteStoredPdfQuietly({ bucket: 'tests', ref: test.questionPdfFilename });
    await deleteStoredPdfQuietly({ bucket: 'tests', ref: test.answerPdfFilename });
    await test.deleteOne();
    return res.status(200).json({ message: 'Mock test removed.' });
  } catch (err) {
    console.error('[TESTS delete]', err);
    return res.status(500).json({ error: 'Failed to delete mock test.' });
  }
}
