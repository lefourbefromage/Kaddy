"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOffline } from "next/offline";
import aisles from "../../../data/aisles.json";
import { useHousehold, useHouseholdId } from "../HouseholdProvider";
import { KaddyProvider, useKaddy } from "../KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { SidebarToggleIcon } from "@/components/icons/SidebarToggleIcon";
import { JarIcon } from "@/components/icons/JarIcon";
import { InstallHint } from "@/components/InstallHint";
import { InstallSheet } from "@/components/InstallSheet";
import { signOutAccount } from "@/lib/auth";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useRecipes } from "@/lib/recipes";
import { DAYS, getSlot, slotTitle, useWeeks, weekIdOf } from "@/lib/weeks";
import { MOBILE_LINKS, NAV_LINKS, isActive, type NavLink } from "./nav";
import { IconAisles, IconDashboard, IconIngredients, IconSignOut } from "./icons";
import styles from "./shell.module.css";

const AISLE_LABELS = new Map(aisles.map((a) => [a.id, a.label]));
const SIDEBAR_KEY = "kaddy.sidebar";

const NARROW = "(max-width: 1200px)";

/**
 * Shared frame of the signed-in screens (DESIGN.md, Navigation): desktop sidebar that opens
 * (244px) or closes (icon rail), mobile top row + floating glass navigation bar + household sheet.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const state = useHousehold();
  // Empty while the household loads (never its technical id).
  const name = state.status === "signedIn" ? (state.household?.name ?? "") : "";
  const aisleOrder = state.status === "signedIn" ? (state.household?.aisleOrder ?? []) : [];
  const aislePreview = `${aisleOrder
    .slice(0, 3)
    .map((id) => AISLE_LABELS.get(id))
    .filter(Boolean)
    .join(", ")}…`;

  // Open by default; the choice is remembered on this device. Read after mount (no SSR mismatch).
  const [closedByChoice, setClosed] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of localStorage after mount
    setClosed(localStorage.getItem(SIDEBAR_KEY) === "fermee");
  }, []);
  // Up to 1200px it starts closed whatever that choice: opening it there lasts until the window
  // widens or the page reloads, and is not remembered.
  const narrow = useMediaQuery(NARROW);
  const [wasNarrow, setWasNarrow] = useState(narrow);
  const [openedNarrow, setOpenedNarrow] = useState(false);
  if (narrow !== wasNarrow) {
    setWasNarrow(narrow);
    setOpenedNarrow(false);
  }
  const closed = narrow ? !openedNarrow : closedByChoice;
  const toggle = () => {
    if (narrow) {
      setOpenedNarrow((o) => !o);
      return;
    }
    setClosed((c) => {
      localStorage.setItem(SIDEBAR_KEY, c ? "ouverte" : "fermee");
      return !c;
    });
  };

  return (
    <KaddyProvider>
      <div
        className={styles.shell}
        data-sidebar={closed ? "fermee" : "ouverte"}
        // A recipe page fills the phone screen: no top row, no nav bar (its own back button and bottom bar).
        data-plein={/^\/recettes\/[^/]+(\/modifier)?$|^\/kaddy\/courses$/.test(pathname) || undefined}
      >
        <a href="#contenu" className={styles.skip}>
          Aller au contenu
        </a>
        <Sidebar pathname={pathname} name={name} closed={closed} onToggle={toggle} />
        <div className={styles.content}>
          <MobileTopBar name={name} aislePreview={aislePreview} />
          <OfflineBanner />
          <main id="contenu" tabIndex={-1} className={styles.main}>
            {children}
          </main>
        </div>
        <MobileNav pathname={pathname} />
        <InstallSheet />
      </div>
    </KaddyProvider>
  );
}

function Logo({ withName }: { withName: boolean }) {
  return (
    <Link href="/menu" aria-label="Kaddy, accueil" className={`${styles.logoLink} kd-hit`}>
      <Image src="/illustrations/app-icon.webp" alt="" width={128} height={128} preload className={styles.appIcon} />
      {withName && (
        <span className={styles.wordmark} aria-hidden="true">
          kaddy
        </span>
      )}
    </Link>
  );
}

function NavIcon({ icon, active, size = 24 }: { icon: NavLink["icon"]; active: boolean; size?: number }) {
  if (icon === "placard") return <JarIcon variant={active ? "full" : "line"} size={size} />;
  return <Icon name={icon} variant={active ? "full" : "line"} size={size} />;
}

/* ---------- Desktop sidebar ---------- */

