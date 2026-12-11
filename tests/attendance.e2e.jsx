import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Attendance from '../src/pages/Attendance.jsx';

const mocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('../src/lib/api.js', () => ({ api: { post: mocks.post } }));
vi.mock('../src/lib/auth.jsx', () => ({ useAuth: () => ({ user: { role: 'ADMIN' } }) }));
vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => {
      if (path === '/attendance/sessions') return { data: [], error: '', reload: vi.fn() };
      if (path === '/attendance/summary') return { data: { threshold: 75, students: [] }, error: '' };
      if (path === '/cohorts') return { data: [{ id: 'cohort-1', name: 'Web Development' }], error: '' };
      if (path === '/students') {
        return {
          data: [
            { id: 'student-1', cohort: { id: 'cohort-1' }, user: { name: 'Amina' } },
            { id: 'student-2', cohort: { id: 'cohort-1' }, user: { name: 'Brian' } },
          ],
          error: '',
        };
      }
      return { data: null, error: 'Unexpected request' };
    },
  };
});

describe('staff attendance roll call', () => {
  afterEach(() => {
    cleanup();
    mocks.post.mockReset();
  });

  it('creates a session and opens the full roster without returning to the session list', async () => {
    mocks.post
      .mockResolvedValueOnce({
        id: 'session-1',
        cohortId: 'cohort-1',
        title: 'Attendance - Web Development',
        records: [],
      })
      .mockResolvedValueOnce({ ok: true });

    render(<Attendance />);
    fireEvent.click(screen.getByRole('button', { name: 'Take attendance' }));

    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'cohort-1' } });
    const dateInput = document.querySelector('input[type="date"]');
    fireEvent.change(dateInput, { target: { value: '2026-12-11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to roster' }));

    const aminaStatus = await screen.findByRole('group', { name: 'Attendance status for Amina' });
    expect(screen.getByRole('group', { name: 'Attendance status for Brian' })).toBeInTheDocument();
    expect(within(aminaStatus).getByRole('button', { name: 'Present' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(aminaStatus).getByRole('button', { name: 'Absent' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save attendance' }));

    await waitFor(() => {
      expect(mocks.post).toHaveBeenNthCalledWith(
        1,
        '/attendance/sessions',
        expect.objectContaining({ cohortId: 'cohort-1', title: 'Attendance - Web Development' }),
      );
      expect(mocks.post).toHaveBeenNthCalledWith(2, '/attendance/sessions/session-1/mark', {
        records: [
          { studentId: 'student-1', status: 'ABSENT' },
          { studentId: 'student-2', status: 'PRESENT' },
        ],
      });
    });
  });
});
