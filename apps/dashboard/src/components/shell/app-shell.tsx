"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { AuthProfile } from "@/lib/api/types";
import { useSession } from "@/lib/session/session-provider";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { navigationFor, roleLabel } from "./nav-config";

function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({ user, className }: { user: AuthProfile; className: string }) {
  const pathname = usePathname();
  const { signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  const { heading, items } = navigationFor(user.role);
  const subtitle = user.role === "SUPER_ADMIN" ? "Operations" : (user.merchant?.name ?? "Merchant");

  return (
    <div className={className}>
      <div className="sidebar__top">
        <Brand subtitle={subtitle} />
        <nav aria-label="Main">
          <p className="nav__label">{heading}</p>
          <ul className="nav">
            {items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="nav__link" aria-current={isCurrent(pathname, href) ? "page" : undefined}>
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="account">
        <div>
          <p className="account__email" title={user.email}>
            {user.email}
          </p>
          <p className="account__role">{roleLabel(user.role)}</p>
        </div>
        <Button
          size="sm"
          loading={signingOut}
          onClick={async () => {
            setSigningOut(true);
            await signOut();
          }}
        >
          <LogOut size={14} aria-hidden="true" />
          Sign out
        </Button>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: AuthProfile; children: ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Sidebar">
        <SidebarContent user={user} className="sidebar__content" />
      </aside>

      <div className="topbar">
        <Brand subtitle={user.role === "SUPER_ADMIN" ? "Operations" : user.merchant?.name} />
        <Button size="sm" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-haspopup="dialog">
          <Menu size={16} aria-hidden="true" />
          Menu
        </Button>
      </div>

      <Dialog open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Navigation" variant="drawer">
        <SidebarContent user={user} className="drawer" />
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          style={{ position: "absolute", top: 12, right: 12 }}
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </Dialog>

      <main className="main" id="content">
        <div className="main__inner">{children}</div>
      </main>
    </div>
  );
}
