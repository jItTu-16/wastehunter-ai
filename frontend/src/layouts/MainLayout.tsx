import {
  Bell,
  Building2,
  Camera,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useState, type PropsWithChildren } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import clsx from "clsx";

import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../hooks/queries";
import { Logo } from "../components/common/ui";

const navGroups = [
  {
    heading: "Rescue",
    links: [
      { to: "/", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/inventory", icon: Package, label: "Inventory" },
      { to: "/suggestions", icon: Sparkles, label: "AI Suggestions" },
    ],
  },
  {
    heading: "Donations",
    links: [
      { to: "/emails", icon: Mail, label: "Email Logs" },
      { to: "/active", icon: History, label: "Active Workflows" },
      { to: "/history", icon: History, label: "History" },
    ],
  },
  {
    heading: "Network",
    links: [
      { to: "/notifications", icon: Bell, label: "Notifications" },
      { to: "/ngos", icon: Building2, label: "NGO Directory" },
    ],
  },
] as const;

export default function MainLayout({ children }: PropsWithChildren) {
  const { user, logout } = useAuth();
  const { data: notifications } = useNotifications();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const initials = (user?.storeName || user?.ownerName || "WH")
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const unread = notifications?.filter((item) => !item.read).length ?? 0;

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/inventory?search=${encodeURIComponent(term)}` : "/inventory");
    setDrawerOpen(false);
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-6">
        <Logo />
        <button
          aria-label="Close navigation"
          className="rounded-lg p-2 text-muted hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setDrawerOpen(false)}
          type="button"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 scrollbar-none">
        {navGroups.map((group) => (
          <section className="mb-5" key={group.heading}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted/60">
              {group.heading}
            </p>
            {group.links.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    "mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
                    isActive
                      ? "bg-white/10 font-semibold text-white"
                      : "text-muted hover:bg-white/5 hover:text-white",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={17}
                      className={isActive ? "text-lime-accent" : "text-muted/80"}
                    />
                    <span className="flex-1">{label}</span>
                    {label === "Notifications" && unread > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pink-accent px-1.5 text-[10px] font-bold text-ink-deep">
                        {unread}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </section>
        ))}
      </nav>

      <div className="border-t border-hairline p-3">
        <a
          href="/freshshare.html"
          className="mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-white/5 hover:text-white"
        >
          <Camera size={16} className="text-lime-accent" />
          FreshShare photo flow
        </a>
        <NavLink
          to="/welcome"
          className="mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-white/5 hover:text-white"
        >
          <Sparkles size={16} className="text-lime-accent" />
          About the project
        </NavLink>
        <NavLink
          to="/profile"
          onClick={() => setDrawerOpen(false)}
          className={({ isActive }) =>
            clsx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
              isActive ? "bg-white/10 text-white" : "text-muted hover:bg-white/5 hover:text-white",
            )
          }
        >
          <User size={16} />
          Store Profile
        </NavLink>
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-night/70 p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime-accent text-xs font-bold text-ink-deep">
            {initials}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-medium text-white">
              {user?.storeName || "Your store"}
            </span>
            <span className="block truncate text-[11px] text-muted">{user?.email}</span>
          </span>
          <button
            aria-label="Log out"
            className="rounded-lg p-1.5 text-muted transition hover:bg-white/10 hover:text-pink-accent"
            onClick={logout}
            type="button"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-night text-white">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-hairline bg-ink-deep lg:block">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div
            className="absolute inset-0 bg-night/80 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-hairline bg-ink-deep animate-fade-up">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-hairline bg-night/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <button
            aria-label="Open navigation"
            className="rounded-lg border border-hairline p-2 text-muted hover:text-white lg:hidden"
            onClick={() => setDrawerOpen(true)}
            type="button"
          >
            <Menu size={18} />
          </button>

          <form className="hidden flex-1 sm:block" onSubmit={search}>
            <label className="flex max-w-md items-center gap-2 rounded-lg border border-hairline bg-ink-deep px-3 py-2 focus-within:border-lime-accent/60">
              <Search size={15} className="text-muted" />
              <input
                aria-label="Search inventory"
                className="w-full bg-transparent text-sm text-white outline-none placeholder:text-muted/70"
                placeholder="Search inventory…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <kbd className="hidden rounded border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-muted sm:block">
                ⏎
              </kbd>
            </label>
          </form>

          <div className="ml-auto flex items-center gap-2">
            <NavLink
              aria-label="Notifications"
              className="relative rounded-lg border border-hairline p-2 text-muted transition hover:text-white"
              to="/notifications"
            >
              <Bell size={17} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-lime-accent px-1 text-[9px] font-bold text-ink-deep">
                  {unread}
                </span>
              )}
            </NavLink>
            <NavLink
              className="flex items-center gap-2 rounded-lg border border-hairline px-2 py-1.5 text-sm text-muted transition hover:text-white"
              to="/profile"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-violet text-[10px] font-bold text-white">
                {initials}
              </span>
              <span className="hidden max-w-32 truncate md:block">
                {user?.storeName || "Your store"}
              </span>
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          {children}
        </main>
      </div>
    </div>
  );
}
