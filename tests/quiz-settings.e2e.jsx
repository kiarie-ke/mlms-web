import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Quizzes from '../src/pages/Quizzes.jsx';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  quizData: [],
}));

vi.mock('../src/lib/api.js', () => ({
  api: { get: mocks.get, post: mocks.post, patch: mocks.patch, del: mocks.del },
}));

vi.mock('../src/lib/auth.jsx', () => ({
  useAuth: () => ({ user: { role: 'ADMIN' } }),
}));

vi.mock('../src/providers/ConfirmProvider.jsx', () => ({
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => ({
      data: path === '/quizzes'
        ? mocks.quizData
        : path === '/cohorts'
          ? [{ id: 'cohort-1', courseId: 'course-1', name: 'Cohort 1', course: { title: 'Computing' } }]
          : null,
      error: '',
      reload: vi.fn(),
    }),
  };
});

describe('quiz timing and attempt settings', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lets an instructor choose a per-attempt timer and attempt limit', async () => {
    mocks.get.mockImplementation((path) => {
      if (path === '/courses/course-1') {
        return Promise.resolve({ modules: [{ id: 'module-1', title: 'Computer Basics' }] });
      }
      if (path === '/question-bank?moduleId=module-1') {
        return Promise.resolve([{
          id: 'question-1',
          topic: 'Computer basics',
          text: 'Which part processes data?',
        }]);
      }
      throw new Error(`Unexpected GET ${path}`);
    });
    mocks.post.mockResolvedValue({ id: 'quiz-1' });
    render(<MemoryRouter><Quizzes /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'New quiz' }));
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'cohort-1' } });
    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/courses/course-1'));
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'module-1' } });
    expect(await screen.findByText('Which part processes data?')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('checkbox')[0]);

    fireEvent.change(screen.getByRole('textbox', { name: 'Quiz title' }), {
      target: { value: 'Computer basics test' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Time limit per attempt in minutes' }), {
      target: { value: '20' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Attempts allowed per learner' }), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('checkbox', {
      name: 'Allow students to review correct answers after submission',
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish quiz' }));

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledWith('/quizzes', expect.objectContaining({
        timeLimitSeconds: 1200,
        maxAttempts: 2,
        questionBankIds: ['question-1'],
        reviewEnabled: true,
      }));
    });
  });

  it('lets staff enable answer reviews for an already-published quiz', async () => {
    mocks.quizData = [{
      id: 'quiz-1',
      title: 'Computer basics test',
      description: '',
      moduleId: null,
      module: null,
      questionCount: 1,
      createdAt: '2026-12-18T07:00:00.000Z',
      reviewEnabled: false,
      _count: { attempts: 2 },
    }];
    mocks.patch.mockResolvedValue({ id: 'quiz-1', reviewEnabled: true });
    render(<MemoryRouter><Quizzes /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'Enable answer review' }));

    await waitFor(() => {
      expect(mocks.patch).toHaveBeenCalledWith('/quizzes/quiz-1/review-settings', {
        reviewEnabled: true,
      });
    });
  });
});
