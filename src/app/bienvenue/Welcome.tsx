"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOutAccount } from "@/lib/auth";
import { useHousehold } from "@/components/HouseholdProvider";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { LoadingScreen } from "@/components/LoadingCards";
import { Icon } from "@/components/icons/Icon";
import styles from "@/components/auth/authForm.module.css";

const CHOICES = [
  {
    href: "/foyer/creer",
    title: "Créer mon foyer",
    text: "Tu lances le menu de la maison et tu invites les autres avec un code.",
    art: "/illustrations/connexion-planifier.webp",
  },
  {
    href: "/foyer/rejoindre",
    title: "Rejoindre un foyer",
    text: "Quelqu’un de chez toi utilise déjà Kaddy et t’a donné son code.",
    art: "/illustrations/connexion-simplifier.webp",
  },
];

export function Welcome() {
  const state = useHousehold();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "signedOut") router.replace("/connexion");
    if (state.status === "signedIn") router.replace("/menu");
  }, [state.status, router]);

  if (state.status !== "noHousehold") return <LoadingScreen label="Ouverture de ton compte…" />;
  const name = state.account.firstName;

  return (
    <AuthFrame title={name ? `Bienvenue ${name} !` : "Bienvenue !"} intro="Dernière étape : ton foyer." compact art="cuisiner">
      <div className={styles.form}>
        <p className={styles.text}>
          Kaddy se partage par foyer&nbsp;: le menu, la liste et les coches du Kaddy sont communs à tous ses membres.
        </p>
        <ul className={styles.choices}>
          {CHOICES.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className={styles.choice}>
                <Image src={c.art} alt="" width={420} height={280} sizes="84px" className={styles.choiceArt} />
                <span className={styles.choiceText}>
                  <span className={styles.choiceTitle}>{c.title}</span>
                  <span className={styles.note}>{c.text}</span>
                </span>
                <Icon name="chevron_droite" size={22} />
              </Link>
            </li>
          ))}
        </ul>
        <p className={styles.note}>Pour l’instant, un compte appartient à un seul foyer.</p>
        <button type="button" className={`${styles.link} ${styles.linkCentred}`} onClick={() => signOutAccount()}>
          Se déconnecter
        </button>
      </div>
    </AuthFrame>
  );
}
