"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useHousehold } from "@/components/HouseholdProvider";
import { Icon } from "@/components/icons/Icon";
import { InstallSteps } from "@/components/InstallSteps";
import { Modal } from "@/components/Modal";
import { Bouton } from "@/components/ui/Bouton";
import {
  installSheetSeen,
  isIos,
  isReturningVisit,
  markInstallSheetSeen,
  openedFromHomeScreen,
  subscribeMealAdded,
  wasMealAdded,
} from "@/lib/install";
import { todayIso } from "@/lib/weeks";
import styles from "./InstallSheet.module.css";

/** The four tabs only: never over a recipe being cooked or edited, nor in the shop. */
const TABS = ["/menu", "/recettes", "/placard", "/kaddy"];
/** Lets the added meal show in the menu first; also the wait while another dialog is open. */
const DELAY = 1200;

/**
 * « Retrouve Kaddy simplement ! » (PRODUCT.md, Installation on iPhone): shown once per account,
 * on an iPhone or iPad, after a first meal is added or from the second day of use.
 */
export function InstallSheet() {
  const state = useHousehold();
  const uid = state.status === "signedIn" ? state.account.uid : null;
  const pathname = usePathname();
  const mealAdded = useSyncExternalStore(subscribeMealAdded, wasMealAdded, () => false);
  const [candidate, setCandidate] = useState<{ uid: string; returning: boolean } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!uid || !isIos()) return;
    if (openedFromHomeScreen()) {
      markInstallSheetSeen(uid); // installed: no need to invite this person from a browser either
      return;
    }
    const returning = isReturningVisit(uid, todayIso());
    let current = true;
    installSheetSeen(uid).then((seen) => {
      if (current && !seen) setCandidate({ uid, returning });
    });
    return () => {
      current = false;
    };
  }, [uid]);

  const due = !!candidate && candidate.uid === uid && (mealAdded || candidate.returning) && TABS.includes(pathname);
  useEffect(() => {
    if (!due || !uid) return;
    const timer = setInterval(() => {
      if (document.querySelector("dialog[open]")) return;
      clearInterval(timer);
      markInstallSheetSeen(uid);
      setCandidate(null);
      setOpen(true);
    }, DELAY);
    return () => clearInterval(timer);
  }, [due, uid]);

  return open ? <InstallSheetView onClose={() => setOpen(false)} /> : null;
}

export function InstallSheetView({ onClose }: { onClose: () => void }) {
  return (
    <Modal labelledBy="installer-panneau-titre" onClose={onClose} sheet>
      <div className={styles.body}>
        <button type="button" aria-label="Fermer" className={styles.close} onClick={onClose}>
          <Icon name="fermer" size={20} />
        </button>
        <div className={styles.scene} aria-hidden="true">
          <div className={styles.phone}>
            <div className={styles.screen}>
              <span className={styles.island} />
              <div className={styles.apps}>
                <i />
                <i />
                <i />
                <i />
                <span className={styles.kaddy}>
                  <Image src="/apple-touch-icon.png" alt="" width={180} height={180} className={styles.appIcon} />
                  Kaddy
                </span>
                <i />
              </div>
            </div>
          </div>
        </div>
        <h2 id="installer-panneau-titre" className={styles.title}>
          Retrouve Kaddy simplement&nbsp;!
        </h2>
        <p className={styles.intro}>Ajoute-le à ton écran d’accueil, il s’ouvrira comme une app.</p>
        <InstallSteps />
        <Bouton variante="primaire" taille="L" icone="coche" className={styles.done} onClick={onClose}>
          C’est fait
        </Bouton>
      </div>
    </Modal>
  );
}
