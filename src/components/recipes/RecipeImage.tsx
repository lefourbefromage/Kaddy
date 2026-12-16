import Image from "next/image";
import type { Art } from "@/lib/recipeArt";
import styles from "./RecipeImage.module.css";

/**
 * The picture of a recipe card or page. Until recipes have photos (V2 step 6, Firebase Storage),
 * the illustration of its first ingredient's aisle on that aisle's colour.
 */
export function RecipeImage({
  art,
  sizes,
  className,
}: {
  art: Art;
  sizes: string;
  className?: string;
}) {
  return (
    <span className={`${styles.frame} ${className ?? ""}`} style={{ background: art.background }}>
      <Image src={art.src} alt="" width={art.width} height={art.height} sizes={sizes} className={styles.art} />
    </span>
  );
}
