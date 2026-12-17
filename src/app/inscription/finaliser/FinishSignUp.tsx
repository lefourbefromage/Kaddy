"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  PASSWORD_MIN,
  finishAccount,
  isSignUpLink,
  openSignUpLink,
  rememberedSignUpEmail,
  type AuthError,
} from "@/lib/auth";
import { createHousehold, joinHousehold, previewCode, refreshMembership } from "@/lib/householdApi";
import type { CreatedHousehold, HouseholdPreview } from "@/lib/foyerTypes";
import { isCodeShape, normalizeCode } from "@/lib/householdCode";
import { useHousehold } from "@/components/HouseholdProvider";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { HouseholdFound } from "@/components/foyer/HouseholdFound";
import { HouseholdReady } from "@/components/foyer/HouseholdReady";
import { LoadingScreen } from "@/components/LoadingCards";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

const NAME_MAX = 40;

type FormError = AuthError | "empty";

const MESSAGES: Partial<Record<FormError, string>> = {
  weakPassword: `Ton mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`,
  invalidEmail: "Ce n’est pas l’adresse à laquelle le lien a été envoyé. Vérifie-la.",
  expired: "Ce lien a expiré ou a déjà servi. Recommence l’inscription pour en recevoir un nouveau.",
  tooMany: "Trop d’essais d’affilée. Patiente quelques minutes avant de réessayer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "Ça n’a pas abouti. Réessaie dans un instant.",
};

/**
 * Sign-up, step 2 (Figma « Auth · Finalise ton compte »), opened by the email link.
 * ?code= joins that household; ?foyer=nouveau creates one. The link signs the account in
 * (creating it the first time); this screen then asks the first name and password.
 */
