import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
          data: [{ id: 'course-1', title: 'Computer course', description: '', _count: { modules: 1 } }],
          error: '',
          reload: vi.fn(),
        };
      }
      if (path === '/courses/course-1') {
        return {
          data: { modules: [{ id: 'module-1', title: 'Computer Basics', lessons: [] }] },
          error: '',
          reload: vi.fn(),
        };
      }
      return { data: { materials: [] }, error: '', reload: vi.fn() };
    },
  };
});

describe('lesson learning resources', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('uploads a resource together with a newly created lesson', async () => {
    mocks.post.mockImplementation(async (path) => {
      if (path === '/modules/module-1/lessons') return { id: 'lesson-1' };
      if (path === '/materials') return { id: 'material-1' };
      throw new Error(`Unexpected POST ${path}`);
    });
    render(<Courses />);

    fireEvent.click(screen.getByRole('button', { name: 'Manage 1 modules' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Lesson' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Lesson title' }), {
      target: { value: 'Computer components' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Resource title' }), {
      target: { value: 'Computer components notes' },
    });
    const file = new File(['lesson notes'], 'computer-components.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('File (up to 10 MB)'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledWith('/materials', expect.any(FormData));
    });
    const formData = mocks.post.mock.calls.find(([path]) => path === '/materials')[1];
    expect(formData.get('lessonId')).toBe('lesson-1');
    expect(formData.get('title')).toBe('Computer components notes');
    expect(formData.get('file').name).toBe('computer-components.pdf');
    expect(await screen.findByText('Lesson saved. Add or manage resources in the section above.')).toBeInTheDocument();
  });
});
