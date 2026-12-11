import { useState } from 'react';
import { useConfirm } from '../providers/ConfirmProvider.jsx';
import { api } from '../lib/api.js';
import { Field, Loading, Modal, Notice, PageHeader, Select, Table, TextArea, useFetch } from '../components/ui.jsx';
import { errMsg } from '../lib/format.js';

const blankQuestion = () => ({ text: '', topic: '', options: ['', '', '', ''], answer: 0 });

function ImportQuestions({ moduleId, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [questions, setQuestions] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const preview = async (event) => {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setMessage('');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('moduleId', moduleId);
    try {
      const result = await api.post('/question-bank/import/preview', formData);
      setQuestions(result.questions);
    } catch (error) {
      setMessage(errMsg(error));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!questions || questions.some((question) => question.answer === null)) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await api.post('/question-bank/import', {
        moduleId,
        questions: questions.map(({ number, ...question }) => question),
      });
      onImported(result.imported);
    } catch (error) {
      setMessage(errMsg(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Import questions from a document" onClose={onClose} wide>
      <form onSubmit={preview} className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1 text-sm font-medium text-ink-soft">
          PDF or Word document (.pdf, .docx)
          <input className="input mt-1" type="file" accept=".pdf,.docx"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setQuestions(null);
              setMessage('');
            }} />
        </label>
        <button className="btn-primary" disabled={!file || busy}>
          {busy ? 'Reading document…' : 'Preview questions'}
        </button>
      </form>
      <Notice error>{message}</Notice>
      {questions && (
        <>
          <p className="mb-3 text-sm text-ink-soft">
            Found {questions.length} questions. Review each correct answer before importing into this module’s question bank. Existing quizzes will not be changed.
            {questions.some((question) => question.answer === null) && ' This document has no complete answer key, so choose the correct option for every question.'}
          </p>
          <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            {questions.map((question, index) => (
              <section key={`${question.number}-${index}`} className="rounded-lg border border-line p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  Question {question.number} · {question.topic}
                </p>
                <p className="my-2 font-medium">{question.text}</p>
                <ul className="mb-3 space-y-1 text-sm">
                  {question.options.map((option, optionIndex) => (
                    <li key={optionIndex}>{String.fromCharCode(65 + optionIndex)}. {option}</li>
                  ))}
                </ul>
                <label className="label" htmlFor={`import-answer-${index}`}>Correct answer</label>
                <select id={`import-answer-${index}`} className="input"
                  value={question.answer ?? ''}
                  onChange={(event) => setQuestions((current) => current.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, answer: event.target.value === '' ? null : Number(event.target.value) }
                      : item))}
                >
                  <option value="">Choose the correct option…</option>
                  {question.options.map((option, optionIndex) => (
                    <option key={optionIndex} value={optionIndex}>
                      {String.fromCharCode(65 + optionIndex)}. {option}
                    </option>
                  ))}
                </select>
              </section>
            ))}
          </div>
          <button type="button" className="btn-primary mt-4 w-full"
            disabled={busy || questions.some((question) => question.answer === null)}
            onClick={save}>
            {busy ? 'Importing…' : `Import ${questions.length} questions`}
          </button>
        </>
      )}
    </Modal>
  );
}

