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
      const recentDate = '2026-12-10T00:00:00.000Z';
      return Promise.resolve({
        student: secondStudent
          ? { id: 'student-2', name: 'brian mwangi', admissionNo: 'MOD-2026-0002', status: 'ACTIVE', cohortName: 'WEB-1', courseName: 'WEB DEVELOPMENT' }
          : { id: 'student-1', name: 'amina kiarie', admissionNo: 'MOD-2026-0001', status: 'ACTIVE', cohortName: 'JSD-DEC-2026', courseName: 'JUNIOR SOFTWARE DEVELOPMENT' },
        attendance: {
          percent: secondStudent ? 90 : 80,
          attended: secondStudent ? 9 : 8,
          total: 10,
          recent: secondStudent ? [] : [{
            id: 'attendance-1',
            status: 'ABSENT',
            session: { title: 'Math class', date: recentDate },
          }],
        },
        fees: {
          balance: secondStudent ? 8000 : 500,
          invoices: secondStudent ? [] : [{
            id: 'invoice-1',
            title: 'Tuition',
            amount: 1000,
            discount: 0,
            paid: 500,
            dueDate: recentDate,
            status: 'OVERDUE',
            payments: [],
          }],
        },
        academicProgress: {
          average: secondStudent ? 88 : 85,
          recent: [{ id: `${path}-grade`, kind: 'Assignment', title: 'HTML project', score: 17, max: 20, feedback: 'Good work', date: new Date().toISOString() }],
        },
        learningProgress: secondStudent
          ? {
            completedLessons: 0,
            totalLessons: 0,
            lessonPercent: null,
            quizAverage: null,
            modules: [],
          }
          : {
            completedLessons: 3,
            totalLessons: 5,
            lessonPercent: 60,
            quizAverage: 75,
            modules: [{
              id: 'module-1',
              title: 'Web basics',
              completedLessons: 3,
              totalLessons: 5,
              lessonPercent: 60,
              quizAverage: 75,
              quizzes: [{
                id: 'quiz-1',
                title: 'HTML basics',
                score: 3,
                total: 4,
                percent: 75,
              }],
            }],
          },
        alerts: secondStudent ? [] : [
          {
            type: 'FEE_OVERDUE',
            title: 'Overdue fee',
            body: 'Tuition',
            invoiceId: 'invoice-1',
            amount: 500,
            dueDate: recentDate,
          },
          {
            type: 'ABSENCE',
            title: 'Missed class',
            body: 'Math class',
            attendanceId: 'attendance-1',
            date: recentDate,
          },
        ],
        announcements: [],
        upcoming: [],
      });
    });

    render(<GuardianDashboard />);

    const picker = await screen.findByRole('combobox', { name: 'Choose a child' });
    expect(screen.getByText('Viewing child')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Amina Kiarie' })).toBeInTheDocument();
    expect(screen.getByText('Your child')).toBeInTheDocument();
    expect(screen.getByText('Program: Junior Software Development')).toBeInTheDocument();
    expect(screen.getByText('Student ID: MOD-2026-0001 · Class group: JSD-DEC-2026')).toBeInTheDocument();
    expect(screen.getByText('3/5 (60%)')).toBeInTheDocument();
    expect(screen.getByText('HTML basics')).toBeInTheDocument();
    expect(screen.getByText('3/4 (75%)')).toBeInTheDocument();
    expect(screen.getByText('8 of 10 recorded classes attended')).toBeInTheDocument();
    expect(screen.getByText('Across all unpaid and partially paid invoices')).toBeInTheDocument();
    const feeAlert = screen.getByRole('link', { name: /Overdue fee/ });
    expect(feeAlert).toHaveAttribute('href', '#invoice-invoice-1');
    expect(feeAlert).toHaveTextContent(/KES 500 overdue/);
    expect(feeAlert).not.toHaveTextContent(/T\d{2}:\d{2}:\d{2}\.\d{3}Z/);
    expect(screen.getByRole('link', { name: /Missed class/ })).toHaveAttribute('href', '#attendance-attendance-1');

    fireEvent.change(picker, { target: { value: 'student-2' } });

    expect(await screen.findByRole('heading', { name: 'Brian Mwangi' })).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('9 of 10 recorded classes attended')).toBeInTheDocument();
    expect(screen.getByText('KES 8,000')).toBeInTheDocument();
    expect(screen.getByText('88%')).toBeInTheDocument();
    expect(screen.getByText('Web Development')).toBeInTheDocument();
    expect(screen.getByText('No lessons yet')).toBeInTheDocument();
    expect(screen.getByText('No quiz results yet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Academic progress' })).toBeInTheDocument();
    expect(screen.getByText('HTML project')).toBeInTheDocument();
    expect(screen.queryByText('Overdue fee')).not.toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith('/guardians/mine/students/student-2');
  });
});
