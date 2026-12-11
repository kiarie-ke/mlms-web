import { useEffect, useState } from 'react';
import { Award, Bell, BookOpen, CalendarDays, ClipboardList, FileQuestion, Megaphone } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Loading, PageHeader, useFetch } from '../components/ui.jsx';
import { fmtDateTime } from '../lib/format.js';

function notificationAppearance(title = '') {
  const normalizedTitle = title.toLowerCase();
  if (normalizedTitle.includes('quiz')) {
    return { Icon: FileQuestion, label: 'Quiz', color: 'bg-violet-100 text-violet-700' };
  }
  if (normalizedTitle.includes('assignment')) {
    return { Icon: ClipboardList, label: 'Assignment', color: 'bg-amber/15 text-amber-700' };
  }
  if (normalizedTitle.includes('announcement')) {
    return { Icon: Megaphone, label: 'Announcement', color: 'bg-cyan/15 text-cyan-800' };
  }
  if (normalizedTitle.includes('material')) {
    return { Icon: BookOpen, label: 'Learning material', color: 'bg-emerald/10 text-emerald-700' };
  }
  if (normalizedTitle.includes('class')) {
    return { Icon: CalendarDays, label: 'Class', color: 'bg-brand/10 text-brand' };
  }
  if (normalizedTitle.includes('certificate')) {
    return { Icon: Award, label: 'Certificate', color: 'bg-amber/15 text-amber-700' };
  }
  return { Icon: Bell, label: 'Update', color: 'bg-slate-100 text-slate-600' };
}

