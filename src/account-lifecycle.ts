import {
  onAuthStateChanged,
  type User,
  type Unsubscribe as AuthUnsubscribe,
} from "firebase/auth";
import {
  doc,
  runTransaction,
  serverTimestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { watchTasks, type Task, type TaskSyncMetadata } from "./task-store";

export async function ensureProfile(user: User): Promise<void> {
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

export type AccountLifecycleHandlers = {
  onUserChanged(user: User | null): void;
  onReady(): void;
  onTasksChanged(tasks: Task[], metadata: TaskSyncMetadata): void;
  onTasksError(error: Error): void;
  onProfileError(error: unknown): void;
};

export function startAccountLifecycle(
  handlers: AccountLifecycleHandlers,
): () => void {
  let revision = 0;
  let stopTasks: Unsubscribe | undefined;

  const stopAuth: AuthUnsubscribe = onAuthStateChanged(auth, async (user) => {
    const currentRevision = ++revision;
    stopTasks?.();
    stopTasks = undefined;
    handlers.onUserChanged(user);
    if (!user) return;

    try {
      await ensureProfile(user);
      if (revision !== currentRevision) return;
      handlers.onReady();
      const unsubscribe = watchTasks(
        user.uid,
        (tasks, metadata) => {
          if (revision === currentRevision)
            handlers.onTasksChanged(tasks, metadata);
        },
        (error) => {
          if (revision === currentRevision) handlers.onTasksError(error);
        },
      );
      if (revision === currentRevision) stopTasks = unsubscribe;
      else unsubscribe();
    } catch (error) {
      if (revision === currentRevision) handlers.onProfileError(error);
    }
  });

  return () => {
    revision += 1;
    stopTasks?.();
    stopAuth();
  };
}