export function FinishSignUp() {
  const router = useRouter();
  const params = useSearchParams();
  const typed = normalizeCode(params.get("code") ?? "");
  const code = isCodeShape(typed) ? typed : null;
  const creating = params.get("foyer") === "nouveau";
  const state = useHousehold();

  const [expired, setExpired] = useState(false);
  const [emailRefused, setEmailRefused] = useState(false);
  const [opened, setOpened] = useState(false); // the link signed in; the auth state follows
  const [fromLink, setFromLink] = useState(false); // this visit opened a brand-new account
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [password, setPassword] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [found, setFound] = useState<HouseholdPreview | null>(null);
  const [codeRefused, setCodeRefused] = useState(false);
  const [created, setCreated] = useState<CreatedHousehold | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const started = useRef(false);
  const looked = useRef(false);

  const fail = (kind: FormError) => {
    setError(kind);
    setAttempt((n) => n + 1);
  };

  async function open(address: string) {
    setBusy(true);
    setError(null);
    const result = await openSignUpLink(address);
    setBusy(false);
    if ("error" in result) {
      if (result.error === "expired") return setExpired(true);
      setEmailRefused(true); // asks the address (another device, or a typo)
      return fail(result.error);
    }
    setFromLink(result.isNew);
    setOpened(true);
    // Drop Firebase's one-time parameters from the address (a reload would try them again).
    const keep = code ? `?code=${code}` : creating ? "?foyer=nouveau" : "";
    window.history.replaceState(null, "", `/inscription/finaliser${keep}`);
  }

  // Signed out with a link: open it with the address kept on this device, or ask the address.
  const signedOut = state.status === "signedOut";
  const hasLink = signedOut && typeof window !== "undefined" && isSignUpLink();
  const remembered = hasLink ? rememberedSignUpEmail() : "";
  useEffect(() => {
    if (!signedOut || !remembered || started.current) return;
    started.current = true;
    void open(remembered);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the auth state is known
  }, [signedOut, remembered]);

  // Signed in: a new account fills the form; one that already has its first name moves on.
  const account = state.status === "noHousehold" || state.status === "signedIn" ? state.account : null;
  const needsFinish = fromLink || (account !== null && !account.firstName);
  useEffect(() => {
    if (!account || needsFinish || finishing) return;
    if (state.status === "signedIn") router.replace("/menu");
    else router.replace(code ? `/foyer/rejoindre?code=${code}` : creating ? "/foyer/creer" : "/bienvenue");
  }, [account, needsFinish, finishing, state.status, code, creating, router]);

  const phase = account
    ? needsFinish || finishing
      ? "form"
      : "leaving"
    : opened
      ? "opening"
      : expired || (signedOut && !hasLink)
      ? "expired"
      : signedOut && (emailRefused || !remembered)
        ? "askEmail"
        : "opening";

  // The household behind the code, once the account can ask (lookups need an account).
  useEffect(() => {
    if (phase !== "form" || !account || !code || looked.current) return;
    looked.current = true;
    previewCode(code).then((result) => {
      if (result.ok) setFound(result.data);
      else setCodeRefused(true);
    });
  }, [phase, account, code]);

  async function submitEmail(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return fail("invalidEmail");
    await open(email);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !password || (creating && !householdName.trim())) return fail("empty");
    if (password.length < PASSWORD_MIN) return fail("weakPassword");
    setBusy(true);
    setError(null);
    setFinishing(true);
    const result = await finishAccount(firstName, password);
    if (result) {
      setBusy(false);
      setFinishing(false);
      return fail(result);
    }
    if (creating) {
      const household = await createHousehold(householdName.trim());
      if (!household.ok) return router.replace("/foyer/creer");
      setCreated(household.data);
      await refreshMembership();
      return;
    }
    if (!code) return router.replace("/bienvenue");
    const joined = await joinHousehold(code);
    if (!joined.ok) return router.replace(`/foyer/rejoindre?code=${code}`); // says why, lets you fix it
    await refreshMembership();
    router.replace("/menu");
  }

  if (created) return <HouseholdReady created={created} />;

  if (phase === "expired") {
    return (
      <AuthFrame title="Lien périmé" intro="Pas de panique, on t’en renvoie un." compact art="simplifier">
        <div className={styles.form}>
          <p className={styles.error} role="alert">
            {MESSAGES.expired}
          </p>
          <Bouton
            href={code ? `/inscription?code=${code}` : creating ? "/inscription/nouveau-foyer" : "/inscription"}
            variante="primaire"
            taille="L"
            className={styles.submit}
          >
            Recevoir un nouveau lien
          </Bouton>
          <Link href="/connexion" className={`${styles.link} ${styles.linkCentred}`}>
            Retour à la connexion
          </Link>
        </div>
      </AuthFrame>
    );
  }

  if (phase === "askEmail") {
    return (
      <AuthFrame title="Confirme ton e-mail" intro="Le lien a été ouvert sur un autre appareil." compact art="simplifier">
        <form className={styles.form} onSubmit={submitEmail} noValidate>
          <div id="finaliser-erreur" className={styles.errorSlot}>
            {error && (
              <p key={attempt} className={styles.error} role="alert">
                {MESSAGES[error] ?? MESSAGES.unknown}
              </p>
            )}
          </div>
          <AuthField
            label="E-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            hint="L’adresse à laquelle tu as reçu le lien."
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            invalid={error === "invalidEmail"}
            describedBy="finaliser-erreur"
          />
          <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
            {busy ? "Un instant…" : "Continuer"}
          </Bouton>
        </form>
      </AuthFrame>
    );
  }

  if (phase !== "form" || !account) return <LoadingScreen label="Ouverture de ton compte…" />;

  const missing = error === "empty";

  return (
    <AuthFrame title="Finalise ton compte" intro={`${account.email} · adresse confirmée`} compact art={creating ? "planifier" : "simplifier"}>
      <form className={styles.form} onSubmit={submit} noValidate>
        {found && <HouseholdFound household={found} />}
        {codeRefused && (
          <p className={styles.info}>
            Ce code foyer ne marche plus. Finalise ton compte&nbsp;: tu pourras saisir un autre code juste après.
          </p>
        )}

        <div id="finaliser-erreur" className={styles.errorSlot}>
          {error && (
            <p key={attempt} className={styles.error} role="alert">
              {missing
                ? creating
                  ? "Renseigne ton prénom, un mot de passe et le nom du foyer."
                  : "Renseigne ton prénom et un mot de passe."
                : (MESSAGES[error] ?? MESSAGES.unknown)}
            </p>
          )}
        </div>

        <AuthField
          label="Prénom ou surnom"
          autoComplete="given-name"
          autoCapitalize="words"
          hint="Affiché aux autres membres du foyer."
          value={firstName}
          onChange={(e) => {
            setFirstName(e.target.value);
            setError(null);
          }}
          invalid={missing && !firstName.trim()}
          describedBy="finaliser-erreur"
        />

        <AuthField
          label="Mot de passe"
          password
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          hint={`${PASSWORD_MIN} caractères minimum. Une phrase marche très bien : « tomates-du-jardin-2026 ».`}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
          invalid={(missing && !password) || error === "weakPassword"}
          describedBy="finaliser-erreur"
        />

        {creating && (
          <AuthField
            label="Nom du foyer"
            autoComplete="off"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            placeholder="Les Martin"
            hint="Le nom que verront les membres. Modifiable plus tard."
            value={householdName}
            onChange={(e) => {
              setHouseholdName(e.target.value);
              setError(null);
            }}
            invalid={missing && !householdName.trim()}
            describedBy="finaliser-erreur"
          />
        )}

        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
          {busy ? "Un instant…" : creating ? "Créer mon foyer" : found ? `Rejoindre ${found.name}` : "Rejoindre le foyer"}
        </Bouton>
      </form>
    </AuthFrame>
  );
}