export default function QuestionBank() {
  const confirm = useConfirm();
  const courses = useFetch('/courses');
  const [courseId, setCourseId] = useState('');
  const course = useFetch(courseId ? `/courses/${courseId}` : null);
  const [moduleId, setModuleId] = useState('');
  const bank = useFetch(moduleId ? `/question-bank?moduleId=${encodeURIComponent(moduleId)}` : null);
  const [form, setForm] = useState(blankQuestion());
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);

  const reset = () => {
    setForm(blankQuestion());
    setEditingId(null);
    setMessage('');
  };
  const edit = (question) => {
    setEditingId(question.id);
    setForm({
      text: question.text,
      topic: question.topic,
      options: question.options,
      answer: question.answer,
    });
    setMessage('');
  };
  const save = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      options: form.options.map((option) => option.trim()),
    };
    try {
      if (editingId) {
        await api.patch(`/question-bank/${editingId}`, payload);
      } else {
        await api.post('/question-bank', { ...payload, moduleId });
      }
      reset();
      bank.reload();
    } catch (error) {
      setMessage(errMsg(error));
    }
  };
  const remove = async (question) => {
    if (!await confirm({
      title: 'Delete question?',
      message: `Delete this question from the module question bank? Existing quizzes will not change.`,
      confirmText: 'Delete',
      variant: 'danger',
    })) return;
    try {
      await api.del(`/question-bank/${question.id}`);
      bank.reload();
      if (editingId === question.id) reset();
    } catch (error) {
      setMessage(errMsg(error));
    }
  };
  const updateOption = (index, value) => {
    setForm((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) => optionIndex === index ? value : option),
    }));
  };
  const setOptionCount = (count) => {
    setForm((current) => ({
      ...current,
      options: current.options.slice(0, count).concat(Array(Math.max(0, count - current.options.length)).fill('')),
      answer: Math.min(current.answer, count - 1),
    }));
  };

  if (!courses.data) return <Loading error={courses.error} />;
  return (
    <>
      <PageHeader title="Module question bank">
        <button className="btn-primary" disabled={!moduleId} onClick={() => setImporting(true)}>
          Import PDF / DOCX
        </button>
      </PageHeader>
      <section className="card mb-6 grid gap-3 sm:grid-cols-2">
        <Select
          label="Course"
          value={courseId}
          onChange={(event) => {
            setCourseId(event.target.value);
            setModuleId('');
            reset();
          }}
        >
          <option value="">Select a course…</option>
          {courses.data.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </Select>
        <Select
          label="Module"
          value={moduleId}
          disabled={!course.data?.modules?.length}
          onChange={(event) => {
            setModuleId(event.target.value);
            reset();
          }}
        >
          <option value="">Select a module…</option>
          {course.data?.modules?.map((module) => (
            <option key={module.id} value={module.id}>{module.title}</option>
          ))}
        </Select>
      </section>

      {moduleId && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <form onSubmit={save} className="card">
            <h2 className="mb-4 text-lg font-semibold">{editingId ? 'Edit saved question' : 'Add a question'}</h2>
            <Field label="Topic" required maxLength={80} value={form.topic}
              onChange={(event) => setForm({ ...form, topic: event.target.value })} />
            <TextArea label="Question" required maxLength={500} rows="3" value={form.text}
              onChange={(event) => setForm({ ...form, text: event.target.value })} />
            {form.options.map((option, index) => (
              <div key={index} className="mb-2 flex items-center gap-2">
                <input type="radio" name="bank-correct-answer" title="Correct answer"
                  checked={form.answer === index} onChange={() => setForm({ ...form, answer: index })} />
                <input className="input" required maxLength={300} placeholder={`Option ${index + 1}`}
                  value={option} onChange={(event) => updateOption(index, event.target.value)} />
              </div>
            ))}
            <div className="mb-3 flex gap-2">
              <button type="button" className="btn-ghost" disabled={form.options.length <= 2}
                onClick={() => setOptionCount(form.options.length - 1)}>− Option</button>
              <button type="button" className="btn-ghost" disabled={form.options.length >= 6}
                onClick={() => setOptionCount(form.options.length + 1)}>+ Option</button>
            </div>
            <p className="mb-3 text-xs text-ink-soft">Select the radio beside the correct answer. Saved questions can be reused in module quizzes.</p>
            <Notice error>{message}</Notice>
            <div className="flex gap-2">
              <button className="btn-primary flex-1">{editingId ? 'Save changes' : 'Save question'}</button>
              {editingId && <button type="button" className="btn-ghost" onClick={reset}>Cancel</button>}
            </div>
          </form>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Saved questions</h2>
            {!bank.data ? <Loading error={bank.error} /> : (
              <Table
                rows={bank.data}
                empty="No questions saved for this module yet."
                columns={[
                  { header: 'Topic and question', cell: (question) => (
                    <>
                      <p className="font-medium">{question.topic}</p>
                      <p>{question.text}</p>
                      <p className="mt-1 text-xs text-ink-soft">
                        Correct answer: {question.options[question.answer]}
                      </p>
                    </>
                  ) },
                  { header: 'Actions', cell: (question) => (
                    <div className="flex gap-3 text-sm">
                      <button className="text-brand" onClick={() => edit(question)}>Edit</button>
                      <button className="text-red-600" onClick={() => remove(question)}>Delete</button>
                    </div>
                  ) },
                ]}
              />
            )}
          </section>
        </div>
      )}
      {importing && (
        <ImportQuestions
          moduleId={moduleId}
          onClose={() => setImporting(false)}
          onImported={(count) => {
            setImporting(false);
            setMessage(`${count} questions imported. You can now select them when creating a module quiz.`);
            bank.reload();
          }}
        />
      )}
    </>
  );
}