function Sidebar({
  pathname,
  name,
  closed,
  onToggle,
}: {
  pathname: string;
  name: string;
  closed: boolean;
  onToggle: () => void;
}) {
  const householdId = useHouseholdId();
  const recipes = useRecipes(householdId);
  const { aisles: kaddyAisles, total, done, pantry } = useKaddy();
  const counts: Record<string, number | null> = {
    "/recettes": recipes ? recipes.length : null,
    "/kaddy": kaddyAisles ? total - done : null,
    "/placard": pantry ? pantry.size : null,
  };

  return (
    <aside className={styles.sidebar} aria-label="Barre latérale">
      <div className={styles.sidebarTop}>
        <Logo withName={!closed} />
        <button
          type="button"
          className={`${styles.iconButton} kd-hit`}
          aria-label={closed ? "Ouvrir la barre latérale" : "Fermer la barre latérale"}
          aria-expanded={!closed}
          onClick={onToggle}
        >
          <SidebarToggleIcon />
        </button>
      </div>
      <nav aria-label="Navigation principale" className={styles.sidebarNav}>
        {NAV_LINKS.map((link) => {
          const active = isActive(pathname, link);
          const count = counts[link.href];
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              aria-label={closed ? link.label : undefined}
              title={closed ? link.label : undefined}
              className={styles.sidebarLink}
            >
              <NavIcon icon={link.icon} active={active} size={20} />
              {!closed && <span className={styles.sidebarLabel}>{link.label}</span>}
              {!closed && count != null && count > 0 && <span className={styles.sidebarCount}>{count}</span>}
            </Link>
          );
        })}
      </nav>
      {!closed && <Tonight />}
      <HouseholdMenu pathname={pathname} name={name} compact={closed} />
    </aside>
  );
}

/** The mascot card at the bottom of the open sidebar: tonight's dinner. */
function Tonight() {
  const householdId = useHouseholdId();
  const weeks = useWeeks(householdId);
  const recipes = useRecipes(householdId);
  const now = new Date();
  const day = DAYS[(now.getDay() + 6) % 7];
  const slot = weeks ? getSlot(weeks.get(weekIdOf(now)), { day, meal: "dinner" }) : undefined;
  const dish = slot ? slotTitle(slot, (id) => recipes?.find((r) => r.id === id)?.title) : undefined;

  return (
    <figure className={styles.tonight}>
      <Image src="/illustrations/sidebar-ce-soir.webp" alt="" width={600} height={400} className={styles.tonightArt} />
      <figcaption className={styles.tonightText}>
        {weeks && recipes ? (dish ? `Ce soir : ${dish}` : "Rien de prévu ce soir") : " "}
      </figcaption>
    </figure>
  );
}

function HouseholdMenu({ pathname, name, compact }: { pathname: string; name: string; compact: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const state = useHousehold();
  const isAdmin = state.status === "signedIn" && state.account.isAdmin;

  // A <details> menu stays open on its own: close it on navigation, outside click and Esc.
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        el.open = false;
        el.querySelector("summary")?.focus();
      } else if (!el.contains(e.target as Node)) {
        el.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={ref} className={styles.household}>
      <summary aria-label={`Foyer ${name} : réglages et déconnexion`} className={styles.householdSummary}>
        <span className={styles.householdAvatar} aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
        {!compact && (
          <>
            <span className={styles.householdName}>{name}</span>
            <Icon name="chevron_bas" size={16} className={styles.chevron} />
          </>
        )}
      </summary>
      <div className={styles.householdMenu}>
        <Link href="/reglages/foyer" className={styles.householdItem}>
          <Icon name="personnes" size={16} />
          Mon foyer
        </Link>
        <p className={styles.householdLabel} aria-hidden="true">
          Gestion
        </p>
        <Link href="/reglages/rayons" className={styles.householdItem}>
          <IconAisles size={16} />
          Rayons
        </Link>
        <Link href="/reglages/ingredients" className={styles.householdItem}>
          <IconIngredients size={16} />
          Ingrédients
        </Link>
        {isAdmin && (
          <Link href="/admin" className={styles.householdItem}>
            <IconDashboard size={16} />
            Admin
          </Link>
        )}
        <button type="button" className={`${styles.householdItem} ${styles.householdSignOut}`} onClick={() => signOutAccount()}>
          <IconSignOut size={16} />
          Se déconnecter
        </button>
      </div>
    </details>
  );
}

