import Image from "next/image";
import type { Art } from "@/lib/recipeArt";
import type { RecipePhoto } from "@/lib/recipes";
import styles from "./RecipeImage.module.css";

/**
 * The picture of a recipe card or page: its photo (Firebase Storage, already resized at upload,
 * so not re-optimised), else the illustration of its first ingredient's aisle on that aisle's colour.
 */
export function RecipeImage({
  art,
  photo,
  sizes,
  className,
  preload,
}: {
  art: Art;
  photo?: RecipePhoto | null;
  sizes: string;
  className?: string;
  preload?: boolean;
}) {
  if (photo?.url) {
    return (
      <span className={`${styles.frame} ${className ?? ""}`}>
        <Image
          src={photo.url}
          alt=""
          width={photo.width}
          height={photo.height}
          sizes={sizes}
          unoptimized
          preload={preload}
          className={styles.photo}
        />
      </span>
    );
  }
  return (
    <span className={`${styles.frame} ${className ?? ""}`} style={{ background: art.background }}>
      <Image src={art.src} alt="" width={art.width} height={art.height} sizes={sizes} className={styles.art} />
    </span>
  );
}
