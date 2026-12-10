import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Compass, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, X } from "lucide-react";

export type AppNavItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  active?: boolean;
  badge?: number | string;
  onClick?: () => void;
  to?: string;
};

export type AppNavSection = {
  heading?: string;
  items: AppNavItem[];
};

type BottomAccountProps = {
  name?: string;
  subtitle?: string;
  settingsTo?: string;
  onSettingsClick?: () => void;
  settingsActive?: boolean;
  onSignOut?: () => void;
};

type Props = {
  homeTo?: string;
  navSections: AppNavSection[];
  bottomAccount?: BottomAccountProps;
  headerTitle: string;
  headerSubtitle?: string;
  headerActions?: React.ReactNode;
  footerText?: string;
  lockViewport?: boolean;
  children: React.ReactNode;
};

export function AppShellFrame({
  homeTo = "/directory",
  navSections,
  bottomAccount,
  headerTitle,
  headerSubtitle,
  headerActions,
  footerText = `© ${new Date().getFullYear()} Info Solution · Powered by Amineva Global`,
  lockViewport = false,
  children,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials =
    (bottomAccount?.name || bottomAccount?.subtitle || "IS")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "IS";

  const renderNavItem = (item: AppNavItem, isIconOnly: boolean) => {
    const Icon = item.icon;
    const baseClass = isIconOnly
      ? `mx-auto flex h-9 w-9 items-center justify-center rounded-lg transition ${
          item.active ? "bg-white/[0.15] text-white" : "text-[#c9b8ff] hover:bg-white/[0.08] hover:text-white"
        }`
      : `flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition ${
          item.active ? "bg-white/[0.14] font-medium text-white" : "text-white/80 hover:bg-white/[0.08] hover:text-white"
        }`;

    const inner = isIconOnly ? (
      <Icon size={17} />
    ) : (
      <>
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon size={16} className={item.active ? "shrink-0 text-white" : "shrink-0 text-[#c9b8ff]/90"} />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && item.badge !== 0 && item.badge !== "" && (
          <span className="shrink-0 text-[11px] font-medium text-[#c9b8ff]/80">{item.badge}</span>
        )}
      </>
    );

    if (item.to) {
      return (
        <Link
          key={item.id}
          to={item.to}
          title={item.label}
          onClick={() => setMobileOpen(false)}
          className={baseClass}
        >
          {inner}
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        title={item.label}
        onClick={() => {
          item.onClick?.();
          setMobileOpen(false);
        }}
        className={baseClass}
      >
        {inner}
      </button>
    );
  };

  const sidebarContent = (isMobile: boolean) => {
    const isIconOnly = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col justify-between bg-[#241638] text-white">
        {/* Top Brand + Collapse Control */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className={`flex h-12 shrink-0 items-center ${
              isIconOnly ? "justify-center px-2" : "justify-between px-3"
            }`}
          >
            {!isIconOnly && (
              <Link
                to={homeTo}
                className="flex min-w-0 items-center gap-2"
                onClick={() => setMobileOpen(false)}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-[#c9b8ff]">
                  <Compass size={16} />
                </span>
                <span className="truncate text-[13px] font-semibold tracking-tight text-white">
                  Info Solutions
                </span>
              </Link>
            )}

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
                aria-label="Close sidebar"
              >
                <X size={17} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="hidden lg:grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/75 transition hover:bg-white/10 hover:text-white"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              </button>
            )}
          </div>

          {/* Flat, borderless Navigation List */}
          <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
            {navSections.map((section, idx) => (
              <div key={section.heading || idx} className="space-y-0.5">
                {!isIconOnly && section.heading && (
                  <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    {section.heading}
                  </p>
                )}
                {section.items.map((item) => renderNavItem(item, isIconOnly))}
              </div>
            ))}
          </nav>
        </div>

        {/* Clean Bottom-Left Settings & Account Dock */}
        {bottomAccount && (
          <div className="border-t border-white/10 p-2">
            {isIconOnly ? (
              <div className="flex flex-col items-center gap-1.5">
                {bottomAccount.onSettingsClick ? (
                  <button
                    type="button"
                    onClick={bottomAccount.onSettingsClick}
                    title="Settings"
                    aria-label="Settings"
                    className={`grid h-9 w-9 place-items-center rounded-lg transition ${
                      bottomAccount.settingsActive
                        ? "bg-white/[0.15] text-white"
                        : "text-[#c9b8ff] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Settings size={17} />
                  </button>
                ) : bottomAccount.settingsTo ? (
                  <Link
                    to={bottomAccount.settingsTo}
                    title="Settings"
                    aria-label="Settings"
                    className="grid h-9 w-9 place-items-center rounded-lg text-[#c9b8ff] transition hover:bg-white/10 hover:text-white"
                  >
                    <Settings size={17} />
                  </Link>
                ) : null}

                {bottomAccount.onSignOut && (
                  <button
                    type="button"
                    onClick={bottomAccount.onSignOut}
                    title="Sign out"
                    aria-label="Sign out"
                    className="grid h-9 w-9 place-items-center rounded-lg text-[#c9b8ff] transition hover:bg-white/10 hover:text-white"
                  >
                    <LogOut size={16} />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#7650c8] text-[11px] font-semibold text-white">
                    {initials}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <div className="truncate text-xs font-medium text-white">
                      {bottomAccount.name || "Account"}
                    </div>
                    {bottomAccount.subtitle && (
                      <div className="truncate text-[10px] text-white/55">{bottomAccount.subtitle}</div>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {bottomAccount.onSettingsClick ? (
                    <button
                      type="button"
                      onClick={() => {
                        bottomAccount.onSettingsClick?.();
                        setMobileOpen(false);
                      }}
                      title="Settings"
                      aria-label="Settings"
                      className={`grid h-7 w-7 place-items-center rounded-md transition ${
                        bottomAccount.settingsActive
                          ? "bg-white/[0.15] text-white"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Settings size={15} />
                    </button>
                  ) : bottomAccount.settingsTo ? (
                    <Link
                      to={bottomAccount.settingsTo}
                      onClick={() => setMobileOpen(false)}
                      title="Settings"
                      aria-label="Settings"
                      className="grid h-7 w-7 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-white"
                    >
                      <Settings size={15} />
                    </Link>
                  ) : null}

                  {bottomAccount.onSignOut && (
                    <button
                      type="button"
                      onClick={bottomAccount.onSignOut}
                      title="Sign out"
                      aria-label="Sign out"
                      className="grid h-7 w-7 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-white"
                    >
                      <LogOut size={14} />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`flex ${lockViewport ? "fixed inset-0 h-[100dvh] min-h-0 w-full overflow-hidden" : "min-h-screen lg:min-h-0 lg:h-[100dvh] lg:overflow-hidden"} bg-[#faf9fd] text-[#241638]`}
    >
      {/* Desktop Collapsible Left Rail */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col border-r border-[#331f4d] transition-[width] duration-200 ${
          collapsed ? "w-[56px]" : "w-[238px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full w-[256px] max-w-[82vw] shadow-2xl">{sidebarContent(true)}</div>
          <button
            type="button"
            aria-label="Close navigation"
            className="flex-1 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:h-[100dvh] lg:overflow-hidden">
        {/* Minimal Slim Workspace Bar */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#e7e0f0]/80 bg-white px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#241638] hover:bg-[#f5f1fc] lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <span className="truncate text-sm font-semibold text-[#241638]">{headerTitle}</span>
            {headerSubtitle && (
              <span className="hidden sm:inline-block truncate text-xs text-[#7c7191]">
                / {headerSubtitle}
              </span>
            )}
          </div>

          {headerActions && <div className="flex shrink-0 items-center gap-3">{headerActions}</div>}
        </header>

        {/* Scrollable Workspace */}
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>

        {/* Compact Status Line */}
        {footerText && (
          <footer className="flex h-8 shrink-0 items-center justify-between border-t border-[#e7e0f0]/80 bg-[#241638] px-4 text-[11px] text-[#e7dff0]">
            <span className="truncate">{footerText}</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] text-[#c9b8ff]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#42d392]" />
              Confidentiality protected
            </span>
          </footer>
        )}
      </div>
    </div>
  );
}