/** Shown while the network is down: the app keeps working on its offline copy. */
function OfflineBanner() {
  const offline = useOffline();
  return (
    <p role="status" className={offline ? styles.offline : styles.srOnly}>
      {offline && (
        <>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 3l18 18M8.5 8.6A5.5 5.5 0 0 0 7 18h10.5M16.5 8.3A5.5 5.5 0 0 1 21 13.6" />
          </svg>
          Hors ligne : tu peux continuer, tes changements partiront dès que le réseau revient.
        </>
      )}
    </p>
  );
}

/* ---------- Mobile ---------- */

function MobileTopBar({ name, aislePreview }: { name: string; aislePreview: string }) {
  const state = useHousehold();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  return (
    <div className={styles.mobileTop}>
      <Logo withName />
      <button
        type="button"
        aria-label={`Foyer ${name} : réglages`}
        aria-haspopup="dialog"
        className={styles.mobileHousehold}
        onClick={() => dialogRef.current?.showModal()}
      >
        <span className={styles.householdAvatar} aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
      </button>

      <dialog
        ref={dialogRef}
        className={styles.sheet}
        aria-labelledby="reglages-titre"
        // Tap on the veil (outside the sheet box) closes it.
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className={styles.sheetBody}>
          <div className={styles.sheetHandle} aria-hidden="true" />
          <div className={styles.sheetHeader}>
            <h2 id="reglages-titre" className={styles.sheetTitle}>
              Réglages
            </h2>
            <button
              type="button"
              aria-label="Fermer les réglages"
              className={styles.sheetClose}
              onClick={() => dialogRef.current?.close()}
            >
              <Icon name="fermer" size={20} />
            </button>
          </div>
          <div className={styles.sheetHousehold}>
            <span className={styles.householdAvatar} aria-hidden="true">
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span className={styles.sheetHouseholdText}>
              <strong>{name}</strong>
              <span>{state.status === "signedIn" ? state.account.email : "Connecté sur cet appareil"}</span>
            </span>
          </div>
          <nav aria-label="Réglages" className={styles.sheetNav}>
            <Link href="/reglages/foyer" className={styles.sheetRow}>
              <Icon name="personnes" size={20} />
              <span className={styles.sheetRowText}>
                Mon foyer
                <span>Membres, code foyer, compte</span>
              </span>
              <Icon name="chevron_droite" size={18} />
            </Link>
            <p className={styles.sheetLabel} aria-hidden="true">
              Gestion
            </p>
            <Link href="/reglages/rayons" className={styles.sheetRow}>
              <IconAisles size={20} />
              <span className={styles.sheetRowText}>
                Rayons
                <span>{aislePreview}</span>
              </span>
              <Icon name="chevron_droite" size={18} />
            </Link>
            <Link href="/reglages/ingredients" className={styles.sheetRow}>
              <IconIngredients size={20} />
              <span className={styles.sheetRowText}>
                Ingrédients
                <span>Le rayon de chaque produit</span>
              </span>
              <Icon name="chevron_droite" size={18} />
            </Link>
            {state.status === "signedIn" && state.account.isAdmin && (
              <Link href="/admin" className={styles.sheetRow}>
                <IconDashboard size={20} />
                <span className={styles.sheetRowText}>
                  Admin
                  <span>Comptes, foyers, recettes</span>
                </span>
                <Icon name="chevron_droite" size={18} />
              </Link>
            )}
            <button type="button" className={styles.sheetRow} onClick={() => signOutAccount()}>
              <IconSignOut size={20} />
              <span className={styles.sheetRowText}>Se déconnecter</span>
            </button>
          </nav>
          <InstallHint className={styles.sheetInstall} />
        </div>
      </dialog>
    </div>
  );
}

function MobileNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Navigation principale" className={styles.mobileNav} data-bottom-bar>
      {MOBILE_LINKS.map((link) => {
        const active = isActive(pathname, link);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={styles.mobileLink}
          >
            <NavIcon icon={link.icon} active={active} />
            {link.short}
          </Link>
        );
      })}
    </nav>
  );
}
