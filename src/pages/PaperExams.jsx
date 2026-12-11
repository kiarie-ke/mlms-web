import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { errMsg } from '../lib/format.js';
import {
  Field,
  Loading,
  Modal,
  Notice,
  PageHeader,
  Select,
  Table,
  useFetch,
} from '../components/ui.jsx';

function CreateExam({ cohorts, initialCohortId, onClose, onCreated }) {
  const [form, setForm] = useState({
    cohortId: initialCohortId,
    moduleId: '',
    title: '',
    maxScore: '100',
  });
  const [modules, setModules] = useState([]);
  const [message, setMessage] = useState('');
  const courseId = cohorts?.find((cohort) => cohort.id === form.cohortId)?.courseId;

  useEffect(() => {
    let active = true;
    setModules([]);
    if (courseId) {
      api.get(`/courses/${courseId}`)
        .then((course) => { if (active) setModules(course.modules); })
        .catch((error) => { if (active) setMessage(errMsg(error)); });
    }
    return () => { active = false; };
  }, [courseId]);

  const save = async (event) => {
    event.preventDefault();
    try {
      const exam = await api.post('/paper-exams', {
        ...form,
        moduleId: form.moduleId || undefined,
        maxScore: Number(form.maxScore),
      });
      onCreated(exam.id);
    } catch (error) {
      setMessage(errMsg(error));
    }
  };

  return (
    <Modal title="Create paper exam" onClose={onClose}>
      <form onSubmit={save}>
        <Select label="Cohort" required value={form.cohortId}
          onChange={(event) => setForm({ ...form, cohortId: event.target.value, moduleId: '' })}>
          <option value="">Select a cohort…</option>
          {cohorts?.map((cohort) => (
            <option key={cohort.id} value={cohort.id}>{cohort.name} — {cohort.course.title}</option>
          ))}
        </Select>
        <Select label="Module (optional)" value={form.moduleId} disabled={!modules.length}
          onChange={(event) => setForm({ ...form, moduleId: event.target.value })}>
          <option value="">General paper exam</option>
          {modules.map((module) => <option key={module.id} value={module.id}>{module.title}</option>)}
        </Select>
        <Field label="Exam title" required minLength={2} value={form.title}
          onChange={(event) => setForm({ ...form, title: event.target.value })} />
        <Field label="Maximum score" type="number" required min="1" max="10000" step="1"
          value={form.maxScore} onChange={(event) => setForm({ ...form, maxScore: event.target.value })} />
        <Notice error>{message}</Notice>
        <button className="btn-primary w-full">Create exam</button>
      </form>
    </Modal>
  );
}

function uploadError(response, body) {
  return Array.isArray(body.message) ? body.message.join(', ') : body.message || response.statusText;
}

