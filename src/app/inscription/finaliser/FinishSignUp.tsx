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
  sendSignUpLink,
  type AuthError,
} from "@/lib/auth";
import { createHousehold, joinHousehold, previewCode, refreshMembership } from "@/lib/householdApi";
import type { CreatedHousehold, FoyerErrorCode, HouseholdPreview } from "@/lib/foyerTypes";
import { formatCode, isCodeShape, normalizeCode } from "@/lib/householdCode";
import { useHousehold } from "@/components/HouseholdProvider";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { HouseholdFound } from "@/components/foyer/HouseholdFound";
import { HouseholdReady } from "@/components/foyer/HouseholdReady";
import { LoadingScreen } from "@/components/LoadingCards";
import { Bouton } from "@/components/ui/Bouton";
import { ShareRecipesOption } from "@/components/foyer/ShareRecipesOption";
import styles from "@/components/auth/authForm.module.css";

const NAME_MAX = 40;

type FormError = AuthError | FoyerErrorCode | "empty" | "code" | "householdName";

const MESSAGES: Partial<Record<FormError, string>> = {
  weakPassword: `Ton mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`,
  recentLogin: "Ton lien a été ouvert il y a plus de 5 minutes : pour enregistrer ton mot de passe, ouvre un nouveau lien.",
  invalidEmail: "Ce n’est pas l’adresse à laquelle le lien a été envoyé. Vérifie-la.",
  expired: "Ce lien a expiré ou a déjà servi. Recommence l’inscription pour en recevoir un nouveau.",
  code: "Un code foyer a 8 caractères, comme 7Q4M-X2KP.",
  householdName: "Donne un nom à ton foyer.",
  badCode: "Ce code ne correspond à aucun foyer, ou il a expiré. Demande un nouveau code, ou crée ton foyer.",
  tooMany: "Trop d’essais d’affilée. Patiente un moment avant de réessayer.",
  alreadyInHousehold: "Ton compte fait déjà partie d’un foyer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "Ça n’a pas abouti. Réessaie dans un instant.",
};

/**
 * Sign-up, step 2 (Figma « Auth · Finalise ton compte (avec code / sans code) »), opened by the email
 * link. The link signs the account in (creating it the first time); this screen asks the first name
 * and password, then the household: join with the code (from ?code=, editable) or create one.
 */
