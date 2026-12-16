import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Layout from '../src/components/Layout.jsx';

vi.mock('../src/lib/auth.jsx', () => ({
  useAuth: () => ({ user: { id: 'user-1', name: 'Test Student', role: 'STUDENT' }, logout: vi.fn() }),
}));

vi.mock('../src/lib/api.js', () => ({
  api: { get: vi.fn(() => Promise.resolve({ unread: 0 })) },
}));

vi.mock('../src/components/Avatar.jsx', () => ({ default: () => <span>Avatar</span> }));

describe('theme toggle', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.unstubAllGlobals();
  });

  it('switches between light and dark mode and remembers the selection', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    );

    const darkModeButton = screen.getByRole('button', { name: 'Switch to dark mode' });
    expect(document.documentElement).not.toHaveClass('dark');

    fireEvent.click(darkModeButton);

    expect(document.documentElement).toHaveClass('dark');
    expect(window.localStorage.getItem('mlms-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));

    expect(document.documentElement).not.toHaveClass('dark');
    expect(window.localStorage.getItem('mlms-theme')).toBe('light');
  });

  it('restores the saved dark theme when the workspace opens', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    window.localStorage.setItem('mlms-theme', 'dark');

    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    );

    expect(document.documentElement).toHaveClass('dark');
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute('aria-pressed', 'true');
  });
});
