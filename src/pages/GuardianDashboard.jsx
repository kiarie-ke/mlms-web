import { useEffect, useState } from 'react';
import { Badge, Loading, PageHeader, Stat, useFetch } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { errMsg, fmtDate, fmtDateTime } from '../lib/format.js';

const kes = (value) => `KES ${Number(value ?? 0).toLocaleString()}`;
const friendlyCase = (value = '') =>
  value.toLocaleLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (letter) => letter.toLocaleUpperCase());

const alertDescription = (alert) => {
  if (alert.type === 'ABSENCE' && alert.date) {
    return `${alert.body} · ${fmtDate(alert.date)}`;
  }
  if (alert.type === 'FEE_OVERDUE' && alert.amount !== undefined) {
    return `${alert.body} · ${kes(alert.amount)} overdue${alert.dueDate ? ` · Due ${fmtDate(alert.dueDate)}` : ''}`;
  }
  if (alert.type === 'FEE_DUE' && alert.amount !== undefined) {
    return `${alert.body} · ${kes(alert.amount)} due by ${fmtDate(alert.dueDate)}`;
  }
  return alert.body;
};

const alertHref = (alert) => {
  if (alert.type === 'ABSENCE') return alert.attendanceId ? `#attendance-${alert.attendanceId}` : '#family-attendance-heading';
  return alert.invoiceId ? `#invoice-${alert.invoiceId}` : '#family-fees-heading';
};

