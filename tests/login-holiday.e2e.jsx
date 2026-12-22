import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from '../src/pages/Login.jsx';

vi.mock('../src/lib/auth.jsx', () => ({
  useAuth: () => ({ login: vi.fn() }),
}));

describe('login holiday theme', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the festive login through January 6 and restores the current design on January 7', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 6, 23, 59, 59));
    const view = render(<MemoryRouter><Login /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Happy holidays, welcome back' })).toBeInTheDocument();
    expect(screen.getAllByText('Merry Christmas from MODARA')).toHaveLength(2);
    expect(screen.getAllByText('Rest well. Build something new in January.')).toHaveLength(2);
    expect(document.querySelectorAll('.holiday-snow span')).toHaveLength(28);
    expect(document.querySelectorAll('.mobile-holiday-lights span')).toHaveLength(9);
    expect(document.querySelectorAll('.mobile-holiday-snow span')).toHaveLength(12);
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelectorAll('.login-christmas-cap[aria-hidden="true"]')).toHaveLength(2);

    vi.setSystemTime(new Date(2027, 0, 7, 0, 0, 0));
    view.rerender(<MemoryRouter><Login /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText('Happy holidays, welcome back')).not.toBeInTheDocument();
    expect(document.querySelector('.holiday-decor')).not.toBeInTheDocument();
  });
});
