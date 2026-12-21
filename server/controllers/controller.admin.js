import mongoose from 'mongoose';
import { User } from '../models/model.user.js';
import { Enrollment } from '../models/model.enrollment.js';
import { MaterialEnrollment } from '../models/model.materialEnrollment.js';
import { VideoEnrollment } from '../models/model.videoEnrollment.js';
import { Attendance } from '../models/model.attendance.js';
import { OnlineTest } from '../models/model.onlineTest.js';
import { TestSubmission } from '../models/model.testSubmission.js';
import { normalizeEmail, parseFeeNumber, sanitizeString } from '../utils/util.validators.js';

function effectiveAmount(grant, feeLabel) {
  if (grant.amountPaid !== null && grant.amountPaid !== undefined && Number.isFinite(Number(grant.amountPaid))) {
    return Number(grant.amountPaid);
  }
  if (grant.listedPrice !== null && grant.listedPrice !== undefined && Number.isFinite(Number(grant.listedPrice))) {
    return Number(grant.listedPrice);
  }
  return parseFeeNumber(feeLabel) ?? 0;
}

/**
 * Admin overview of all registered students, their purchased courses & paid study materials
 * (with per-student effective price paid), attendance stats, online test progress, and total revenue.
 */
export async function adminGetStudentsAndRevenue(_req, res) {
  try {
    const [students, courseEnrollments, materialGrants, videoGrants, attendanceDocs, publishedTests] =
      await Promise.all([
        User.find({ role: 'student' }).sort({ createdAt: -1 }).lean(),
        Enrollment.find()
          .populate('courseId', 'title board level feeLabel')
          .sort({ grantedAt: -1 })
          .lean(),
        MaterialEnrollment.find()
          .populate('materialId', 'title board level feeLabel isFree')
          .sort({ grantedAt: -1 })
          .lean(),
        VideoEnrollment.find()
          .populate('chapterId', 'title board feeLabel')
          .populate('videoId', 'title board feeLabel')
          .sort({ grantedAt: -1 })
          .lean(),
        Attendance.find().sort({ date: -1 }).lean(),
        OnlineTest.find({ marksPublished: true }).select('_id title totalMarks').lean(),
      ]);

    const publishedIds = publishedTests.map((t) => t._id);
    const submissions =
      publishedIds.length > 0
        ? await TestSubmission.find({
            testId: { $in: publishedIds },
            status: { $in: ['submitted', 'graded'] },
          })
            .select('testId studentEmail totalAwarded maxMarks')
            .lean()
        : [];

    // Build student map (include registered users + any emails that received grants or attendance)
    const studentMap = new Map();
    for (const u of students) {
      const email = normalizeEmail(u.email);
      studentMap.set(email, {
        _id: String(u._id),
        name: u.name,
        email,
        phone: u.phone || '',
        board: u.board || '',
        studentClass: u.studentClass || '',
        isEmailVerified: Boolean(u.isEmailVerified),
        isRegisteredAccount: true,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        courses: [],
        materials: [],
        videos: [],
        totalPaid: 0,
        attendance: { present: 0, late: 0, absent: 0, total: 0, percentage: null },
        tests: { taken: 0, avgPercent: null },
      });
    }

    const ensureEmail = (email, fallbackName = '') => {
      const norm = normalizeEmail(email);
      if (!studentMap.has(norm)) {
        studentMap.set(norm, {
          _id: null,
          name: fallbackName || norm.split('@')[0],
          email: norm,
          phone: '',
          board: '',
          studentClass: '',
          isEmailVerified: false,
          isRegisteredAccount: false,
          createdAt: null,
          lastLoginAt: null,
          courses: [],
          materials: [],
          videos: [],
          totalPaid: 0,
          attendance: { present: 0, late: 0, absent: 0, total: 0, percentage: null },
          tests: { taken: 0, avgPercent: null },
        });
      }
      return studentMap.get(norm);
    };

    let courseRevenue = 0;
    let materialRevenue = 0;
    let videoRevenue = 0;
    let customPriceCount = 0;

    for (const en of courseEnrollments) {
      if (!en.courseId) continue;
      const st = ensureEmail(en.email);
      const listed = en.listedPrice ?? parseFeeNumber(en.courseId.feeLabel) ?? 0;
      const paid = effectiveAmount(en, en.courseId.feeLabel);
      const isCustom = en.amountPaid !== null && en.amountPaid !== undefined;
      if (isCustom) customPriceCount += 1;
      courseRevenue += paid;
      st.totalPaid += paid;
      st.courses.push({
        enrollmentId: String(en._id),
        courseId: String(en.courseId._id),
        title: en.courseId.title,
        board: en.courseId.board,
        feeLabel: en.courseId.feeLabel,
        listedPrice: listed,
        amountPaid: paid,
        isCustomPrice: isCustom,
        note: en.note || '',
        grantedAt: en.grantedAt,
      });
    }

    for (const g of materialGrants) {
      if (!g.materialId) continue;
      const st = ensureEmail(g.email);
      const listed = g.listedPrice ?? parseFeeNumber(g.materialId.feeLabel) ?? 0;
      const paid = effectiveAmount(g, g.materialId.feeLabel);
      const isCustom = g.amountPaid !== null && g.amountPaid !== undefined;
      if (isCustom) customPriceCount += 1;
      materialRevenue += paid;
      st.totalPaid += paid;
      st.materials.push({
        grantId: String(g._id),
        materialId: String(g.materialId._id),
        title: g.materialId.title,
        board: g.materialId.board,
        feeLabel: g.materialId.feeLabel,
        listedPrice: listed,
        amountPaid: paid,
        isCustomPrice: isCustom,
        note: g.note || '',
        grantedAt: g.grantedAt,
      });
    }

    for (const g of videoGrants) {
      const targetDoc = g.targetType === 'chapter' ? g.chapterId : g.videoId;
      if (!targetDoc) continue;
      const st = ensureEmail(g.email);
      const listed = g.listedPrice ?? parseFeeNumber(targetDoc.feeLabel) ?? 0;
      const paid = effectiveAmount(g, targetDoc.feeLabel);
      const isCustom = g.amountPaid !== null && g.amountPaid !== undefined;
      if (isCustom) customPriceCount += 1;
      videoRevenue += paid;
      st.totalPaid += paid;
      st.videos.push({
        grantId: String(g._id),
        targetType: g.targetType,
        title: targetDoc.title,
        board: targetDoc.board,
        feeLabel: targetDoc.feeLabel,
        listedPrice: listed,
        amountPaid: paid,
        isCustomPrice: isCustom,
        note: g.note || '',
        grantedAt: g.grantedAt,
      });
    }

    for (const doc of attendanceDocs) {
      for (const r of doc.records || []) {
        const st = ensureEmail(r.studentEmail, r.studentName);
        st.attendance.total += 1;
        if (r.status === 'present') st.attendance.present += 1;
        else if (r.status === 'late') st.attendance.late += 1;
        else st.attendance.absent += 1;
      }
    }

    for (const st of studentMap.values()) {
      if (st.attendance.total > 0) {
        st.attendance.percentage = Math.round(
          ((st.attendance.present + st.attendance.late) / st.attendance.total) * 100
        );
      }
      st.totalPaid = Math.round(st.totalPaid * 100) / 100;
    }

    const testPctByEmail = new Map();
    for (const s of submissions) {
      const em = normalizeEmail(s.studentEmail);
      const max = Number(s.maxMarks) || 0;
      if (max <= 0) continue;
      const pct = (Number(s.totalAwarded) / max) * 100;
      if (!testPctByEmail.has(em)) testPctByEmail.set(em, []);
      testPctByEmail.get(em).push(pct);
    }
    for (const [em, pcts] of testPctByEmail.entries()) {
      if (studentMap.has(em)) {
        const st = studentMap.get(em);
        st.tests.taken = pcts.length;
        st.tests.avgPercent = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
      }
    }

    const allStudents = Array.from(studentMap.values());
    const registeredCount = students.length;
    const totalRevenue = Math.round((courseRevenue + materialRevenue + videoRevenue) * 100) / 100;

    return res.status(200).json({
      summary: {
        registeredStudents: registeredCount,
        totalTrackedProfiles: allStudents.length,
        courseGrants: courseEnrollments.filter((e) => e.courseId).length,
        materialGrants: materialGrants.filter((g) => g.materialId).length,
        videoGrants: videoGrants.filter((g) => (g.targetType === 'chapter' ? g.chapterId : g.videoId)).length,
        courseRevenue: Math.round(courseRevenue * 100) / 100,
        materialRevenue: Math.round(materialRevenue * 100) / 100,
        videoRevenue: Math.round(videoRevenue * 100) / 100,
        totalRevenue,
        customPriceCount,
        attendanceDays: attendanceDocs.length,
      },
      students: allStudents,
    });
  } catch (err) {
    console.error('[ADMIN studentsRevenue]', err);
    return res.status(500).json({ error: 'Failed to load students and revenue data.' });
  }
}