export default function PaperExams() {
  const cohorts = useFetch('/cohorts');
  const [cohortId, setCohortId] = useState('');
  const exams = useFetch(`/paper-exams${cohortId ? `?cohortId=${encodeURIComponent(cohortId)}` : ''}`);
  const [examId, setExamId] = useState('');
  const exam = useFetch(examId ? `/paper-exams/${examId}` : null);
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const [creating, setCreating] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (exam.data) {
      setRows(exam.data.rows.map((row) => ({ ...row, score: row.score == null ? '' : String(row.score) })));
      setPreview(null);
    }
  }, [exam.data]);

  const saveMarks = async () => {
    try {
      await api.put(`/paper-exams/${examId}/marks`, {
        rows: rows.map((row) => ({
          studentId: row.studentId,
          score: row.score === '' ? null : Number(row.score),
        })),
      });
      setMessageIsError(false);
      setMessage('Marks saved and included in course grades.');
      exam.reload();
      exams.reload();
    } catch (error) {
      setMessageIsError(true);
      setMessage(errMsg(error));
    }
  };

  const previewImport = async (event) => {
    event.preventDefault();
    if (!file) return;
    setImporting(true);
    setMessageIsError(false);
    setMessage('');
    setPreview(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await fetch(`/api/paper-exams/${examId}/marks/import/preview`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const body = await response.json();
      if (!response.ok) throw new Error(uploadError(response, body));
      setPreview(body);
    } catch (error) {
      setMessageIsError(true);
      setMessage(errMsg(error));
    } finally {
      setImporting(false);
    }
  };

  const commitImport = async () => {
    if (!preview || preview.invalidCount) return;
    try {
      await api.post(`/paper-exams/${examId}/marks/import/commit`, {
        rows: preview.rows.map((row) => ({ studentId: row.studentId, score: row.score })),
      });
      setPreview(null);
      setFile(null);
      setMessageIsError(false);
      setMessage(`${preview.validCount} marks imported and included in course grades.`);
      exam.reload();
      exams.reload();
    } catch (error) {
      setMessageIsError(true);
      setMessage(errMsg(error));
    }
  };

  if (!cohorts.data) return <Loading error={cohorts.error} />;
  if (!exams.data) return <Loading error={exams.error} />;

  return (
    <>
      <PageHeader title="Paper exams">
        <button className="btn-primary" onClick={() => setCreating(true)}>New paper exam</button>
      </PageHeader>
      <section className="card mb-5 grid gap-3 sm:grid-cols-2">
        <Select label="Cohort" value={cohortId} onChange={(event) => {
          setCohortId(event.target.value);
          setExamId('');
          setMessage('');
        }}>
          <option value="">All cohorts</option>
          {cohorts.data.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </Select>
        <Select label="Exam" value={examId} onChange={(event) => {
          setExamId(event.target.value);
          setMessage('');
        }}>
          <option value="">Select a paper exam…</option>
          {exams.data.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} — {item.cohort.name}{item.module ? ` / ${item.module.title}` : ''}
            </option>
          ))}
        </Select>
      </section>

      <p className="mb-4 text-sm text-ink-soft">
        Paper exam marks are averaged with online quiz results inside the existing Quiz grade weight.
        CSV/XLSX imports must have Admission No and Score columns.
      </p>
      <Notice error={messageIsError}>
        {message}
      </Notice>

      {examId && !exam.data ? <Loading error={exam.error} /> : null}
      {exam.data && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{exam.data.title}</h2>
              <p className="text-sm text-ink-soft">
                {exam.data.cohort.name}{exam.data.module ? ` · ${exam.data.module.title}` : ''}
                {' · '}Maximum {exam.data.maxScore}
              </p>
            </div>
            <button className="btn-primary" onClick={saveMarks}>Save roster marks</button>
          </div>
          <Table
            rows={rows}
            columns={[
              { header: 'Student', cell: (row) => <><p className="font-medium">{row.name}</p><p className="text-xs text-ink-soft">{row.admissionNo}</p></> },
              { header: `Score / ${exam.data.maxScore}`, cell: (row) => (
                <input className="input max-w-32" aria-label={`Score for ${row.name}`} type="number"
                  min="0" max={exam.data.maxScore} step="1" value={row.score}
                  onChange={(event) => setRows((current) => current.map((item) =>
                    item.studentId === row.studentId ? { ...item, score: event.target.value } : item))}
                />
              ) },
            ]}
            empty="No students are enrolled in this cohort."
          />

          <form onSubmit={previewImport} className="card mt-6 flex flex-wrap items-end gap-3">
            <label className="min-w-64 flex-1 text-sm font-medium text-ink-soft">
              Import marks (CSV or XLSX)
              <input className="input mt-1" type="file" accept=".csv,.xlsx"
                onChange={(event) => { setFile(event.target.files?.[0] ?? null); setPreview(null); }} />
            </label>
            <button className="btn-ghost" disabled={!file || importing}>
              {importing ? 'Checking file…' : 'Preview import'}
            </button>
          </form>
          {preview && (
            <section className="mt-4">
              <p className="mb-2 text-sm text-ink-soft">
                {preview.validCount} valid · {preview.invalidCount} invalid. All rows must be valid before import.
              </p>
              <Table
                rows={preview.rows.map((row) => ({ ...row, id: row.rowNumber }))}
                columns={[
                  { header: 'Row', cell: (row) => row.rowNumber },
                  { header: 'Admission No', cell: (row) => row.admissionNo || '—' },
                  { header: 'Student', cell: (row) => row.name || 'Not found' },
                  { header: 'Score', cell: (row) => row.score ?? '—' },
                  { header: 'Validation', cell: (row) => row.errors.length ? row.errors.join('; ') : 'Ready' },
                ]}
              />
              <button className="btn-primary mt-3" disabled={!preview.validCount || preview.invalidCount > 0}
                onClick={commitImport}>Import {preview.validCount} marks</button>
            </section>
          )}
        </section>
      )}

      {creating && (
        <CreateExam
          cohorts={cohorts.data}
          initialCohortId={cohortId}
          onClose={() => setCreating(false)}
          onCreated={(createdId) => {
            setCreating(false);
            exams.reload();
            setExamId(createdId);
          }}
        />
      )}
    </>
  );
}
