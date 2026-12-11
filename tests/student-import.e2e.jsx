import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Students from '../src/pages/Students.jsx';

const mocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('../src/lib/api.js', () => ({ api: { post: mocks.post } }));
vi.mock('../src/lib/auth.jsx', () => ({
  useAuth: () => ({ user: { id: 'admin-1', role: 'ADMIN' } }),
}));
vi.mock('../src/providers/ConfirmProvider.jsx', () => ({ useConfirm: () => vi.fn() }));
vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => ({
      data: path === '/students/at-risk' ? [] : [],
      error: '',
      reload: vi.fn(),
    }),
  };
});

describe('student spreadsheet import', () => {
  afterEach(() => {
    cleanup();
    mocks.post.mockReset();
  });

  it('previews the selected sheet and confirms valid rows', async () => {
    mocks.post.mockImplementation((path) => {
      if (path === '/students/import/preview') {
        return Promise.resolve({
          rows: [{
            rowNumber: 2,
            name: 'Amina Student',
            email: 'amina@example.test',
            phone: '',
            cohortName: '',
            cohortId: null,
            errors: [],
          }],
          totalRows: 1,
          validCount: 1,
          invalidCount: 0,
        });
      }
      return Promise.resolve({
        created: [{
          name: 'Amina Student',
          email: 'amina@example.test',
          admissionNo: 'MOD-2026-0099',
          temporaryPassword: 'unique-password',
        }],
        skipped: [],
        createdCount: 1,
        skippedCount: 0,
      });
    });

    render(<Students />);
    fireEvent.click(screen.getByRole('button', { name: 'Import from sheet' }));
    fireEvent.change(screen.getByLabelText('Spreadsheet file'), {
      target: { files: [new File(['name,email'], 'students.csv', { type: 'text/csv' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview sheet' }));

    expect(await screen.findByText('Amina Student')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Import 1 students' }));

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/students/import', {
      rows: [{
        rowNumber: 2,
        name: 'Amina Student',
        email: 'amina@example.test',
        phone: '',
        cohortId: null,
      }],
    }));
    expect(await screen.findByText('Imported 1 students; skipped 0 rows.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download login details' })).toBeInTheDocument();
  });
});
