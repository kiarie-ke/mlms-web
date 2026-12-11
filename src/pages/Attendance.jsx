import { useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { Badge, Field, Loading, Modal, PageHeader, Table, useFetch } from '../components/ui.jsx';
import { errMsg } from '../lib/format.js';

const STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
const STATUS_LABELS = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  EXCUSED: 'Excused',
};

function localDateValue() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function Student() {
  const { data, error } = useFetch('/attendance/mine');
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHeader title="My attendance" />
      <div className="card mb-4 inline-block">
        <p className="text-sm text-ink-soft">Overall</p>
        <p className="font-display text-2xl font-bold text-brand">{data.percent}%</p>
      </div>
      <Table
        rows={data.records}
        columns={[
          { header: 'Class', cell: (r) => r.session.title },
          { header: 'Date', cell: (r) => new Date(r.session.date).toLocaleDateString() },
          { header: 'Status', cell: (r) => <Badge>{r.status}</Badge> },
        ]}
      />
    </>
  );
}

function Staff() {
  const sessions = useFetch('/attendance/sessions');
  const summary = useFetch('/attendance/summary');
  const cohorts = useFetch('/cohorts');
  const students = useFetch('/students');
  const [create, setCreate] = useState(false);
  const [form, setForm] = useState({ cohortId: '', date: localDateValue() });
  const [marking, setMarking] = useState(null);
  const [marks, setMarks] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const rosterFor = (session) => (students.data ?? [])
    .filter((student) => student.cohort?.id === session.cohortId);
  const openRoster = (session) => {
    const roster = rosterFor(session);
    const savedMarks = new Map(
      (session.records ?? []).map((record) => [record.studentId, record.status]),
    );
    setMarks(Object.fromEntries(
      roster.map((student) => [student.id, savedMarks.get(student.id) ?? 'PRESENT']),
    ));
    setError('');
    setMarking(session);
  };

  const createSession = async (e) => {
    e.preventDefault();
    const cohort = cohorts.data.find((item) => item.id === form.cohortId);
    if (!cohort) {
      setError('Choose a cohort before starting attendance.');
      return;
    }
    if (!rosterFor({ cohortId: cohort.id }).length) {
      setError('This cohort has no students to mark.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const session = await api.post('/attendance/sessions', {
        cohortId: cohort.id,
        title: `Attendance - ${cohort.name}`,
        date: new Date(form.date).toISOString(),
      });
      sessions.reload();
      setCreate(false);
      openRoster(session);
    } catch (requestError) {
      setError(errMsg(requestError));
    } finally {
      setBusy(false);
    }
  };
  const saveMarks = async () => {
    const records = Object.entries(marks).map(([studentId, status]) => ({ studentId, status }));
    setBusy(true);
    setError('');
    try {
      await api.post(`/attendance/sessions/${marking.id}/mark`, { records });
      setMarking(null);
      sessions.reload();
    } catch (requestError) {
      setError(errMsg(requestError));
    } finally {
      setBusy(false);
    }
  };
  const roster = marking ? rosterFor(marking) : [];
  const absentCount = Object.values(marks).filter((status) => status === 'ABSENT').length;
  const lateCount = Object.values(marks).filter((status) => status === 'LATE').length;

  if (!sessions.data || !cohorts.data || !students.data) {
    return <Loading error={sessions.error || cohorts.error || students.error} />;
  }
  return (
    <>
      <PageHeader title="Attendance">
        <button
          className="btn-primary"
          onClick={() => {
            setError('');
            setForm({ cohortId: '', date: localDateValue() });
            setCreate(true);
          }}
        >
          Take attendance
        </button>
      </PageHeader>
      {summary.data?.students.length > 0 && (
        <section className="card mb-5 border-amber/40 bg-amber/5">
          <div className="mb-3">
            <h2 className="font-semibold">Attendance follow-up</h2>
            <p className="text-sm text-ink-soft">
              {summary.data.students.length} student{summary.data.students.length === 1 ? '' : 's'} below {summary.data.threshold}% attendance.
            </p>
          </div>
          <Table
            rows={summary.data.students}
            columns={[
              { header: 'Student', cell: (student) => student.name },
              { header: 'Cohort(s)', cell: (student) => student.cohortNames.join(', ') },
              { header: 'Attendance', cell: (student) => <Badge>{student.percent}%</Badge> },
              { header: 'Classes marked', cell: (student) => `${student.attended}/${student.total}` },
            ]}
          />
        </section>
      )}
      {summary.error && <p role="alert" className="mb-4 text-sm text-red-600">Could not load attendance alerts: {summary.error}</p>}
      <Table
        rows={sessions.data}
        empty="No attendance sessions yet. Choose Take attendance to start a roll call."
        columns={[
          { header: 'Class', cell: (s) => s.title },
          { header: 'Cohort', cell: (s) => s.cohort.name },
          { header: 'Date', cell: (s) => new Date(s.date).toLocaleDateString() },
          { header: 'Marked', cell: (s) => s._count.records },
          { header: 'Present (weekdays)', cell: (s) => s.presentCount ?? 'Weekend — excluded' },
          {
            header: '',
            cell: (s) => (
              <button className="btn-ghost" onClick={() => openRoster(s)}>
                Edit attendance
              </button>
            ),
          },
        ]}
      />
      {create && (
        <Modal title="Start roll call" onClose={() => setCreate(false)}>
          <form onSubmit={createSession}>
            <div className="mb-3">
              <label className="label">Cohort</label>
              <select
                className="input"
                required
                value={form.cohortId}
                onChange={(e) => setForm({ ...form, cohortId: e.target.value })}
              >
                <option value="">Select…</option>
                {cohorts.data?.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    disabled={!students.data.some((student) => student.cohort?.id === c.id)}
                  >
                    {c.name}{students.data.some((student) => student.cohort?.id === c.id) ? '' : ' (no students)'}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Date"
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
            {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full" disabled={busy || !form.date}>
              {busy ? 'Starting…' : 'Continue to roster'}
            </button>
          </form>
        </Modal>
      )}
      {marking && (
        <Modal title={`Roll call: ${marking.title}`} onClose={() => setMarking(null)} wide>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm text-ink-soft">
              {roster.length} students · {absentCount} absent · {lateCount} late
            </p>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setMarks(Object.fromEntries(roster.map((student) => [student.id, 'PRESENT'])))}
            >
              Mark all present
            </button>
          </div>
          <div className="mb-4 max-h-[60vh] space-y-2 overflow-y-auto">
            {roster.map((student) => (
              <div key={student.id} className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-semibold text-ink">{student.user.name}</span>
                <div className="grid grid-cols-4 gap-1" role="group" aria-label={`Attendance status for ${student.user.name}`}>
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={marks[student.id] === status}
                      className={`rounded-lg px-2 py-2 text-xs font-semibold transition ${
                        marks[student.id] === status
                          ? 'bg-brand text-white'
                          : 'bg-slate-100 text-ink-soft hover:bg-slate-200'
                      }`}
                      onClick={() => setMarks((current) => ({ ...current, [student.id]: status }))}
                    >
                      {STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {!roster.length && <p className="text-sm text-ink-soft">No students in this cohort.</p>}
          </div>
          {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button className="btn-primary w-full" onClick={saveMarks} disabled={!roster.length || busy}>
            {busy ? 'Saving…' : 'Save attendance'}
          </button>
        </Modal>
      )}
    </>
  );
}

export default function Attendance() {
  return useAuth().user.role === 'STUDENT' ? <Student /> : <Staff />;
}
