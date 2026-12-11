import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import GuardianDashboard from '../src/pages/GuardianDashboard.jsx';

const mocks = vi.hoisted(() => ({ paths: [], get: vi.fn() }));

vi.mock('../src/lib/api.js', () => ({ api: { get: mocks.get } }));
vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => {
      mocks.paths.push(path);
      if (path === '/guardians/mine/students') {
        return {
          data: [
            { id: 'student-1', name: 'Amina', admissionNo: 'MOD-2026-0001' },
            { id: 'student-2', name: 'Brian', admissionNo: 'MOD-2026-0002' },
          ],
          error: '',
        };
      }
      return { data: null, error: '' };
    },
  };
});

describe('guardian family dashboard', () => {
  afterEach(() => {
    cleanup();
    mocks.paths = [];
    mocks.get.mockReset();
  });

  it('switches between linked children and shows their family overview', async () => {
    mocks.get.mockImplementation((path) => {
      const secondStudent = path.endsWith('student-2');
      return Promise.resolve({
        student: secondStudent
          ? { id: 'student-2', name: 'Brian', admissionNo: 'MOD-2026-0002', status: 'ACTIVE', cohortName: 'Web 1', courseName: 'Web Development' }
          : { id: 'student-1', name: 'Amina', admissionNo: 'MOD-2026-0001', status: 'ACTIVE', cohortName: 'Web 1', courseName: 'Web Development' },
        attendance: { percent: secondStudent ? 90 : 80, attended: secondStudent ? 9 : 8, total: 10, recent: [] },
        fees: { balance: secondStudent ? 8000 : 0, invoices: [] },
        academicProgress: {
          average: secondStudent ? 88 : 85,
          recent: [{ id: `${path}-grade`, kind: 'Assignment', title: 'HTML project', score: 17, max: 20, feedback: 'Good work', date: new Date().toISOString() }],
        },
        alerts: secondStudent ? [] : [{ type: 'FEE_OVERDUE', title: 'Overdue fee', body: 'Tuition · KES 500 outstanding' }],
        announcements: [],
        upcoming: [],
      });
    });

    render(<GuardianDashboard />);

    const picker = await screen.findByRole('combobox', { name: 'Choose a student' });
    fireEvent.change(picker, { target: { value: 'student-2' } });

    expect(await screen.findByRole('heading', { name: 'Brian' })).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('KES 8,000')).toBeInTheDocument();
    expect(screen.getByText('88%')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Academic progress' })).toBeInTheDocument();
    expect(screen.getByText('HTML project')).toBeInTheDocument();
    expect(screen.queryByText('Overdue fee')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith('/guardians/mine/students/student-2');
  });
});