/**
 * Updates the custom amount paid by ONE specific student for a course enrollment.
 * Never modifies the Course's listed price or other students' payments.
 */
export async function adminUpdateCourseEnrollmentPrice(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.enrollmentId)) {
      return res.status(400).json({ error: 'Invalid enrollment ID.' });
    }
    const raw = req.body?.amountPaid;
    const amountPaid = raw === null || raw === '' ? null : Number(raw);
    if (amountPaid !== null && (!Number.isFinite(amountPaid) || amountPaid < 0)) {
      return res.status(400).json({ error: 'Please enter a valid non-negative price amount.' });
    }

    const en = await Enrollment.findById(req.params.enrollmentId);
    if (!en) return res.status(404).json({ error: 'Enrollment record not found.' });

    en.amountPaid = amountPaid === null ? null : Math.round(amountPaid * 100) / 100;
    if (req.body?.note !== undefined) {
      en.note = sanitizeString(req.body.note, 200);
    }
    await en.save();

    return res.status(200).json({
      enrollment: en,
      message: `Updated price paid for ${en.email} to ₹${en.amountPaid ?? 0}.`,
    });
  } catch (err) {
    console.error('[ADMIN updateCoursePrice]', err);
    return res.status(500).json({ error: 'Failed to update student course price.' });
  }
}

