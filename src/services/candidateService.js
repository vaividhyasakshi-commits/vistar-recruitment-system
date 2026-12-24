import {
  collection,
  query,
  where,
  onSnapshot
} from "firebase/firestore";

import { db } from "../config/firebase";

export function subscribeCandidates(role, onData, onError) {
  const candidatesRef = collection(db, "candidates");

  const candidatesQuery = role === "admin"
    ? candidatesRef
    : query(
        candidatesRef,
        where("accessibleRounds", "array-contains", role)
      );

  return onSnapshot(
    candidatesQuery,
    snapshot => {
      const candidates = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      }));

      candidates.sort((a, b) =>
        (b.createdAt?.seconds || 0) -
        (a.createdAt?.seconds || 0)
      );

      onData(candidates);
    },
    onError
  );
}
