import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useConfirm } from '../providers/ConfirmProvider.jsx';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import {
  Badge,
  Field,
  Loading,
  Modal,
  Notice,
  PageHeader,
  Select,
  Table,
  TextArea,
  useFetch,
} from '../components/ui.jsx';
import { errMsg, fmtDate, fmtDateTime } from '../lib/format.js';

export function Review({ id }) {
  const { data, error } = useFetch(`/quizzes/${id}/attempt`);
  if (!data) return <Loading error={error} />;
  return (
    <div className="max-h-[65vh] space-y-4 overflow-y-auto">
      <p className="font-display text-3xl font-bold text-brand">
        {data.score}/{data.total}
      </p>
      {data.questions.map((q, i) => (
        <fieldset key={i} className="rounded-sm border border-line p-3">
          <legend className="font-medium">
            {i + 1}. {q.text}
          </legend>
          {q.options.map((option, j) => (
            <p
              key={j}
              className={`py-0.5 text-sm ${
                j === q.answer
                  ? 'font-semibold text-green-700'
                  : j === q.selected
                    ? 'rounded bg-red-50 px-2 font-semibold text-red-700'
                    : ''
              }`}
            >
              {option}
              {j === q.answer && ' — Correct answer'}
              {j === q.selected && ' — Your answer'}
            </p>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function Take({ id, onClose }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [msg, setMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const submittingRef = useRef(false);
  const timeoutTriggeredRef = useRef(false);

  useEffect(() => {
    let active = true;
    api.post(`/quizzes/${id}/start`, {})
      .then((session) => { if (active) setData(session); })
      .catch((error) => { if (active) setLoadError(errMsg(error)); });
    return () => { active = false; };
  }, [id]);

  const submit = useCallback(async () => {
    if (!data) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      setResult(
        await api.post(`/quizzes/${id}/attempt`, {
          sessionId: data.sessionId,
          answers: data.questions.map((_, i) => answers[i] ?? -1),
        }),
      );
    } catch (err) {
      setMsg(errMsg(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [answers, data, id]);

  useEffect(() => {
    if (!data?.expiresAt || result) return undefined;
    const updateRemaining = () => {
      const seconds = Math.max(0, Math.ceil((Date.parse(data.expiresAt) - Date.now()) / 1000));
      setRemainingSeconds(seconds);
      if (seconds === 0 && !timeoutTriggeredRef.current) {
        timeoutTriggeredRef.current = true;
        void submit();
      }
    };
    updateRemaining();
    const interval = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(interval);
  }, [data?.expiresAt, result, submit]);

  const timerLabel = remainingSeconds == null
    ? ''
    : remainingSeconds >= 86400
      ? `${Math.floor(remainingSeconds / 86400)}d ${String(Math.floor((remainingSeconds % 86400) / 3600)).padStart(2, '0')}:${String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`
      : `${String(Math.floor(remainingSeconds / 3600)).padStart(2, '0')}:${String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;
  return (
    <Modal title={data?.title ?? 'Quiz'} onClose={onClose}>
      {!data ? (
        <Loading error={loadError} />
      ) : result ? (
        <div>
          {data.reviewEnabled ? (
            <Review id={id} />
          ) : (
            <>
              <p className="font-display text-3xl font-bold text-brand">
                {result.score}/{result.total}
              </p>
              <p className="mt-3 text-sm text-ink-soft">
                {result.expired ? 'Time expired; this attempt was submitted with unanswered questions marked incorrect.' : 'This attempt is recorded.'}
                {' '}Your best score is {result.bestScore}/{result.total}.
                {' '}{result.attemptsRemaining} attempt{result.attemptsRemaining === 1 ? '' : 's'} remaining.
              </p>
            </>
          )}
          <button className="btn-primary mt-4 w-full" onClick={onClose}>
            Close
          </button>
        </div>
      ) : (
        <div className="max-h-[65vh] space-y-4 overflow-y-auto">
          <p className="text-sm text-ink-soft">
            Attempt {data.attemptNumber} of {data.attemptLimit}. Your highest score is recorded.
          </p>
          {data.expiresAt && (
            <p className={`font-semibold ${remainingSeconds === 0 ? 'text-red-600' : 'text-brand'}`}>
              Time remaining: {timerLabel}
            </p>
          )}
          {data.questions.map((q, i) => (
            <fieldset key={i}>
              <legend className="mb-1 font-medium">
                {i + 1}. {q.text}
              </legend>
              {q.options.map((o, j) => (
                <label key={j} className="flex items-center gap-2 py-0.5 text-sm">
                  <input
                    type="radio"
                    name={`q${i}`}
                    checked={answers[i] === j}
                    onChange={() => setAnswers({ ...answers, [i]: j })}
                  />{' '}
                  {o}
                </label>
              ))}
            </fieldset>
          ))}
          <Notice error>{msg}</Notice>
          <button className="btn-primary w-full" onClick={submit} disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit attempt'}
          </button>
        </div>
      )}
    </Modal>
  );
}

function quizWindowStatus(quiz, now) {
  if (quiz.opensAt && Date.parse(quiz.opensAt) > now) {
    return { label: `Opens ${fmtDateTime(quiz.opensAt)}`, canStart: false };
  }
  if (quiz.closesAt && Date.parse(quiz.closesAt) <= now) {
    return { label: 'Closed', canStart: false };
  }
  return { label: quiz.timeLimitSeconds ? `${Math.ceil(quiz.timeLimitSeconds / 60)} min limit` : 'Available', canStart: true };
}

const blank = () => ({ text: '', topic: '', options: ['', '', '', ''], answer: 0 });

function Builder({ cohorts, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: '',
    cohortId: '',
    moduleId: '',
    description: '',
    reviewEnabled: false,
    opensAt: '',
    closesAt: '',
    timeLimitMinutes: '',
    maxAttempts: '3',
    shuffleQuestions: false,
    shuffleOptions: false,
  });
  const [modules, setModules] = useState([]);
  const [moduleError, setModuleError] = useState('');
  const [bankQuestions, setBankQuestions] = useState([]);
  const [selectedBankIds, setSelectedBankIds] = useState([]);
  const [bankError, setBankError] = useState('');
  const selectedCourseId = cohorts?.find((cohort) => cohort.id === form.cohortId)?.courseId;
  useEffect(() => {
    let active = true;
    setModules([]);
    setModuleError('');
    if (selectedCourseId) {
      api.get(`/courses/${selectedCourseId}`)
        .then((course) => {
          if (active) setModules(course.modules);
        })
        .catch((err) => {
          if (active) setModuleError(errMsg(err));
        });
    }
    return () => {
      active = false;
    };
  }, [selectedCourseId]);
  useEffect(() => {
    let active = true;
    setBankQuestions([]);
    setBankError('');
    if (form.moduleId) {
      api.get(`/question-bank?moduleId=${encodeURIComponent(form.moduleId)}`)
        .then((questions) => { if (active) setBankQuestions(questions); })
        .catch((error) => { if (active) setBankError(errMsg(error)); });
    }
    return () => { active = false; };
  }, [form.moduleId]);
  const [qs, setQs] = useState([blank()]);
  const [msg, setMsg] = useState('');
  const setQ = (i, patch) => setQs(qs.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  const save = async (e) => {
    e.preventDefault();
    try {
      const questions = qs.map((q) => ({
        ...q,
        options: q.options.map((o) => o.trim()),
      })).filter((q) => q.text.trim() || q.topic.trim() || q.options.some((option) => option.trim()));
      const opensAt = form.opensAt ? new Date(form.opensAt).toISOString() : undefined;
      const closesAt = form.closesAt ? new Date(form.closesAt).toISOString() : undefined;
      await api.post('/quizzes', {
        cohortId: form.cohortId,
        moduleId: form.moduleId || undefined,
        title: form.title,
        description: form.description,
        reviewEnabled: form.reviewEnabled,
        opensAt,
        closesAt,
        timeLimitSeconds: form.timeLimitMinutes ? Number(form.timeLimitMinutes) * 60 : undefined,
        maxAttempts: Number(form.maxAttempts),
        questionBankIds: selectedBankIds,
        shuffleQuestions: form.shuffleQuestions,
        shuffleOptions: form.shuffleOptions,
        published: true,
        questions,
      });
      onSaved();
    } catch (err) {
      setMsg(errMsg(err));
    }
  };
  return (
    <Modal title="New quiz" onClose={onClose}>
      <form onSubmit={save} className="max-h-[70vh] overflow-y-auto pr-1">
        <Select
          label="Cohort"
          required
          value={form.cohortId}
          onChange={(e) => {
            setForm({ ...form, cohortId: e.target.value, moduleId: '' });
            setSelectedBankIds([]);
          }}
        >
          <option value="">Select…</option>
          {cohorts?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.course.title}
            </option>
          ))}
        </Select>
        <Select
          label="Module (optional)"
          value={form.moduleId}
          disabled={!form.cohortId || !modules.length}
          onChange={(e) => {
            setForm({ ...form, moduleId: e.target.value });
            setSelectedBankIds([]);
          }}
        >
          <option value="">Cohort-wide quiz</option>
          {modules.map((module) => (
            <option key={module.id} value={module.id}>
              {module.title}
            </option>
          ))}
        </Select>
        <Notice error>{moduleError}</Notice>
        {form.moduleId && (
          <section className="mb-4 rounded-sm border border-line p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-medium">Saved module questions</p>
              <Link className="text-sm text-brand hover:underline" to="/question-bank">Manage bank</Link>
            </div>
            <Notice error>{bankError}</Notice>
            {bankQuestions.length ? (
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {bankQuestions.map((question) => (
                  <label key={question.id} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" checked={selectedBankIds.includes(question.id)}
                      onChange={(event) => setSelectedBankIds((current) => event.target.checked
                        ? [...current, question.id]
                        : current.filter((id) => id !== question.id))} />
                    <span><strong>{question.topic}:</strong> {question.text}</span>
                  </label>
                ))}
              </div>
            ) : !bankError ? (
              <p className="text-sm text-ink-soft">No saved questions for this module yet.</p>
            ) : null}
          </section>
        )}
        <Field
          aria-label="Quiz title"
          label="Title"
          required
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <TextArea
          label="Description"
          rows="2"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <p className="mb-2 text-xs text-ink-soft">
          The availability window controls when learners can start. The attempt time limit starts when they begin.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Opens at (optional)" type="datetime-local" value={form.opensAt}
            onChange={(e) => setForm({ ...form, opensAt: e.target.value })} />
          <Field label="Closes at (optional)" type="datetime-local" value={form.closesAt}
            onChange={(e) => setForm({ ...form, closesAt: e.target.value })} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field aria-label="Time limit per attempt in minutes" label="Time limit per attempt (minutes, optional)" type="number" min="1" max="180" step="1"
            value={form.timeLimitMinutes}
            onChange={(e) => setForm({ ...form, timeLimitMinutes: e.target.value })} />
          <label className="mb-3 block">
            <span className="label">Attempts allowed per learner</span>
            <select aria-label="Attempts allowed per learner" className="input" value={form.maxAttempts}
              onChange={(e) => setForm({ ...form, maxAttempts: e.target.value })}>
              {Array.from({ length: 10 }, (_, index) => index + 1).map((count) => (
                <option key={count} value={count}>{count} {count === 1 ? 'attempt' : 'attempts'}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.reviewEnabled}
            onChange={(e) => setForm({ ...form, reviewEnabled: e.target.checked })}
          />
          Allow students to review correct answers after submission
        </label>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.shuffleQuestions}
            onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })} />
          Shuffle question order for each attempt
        </label>
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.shuffleOptions}
            onChange={(e) => setForm({ ...form, shuffleOptions: e.target.checked })} />
          Shuffle answer options for each attempt
        </label>
        {qs.map((q, i) => (
          <div key={i} className="mb-3 rounded-sm border border-line p-3">
            <Field label="Topic (optional)" value={q.topic}
              onChange={(e) => setQ(i, { topic: e.target.value })} />
            <Field
              label={`Question ${i + 1}`}
              required={Boolean(q.text.trim() || q.topic.trim() || q.options.some((option) => option.trim()))}
              value={q.text}
              onChange={(e) => setQ(i, { text: e.target.value })}
            />
            {q.options.map((o, j) => (
              <div key={j} className="mb-1 flex items-center gap-2">
                <input
                  type="radio"
                  name={`ans${i}`}
                  title="Correct answer"
                  checked={q.answer === j}
                  onChange={() => setQ(i, { answer: j })}
                />
                <input
                  className="input"
                  placeholder={`Option ${j + 1}`}
                  required={Boolean(q.text.trim() || q.topic.trim() || q.options.some((option) => option.trim()))}
                  value={o}
                  onChange={(e) =>
                    setQ(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })
                  }
                />
              </div>
            ))}
            <p className="text-xs text-ink-soft">Select the radio next to the correct option.</p>
            {qs.length > 1 && (
              <button
                type="button"
                className="mt-1 text-sm text-red-600"
                onClick={() => setQs(qs.filter((_, k) => k !== i))}
              >
                Remove question
              </button>
            )}
          </div>
        ))}
        <button type="button" className="btn-ghost mb-3" onClick={() => setQs([...qs, blank()])}>
          + Add question
        </button>
        <Notice error>{msg}</Notice>
        <button className="btn-primary w-full">Publish quiz</button>
      </form>
    </Modal>
  );
}

export default function Quizzes() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [searchParams] = useSearchParams();
  const moduleId = searchParams.get('moduleId');
  const staff = user.role !== 'STUDENT';
  const { data, error, reload } = useFetch('/quizzes');
  const cohorts = useFetch(staff ? '/cohorts' : null);
  const [taking, setTaking] = useState(null);
  const [building, setBuilding] = useState(false);
  const [attempts, setAttempts] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [reviewSettingsError, setReviewSettingsError] = useState('');
  const [updatingReviewId, setUpdatingReviewId] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);
  const rows = moduleId ? data?.filter((quiz) => quiz.moduleId === moduleId) : data;
  const moduleTitle = data?.find((quiz) => quiz.moduleId === moduleId)?.module?.title;

  const showAttempts = async (q) =>
    setAttempts({ quiz: q, rows: await api.get(`/quizzes/${q.id}/attempts`) });
  const toggleReview = async (quiz) => {
    setReviewSettingsError('');
    setUpdatingReviewId(quiz.id);
    try {
      await api.patch(`/quizzes/${quiz.id}/review-settings`, {
        reviewEnabled: !quiz.reviewEnabled,
      });
      reload();
    } catch (err) {
      setReviewSettingsError(errMsg(err));
    } finally {
      setUpdatingReviewId(null);
    }
  };
  const remove = async (q) => {
    if (!await confirm({
      title: 'Delete quiz?',
      message: `Delete this quiz "${q.title}" and its results?`,
      confirmText: 'Delete',
      variant: 'danger',
    })) return;
    await api.del(`/quizzes/${q.id}`);
    reload();
  };

  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHeader title={moduleTitle ? `${moduleTitle} quizzes` : staff ? 'Quizzes & exams' : 'Quizzes'}>
        {staff && (
          <>
            <Link className="btn-ghost" to="/question-bank">Import questions</Link>
            <button className="btn-primary" onClick={() => setBuilding(true)}>New quiz</button>
          </>
        )}
      </PageHeader>
      <Table
        rows={rows}
        empty={moduleId ? 'No quizzes have been published for this module yet.' : undefined}
        columns={[
          {
            header: 'Quiz',
            cell: (q) => (
              <>
                <p className="font-medium">{q.title}</p>
                <p className="text-xs text-ink-soft">{q.description}</p>
                {!staff && <p className="mt-1 text-xs text-ink-soft">{quizWindowStatus(q, now).label}</p>}
              </>
            ),
          },
          { header: 'Module', cell: (q) => q.module?.title ?? 'Cohort-wide' },
          { header: 'Questions', cell: (q) => q.questionCount },
          staff
            ? { header: 'Attempts', cell: (q) => q._count?.attempts ?? 0 }
            : {
                header: 'Result',
                cell: (q) =>
                  q.attempt ? (
                      <div>
                        <Badge>{`Best ${q.attempt.score}/${q.attempt.total}`}</Badge>
                        <p className="mt-1 text-xs text-ink-soft">
                          {q.attemptsUsed}/{q.attemptLimit} attempts
                        </p>
                      </div>
                    ) : (
                      <Badge>Not taken</Badge>
                    ),
              },
          { header: 'Created', cell: (q) => fmtDate(q.createdAt) },
          {
            header: 'Actions',
            cell: (q) =>
              staff ? (
                <div className="flex gap-3 text-sm">
                  <button className="text-brand" onClick={() => showAttempts(q)}>
                    Results
                  </button>
                  <button
                    className="text-brand"
                    disabled={updatingReviewId === q.id}
                    onClick={() => toggleReview(q)}
                  >
                    {updatingReviewId === q.id
                      ? 'Saving…'
                      : q.reviewEnabled
                        ? 'Disable answer review'
                        : 'Enable answer review'}
                  </button>
                  <button className="text-red-600" onClick={() => remove(q)}>
                    Delete
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 text-sm">
                  {(q.activeSession || (q.attemptsUsed < q.attemptLimit && quizWindowStatus(q, now).canStart)) && (
                    <button className="text-brand" onClick={() => setTaking(q.id)}>
                      {q.activeSession ? 'Continue quiz' : q.attemptsUsed ? 'Retake quiz' : 'Take quiz'}
                    </button>
                  )}
                  {q.attempt && q.reviewEnabled && (
                    <button className="text-brand" onClick={() => setReviewing(q.id)}>
                      Review best
                    </button>
                  )}
                </div>
              ),
          },
        ]}
      />
      {staff && <Notice error>{reviewSettingsError}</Notice>}
      {taking && (
        <Take
          id={taking}
          onClose={() => {
            setTaking(null);
            reload();
          }}
        />
      )}
      {reviewing && (
        <Modal title="Quiz review" onClose={() => setReviewing(null)}>
          <Review id={reviewing} />
        </Modal>
      )}
      {building && (
        <Builder
          cohorts={cohorts.data}
          onClose={() => setBuilding(false)}
          onSaved={() => {
            setBuilding(false);
            reload();
          }}
        />
      )}
      {attempts && (
        <Modal title={`Results: ${attempts.quiz.title}`} onClose={() => setAttempts(null)}>
          <Table
            rows={attempts.rows}
            columns={[
              { header: 'Student', cell: (a) => a.student?.user?.name ?? a.student ?? '—' },
              { header: 'Attempt', cell: (a) => a.attemptNumber },
              { header: 'Score', cell: (a) => `${a.score}/${a.total}` },
            ]}
          />
        </Modal>
      )}
    </>
  );
}
