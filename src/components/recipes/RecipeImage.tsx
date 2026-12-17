import Image from "next/image";
import type { Art } from "@/lib/recipeArt";
import type { RecipePhoto } from "@/lib/recipes";
import styles from "./RecipeImage.module.css";

/**
 * The picture of a recipe card or page: its photo (a data URL already resized at upload, so not
 * re-optimised; `full` = the recipe page's larger picture once loaded, else the thumbnail), or
 * else the illustration of its first ingredient's aisle on that aisle's colour.
 */
export function RecipeImage({
  art,
  photo,
  full,
  sizes,
  className,
  preload,
}: {
  art: Art;
  photo?: RecipePhoto | null;
  full?: { data: string; width: number; height: number } | null;
  sizes: string;
  className?: string;
  preload?: boolean;
}) {
  if (photo?.thumb) {
    const pic = full ?? { data: photo.thumb, width: photo.width, height: photo.height };
    return (
      <span className={`${styles.frame} ${className ?? ""}`}>
        <Image
          src={pic.data}
          alt=""
          width={pic.width}
          height={pic.height}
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
