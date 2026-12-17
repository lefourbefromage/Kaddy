import type { HouseholdPreview } from "@/lib/foyerTypes";
import foyer from "./foyer.module.css";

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

/** The household a code points to (Figma « Foyer trouvé »): initials, name, members. */
export function HouseholdFound({ household }: { household: HouseholdPreview }) {
  return (
    <div className={foyer.found}>
      <div className={foyer.foundHead}>
        <span className={foyer.initials} aria-hidden="true">
          {initialsOf(household.name)}
        </span>
        <div>
          <p className={foyer.foundName}>{household.name}</p>
          <p className={foyer.foundMeta}>{membersLine(household)}</p>
        </div>
      </div>
    </div>
  );
}