/**
 * Updates the custom amount paid by ONE specific student for a paid study material grant.
 */
export async function adminUpdateMaterialGrantPrice(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.grantId)) {
      return res.status(400).json({ error: 'Invalid grant ID.' });
    }
    const raw = req.body?.amountPaid;
    const amountPaid = raw === null || raw === '' ? null : Number(raw);
    if (amountPaid !== null && (!Number.isFinite(amountPaid) || amountPaid < 0)) {
      return res.status(400).json({ error: 'Please enter a valid non-negative price amount.' });
    }

    const grant = await MaterialEnrollment.findById(req.params.grantId);
    if (!grant) return res.status(404).json({ error: 'Study material grant not found.' });

    grant.amountPaid = amountPaid === null ? null : Math.round(amountPaid * 100) / 100;
    if (req.body?.note !== undefined) {
      grant.note = sanitizeString(req.body.note, 200);
    }
    await grant.save();

    return res.status(200).json({
      grant,
      message: `Updated price paid for ${grant.email} to ₹${grant.amountPaid ?? 0}.`,
    });
  } catch (err) {
    console.error('[ADMIN updateMaterialPrice]', err);
    return res.status(500).json({ error: 'Failed to update student material price.' });
  }
}

/**
 * Updates the custom amount paid by ONE specific student for a video chapter or standalone video grant.
 */
export async function adminUpdateVideoGrantPrice(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.grantId)) {
      return res.status(400).json({ error: 'Invalid video grant ID.' });
    }
    const raw = req.body?.amountPaid;
    const amountPaid = raw === null || raw === '' ? null : Number(raw);
    if (amountPaid !== null && (!Number.isFinite(amountPaid) || amountPaid < 0)) {
      return res.status(400).json({ error: 'Please enter a valid non-negative price amount.' });
    }

    const grant = await VideoEnrollment.findById(req.params.grantId);
    if (!grant) return res.status(404).json({ error: 'Video access grant not found.' });

    grant.amountPaid = amountPaid === null ? null : Math.round(amountPaid * 100) / 100;
    if (req.body?.note !== undefined) {
      grant.note = sanitizeString(req.body.note, 200);
    }
    await grant.save();

    return res.status(200).json({
      grant,
      message: `Updated video price paid for ${grant.email} to ₹${grant.amountPaid ?? 0}.`,
    });
  } catch (err) {
    console.error('[ADMIN updateVideoPrice]', err);
    return res.status(500).json({ error: 'Failed to update student video price.' });
  }
}

// ==================== ATTENDANCE ====================

