import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileQuestion,
  Lock,
  Play,
  Send,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hrs)}h ${pad(mins)}m`;
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export default function StudentOnlineTestsTab({ tests, loading, userEmail, onRefresh }) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [activeAttempt, setActiveAttempt] = useState(null); // { test, attempt }
  const [answers, setAnswers] = useState({}); // { [questionId]: { selectedIndex?, textAnswer? } }
  const [currentIdx, setCurrentIdx] = useState(0);
  const [startingId, setStartingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }
  const [resultModal, setResultModal] = useState(null);
  const [resultLoading, setResultLoading] = useState(false);
  const autoSubmittedRef = useRef(false);

  // Live 1s clock for both upcoming countdowns and active test timer
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const draftKey = activeAttempt ? `concept_test_draft_${activeAttempt.test._id}_${userEmail}` : null;
  const flushedExpiredRef = useRef(new Set());

  // Persist entire draft progress (answers + current question + expiresAt) in localStorage
  useEffect(() => {
    if (!draftKey || !activeAttempt) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          answers,
          currentIdx,
          expiresAt: activeAttempt.attempt.expiresAt,
          questionIds: (activeAttempt.test.questions || []).map((q) => String(q._id)),
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [draftKey, activeAttempt, answers, currentIdx]);

  // If the student closed the tab before time expired and returns AFTER time is up,
  // automatically submit their saved localStorage draft wholly to the server.
  useEffect(() => {
    if (!userEmail || !Array.isArray(tests) || tests.length === 0 || activeAttempt) return;
    for (const t of tests) {
      if (t.myStatus !== 'in_progress' && !(t.expiresAt && Date.now() >= new Date(t.expiresAt).getTime())) {
        continue;
      }
      const key = `concept_test_draft_${t._id}_${userEmail}`;
      if (flushedExpiredRef.current.has(key)) continue;
      let raw = null;
      try {
        raw = localStorage.getItem(key);
      } catch {
        continue;
      }
      if (!raw) continue;
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }
      const draftAnswers = parsed?.answers && typeof parsed.answers === 'object' ? parsed.answers : parsed;
      const expMs = new Date(parsed?.expiresAt || t.expiresAt || 0).getTime();
      if (!expMs || Date.now() < expMs) continue;

      flushedExpiredRef.current.add(key);
      const qIds = Array.isArray(parsed?.questionIds)
        ? parsed.questionIds
        : Object.keys(draftAnswers || {});
      const formatted = qIds.map((qId) => {
        const entry = draftAnswers?.[qId] || {};
        return {
          questionId: qId,
          selectedIndex: entry.selectedIndex !== undefined ? entry.selectedIndex : null,
          textAnswer: entry.textAnswer || '',
        };
      });
      apiRequest(`/online-tests/${t._id}/submit`, {
        method: 'POST',
        body: { answers: formatted },
      })
        .then(() => {
          try {
            localStorage.removeItem(key);
          } catch {
            // ignore
          }
          setMessage({
            type: 'success',
            text: `Time ended for "${t.title}" — your saved progress was submitted automatically. Marks will show once published by your teacher.`,
          });
          onRefresh?.();
        })
        .catch(() => {
          // leave draft intact so user can retry or see status
        });
    }
  }, [tests, userEmail, activeAttempt, onRefresh]);

  const submitAttempt = useCallback(
    async (isAuto = false) => {
      if (!activeAttempt || submitting) return;
      setSubmitting(true);
      setConfirmOpen(false);
      try {
        const formatted = (activeAttempt.test.questions || []).map((q) => {
          const entry = answers[String(q._id)] || {};
          return {
            questionId: q._id,
            selectedIndex:
              q.type === 'mcq' && entry.selectedIndex !== undefined
                ? entry.selectedIndex
                : null,
            textAnswer: q.type !== 'mcq' ? entry.textAnswer || '' : '',
          };
        });

        const res = await apiRequest(`/online-tests/${activeAttempt.test._id}/submit`, {
          method: 'POST',
          body: { answers: formatted },
        });
        if (draftKey) {
          try {
            localStorage.removeItem(draftKey);
          } catch {
            // ignore
          }
        }
        setActiveAttempt(null);
        setAnswers({});
        setMessage({
          type: 'success',
          text: isAuto
            ? 'Time ended — your test was submitted automatically! Marks will show once published by your teacher.'
            : res.message || 'Test finished and submitted! Your marks will appear once published by your teacher.',
        });
        onRefresh?.();
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setSubmitting(false);
      }
    },
    [activeAttempt, answers, draftKey, onRefresh, submitting]
  );

  // Auto-submit when timer hits 00:00
  const remainingMs = activeAttempt
    ? new Date(activeAttempt.attempt.expiresAt).getTime() - nowMs
    : 0;

  useEffect(() => {
    if (!activeAttempt) {
      autoSubmittedRef.current = false;
      return;
    }
    if (remainingMs <= 0 && !autoSubmittedRef.current && !submitting) {
      autoSubmittedRef.current = true;
      submitAttempt(true);
    }
  }, [activeAttempt, remainingMs, submitting, submitAttempt]);

  async function startTest(testId) {
    setStartingId(testId);
    setMessage(null);
    try {
      const data = await apiRequest(`/online-tests/${testId}/start`, { method: 'POST' });
      const initial = {};
      for (const s of data.attempt.savedAnswers || []) {
        initial[String(s.questionId)] = {
          selectedIndex: s.selectedIndex ?? undefined,
          textAnswer: s.textAnswer || '',
        };
      }
      // Restore saved localStorage progress (answers + current question index) if present
      let restoredIdx = 0;
      try {
        const raw = localStorage.getItem(`concept_test_draft_${testId}_${userEmail}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && parsed.answers) {
            Object.assign(initial, parsed.answers);
            if (Number.isInteger(parsed.currentIdx) && parsed.currentIdx >= 0) {
              restoredIdx = Math.min(parsed.currentIdx, Math.max(0, (data.test.questions?.length || 1) - 1));
            }
          } else if (parsed && typeof parsed === 'object') {
            Object.assign(initial, parsed);
          }
        }
      } catch {
        // ignore
      }
      autoSubmittedRef.current = false;
      setAnswers(initial);
      setCurrentIdx(restoredIdx);
      setActiveAttempt(data);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setStartingId(null);
    }
  }

  async function openPublishedResult(testId) {
    setResultLoading(true);
    setMessage(null);
    try {
      const data = await apiRequest(`/online-tests/${testId}/result`);
      setResultModal(data);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setResultLoading(false);
    }
  }

  const answeredCount = useMemo(() => {
    if (!activeAttempt) return 0;
    return (activeAttempt.test.questions || []).filter((q) => {
      const a = answers[String(q._id)];
      if (!a) return false;
      if (q.type === 'mcq') return a.selectedIndex !== undefined && a.selectedIndex !== null;
      return Boolean(String(a.textAnswer || '').trim());
    }).length;
  }, [activeAttempt, answers]);

  // ============ ACTIVE DISTRACTION-FREE TEST VIEW ============
  if (activeAttempt) {
    const questions = activeAttempt.test.questions || [];
    const currentQ = questions[currentIdx];
    const currentAns = currentQ ? answers[String(currentQ._id)] || {} : {};
    const urgent = remainingMs < 60_000;
    const warning = remainingMs < 5 * 60_000 && !urgent;

    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-paper overflow-hidden">
        {/* Sticky Timer Top Bar */}
        <div className="bg-navy-mesh text-white px-4 sm:px-6 py-3.5 border-b-4 border-gold flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-light">
              Live Online Test &bull; {activeAttempt.test.board}
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold truncate">
              {activeAttempt.test.title}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-base font-bold tabular-nums shadow ${
                urgent
                  ? 'bg-red-700 text-white animate-pulse'
                  : warning
                    ? 'bg-amber-500 text-navy-deep'
                    : 'bg-white/15 border border-gold-light/40 text-gold-light'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatCountdown(remainingMs)}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-wa px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#146340] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>Submit Test</span>
            </button>
          </div>
        </div>

        {/* Question Workspace */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 max-w-4xl w-full mx-auto space-y-6">
          {/* Question Navigator Pills */}
          <div className="rounded-xl border border-line bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {questions.map((q, i) => {
                const a = answers[String(q._id)];
                const isAnswered =
                  q.type === 'mcq'
                    ? a?.selectedIndex !== undefined && a?.selectedIndex !== null
                    : Boolean(String(a?.textAnswer || '').trim());
                return (
                  <button
                    key={q._id}
                    type="button"
                    onClick={() => setCurrentIdx(i)}
                    className={`h-8 w-8 rounded-lg text-xs font-bold tabular-nums border transition-all ${
                      i === currentIdx
                        ? 'bg-navy text-gold-light border-navy scale-105'
                        : isAnswered
                          ? 'bg-emerald-wa text-white border-emerald-wa'
                          : 'bg-paper text-slate-600 border-line hover:border-navy/40'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {answeredCount} / {questions.length} answered &bull; Saved locally
            </span>
          </div>

          {currentQ && (
            <div className="rounded-2xl border border-line bg-white p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-parchment px-3 py-1 text-xs font-bold text-navy">
                  Question {currentIdx + 1} of {questions.length} &bull;{' '}
                  {currentQ.type === 'mcq'
                    ? 'Multiple Choice'
                    : currentQ.type === 'fill_blank'
                      ? 'Fill in the Blank'
                      : 'Short Answer'}
                </span>
                <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-gold">
                  {currentQ.marks} mark{currentQ.marks === 1 ? '' : 's'}
                </span>
              </div>

              <p className="font-display text-lg sm:text-xl font-bold text-navy leading-relaxed whitespace-pre-wrap">
                {currentQ.prompt}
              </p>

              {currentQ.type === 'mcq' && (
                <div className="grid grid-cols-1 gap-3 pt-2">
                  {(currentQ.options || []).map((opt, optIdx) => {
                    const selected = Number(currentAns.selectedIndex) === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [String(currentQ._id)]: { selectedIndex: optIdx },
                          }))
                        }
                        className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
                          selected
                            ? 'border-navy bg-parchment text-navy shadow-xs'
                            : 'border-line bg-paper text-slate-700 hover:border-gold/60'
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            selected ? 'bg-navy text-gold-light' : 'bg-white border border-line text-navy'
                          }`}
                        >
                          {OPTION_LETTERS[optIdx]}
                        </span>
                        <span className="text-sm font-medium">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.type === 'fill_blank' && (
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    Type the missing word / phrase:
                  </label>
                  <input
                    type="text"
                    value={currentAns.textAnswer || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [String(currentQ._id)]: { textAnswer: e.target.value },
                      }))
                    }
                    placeholder="Write your answer here..."
                    className="w-full rounded-xl border-2 border-line bg-paper px-4 py-3 text-base font-medium text-navy focus:border-navy focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              {currentQ.type === 'short_answer' && (
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    Write your answer clearly (your teacher will read and grade this manually):
                  </label>
                  <textarea
                    rows={6}
                    value={currentAns.textAnswer || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [String(currentQ._id)]: { textAnswer: e.target.value },
                      }))
                    }
                    placeholder="Compose your response here..."
                    className="w-full rounded-xl border-2 border-line bg-paper px-4 py-3 text-sm leading-relaxed text-navy focus:border-navy focus:bg-white focus:outline-none"
                  />
                  <p className="text-right text-[11px] text-slate-400">
                    {(currentAns.textAnswer || '').length} characters
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-line">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="rounded-lg border border-line px-4 py-2 text-xs font-semibold text-navy hover:bg-parchment disabled:opacity-40"
                >
                  &larr; Previous
                </button>
                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="rounded-lg bg-navy px-5 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
                  >
                    Next Question &rarr;
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="rounded-lg bg-emerald-wa px-5 py-2 text-xs font-semibold text-white hover:bg-[#146340]"
                  >
                    Finish &amp; Submit
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Confirm Submit Modal */}
        {confirmOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <h3 className="font-display text-xl font-bold text-navy">Submit Your Test?</h3>
              <p className="text-sm text-slate-600">
                You have answered <strong>{answeredCount}</strong> of{' '}
                <strong>{questions.length}</strong> questions. Once submitted, you cannot change your
                answers. Marks will appear once published by your teacher.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="rounded-lg border border-line px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-parchment"
                >
                  Continue Writing
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitAttempt(false)}
                  className="rounded-lg bg-emerald-wa px-5 py-2 text-xs font-semibold text-white hover:bg-[#146340] disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Confirm & Submit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {message && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5 ${
            message.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {message.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-wa" />
          )}
          <span className="flex-1">{message.text}</span>
          <button type="button" onClick={() => setMessage(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading your assigned online tests...</p>
      ) : tests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center space-y-2">
          <FileQuestion className="mx-auto h-10 w-10 text-gold" />
          <p className="font-display text-base font-bold text-navy">
            No online tests assigned to {userEmail} yet
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Whenever your teacher registers your Email ID for a weekly timed test, it will appear
            right here with a live countdown and start button.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {tests.map((t) => {
            const startMs = new Date(t.startTime).getTime();
            const endMs = t.endTime ? new Date(t.endTime).getTime() : null;
            const isUpcoming = nowMs < startMs;
            const isClosedLive = t.phase === 'closed' || (endMs !== null && nowMs > endMs);
            const timeUntilStart = Math.max(0, startMs - nowMs);
            const canStart =
              (t.myStatus === 'available' ||
                t.myStatus === 'in_progress' ||
                (!isUpcoming && t.myStatus === 'upcoming' && !isClosedLive)) &&
              !isClosedLive &&
              t.myStatus !== 'submitted' &&
              t.myStatus !== 'published';

            return (
              <article
                key={t._id}
                className="rounded-2xl border border-line bg-white p-5 shadow-xs flex flex-col justify-between gap-4 card-lift"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="rounded-full bg-parchment px-2.5 py-0.5 text-navy">
                      {t.board}
                    </span>
                    {t.myStatus === 'published' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-800">
                        <Trophy className="h-3 w-3" /> Marks Published
                      </span>
                    ) : t.myStatus === 'submitted' ? (
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-900">
                        Finished • Awaiting Marks
                      </span>
                    ) : t.myStatus === 'in_progress' ? (
                      <span className="rounded-full bg-emerald-wa text-white px-2.5 py-0.5">
                        In Progress
                      </span>
                    ) : isUpcoming ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-navy/5 border border-navy/15 px-2.5 py-0.5 text-navy">
                        <Lock className="h-3 w-3 text-gold" /> Scheduled
                      </span>
                    ) : t.phase === 'closed' ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-500">
                        Window Closed
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-800">
                        LIVE NOW
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-bold text-navy leading-snug">
                    {t.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {t.subject} &bull; {t.questionCount} questions &bull; {t.durationMinutes} min &bull;{' '}
                    <strong>{t.totalMarks} marks</strong>
                  </p>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-gold shrink-0" />
                    Starts: {new Date(t.startTime).toLocaleString('en-IN')}
                  </p>
                  {t.description && (
                    <p className="text-xs text-slate-500 line-clamp-2">{t.description}</p>
                  )}

                  {t.myStatus === 'published' && t.publishedResult && (
                    <div className="mt-2 rounded-xl bg-parchment/80 border border-gold/30 p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gold">
                          Your Score
                        </p>
                        <p className="font-display text-xl font-bold text-navy tabular-nums">
                          {t.publishedResult.totalAwarded} / {t.publishedResult.maxMarks}{' '}
                          <span className="text-xs font-semibold text-emerald-wa">
                            ({t.publishedResult.percentage}%)
                          </span>
                        </p>
                      </div>
                      {t.publishedResult.rank && (
                        <div className="text-right">
                          <p className="text-[10px] uppercase text-slate-500">Rank</p>
                          <p className="font-display text-lg font-bold text-gold">
                            #{t.publishedResult.rank}
                            <span className="text-[11px] text-slate-400 font-normal">
                              /{t.publishedResult.participants}
                            </span>
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-line">
                  {t.myStatus === 'published' ? (
                    <button
                      type="button"
                      disabled={resultLoading}
                      onClick={() => openPublishedResult(t._id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft"
                    >
                      <Trophy className="h-3.5 w-3.5 text-gold-light" />
                      View Detailed Result &amp; Feedback
                    </button>
                  ) : t.myStatus === 'submitted' ? (
                    <div className="rounded-lg bg-paper border border-line px-4 py-2.5 text-center text-xs text-slate-600">
                      Test finished &amp; submitted. Marks will appear here once published by your teacher.
                    </div>
                  ) : isUpcoming ? (
                    <div className="rounded-lg bg-navy/5 border border-navy/10 px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-navy">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-gold" /> Questions locked until start
                      </span>
                      <span className="font-mono text-gold tabular-nums">
                        {formatCountdown(timeUntilStart)}
                      </span>
                    </div>
                  ) : canStart ? (
                    <button
                      type="button"
                      disabled={startingId === t._id}
                      onClick={() => startTest(t._id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-wa px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#146340] disabled:opacity-60"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {startingId === t._id
                        ? 'Opening Test...'
                        : t.myStatus === 'in_progress'
                          ? 'Resume Live Test'
                          : 'Start Test Now'}
                    </button>
                  ) : (
                    <div className="rounded-lg bg-slate-100 px-4 py-2.5 text-center text-xs text-slate-500">
                      Test window closed.
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Published Result Breakdown Modal */}
      {resultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B0305]/85 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="bg-navy-mesh text-white px-6 py-4 flex items-center justify-between border-b-4 border-gold">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gold-light">
                  Published Result Breakdown
                </p>
                <h3 className="font-display text-lg font-bold">{resultModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setResultModal(null)}
                className="rounded-lg p-1.5 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-xl bg-parchment p-3">
                  <p className="text-[10px] uppercase text-slate-500">Total Score</p>
                  <p className="font-display text-xl font-bold text-navy">
                    {resultModal.totalAwarded} / {resultModal.maxMarks}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-[10px] uppercase text-emerald-700">Percentage</p>
                  <p className="font-display text-xl font-bold text-emerald-800">
                    {resultModal.percentage}%
                  </p>
                </div>
                <div className="rounded-xl bg-paper border border-line p-3">
                  <p className="text-[10px] uppercase text-slate-500">Rank</p>
                  <p className="font-display text-xl font-bold text-gold">
                    #{resultModal.rank || '—'} / {resultModal.participants}
                  </p>
                </div>
                <div className="rounded-xl bg-paper border border-line p-3">
                  <p className="text-[10px] uppercase text-slate-500">Auto / Manual</p>
                  <p className="font-display text-base font-bold text-navy pt-0.5">
                    {resultModal.autoMarks} / {resultModal.manualMarks}
                  </p>
                </div>
              </div>

              {resultModal.teacherRemarks && (
                <div className="rounded-xl border border-gold/40 bg-amber-50/70 p-3.5 text-xs text-slate-800">
                  <strong className="text-navy">Teacher Remarks:</strong> {resultModal.teacherRemarks}
                </div>
              )}

              <div className="space-y-3">
                {(resultModal.breakdown || []).map((q, idx) => (
                  <div
                    key={q._id}
                    className="rounded-xl border border-line bg-paper/60 p-4 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy">
                        Q{idx + 1}. {q.type === 'mcq' ? 'MCQ' : q.type === 'fill_blank' ? 'Fill in Blank' : 'Short Answer'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          q.marksAwarded > 0 ? 'text-emerald-wa' : 'text-red-700'
                        }`}
                      >
                        {q.marksAwarded > 0 ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {q.marksAwarded} / {q.marks}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-navy">{q.prompt}</p>
                    {q.type === 'mcq' && (
                      <p className="text-slate-600">
                        Your choice:{' '}
                        <strong>
                          {q.selectedIndex !== null
                            ? `${OPTION_LETTERS[q.selectedIndex]}. ${q.options?.[q.selectedIndex]}`
                            : 'No answer'}
                        </strong>{' '}
                        &bull; Correct:{' '}
                        <strong className="text-emerald-800">
                          {OPTION_LETTERS[q.correctIndex]}. {q.options?.[q.correctIndex]}
                        </strong>
                      </p>
                    )}
                    {q.type === 'fill_blank' && (
                      <p className="text-slate-600">
                        Your answer: <strong>{q.textAnswer || '(blank)'}</strong> &bull; Accepted:{' '}
                        <strong className="text-emerald-800">{q.correctAnswer}</strong>
                      </p>
                    )}
                    {q.type === 'short_answer' && (
                      <>
                        <p className="rounded-lg bg-white border border-line p-2.5 text-slate-700 whitespace-pre-wrap">
                          {q.textAnswer || '(blank)'}
                        </p>
                        {q.feedback && (
                          <p className="text-emerald-900 bg-emerald-50 rounded-lg px-2.5 py-1.5">
                            <strong>Feedback:</strong> {q.feedback}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
