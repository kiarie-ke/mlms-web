import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { Badge, Field, Loading, Modal, Notice, PageHeader, Select, Stat, Table, useFetch } from '../components/ui.jsx';
import { errMsg, fmtDate, fmtDateOnly, kes } from '../lib/format.js';

const METHODS = ['CASH', 'BANK', 'MPESA', 'OTHER'];
const MONTHLY_FEE = 8000;
const MAX_DISCOUNT = 4000;
const monthlyTitle = (planTitle = 'Monthly tuition') => `${planTitle} - ${new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date())}`;
const payable = (i) => i.amount - i.discount + (i.carryForward ?? 0);
const bal = (i) => payable(i) - i.paid;

function playReceiptPrinterSound() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) {
    console.warn('Receipt printer sound is unavailable in this browser');
    return;
  }

  let audio;
  let closeRequested = false;
  const closeAudio = () => {
    if (!audio || closeRequested || audio.state === 'closed') return;
    closeRequested = true;
    audio.close().catch((error) => console.warn('Could not close receipt audio context', error));
  };
  try {
    audio = new AudioContextClass();
    const now = audio.currentTime;
    const output = audio.createGain();
    output.gain.setValueAtTime(0.055, now);
    output.connect(audio.destination);

    const motor = audio.createOscillator();
    const motorFilter = audio.createBiquadFilter();
    const motorVolume = audio.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(78, now);
    motorFilter.type = 'lowpass';
    motorFilter.frequency.setValueAtTime(240, now);
    motorVolume.gain.setValueAtTime(0.0001, now);
    motorVolume.gain.exponentialRampToValueAtTime(0.12, now + 0.12);
    motorVolume.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    motor.connect(motorFilter);
    motorFilter.connect(motorVolume);
    motorVolume.connect(output);
    motor.start(now);
    motor.stop(now + 1.08);

    for (let tick = 0; tick < 7; tick += 1) {
      const startAt = now + tick * 0.14;
      const click = audio.createOscillator();
      const clickVolume = audio.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(tick % 2 ? 1450 : 1050, startAt);
      clickVolume.gain.setValueAtTime(0.0001, startAt);
      clickVolume.gain.exponentialRampToValueAtTime(0.16, startAt + 0.008);
      clickVolume.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.045);
      click.connect(clickVolume);
      clickVolume.connect(output);
      click.start(startAt);
      click.stop(startAt + 0.05);
    }

    audio.resume().catch((error) => {
      console.warn('Could not start receipt printer sound', error);
      closeAudio();
    });
    window.setTimeout(closeAudio, 1200);
  } catch (error) {
    closeAudio();
    console.warn('Could not play receipt printer sound', error);
  }
}

