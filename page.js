'use client';

import { useEffect, useState, useCallback } from 'react';

const TIMERS = [
  { label: '10 Seconds', value: 10 },
  { label: '1 Minute', value: 60 },
  { label: '5 Minutes', value: 300 },
  { label: 'Never', value: 0 },
];

export default function AdminPanel() {
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [loggedInAdmin, setLoggedInAdmin] = useState(null);
  const [settings, setSettings] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [autoCloseOnExit, setAutoCloseOnExit] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    const res = await fetch('/api/admin/control');
    if (res.ok) {
      const data = await res.json();
      setLoggedInAdmin(data.adminId);
      setSettings(data.settings);
      setUsers(data.users || []);
      setPosts(data.posts || []);
    } else {
      setLoggedInAdmin(null);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!loggedInAdmin || !autoCloseOnExit) return;

    const handleTabClose = () => {
      navigator.sendBeacon('/api/admin/close-site');
    };

    window.addEventListener('pagehide', handleTabClose);
    window.addEventListener('beforeunload', handleTabClose);
    return () => {
      window.removeEventListener('pagehide', handleTabClose);
      window.removeEventListener('beforeunload', handleTabClose);
    };
  }, [loggedInAdmin, autoCloseOnExit]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminId, password }),
    });
    if (res.ok) {
      setPassword('');
      loadDashboard();
    } else {
      const data = await res.json();
      setError(data.error || 'Login failed');
    }
  };

  const sendAction = async (payload) => {
    await fetch('/api/admin/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    loadDashboard();
  };

  if (!loggedInAdmin) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
        <form
          onSubmit={handleLogin}
          className="max-w-sm w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <h1 className="text-2xl font-bold">Admin Control Login</h1>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <input
            type="text"
            placeholder="Specific Admin ID"
            value={adminId}
            onChange={(e) => setAdminId(e.target.value)}
            required
            className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-xl"
          />
          <input
            type="password"
            placeholder="Admin Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-xl"
          />
          <button
            type="submit"
            className="w-full py-3 bg-purple-600 hover:bg-purple-500 rounded-xl font-semibold cursor-pointer"
          >
            Unlock Controls
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-white p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Admin Control Centre</h1>
            <p className="text-sm text-zinc-400">
              Logged in as: {loggedInAdmin}
            </p>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/admin/login', { method: 'DELETE' });
              setLoggedInAdmin(null);
            }}
            className="px-4 py-2 bg-zinc-800 rounded-xl hover:bg-zinc-700 cursor-pointer"
          >
            Logout
          </button>
        </header>

        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Website Master Switch</h2>
              <p className="text-sm text-zinc-400">
                Status:{' '}
                <span
                  className={
                    settings?.is_site_open
                      ? 'text-emerald-400 font-bold'
                      : 'text-red-400 font-bold'
                  }
                >
                  {settings?.is_site_open
                    ? 'OPEN FOR FRIENDS'
                    : 'CLOSED (EVERYONE KICKED OUT)'}
                </span>
              </p>
            </div>
            <button
              onClick={() =>
                sendAction({
                  action: 'toggle_site',
                  is_site_open: !settings?.is_site_open,
                })
              }
              className={`px-5 py-2.5 rounded-xl font-semibold cursor-pointer ${
                settings?.is_site_open
                  ? 'bg-red-600 hover:bg-red-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {settings?.is_site_open
                ? 'Close Site for Everyone Now'
                : 'Re-Open Website'}
            </button>
          </div>

          <div className="space-y-1">
            <label className="flex items-center gap-3 text-sm text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCloseOnExit}
                onChange={(e) => setAutoCloseOnExit(e.target.checked)}
                className="w-4 h-4 accent-purple-500"
              />
              Automatically close the website for everyone when I close this
              admin tab
            </label>
            <p className="text-xs text-zinc-500 pl-7">
              Tip: Uncheck this before hitting browser Refresh, otherwise
              refreshing will also close the room.
            </p>
          </div>
        </section>

        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-lg font-semibold">Photo & Text Disappear Timer</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TIMERS.map((t) => (
              <button
                key={t.value}
                onClick={() =>
                  sendAction({ action: 'set_duration', seconds: t.value })
                }
                className={`py-3 rounded-xl font-semibold border cursor-pointer ${
                  settings?.post_duration_seconds === t.value
                    ? 'bg-purple-600 border-purple-400'
                    : 'bg-zinc-950 border-zinc-800 hover:border-zinc-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Friends Joined ({users.length})
            </h2>
            <button
              onClick={loadDashboard}
              className="text-sm text-purple-400 hover:underline cursor-pointer"
            >
              Refresh List
            </button>
          </div>
          {users.length === 0 ? (
            <p className="text-sm text-zinc-500">No friends have joined yet.</p>
          ) : (
            <div className="divide-y divide-zinc-800">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    {u.avatar_url && (
                      <img
                        src={u.avatar_url}
                        alt=""
                        className="w-9 h-9 rounded-full"
                      />
                    )}
                    <div>
                      <p className="font-medium">{u.full_name}</p>
                      <p className="text-xs text-zinc-400">{u.email}</p>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      sendAction({
                        action: 'toggle_ban',
                        userId: u.id,
                        is_banned: !u.is_banned,
                      })
                    }
                    className={`px-3.5 py-1.5 text-sm rounded-lg font-medium cursor-pointer ${
                      u.is_banned
                        ? 'bg-emerald-700 hover:bg-emerald-600'
                        : 'bg-red-700 hover:bg-red-600'
                    }`}
                  >
                    {u.is_banned ? 'Allow Back' : 'Kick & Ban'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-lg font-semibold">
            Recent Posts ({posts.length})
          </h2>
          {posts.length === 0 ? (
            <p className="text-sm text-zinc-500">No posts yet.</p>
          ) : (
            <div className="divide-y divide-zinc-800">
              {posts.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {p.author_name}{' '}
                      <span className="text-xs text-zinc-400">
                        ({p.author_email})
                      </span>
                    </p>
                    <p className="text-xs text-zinc-300 truncate">
                      {p.caption || '[Photo only]'}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      sendAction({ action: 'delete_post', postId: p.id })
                    }
                    className="px-3 py-1.5 text-xs bg-zinc-800 hover:bg-red-700 rounded-lg cursor-pointer shrink-0"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
