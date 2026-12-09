import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Fees from '../src/pages/Fees.jsx';

const mocks = vi.hoisted(() => ({ role: 'STUDENT', invoices: [] }));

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
      data: path === '/fees' || path === '/fees/mine' ? mocks.invoices : [],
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
  afterEach(() => {
    cleanup();
    mocks.role = 'STUDENT';
    mocks.invoices = [];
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
  });

  it('lets an admin open the office copy for a payment', async () => {
    mocks.role = 'ADMIN';
    mocks.invoices = [invoice];
    render(<Fees />);

    fireEvent.click(await screen.findByRole('button', { name: 'Receipts (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));

    expect(await screen.findByText('OFFICE COPY')).toBeInTheDocument();
    expect(screen.getByText('MOD-PAYMENT-1')).toBeInTheDocument();
  });
});
