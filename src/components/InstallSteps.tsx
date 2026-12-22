import { iosBrowser, type IosBrowser } from "@/lib/install";
import styles from "./InstallSteps.module.css";

const PARTAGER = (
  <>
    Touche <ShareGlyph /> <strong>Partager</strong>
  </>
);
const ECRAN = (
  <>
    Choisis <AddGlyph /> <strong>Sur l’écran d’accueil</strong>
  </>
);
const AJOUTER = (
  <>
    Touche <strong>Ajouter</strong>
  </>
);
const EN_VOIR_PLUS = "Tu ne le vois pas ? Touche d’abord « En voir plus ».";

type Step = { text: React.ReactNode; help?: string };

const STEPS: Record<IosBrowser, Step[]> = {
  // Checked on an iPhone (22/12/2026): Partager › En voir plus › Sur l’écran d’accueil.
  chrome: [
    { text: PARTAGER },
    {
      text: (
        <>
          Touche <strong>En voir plus</strong>
        </>
      ),
    },
    { text: ECRAN },
    { text: AJOUTER },
  ],
  safari: [
    { text: PARTAGER, help: "Tu ne le vois pas ? Touche d’abord « … »." },
    { text: ECRAN, help: EN_VOIR_PLUS },
    { text: AJOUTER },
  ],
  other: [
    { text: <>{PARTAGER} dans ton navigateur</>, help: "Tu ne le vois pas ? Regarde dans le menu « … »." },
    { text: ECRAN, help: EN_VOIR_PLUS },
    { text: AJOUTER },
  ],
};

/** How to add Kaddy to the home screen, in the words of the browser in use. Client only (reads the user agent). */
export function InstallSteps() {
  return (
    <ol className={styles.steps}>
      {STEPS[iosBrowser()].map(({ text, help }, i) => (
        <li key={i}>
          <span>
            {text}
            {help && <small className={styles.help}>{help}</small>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/* Apple's own signs, not the doodle set: they are what the person has to find in the browser. */

function ShareGlyph() {
  return (
    <svg className={styles.glyph} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 9H6v12h12V9h-2M12 15V2.5M8.5 6 12 2.5 15.5 6" />
    </svg>
  );
}

function AddGlyph() {
  return (
    <svg className={styles.glyph} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
