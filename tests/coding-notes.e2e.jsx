import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Courses from '../src/pages/Courses.jsx';

const mocks = vi.hoisted(() => ({ post: vi.fn(), del: vi.fn() }));

vi.mock('../src/lib/api.js', () => ({
  api: { post: mocks.post, del: mocks.del },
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
    useFetch: (path) => {
      if (path === '/courses') {
        return {
          data: [{ id: 'course-1', title: 'Junior Software Development', description: '', _count: { modules: 3 } }],
          error: '',
          reload: vi.fn(),
        };
      }
      if (path === '/courses/course-1') {
        return {
          data: {
            modules: [
              { id: 'html-module', title: 'HTML', lessons: [{ id: 'existing-lesson', title: 'Html page structure' }] },
              { id: 'css-module', title: 'CSS', lessons: [] },
              { id: 'basics-module', title: 'Computer Basics', lessons: [] },
            ],
          },
          error: '',
          reload: vi.fn(),
        };
      }
      return { data: { materials: [] }, error: '', reload: vi.fn() };
    },
  };
});

describe('coding module starter notes', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('adds original notes with W3Schools references only to matching modules', async () => {
    mocks.post.mockResolvedValue({});
    render(<MemoryRouter><Courses /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'Manage 3 modules' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add coding notes (3 lessons)' }));

    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(3));
    expect(mocks.post).not.toHaveBeenCalledWith(
      '/modules/html-module/lessons',
      expect.objectContaining({ title: 'HTML page structure' }),
    );
    expect(mocks.post).toHaveBeenCalledWith(
      '/modules/html-module/lessons',
      expect.objectContaining({
        title: 'HTML links, images and forms',
        content: expect.stringContaining('https://www.w3schools.com/html/default.asp'),
      }),
    );
    expect(mocks.post).toHaveBeenCalledWith(
      '/modules/css-module/lessons',
      expect.objectContaining({ title: 'CSS selectors and the box model' }),
    );
    expect(mocks.post.mock.calls.every(([path]) => path !== '/modules/basics-module/lessons')).toBe(true);
  });
});
