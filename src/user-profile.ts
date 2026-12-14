import type { User } from "firebase/auth";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";

export async function ensureProfile(user: User) {
  const ref = doc(db, "users", user.uid);
  const displayName = (
    user.displayName ||
    user.email?.split("@")[0] ||
    "使用者"
  ).slice(0, 80);
  await runTransaction(db, async (transaction) => {
    const existing = await transaction.get(ref);
    if (existing.exists())
      transaction.update(ref, { displayName, updatedAt: serverTimestamp() });
    else
      transaction.set(ref, {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
  });
}
