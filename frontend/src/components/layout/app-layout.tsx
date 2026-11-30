import { PanelLeft, PanelLeftClose } from "lucide-react";
import { useRef, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const desktopQuery = "(min-width: 64rem)";

function subscribeToDesktop(listener: () => void) {
  const mediaQuery = window.matchMedia(desktopQuery);
  mediaQuery.addEventListener("change", listener);
  return () => mediaQuery.removeEventListener("change", listener);
}

function isDesktopViewport() {
  return window.matchMedia(desktopQuery).matches;
}

type SidebarProps = ComponentProps<typeof AppSidebar>;

function MobileSidebar({ onNewChat, history, ...sidebarProps }: SidebarProps) {
  const [open, setOpen] = useState(false);
  const afterClose = useRef<(() => void) | null>(null);

  function navigate(action: () => void) {
    afterClose.current = action;
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Open sidebar">
          <PanelLeft aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        title="Chat sidebar"
        onCloseAutoFocus={(event) => {
          const action = afterClose.current;
          if (action) {
            event.preventDefault();
            afterClose.current = null;
            action();
          }
        }}
      >
        <AppSidebar
          {...sidebarProps}
          onNewChat={() => navigate(onNewChat)}
          history={{ ...history, onOpen: (id) => navigate(() => history.onOpen(id)) }}
        />
      </SheetContent>
    </Sheet>
  );
}

export function AppLayout({ children, ...sidebarProps }: SidebarProps & { children: ReactNode }) {
  const isDesktop = useSyncExternalStore(subscribeToDesktop, isDesktopViewport);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex min-h-dvh lg:h-dvh lg:overflow-hidden">
      <a
        href="#conversation"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:p-2 focus:outline-2 focus:outline-ring"
      >
        Skip to conversation
      </a>

      {isDesktop && (
        <aside
          id="chat-sidebar"
          aria-label="Chat sidebar"
          hidden={!sidebarOpen}
          className="sticky top-0 h-dvh w-64 shrink-0 self-start overflow-y-auto border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
        >
          <AppSidebar {...sidebarProps} />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b px-3 sm:px-5">
          {isDesktop ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={sidebarOpen}
              aria-controls="chat-sidebar"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <PanelLeftClose aria-hidden="true" /> : <PanelLeft aria-hidden="true" />}
            </Button>
          ) : (
            <MobileSidebar {...sidebarProps} />
          )}
          {(!isDesktop || !sidebarOpen) && <span className="text-sm font-semibold">Ask Your Database</span>}
        </header>
        <main id="conversation" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
