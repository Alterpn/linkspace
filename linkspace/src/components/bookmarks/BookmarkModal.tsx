import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Sparkles, Loader2, AlertTriangle, Star, Globe } from 'lucide-react';
import type { Bookmark, Collection } from '../../types';
import { bookmarkSchema, isValidSafeUrl } from '../../utils/url';
import { fetchWebsiteMetadata } from '../../services/metadataService';
import { createBookmark, findDuplicateBookmark, updateBookmark } from '../../services/bookmarkService';
import { useToast } from '../../contexts/ToastContext';

interface BookmarkModalProps {
  open: boolean;
  onClose: () => void;
  collections: Collection[];
  editing?: Bookmark | null;
  defaultCollectionId?: string;
}

export function BookmarkModal({
  open,
  onClose,
  collections,
  editing,
  defaultCollectionId = 'col-general',
}: BookmarkModalProps) {
  const { showToast } = useToast();
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [collectionId, setCollectionId] = useState(defaultCollectionId);
  const [tagsInput, setTagsInput] = useState('');
  const [favicon, setFavicon] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [metaWarning, setMetaWarning] = useState('');
  const [duplicate, setDuplicate] = useState<Bookmark | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setUrl(editing.url);
      setTitle(editing.title);
      setDescription(editing.description);
      setCollectionId(editing.collectionId);
      setTagsInput(editing.tags.join(', '));
      setFavicon(editing.favicon);
      setThumbnail(editing.thumbnail);
      setIsFavorite(editing.isFavorite);
    } else {
      setUrl('');
      setTitle('');
      setDescription('');
      setCollectionId(defaultCollectionId);
      setTagsInput('');
      setFavicon('');
      setThumbnail('');
      setIsFavorite(false);
    }
    setMetaWarning('');
    setDuplicate(null);
    setError('');
  }, [open, editing, defaultCollectionId]);

  const handleFetchMetadata = async () => {
    if (!url.trim() || !isValidSafeUrl(url)) {
      setError('Enter a valid http:// or https:// URL first.');
      return;
    }
    setError('');
    setMetaWarning('');
    setLoadingMeta(true);
    try {
      const dup = await findDuplicateBookmark(url, editing?.id);
      setDuplicate(dup || null);
      const meta = await fetchWebsiteMetadata(url);
      if (!title.trim()) setTitle(meta.title);
      if (!description.trim() && meta.description) setDescription(meta.description);
      if (meta.favicon) setFavicon(meta.favicon);
      if (meta.thumbnail) setThumbnail(meta.thumbnail);
      if (meta.warning) setMetaWarning(meta.warning);
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const parsed = bookmarkSchema.safeParse({
      title: title || url,
      url,
      description,
      collectionId,
      tags,
      favicon,
      thumbnail,
      isFavorite,
      isArchived: editing?.isArchived ?? false,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your input.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateBookmark(editing.id, parsed.data);
        showToast('Bookmark updated');
      } else {
        await createBookmark(parsed.data);
        showToast('Bookmark saved to LINKSPACE');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save bookmark.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative w-full max-w-lg glass-panel-solid p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                {editing ? 'Edit Bookmark' : 'Add Bookmark'}
              </h2>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="glass-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleFetchMetadata}
                    disabled={loadingMeta}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#F8FAFC] transition disabled:opacity-50"
                  >
                    {loadingMeta ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                    )}
                    Fetch
                  </button>
                </div>
              </div>

              {duplicate && (
                <div className="flex items-center gap-2 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3 py-2 text-xs text-[#F59E0B]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Already saved as &ldquo;{duplicate.title}&rdquo;. You can still save a copy.</span>
                </div>
              )}

              {metaWarning && (
                <div className="text-xs text-[#94A3B8] bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                  {metaWarning}
                </div>
              )}

              {(favicon || thumbnail) && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center overflow-hidden shrink-0">
                    {favicon ? (
                      <img src={favicon} alt="" className="w-6 h-6 object-contain" />
                    ) : (
                      <Globe className="w-5 h-5 text-[#94A3B8]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate text-[#F8FAFC]">{title || 'Untitled'}</p>
                    <p className="text-xs text-[#94A3B8] truncate">{url}</p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Website title"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Short note or summary..."
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Collection</label>
                  <select
                    value={collectionId}
                    onChange={(e) => setCollectionId(e.target.value)}
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#0D1220]"
                  >
                    {collections
                      .filter((c) => !c.deletedAt)
                      .map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#0D1220]">
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Tags (comma separated)</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="design, docs, ai"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-[#F8FAFC] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="rounded border-white/20 bg-white/5 accent-[#6366F1]"
                />
                <Star className={`w-4 h-4 ${isFavorite ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-[#94A3B8]'}`} />
                Mark as favorite
              </label>

              {error && <p className="text-xs text-[#EF4444]">{error}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm text-[#94A3B8] hover:text-white hover:bg-white/5 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="glass-btn-primary px-5 py-2 rounded-xl text-sm font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Bookmark'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
