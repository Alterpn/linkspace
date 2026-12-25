import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Image as ImageIcon,
  Link2,
  Sparkles,
  Palette,
  Layers,
  Upload,
  Trash2,
  RotateCcw,
  Save,
  Sliders,
  Check,
} from 'lucide-react';
import { db, DEFAULT_BACKGROUND_STUDIO, DEFAULT_GLASS_EFFECTS } from '../../database/dexie';
import type {
  BackgroundAttachment,
  BackgroundMode,
  BackgroundPosition,
  BackgroundSize,
  BackgroundStudioConfig,
  GlassEffectsConfig,
  UserPreferences,
} from '../../types';
import { GRADIENT_PRESETS, PRESET_WALLPAPERS } from '../../utils/wallpapers';
import { useToast } from '../../contexts/ToastContext';

interface BackgroundStudioProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => Promise<void>;
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export const BackgroundStudio: React.FC<BackgroundStudioProps> = ({ prefs, onUpdatePrefs }) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedAsset = useLiveQuery(() => db.backgroundAssets.get('custom-bg'), []);

  const [studio, setStudio] = useState<BackgroundStudioConfig>({
    ...DEFAULT_BACKGROUND_STUDIO,
    ...prefs.backgroundStudio,
  });
  const [glass, setGlass] = useState<GlassEffectsConfig>({
    ...DEFAULT_GLASS_EFFECTS,
    ...prefs.glassEffects,
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStudio({ ...DEFAULT_BACKGROUND_STUDIO, ...prefs.backgroundStudio });
    setGlass({ ...DEFAULT_GLASS_EFFECTS, ...prefs.glassEffects });
  }, [prefs.backgroundStudio, prefs.glassEffects]);

  useEffect(() => {
    if (!uploadedAsset?.blob) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(uploadedAsset.blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [uploadedAsset]);

  // Apply live preview immediately to preferences
  const applyLive = async (nextStudio: BackgroundStudioConfig, nextGlass: GlassEffectsConfig) => {
    setStudio(nextStudio);
    setGlass(nextGlass);
    await onUpdatePrefs({
      backgroundStudio: nextStudio,
      glassEffects: nextGlass,
      glassTransparency: nextGlass.cardOpacity,
    });
  };

  const handleModeChange = (mode: BackgroundMode) => {
    const next = { ...studio, mode };
    applyLive(next, glass);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
      showToast('Unsupported format. Please upload JPG, JPEG, PNG, or WebP.', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast('File too large. Maximum size is 10 MB.', 'error');
      e.target.value = '';
      return;
    }

    try {
      await db.backgroundAssets.put({
        id: 'custom-bg',
        blob: file,
        mimeType: file.type,
        fileName: file.name,
        size: file.size,
        updatedAt: new Date().toISOString(),
      });
      const next: BackgroundStudioConfig = { ...studio, mode: 'upload' };
      await applyLive(next, glass);
      showToast(`Background "${file.name}" saved locally`, 'success');
    } catch {
      showToast('Failed to save uploaded image', 'error');
    }
    e.target.value = '';
  };

  const handleRemoveUploaded = async () => {
    await db.backgroundAssets.delete('custom-bg');
    const next: BackgroundStudioConfig = { ...studio, mode: 'default' };
    await applyLive(next, glass);
    showToast('Uploaded background removed', 'info');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdatePrefs({
        backgroundStudio: studio,
        glassEffects: glass,
        glassTransparency: glass.cardOpacity,
      });
      showToast('Appearance & Background settings saved', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    await db.backgroundAssets.delete('custom-bg');
    await applyLive(DEFAULT_BACKGROUND_STUDIO, DEFAULT_GLASS_EFFECTS);
    showToast('Background & glass effects reset to default', 'info');
  };

  const getPreviewBackground = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      backgroundPosition: studio.position,
      backgroundSize: studio.size,
      backgroundRepeat: 'no-repeat',
      filter: `brightness(${studio.brightness}) blur(${studio.blur}px) saturate(${studio.saturation})`,
      transform: `scale(${studio.scale})`,
    };
    if (studio.mode === 'upload' && previewUrl) {
      return { ...base, backgroundImage: `url("${previewUrl}")` };
    }
    if (studio.mode === 'url' && studio.imageUrl.trim()) {
      return { ...base, backgroundImage: `url("${studio.imageUrl.trim()}")` };
    }
    if (studio.mode === 'preset') {
      const preset = PRESET_WALLPAPERS.find((p) => p.id === studio.presetId) || PRESET_WALLPAPERS[0];
      return { ...base, backgroundImage: preset.cssBackground };
    }
    if (studio.mode === 'solid') {
      return { ...base, backgroundColor: studio.solidColor };
    }
    if (studio.mode === 'gradient') {
      return { ...base, backgroundImage: studio.gradientValue };
    }
    return {
      ...base,
      background:
        'radial-gradient(circle at 20% 20%, rgba(99,102,241,0.28), transparent 60%), radial-gradient(circle at 80% 80%, rgba(56,189,248,0.18), transparent 60%), #080B14',
    };
  };

  const modes: { id: BackgroundMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'default', label: 'Default', icon: Sparkles },
    { id: 'upload', label: 'Upload Image', icon: Upload },
    { id: 'url', label: 'Image URL', icon: Link2 },
    { id: 'preset', label: 'Presets', icon: ImageIcon },
    { id: 'solid', label: 'Solid Color', icon: Palette },
    { id: 'gradient', label: 'Gradient', icon: Layers },
  ];

  return (
    <div className="glass-panel p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" />
            Appearance &amp; Background Studio
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Customize your workspace background, filters, and glassmorphism effects with live preview.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 flex items-center gap-1.5 border border-white/10 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="glass-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Live Preview Panel */}
      <div className="relative h-44 rounded-2xl overflow-hidden border border-white/10 bg-slate-950">
        <div className="absolute inset-0 transition-all duration-200" style={getPreviewBackground()} />
        <div
          className="absolute inset-0"
          style={{ backgroundColor: `rgba(4, 7, 15, ${studio.overlayOpacity})` }}
        />
        <div className="relative z-10 h-full p-4 flex items-center justify-center">
          <div
            className="w-full max-w-sm p-4 rounded-2xl border transition-all"
            style={{
              background: `rgba(255, 255, 255, ${glass.cardOpacity})`,
              borderColor: `rgba(255, 255, 255, ${glass.borderOpacity})`,
              backdropFilter: `blur(${glass.glassBlur}px)`,
              boxShadow: `0 8px 32px rgba(0, 0, 0, ${glass.shadowIntensity})`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Live Glass Preview</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/20">
                {studio.mode.toUpperCase()}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1">
              Brightness {Math.round(studio.brightness * 100)}% • Blur {studio.blur}px • Glass{' '}
              {Math.round(glass.cardOpacity * 100)}%
            </p>
          </div>
        </div>
      </div>

      {/* Background Mode Tabs */}
      <div>
        <label className="block text-xs text-slate-400 mb-2">Background Source</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = studio.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs border transition ${
                  active
                    ? 'bg-indigo-500/20 border-indigo-400/50 text-white font-medium'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode-specific Controls */}
      {studio.mode === 'upload' && (
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white">Upload Custom Image</p>
              <p className="text-[11px] text-slate-400">
                Supports JPG, JPEG, PNG, WebP (max 10 MB). Stored persistently in IndexedDB.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileUpload}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="glass-btn-primary px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadedAsset ? 'Replace Image' : 'Upload Image'}
              </button>
              {uploadedAsset && (
                <button
                  type="button"
                  onClick={handleRemoveUploaded}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs flex items-center gap-1.5 border border-rose-500/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
          {uploadedAsset && (
            <div className="text-[11px] text-slate-300 flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                Active: <strong>{uploadedAsset.fileName}</strong> (
                {(uploadedAsset.size / 1024 / 1024).toFixed(2)} MB)
              </span>
            </div>
          )}
        </div>
      )}

      {studio.mode === 'url' && (
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
          <label className="block text-xs text-slate-300">Image URL</label>
          <input
            type="url"
            value={studio.imageUrl}
            onChange={(e) => applyLive({ ...studio, imageUrl: e.target.value }, glass)}
            placeholder="https://images.unsplash.com/..."
            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
          />
        </div>
      )}

      {studio.mode === 'preset' && (
        <div className="space-y-2">
          <label className="block text-xs text-slate-400">Wallpaper Gallery</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {PRESET_WALLPAPERS.map((preset) => {
              const active = studio.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyLive({ ...studio, presetId: preset.id }, glass)}
                  className={`group relative rounded-xl overflow-hidden border text-left transition ${
                    active ? 'border-indigo-400 ring-2 ring-indigo-500/30' : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="h-20 w-full" style={{ background: preset.preview }} />
                  <div className="p-2 bg-slate-950/80">
                    <p className="text-xs font-medium text-white truncate">{preset.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{preset.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {studio.mode === 'solid' && (
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center gap-4">
          <input
            type="color"
            value={studio.solidColor}
            onChange={(e) => applyLive({ ...studio, solidColor: e.target.value }, glass)}
            className="w-12 h-10 rounded-lg bg-transparent border border-white/10 cursor-pointer"
          />
          <div className="flex-1">
            <label className="block text-xs text-slate-300 mb-1">Hex Color</label>
            <input
              type="text"
              value={studio.solidColor}
              onChange={(e) => applyLive({ ...studio, solidColor: e.target.value }, glass)}
              className="w-full px-3 py-1.5 rounded-xl glass-input text-xs font-mono"
            />
          </div>
        </div>
      )}

      {studio.mode === 'gradient' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {GRADIENT_PRESETS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => applyLive({ ...studio, gradientValue: g.value }, glass)}
                className={`h-14 rounded-xl border p-2 flex items-end text-[10px] font-medium text-white transition ${
                  studio.gradientValue === g.value ? 'border-indigo-400 ring-2 ring-indigo-500/30' : 'border-white/10'
                }`}
                style={{ background: g.value }}
              >
                {g.name}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={studio.gradientValue}
            onChange={(e) => applyLive({ ...studio, gradientValue: e.target.value }, glass)}
            placeholder="linear-gradient(135deg, #080B14, #1e1b4b)"
            className="w-full px-3 py-2 rounded-xl glass-input text-xs font-mono"
          />
        </div>
      )}

      {/* Background Customization Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-white/10">
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Background Customization
          </h4>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Brightness</span>
              <span>{Math.round(studio.brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.2"
              max="1.8"
              step="0.05"
              value={studio.brightness}
              onChange={(e) => applyLive({ ...studio, brightness: Number(e.target.value) }, glass)}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Background Blur</span>
              <span>{studio.blur}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="24"
              step="1"
              value={studio.blur}
              onChange={(e) => applyLive({ ...studio, blur: Number(e.target.value) }, glass)}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Overlay Opacity</span>
              <span>{Math.round(studio.overlayOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.9"
              step="0.05"
              value={studio.overlayOpacity}
              onChange={(e) => applyLive({ ...studio, overlayOpacity: Number(e.target.value) }, glass)}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Saturation</span>
              <span>{Math.round(studio.saturation * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={studio.saturation}
              onChange={(e) => applyLive({ ...studio, saturation: Number(e.target.value) }, glass)}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Image Scale</span>
              <span>{studio.scale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="1"
              max="1.5"
              step="0.02"
              value={studio.scale}
              onChange={(e) => applyLive({ ...studio, scale: Number(e.target.value) }, glass)}
              className="w-full accent-indigo-500"
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Position</label>
              <select
                value={studio.position}
                onChange={(e) =>
                  applyLive({ ...studio, position: e.target.value as BackgroundPosition }, glass)
                }
                className="w-full px-2 py-1.5 rounded-lg glass-input text-xs"
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Sizing</label>
              <select
                value={studio.size}
                onChange={(e) =>
                  applyLive({ ...studio, size: e.target.value as BackgroundSize }, glass)
                }
                className="w-full px-2 py-1.5 rounded-lg glass-input text-xs"
              >
                <option value="cover">Cover</option>
                <option value="contain">Contain</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Attachment</label>
              <select
                value={studio.attachment}
                onChange={(e) =>
                  applyLive({ ...studio, attachment: e.target.value as BackgroundAttachment }, glass)
                }
                className="w-full px-2 py-1.5 rounded-lg glass-input text-xs"
              >
                <option value="fixed">Fixed</option>
                <option value="scroll">Scroll</option>
              </select>
            </div>
          </div>
        </div>

        {/* Glass Effect Customization */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Glass Effect Customization
          </h4>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Card Opacity</span>
              <span>{Math.round(glass.cardOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.02"
              max="0.25"
              step="0.005"
              value={glass.cardOpacity}
              onChange={(e) => applyLive(studio, { ...glass, cardOpacity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Sidebar Opacity</span>
              <span>{Math.round(glass.sidebarOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.4"
              max="0.95"
              step="0.02"
              value={glass.sidebarOpacity}
              onChange={(e) => applyLive(studio, { ...glass, sidebarOpacity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Glass Blur</span>
              <span>{glass.glassBlur}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="32"
              step="1"
              value={glass.glassBlur}
              onChange={(e) => applyLive(studio, { ...glass, glassBlur: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Border Opacity</span>
              <span>{Math.round(glass.borderOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.04"
              max="0.3"
              step="0.01"
              value={glass.borderOpacity}
              onChange={(e) => applyLive(studio, { ...glass, borderOpacity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Shadow Intensity</span>
              <span>{Math.round(glass.shadowIntensity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={glass.shadowIntensity}
              onChange={(e) => applyLive(studio, { ...glass, shadowIntensity: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
