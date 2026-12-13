import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useConfirm } from '../providers/ConfirmProvider.jsx';
import { api } from '../lib/api.js';
import { Field, Loading, Modal, Notice, PageHeader, useFetch } from '../components/ui.jsx';
import RichEditor from '../components/RichEditor.jsx';
import SharedLearningNotes from '../components/SharedLearningNotes.jsx';
import { getMissingCodingNotes } from '../data/codingNotes.js';
import { errMsg } from '../lib/format.js';

const starterModules = [
  'Computer Basics',
  'Entrepreneurship',
  'Communication Skills',
  'HTML',
  'CSS',
  'JavaScript',
  'React',
  'Node.js',
  'SQLite',
];

async function addLessonMaterial(lessonId, { title, url, file }) {
  const formData = new FormData();
  formData.append('lessonId', lessonId);
  formData.append('title', title.trim());
  if (url) formData.append('url', url);
  if (file) formData.append('file', file);
  return api.post('/materials', formData);
}

// Files and links attached to a single lesson.
function Attachments({ lessonId }) {
  const { data, reload } = useFetch(`/lessons/${lessonId}`);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const add = async (e) => {
    e.preventDefault();
    try {
      await addLessonMaterial(lessonId, { title, url, file });
      setTitle(''); setUrl(''); setFile(null); setMsg(''); e.target.reset(); reload();
    } catch (err) { setMsg(errMsg(err)); }
  };
  const del = async (id) => { await api.del(`/materials/${id}`); reload(); };
  return (
    <div className="mt-2 rounded-sm border border-line p-3">
      <p className="mb-2 font-medium">Lesson resources (files, videos, links)</p>
      <ul className="mb-3 space-y-1 text-sm">
        {data?.materials.map((m) => <li key={m.id} className="flex justify-between"><span>{m.title} <span className="text-ink-soft">({m.url ? 'link' : m.fileName})</span></span><button type="button" className="text-red-600" onClick={() => del(m.id)}>Remove</button></li>)}
        {data && !data.materials.length && <li className="text-ink-soft">None yet.</li>}
      </ul>
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-2">
        <input aria-label="Resource title" className="input" placeholder="Resource title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <input aria-label="Video or page link" className="input" type="url" placeholder="Video or page link (YouTube plays inline)" value={url} onChange={(e) => { setUrl(e.target.value); if (e.target.value) setFile(null); }} />
        <input aria-label="Resource file" className="input" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,.png,.jpg,.jpeg,.gif,.html,.css,.js,.json" onChange={(e) => { const selectedFile = e.target.files[0] ?? null; setFile(selectedFile); if (selectedFile) setUrl(''); }} />
        <button className="btn-ghost" disabled={!url && !file}>Add attachment</button>
      </form>
      <Notice error>{msg}</Notice>
    </div>
  );
}

