import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Compass, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, X } from "lucide-react";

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
  topAction?: React.ReactNode;
  sidebarBody: React.ReactNode;
  bottomAccount?: BottomAccountProps;
  headerTitle: string;
  headerSubtitle?: string;
  headerActions?: React.ReactNode;
  footerText?: string;
  children: React.ReactNode;
};

export function AppShellFrame({
  homeTo = "/directory",
  topAction,
  sidebarBody,
  bottomAccount,
  headerTitle,
  headerSubtitle,
  headerActions,
  footerText = `© ${new Date().getFullYear()} Info Solution · Powered by Amineva Global`,
  children,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (bottomAccount?.name || bottomAccount?.subtitle || "IS")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "IS";

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#241638] text-white">
      {/* Top Rail: Brand + Collapse */}
      <div className="flex flex-col min-h-0 flex-1">
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-3.5">
          <Link to={homeTo} className="flex items-center gap-2.5 min-w-0" onClick={() => setMobileOpen(false)}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#382052] text-[#c9b8ff] ring-1 ring-white/15">
              <Compass size={19} />
            </span>
            {(!collapsed || isMobile) && (
              <span className="min-w-0 leading-tight">
                <b className="block truncate text-sm font-bold tracking-tight text-white">Info Solutions</b>
                <small className="block truncate text-[10px] uppercase tracking-wider text-[#c9b8ff]/80">
                  by Amineva Global
                </small>
              </span>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg text-[#c9b8ff] hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden lg:grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#c9b8ff] transition hover:bg-white/10 hover:text-white"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          )}
        </div>

        {/* Top Primary Action */}
        {topAction && (!collapsed || isMobile) && <div className="px-3 pt-3">{topAction}</div>}

        {/* Scrollable Middle Navigation */}
        <div
          className={`flex-1 overflow-y-auto px-2.5 py-3 space-y-4 ${collapsed && !isMobile ? "hidden" : ""}`}
          onClick={() => {
            if (isMobile) setMobileOpen(false);
          }}
        >
          {sidebarBody}
        </div>
      </div>

      {/* Bottom-Left Account & Settings Bar (ChatGPT / Antigravity placement) */}
      {bottomAccount && (
        <div className="border-t border-white/10 bg-[#1e1230] p-2.5">
          {collapsed && !isMobile ? (
            <div className="flex flex-col items-center gap-2">
              {bottomAccount.onSettingsClick ? (
                <button
                  type="button"
                  onClick={bottomAccount.onSettingsClick}
                  title="Settings"
                  className={`grid h-9 w-9 place-items-center rounded-xl transition ${
                    bottomAccount.settingsActive
                      ? "bg-[#7650c8] text-white"
                      : "bg-white/10 text-[#c9b8ff] hover:bg-white/20"
                  }`}
                >
                  <Settings size={16} />
                </button>
              ) : bottomAccount.settingsTo ? (
                <Link
                  to={bottomAccount.settingsTo}
                  title="Account Settings"
                  className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-[#c9b8ff] hover:bg-white/20"
                >
                  <Settings size={16} />
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white/5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#7650c8] text-xs font-bold text-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">
                    {bottomAccount.name || "Customer Account"}
                  </div>
                  {bottomAccount.subtitle && (
                    <div className="truncate text-[10px] text-[#c9b8ff]/80">{bottomAccount.subtitle}</div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {bottomAccount.onSettingsClick ? (
                  <button
                    type="button"
                    onClick={() => {
                      bottomAccount.onSettingsClick?.();
                      setMobileOpen(false);
                    }}
                    title="Account Settings"
                    aria-label="Account Settings"
                    className={`grid h-8 w-8 place-items-center rounded-lg transition ${
                      bottomAccount.settingsActive
                        ? "bg-[#7650c8] text-white"
                        : "text-[#c9b8ff] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Settings size={15} />
                  </button>
                ) : bottomAccount.settingsTo ? (
                  <Link
                    to={bottomAccount.settingsTo}
                    onClick={() => setMobileOpen(false)}
                    title="Account Settings"
                    aria-label="Account Settings"
                    className="grid h-8 w-8 place-items-center rounded-lg text-[#c9b8ff] transition hover:bg-white/10 hover:text-white"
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
                    className="grid h-8 w-8 place-items-center rounded-lg text-[#c9b8ff] transition hover:bg-white/10 hover:text-white"
                  >
                    <LogOut size={15} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen lg:h-[100dvh] lg:overflow-hidden bg-[#faf9fd] text-[#241638]">
      {/* Desktop Left Sidebar Rail */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col border-r border-[#3d255e] transition-all duration-200 ${
          collapsed ? "w-[68px]" : "w-[268px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[275px] max-w-[85vw] h-full shadow-2xl">{sidebarContent(true)}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Right Workspace Pane */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-[100dvh] lg:overflow-hidden">
        {/* Compact Web-App Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#e7e0f0] bg-white/95 px-4 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#e7e0f0] bg-[#faf9fd] text-[#241638] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold text-[#241638]">{headerTitle}</span>
                {headerSubtitle && (
                  <span className="hidden sm:inline-block truncate rounded-full bg-[#f5f1fc] px-2.5 py-0.5 text-[11px] font-semibold text-[#5935a8]">
                    {headerSubtitle}
                  </span>
                )}
              </div>
            </div>
          </div>

          {headerActions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{headerActions}</div>}
        </header>

        {/* Scrollable Main App Content */}
        <main className="flex-1 overflow-y-auto">{children}</main>

        {/* Minimal App Status Bar */}
        {footerText && (
          <footer className="flex h-9 shrink-0 items-center justify-between border-t border-[#e7e0f0] bg-[#241638] px-4 text-[11px] text-[#e7dff0]">
            <span className="truncate">{footerText}</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] text-[#c9b8ff]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#42d392]" />
              Evidence-led · Confidentiality protected
            </span>
          </footer>
        )}
      </div>
    </div>
  );
}
