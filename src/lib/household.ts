import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

/** The aisle order of Mon Kaddy, shared by the whole household. Not awaited: the local write shows at once. */
export const setAisleOrder = (householdId: string, aisleOrder: string[]) =>
  updateDoc(doc(db, "households", householdId), { aisleOrder, updatedAt: serverTimestamp() }).catch((e) =>
    console.error("setAisleOrder", e),
  );
