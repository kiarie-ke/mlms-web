import { Loading, PageHeader, Stat, Table, useFetch } from '../components/ui.jsx';
import { fmtDateOnly, kes } from '../lib/format.js';

const transactionColumns = [
  { header: 'Date paid', cell: (t) => fmtDateOnly(t.date) },
  { header: 'Student', cell: (t) => t.student ?? t.invoice?.student?.user?.name ?? '—' },
  { header: 'Invoice', cell: (t) => typeof t.invoice === 'string' ? t.invoice : t.invoice?.title ?? '—' },
  { header: 'Method', cell: (t) => t.method },
  { header: 'Reference', cell: (t) => t.reference || '—' },
  { header: 'Amount', cell: (t) => kes(t.amount) },
];

export default function Financials() {
  const { data, error } = useFetch('/financials');
  if (!data) return <Loading error={error} />;
  const max = Math.max(1, ...data.monthly.map((m) => m.total ?? m.amount ?? 0));
  return (
    <>
      <PageHeader title="Financials" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Registered students" value={data.registeredStudents} />
        <Stat label="Expected programme revenue" value={kes(data.expectedProgrammeRevenue)} />
        <Stat label="Programme discounts" value={kes(data.programmeDiscounts)} />
        <Stat label="Billed" value={kes(data.billed)} />
        <Stat label="Programme payments received" value={kes(data.programmePayments)} />
        <Stat label="Remaining programme balance" value={kes(data.remainingProgrammeBalance)} />
      </div>
      <p className="mt-3 text-xs text-ink-soft">Programme balance is the four-month fee less each student&apos;s agreed discount and payments recorded on monthly tuition invoices. Monthly carry-forward is shown separately. Payments on voided invoices remain in archived history below.</p>
      <h2 className="mb-3 mt-8 text-lg font-semibold">Monthly payable and outstanding balances</h2>
      <Table
        rows={data.monthlyBalances}
        empty="No automated monthly charges have been generated yet."
        columns={[
          { header: 'Month', cell: (row) => row.month },
          { header: 'Monthly payable', cell: (row) => kes(row.payable) },
          { header: 'Paid', cell: (row) => kes(row.paid) },
          { header: 'Outstanding / credit', cell: (row) => kes(row.outstanding) },
        ]}
      />
      <h2 className="mb-3 mt-8 text-lg font-semibold">Active income by month</h2>
      <div className="card space-y-2">
        {data.monthly.map((m) => {
          const v = m.total ?? m.amount ?? 0;
          return (
            <div key={m.month} className="flex items-center gap-3 text-sm">
              <span className="w-20 text-ink-soft">{m.month}</span>
              <div className="h-3 flex-1 rounded-full bg-line"><div className="h-3 rounded-full bg-brand" style={{ width: `${(v / max) * 100}%` }} /></div>
              <span className="w-28 text-right">{kes(v)}</span>
            </div>
          );
        })}
        {!data.monthly.length && <p className="text-sm text-ink-soft">No income recorded against active invoices yet.</p>}
      </div>
      <h2 className="mb-3 mt-8 text-lg font-semibold">Active transactions</h2>
      <Table rows={data.transactions} columns={transactionColumns} />
      {data.archivedTransactions.length > 0 && (
        <details className="mt-8 rounded-2xl border border-line bg-white shadow-sm">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4 font-semibold">
            <span>Voided invoice payment history ({data.archivedPaymentCount})</span>
            <span className="text-sm font-bold text-ink-soft">Archived collections: {kes(data.archivedCollected)}</span>
          </summary>
          <div className="border-t border-line p-4">
            <p className="mb-3 text-sm text-ink-soft">These payments are preserved for reference but are excluded from current financial totals.</p>
            <Table rows={data.archivedTransactions} columns={transactionColumns} />
          </div>
        </details>
      )}
    </>
  );
}
