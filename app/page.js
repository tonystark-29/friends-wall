'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';

export default function FriendsWall() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({
    is_site_open: true,
    post_duration_seconds: 60,
  });
  const [posts, setPosts] = useState([]);
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [kickedMessage, setKickedMessage] = useState('');
  const fileInputRef = useRef(null);

  const forceExitSite = useCallback(async (reason) => {
    setKickedMessage(reason);
    try {
      await supabase.auth.signOut();
    } catch {}
    try {
      window.close();
    } catch {}
    window.location.replace('https://www.google.com');
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (mounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let channel;
    let active = true;

    const setupRoom = async () => {
      const { data: room } = await supabase
        .from('room_settings')
        .select('*')
        .eq('id', 1)
        .single();

      if (!active) return;

      if (room) {
        setSettings(room);
        if (!room.is_site_open) {
          forceExitSite('The host has closed this website.');
          return;
        }
      }

      const liveChannel = supabase
        .channel(`friends-live-${user?.id || 'guest'}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'room_settings' },
          (payload) => {
            const updated = payload.new;
            setSettings(updated);
            if (!updated.is_site_open) {
              forceExitSite('Host closed the website.');
            }
          }
        );

      if (user) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id, is_banned')
          .eq('id', user.id)
          .maybeSingle();

        if (!existingProfile) {
          await supabase.from('profiles').insert({
            id: user.id,
            email: user.email,
            full_name: user.user_metadata?.full_name || user.email.split('@')[0],
            avatar_url: user.user_metadata?.avatar_url || '',
            is_banned: false,
          });
        } else if (existingProfile.is_banned) {
          forceExitSite('You have been removed by the admin.');
          return;
        }

        const { data: existingPosts } = await supabase
          .from('posts')
          .select('*')
          .order('created_at', { ascending: false });
        if (active) setPosts(existingPosts || []);

        liveChannel
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'posts' },
            (payload) => {
              setPosts((prev) => [payload.new, ...prev]);
            }
          )
          .on(
            'postgres_changes',
            { event: 'DELETE', schema: 'public', table: 'posts' },
            (payload) => {
              setPosts((prev) => prev.filter((p) => p.id !== payload.old.id));
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${user.id}`,
            },
            (payload) => {
              if (payload.new.is_banned) {
                forceExitSite('You have been removed by the admin.');
              }
            }
          );
      }

      channel = liveChannel.subscribe();
    };

    setupRoom();
    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [user, forceExitSite]);

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };

  const handlePost = async (e) => {
    e.preventDefault();
    if (!caption.trim() && !file) return;
    setUploading(true);

    try {
      let imageUrl = null;
      if (file) {
        const ext = file.name.split('.').pop();
        const filePath = `${user.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('post-images')
          .upload(filePath, file);
        if (uploadError) throw uploadError;
        const { data } = supabase.storage
          .from('post-images')
          .getPublicUrl(filePath);
        imageUrl = data.publicUrl;
      }

      const duration = settings.post_duration_seconds;
      const expiresAt =
        duration > 0
          ? new Date(Date.now() + duration * 1000).toISOString()
          : null;

      const { error } = await supabase.from('posts').insert({
        user_id: user.id,
        author_name: user.user_metadata?.full_name || user.email.split('@')[0],
        author_email: user.email,
        author_avatar: user.user_metadata?.avatar_url || '',
        caption: caption.trim(),
        image_url: imageUrl,
        expires_at: expiresAt,
      });

      if (error) throw error;
      setCaption('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      alert('Failed to post: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  if (kickedMessage) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <p className="text-xl font-semibold">{kickedMessage}</p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center">
        Loading...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center space-y-6">
          <h1 className="text-3xl font-bold">Friends Crazy Wall</h1>
          <p className="text-zinc-400">
            Sign in with Gmail to drop crazy photos & messages before they
            vanish.
          </p>
          <button
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 bg-white text-black font-semibold rounded-xl hover:bg-zinc-200 transition cursor-pointer"
          >
            Continue with Gmail
          </button>
        </div>
      </main>
    );
  }

  const visiblePosts = posts.filter(
    (p) => !p.expires_at || new Date(p.expires_at).getTime() > now
  );

  const durationLabel =
    settings.post_duration_seconds === 0
      ? 'Never disappears'
      : settings.post_duration_seconds < 60
      ? `${settings.post_duration_seconds} seconds`
      : `${settings.post_duration_seconds / 60} minute(s)`;

  return (
    <main className="min-h-screen bg-zinc-950 text-white p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Friends Crazy Wall</h1>
            <p className="text-xs text-emerald-400">
              Current post timer: {durationLabel}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-300 hidden sm:inline">
              {user.email}
            </span>
            <button
              onClick={() => supabase.auth.signOut().then(() => setUser(null))}
              className="px-3 py-1.5 text-sm bg-zinc-800 rounded-lg hover:bg-zinc-700 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </header>

        <form
          onSubmit={handlePost}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3"
        >
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write something crazy or creative..."
            rows={2}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-white outline-none focus:border-purple-500"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-sm text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-800 file:text-white hover:file:bg-zinc-700"
            />
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2 bg-purple-600 hover:bg-purple-500 rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
            >
              {uploading ? 'Posting...' : 'Drop Post'}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          {visiblePosts.length === 0 && (
            <p className="text-center text-zinc-500 py-12">
              No active posts right now. Drop the first one!
            </p>
          )}
          {visiblePosts.map((post) => {
            const secsLeft = post.expires_at
              ? Math.max(
                  0,
                  Math.ceil((new Date(post.expires_at).getTime() - now) / 1000)
                )
              : null;

            return (
              <article
                key={post.id}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {post.author_avatar && (
                      <img
                        src={post.author_avatar}
                        alt=""
                        className="w-9 h-9 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <p className="font-semibold text-sm">
                        {post.author_name}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {post.author_email}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-zinc-800 text-amber-400 font-mono whitespace-nowrap">
                    {secsLeft === null
                      ? 'Permanent'
                      : `Vanishes in ${secsLeft}s`}
                  </span>
                </div>

                {post.caption && (
                  <p className="text-zinc-100 whitespace-pre-wrap">
                    {post.caption}
                  </p>
                )}
                {post.image_url && (
                  <img
                    src={post.image_url}
                    alt="Friend post"
                    className="w-full max-h-[500px] object-contain rounded-xl bg-black"
                  />
                )}
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
