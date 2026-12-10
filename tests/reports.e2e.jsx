import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Reports from '../src/pages/Reports.jsx';

const mocks = vi.hoisted(() => ({ paths: [] }));

vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => {
      mocks.paths.push(path);
      return {
        data: {
          period: { from: '2026-12-01', to: '2026-12-10', cohortId: null },
          overview: {
            totalStudents: 12, newStudents: 2, applications: 4, attendance: 90,
            averageGrade: 82, billed: 96000, discounts: 1000, collected: 4000, outstanding: 91000,
          },
          studentsByStatus: [{ status: 'ACTIVE', count: 12 }],
          applicationsByStatus: [{ status: 'PENDING', count: 4 }],
          attendanceByStatus: [{ status: 'PRESENT', count: 18 }],
          cohortOptions: [{ id: 'cohort-1', name: 'December cohort' }],
          cohorts: [{
            id: 'cohort-1', name: 'December cohort', course: 'Web Development', students: 12,
            sessions: 2, attendance: 90, averageGrade: 82, quizAverage: 78,
            billed: 96000, collected: 4000, outstanding: 91000, gradedSubmissions: 8, quizAttempts: 6,
          }],
          students: [{
            id: 'student-1', name: 'Amina', admissionNo: 'ML-001', status: 'ACTIVE',
            cohort: 'December cohort', enrolledAt: '2026-12-01T00:00:00.000Z',
            attendanceRecords: 2, attendance: 100, averageGrade: 82,
            billed: 8000, collected: 4000, outstanding: 4000,
          }],
          finance: {
            billed: 96000, discounts: 1000, collected: 4000, outstanding: 91000,
            archivedCollected: 500, monthlyCollected: [{ month: '2026-12', amount: 4000 }],
          },
        },
        error: '',
        reload: vi.fn(),
      };
    },
  };
});

describe('system reports', () => {
  afterEach(() => {
    cleanup();
    mocks.paths = [];
  });

  it('shows system metrics, student detail, finance, and supports report filters', () => {
    render(<Reports />);

    expect(screen.getByText('Cohort performance')).toBeInTheDocument();
    expect(screen.getByText('Student progress and fee balances')).toBeInTheDocument();
    expect(screen.getByText('Financial summary')).toBeInTheDocument();
    expect(screen.getByText('Amina')).toBeInTheDocument();
    expect(screen.getAllByText('December cohort').length).toBeGreaterThan(1);

    fireEvent.change(screen.getByLabelText('Cohort'), { target: { value: 'cohort-1' } });
    expect(mocks.paths.at(-1)).toContain('cohortId=cohort-1');
  });
});