export async function adminGetAttendanceByDate(req, res) {
  try {
    const date = String(req.query.date || new Date().toISOString().slice(0, 10)).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
    }

    const [doc, students, recentDocs] = await Promise.all([
      Attendance.findOne({ date }).lean(),
      User.find({ role: 'student' }).select('name email studentClass board').sort({ name: 1 }).lean(),
      Attendance.find().select('date batchLabel records').sort({ date: -1 }).limit(30).lean(),
    ]);

    const recordMap = new Map(
      (doc?.records || []).map((r) => [normalizeEmail(r.studentEmail), r])
    );

    // Include registered students + any manually added records from that date
    const seen = new Set();
    const rows = [];
    for (const s of students) {
      const em = normalizeEmail(s.email);
      seen.add(em);
      const existing = recordMap.get(em);
      rows.push({
        studentEmail: em,
        studentName: existing?.studentName || s.name,
        studentClass: s.studentClass || '',
        board: s.board || '',
        status: existing?.status || 'present',
        note: existing?.note || '',
      });
    }
    for (const r of doc?.records || []) {
      const em = normalizeEmail(r.studentEmail);
      if (seen.has(em)) continue;
      rows.push({
        studentEmail: em,
        studentName: r.studentName,
        studentClass: '',
        board: '',
        status: r.status || 'present',
        note: r.note || '',
      });
    }

    const history = recentDocs.map((d) => {
      const recs = d.records || [];
      return {
        date: d.date,
        batchLabel: d.batchLabel || '',
        total: recs.length,
        present: recs.filter((r) => r.status === 'present').length,
        late: recs.filter((r) => r.status === 'late').length,
        absent: recs.filter((r) => r.status === 'absent').length,
      };
    });

    return res.status(200).json({
      date,
      exists: Boolean(doc),
      batchLabel: doc?.batchLabel || '',
      rows,
      history,
    });
  } catch (err) {
    console.error('[ATTENDANCE get]', err);
    return res.status(500).json({ error: 'Failed to load attendance sheet.' });
  }
}

export async function adminSaveAttendance(req, res) {
  try {
    const date = String(req.body?.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
    }
    const batchLabel = sanitizeString(req.body?.batchLabel, 120);
    const rawRecords = Array.isArray(req.body?.records) ? req.body.records : [];

    const seen = new Set();
    const records = [];
    for (const r of rawRecords) {
      const email = normalizeEmail(r?.studentEmail);
      if (!email || seen.has(email)) continue;
      seen.add(email);
      const status = ['present', 'absent', 'late'].includes(r?.status) ? r.status : 'present';
      records.push({
        studentEmail: email,
        studentName: sanitizeString(r?.studentName, 120) || email.split('@')[0],
        status,
        note: sanitizeString(r?.note, 160),
      });
    }

    const doc = await Attendance.findOneAndUpdate(
      { date },
      { date, batchLabel, records, markedBy: req.user._id },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      attendance: doc,
      message: `Attendance saved for ${date} (${records.length} student${records.length === 1 ? '' : 's'}).`,
    });
  } catch (err) {
    console.error('[ATTENDANCE save]', err);
    return res.status(500).json({ error: 'Failed to save attendance.' });
  }
}

// ==================== STUDENT: MY ATTENDANCE ====================

export async function studentGetMyAttendance(req, res) {
  try {
    const email = normalizeEmail(req.user.email);
    const docs = await Attendance.find({ 'records.studentEmail': email })
      .sort({ date: -1 })
      .limit(90)
      .lean();

    const entries = [];
    let present = 0;
    let late = 0;
    let absent = 0;

    for (const d of docs) {
      const rec = (d.records || []).find((r) => normalizeEmail(r.studentEmail) === email);
      if (!rec) continue;
      if (rec.status === 'present') present += 1;
      else if (rec.status === 'late') late += 1;
      else absent += 1;
      entries.push({
        date: d.date,
        batchLabel: d.batchLabel || '',
        status: rec.status,
        note: rec.note || '',
      });
    }

    const total = entries.length;
    const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : null;

    return res.status(200).json({
      summary: { present, late, absent, total, percentage },
      entries,
    });
  } catch (err) {
    console.error('[ATTENDANCE student]', err);
    return res.status(500).json({ error: 'Failed to load your attendance.' });
  }
}
