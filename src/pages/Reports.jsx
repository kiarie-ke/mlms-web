import { useState } from 'react';
import { Badge, Loading, PageHeader, Stat, Table, useFetch } from '../components/ui.jsx';
import { kes } from '../lib/format.js';

const pct = (value) => (value == null ? '—' : `${value}%`);

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function exportCsv(data) {
  const rows = [
    ['Section', 'Name', 'Status', 'Cohort / course', 'Count', 'Attendance %', 'Average grade %', 'Billed KES', 'Collected KES', 'Outstanding KES', 'Details'],
    ...data.studentsByStatus.map((row) => ['Student status', '', row.status, '', row.count]),
    ...data.applicationsByStatus.map((row) => ['Admissions', '', row.status, '', row.count]),
    ...data.attendanceByStatus.map((row) => ['Attendance', '', row.status, '', row.count]),
    ...data.cohorts.map((row) => [
      'Cohort performance', row.name, '', row.course, row.students, row.attendance ?? '',
      row.averageGrade ?? '', row.billed, row.collected, row.outstanding,
      `${row.sessions} sessions; ${row.gradedSubmissions} graded assignments; ${row.quizAttempts} quizzes; quiz average ${row.quizAverage ?? '—'}%`,
    ]),
    ...data.students.map((row) => [
      'Student detail', row.name, row.status, row.cohort, '', row.attendance ?? '',
      row.averageGrade ?? '', row.billed, row.collected, row.outstanding,
      `Admission ${row.admissionNo}; enrolled ${String(row.enrolledAt).slice(0, 10)}; ${row.attendanceRecords} attendance records`,
    ]),
    ['Finance', 'Active invoices', '', '', '', '', '', data.finance.billed, data.finance.collected, data.finance.outstanding, `Discounts ${data.finance.discounts}; archived collections ${data.finance.archivedCollected}`],
    ...data.finance.monthlyCollected.map((row) => ['Collections by month', row.month, '', '', '', '', '', '', row.amount, '', 'Active invoices only']),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map((value) => {
    const text = String(value ?? '');
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `modara-report-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [dates, setDates] = useState(() => {
    const now = new Date();
    return { from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: localDate(now) };
  });
  const [cohortId, setCohortId] = useState('');
  const params = new URLSearchParams();
  if (dates.from) params.set('from', dates.from);
  if (dates.to) params.set('to', dates.to);
  if (cohortId) params.set('cohortId', cohortId);
  const query = params.toString();
  const { data, error } = useFetch(`/reports/summary${query ? `?${query}` : ''}`);

  if (!data) return <Loading error={error} />;
  const clearDates = () => setDates({ from: '', to: '' });
  const dateLabel = dates.from || dates.to
    ? `${dates.from || 'Beginning'} to ${dates.to || 'Today'}`
    : 'All dates';

  return (
    <>
      <PageHeader title="Reports">
        <button className="btn-ghost" onClick={() => exportCsv(data)}>Export CSV</button>
        <button className="btn-ghost" onClick={() => window.print()}>Print</button>
      </PageHeader>

      {error && <p role="alert" className="mb-4 text-sm text-red-600">Could not refresh reports: {error}</p>}

      <section className="card mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Report filters">
        <label className="text-sm font-medium text-ink-soft">
          From
          <input className="input mt-1" type="date" value={dates.from} max={dates.to || undefined}
            onChange={(event) => setDates((current) => ({ ...current, from: event.target.value }))} />
        </label>
        <label className="text-sm font-medium text-ink-soft">
          To
          <input className="input mt-1" type="date" value={dates.to} min={dates.from || undefined}
            onChange={(event) => setDates((current) => ({ ...current, to: event.target.value }))} />
        </label>
        <label className="text-sm font-medium text-ink-soft">
          Cohort
          <select className="input mt-1" value={cohortId} onChange={(event) => setCohortId(event.target.value)}>
            <option value="">All cohorts</option>
            {data.cohortOptions.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
          </select>
        </label>
        <div className="flex items-end">
          <button className="btn-ghost w-full" onClick={clearDates} disabled={!dates.from && !dates.to}>Show all dates</button>
        </div>
      </section>

      <p className="mb-4 text-sm text-ink-soft">
        Reporting period: {dateLabel}. Student statuses and fee balances are current; enrollment, attendance, grades, and collections use the selected period. Admissions are not cohort-linked.
      </p>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Students" value={data.overview.totalStudents} />
        <Stat label="New students" value={data.overview.newStudents} />
        <Stat label="Applications" value={data.overview.applications} />
        <Stat label="Attendance" value={pct(data.overview.attendance)} />
        <Stat label="Average grade" value={pct(data.overview.averageGrade)} />
        <Stat label="Outstanding fees" value={kes(data.overview.outstanding)} />
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold">Students by current status</h2>
          <Table rows={data.studentsByStatus.map((row) => ({ ...row, id: row.status }))}
            columns={[
              { header: 'Status', cell: (row) => <Badge>{row.status}</Badge> },
              { header: 'Students', cell: (row) => row.count },
            ]} />
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold">Admissions pipeline</h2>
          <Table rows={data.applicationsByStatus.map((row) => ({ ...row, id: row.status }))}
            columns={[
              { header: 'Application status', cell: (row) => <Badge>{row.status}</Badge> },
              { header: 'Applications', cell: (row) => row.count },
            ]} />
        </section>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Attendance breakdown</h2>
        <Table rows={data.attendanceByStatus.map((row) => ({ ...row, id: row.status }))}
          columns={[
            { header: 'Attendance status', cell: (row) => <Badge>{row.status}</Badge> },
            { header: 'Records', cell: (row) => row.count },
          ]} />
        <p className="mt-2 text-xs text-ink-soft">Late and excused records count as attended when calculating attendance percentages.</p>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Cohort performance</h2>
        <Table rows={data.cohorts} columns={[
          { header: 'Cohort', cell: (row) => row.name },
          { header: 'Course', cell: (row) => row.course },
          { header: 'Students', cell: (row) => row.students },
          { header: 'Sessions', cell: (row) => row.sessions },
          { header: 'Attendance', cell: (row) => pct(row.attendance) },
          { header: 'Avg. grade', cell: (row) => pct(row.averageGrade) },
          { header: 'Quiz average', cell: (row) => pct(row.quizAverage) },
          { header: 'Outstanding', cell: (row) => kes(row.outstanding) },
        ]} />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Student progress and fee balances</h2>
        <Table rows={data.students} columns={[
          { header: 'Student', cell: (row) => <><span className="font-medium">{row.name}</span><br /><span className="text-xs text-ink-soft">{row.admissionNo}</span></> },
          { header: 'Status', cell: (row) => <Badge>{row.status}</Badge> },
          { header: 'Cohort', cell: (row) => row.cohort },
          { header: 'Attendance', cell: (row) => pct(row.attendance) },
          { header: 'Avg. grade', cell: (row) => pct(row.averageGrade) },
          { header: 'Billed', cell: (row) => kes(row.billed) },
          { header: 'Collected', cell: (row) => kes(row.collected) },
          { header: 'Balance', cell: (row) => kes(row.outstanding) },
        ]} />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Financial summary</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Billed" value={kes(data.finance.billed)} />
          <Stat label="Discounts" value={kes(data.finance.discounts)} />
          <Stat label="Collected in period" value={kes(data.finance.collected)} />
          <Stat label="Archived collections" value={kes(data.finance.archivedCollected)} />
        </div>
        <p className="mt-3 text-xs text-ink-soft">
          Current totals include active invoices only. Payments on voided invoices are shown separately and excluded from collections and outstanding balances.
        </p>
        <h3 className="mb-3 mt-6 text-base font-semibold">Active collections by month</h3>
        <Table rows={data.finance.monthlyCollected.map((row) => ({ ...row, id: row.month }))}
          columns={[
            { header: 'Month', cell: (row) => row.month },
            { header: 'Collected', cell: (row) => kes(row.amount) },
          ]}
          empty="No active-invoice payments in this reporting period." />
      </section>
    </>
  );
}
