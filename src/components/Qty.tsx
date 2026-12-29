import { Fragment } from "react";
import { IconCan } from "@/components/shell/icons";
import { CAN_SIZES, isWholeCans, showQty, splitCans, type Unit } from "@/lib/recipes";
import { spoonEquivalent } from "@/lib/spoons";
import styles from "./Qty.module.css";

/**
 * A quantity of the list or of a recipe: « 500 g », or for cans the number, the can icon and the size (« 2 ⌷ grosses + 1 ⌷ moyenne »).
 * With `name` (Mon Kaddy and the shop), a spoon measure has its equivalent in ml or g under it: « 2 càs », « 30 ml ».
 */
export function Qty({ name, qty, unit }: { name?: string; qty: number | null; unit: Unit | null }) {
  if (!isWholeCans(qty, unit)) {
    const equivalent = name ? spoonEquivalent(name, qty, unit) : null;
    if (!equivalent) return showQty(qty, unit);
    return (
      <>
        {showQty(qty, unit)}
        <span className={styles.under}> {equivalent}</span>
      </>
    );
  }
  return (
    <>
      <span className={styles.srOnly}>{showQty(qty, unit)}</span>
      <span aria-hidden="true">
        {splitCans(qty, unit).map(({ n, size }, i) => (
          <Fragment key={size}>
            {i > 0 && " "}
            <span className={styles.can}>
              {i > 0 && "+ "}
              {n} <IconCan size={16} className={styles.canIcon} /> {CAN_SIZES[size]}
              {n > 1 && "s"}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