export default function GuardianDashboard() {
  const [selectedId, setSelectedId] = useState('');
  const children = useFetch('/guardians/mine/students');
  const [dashboard, setDashboard] = useState(null);
  const [dashboardError, setDashboardError] = useState('');
  const [dashboardLoading, setDashboardLoading] = useState(false);
  useEffect(() => {
    if (!selectedId && children.data?.length) setSelectedId(children.data[0].id);
  }, [children.data, selectedId]);
  useEffect(() => {
    if (!selectedId) {
      setDashboard(null);
      setDashboardLoading(false);
      return undefined;
    }
    let active = true;
    setDashboard(null);
    setDashboardError('');
    setDashboardLoading(true);
    api.get(`/guardians/mine/students/${selectedId}`)
      .then((data) => { if (active) setDashboard(data); })
      .catch((error) => { if (active) setDashboardError(errMsg(error)); })
      .finally(() => { if (active) setDashboardLoading(false); });
    return () => { active = false; };
  }, [selectedId]);

  if (!children.data) return <Loading error={children.error} />;
  if (!children.data.length) {
    return (
      <>
        <PageHeader title="Family Dashboard" />
        <div className="card">
          <h2 className="font-display text-lg font-bold text-ink">No students linked yet</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Please contact the school office to confirm your guardian details and link your student.
          </p>
        </div>
      </>
    );
  }
  if (dashboardLoading || !dashboard) return <Loading error={dashboardError} />;

  const { student, attendance, fees, academicProgress, learningProgress, alerts, announcements, upcoming } = dashboard;
  return (
    <>
      <PageHeader title="Family Dashboard">
        {children.data.length > 1 && (
          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <span>Viewing child</span>
            <select
              aria-label="Choose a child"
              className="input min-w-48"
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {children.data.map((child) => (
                <option key={child.id} value={child.id}>{friendlyCase(child.name)}</option>
              ))}
            </select>
          </label>
        )}
      </PageHeader>

      <section className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-[#0C2038] to-[#173D6B] px-6 py-7 text-white shadow-lg sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[38px] border-white/[0.045]" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan">Your child</p>
          <h2 className="mt-2 font-display text-3xl font-bold">{friendlyCase(student.name)}</h2>
          <p className="mt-2 text-sm text-slate-200">
            Program: {student.courseName ? friendlyCase(student.courseName) : 'Not assigned yet'}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Student ID: {student.admissionNo}
            {student.cohortName ? ` · Class group: ${student.cohortName}` : ''}
          </p>
          <div className="mt-4"><Badge>{friendlyCase(student.status)}</Badge></div>
        </div>
      </section>

      {alerts.length > 0 && (
        <section className="card mb-6 border-l-4 border-l-amber" aria-labelledby="family-alerts-heading">
          <div className="mb-3">
            <h2 id="family-alerts-heading" className="font-display text-lg font-bold text-ink">Important updates</h2>
            <p className="mt-1 text-xs text-ink-soft">Recent attendance and fee items that may need your attention.</p>
          </div>
          <ul className="divide-y divide-line">
            {alerts.map((alert, index) => (
              <li key={`${alert.type}-${index}`} className="first:pt-0 last:pb-0">
                <a
                  href={alertHref(alert)}
                  className="group -mx-2 flex items-start justify-between gap-4 rounded-lg px-2 py-3 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span>
                    <span className="block text-sm font-semibold text-ink">{alert.title}</span>
                    <span className="mt-1 block text-sm text-ink-soft">{alertDescription(alert)}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-brand group-hover:underline">View details</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Attendance overall"
          value={attendance.percent === null ? 'No records' : `${attendance.percent}%`}
          description={`${attendance.attended} of ${attendance.total} recorded classes attended`}
        />
        <Stat
          label="Outstanding fee balance"
          value={kes(fees.balance)}
          description="Across all unpaid and partially paid invoices"
        />
        <Stat
          label="Program"
          value={student.courseName ? friendlyCase(student.courseName) : 'Not enrolled'}
          description={student.cohortName ? `Class group: ${student.cohortName}` : 'No class group assigned'}
        />
      </div>

      <section className="card mb-6" aria-labelledby="family-module-progress-heading">
        <div className="mb-4">
          <h2 id="family-module-progress-heading" className="font-display text-lg font-bold text-ink">
            Learning progress by module
          </h2>
          <p className="mt-1 text-xs text-ink-soft">
            Lessons marked complete and your child’s best quiz result in each module.
          </p>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-ink-soft">Overall lesson completion</p>
            <p className="mt-1 text-xl font-bold text-ink">
              {learningProgress.lessonPercent === null
                ? 'No lessons yet'
                : `${learningProgress.completedLessons}/${learningProgress.totalLessons} (${learningProgress.lessonPercent}%)`}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-ink-soft">Average best quiz score</p>
            <p className="mt-1 text-xl font-bold text-ink">
              {learningProgress.quizAverage === null ? 'No quiz results yet' : `${learningProgress.quizAverage}%`}
            </p>
          </div>
        </div>
        {learningProgress.modules.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {learningProgress.modules.map((module) => (
              <article key={module.id} className="rounded-xl border border-line p-4">
                <h3 className="font-semibold text-ink">{friendlyCase(module.title)}</h3>
                <p className="mt-2 text-sm text-ink-soft">
                  Lessons: {module.completedLessons}/{module.totalLessons}
                  {module.lessonPercent === null ? '' : ` · ${module.lessonPercent}% complete`}
                </p>
                {module.quizzes.length ? (
                  <ul className="mt-3 space-y-2 border-t border-line pt-3">
                    {module.quizzes.map((quiz) => (
                      <li key={quiz.id} className="flex items-start justify-between gap-3 text-sm">
                        <span className="text-ink-soft">{quiz.title}</span>
                        <span className="shrink-0 font-semibold text-ink">
                          {quiz.percent === null ? 'Not attempted' : `${quiz.score}/${quiz.total} (${quiz.percent}%)`}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 border-t border-line pt-3 text-xs text-ink-soft">
                    No quizzes published for this module yet.
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">
            Module progress will appear here when the child is enrolled in a course.
          </p>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section id="family-attendance" className="card scroll-mt-24" aria-labelledby="family-attendance-heading">
          <div className="mb-4">
            <h2 id="family-attendance-heading" className="font-display text-lg font-bold text-ink">Recent attendance</h2>
            <p className="mt-1 text-xs text-ink-soft">Most recently recorded classes.</p>
          </div>
          {attendance.recent.length ? (
            <div className="divide-y divide-line">
              {attendance.recent.map((record) => (
                <div id={`attendance-${record.id}`} key={record.id} className="scroll-mt-24 flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                  <div>
                    <p className="text-sm font-semibold text-ink">{record.session.title}</p>
                    <p className="mt-1 text-xs text-ink-soft">{fmtDate(record.session.date)}</p>
                  </div>
                  <Badge>{record.status}</Badge>
                </div>
              ))}
            </div>
          ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">Attendance records will appear here.</p>}
        </section>

        <section id="family-fees" className="card scroll-mt-24" aria-labelledby="family-fees-heading">
          <div className="mb-4">
            <h2 id="family-fees-heading" className="font-display text-lg font-bold text-ink">Invoices & payments</h2>
            <p className="mt-1 text-xs text-ink-soft">Recent fee records from the school office.</p>
          </div>
          {fees.invoices.length ? (
            <div className="divide-y divide-line">
              {fees.invoices.map((invoice) => (
                <div id={`invoice-${invoice.id}`} key={invoice.id} className="scroll-mt-24 py-3 first:pt-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">{invoice.title}</p>
                      <p className="mt-1 text-xs text-ink-soft">
                        Due {fmtDate(invoice.dueDate)} · Paid {kes(invoice.paid)} of {kes(invoice.amount - invoice.discount + (invoice.carryForward ?? 0))}
                      </p>
                    </div>
                    <Badge>{invoice.status}</Badge>
                  </div>
                  {invoice.payments.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-ink-soft">
                      {invoice.payments.map((payment) => (
                        <li key={payment.id}>
                          Payment {kes(payment.amount)} · {payment.method} · {fmtDate(payment.paidAt)}
                          {payment.reference ? ` · Ref ${payment.reference}` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">There are no invoices yet.</p>}
          <p className="mt-4 text-xs text-ink-soft">Payments are recorded by the school office. Contact the office for payment instructions.</p>
        </section>

        <section className="card" aria-labelledby="family-upcoming-heading">
          <div className="mb-4">
            <h2 id="family-upcoming-heading" className="font-display text-lg font-bold text-ink">Coming up</h2>
            <p className="mt-1 text-xs text-ink-soft">Classes and assignment due dates in the next 45 days.</p>
          </div>
          {upcoming.length ? (
            <div className="divide-y divide-line">
              {upcoming.map((event) => (
                <div key={`${event.type}-${event.id}`} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <div>
                    <p className="text-sm font-semibold text-ink">{event.title}</p>
                    <p className="mt-1 text-xs text-ink-soft">{fmtDateTime(event.date)}</p>
                  </div>
                  <Badge>{event.type}</Badge>
                </div>
              ))}
            </div>
          ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">No upcoming classes or assignments are scheduled.</p>}
        </section>

        <section className="card" aria-labelledby="family-progress-heading">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="family-progress-heading" className="font-display text-lg font-bold text-ink">Academic progress</h2>
              <p className="mt-1 text-xs text-ink-soft">Most recent graded assignments and quiz results.</p>
            </div>
            <Stat label="Average" value={academicProgress.average === null ? 'No grades yet' : `${academicProgress.average}%`} />
          </div>
          {academicProgress.recent.length ? (
            <div className="divide-y divide-line">
              {academicProgress.recent.map((grade) => (
                <div key={`${grade.kind}-${grade.id}`} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0">
                  <div>
                    <p className="text-sm font-semibold text-ink">{grade.title}</p>
                    <p className="mt-1 text-xs text-ink-soft">{grade.kind} · {fmtDate(grade.date)}</p>
                    {grade.feedback && <p className="mt-2 text-sm text-ink-soft">{grade.feedback}</p>}
                  </div>
                  <Badge>{grade.score}/{grade.max}</Badge>
                </div>
              ))}
            </div>
          ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">Grades will appear here after work has been marked.</p>}
        </section>

        <section className="card" aria-labelledby="family-announcements-heading">
          <div className="mb-4">
            <h2 id="family-announcements-heading" className="font-display text-lg font-bold text-ink">School updates</h2>
            <p className="mt-1 text-xs text-ink-soft">Announcements for the school and this student's cohort.</p>
          </div>
          {announcements.length ? (
            <div className="divide-y divide-line">
              {announcements.map((announcement) => (
                <article key={announcement.id} className="py-3 first:pt-0">
                  <h3 className="text-sm font-semibold text-ink">{announcement.title}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{announcement.body}</p>
                  <p className="mt-2 text-xs text-ink-soft">{fmtDate(announcement.createdAt)}</p>
                </article>
              ))}
            </div>
          ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">No announcements yet.</p>}
        </section>
      </div>
    </>
  );
}
