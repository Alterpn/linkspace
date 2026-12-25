import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Cloud, LogIn, LogOut, RefreshCw, UserPlus, CheckCircle2 } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../services/supabaseClient';
import { useToast } from '../../contexts/ToastContext';

interface CloudSyncPanelProps {
  user: User | null;
  pendingCount: number;
  lastSyncedAt: string | null;
  syncing: boolean;
  onSyncNow: () => Promise<void>;
}

export const CloudSyncPanel: React.FC<CloudSyncPanelProps> = ({
  user,
  pendingCount,
  lastSyncedAt,
  syncing,
  onSyncNow,
}) => {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <section className="glass-panel p-5 space-y-2">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Cloud className="w-4 h-4 text-sky-400" /> Cloud Synchronization (Supabase)
        </h2>
        <p className="text-xs text-slate-400">
          Running in <strong>Local-First Mode</strong>. To enable two-way cloud sync with the Chrome Extension,
          configure <code className="text-indigo-300">VITE_SUPABASE_URL</code> and{' '}
          <code className="text-indigo-300">VITE_SUPABASE_ANON_KEY</code> in <code className="text-indigo-300">.env</code>.
        </p>
      </section>
    );
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        showToast('Account created! Check your email or sign in.', 'success');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        showToast('Signed in! Syncing your bookmarks...', 'success');
      }
      setPassword('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase?.auth.signOut();
    showToast('Signed out', 'info');
  };

  return (
    <section className="glass-panel p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Cloud className="w-4 h-4 text-sky-400" /> Cloud Synchronization (Supabase)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {lastSyncedAt
              ? `Last synced: ${new Date(lastSyncedAt).toLocaleString()}`
              : 'Not synced yet'}
            {pendingCount > 0 ? ` • ${pendingCount} pending` : ''}
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncing}
            className="glass-btn-primary px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Now'}
          </button>
        )}
      </div>

      {user ? (
        <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>
              Signed in as <strong>{user.email}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      ) : (
        <form onSubmit={handleAuth} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="px-3 py-2 rounded-xl glass-input text-xs"
              required
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="px-3 py-2 rounded-xl glass-input text-xs"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="glass-btn-primary px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
            >
              {isSignUp ? <UserPlus className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
              {loading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Sign In'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsSignUp((v) => !v)}
            className="text-xs text-indigo-400 hover:text-indigo-300"
          >
            {isSignUp ? 'Already have an account? Sign in' : 'Need an account? Register'}
          </button>
        </form>
      )}
    </section>
  );
};