export function FinishSignUp() {
  const router = useRouter();
  const fromUrl = normalizeCode(useSearchParams().get("code") ?? "");
  const urlCode = isCodeShape(fromUrl) ? fromUrl : null;
  const state = useHousehold();

  const [expired, setExpired] = useState(false);
  const [emailRefused, setEmailRefused] = useState(false);
  const [opened, setOpened] = useState(false); // the link signed in; the auth state follows
  const [fromLink, setFromLink] = useState(false); // this visit opened a brand-new account
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [password, setPassword] = useState("");
  const [joining, setJoining] = useState(urlCode !== null); // join with a code, or create a household
  const [code, setCode] = useState(formatCode(urlCode ?? ""));
  const [householdName, setHouseholdName] = useState("");
  const [shareRecipes, setShareRecipes] = useState(false);
  const [preview, setPreview] = useState<{ code: string; household: HouseholdPreview } | null>(null);
  const [accountDone, setAccountDone] = useState(false);
  // The code from the link shows as its household only; the field appears to fix a refused code.
  const [codeEditable, setCodeEditable] = useState(urlCode === null);
  const [created, setCreated] = useState<CreatedHousehold | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkResent, setLinkResent] = useState(false);
  const [stale, setStale] = useState(false); // the link sign-in is too old to set the password
  const [attempt, setAttempt] = useState(0);
  const started = useRef(false);
  const asked = useRef("");

  const stored = normalizeCode(code);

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
    window.history.replaceState(null, "", `/inscription/finaliser${urlCode ? `?code=${urlCode}` : ""}`);
  }

  // Signed out with a link: open it with the address kept on this device, or ask the address.
  const signedOut = state.status === "signedOut";
  // A link also works while signed in: a new link refreshes a sign-in too old to set the password.
  const hasLink = state.status !== "loading" && typeof window !== "undefined" && isSignUpLink();
  const remembered = hasLink ? rememberedSignUpEmail() : "";
  useEffect(() => {
    if (!hasLink || !remembered || started.current) return;
    started.current = true;
    void open(remembered);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the auth state is known
  }, [hasLink, remembered]);

  // Signed in: a new account fills the form; one that already has its first name moves on.
  const account = state.status === "noHousehold" || state.status === "signedIn" ? state.account : null;
  const needsFinish = fromLink || (account !== null && !account.firstName);
  useEffect(() => {
    if (!account || needsFinish || finishing) return;
    if (state.status === "signedIn") router.replace("/menu");
    else router.replace(urlCode ? `/foyer/rejoindre?code=${urlCode}` : "/bienvenue");
  }, [account, needsFinish, finishing, state.status, urlCode, router]);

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

  // The household behind a complete code, once the account can ask (lookups need an account).
  useEffect(() => {
    if (phase !== "form" || !joining || !isCodeShape(stored) || asked.current === stored) return;
    asked.current = stored;
    let live = true;
    previewCode(stored).then((result) => {
      if (!live) return;
      if (result.ok) return setPreview({ code: stored, household: result.data });
      setCodeEditable(true);
      fail(result.error);
    });
    return () => {
      live = false;
    };
  }, [phase, joining, stored]);

  async function submitEmail(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return fail("invalidEmail");
    await open(email);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !password) return fail("empty");
    if (password.length < PASSWORD_MIN) return fail("weakPassword");
    if (joining && !isCodeShape(stored)) return fail("code");
    if (!joining && !householdName.trim()) return fail("householdName");
    setBusy(true);
    setError(null);
    setFinishing(true);
    if (!accountDone) {
      const result = await finishAccount(firstName, password);
      if (result) {
        setBusy(false);
        setFinishing(false);
        if (result === "recentLogin") setStale(true);
        return fail(result);
      }
      setAccountDone(true);
    }
    if (joining) {
      const joined = await joinHousehold(stored);
      if (!joined.ok) {
        setBusy(false);
        setCodeEditable(true);
        return fail(joined.error); // stays here: fix the code or create a household
      }
      await refreshMembership();
      return router.replace("/menu");
    }
    const household = await createHousehold(householdName.trim(), shareRecipes);
    if (!household.ok) {
      setBusy(false);
      return fail(household.error);
    }
    setCreated(household.data);
    await refreshMembership();
  }

  // The link is too old to set a password: a fresh one signs in again and comes back here.
  async function resendLink() {
    if (!account) return;
    setBusy(true);
    const result = await sendSignUpLink(account.email, `/inscription/finaliser${urlCode ? `?code=${urlCode}` : ""}`);
    setBusy(false);
    if (result) return fail(result);
    setError(null);
    setLinkResent(true);
  }

  function switchTo(join: boolean) {
    setJoining(join);
    setError(null);
  }

  if (created) return <HouseholdReady created={created} />;

  // Signed in, but the link is too old to set the password: a fresh link signs in again.
  if (account && stale) {
    return (
      <AuthFrame title="Lien d’inscription expiré" intro="Pas de panique, on t’en renvoie un." compact art="simplifier">
        <div className={styles.form}>
          {error && error !== "recentLogin" && (
            <p className={styles.error} role="alert">
              {MESSAGES[error] ?? MESSAGES.unknown}
            </p>
          )}
          {linkResent ? (
            <p className={styles.info} role="status">
              Nouveau lien envoyé à <span className={styles.value}>{account.email}</span>. Ouvre-le sur cet appareil pour
              finaliser ton compte.
            </p>
          ) : (
            <p className={styles.text}>
              Ton lien a été ouvert il y a plus de 5&nbsp;minutes&nbsp;: pour enregistrer ton mot de passe, il en faut un
              nouveau.
            </p>
          )}
          <button
            type="button"
            className={`${styles.link} ${styles.linkCentred}`}
            onClick={resendLink}
            disabled={busy}
          >
            {busy ? "Envoi…" : linkResent ? "Renvoyer encore un lien" : "Renvoyer un lien"}
          </button>
        </div>
      </AuthFrame>
    );
  }

  if (phase === "expired") {
    return (
      <AuthFrame title="Lien d’inscription expiré" intro="Pas de panique, on t’en renvoie un." compact art="simplifier">
        <div className={styles.form}>
          <p className={styles.error} role="alert">
            {MESSAGES.expired}
          </p>
          <Bouton
            href={urlCode ? `/inscription?code=${urlCode}` : "/inscription"}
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
  const found = joining && preview && preview.code === stored ? preview.household : null;
  const codeInvalid = error === "code" || error === "badCode";
  const submitLabel = busy
    ? joining
      ? "On rejoint ton foyer…"
      : "Création du foyer…"
    : joining
      ? found
        ? `Rejoindre ${found.name}`
        : "Rejoindre le foyer"
      : "Créer mon foyer";

  return (
    <AuthFrame title="Finalise ton compte" intro={`${account.email} · adresse confirmée`} compact art={joining ? "simplifier" : "planifier"}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <div id="finaliser-erreur" className={styles.errorSlot}>
          {error && (
            <p key={attempt} className={styles.error} role="alert">
              {missing ? "Renseigne ton prénom et un mot de passe." : (MESSAGES[error] ?? MESSAGES.unknown)}
            </p>
          )}
        </div>

        {joining && (
          <>
            {codeEditable && (
              <AuthField
                label="Code foyer"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="ex. 7Q4M-X2KP"
                maxLength={11}
                hint="Le code qu’on t’a donné."
                value={code}
                onChange={(e) => {
                  setCode(formatCode(normalizeCode(e.target.value)));
                  setError(null);
                  asked.current = "";
                }}
                invalid={codeInvalid}
                describedBy="finaliser-erreur"
              />
            )}
            {found && <HouseholdFound household={found} />}
          </>
        )}

        {/* Once the account is set, a retry (refused code…) only asks the household part. */}
        {(!accountDone || busy) && (
          <>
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
          </>
        )}

        {!joining && (
          <AuthField
            label="Nom du foyer"
            autoComplete="off"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            placeholder="Les Martin"
            hint="Pas de code ? Tu crées ton foyer et tu invites les autres ensuite."
            value={householdName}
            onChange={(e) => {
              setHouseholdName(e.target.value);
              setError(null);
            }}
            invalid={error === "householdName"}
            describedBy="finaliser-erreur"
          />
        )}
        {!joining && <ShareRecipesOption checked={shareRecipes} onChange={setShareRecipes} />}

        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
          {submitLabel}
        </Bouton>

        <button type="button" className={`${styles.link} ${styles.linkCentred}`} onClick={() => switchTo(!joining)}>
          {joining ? "Je crée plutôt mon foyer" : "J’ai un code foyer, finalement"}
        </button>
      </form>
    </AuthFrame>
  );
}
