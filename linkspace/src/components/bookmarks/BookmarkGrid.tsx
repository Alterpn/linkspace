import React, { useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Star,
  ExternalLink,
  Pencil,
  Trash2,
  Archive,
  Copy,
  Eye,
  RotateCcw,
  GripVertical,
  Globe,
} from 'lucide-react';
import type { Bookmark, Collection } from '../../types';
import { openExternalUrl } from '../../utils/url';
import {
  duplicateBookmark,
  permanentlyDeleteBookmark,
  recordBookmarkVisit,
  reorderBookmarks,
  restoreBookmark,
  softDeleteBookmark,
  updateBookmark,
} from '../../services/bookmarkService';
import { useToast } from '../../contexts/ToastContext';

interface BookmarkCardProps {
  bookmark: Bookmark;
  collectionName: string;
  collectionColor: string;
  viewMode: 'grid' | 'list';
  isTrash?: boolean;
  onEdit: (b: Bookmark) => void;
  onPreview: (b: Bookmark) => void;
}

function SortableBookmarkItem({
  bookmark,
  collectionName,
  collectionColor,
  viewMode,
  isTrash,
  onEdit,
  onPreview,
}: BookmarkCardProps) {
  const { showToast } = useToast();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: bookmark.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 30 : undefined,
  };

  const handleOpen = async () => {
    if (openExternalUrl(bookmark.url)) {
      await recordBookmarkVisit(bookmark.id);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bookmark.url);
      showToast('URL copied to clipboard');
    } catch {
      showToast('Could not copy URL', 'error');
    }
  };

  const handleFavorite = async () => {
    await updateBookmark(bookmark.id, { isFavorite: !bookmark.isFavorite });
    showToast(bookmark.isFavorite ? 'Removed from favorites' : 'Added to favorites');
  };

  const handleArchive = async () => {
    await updateBookmark(bookmark.id, { isArchived: !bookmark.isArchived });
    showToast(bookmark.isArchived ? 'Bookmark unarchived' : 'Bookmark archived');
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`glass-panel group transition-all hover:bg-white/[0.065] hover:border-white/[0.16] ${
        viewMode === 'list' ? 'flex items-center gap-4 px-4 py-3' : 'p-4 flex flex-col gap-3'
      }`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          {...attributes}
          {...listeners}
          className="mt-1 text-[#94A3B8]/50 hover:text-white cursor-grab active:cursor-grabbing shrink-0"
          aria-label="Drag to reorder"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
          {bookmark.favicon ? (
            <img src={bookmark.favicon} alt="" className="w-5 h-5 object-contain" />
          ) : (
            <Globe className="w-4 h-4 text-[#94A3B8]" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpen}
              className="text-sm font-medium text-[#F8FAFC] hover:text-[#38BDF8] truncate text-left transition"
            >
              {bookmark.title}
            </button>
            {bookmark.isFavorite && (
              <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B] shrink-0" />
            )}
          </div>
          <p className="text-xs text-[#94A3B8] truncate">{bookmark.domain}</p>
          {viewMode === 'grid' && bookmark.description && (
            <p className="text-xs text-[#94A3B8]/80 line-clamp-2 mt-1.5 leading-relaxed">
              {bookmark.description}
            </p>
          )}
        </div>
      </div>

      <div className={`flex items-center justify-between gap-2 ${viewMode === 'list' ? 'shrink-0' : 'pt-2 border-t border-white/[0.06]'}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/[0.05] text-[#CBD5E1] truncate"
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: collectionColor }} />
            {collectionName}
          </span>
          {bookmark.openCount > 0 && (
            <span className="text-[11px] text-[#94A3B8]">{bookmark.openCount} visits</span>
          )}
        </div>

        <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition">
          {!isTrash ? (
            <>
              <button onClick={handleOpen} title="Open" className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10">
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => onPreview(bookmark)} title="Preview" className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10">
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button onClick={handleFavorite} title="Favorite" className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F59E0B] hover:bg-white/10">
                <Star className={`w-3.5 h-3.5 ${bookmark.isFavorite ? 'text-[#F59E0B] fill-[#F59E0B]' : ''}`} />
              </button>
              <button onClick={handleCopy} title="Copy URL" className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10">
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => onEdit(bookmark)} title="Edit" className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button onClick={handleArchive} title="Archive" className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10">
                <Archive className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={async () => {
                  await duplicateBookmark(bookmark.id);
                  showToast('Bookmark duplicated');
                }}
                title="Duplicate"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 hidden sm:inline-flex"
              >
                <Copy className="w-3.5 h-3.5 opacity-70" />
              </button>
              <button
                onClick={async () => {
                  await softDeleteBookmark(bookmark.id);
                  showToast('Moved to Trash');
                }}
                title="Delete"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-white/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={async () => {
                  await restoreBookmark(bookmark.id);
                  showToast('Bookmark restored');
                }}
                title="Restore"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-[#22C55E] hover:bg-[#22C55E]/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore
              </button>
              <button
                onClick={async () => {
                  await permanentlyDeleteBookmark(bookmark.id);
                  showToast('Permanently deleted', 'info');
                }}
                title="Delete forever"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface BookmarkGridProps {
  bookmarks: Bookmark[];
  collections: Collection[];
  viewMode: 'grid' | 'list';
  isTrash?: boolean;
  onEdit: (b: Bookmark) => void;
  onPreview: (b: Bookmark) => void;
}

export function BookmarkGrid({
  bookmarks,
  collections,
  viewMode,
  isTrash,
  onEdit,
  onPreview,
}: BookmarkGridProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const colMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = bookmarks.findIndex((b) => b.id === active.id);
    const newIndex = bookmarks.findIndex((b) => b.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(bookmarks, oldIndex, newIndex);
    await reorderBookmarks(reordered.map((b) => b.id));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={bookmarks.map((b) => b.id)} strategy={rectSortingStrategy}>
        <div
          className={
            viewMode === 'list'
              ? 'flex flex-col gap-2.5'
              : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'
          }
        >
          {bookmarks.map((b) => {
            const col = colMap.get(b.collectionId);
            return (
              <SortableBookmarkItem
                key={b.id}
                bookmark={b}
                collectionName={col?.name || 'General'}
                collectionColor={col?.color || '#6366F1'}
                viewMode={viewMode}
                isTrash={isTrash}
                onEdit={onEdit}
                onPreview={onPreview}
              />
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
