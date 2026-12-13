import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type { TaskStatus } from "./task-contract.mjs";

export type Task = {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  createdAt: Timestamp | null;
};

export type TaskInput = Pick<Task, "title" | "notes" | "status">;

export type TaskSyncMetadata = {
  hasPendingWrites: boolean;
  fromCache: boolean;
};

export function watchTasks(
  userId: string,
  onTasks: (tasks: Task[], metadata: TaskSyncMetadata) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, "users", userId, "tasks"),
      orderBy("createdAt", "desc"),
      limit(100),
    ),
    { includeMetadataChanges: true },
    (snapshot) => {
      onTasks(
        snapshot.docs.map((document) => ({
          ...document.data(),
          id: document.id,
        })) as Task[],
        {
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
          fromCache: snapshot.metadata.fromCache,
        },
      );
    },
    onError,
  );
}

export async function saveTask(
  userId: string,
  taskId: string | undefined,
  fields: TaskInput,
): Promise<void> {
  const updatedFields = { ...fields, updatedAt: serverTimestamp() };
  if (taskId) {
    await updateDoc(doc(db, "users", userId, "tasks", taskId), updatedFields);
    return;
  }
  await addDoc(collection(db, "users", userId, "tasks"), {
    ...updatedFields,
    ownerUid: userId,
    createdAt: serverTimestamp(),
  });
}

export async function updateTaskStatus(
  userId: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  await updateDoc(doc(db, "users", userId, "tasks", taskId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function removeTask(
  userId: string,
  taskId: string,
): Promise<void> {
  await deleteDoc(doc(db, "users", userId, "tasks", taskId));
}
