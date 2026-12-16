import { useState } from 'react';
import { toast } from 'sonner';
import { useConfirm } from '../providers/ConfirmProvider.jsx';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { Badge, Field, Loading, Modal, Notice, PageHeader, Select, Table, useFetch } from '../components/ui.jsx';
import { errMsg, fmtDate, kes } from '../lib/format.js';

const STATUSES = ['ACTIVE', 'SUSPENDED', 'GRADUATED', 'DEFERRED'];
const empty = {
  name: '', email: '', phone: '', parentPhone: '', age: '', preferredStudyTime: '',
  cohortId: '', monthlyDiscount: '0',
};
const csvCell = (value) => {
  let text = String(value ?? '');
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};
const downloadCsv = (filename, headers, rows = []) => {
  const content = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function Students() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const admin = user.role === 'ADMIN';
  const { data, error, reload } = useFetch('/students');
  const atRisk = useFetch('/students/at-risk');
  const cohorts = useFetch('/cohorts');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);
  const [msg, setMsg] = useState({ text: '', error: false });
  const [q, setQ] = useState('');
  const [sel, setSel] = useState([]);
  const [cohortFilter, setCohortFilter] = useState('');
  const [mineOnly, setMineOnly] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [importError, setImportError] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const instructors = useFetch(admin ? '/instructors' : null);
  const toggleSel = (id) => setSel((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));
  const assign = async (instructorId) => {
    try { await api.post('/students/assign', { studentIds: sel, instructorId: instructorId || null }); setSel([]); reload(); } catch (err) { toast.error(errMsg(err)); }
  };
  const autoAssign = async () => {
    if (!cohortFilter) return;
    if (!await confirm({
      title: 'Replace student assignments?',
      message: 'Split all students of this cohort evenly between its instructors? Existing assignments will be replaced.',
      confirmText: 'Split evenly',
      variant: 'danger',
    })) return;
    try {
      const r = await api.post('/students/auto-assign', { cohortId: cohortFilter });
      toast.success(`${r.updated} students assigned.`);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.patch(`/students/${editingId}`, {
          name: form.name,
          email: form.email,
          phone: form.phone.trim() || null,
          parentPhone: form.parentPhone.trim() || null,
          age: form.age === '' ? null : Number(form.age),
          preferredStudyTime: form.preferredStudyTime.trim() || null,
          monthlyDiscount: Number(form.monthlyDiscount),
        });
        setOpen(false);
        setEditingId(null);
        reload();
        return;
      }
      const body = {
        ...form,
        parentPhone: form.parentPhone.trim() || undefined,
        age: form.age === '' ? undefined : Number(form.age),
        preferredStudyTime: form.preferredStudyTime.trim() || undefined,
        monthlyDiscount: Number(form.monthlyDiscount),
      };
      if (!body.cohortId) delete body.cohortId;
      if (!body.phone) delete body.phone;
      const s = await api.post('/students', body);
      setMsg({ text: s.temporaryPassword ? `Created. Default password: ${s.temporaryPassword} (the student should change it in their portal)` : 'Created.', error: false });
      setForm(empty);
      reload();
    } catch (err) {
      setMsg({ text: errMsg(err), error: true });
    }
  };
  const patch = async (id, body) => { await api.patch(`/students/${id}`, body); reload(); };
  const remove = async (s) => {
    if (!await confirm({
      title: 'Delete student?',
      message: `Delete ${s.user.name} and all their records?`,
      confirmText: 'Delete',
      variant: 'danger',
    })) return;
    await api.del(`/students/${s.id}`);
    reload();
  };
  const previewImport = async () => {
    if (!importFile) return;
    setImportBusy(true);
    setImportError('');
    setImportResult(null);
    try {
      const body = new FormData();
      body.append('file', importFile);
      setImportPreview(await api.post('/students/import/preview', body));
    } catch (err) {
      setImportError(errMsg(err));
      setImportPreview(null);
    } finally {
      setImportBusy(false);
    }
  };
  const importStudents = async () => {
    const rows = importPreview?.rows.filter((row) => row.errors.length === 0) ?? [];
    if (!rows.length) return;
    setImportBusy(true);
    setImportError('');
    try {
      const result = await api.post('/students/import', {
        rows: rows.map(({ rowNumber, name, email, phone, parentPhone, age, preferredStudyTime, cohortId, monthlyDiscount }) => ({
          rowNumber,
          name,
          email,
          phone,
          parentPhone,
          age,
          preferredStudyTime,
          cohortId,
          monthlyDiscount,
        })),
      });
      setImportResult(result);
      reload();
    } catch (err) {
      setImportError(errMsg(err));
    } finally {
      setImportBusy(false);
    }
  };
  const closeImport = () => {
    setImportOpen(false);
    setImportFile(null);
    setImportPreview(null);
    setImportResult(null);
    setImportError('');
  };

  if (!data) return <Loading error={error} />;
  const rows = data.filter((s) => `${s.user.name} ${s.user.email} ${s.admissionNo}`.toLowerCase().includes(q.toLowerCase())
    && (!admin || !cohortFilter || s.cohortId === cohortFilter)
    && (admin || !mineOnly || s.mentorId === user.id));
  const allSelected = rows.length > 0 && rows.every((s) => sel.includes(s.id));
  return (
    <>
      <PageHeader title={admin ? 'Students' : 'My students'}>
        <input className="input w-56" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        {!admin && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Only students assigned to me</label>}
        {admin && (
          <select className="input w-44" value={cohortFilter} onChange={(e) => setCohortFilter(e.target.value)}>
            <option value="">All cohorts</option>
            {cohorts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {admin && cohortFilter && <button className="btn-ghost" onClick={autoAssign}>Split evenly</button>}
        {admin && (
          <>
            <button className="btn-ghost" onClick={() => {
              setImportFile(null);
              setImportPreview(null);
              setImportResult(null);
              setImportError('');
              setImportOpen(true);
            }}>Import from sheet</button>
            <button className="btn-primary" onClick={() => { setEditingId(null); setForm(empty); setMsg({ text: '', error: false }); setOpen(true); }}>Add student</button>
          </>
        )}
      </PageHeader>
      <section className="mb-8" aria-labelledby="student-follow-up-heading">
        <div className="mb-3">
          <h2 id="student-follow-up-heading" className="font-display text-lg font-bold text-ink">Students needing follow-up</h2>
          <p className="mt-1 text-xs text-ink-soft">
            Active students with attendance below 75%, overdue assignments, or a recent grade decline.
          </p>
        </div>
        {!atRisk.data ? <Loading error={atRisk.error} /> : atRisk.data.length ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {atRisk.data.map((student) => (
              <article key={student.studentId} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-ink">{student.name}</h3>
                    <p className="text-xs text-ink-soft">{student.admissionNo} · {student.cohortName}</p>
                  </div>
                </div>
                <ul className="space-y-2 text-sm">
                  {student.attendance && student.attendance.percent < 75 && (
                    <li className="rounded-xl bg-red-50 px-3 py-2 text-red-800">
                      Attendance is {student.attendance.percent}% ({student.attendance.attended}/{student.attendance.total} attended); follow-up threshold is 75%.
                    </li>
                  )}
                  {student.overdueAssignments.map((assignment) => (
                    <li key={assignment.id} className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
                      <span className="font-semibold">Overdue:</span> {assignment.title}
                      {assignment.dueDate && <span className="text-xs"> · due {fmtDate(assignment.dueDate)}</span>}
                    </li>
                  ))}
                  {student.gradeTrend && (
                    <li className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
                      Grades declined {student.gradeTrend.drop} points: recent average {student.gradeTrend.recentAverage}%,
                      previously {student.gradeTrend.previousAverage}%.
                    </li>
                  )}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-emerald/20 bg-emerald/5 p-4 text-sm text-emerald">
            No active students currently meet the follow-up criteria.
          </p>
        )}
      </section>
      {admin && sel.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded border border-line bg-white p-3 text-sm">
          <span>{sel.length} selected</span>
          <select className="input w-52" defaultValue="" onChange={(e) => { if (e.target.value) assign(e.target.value === 'none' ? '' : e.target.value); e.target.value = ''; }}>
            <option value="" disabled>Assign to instructor…</option>
            {instructors.data?.filter((i) => i.active).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            <option value="none">Unassign</option>
          </select>
          <button className="text-ink-soft" onClick={() => setSel([])}>Clear</button>
        </div>
      )}
      <Table
        rows={rows}
        columns={[
          ...(admin ? [{ header: <input type="checkbox" aria-label="Select all" checked={allSelected} onChange={() => setSel(allSelected ? [] : rows.map((s) => s.id))} />, cell: (s) => <input type="checkbox" checked={sel.includes(s.id)} onChange={() => toggleSel(s.id)} /> }] : []),
          { header: 'Admission no', cell: (s) => s.admissionNo },
          { header: 'Name', cell: (s) => s.user.name },
          { header: 'Email', cell: (s) => s.user.email },
          { header: 'Parent phone', cell: (s) => s.parentPhone ?? '—' },
          { header: 'Alternative phone', cell: (s) => s.phone ?? '—' },
          { header: 'Age', cell: (s) => s.age ?? '—' },
          { header: 'Study time', cell: (s) => s.preferredStudyTime ?? '—' },
          { header: 'Cohort', cell: (s) => s.cohort?.name ?? '—' },
          ...(admin ? [{ header: 'Monthly discount', cell: (s) => kes(s.monthlyDiscount ?? 0) }] : []),
          { header: 'Instructor', cell: (s) => s.mentor?.name ?? '—' },
          {
            header: 'Status',
            cell: (s) => admin ? (
              <select className="input w-36" value={s.status} onChange={(e) => patch(s.id, { status: e.target.value })}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select>
            ) : <Badge>{s.status}</Badge>,
          },
          ...(admin ? [{
            header: '',
            cell: (s) => (
              <div className="flex gap-2">
                <select className="input w-40" value={s.cohortId ?? ''} onChange={(e) => patch(s.id, { cohortId: e.target.value })}>
                  <option value="" disabled>Move to cohort…</option>
                  {cohorts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button className="text-sm text-brand" onClick={() => {
                  setEditingId(s.id);
                  setForm({
                    name: s.user.name,
                    email: s.user.email,
                    phone: s.phone ?? '',
                    parentPhone: s.parentPhone ?? '',
                    age: s.age === null ? '' : String(s.age ?? ''),
                    preferredStudyTime: s.preferredStudyTime ?? '',
                    cohortId: '',
                    monthlyDiscount: String(s.monthlyDiscount ?? 0),
                    billingStarted: s.billingStarted,
                  });
                  setMsg({ text: '', error: false });
                  setOpen(true);
                }}>Edit details</button>
                <button className="text-sm text-red-600" onClick={() => remove(s)}>Delete</button>
              </div>
            ),
          }] : []),
        ]}
      />
      {open && (
        <Modal title={editingId ? 'Edit student details' : 'Add student'} onClose={() => { setOpen(false); setEditingId(null); }}>
          <form onSubmit={save}>
            <Field label="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Field label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <Field label="Alternative phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Field label="Parent's phone" value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} />
            <Field label="Age" type="number" min="1" max="120" step="1" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
            <Field label="Preferred study time" value={form.preferredStudyTime} onChange={(e) => setForm({ ...form, preferredStudyTime: e.target.value })} />
            {admin && (
              <>
                <Field
                  label="Agreed monthly discount (KES, max 4,000)"
                  type="number"
                  min="0"
                  max="4000"
                  step="1"
                  value={form.monthlyDiscount ?? '0'}
                  disabled={Boolean(form.billingStarted)}
                  onChange={(e) => setForm({ ...form, monthlyDiscount: e.target.value })}
                />
                <p className="-mt-2 mb-3 text-xs text-ink-soft">
                  This discount stays the same for all four cohort months.
                  {form.billingStarted && ' It is locked because monthly billing has started.'}
                </p>
              </>
            )}
            {!editingId && (
              <Select label="Cohort" value={form.cohortId} onChange={(e) => setForm({ ...form, cohortId: e.target.value })}>
                <option value="">None</option>
                {cohorts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            )}
            <Notice error={msg.error}>{msg.text}</Notice>
            <button className="btn-primary w-full">{editingId ? 'Save changes' : 'Create student'}</button>
          </form>
        </Modal>
      )}
      {importOpen && (
        <Modal title="Import students from a sheet" onClose={closeImport} wide>
          {!importResult ? (
            <div className="space-y-4">
              <p className="text-sm text-ink-soft">
                Upload an Excel (.xlsx) or CSV sheet with <strong>name</strong> and <strong>email</strong> columns.
                Alternative phone, parent&apos;s phone, age, preferred study time, cohort, and monthly discount are optional.
                Discounts must be from KES 0 to KES 4,000.
                Cohort values must match an existing cohort name.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => downloadCsv('modara-student-import-template.csv', ['name', 'email', 'alternativePhone', 'parentPhone', 'age', 'preferredStudyTime', 'cohort', 'monthlyDiscount'])}
                >
                  Download sheet template
                </button>
                <span className="self-center text-xs text-ink-soft">Up to 500 students, file size up to 2 MB.</span>
              </div>
              <label className="block text-sm font-medium text-ink">
                Spreadsheet file
                <input
                  className="input mt-1"
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={(event) => {
                    setImportFile(event.target.files?.[0] ?? null);
                    setImportPreview(null);
                    setImportError('');
                  }}
                />
              </label>
              <div className="flex justify-end">
                <button type="button" className="btn-primary" disabled={!importFile || importBusy} onClick={previewImport}>
                  {importBusy ? 'Reading sheet…' : 'Preview sheet'}
                </button>
              </div>
              {importError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{importError}</p>}
              {importPreview && (
                <>
                  <div className="rounded-xl bg-slate-50 p-3 text-sm">
                    <strong>{importPreview.validCount}</strong> ready to import · <strong>{importPreview.invalidCount}</strong> need fixing.
                    Invalid or duplicate rows will not be imported.
                  </div>
                  <div className="max-h-72 overflow-auto rounded-xl border border-line">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-slate-50">
                        <tr>
                          <th className="p-2">Row</th><th className="p-2">Name</th><th className="p-2">Email</th>
                          <th className="p-2">Alternative phone</th><th className="p-2">Parent phone</th>
                          <th className="p-2">Age</th><th className="p-2">Study time</th>
                          <th className="p-2">Cohort</th><th className="p-2">Monthly discount</th><th className="p-2">Check</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.rows.map((row) => (
                          <tr key={row.rowNumber} className="border-t border-line align-top">
                            <td className="p-2">{row.rowNumber}</td>
                            <td className="p-2">{row.name || '—'}</td>
                            <td className="p-2">{row.email || '—'}</td>
                            <td className="p-2">{row.phone || '—'}</td>
                            <td className="p-2">{row.parentPhone || '—'}</td>
                            <td className="p-2">{row.age ?? '—'}</td>
                            <td className="p-2">{row.preferredStudyTime || '—'}</td>
                            <td className="p-2">{row.cohortName || '—'}</td>
                            <td className="p-2">{kes(row.monthlyDiscount)}</td>
                            <td className={`p-2 ${row.errors.length ? 'text-red-700' : 'text-emerald'}`}>
                              {row.errors.length ? row.errors.join('; ') : 'Ready'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-xl text-xs text-ink-soft">
                      Imported accounts receive unique temporary passwords and must change them at first sign-in.
                      Download the passwords after import; they will not be shown again.
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={importBusy || importPreview.validCount === 0}
                      onClick={importStudents}
                    >
                      {importBusy ? 'Importing…' : `Import ${importPreview.validCount} students`}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <p role="status" className="rounded-xl bg-emerald/10 p-4 text-sm text-emerald">
                Imported {importResult.createdCount} students; skipped {importResult.skippedCount} rows.
              </p>
              {importResult.createdCount > 0 && (
                <>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => downloadCsv(
                      'modara-student-login-details.csv',
                      ['name', 'email', 'admissionNo', 'temporaryPassword'],
                      importResult.created.map(({ name, email, admissionNo, temporaryPassword }) => [name, email, admissionNo, temporaryPassword]),
                    )}
                  >
                    Download login details
                  </button>
                  <p className="text-sm text-amber-800">
                    Keep this file private and share each temporary password securely with its student.
                  </p>
                </>
              )}
              {importResult.skipped.length > 0 && (
                <div className="max-h-64 overflow-auto rounded-xl border border-line">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-slate-50"><tr><th className="p-2">Row</th><th className="p-2">Email</th><th className="p-2">Reason</th></tr></thead>
                    <tbody>
                      {importResult.skipped.map((row) => (
                        <tr key={`${row.rowNumber}-${row.email}`} className="border-t border-line">
                          <td className="p-2">{row.rowNumber}</td><td className="p-2">{row.email}</td><td className="p-2">{row.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex justify-end">
                <button type="button" className="btn-ghost" onClick={closeImport}>Close</button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
