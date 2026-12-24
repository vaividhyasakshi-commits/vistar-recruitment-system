import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../config/firebase";
import { getUserRole, loginUser } from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let revision = 0;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const current = ++revision;

      try {
        if (!user) {
          setSession(null);
          return;
        }

        const role = await getUserRole(user);

        if (current === revision) {
          setSession({ user, role });
        }
      } catch {
        if (current === revision) {
          setSession(null);
          await signOut(auth);
        }
      } finally {
        if (current === revision) {
          setLoading(false);
        }
      }
    });

    return () => {
      revision++;
      unsubscribe();
    };
  }, []);

  async function login(username, password) {
    const result = await loginUser(username, password);
    setSession(result);
    return result;
  }

  async function logout() {
    await signOut(auth);
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
