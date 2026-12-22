"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { collection, onSnapshot, orderBy, query, type Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { renameHousehold, setDefaultServings } from "@/lib/household";
import { AllergenInput, type AllergenPick } from "@/components/AllergenInput";
import { useKaddy } from "@/components/KaddyProvider";
import { CUSTOM_MAX, allergenLabel, setAllergens } from "@/lib/allergens";
import { DEFAULT_SERVINGS } from "@/lib/recipes";
import { refreshMembership, removeMember, renewCode } from "@/lib/householdApi";
import type { FoyerErrorCode } from "@/lib/foyerTypes";
import { sendResetLink, signOutAccount } from "@/lib/auth";
import { setSharesRecipes, useSharesRecipes } from "@/lib/sharing";
import { useHousehold, useHouseholdId } from "@/components/HouseholdProvider";
import { InviteCode } from "@/components/foyer/InviteCode";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import foyer from "@/components/foyer/foyer.module.css";
import styles from "./foyer.module.css";

type Member = { id: string; displayName: string; role: "owner" | "member"; joinedAt?: Timestamp };

const NAME_MAX = 40;
const SERVINGS_MIN = 1;
const SERVINGS_MAX = 20;

const MESSAGES: Partial<Record<FoyerErrorCode, string>> = {
  notOwner: "Seul le créateur du foyer peut retirer un membre.",
  notMember: "Ce compte ne fait plus partie du foyer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "Ça n’a pas abouti. Réessaie dans un instant.",
};

