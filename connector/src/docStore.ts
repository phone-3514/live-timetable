// Firestore への読み書きの最小限の窓口。テストではメモリ上の実装に差し替える。
import { initializeApp } from "firebase/app";
import { doc, getDoc, initializeFirestore, runTransaction } from "firebase/firestore/lite";

export type Doc = Record<string, unknown>;
export type Tx = { get(path: string): Promise<Doc | null>; set(path: string, data: Doc): void };
export interface DocStore {
  get(path: string): Promise<Doc | null>;
  /** 読んだ文書が書き込みまでの間に変わっていたら、最初からやり直す。読み取りは必ず書き込みより先に行う。 */
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}

export function firestoreStore(projectId: string): DocStore {
  // このアプリの Firestore は、ログインではなくルームコードを知っていることで守られている
  // (firestore.rules 参照)。そのためプロジェクト ID だけで接続できる。
  const db = initializeFirestore(initializeApp({ projectId }, `connector-${projectId}`), {
    ignoreUndefinedProperties: true,
  });
  return {
    async get(path) {
      const snapshot = await getDoc(doc(db, path));
      return snapshot.exists() ? snapshot.data() : null;
    },
    transaction: (fn) =>
      runTransaction(db, (tx) =>
        fn({
          async get(path) {
            const snapshot = await tx.get(doc(db, path));
            return snapshot.exists() ? snapshot.data() : null;
          },
          set: (path, data) => void tx.set(doc(db, path), data),
        }),
      ),
  };
}