// Learning content authoring for admins and instructors.
function CourseTree({ id }) {
  const confirm = useConfirm();
  const { data, reload } = useFetch(`/courses/${id}`);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [resource, setResource] = useState({ title: '', url: '', file: null });
  const [attachmentRevision, setAttachmentRevision] = useState(0);
  const [msg, setMsg] = useState('');
  const [addingStarterModules, setAddingStarterModules] = useState(false);
  const [addingCodingNotes, setAddingCodingNotes] = useState(false);

  const openModal = (m) => {
    setForm(m.initial ?? {});
    setResource({ title: '', url: '', file: null });
    setMsg('');
    setModal(m);
  };
  const save = async (e) => {
    e.preventDefault();
    try {
      if (modal.kind === 'module') await api.post(`/courses/${id}/modules`, { title: form.title });
      if (modal.kind === 'lesson') {
        const l = await api.post(`/modules/${modal.moduleId}/lessons`, form);
        setModal({ kind: 'edit', lessonId: l.id, created: true });
        setForm({ title: form.title, summary: form.summary, content: form.content });
        reload();
        if (resource.file || resource.url) {
          try {
            await addLessonMaterial(l.id, resource);
            setResource({ title: '', url: '', file: null });
            setAttachmentRevision((revision) => revision + 1);
          } catch (uploadError) {
              setMsg(`Lesson saved, but its resource could not be uploaded. Use Lesson resources above to retry. ${errMsg(uploadError)}`);
          }
        }
        return;
      }
      if (modal.kind === 'edit') await api.patch(`/lessons/${modal.lessonId}`, form);
      setModal(null);
      reload();
    } catch (err) { setMsg(errMsg(err)); }
  };
  const del = async (path, what, name) => {
    if (!await confirm({
      title: `Delete ${what}?`,
      message: `Delete this ${what} "${name}"?`,
      confirmText: 'Delete',
      variant: 'danger',
    })) return;
    await api.del(path);
    reload();
  };
  const addStarterModules = async () => {
    const existing = new Set(data.modules.map((module) => module.title.trim().toLowerCase()));
    const missing = starterModules.filter((title) => !existing.has(title.toLowerCase()));
    setAddingStarterModules(true);
    setMsg('');
    try {
      for (const title of missing) await api.post(`/courses/${id}/modules`, { title });
      reload();
    } catch (err) {
      setMsg(errMsg(err));
      reload();
    } finally {
      setAddingStarterModules(false);
    }
  };
  const addCodingNotes = async () => {
    setAddingCodingNotes(true);
    setMsg('');
    try {
      for (const { moduleId, ...lesson } of getMissingCodingNotes(data.modules)) {
        await api.post(`/modules/${moduleId}/lessons`, lesson);
      }
      reload();
    } catch (err) {
      setMsg(errMsg(err));
      reload();
    } finally {
      setAddingCodingNotes(false);
    }
  };

  if (!data) return <Loading />;
  const missingCodingNotes = getMissingCodingNotes(data.modules);
  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm text-ink-soft">
        Add lesson notes and attach files or links. Learners can open resources from each lesson and mark the lesson complete to update their progress.
      </p>
      {data.modules.map((m) => (
        <div key={m.id} className="rounded-sm border border-line p-3">
          <div className="flex items-center justify-between">
            <p className="font-display font-semibold">{m.title}</p>
            <div className="flex gap-3 text-sm">
              <button className="text-brand" onClick={() => openModal({ kind: 'lesson', moduleId: m.id })}>+ Lesson</button>
              <button className="text-red-600" onClick={() => del(`/modules/${m.id}`, 'module', m.title)}>Delete</button>
            </div>
          </div>
          <ul className="mt-2 space-y-1">
            {m.lessons.map((l) => (
              <li key={l.id} className="flex items-center justify-between text-sm">
                <Link className="hover:underline" to={`/lessons/${l.id}`}>{l.title}</Link>
                <span className="flex gap-3">
                  <button className="text-brand" onClick={() => openModal({ kind: 'edit', lessonId: l.id, initial: { title: l.title, summary: l.summary, content: l.content } })}>Edit</button>
                  <button className="text-red-600" onClick={() => del(`/lessons/${l.id}`, 'lesson', l.title)}>Delete</button>
                </span>
              </li>
            ))}
            {!m.lessons.length && <li className="text-sm text-ink-soft">No lessons yet.</li>}
          </ul>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={() => openModal({ kind: 'module' })}>+ Add module</button>
        {missingCodingNotes.length > 0 && (
          <>
            <button className="btn-ghost" onClick={addCodingNotes} disabled={addingCodingNotes}>
              {addingCodingNotes ? 'Adding coding notes…' : `Add coding notes (${missingCodingNotes.length} lessons)`}
            </button>
            <p className="basis-full text-xs text-ink-soft">
              Adds original study notes with links to W3Schools tutorials in matching coding modules.
            </p>
          </>
        )}
        {starterModules.some((title) => !data.modules.some((module) => module.title.trim().toLowerCase() === title.toLowerCase())) && (
          <button className="btn-ghost" onClick={addStarterModules} disabled={addingStarterModules}>
            {addingStarterModules ? 'Adding modules…' : 'Add the 9 suggested modules'}
          </button>
        )}
      </div>
      <Notice error>{msg}</Notice>
      {modal && (
        <Modal wide={modal.kind !== 'module'} title={modal.kind === 'module' ? 'New module' : modal.kind === 'lesson' ? 'New lesson' : 'Edit lesson'} onClose={() => setModal(null)}>
          {modal.lessonId && <Attachments key={`${modal.lessonId}-${attachmentRevision}`} lessonId={modal.lessonId} />}
          <form onSubmit={save}>
            <Field aria-label={modal.kind === 'module' ? 'Module title' : 'Lesson title'} label="Title" value={form.title ?? ''} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            {modal.kind !== 'module' && (
              <>
                <Field label="Summary" value={form.summary ?? ''} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
                <label className="label">Lesson notes (write or paste text)</label>
                <RichEditor value={form.content ?? ''} onChange={(content) => setForm({ ...form, content })} />
                {modal.kind === 'lesson' && (
                  <section className="mb-4 rounded-sm border border-line p-3">
                    <h3 className="font-medium">Attach a file or link (optional)</h3>
                    <p className="my-2 text-sm text-ink-soft">
                      Add a PDF, Word document, presentation, or video link for learners. It will be attached after you save the lesson.
                    </p>
                    <Field aria-label="Resource title" label="Resource title" value={resource.title} onChange={(e) => setResource({ ...resource, title: e.target.value })} required={Boolean(resource.file || resource.url)} />
                    <label className="label" htmlFor="new-lesson-resource-file">File (up to 10 MB)</label>
                    <input id="new-lesson-resource-file" className="input mb-3" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,.png,.jpg,.jpeg,.gif,.html,.css,.js,.json" disabled={Boolean(resource.url)} onChange={(e) => setResource({ ...resource, file: e.target.files[0] ?? null })} />
                    <Field aria-label="Video or page link" label="Or video/page link" type="url" value={resource.url} disabled={Boolean(resource.file)} onChange={(e) => setResource({ ...resource, url: e.target.value })} />
                  </section>
                )}
              </>
            )}
            <Notice error>{msg}</Notice>
            {modal.created && <Notice>Lesson saved. Add or manage resources in the section above.</Notice>}
            <button className="btn-primary w-full">Save</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function Courses() {
  const { data, error } = useFetch('/courses');
  const [openId, setOpenId] = useState(null);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHeader title="Learning content" />
      <SharedLearningNotes canManage />
      <div className="grid gap-4">
        {data.map((c) => (
          <div key={c.id} className="card">
            <h3 className="text-lg font-semibold">{c.title}</h3>
            <p className="text-sm text-ink-soft">{c.description}</p>
            <button className="btn-ghost mt-3" onClick={() => setOpenId(openId === c.id ? null : c.id)}>
              {openId === c.id ? 'Hide' : 'Manage'} {c._count.modules} modules
            </button>
            {openId === c.id && <CourseTree id={c.id} />}
          </div>
        ))}
      </div>
    </>
  );
}
