import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Review } from '../src/pages/Quizzes.jsx';

const mocks = vi.hoisted(() => ({
  data: {
    score: 0,
    total: 1,
    questions: [{
      text: 'Which tag creates a link?',
      options: ['<div>', '<a>'],
      answer: 1,
      selected: 0,
    }],
  },
}));

vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: () => ({ data: mocks.data, error: '' }),
  };
});

describe('quiz answer review', () => {
  it('highlights an incorrect selected answer in red and the correct answer in green', () => {
    render(<Review id="quiz-1" />);

    expect(screen.getByText('<div> — Your answer')).toHaveClass('text-red-700');
    expect(screen.getByText('<a> — Correct answer')).toHaveClass('text-green-700');
  });
});
