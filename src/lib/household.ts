import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

/** Renames the household (any member, PRODUCT.md). Not awaited: the local write shows at once. */
export const renameHousehold = (householdId: string, name: string) =>
  updateDoc(doc(db, "households", householdId), { name, updatedAt: serverTimestamp() }).catch((e) =>
    console.error("renameHousehold", e),
  );

/** The aisle order of Mon Kaddy, shared by the whole household. Not awaited: the local write shows at once. */
export const setAisleOrder = (householdId: string, aisleOrder: string[]) =>
  updateDoc(doc(db, "households", householdId), { aisleOrder, updatedAt: serverTimestamp() }).catch((e) =>
    console.error("setAisleOrder", e),
  );

/** People a meal is cooked for unless the meal says otherwise (1–20, firestore.rules). Not awaited. */
export const setDefaultServings = (householdId: string, defaultServings: number) =>
  updateDoc(doc(db, "households", householdId), { defaultServings, updatedAt: serverTimestamp() }).catch((e) =>
    console.error("setDefaultServings", e),
  );
