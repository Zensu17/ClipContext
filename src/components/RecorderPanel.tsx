import { useState } from "react";

interface RecorderPanelProps {
  open: boolean;
  audioDevices: string[];
  busy: boolean;
  onStart: (title: string, tags: string, audioDevice: string | null) => void;
  onCancel: () => void;
}

export function RecorderPanel({
  open,
  audioDevices,
  busy,
  onStart,
  onCancel,
}: RecorderPanelProps) {
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [audioDevice, setAudioDevice] = useState<string>(audioDevices[0] ?? "");

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart(title, tags, audioDevice ? audioDevice : null);
    setTitle("");
    setTags("");
  };

  return (
    <section
      aria-label="New screen recording"
      className="border-b px-4 py-3"
      style={{
        backgroundColor: "var(--bg-elevated)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <label htmlFor="rec-title" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Clip title
          </label>
          <input
            id="rec-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional title (defaults to timestamp)"
            className="field-input min-h-[44px] w-full px-3 text-base sm:min-h-[38px] sm:text-sm"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="rec-tags" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Tags (comma-separated)
          </label>
          <input
            id="rec-tags"
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="bug, checkout"
            className="field-input min-h-[44px] w-full px-3 text-base sm:min-h-[38px] sm:text-sm"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="rec-audio" className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Microphone
          </label>
          <select
            id="rec-audio"
            value={audioDevice}
            onChange={(e) => setAudioDevice(e.target.value)}
            className="field-input min-h-[44px] w-full px-2.5 text-base sm:min-h-[38px] sm:text-sm"
          >
            <option value="">No microphone (screen only)</option>
            {audioDevices.map((dev) => (
              <option key={dev} value={dev}>
                {dev}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 md:col-span-2 md:justify-end">
          <button
            type="submit"
            disabled={busy}
            className="btn-accent min-h-[44px] flex-1 px-3 text-sm sm:min-h-[38px] md:flex-none"
          >
            {busy ? "Starting..." : "Start"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="control-surface min-h-[44px] px-3 text-sm sm:min-h-[38px]"
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
