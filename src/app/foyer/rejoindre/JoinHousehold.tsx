"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { formatCode, isCodeShape, normalizeCode } from "@/lib/householdCode";
import { joinHousehold, previewCode, refreshMembership } from "@/lib/householdApi";
import type { FoyerErrorCode, HouseholdPreview } from "@/lib/foyerTypes";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { useNoHousehold } from "@/components/foyer/useNoHousehold";
import { LoadingScreen } from "@/components/LoadingCards";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";
import foyer from "@/components/foyer/foyer.module.css";

const MESSAGES: Partial<Record<FoyerErrorCode, string>> = {
  badCode: "Ce code ne correspond à aucun foyer, ou il a expiré. Demande un nouveau code à un membre du foyer.",
  tooMany: "Trop de codes essayés. Patiente une heure avant de réessayer.",
  alreadyInHousehold: "Ton compte fait déjà partie d’un foyer. Pour l’instant, un compte appartient à un seul foyer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "Ça n’a pas abouti. Réessaie dans un instant.",
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

function membersLine(p: HouseholdPreview) {
  const count = p.memberCount === 1 ? "1 membre" : `${p.memberCount} membres`;
  return p.firstNames.length ? `${count} · ${p.firstNames.join(", ")}` : count;
}

export function JoinHousehold() {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const state = useNoHousehold(joining);
  const fromLink = useSearchParams().get("code") ?? "";
  const [code, setCode] = useState(() => formatCode(normalizeCode(fromLink)));
  const [preview, setPreview] = useState<{ code: string; household: HouseholdPreview } | null>(null);
  const [error, setError] = useState<FoyerErrorCode | null>(null);
  const [looking, setLooking] = useState(false);
  const asked = useRef("");

  const stored = normalizeCode(code);
  const ready = state.status === "noHousehold";

  // As soon as the code is complete, look the household up (once per code).
  useEffect(() => {
    if (!ready || !isCodeShape(stored) || asked.current === stored) return;
    asked.current = stored;
    let live = true;
    setLooking(true);
    setError(null);
    previewCode(stored).then((result) => {
      if (!live) return;
      setLooking(false);
      if (result.ok) setPreview({ code: stored, household: result.data });
      else setError(result.error);
    });
    return () => {
      live = false;
    };
  }, [ready, stored]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!preview || preview.code !== stored) return;
    setJoining(true);
    setError(null);
    const result = await joinHousehold(stored);
    if (!result.ok) {
      setJoining(false);
      setError(result.error);
      if (result.error === "alreadyInHousehold") await refreshMembership();
      return;
    }
    await refreshMembership();
    router.replace("/menu");
  }

  if (!ready && !joining) return <LoadingScreen label="Ouverture de ton compte…" />;
  const found = preview && preview.code === stored ? preview.household : null;

  return (
    <AuthFrame title="Rejoindre un foyer" intro="Colle le code qu’on t’a donné." compact backHref="/bienvenue" art="simplifier">
      <form className={styles.form} onSubmit={submit} noValidate>
        <AuthField
          label="Code foyer"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ex. 7Q4M-X2KP"
          maxLength={11}
          hint="8 caractères, sans 0, O, 1, I ni L : pas de confusion possible."
          value={code}
          onChange={(e) => {
            setCode(formatCode(normalizeCode(e.target.value)));
            setError(null);
            asked.current = "";
          }}
          invalid={error === "badCode"}
          describedBy="rejoindre-erreur"
        />

        {looking && (
          <p className={styles.note} role="status">
            On cherche le foyer…
          </p>
        )}

        {found && (
          <div className={foyer.found}>
            <div className={foyer.foundHead}>
              <span className={foyer.initials} aria-hidden="true">
                {initialsOf(found.name)}
              </span>
              <div>
                <p className={foyer.foundName}>{found.name}</p>
                <p className={foyer.foundMeta}>{membersLine(found)}</p>
              </div>
            </div>
            <p className={styles.note}>
              Tu verras et modifieras leur menu, leur liste et leur Kaddy. Tu pourras quitter ce foyer depuis les Réglages.
            </p>
          </div>
        )}

        <div id="rejoindre-erreur" className={styles.errorSlot}>
          {error && (
            <p className={styles.error} role="alert">
              {MESSAGES[error] ?? MESSAGES.unknown}
            </p>
          )}
        </div>

        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={!found || joining}>
          {joining ? "Un instant…" : found ? `Rejoindre ${found.name}` : "Rejoindre le foyer"}
        </Bouton>
        <Link href="/foyer/creer" className={`${styles.link} ${styles.linkCentred}`}>
          Je n’ai pas de code, je crée mon foyer
        </Link>
      </form>
    </AuthFrame>
  );
}
