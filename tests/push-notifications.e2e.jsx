import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Notifications from '../src/pages/Notifications.jsx';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

vi.mock('../src/lib/api.js', () => ({
  api: { get: mocks.get, post: mocks.post, del: mocks.del },
}));

vi.mock('../src/components/ui.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFetch: () => ({ data: [], error: '', reload: vi.fn() }),
  };
});

const serviceWorkerDescriptor = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
let registration;
let subscription;

describe('browser push settings', () => {
  beforeEach(() => {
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
    mocks.get.mockResolvedValue({ enabled: true, publicKey: 'Bg' });
    mocks.post.mockResolvedValue({ ok: true });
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
});
