import { Database, Monitor, Moon, Plus, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Theme } from "@/hooks/use-theme";

const themeOptions = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

interface AppSidebarProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onNewChat: () => void;
  newChatDisabled: boolean;
}

export function AppSidebar({ theme, onThemeChange, onNewChat, newChatDisabled }: AppSidebarProps) {
  return (
    <div className="flex min-h-full flex-col gap-6 px-4 py-4">
      <div className="flex items-center gap-2.5 pr-8 text-sm font-semibold">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
          <Database className="size-4" aria-hidden="true" />
        </span>
        <span>Ask Your Database</span>
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-11 w-full justify-start gap-2.5 px-3"
        disabled={newChatDisabled}
        onClick={onNewChat}
      >
        <Plus aria-hidden="true" />
        New Chat
      </Button>

      <section aria-label="Conversation history" className="flex-1 px-1">
        <h2 className="text-xs font-medium text-muted-foreground">History</h2>
      </section>

      <fieldset className="min-w-0 border-0">
        <legend className="mb-2 px-1 text-xs font-medium text-muted-foreground">Theme</legend>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-sidebar-accent p-1">
          {themeOptions.map(({ value, label, Icon }) => (
            <label key={value} className="min-w-0 cursor-pointer">
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => onThemeChange(value)}
                className="peer sr-only"
              />
              <span className="flex min-h-11 items-center justify-center gap-1 rounded-md border border-transparent px-0.5 text-xs text-muted-foreground peer-checked:border-sidebar-border peer-checked:bg-background peer-checked:font-semibold peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring hover:text-foreground">
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
