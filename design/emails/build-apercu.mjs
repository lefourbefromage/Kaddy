// Builds apercu.html: the three e-mails side by side, at 600 px and 375 px, with sample values.
// Run from design/emails: node build-apercu.mjs
import fs from "node:fs";

const sample = {
  "%LINK%": "https://kaddy.app/auth/action?mode=signIn&oobCode=Xk29fQ7pLm3aZ81&continueUrl=%2Finscription%2Ffinaliser",
  "%EMAIL%": "camille@exemple.fr",
  "%CODE%": "K7Q2-9F",
};
const mails = [
  ["inscription.html", "Lien d’inscription", "Ton lien pour créer ton compte Kaddy", "Envoyé par Firebase, aucun modèle modifiable"],
  ["verification.html", "Vérification de l’e-mail", "Confirme ton e-mail pour Kaddy", "Firebase : seuls l’objet et l’expéditeur se modifient"],
  ["mot-de-passe.html", "Mot de passe oublié", "Choisis un nouveau mot de passe Kaddy", "Firebase : HTML modifiable dans la console"],
];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const links = {
  "inscription.html": sample["%LINK%"],
  "verification.html": "https://kaddy.app/auth/action?mode=verifyEmail&oobCode=Pq81dRt5Zw0yHc4&continueUrl=%2F",
  "mot-de-passe.html": "https://kaddy.app/auth/action?mode=resetPassword&oobCode=Gm4sV9eKx2LbN07&continueUrl=%2Fconnexion",
};
const fill = (s, file) => Object.entries({ ...sample, "%LINK%": links[file] }).reduce((acc, [k, v]) => acc.split(k).join(v), s);

const cols = mails.map(([file, name, subject, note]) => {
  const html = esc(fill(fs.readFileSync(file, "utf8"), file));
  return `<section class="col">
  <h2>${name}</h2>
  <p class="meta"><span>Objet</span> ${subject}</p>
  <p class="note">${note}</p>
  <div class="frames">
    <figure><figcaption>600 px</figcaption><iframe title="${name}, 600 px" width="600" height="900" srcdoc="${html}"></iframe></figure>
    <figure><figcaption>375 px</figcaption><iframe title="${name}, 375 px" width="375" height="900" srcdoc="${html}"></iframe></figure>
  </div>
</section>`;
});

fs.writeFileSync("apercu.html", `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8" /><title>Kaddy · e-mails de connexion (maquettes)</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600&family=Figtree:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  body { margin: 0; padding: 40px; background: #F6F4F0; font-family: Figtree, sans-serif; color: #1A2148; }
  h1 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 600; letter-spacing: -0.03em; font-size: 34px; margin: 0 0 8px; }
  .lede { color: #5C5A74; margin: 0 0 32px; }
  .col { margin-bottom: 56px; }
  h2 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 600; letter-spacing: -0.03em; font-size: 22px; margin: 0 0 4px; }
  .meta { margin: 0; font-size: 14px; } .meta span { font-family: 'IBM Plex Mono', monospace; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #6E6C84; margin-right: 6px; }
  .note { margin: 4px 0 16px; font-size: 13px; color: #6E6C84; }
  .frames { display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap; }
  figure { margin: 0; } figcaption { font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: #6E6C84; margin-bottom: 6px; }
  iframe { border: 1px solid #E9E6E1; border-radius: 12px; background: #FCFBF9; display: block; }
</style></head><body>
<h1>E-mails de connexion</h1>
<p class="lede">Maquettes V2 avec des valeurs d’exemple. Sources&nbsp;: inscription.html, verification.html, mot-de-passe.html.</p>
${cols.join("\n")}
</body></html>
`);
console.log("apercu.html written");