function decodeApplicationServerKey(encodedKey) {
  const padding = '='.repeat((4 - encodedKey.length % 4) % 4);
  const base64 = `${encodedKey}${padding}`.replaceAll('-', '+').replaceAll('_', '/');
  const binary = window.atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export default function Notifications() {
  const { user } = useAuth();
  const { data, error, reload } = useFetch('/notifications');
  const [emailState, setEmailState] = useState({
    loading: true,
    available: false,
    enabled: false,
    busy: false,
    error: '',
  });
  const [pushState, setPushState] = useState({
    loading: true,
    configured: false,
    supported: true,
    subscribed: false,
    permission: 'default',
    publicKey: null,
    error: '',
    loadError: false,
  });
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (user?.role !== 'GUARDIAN') {
      setEmailState((state) => ({ ...state, loading: false }));
      return undefined;
    }
    let active = true;
    api.get('/guardians/mine/email-alerts')
      .then((preference) => {
        if (active) {
          setEmailState((state) => ({
            ...state,
            loading: false,
            available: preference.available,
            enabled: preference.enabled,
          }));
        }
      })
      .catch((emailError) => {
        if (active) {
          setEmailState((state) => ({ ...state, loading: false, error: emailError.message }));
        }
      });
    return () => { active = false; };
  }, [user?.role]);

  useEffect(() => {
    let active = true;
    const checkPush = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        setPushState((state) => ({ ...state, loading: false, supported: false }));
        return;
      }
      try {
        const config = await api.get('/notifications/push-config');
        if (!active) return;
        if (!config.enabled) {
          setPushState((state) => ({ ...state, loading: false, configured: false }));
          return;
        }
        const registration = await navigator.serviceWorker.getRegistration('/');
        if (!active) return;
        if (!registration) {
          setPushState((state) => ({
            ...state,
            loading: false,
            configured: true,
            error: 'The notification service worker is not ready. Refresh the installed LMS and try again.',
          }));
          return;
        }
        const subscription = await registration.pushManager.getSubscription();
        if (!active) return;
        setPushState((state) => ({
          ...state,
          loading: false,
          configured: true,
          subscribed: Boolean(subscription),
          permission: Notification.permission,
          publicKey: config.publicKey,
        }));
      } catch (pushError) {
        if (active) {
          setPushState((state) => ({
            ...state,
            loading: false,
            error: `Could not check browser notification settings: ${pushError.message}`,
            loadError: true,
          }));
        }
      }
    };
    checkPush();
    return () => { active = false; };
  }, []);

  const mark = async (n) => { if (!n.read) { await api.post(`/notifications/${n.id}/read`); reload(); } };
  const all = async () => { await api.post('/notifications/read-all'); reload(); };
  const enablePush = async () => {
    setPushBusy(true);
    setPushState((state) => ({ ...state, error: '' }));
    try {
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushState((state) => ({
          ...state,
          permission,
          error: permission === 'denied'
            ? 'Notifications are blocked in this browser. Allow them in site settings, then refresh this page.'
            : 'Allow notifications in the browser prompt to enable push.',
        }));
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration('/');
      if (!registration) throw new Error('The LMS notification service worker is unavailable. Refresh the page and try again.');
      const subscription = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeApplicationServerKey(pushState.publicKey),
        });
      const keys = subscription.toJSON().keys;
      if (!keys?.p256dh || !keys.auth) throw new Error('The browser returned an incomplete push subscription.');
      await api.post('/notifications/push-subscriptions', {
        endpoint: subscription.endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
      });
      setPushState((state) => ({ ...state, subscribed: true, permission, error: '' }));
    } catch (pushError) {
      setPushState((state) => ({ ...state, error: pushError.message }));
    } finally {
      setPushBusy(false);
    }
  };
  const disablePush = async () => {
    setPushBusy(true);
    setPushState((state) => ({ ...state, error: '' }));
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await api.del(`/notifications/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`);
        await subscription.unsubscribe();
      }
      setPushState((state) => ({ ...state, subscribed: false }));
    } catch (pushError) {
      setPushState((state) => ({ ...state, error: pushError.message }));
    } finally {
      setPushBusy(false);
    }
  };
  const updateEmailAlerts = async () => {
    setEmailState((state) => ({ ...state, busy: true, error: '' }));
    try {
      const preference = await api.put('/guardians/mine/email-alerts', {
        enabled: !emailState.enabled,
      });
      setEmailState((state) => ({
        ...state,
        loading: false,
        available: preference.available,
        enabled: preference.enabled,
      }));
    } catch (emailError) {
      setEmailState((state) => ({ ...state, error: emailError.message }));
    } finally {
      setEmailState((state) => ({ ...state, busy: false }));
    }
  };

  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHeader title="Notifications">{data.some((n) => !n.read) && <button className="btn-ghost" onClick={all}>Mark all read</button>}</PageHeader>
      {user?.role === 'GUARDIAN' && (
        <section className="card mb-6 flex flex-wrap items-center justify-between gap-4" aria-labelledby="email-alerts-heading">
          <div>
            <h2 id="email-alerts-heading" className="font-semibold">Email alerts for linked students</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {emailState.loading
                ? 'Checking email alert settings…'
                : !emailState.available
                  ? 'Email alerts are not configured on the LMS server. In-app notifications still work.'
                  : emailState.enabled
                        ? "You'll receive emails when new classes or assignments are added, plus a reminder about one hour beforehand."
                        : 'Turn this on to receive emails when new classes or assignments are added and about one hour before they start or are due.'}
            </p>
            {emailState.error && <p role="alert" className="mt-2 text-sm text-red-600">{emailState.error}</p>}
          </div>
          {!emailState.loading && (emailState.available || emailState.enabled) && (
            <button
              className={emailState.enabled ? 'btn-ghost' : 'btn-primary'}
              onClick={updateEmailAlerts}
              disabled={emailState.busy}
            >
              {emailState.busy ? 'Updating…' : emailState.enabled ? 'Turn off email alerts' : 'Enable email alerts'}
            </button>
          )}
        </section>
      )}
      <section className="card mb-6 flex flex-wrap items-center justify-between gap-4" aria-labelledby="push-settings-heading">
        <div>
          <h2 id="push-settings-heading" className="font-semibold">Browser push notifications</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {pushState.loading
              ? 'Checking this browser…'
              : !pushState.supported
                ? 'This browser does not support web push notifications.'
                : pushState.loadError
                  ? 'Could not load browser push settings.'
                : !pushState.configured
                  ? 'Browser push is not configured on the LMS server. In-app notifications still work.'
                  : pushState.subscribed
                    ? 'This browser is subscribed to LMS updates.'
                    : pushState.permission === 'denied'
                      ? 'Notifications are blocked in this browser. Allow them in site settings to continue.'
                      : 'Enable this browser to receive LMS updates when the app is closed.'}
          </p>
          {pushState.error && <p role="alert" className="mt-2 text-sm text-red-600">{pushState.error}</p>}
        </div>
        {!pushState.loading && pushState.supported && pushState.configured && (
          pushState.subscribed
            ? <button className="btn-ghost" onClick={disablePush} disabled={pushBusy}>Turn off on this browser</button>
            : <button className="btn-primary" onClick={enablePush} disabled={pushBusy || !pushState.publicKey || pushState.permission === 'denied'}>
              {pushBusy ? 'Updating…' : 'Enable browser push'}
            </button>
        )}
      </section>
      <div className="space-y-2">
        {data.map((n) => {
          const { Icon, label, color } = notificationAppearance(n.title);
          return (
            <button key={n.id} onClick={() => mark(n)} className={`card flex w-full items-start gap-3 text-left ${n.read ? 'opacity-70' : 'border-l-4 border-l-brand'}`}>
              <span role="img" aria-label={`${label} notification`} className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${color}`}>
                <Icon size={19} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{n.title}</span>
                {n.body && <span className="block text-sm text-ink-soft">{n.body}</span>}
                <span className="mt-1 block text-xs text-ink-soft">{fmtDateTime(n.createdAt)}</span>
              </span>
            </button>
          );
        })}
        {!data.length && <p className="text-sm text-ink-soft">You're all caught up.</p>}
      </div>
    </>
  );
}
