import React, { useEffect, useRef, useState } from 'react';
import {
  Save,
  Upload,
  RefreshCw,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Cloud,
} from 'lucide-react';
import type { SearchEngineId, ThemePreset } from '../../../src/types';
import { SEARCH_ENGINES } from '../../../src/services/searchService';
import { PRESET_WALLPAPERS } from '../../../src/utils/wallpapers';
import {
  DEFAULT_EXT_PREFERENCES,
  getPreferences,
  savePreferences,
  type ExtensionPreferences,
} from '../storage/chromeStorage';
import { getCurrentUser, signInWithEmail, signOutUser, syncNow } from '../services/syncEngine';

async function optimizeImageToDataUrl(file: File, maxW = 1920, maxH = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width, height } = img;
      const ratio = Math.min(maxW / width, maxH / height, 1);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas not supported'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(url);
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

export const Options: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [prefs, setPrefs] = useState<ExtensionPreferences>(DEFAULT_EXT_PREFERENCES);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setStatus({ msg, type });
    setTimeout(() => setStatus(null), 3000);
  };

  useEffect(() => {
    getPreferences().then(setPrefs);
    getCurrentUser().then((u) => setUserEmail(u?.email ?? null));
  }, []);

  const update = async (patch: Partial<ExtensionPreferences>) => {
    const next = await savePreferences(patch);
    setPrefs(next);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await optimizeImageToDataUrl(file);
      await update({ backgroundMode: 'upload', backgroundDataUrl: dataUrl });
      notify('Wallpaper optimized and saved!');
    } catch {
      notify('Failed to process image', 'error');
    }
    e.target.value = '';
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const { user, error } = await signInWithEmail(email, password);
    if (error) {
      notify(error, 'error');
      return;
    }
    setUserEmail(user?.email ?? null);
    setPassword('');
    notify('Signed in successfully');
  };

  const handleSync = async () => {
    setSyncing(true);
    const res = await syncNow();
    setSyncing(false);
    if (res.status === 'synced') {
      notify(`Synced (${res.pushed} pushed, ${res.pulled} pulled)`);
    } else {
      notify(res.message || res.status, res.status === 'error' ? 'error' : 'success');
    }
  };

  return (
    <div className="min-h-screen bg-[#080B14] text-slate-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">LINKSPACE Extension Settings</h1>
            <p className="text-xs text-slate-400">Configure New Tab, Popup, Background, and Cloud Sync.</p>
          </div>
          {status && (
            <div
              className={`px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 border ${
                status.type === 'error'
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
              }`}
            >
              {status.type === 'error' ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{status.msg}</span>
            </div>
          )}
        </header>

        {/* General & Search */}
        <section className="glass-panel p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" /> General &amp; New Tab
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Default Search Engine</label>
              <select
                value={prefs.defaultSearchEngine}
                onChange={(e) => update({ defaultSearchEngine: e.target.value as SearchEngineId })}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              >
                {SEARCH_ENGINES.map((eng) => (
                  <option key={eng.id} value={eng.id} className="bg-slate-900">
                    {eng.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Theme</label>
              <select
                value={prefs.theme}
                onChange={(e) => update({ theme: e.target.value as ThemePreset })}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              >
                <option value="midnight" className="bg-slate-900">Midnight</option>
                <option value="aurora" className="bg-slate-900">Aurora</option>
                <option value="ocean" className="bg-slate-900">Ocean</option>
                <option value="violet" className="bg-slate-900">Violet</option>
                <option value="graphite" className="bg-slate-900">Graphite</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Bookmark Layout</label>
              <select
                value={prefs.bookmarkLayout}
                onChange={(e) => update({ bookmarkLayout: e.target.value as 'grid' | 'compact' })}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              >
                <option value="grid" className="bg-slate-900">Grid</option>
                <option value="compact" className="bg-slate-900">Compact</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Web Dashboard URL</label>
              <input
                type="url"
                value={prefs.dashboardUrl}
                onChange={(e) => update({ dashboardUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.showClock}
                onChange={(e) => update({ showClock: e.target.checked })}
                className="accent-indigo-500"
              />
              Show Clock on New Tab
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.showDate}
                onChange={(e) => update({ showDate: e.target.checked })}
                className="accent-indigo-500"
              />
              Show Date on New Tab
            </label>
          </div>
        </section>

        {/* Background Studio */}
        <section className="glass-panel p-5 space-y-4">
          <h2 className="text-sm font-semibold">New Tab Background &amp; Glass</h2>
          <div className="flex flex-wrap gap-2">
            {(['default', 'upload', 'preset', 'solid', 'gradient'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => update({ backgroundMode: m })}
                className={`px-3 py-1.5 rounded-xl text-xs capitalize border transition ${
                  prefs.backgroundMode === m
                    ? 'bg-indigo-500/20 border-indigo-400/50 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {prefs.backgroundMode === 'upload' && (
            <div className="flex items-center gap-3">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="glass-btn-primary px-3 py-2 rounded-xl text-xs flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Upload &amp; Optimize Wallpaper
              </button>
            </div>
          )}

          {prefs.backgroundMode === 'preset' && (
            <div className="grid grid-cols-3 gap-2">
              {PRESET_WALLPAPERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => update({ backgroundPresetId: p.id })}
                  className={`h-14 rounded-xl border p-2 text-left text-[11px] font-medium ${
                    prefs.backgroundPresetId === p.id ? 'border-indigo-400 ring-2 ring-indigo-500/30' : 'border-white/10'
                  }`}
                  style={{ background: p.preview }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          {prefs.backgroundMode === 'solid' && (
            <input
              type="color"
              value={prefs.backgroundSolidColor}
              onChange={(e) => update({ backgroundSolidColor: e.target.value })}
              className="w-16 h-10 rounded-lg bg-transparent border border-white/10"
            />
          )}

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Brightness</span>
                <span>{Math.round(prefs.backgroundBrightness * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.3"
                max="1.6"
                step="0.05"
                value={prefs.backgroundBrightness}
                onChange={(e) => update({ backgroundBrightness: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Blur</span>
                <span>{prefs.backgroundBlur}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="24"
                step="1"
                value={prefs.backgroundBlur}
                onChange={(e) => update({ backgroundBlur: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Overlay Opacity</span>
                <span>{Math.round(prefs.overlayOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="0.9"
                step="0.05"
                value={prefs.overlayOpacity}
                onChange={(e) => update({ overlayOpacity: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Glass Opacity</span>
                <span>{Math.round(prefs.glassOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.02"
                max="0.25"
                step="0.01"
                value={prefs.glassOpacity}
                onChange={(e) => update({ glassOpacity: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        </section>

        {/* Cloud Sync & Auth */}
        <section className="glass-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Cloud className="w-4 h-4 text-sky-400" /> Cloud Synchronization (Supabase)
            </h2>
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={prefs.supabaseUrl}
              onChange={(e) => update({ supabaseUrl: e.target.value })}
              placeholder="https://your-project.supabase.co"
              className="px-3 py-2 rounded-xl glass-input text-xs"
            />
            <input
              type="password"
              value={prefs.supabaseAnonKey}
              onChange={(e) => update({ supabaseAnonKey: e.target.value })}
              placeholder="Supabase Anon Key"
              className="px-3 py-2 rounded-xl glass-input text-xs"
            />
          </div>

          {userEmail ? (
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
              <span className="text-xs text-slate-200">
                Signed in as <strong>{userEmail}</strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setUserEmail(null);
                  notify('Signed out');
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleSignIn} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                className="glass-btn-primary px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" /> Sign In
              </button>
            </form>
          )}
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => notify('All settings saved locally')}
            className="glass-btn-primary px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};