export function HouseholdSettings() {
  const householdId = useHouseholdId();
  const state = useHousehold();
  const account = state.status === "signedIn" ? state.account : null;
  const household = state.status === "signedIn" ? state.household : null;

  const [members, setMembers] = useState<Member[] | null>(null);
  const [name, setName] = useState<string | null>(null); // null: shows the saved name
  const [renewing, setRenewing] = useState(false);
  const [confirm, setConfirm] = useState<{ uid: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FoyerErrorCode | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const sharesRecipes = useSharesRecipes(householdId);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "households", householdId, "members"), orderBy("joinedAt")),
        (snap) => setMembers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Member, "id">) }))),
        () => setMembers([]),
      ),
    [householdId],
  );

  const me = members?.find((m) => m.id === account?.uid);
  const isOwner = me?.role === "owner";

  function saveName() {
    const next = (name ?? "").trim().replace(/\s+/g, " ");
    if (name !== null && next && next !== household?.name) renameHousehold(householdId, next.slice(0, NAME_MAX));
    setName(null);
  }

  async function renew() {
    setRenewing(true);
    setError(null);
    const result = await renewCode(householdId);
    setRenewing(false);
    if (!result.ok) setError(result.error);
  }

  async function confirmRemoval() {
    if (!confirm || !account) return;
    setBusy(true);
    setError(null);
    const result = await removeMember(householdId, confirm.uid);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const self = confirm.uid === account.uid;
    setConfirm(null);
    if (self) await refreshMembership(); // the app moves on to /bienvenue
  }

  async function changePassword() {
    if (!account) return;
    const result = await sendResetLink(account.email);
    setResetSent(!result);
  }

  const servings = household?.defaultServings ?? DEFAULT_SERVINGS;
  const changeServings = (n: number) => {
    if (n < SERVINGS_MIN || n > SERVINGS_MAX || n === servings) return;
    setDefaultServings(householdId, n);
  };

  const chosen = household?.allergens ?? [];
  const custom = household?.customAllergens ?? [];
  const { catalog, own } = useKaddy();
  // the pastille whose × was pressed, waiting for « Retirer »
  const [dropping, setDropping] = useState<AllergenPick | null>(null);
  const addAllergen = (p: AllergenPick) => {
    if (p.kind === "allergen") {
      if (!chosen.includes(p.id)) setAllergens(householdId, { allergens: [...chosen, p.id], customAllergens: custom });
      return;
    }
    const t = p.word;
    if (!t || custom.length >= CUSTOM_MAX || custom.some((c) => c.toLocaleLowerCase("fr") === t.toLocaleLowerCase("fr"))) return;
    setAllergens(householdId, { allergens: chosen, customAllergens: [...custom, t] });
  };
  const dropAllergen = (p: AllergenPick) => {
    setAllergens(
      householdId,
      p.kind === "allergen"
        ? { allergens: chosen.filter((a) => a !== p.id), customAllergens: custom }
        : { allergens: chosen, customAllergens: custom.filter((c) => c !== p.word) },
    );
    setDropping(null);
  };
  const pickLabel = (p: AllergenPick) => (p.kind === "allergen" ? allergenLabel(p.id) : p.word);
  const picks: AllergenPick[] = [
    ...chosen.map((id) => ({ kind: "allergen" as const, id })),
    ...custom.map((word) => ({ kind: "word" as const, word })),
  ];

  const lastMember = members?.length === 1;

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Mon foyer</h1>
        <Image src="/illustrations/connexion-planifier.webp" alt="" width={420} height={280} className={styles.art} />
      </div>

      <section className={styles.section}>
        <label htmlFor="nom-foyer" className={styles.label}>
          Nom du foyer
        </label>
        <input
          id="nom-foyer"
          className={styles.input}
          value={name ?? household?.name ?? ""}
          maxLength={NAME_MAX}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setName(null);
              e.currentTarget.blur();
            }
          }}
        />
      </section>

      <section className={styles.section} aria-labelledby="personnes-titre">
        <div className={styles.servingsRow}>
          <span className={styles.servingsText}>
            <span id="personnes-titre" className={styles.label}>
              Personnes par repas
            </span>
            <span className={styles.note}>Par défaut pour chaque repas du menu et les quantités de la liste.</span>
          </span>
          <span className={styles.stepper} role="group" aria-labelledby="personnes-titre">
            <button
              type="button"
              aria-label="Une personne de moins"
              disabled={!household || servings <= SERVINGS_MIN}
              onClick={() => changeServings(servings - 1)}
            >
              <Icon name="moins" size={18} />
            </button>
            <output aria-live="polite" aria-label={`${servings} personne${servings > 1 ? "s" : ""}`}>
              {servings}
            </output>
            <button
              type="button"
              aria-label="Une personne de plus"
              disabled={!household || servings >= SERVINGS_MAX}
              onClick={() => changeServings(servings + 1)}
            >
              <Icon name="plus" size={18} />
            </button>
          </span>
        </div>
        <p className={styles.note}>Un repas peut toujours avoir son propre nombre, dans son menu « … ».</p>
      </section>

      <section className={styles.section} aria-labelledby="allergies-titre">
        <h2 id="allergies-titre" className={styles.eyebrow}>
          Allergies et intolérances
        </h2>
        <p className={styles.note}>
          Kaddy ne retire aucune recette : il te prévient quand un plat en contient, sur la recette, dans le menu et dans Mon Kaddy.
        </p>
        <label htmlFor="allergie-autre" className={styles.srOnly}>
          Ajouter une allergie ou un aliment à signaler
        </label>
        <AllergenInput
          id="allergie-autre"
          chosen={chosen}
          custom={custom}
          catalog={catalog}
          own={own}
          disabled={!household || custom.length >= CUSTOM_MAX}
          className={`${styles.input} ${styles.allergyInput}`}
          wrapClassName={styles.allergyField}
          onPick={addAllergen}
        />
        {picks.length > 0 && (
          <ul className={styles.chips} aria-label="Allergies et aliments signalés">
            {picks.map((p) => {
              const label = pickLabel(p);
              return (
                <li key={p.kind === "allergen" ? `a:${p.id}` : `w:${p.word}`} className={styles.chip}>
                  {label}
                  <button
                    type="button"
                    className={`${styles.chipRemove} kd-hit`}
                    aria-label={`Retirer ${label}`}
                    onClick={() => setDropping(p)}
                  >
                    <Icon name="fermer" size={12} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {dropping && (
          <div className={styles.confirm} role="alertdialog" aria-labelledby="allergie-confirm-titre">
            <p id="allergie-confirm-titre" className={styles.confirmTitle}>
              Retirer « {pickLabel(dropping)} » des allergies du foyer ?
            </p>
            <p className={styles.note}>Kaddy ne te préviendra plus quand un plat en contient.</p>
            <div className={styles.confirmActions}>
              <Bouton variante="secondaire" taille="L" onClick={() => setDropping(null)}>
                Annuler
              </Bouton>
              <Bouton variante="primaire" taille="L" onClick={() => dropAllergen(dropping)}>
                Retirer
              </Bouton>
            </div>
          </div>
        )}
        <p className={styles.note}>
          Kaddy repère les ingrédients courants d’après leur nom. Vérifie toujours les étiquettes des produits.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="membres-titre">
        <h2 id="membres-titre" className={styles.eyebrow}>
          Membres{members?.length ? ` · ${members.length}` : ""}
        </h2>
        {members && members.length > 0 && (
          <ul className={foyer.members}>
            {members.map((m) => {
              const self = m.id === account?.uid;
              return (
                <li key={m.id} className={foyer.member} data-self={self || undefined}>
                  <span className={foyer.memberAvatar} aria-hidden="true">
                    {m.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className={foyer.memberText}>
                    <span className={foyer.memberName}>{m.displayName}</span>
                    <span className={foyer.memberRole}>
                      {m.role === "owner" ? "Créateur du foyer" : "Membre"}
                      {self ? " · toi" : ""}
                    </span>
                  </span>
                  {isOwner && !self && (
                    <button
                      type="button"
                      className={foyer.remove}
                      onClick={() => setConfirm({ uid: m.id, name: m.displayName })}
                      aria-label={`Retirer ${m.displayName} du foyer`}
                    >
                      Retirer
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="inviter-titre">
        <h2 id="inviter-titre" className={styles.eyebrow}>
          Inviter quelqu’un
        </h2>
        {/* nothing while the household loads: the button would replace a code that exists */}
        {!household ? null : household.invite ? (
          <InviteCode
            code={household.invite.code}
            expiresAt={household.invite.expiresAt?.toDate()}
            householdName={household.name}
            onRenew={renew}
            renewing={renewing}
          />
        ) : (
          <Bouton variante="primaire" taille="L" onClick={renew} disabled={renewing}>
            {renewing ? "Création du code…" : "Créer un code foyer"}
          </Bouton>
        )}
      </section>

      <section className={styles.section} aria-labelledby="partage-titre">
        <h2 id="partage-titre" className={styles.eyebrow}>
          Partage
        </h2>
        <label className={styles.check}>
          <input
            type="checkbox"
            className={styles.checkInput}
            checked={sharesRecipes ?? false}
            disabled={sharesRecipes === null}
            onChange={(e) => setSharesRecipes(householdId, e.target.checked)}
            aria-describedby="partage-note"
          />
          <span className={styles.checkBox} aria-hidden="true">
            <Icon name="coche" size={16} />
          </span>
          Partager des recettes avec les autres foyers
        </label>
        <p id="partage-note" className={styles.note}>
          Chaque recette a alors une case « Partager avec les autres foyers » : coche celles que tu veux partager. Les autres
          foyers les voient dans « Recettes des autres foyers » et peuvent en ajouter une copie à leur catalogue, sans pouvoir
          modifier les tiennes. Si tu décoches cette option, toutes tes recettes redeviennent privées ; si tu la recoches, les
          mêmes recettes sont à nouveau partagées.
        </p>
      </section>

      {error && (
        <p className={styles.error} role="alert">
          {MESSAGES[error] ?? MESSAGES.unknown}
        </p>
      )}

      {account && (
        <section className={styles.section} aria-labelledby="compte-titre">
          <h2 id="compte-titre" className={styles.eyebrow}>
            Mon compte
          </h2>
          <div className={styles.card}>
            <span className={styles.email}>{account.email}</span>
            <button type="button" className={styles.link} onClick={changePassword}>
              Changer de mot de passe
            </button>
            {resetSent && (
              <p className={styles.note} role="status">
                Un lien pour choisir un nouveau mot de passe arrive à {account.email}.
              </p>
            )}
            <button type="button" className={styles.link} onClick={() => signOutAccount()}>
              Se déconnecter
            </button>
          </div>
        </section>
      )}

      {me &&
        (confirm ? (
          <div className={styles.confirm} role="alertdialog" aria-labelledby="confirm-titre" aria-describedby="confirm-texte">
            <p id="confirm-titre" className={styles.confirmTitle}>
              {confirm.uid === me.id ? "Quitter le foyer ?" : `Retirer ${confirm.name} ?`}
            </p>
            <p id="confirm-texte" className={styles.note}>
              {confirm.uid !== me.id
                ? `${confirm.name} n’aura plus accès au menu ni à la liste. Tu pourras l’inviter de nouveau avec un code.`
                : lastMember
                  ? "Tu es le dernier membre : le foyer, ses recettes, ses menus et sa liste seront supprimés pour de bon."
                  : "Le menu et la liste restent aux autres membres. Tu pourras revenir avec un code."}
            </p>
            <div className={styles.confirmActions}>
              <Bouton variante="secondaire" taille="L" onClick={() => setConfirm(null)} disabled={busy}>
                Annuler
              </Bouton>
              <Bouton variante="primaire" taille="L" onClick={confirmRemoval} disabled={busy}>
                {busy ? "Un instant…" : confirm.uid === me.id ? (lastMember ? "Supprimer le foyer" : "Quitter") : "Retirer"}
              </Bouton>
            </div>
          </div>
        ) : (
          <div className={styles.section}>
            <button type="button" className={styles.leave} onClick={() => setConfirm({ uid: me.id, name: me.displayName })}>
              Quitter le foyer
            </button>
            <p className={styles.note}>
              Quitter le foyer ne supprime rien&nbsp;: le menu et la liste restent aux autres membres. Le dernier membre
              qui part supprime le foyer.
            </p>
          </div>
        ))}
    </div>
  );
}
