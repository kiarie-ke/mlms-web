import { useEffect, useState } from 'react';
import { useConfirm } from '../providers/ConfirmProvider.jsx';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { Badge, Field, Loading, Modal, Notice, PageHeader, Select, Table, TextArea, useFetch } from '../components/ui.jsx';
import { errMsg, fmtDate } from '../lib/format.js';

function assignmentStatus(assignment, staff) {
  const now = Date.now();
  const due = assignment.dueDate ? new Date(assignment.dueDate).getTime() : null;
  const dueSoon = due !== null && due > now && due - now <= 48 * 60 * 60 * 1000;

  if (!staff && assignment.submission) {
    if (assignment.submission.score != null) return 'Graded';
    return due && new Date(assignment.submission.submittedAt).getTime() > due
      ? 'Submitted late'
      : 'Submitted';
  }
  if (due === null) return staff ? 'No deadline' : 'Pending';
  if (due < now) return 'Overdue';
  if (dueSoon) return 'Due soon';
  return staff ? 'Scheduled' : 'Pending';
}

function Grading({ assignment, onClose }) {
  const { data, error, reload } = useFetch(`/assignments/${assignment.id}/submissions`);
  const [grades, setGrades] = useState({});
  const [msg, setMsg] = useState('');
  const [msgError, setMsgError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setGrades(Object.fromEntries(data.submissions.map((submission) => [
        submission.id,
        {
          score: submission.score == null ? '' : String(submission.score),
          feedback: submission.feedback ?? '',
        },
      ])));
    }
  }, [data]);

  const updateGrade = (id, field, value) => {
    setGrades((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
  };
  const scoredSubmissions = data?.submissions.filter((submission) =>
    (grades[submission.id]?.score ?? '') !== '',
  ) ?? [];
  const save = async () => {
    if (!data || saving) return;
    if (!scoredSubmissions.length) {
      setMsgError(true);
      setMsg('Enter a score for at least one submission. Blank scores will be skipped.');
      return;
    }
    const invalidScore = scoredSubmissions.find((submission) => {
      const score = grades[submission.id]?.score ?? '';
      return !/^\d+$/.test(score) || Number(score) > data.assignment.maxScore;
    });
    if (invalidScore) {
      setMsgError(true);
      setMsg(`Enter a whole-number score from 0 to ${data.assignment.maxScore} for each scored submission.`);
      return;
    }
    setSaving(true);
    try {
      await api.patch(`/assignments/${assignment.id}/grades`, {
        rows: scoredSubmissions.map((submission) => ({
          submissionId: submission.id,
          score: Number(grades[submission.id].score),
          feedback: grades[submission.id].feedback,
        })),
      });
      setMsgError(false);
      setMsg(`${scoredSubmissions.length} submission${scoredSubmissions.length === 1 ? '' : 's'} saved and marked graded.`);
      reload();
    } catch (err) {
      setMsgError(true);
      setMsg(errMsg(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal title={`Grade submissions: ${assignment.title}`} onClose={onClose} wide>
      {!data ? <Loading error={error} /> : (
        <div>
          <p className="mb-3 text-sm text-ink-soft">
            {data.submissions.length} submission{data.submissions.length === 1 ? '' : 's'} · {data.submissions.filter((submission) => submission.score == null).length} awaiting grading · Maximum score {data.assignment.maxScore}
          </p>
          <Notice error={msgError}>{msg}</Notice>
          <div className="max-h-[60vh] space-y-3 overflow-y-auto">
            {data.submissions.map((submission) => (
              <div key={submission.id} className="rounded-sm border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{submission.student?.user?.name ?? 'Student'}</p>
                  <Badge>{submission.score == null ? 'Awaiting grade' : `Graded ${submission.score}/${data.assignment.maxScore}`}</Badge>
                </div>
                {submission.text && <p className="mt-2 whitespace-pre-wrap">{submission.text}</p>}
                {submission.link && <a className="mt-1 block text-brand" href={submission.link} target="_blank" rel="noreferrer noopener">{submission.link}</a>}
                {submission.fileName && <a className="mt-1 block text-brand" href={`/api/submissions/${submission.id}/file`}>{submission.fileName}</a>}
                <div className="mt-3 grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
                  <label className="text-xs font-medium text-ink-soft">
                    Score / {data.assignment.maxScore}
                    <input className="input mt-1" aria-label={`Score for ${submission.student?.user?.name ?? 'student'}`}
                      type="number" min="0" max={data.assignment.maxScore} step="1"
                      value={grades[submission.id]?.score ?? ''}
                      onChange={(event) => updateGrade(submission.id, 'score', event.target.value)} />
                  </label>
                  <label className="text-xs font-medium text-ink-soft">
                    Feedback
                    <input className="input mt-1" aria-label={`Feedback for ${submission.student?.user?.name ?? 'student'}`}
                      maxLength="2000"
                      value={grades[submission.id]?.feedback ?? ''}
                      onChange={(event) => updateGrade(submission.id, 'feedback', event.target.value)} />
                  </label>
                </div>
              </div>
            ))}
          {!data.submissions.length && <p className="text-sm text-ink-soft">No submissions yet.</p>}
          </div>
          {!!data.submissions.length && (
            <button className="btn-primary mt-4 w-full" disabled={saving || !scoredSubmissions.length} onClick={save}>
              {saving ? 'Saving grades…' : `Save grades (${scoredSubmissions.length})`}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function Assignments() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const staff = user.role !== 'STUDENT';
  const { data, error, reload } = useFetch('/assignments');
  const cohorts = useFetch(staff ? '/cohorts' : null);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const open = (kind, initial = {}) => { setForm(initial); setMsg(''); setModal(kind); };

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/assignments', { cohortId: form.cohortId, title: form.title, description: form.description, maxScore: Number(form.maxScore || 100), dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : undefined });
      setModal(null); reload();
    } catch (err) { setMsg(errMsg(err)); }
  };
  const submit = async (e) => {
    e.preventDefault();
    try {
      const body = new FormData();
      if (form.text?.trim()) body.append('text', form.text);
      if (form.link) body.append('link', form.link);
      if (form.file) body.append('file', form.file);
      await api.post(`/assignments/${form.id}/submit`, body);
      setModal(null); reload();
    } catch (err) { setMsg(errMsg(err)); }
  };
  const remove = async (a) => {
    if (!await confirm({
      title: 'Delete assignment?',
      message: `Delete this assignment "${a.title}" and its submissions?`,
      confirmText: 'Delete',
      variant: 'danger',
    })) return;
    await api.del(`/assignments/${a.id}`);
    reload();
  };

  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHeader title={staff ? 'Assignments & grading' : 'Assignments'}>
        {staff && <button className="btn-primary" onClick={() => open('create', { maxScore: 100 })}>New assignment</button>}
      </PageHeader>
      <Table rows={data} columns={[
        { header: 'Title', cell: (a) => <><p className="font-medium">{a.title}</p><p className="text-xs text-ink-soft">{a.description}</p></> },
        { header: 'Due', cell: (a) => fmtDate(a.dueDate) },
        { header: 'Status', cell: (a) => <Badge>{assignmentStatus(a, staff)}</Badge> },
        { header: 'Max', cell: (a) => a.maxScore },
        staff
          ? { header: 'Submissions', cell: (a) => `${a._count.submissions} (${a.graded} graded)` }
          : { header: 'My status', cell: (a) => a.submission ? (
            <div>
              {a.submission.score != null ? <span>{a.submission.score}/{a.maxScore} <span className="text-xs text-ink-soft">{a.submission.feedback}</span></span> : <Badge>Submitted</Badge>}
              {a.submission.fileName && <a className="mt-1 block text-xs text-brand" href={`/api/submissions/${a.submission.id}/file`}>{a.submission.fileName}</a>}
            </div>
          ) : <Badge>Pending</Badge> },
        { header: 'Actions', cell: (a) => staff ? (
          <div className="flex gap-3 text-sm"><button className="text-brand" onClick={() => open('grade', a)}>Grade</button><button className="text-red-600" onClick={() => remove(a)}>Delete</button></div>
        ) : !(a.submission?.score != null) && <button className="btn-ghost" onClick={() => open('submit', { id: a.id, text: a.submission?.text ?? '', link: a.submission?.link ?? '', fileName: a.submission?.fileName ?? '' })}>{a.submission ? 'Resubmit' : 'Submit'}</button> },
      ]} />
      {modal === 'create' && (
        <Modal title="New assignment" onClose={() => setModal(null)}>
          <form onSubmit={create}>
            <Select label="Cohort" required value={form.cohortId ?? ''} onChange={set('cohortId')}><option value="">Select…</option>{cohorts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <Field label="Title" required value={form.title ?? ''} onChange={set('title')} />
            <TextArea label="Instructions" value={form.description ?? ''} onChange={set('description')} />
            <Field label="Max score" type="number" min="1" value={form.maxScore} onChange={set('maxScore')} />
            <Field label="Due date" type="date" value={form.dueDate ?? ''} onChange={set('dueDate')} />
            <Notice error>{msg}</Notice>
            <button className="btn-primary w-full">Create</button>
          </form>
        </Modal>
      )}
      {modal === 'submit' && (
        <Modal title="Submit work" onClose={() => setModal(null)}>
          <form onSubmit={submit}>
            <TextArea label="Your answer" rows="5" value={form.text} onChange={set('text')} />
            <Field label="Link (GitHub, CodePen…)" type="url" value={form.link} onChange={set('link')} />
            <label className="mb-3 block">
              <span className="label">Attachment (max 10 MB)</span>
              <input
                className="input"
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,.png,.jpg,.jpeg,.gif,.html,.css,.js,.json"
                onChange={(e) => setForm({ ...form, file: e.target.files?.[0] })}
              />
              {form.file?.name && <span className="mt-1 block text-xs text-ink-soft">{form.file.name}</span>}
              {!form.file && form.fileName && <span className="mt-1 block text-xs text-ink-soft">Current file: {form.fileName}</span>}
            </label>
            <Notice error>{msg}</Notice>
            <button className="btn-primary w-full">Submit</button>
          </form>
        </Modal>
      )}
      {modal === 'grade' && <Grading assignment={form} onClose={() => { setModal(null); reload(); }} />}
    </>
  );
}
