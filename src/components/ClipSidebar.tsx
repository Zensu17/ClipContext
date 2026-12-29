import { Search, Subtitles, X } from "lucide-react";
import { collectUniqueTags, formatDuration, splitTags } from "../lib/format";
import { resolveAssetUrl } from "../lib/tauri";
import type { ClipSummary } from "../types/clip";

interface ClipSidebarProps {
  clips: ClipSummary[];
  allClipsForTags: ClipSummary[];
  selectedId: string | null;
  searchQuery: string;
  activeTag: string | null;
  loading: boolean;
  error: string | null;
  openMobile: boolean;
  onSearchChange: (q: string) => void;
  onTagSelect: (tag: string | null) => void;
  onSelectClip: (id: string) => void;
  onRetry: () => void;
  onClearFilters: () => void;
  onStartRecord: () => void;
  onImportVideo: () => void;
  onCloseMobile: () => void;
}

export function ClipSidebar({
  clips,
  allClipsForTags,
  selectedId,
  searchQuery,
  activeTag,
  loading,
  error,
  openMobile,
  onSearchChange,
  onTagSelect,
  onSelectClip,
  onRetry,
  onClearFilters,
  onStartRecord,
  onImportVideo,
  onCloseMobile,
}: ClipSidebarProps) {
  const uniqueTags = collectUniqueTags(allClipsForTags);
  const hasFilters = Boolean(searchQuery.trim() || activeTag);

  return (
    <aside
      id="clip-library-rail"
      data-tour="sidebar"
      aria-label="Clip library"
      className={`${
        openMobile ? "flex" : "hidden"
      } lg:flex h-full w-full shrink-0 flex-col border-b lg:border-b-0 lg:border-r`}
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="space-y-3 border-b p-3" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="flex items-center justify-between lg:hidden">
          <span className="text-sm font-semibold">Clip Library</span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="control-surface min-h-[34px] px-3 text-xs font-medium"
          >
            Close
          </button>
        </div>

        <div>
          <label htmlFor="clip-search" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Search clips and captions
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: "var(--text-secondary)" }}
              aria-hidden="true"
            />
            <input
              id="clip-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Title, tag, or quote..."
              className="field-input min-h-[36px] w-full pl-8 pr-8 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded"
                style={{ color: "var(--text-secondary)" }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {uniqueTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by tag">
            <button
              type="button"
              onClick={() => onTagSelect(null)}
              aria-pressed={activeTag === null}
              className={`min-h-[28px] px-2.5 text-xs font-medium ${
                activeTag === null ? "btn-accent" : "control-surface"
              }`}
            >
              All
            </button>
            {uniqueTags.map((tag) => {
              const selected = activeTag?.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagSelect(selected ? null : tag)}
                  aria-pressed={selected}
                  className={`min-h-[28px] px-2.5 text-xs font-medium ${
                    selected ? "btn-accent" : "control-surface"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && (
          <p className="p-4 text-sm" style={{ color: "var(--text-secondary)" }}>
            Loading clip library...
          </p>
        )}

        {!loading && error && (
          <div className="p-4 text-sm">
            <p className="font-medium" style={{ color: "var(--danger)" }}>
              Could not load clips
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="control-surface mt-3 min-h-[34px] px-3 text-xs font-medium"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && clips.length === 0 && hasFilters && (
          <div className="p-4 text-sm">
            <p className="font-medium">No matching clips</p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              No clips match the current search or tag filter.
            </p>
            <button
              type="button"
              onClick={onClearFilters}
              className="control-surface mt-3 min-h-[34px] px-3 text-xs font-medium"
            >
              Clear filters
            </button>
          </div>
        )}

        {!loading && !error && clips.length === 0 && !hasFilters && (
          <div className="p-4 text-sm">
            <p className="font-medium">Library is empty</p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Record your screen or import a local video file to start generating styled captions and
              AI context notes.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onStartRecord}
                className="btn-accent min-h-[34px] px-3 text-xs"
              >
                Record Screen
              </button>
              <button
                type="button"
                onClick={onImportVideo}
                className="control-surface min-h-[34px] px-3 text-xs font-medium"
              >
                Import Video
              </button>
            </div>
          </div>
        )}

        {!loading && !error && clips.length > 0 && (
          <ul role="list" className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {clips.map((clip) => {
              const isSelected = clip.id === selectedId;
              const thumbUrl = resolveAssetUrl(clip.thumb_path);
              const tags = splitTags(clip.tags);
              return (
                <li key={clip.id} style={{ borderColor: "var(--border-subtle)" }}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectClip(clip.id);
                      onCloseMobile();
                    }}
                    aria-current={isSelected ? "true" : undefined}
                    className="flex w-full items-start gap-3 px-3 py-3 text-left transition-colors"
                    style={{
                      backgroundColor: isSelected ? "var(--bg-elevated)" : "transparent",
                      borderLeft: isSelected
                        ? "3px solid var(--accent)"
                        : "3px solid transparent",
                    }}
                  >
                    <div
                      className="h-12 w-20 shrink-0 overflow-hidden rounded-[6px] border"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt=""
                          width={80}
                          height={48}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          className="font-mono-readout flex h-full w-full items-center justify-center text-[11px]"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {formatDuration(clip.duration_ms)}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{clip.title}</p>
                      <div
                        className="font-mono-readout mt-0.5 flex items-center gap-1.5 text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <span>{formatDuration(clip.duration_ms)}</span>
                        {clip.transcript_status !== "none" && (
                          <span className="inline-flex items-center gap-1">
                            <Subtitles className="h-3 w-3" aria-hidden="true" />
                            {clip.transcript_status}
                          </span>
                        )}
                      </div>
                      {tags.length > 0 && (
                        <p className="mt-1 truncate text-xs" style={{ color: "var(--text-secondary)" }}>
                          {tags.join(", ")}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
