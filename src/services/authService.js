import {
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  browserSessionPersistence
} from "firebase/auth";

import { auth, db } from "../config/firebase";
import { doc, getDoc } from "firebase/firestore";

const allowedRoles = [
  "round1",
  "round2",
  "round3",
  "round4",
  "round5",
  "admin"
];

export async function getUserRole(user) {
  const snapshot = await getDoc(doc(db, "users", user.uid));

  if (!snapshot.exists()) {
    throw new Error("Account permissions not configured.");
  }

  const data = snapshot.data();

  if (!allowedRoles.includes(data.role) || data.active !== true) {
    throw new Error("Account access denied.");
  }

  return data.role;
}

export async function loginUser(username, password) {
  const loginId = username.trim().toLowerCase();

  if (!allowedRoles.includes(loginId)) {
    throw new Error("Invalid login ID or password.");
  }

  const email = `${loginId}@vistar-recruitment.example`;

  await setPersistence(auth, browserSessionPersistence);

  const credential = await signInWithEmailAndPassword(
    auth,
    email,
    password
  );

  try {
    const role = await getUserRole(credential.user);

    return {
      user: credential.user,
      role
    };
  } catch (error) {
    await signOut(auth);
    throw error;
  }
}

export async function logoutUser() {
  await signOut(auth);
}
