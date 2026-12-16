import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Fees from '../src/pages/Fees.jsx';
import Financials from '../src/pages/Financials.jsx';

const mocks = vi.hoisted(() => ({ role: 'STUDENT', invoices: [], financials: null }));

vi.mock('../src/lib/auth.jsx', () => ({
  useAuth: () => ({ user: { role: mocks.role } }),
}));

vi.mock('../src/lib/api.js', () => ({
  api: { post: vi.fn() },
}));

vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => ({
      data: path === '/fees' || path === '/fees/mine'
        ? mocks.invoices
        : path === '/financials' ? mocks.financials
          : path === '/fees/mine/summary' ? { remainingBalance: 7500 } : [],
      error: '',
      reload: vi.fn(),
    }),
  };
});

const invoice = {
  id: 'invoice-1',
  title: 'Monthly tuition',
  amount: 8000,
  discount: 1000,
  paid: 2000,
  status: 'PARTIAL',
  payments: [{
    id: 'payment-1',
    amount: 2000,
    paidAt: '2026-12-01T00:00:00.000Z',
    method: 'MPESA',
    recordedBy: { name: 'Admin User' },
  }],
  student: { user: { name: 'Student User' } },
};

describe('fee receipts', () => {
  let audioContext;

  beforeEach(() => {
    const gainNode = {
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };
    const oscillator = {
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    audioContext = {
      currentTime: 0,
      state: 'running',
      destination: {},
      createGain: vi.fn(() => gainNode),
      createOscillator: vi.fn(() => oscillator),
      createBiquadFilter: vi.fn(() => ({ frequency: { setValueAtTime: vi.fn() }, connect: vi.fn() })),
      resume: vi.fn(() => Promise.resolve()),
      close: vi.fn(() => Promise.resolve()),
    };
    vi.stubGlobal('AudioContext', vi.fn(() => audioContext));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    mocks.role = 'STUDENT';
    mocks.invoices = [];
    mocks.financials = null;
  });

  it('lets a student view and print their payment receipt', async () => {
    mocks.invoices = [invoice];
    render(<Fees />);

    fireEvent.click(await screen.findByRole('button', { name: 'View receipt' }));

    expect(await screen.findByText('STUDENT FEE RECEIPT')).toBeInTheDocument();
    expect(screen.getByText('STUDENT COPY')).toBeInTheDocument();
    expect(screen.getByText('Print / save PDF')).toBeInTheDocument();
    expect(screen.getByText('Student User')).toBeInTheDocument();
    expect(screen.getByText('Admin User')).toBeInTheDocument();
    expect(document.getElementById('receipt')).toHaveClass('receipt-paper');
    expect(audioContext.createOscillator).toHaveBeenCalledTimes(8);
    expect(audioContext.resume).toHaveBeenCalledOnce();
  });

  it('lets an admin open the office copy for a payment', async () => {
    mocks.role = 'ADMIN';
    mocks.invoices = [invoice];
    render(<Fees />);

    fireEvent.click(await screen.findByRole('button', { name: 'Receipts (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));

    expect(await screen.findByText('OFFICE COPY')).toBeInTheDocument();
    expect(screen.getByText('MOD-PAYMENT-1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Void' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('offers delete only for an unpaid invoice without payments', async () => {
    mocks.role = 'ADMIN';
    mocks.invoices = [{ ...invoice, status: 'UNPAID', paid: 0, payments: [] }];
    render(<Fees />);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    expect(screen.getByText(/Only invoices with no payments can be deleted/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete invoice' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument();
  });

  it('shows zero active totals while retaining voided payment history', () => {
    mocks.financials = {
      billed: 0,
      discounts: 0,
      collected: 0,
      programmePayments: 0,
      outstanding: 0,
      registeredStudents: 0,
      programmeDiscounts: 0,
      expectedProgrammeRevenue: 0,
      remainingProgrammeBalance: 0,
      monthly: [],
      monthlyBalances: [],
      transactions: [],
      archivedPaymentCount: 1,
      archivedCollected: 24000,
      archivedTransactions: [{
        id: 'void-payment',
        date: '2026-12-01T00:00:00.000Z',
        student: 'Student User',
        invoice: 'December tuition',
        amount: 24000,
        method: 'CASH',
        reference: null,
      }],
    };
    render(<Financials />);

    expect(screen.getByText('No income recorded against active invoices yet.')).toBeInTheDocument();
    expect(screen.getByText('Voided invoice payment history (1)')).toBeInTheDocument();
    expect(screen.getByText('Archived collections: KES 24,000')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Voided invoice payment history (1)'));
    expect(screen.getByText('December tuition')).toBeInTheDocument();
  });
});
