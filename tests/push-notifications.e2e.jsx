import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Notifications from '../src/pages/Notifications.jsx';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  notifications: [],
}));

vi.mock('../src/lib/api.js', () => ({
  api: { get: mocks.get, post: mocks.post, put: mocks.put, del: mocks.del },
}));

vi.mock('../src/lib/auth.jsx', () => ({
  useAuth: () => ({ user: { role: 'GUARDIAN' } }),
}));

vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: (path) => ({
      data: path === '/notifications' ? mocks.notifications : [],
      error: '',
      reload: vi.fn(),
    }),
  };
});

const serviceWorkerDescriptor = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
let registration;
let subscription;

describe('browser push settings', () => {
  beforeEach(() => {
    mocks.notifications = [];
    subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/browser-test',
      toJSON: () => ({ keys: { p256dh: 'public-key', auth: 'auth-key' } }),
      unsubscribe: vi.fn().mockResolvedValue(true),
    };
    registration = {
      pushManager: {
        getSubscription: vi.fn().mockResolvedValue(null),
        subscribe: vi.fn().mockResolvedValue(subscription),
      },
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { getRegistration: vi.fn().mockResolvedValue(registration) },
    });
    vi.stubGlobal('PushManager', function PushManager() {});
    vi.stubGlobal('Notification', class {
      static permission = 'default';
      static requestPermission = vi.fn().mockResolvedValue('granted');
    });
    mocks.get.mockImplementation((path) => path === '/notifications/push-config'
      ? Promise.resolve({ enabled: true, publicKey: 'Bg' })
      : Promise.resolve({ enabled: false, available: true }));
    mocks.post.mockResolvedValue({ ok: true });
    mocks.put.mockResolvedValue({ enabled: true, available: true });
    mocks.del.mockResolvedValue({ removed: true });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    if (serviceWorkerDescriptor) {
      Object.defineProperty(navigator, 'serviceWorker', serviceWorkerDescriptor);
    } else {
      delete navigator.serviceWorker;
    }
  });

  it('asks permission and registers the browser subscription with the LMS', async () => {
    render(<Notifications />);
    fireEvent.click(await screen.findByRole('button', { name: 'Enable browser push' }));

    await waitFor(() => {
      expect(mocks.post).toHaveBeenCalledWith('/notifications/push-subscriptions', {
        endpoint: subscription.endpoint,
        p256dh: 'public-key',
        auth: 'auth-key',
      });
    });
    expect(registration.pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([6]),
    });
    expect(await screen.findByText('This browser is subscribed to LMS updates.')).toBeInTheDocument();
  });

  it('shows the server setup requirement instead of asking for browser permission', async () => {
    mocks.get.mockResolvedValue({ enabled: false, publicKey: null });
    render(<Notifications />);

    expect(await screen.findByText(/Browser push is not configured on the LMS server/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enable browser push' })).not.toBeInTheDocument();
  });

  it('shows an icon that identifies each published item notification', async () => {
    mocks.notifications = [
      { id: 'quiz', title: 'New quiz', body: 'Computer Basics', createdAt: '2026-12-11T16:00:00.000Z', read: false },
      { id: 'assignment', title: 'New assignment', body: 'HTML project', createdAt: '2026-12-11T16:00:00.000Z', read: false },
      { id: 'material', title: 'New learning material', body: 'Lesson notes', createdAt: '2026-12-11T16:00:00.000Z', read: false },
      { id: 'announcement', title: 'Announcement', body: 'School update', createdAt: '2026-12-11T16:00:00.000Z', read: false },
    ];
    render(<Notifications />);

    expect(await screen.findByRole('img', { name: 'Quiz notification' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Assignment notification' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Learning material notification' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Announcement notification' })).toBeInTheDocument();
  });

  it('lets guardians opt into email alerts for linked students', async () => {
    render(<Notifications />);
    fireEvent.click(await screen.findByRole('button', { name: 'Enable email alerts' }));

    await waitFor(() => {
      expect(mocks.put).toHaveBeenCalledWith('/guardians/mine/email-alerts', { enabled: true });
    });
    expect(await screen.findByRole('button', { name: 'Turn off email alerts' })).toBeInTheDocument();
    expect(screen.getByText(/about one hour beforehand/)).toBeInTheDocument();
  });

  it('explains when guardian email alerts are unavailable on the server', async () => {
    mocks.get.mockImplementation((path) => path === '/notifications/push-config'
      ? Promise.resolve({ enabled: true, publicKey: 'Bg' })
      : Promise.resolve({ enabled: false, available: false }));
    render(<Notifications />);

    expect(await screen.findByText(/Email alerts are not configured on the LMS server/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enable email alerts' })).not.toBeInTheDocument();
  });

  it('lets guardians opt out when server email configuration is unavailable', async () => {
    mocks.get.mockImplementation((path) => path === '/notifications/push-config'
      ? Promise.resolve({ enabled: true, publicKey: 'Bg' })
      : Promise.resolve({ enabled: true, available: false }));
    mocks.put.mockResolvedValue({ enabled: false, available: false });
    render(<Notifications />);
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off email alerts' }));

    await waitFor(() => {
      expect(mocks.put).toHaveBeenCalledWith('/guardians/mine/email-alerts', { enabled: false });
    });
    expect(await screen.findByText(/Email alerts are not configured on the LMS server/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn off email alerts' })).not.toBeInTheDocument();
  });
});
