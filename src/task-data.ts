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
import { TASK_STATUSES } from "./task-contract.mjs";

export type TaskStatus = (typeof TASK_STATUSES)[number];

export type Task = {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  createdAt: Timestamp | null;
};

export type TaskFields = Pick<Task, "title" | "notes" | "status">;

export function subscribeToTasks(
  uid: string,
  onTasks: (
    tasks: Task[],
    metadata: { hasPendingWrites: boolean; fromCache: boolean },
  ) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, "users", uid, "tasks"),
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

export function setTaskStatus(uid: string, taskId: string, status: TaskStatus) {
  return updateDoc(doc(db, "users", uid, "tasks", taskId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export function saveTask(
  uid: string,
  taskId: string | undefined,
  fields: TaskFields,
) {
  if (taskId)
    return updateDoc(doc(db, "users", uid, "tasks", taskId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });

  return addDoc(collection(db, "users", uid, "tasks"), {
    ...fields,
    ownerUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function removeTask(uid: string, taskId: string) {
  return deleteDoc(doc(db, "users", uid, "tasks", taskId));
}
