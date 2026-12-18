// The account e-mails sent by Kaddy through Resend (docs/data-model.md, « Account e-mails »).
// Layout drawn in design/emails/*.html. E-mail clients do not read CSS variables, so the
// colours below are the values of the tokens (DESIGN.md frontmatter), written once here.

const C = {
  encre: "#1A2148",
  encreDouce: "#5C5A74",
  encreDiscrete: "#6E6C84",
  fondPage: "#FCFBF9",
  blanc: "#FFFFFF",
  filet: "#E9E6E1",
  jaune: "#FEE031",
  violet: "#5442D0",
  brume: "#F4F1FD",
};
const DISPLAY = "'Bricolage Grotesque', 'Segoe UI', Helvetica, Arial, sans-serif";
const BODY = "Figtree, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "'IBM Plex Mono', Consolas, 'Courier New', monospace";

export type Email = { subject: string; html: string; text: string };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Layout = {
  /** Where public/email/*.png is served (assetsOrigin). */
  origin: string;
  subject: string;
  preheader: string;
  eyebrow: string;
  title: string;
  art: { file: "simplifier" | "planifier" | "cuisiner"; alt: string };
  /** Paragraphs, already HTML (escape what comes from outside). */
  paragraphs: string[];
  /** A block between the text and the button (the household code). */
  extra?: string;
  button: string;
  link: string;
  info: string;
  footer: string;
};

