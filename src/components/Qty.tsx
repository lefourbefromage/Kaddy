import { Fragment } from "react";
import { IconCan } from "@/components/shell/icons";
import { CAN_SIZES, isWholeCans, showQty, splitCans, type Unit } from "@/lib/recipes";
import styles from "./Qty.module.css";

/** A quantity of the list or of a recipe: « 500 g », or for cans the number, the can icon and the size (« 2 ⌷ grosses + 1 ⌷ moyenne »). */
export function Qty({ qty, unit }: { qty: number | null; unit: Unit | null }) {
  if (!isWholeCans(qty, unit)) return showQty(qty, unit);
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
