import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { Badge, Field, Loading, Modal, PageHeader, Table, useFetch } from '../components/ui.jsx';
import { errMsg } from '../lib/format.js';

const emptyGuardian = { name: '', email: '', phone: '' };

export default function Guardians() {
  const guardians = useFetch('/guardians');
  const students = useFetch('/students');
  const [mode, setMode] = useState('');
  const [form, setForm] = useState(emptyGuardian);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedGuardian, setSelectedGuardian] = useState(null);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const openCreate = () => {
    setMode('create');
    setForm(emptyGuardian);
    setSelectedIds([]);
    setSelectedGuardian(null);
    setCreated(null);
    setError('');
  };

  const openLinks = (guardian) => {
    setMode('links');
    setSelectedGuardian(guardian);
    setSelectedIds(guardian.guardianLinks.map(({ student }) => student.id));
    setCreated(null);
    setError('');
  };

  const closeModal = () => {
    setMode('');
    setCreated(null);
    setError('');
  };

  const toggleStudent = (studentId) => {
    setSelectedIds((ids) => ids.includes(studentId)
      ? ids.filter((id) => id !== studentId)
      : [...ids, studentId]);
  };

  const createGuardian = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const guardian = await api.post('/guardians', {
        ...form,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        studentIds: selectedIds,
      });
      setCreated(guardian);
      guardians.reload();
    } catch (requestError) {
      setError(errMsg(requestError));
    } finally {
      setBusy(false);
    }
  };

  const saveLinks = async () => {
    setBusy(true);
    setError('');
    try {
      await api.put(`/guardians/${selectedGuardian.id}/students`, { studentIds: selectedIds });
      toast.success('Linked students updated.');
      closeModal();
      guardians.reload();
    } catch (requestError) {
      setError(errMsg(requestError));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (guardian) => {
    try {
      await api.patch(`/admin/users/${guardian.id}/active`, { active: !guardian.active });
      toast.success(guardian.active ? 'Guardian access suspended.' : 'Guardian access restored.');
      guardians.reload();
    } catch (requestError) {
      toast.error(errMsg(requestError));
    }
  };

  if (!guardians.data || !students.data) return <Loading error={guardians.error || students.error} />;

  return (
    <>
      <PageHeader title="Parents & Guardians">
        <button type="button" className="btn-primary" onClick={openCreate}>Add guardian</button>
      </PageHeader>
      <p className="mb-5 max-w-3xl text-sm text-ink-soft">
        Create verified guardian accounts and choose which students each account may view.
        A guardian can be linked to more than one student, and students can have more than one guardian.
      </p>
      <Table
        rows={guardians.data}
        empty="No guardian accounts have been created yet."
        columns={[
          {
            header: 'Guardian',
            cell: (guardian) => (
              <div>
                <p className="font-semibold text-ink">{guardian.name}</p>
                <p className="text-xs text-ink-soft">{guardian.email}{guardian.phone ? ` · ${guardian.phone}` : ''}</p>
              </div>
            ),
          },
          {
            header: 'Linked students',
            cell: (guardian) => guardian.guardianLinks.length
              ? guardian.guardianLinks.map(({ student }) => (
                <span key={student.id} className="mr-1 inline-block rounded-full bg-slate-100 px-2 py-1 text-xs">
                  {student.user.name} · {student.admissionNo}
                </span>
              ))
              : <span className="text-ink-soft">No students linked</span>,
          },
          { header: 'Access', cell: (guardian) => <Badge>{guardian.active ? 'ACTIVE' : 'SUSPENDED'}</Badge> },
          {
            header: 'Actions',
            cell: (guardian) => (
              <div className="flex flex-wrap gap-3 text-sm">
                <button type="button" className="text-brand" onClick={() => openLinks(guardian)}>Manage students</button>
                <button type="button" className="text-brand" onClick={() => toggleActive(guardian)}>
                  {guardian.active ? 'Suspend access' : 'Restore access'}
                </button>
              </div>
            ),
          },
        ]}
      />
      {mode && (
        <Modal
          title={mode === 'create' ? 'Create guardian account' : `Students linked to ${selectedGuardian.name}`}
          onClose={closeModal}
          wide
        >
          {created ? (
            <div className="space-y-4">
              <p role="status" className="rounded-xl bg-emerald/10 p-4 text-sm text-emerald">
                Guardian account created for <strong>{created.name}</strong> ({created.email}).
              </p>
              <div className="rounded-xl border border-amber/40 bg-amber/10 p-4">
                <p className="text-sm font-semibold text-ink">One-time temporary password</p>
                <code className="mt-2 block break-all rounded bg-white p-3 text-base">{created.temporaryPassword}</code>
                <p className="mt-2 text-sm text-ink-soft">
                  Share this privately with the verified guardian. They must change it when they first sign in.
                  This password will no longer be shown after you close this window.
                </p>
              </div>
              <div className="flex justify-end">
                <button type="button" className="btn-primary" onClick={closeModal}>Done</button>
              </div>
            </div>
          ) : mode === 'create' ? (
            <form onSubmit={createGuardian}>
              <p className="mb-4 text-sm text-ink-soft">
                Confirm the guardian's identity and email address with the family before creating access.
              </p>
              <Field label="Guardian full name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={100} required />
              <Field label="Verified email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
              <Field label="Phone (optional)" type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} maxLength={30} />
              <StudentPicker students={students.data} selectedIds={selectedIds} onToggle={toggleStudent} />
              {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <div className="flex justify-end">
                <button className="btn-primary" disabled={busy}>{busy ? 'Creating account…' : 'Create guardian'}</button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-ink-soft">
                Select only students whose guardian relationship has been confirmed by the school.
              </p>
              <StudentPicker students={students.data} selectedIds={selectedIds} onToggle={toggleStudent} />
              {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" className="btn-ghost" onClick={closeModal}>Cancel</button>
                <button type="button" className="btn-primary" disabled={busy} onClick={saveLinks}>
                  {busy ? 'Saving…' : 'Save student links'}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

function StudentPicker({ students, selectedIds, onToggle }) {
  return (
    <fieldset className="mb-4">
      <legend className="mb-2 text-sm font-semibold text-ink">Linked students (optional)</legend>
      <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
        {students.length ? students.map((student) => (
          <label key={student.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
            <input type="checkbox" checked={selectedIds.includes(student.id)} onChange={() => onToggle(student.id)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{student.user.name}</span>
              <span className="block text-xs text-ink-soft">
                {student.admissionNo}{student.cohort?.name ? ` · ${student.cohort.name}` : ''}
              </span>
            </span>
          </label>
        )) : <p className="p-3 text-sm text-ink-soft">There are no student records yet.</p>}
      </div>
    </fieldset>
  );
}