function ReceiptDialog({ receipt, onClose }) {
  const { payment, invoice, copyLabel } = receipt;
  const studentName = invoice.student?.user?.name ?? '—';
  const details = [
    ['STUDENT NAME', studentName],
    ['INVOICE AMOUNT (KSh)', kes(invoice.amount)],
    ['DISCOUNT GIVEN (KSh)', kes(invoice.discount)],
    ...(invoice.billingMonth ? [['PREVIOUS BALANCE (KSh)', kes(invoice.carryForward)]] : []),
    ...(invoice.billingMonth ? [['MONTHLY PAYABLE (KSh)', kes(payable(invoice))]] : []),
    ['AMOUNT RECEIVED (KSh)', kes(payment.amount)],
    ['MODE OF PAYMENT', payment.method],
    ['RECEIVED BY', payment.recordedBy?.name ?? '—'],
    ['BALANCE AFTER PAYMENT (KSh)', kes(bal(invoice))],
  ];

  return (
    <Modal title="Student fee receipt" onClose={onClose} wide>
      <div className="receipt-print-scene">
        <div className="receipt-printer print:hidden" aria-hidden="true">
          <div className="receipt-printer-display">
            <span className="receipt-printer-status"><span /> Receipt generated</span>
            <div className="mt-3 flex items-end justify-between gap-3">
              <span className="text-sm text-slate-300">Student fee payment</span>
              <strong className="text-lg">{kes(payment.amount)}</strong>
            </div>
          </div>
          <div className="receipt-printer-slot" />
        </div>
        <article id="receipt" className="receipt-paper mx-auto max-w-md border border-slate-200 bg-white p-6 text-slate-800 sm:p-8">
          <header className="text-center">
            <img src="/logo.png" alt="MODARA" className="mx-auto mb-2 h-16 w-auto object-contain" />
            <h1 className="font-display text-xl font-bold tracking-widest">MODARA</h1>
            <p className="text-[9px] tracking-[0.2em] text-slate-500">TECHNOLOGY AND DESIGN INSTITUTION</p>
            <h2 className="mt-4 text-xl font-bold">STUDENT FEE RECEIPT</h2>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{copyLabel}</p>
          </header>
          <div className="mt-5 grid grid-cols-2 gap-3 bg-slate-100 p-3 text-xs">
            <p><span className="font-semibold">Receipt No.</span> {`MOD-${payment.id.toUpperCase()}`}</p>
            <p className="text-right"><span className="font-semibold">Date Paid</span> {fmtDateOnly(payment.paidAt)}</p>
          </div>
          <dl className="mt-4 border border-slate-200 text-xs">
            {details.map(([label, value]) => (
              <div key={label} className="grid min-h-11 grid-cols-2 border-b border-slate-200 last:border-b-0">
                <dt className="flex items-center bg-slate-100 px-3 py-3 font-semibold">{label}</dt>
                <dd className="flex items-center px-3 py-3">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 border-t border-sky-400 pt-3 text-center text-xs italic text-slate-500">Thank you for choosing Modara.</p>
        </article>
      </div>
      <div className="mt-4 flex gap-2 print:hidden">
        <button className="btn-primary flex-1" onClick={() => window.print()}>Print / save PDF</button>
        <button className="btn-ghost" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

function Student() {
  const { data, error } = useFetch('/fees/mine');
  const programmeSummary = useFetch('/fees/mine/summary');
  const [receipt, setReceipt] = useState(null);
  if (!data || !programmeSummary.data) return <Loading error={error || programmeSummary.error} />;
  return (
    <>
      <PageHeader title="My fees" />
      <div className="mb-6 max-w-xs"><Stat label="Remaining programme balance" value={kes(programmeSummary.data.remainingBalance)} /></div>
      <Table rows={data} columns={[
        { header: 'Invoice', cell: (i) => i.title },
        { header: 'Carried forward', cell: (i) => i.billingMonth ? kes(i.carryForward) : '—' },
        { header: 'Monthly payable', cell: (i) => kes(payable(i)) },
        { header: 'Paid', cell: (i) => kes(i.paid) },
        { header: 'Balance', cell: (i) => kes(i.status === 'VOID' ? 0 : bal(i)) },
        { header: 'Due', cell: (i) => fmtDate(i.dueDate) },
        { header: 'Status', cell: (i) => <Badge>{i.status}</Badge> },
        { header: 'Payments / receipts', cell: (i) => (
          <div className="space-y-2">
            {i.payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2">
                <span>{fmtDateOnly(p.paidAt)}: {kes(p.amount)} ({p.method})</span>
                <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => {
                  playReceiptPrinterSound();
                  setReceipt({ payment: p, invoice: i, copyLabel: 'STUDENT COPY' });
                }}>View receipt</button>
              </div>
            ))}
            {!i.payments.length && '—'}
          </div>
        ) },
      ]} />
      <p className="mt-3 text-sm text-ink-soft">Pay at the school office or by bank transfer; the office records your payment here.</p>
      {receipt && <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}

function Admin() {
  const [tab, setTab] = useState('invoices');
  const invoices = useFetch('/fees');
  const plans = useFetch('/fees/plans');
  const students = useFetch('/students');
  const cohorts = useFetch('/cohorts');
  const courses = useFetch('/courses');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [msg, setMsg] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [receiptsFor, setReceiptsFor] = useState(null);
  const open = (kind, initial = {}) => { setForm(initial); setMsg(''); setModal(kind); };
  const num = (v) => Number(v || 0);
  const today = new Date();
  const todayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const submit = async (e) => {
    e.preventDefault();
    if (modal === 'delete' && form.confirmation !== 'DELETE') {
      setMsg('Type DELETE to confirm this action.');
      return;
    }
    try {
      const due = form.dueDate ? new Date(form.dueDate).toISOString() : undefined;
      if (modal === 'pay') {
        const result = await api.post(`/fees/${form.id}/payments`, { amount: num(form.amount), method: form.method || 'CASH', reference: form.reference, paidAt: form.paidAt });
        playReceiptPrinterSound();
        setReceipt({ payment: result.payment, invoice: result.payment.invoice, copyLabel: 'OFFICE COPY' });
      }
      if (modal === 'delete') {
        await api.del(`/fees/${form.id}`);
        toast.success('Unpaid invoice deleted.');
      }
      if (modal === 'voidInvoice') {
        await api.post(`/fees/${form.id}/void`);
        toast.success('Invoice voided. Payment history was preserved.');
      }
      if (modal === 'invoice') await api.post('/fees', { studentId: form.studentId, title: form.title, amount: num(form.amount), discount: num(form.discount), dueDate: due });
      if (modal === 'discount') await api.patch(`/fees/${form.id}`, { discount: num(form.discount), dueDate: due });
      if (modal === 'plan') await api.post('/fees/plans', { title: form.title, amount: num(form.amount), courseId: form.courseId || undefined });
      if (modal === 'assign') {
        const r = await api.post(`/fees/plans/${form.id}/assign`, { cohortId: form.cohortId, discount: num(form.discount), dueDate: due });
        toast.success(`${r.created} invoices created.`);
      }
      setModal(null);
      invoices.reload();
      plans.reload();
    } catch (err) { setMsg(errMsg(err)); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (!invoices.data) return <Loading error={invoices.error} />;
  const visibleInvoices = invoices.data.filter((i) => tab === 'voided' ? i.status === 'VOID' : i.status !== 'VOID');
  const titles = { pay: 'Record payment', invoice: 'New invoice', discount: 'Discount & due date', plan: 'New fee plan', assign: 'Assign plan to cohort', delete: 'Delete unpaid invoice', voidInvoice: 'Void invoice' };
  return (
    <>
      <PageHeader title="Fees & payments">
        <button className="btn-ghost" onClick={() => open('plan', { title: 'Monthly tuition', amount: MONTHLY_FEE })}>New plan</button>
        <button className="btn-primary" onClick={() => open('invoice', { title: monthlyTitle(), amount: MONTHLY_FEE, discount: 0 })}>New invoice</button>
      </PageHeader>
      <p className="mb-4 rounded-xl border border-brand/15 bg-brand/5 px-4 py-3 text-sm text-ink-soft">
        Monthly tuition is KES 8,000 for four cohort months. Each student&apos;s agreed discount (up to KES 4,000) is applied automatically and stays fixed once billing begins. Unpaid balances and overpayments carry into the next month. Use manual invoices for other charges.
      </p>
      <div className="mb-4 flex gap-2">
        {['invoices', 'voided', 'plans'].map((t) => <button key={t} className={tab === t ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab(t)}>{t === 'invoices' ? 'Active invoices' : t === 'voided' ? 'Voided history' : 'Fee plans'}</button>)}
      </div>
      {tab !== 'plans' ? (
        <>
        {tab !== 'invoices' && (
          <p className="mb-3 text-sm text-ink-soft">Voided invoices are kept here with their payment history and no longer contribute to balances.</p>
        )}
        <Table rows={visibleInvoices} columns={[
          { header: 'Student', cell: (i) => i.student.user.name },
          { header: 'Invoice', cell: (i) => i.title },
          { header: 'Carried forward', cell: (i) => i.billingMonth ? kes(i.carryForward) : '—' },
          { header: 'Monthly payable', cell: (i) => kes(payable(i)) },
          { header: 'Paid', cell: (i) => kes(i.paid) },
          { header: 'Last paid', cell: (i) => fmtDateOnly(i.payments?.[0]?.paidAt) },
          { header: 'Balance', cell: (i) => kes(i.status === 'VOID' ? 0 : bal(i)) },
          { header: 'Due', cell: (i) => fmtDate(i.dueDate) },
          { header: 'Status', cell: (i) => <Badge>{i.status}</Badge> },
          { header: 'Actions', cell: (i) => (
            <div className="flex gap-3 text-sm">
              {i.status !== 'PAID' && i.status !== 'VOID' && <button className="text-brand" onClick={() => open('pay', { id: i.id, method: 'CASH', amount: bal(i), paidAt: todayDate, monthlyBilling: Boolean(i.billingMonth) })}>Record payment</button>}
              {!!i.payments?.length && <button className="text-brand" onClick={() => setReceiptsFor(i)}>Receipts ({i.payments.length})</button>}
              {i.status !== 'VOID' && !i.billingMonth && <button className="text-brand" onClick={() => open('discount', { id: i.id, discount: i.discount })}>Discount</button>}
              {i.status !== 'VOID' && !i.billingMonth && i.paid === 0 && !i.payments?.length && ['UNPAID', 'OVERDUE'].includes(i.status) && (
                <button className="text-red-700" onClick={() => open('delete', { id: i.id, title: i.title })}>Delete</button>
              )}
              {i.status !== 'VOID' && (i.billingMonth || !(i.paid === 0 && !i.payments?.length && ['UNPAID', 'OVERDUE'].includes(i.status))) && (
                <button className="text-amber-700" onClick={() => open('voidInvoice', { id: i.id, title: i.title })}>Void</button>
              )}
            </div>
          ) },
        ]} />
        </>
      ) : (
        <Table rows={plans.data ?? []} columns={[
          { header: 'Plan', cell: (p) => p.title },
          { header: 'Course', cell: (p) => p.course?.title ?? '—' },
          { header: 'Amount', cell: (p) => kes(p.amount) },
          { header: '', cell: (p) => <button className="btn-ghost" onClick={() => open('assign', { id: p.id, title: monthlyTitle(p.title), discount: 0 })}>Assign to cohort</button> },
        ]} />
      )}
      {modal && (
        <Modal title={titles[modal]} onClose={() => setModal(null)}>
          <form onSubmit={submit}>
            {modal === 'invoice' && (
              <Select label="Student" required value={form.studentId ?? ''} onChange={set('studentId')}>
                <option value="">Select…</option>
                {students.data?.map((s) => <option key={s.id} value={s.id}>{s.user.name}</option>)}
              </Select>
            )}
            {['invoice', 'plan', 'assign'].includes(modal) && <Field label="Title" required value={form.title ?? ''} onChange={set('title')} />}
            {modal === 'plan' && (
              <Select label="Course (optional)" value={form.courseId ?? ''} onChange={set('courseId')}>
                <option value="">Any</option>
                {courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Select>
            )}
            {modal === 'assign' && (
              <Select label="Cohort" required value={form.cohortId ?? ''} onChange={set('cohortId')}>
                <option value="">Select…</option>
                {cohorts.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            )}
            {['invoice', 'plan', 'pay'].includes(modal) && <Field label={modal === 'plan' ? 'Monthly amount (KES)' : 'Amount (KES)'} type="number" min="1" step="1" required value={form.amount ?? ''} onChange={set('amount')} />}
            {['invoice', 'discount', 'assign'].includes(modal) && <Field label={`Discount (KES, max ${MAX_DISCOUNT.toLocaleString()})`} type="number" min="0" max={MAX_DISCOUNT} step="1" value={form.discount ?? ''} onChange={set('discount')} />}
            {['invoice', 'discount', 'assign'].includes(modal) && <Field label="Due date" type="date" value={form.dueDate ?? ''} onChange={set('dueDate')} />}
            {modal === 'pay' && (
              <>
                {form.monthlyBilling && (
                  <p className="mb-3 rounded-lg bg-brand/5 p-3 text-sm text-ink-soft">
                    You may record more than this month&apos;s payable amount. Any overpayment will credit the next cohort month.
                  </p>
                )}
                <Field label="Date paid" type="date" required value={form.paidAt ?? ''} onChange={set('paidAt')} />
                <Select label="Method" value={form.method} onChange={set('method')}>{METHODS.map((m) => <option key={m}>{m}</option>)}</Select>
                <Field label="Reference" value={form.reference ?? ''} onChange={set('reference')} />
              </>
            )}
            {modal === 'delete' && (
              <>
                <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                  This permanently deletes “{form.title}”. Only invoices with no payments can be deleted. Type DELETE to confirm.
                </p>
                <Field label="Type DELETE to confirm" required value={form.confirmation ?? ''} onChange={set('confirmation')} />
              </>
            )}
            {modal === 'voidInvoice' && (
              <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                This moves “{form.title}” to voided history, removes it from current balances, and preserves all payments and receipts. No further payments can be recorded.
              </p>
            )}
            <Notice error>{msg}</Notice>
            <button className={modal === 'delete' ? 'btn-primary w-full !bg-red-700' : 'btn-primary w-full'}>{modal === 'delete' ? 'Delete invoice' : modal === 'voidInvoice' ? 'Void invoice' : 'Save'}</button>
          </form>
        </Modal>
      )}
      {receiptsFor && (
        <Modal title={`Receipts for ${receiptsFor.student.user.name}`} onClose={() => setReceiptsFor(null)}>
          <div className="space-y-3">
            {receiptsFor.payments.map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3">
                <span>{fmtDateOnly(payment.paidAt)} · {kes(payment.amount)} · {payment.method}</span>
                <button className="btn-ghost" onClick={() => {
                  playReceiptPrinterSound();
                  setReceipt({ payment, invoice: receiptsFor, copyLabel: 'OFFICE COPY' });
                  setReceiptsFor(null);
                }}>View receipt</button>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {receipt && <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}

export default function Fees() {
  return useAuth().user.role === 'STUDENT' ? <Student /> : <Admin />;
}
