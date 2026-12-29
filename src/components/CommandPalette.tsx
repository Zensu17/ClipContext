import { Command } from "cmdk";
import {
  Copy,
  Film,
  FolderUp,
  HelpCircle,
  Home,
  Keyboard,
  Languages,
  Moon,
  Scissors,
  Settings,
  Subtitles,
  FileText,
  Video,
} from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

export interface CommandPaletteActions {
  hasClip: boolean;
  onGoHome: () => void;
  onRecord: () => void;
  onImport: () => void;
  onStartTour: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onCopyAiContext: () => void;
  onSwitchTab: (tab: "transcript" | "style" | "edit" | "export" | "notes") => void;
  onSetAspect: (ratio: "original" | "16:9" | "9:16" | "1:1") => void;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: CommandPaletteActions;
}

export default function CommandPalette({
  open,
  onOpenChange,
  actions,
}: CommandPaletteProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  const run = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[14vh]"
      style={{ backgroundColor: "rgba(5, 8, 15, 0.65)", backdropFilter: "blur(4px)" }}
      onClick={() => onOpenChange(false)}
    >
      <div
        className="studio-card w-full max-w-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="ClipContext Command Palette" className="w-full">
          <div className="border-b px-3 py-2.5" style={{ borderColor: "var(--border-subtle)" }}>
            <Command.Input
              autoFocus
              placeholder={t("command.placeholder")}
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: "var(--text-primary)" }}
            />
          </div>

          <Command.List className="max-h-[340px] overflow-y-auto p-2 text-xs">
            <Command.Empty
              className="py-6 text-center"
              style={{ color: "var(--text-secondary)" }}
            >
              {t("command.empty")}
            </Command.Empty>

            <Command.Group
              heading={t("command.groupActions")}
              className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:opacity-60"
            >
              <Command.Item
                onSelect={() => run(actions.onGoHome)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                {t("header.homeTooltip")}
              </Command.Item>
              <Command.Item
                onSelect={() => run(actions.onRecord)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                {t("header.record")}
              </Command.Item>
              <Command.Item
                onSelect={() => run(actions.onImport)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
                {t("header.import")} Video
              </Command.Item>
              {actions.hasClip && (
                <Command.Item
                  onSelect={() => run(actions.onCopyAiContext)}
                  className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Context for AI Agent
                </Command.Item>
              )}
            </Command.Group>

            {actions.hasClip && (
              <>
                <Command.Group
                  heading={t("command.groupNav")}
                  className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:opacity-60"
                >
                  <Command.Item
                    onSelect={() => run(() => actions.onSwitchTab("transcript"))}
                    className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("tabs.transcript")}
                  </Command.Item>
                  <Command.Item
                    onSelect={() => run(() => actions.onSwitchTab("style"))}
                    className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                  >
                    <Subtitles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("tabs.style")}
                  </Command.Item>
                  <Command.Item
                    onSelect={() => run(() => actions.onSwitchTab("edit"))}
                    className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                  >
                    <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("tabs.edit")}
                  </Command.Item>
                  <Command.Item
                    onSelect={() => run(() => actions.onSwitchTab("export"))}
                    className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                  >
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("tabs.export")}
                  </Command.Item>
                  <Command.Item
                    onSelect={() => run(() => actions.onSwitchTab("notes"))}
                    className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("tabs.notes")}
                  </Command.Item>
                </Command.Group>

                <Command.Group
                  heading={t("command.groupVideo")}
                  className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:opacity-60"
                >
                  {(["original", "16:9", "9:16", "1:1"] as const).map((ratio) => (
                    <Command.Item
                      key={ratio}
                      onSelect={() => run(() => actions.onSetAspect(ratio))}
                      className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
                    >
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      Aspect Ratio: {ratio}
                    </Command.Item>
                  ))}
                </Command.Group>
              </>
            )}

            <Command.Group
              heading={t("command.groupApp")}
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:opacity-60"
            >
              <Command.Item
                onSelect={() => run(actions.onStartTour)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {t("onboarding.startTour")}
              </Command.Item>
              <Command.Item
                onSelect={() => run(actions.onOpenSettings)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                {t("header.settings")}
              </Command.Item>
              <Command.Item
                onSelect={() => run(actions.onOpenShortcuts)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                {t("onboarding.shortcuts")}
              </Command.Item>
              <Command.Item
                onSelect={() => run(actions.onToggleLang)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                Toggle Language (ID / EN)
              </Command.Item>
              <Command.Item
                onSelect={() => run(actions.onToggleTheme)}
                className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-2 data-[selected=true]:bg-[var(--accent-soft)]"
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Toggle Dark / Light Theme
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