function layout(l: Layout): string {
  const img = (file: string) => `${l.origin}/email/${file}.png`;
  const link = esc(l.link);
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${esc(l.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600&family=Figtree:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  body { margin: 0; padding: 0; background: ${C.fondPage}; }
  a { color: ${C.violet}; }
  @media (max-width: 480px) {
    .shell { padding: 16px 12px 32px !important; }
    .hero-cell { padding: 24px 20px 0 !important; }
    .hero-title { font-size: 28px !important; }
    .body-cell { padding: 24px 20px !important; }
    .foot-cell { padding: 0 20px 24px !important; }
  }
</style>
</head>
<body style="margin:0; padding:0; background:${C.fondPage};">
<div style="display:none; max-height:0; overflow:hidden; mso-hide:all;">${esc(l.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.fondPage};">
<tr><td class="shell" align="center" style="padding:32px 16px 48px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
  <tr><td style="padding:0 4px 20px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="vertical-align:middle;"><img src="${img("app-icon")}" width="36" height="36" alt="" style="display:block; border-radius:10px;" /></td>
      <td style="vertical-align:middle; padding-left:10px; font-family:${DISPLAY}; font-size:22px; font-weight:600; letter-spacing:-0.03em; color:${C.encre};">Kaddy</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:${C.blanc}; border:1px solid ${C.filet}; border-radius:24px; overflow:hidden;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td class="hero-cell" style="background:${C.jaune}; padding:32px 32px 0; border-radius:23px 23px 0 0;">
        <p style="margin:0 0 8px; font-family:${MONO}; font-size:11px; font-weight:500; letter-spacing:0.06em; text-transform:uppercase; color:${C.encre};">${esc(l.eyebrow)}</p>
        <h1 class="hero-title" style="margin:0; font-family:${DISPLAY}; font-size:34px; line-height:1.05; font-weight:600; letter-spacing:-0.03em; color:${C.encre};">${esc(l.title)}</h1>
        <img src="${img(l.art.file)}" width="240" height="160" alt="${esc(l.art.alt)}" style="display:block; margin:12px 0 0 auto; width:240px; max-width:70%; height:auto;" />
      </td></tr>
      <tr><td class="body-cell" style="padding:32px; font-family:${BODY}; font-size:16px; line-height:1.5; font-weight:500; color:${C.encre};">
        <p style="margin:0 0 16px;">Bonjour,</p>
        ${l.paragraphs.map((p) => `<p style="margin:0 0 24px; color:${C.encreDouce};">${p}</p>`).join("\n        ")}
        ${l.extra ?? ""}
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr>
          <td style="border-radius:999px; background:${C.encre};">
            <a href="${link}" style="display:inline-block; padding:14px 28px; border-radius:999px; background:${C.encre}; font-family:${BODY}; font-size:16px; line-height:20px; font-weight:600; color:${C.blanc}; text-decoration:none;">${esc(l.button)}&nbsp;&nbsp;<span style="color:${C.jaune};">→</span></a>
          </td>
        </tr></table>
        <p style="margin:0 0 8px; font-size:14px; line-height:1.4; color:${C.encreDiscrete};">${esc(l.info)}</p>
      </td></tr>
      <tr><td class="foot-cell" style="padding:0 32px 32px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="border-top:1px solid ${C.filet}; padding-top:20px; font-family:${BODY}; font-size:13px; line-height:1.4; color:${C.encreDiscrete};">
            Le bouton ne marche pas&nbsp;? Copie ce lien dans ton navigateur&nbsp;:<br />
            <a href="${link}" style="font-family:${MONO}; font-size:12px; color:${C.violet}; word-break:break-all;">${link}</a>
          </td>
        </tr></table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 8px 0; font-family:${BODY}; font-size:12px; line-height:1.4; color:${C.encreDiscrete}; text-align:center;">
    ${esc(l.footer)}<br />
    <span style="font-family:${MONO}; font-size:11px; letter-spacing:0.06em; text-transform:uppercase;">Kaddy · le menu de la semaine, la liste qui suit</span>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** The plain-text part: same words, the link spelled out. */
const plain = (lines: string[]) => lines.filter(Boolean).join("\n\n") + "\n\n—\nKaddy · le menu de la semaine, la liste qui suit\n";

const strong = (s: string) => `<strong style="color:${C.encre}; font-weight:600;">${esc(s)}</strong>`;

/** The sign-up link (opens /inscription/finaliser). `code`: the household code typed, shown as 7Q4M-X2KP. */
export function signUpEmail(origin: string, email: string, link: string, code: string | null): Email {
  const subject = "Ton lien pour créer ton compte Kaddy";
  const info = "Le lien reste valable 1 heure. Ouvre-le sur l’appareil qui a fait la demande ; ailleurs, Kaddy te redemandera ton e-mail.";
  const footer = "Tu n’as rien demandé ? Ignore cet e-mail : aucun compte ne sera créé.";
  const extra = code
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr>
          <td style="background:${C.brume}; border-radius:12px; padding:14px 16px;">
            <p style="margin:0; font-family:${BODY}; font-size:14px; line-height:1.4; color:${C.encreDouce};">Tu rejoindras le foyer du code
              <span style="font-family:${MONO}; font-size:15px; font-weight:500; letter-spacing:0.04em; color:${C.violet}; white-space:nowrap;">${esc(code)}</span></p>
          </td>
        </tr></table>`
    : undefined;
  return {
    subject,
    html: layout({
      origin,
      subject,
      preheader: "Un clic, ton prénom, un mot de passe : ton compte est prêt.",
      eyebrow: "Création de compte",
      title: "Plus qu’un clic et on passe à table.",
      art: { file: "simplifier", alt: "La mascotte de Kaddy pousse un caddie rempli de légumes" },
      paragraphs: [
        `Tu as demandé à créer un compte Kaddy avec ${strong(email)}. Ouvre ce lien pour le finaliser&nbsp;: ton prénom, ton mot de passe, et c’est parti.`,
      ],
      extra,
      button: "Finaliser mon compte",
      link,
      info,
      footer,
    }),
    text: plain([
      "Bonjour,",
      `Tu as demandé à créer un compte Kaddy avec ${email}. Ouvre ce lien pour le finaliser : ton prénom, ton mot de passe, et c’est parti.`,
      code ? `Tu rejoindras le foyer du code ${code}.` : "",
      `Finaliser mon compte : ${link}`,
      info,
      footer,
    ]),
  };
}

/** Confirms the address of an account created before the sign-up link. */
export function verificationEmail(origin: string, email: string, link: string): Email {
  const subject = "Confirme ton e-mail pour Kaddy";
  const info = "Tu peux l’ouvrir sur n’importe quel appareil : ton téléphone, ton ordinateur…";
  const footer = "Tu n’as pas créé de compte Kaddy ? Ignore cet e-mail.";
  const body = (e: string) =>
    `Il reste une petite étape : confirmer que ${e} est bien ton adresse. C’est elle qui te permettra de retrouver ton compte si tu oublies ton mot de passe.`;
  return {
    subject,
    html: layout({
      origin,
      subject,
      preheader: "Un clic pour confirmer ton adresse, et ton compte est au complet.",
      eyebrow: "Vérification",
      title: "Confirme ton e-mail, on garde ta place.",
      art: { file: "planifier", alt: "La mascotte de Kaddy relit sa liste, un crayon à la main" },
      paragraphs: [body(strong(email)).replace(" : ", "&nbsp;: ")],
      button: "Confirmer mon e-mail",
      link,
      info,
      footer,
    }),
    text: plain(["Bonjour,", body(email), `Confirmer mon e-mail : ${link}`, info, footer]),
  };
}

/** The forgotten-password link. */
export function resetEmail(origin: string, email: string, link: string): Email {
  const subject = "Choisis un nouveau mot de passe Kaddy";
  const info = "Le lien reste valable 1 heure et ne sert qu’une fois.";
  const footer = "Tu n’as rien demandé ? Ignore cet e-mail : ton mot de passe actuel reste valable.";
  const body = (e: string) =>
    `On a reçu une demande pour changer le mot de passe du compte ${e}. Choisis-en un nouveau, puis reconnecte-toi avec.`;
  return {
    subject,
    html: layout({
      origin,
      subject,
      preheader: "Ton lien pour choisir un nouveau mot de passe, valable 1 heure.",
      eyebrow: "Mot de passe oublié",
      title: "Pas de panique, on te rouvre la cuisine.",
      art: { file: "cuisiner", alt: "La mascotte de Kaddy aux fourneaux" },
      paragraphs: [body(strong(email))],
      button: "Choisir un mot de passe",
      link,
      info,
      footer,
    }),
    text: plain(["Bonjour,", body(email), `Choisir un mot de passe : ${link}`, info, footer]),
  };
}
