import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Role } from "./mock/data";

interface Session {
  name: string;
  email: string;
  role: Role;
  phone?: string;
  token?: string;
  userId?: string;
}

interface AuthCtx {
  session: Session | null;
  signIn: (s: Session) => void;
  signOut: () => void;
  setRole: (role: Role) => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const KEY = "tts.session";

export function getStoredSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.token === "string" && parsed.token.trim().length > 0) {
      return parsed as Session;
    }
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => getStoredSession());
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    try {
      localStorage.removeItem("tts.theme");
      const parsed = getStoredSession();
      setSession(parsed);
      if (parsed?.token) {
        localStorage.setItem("adminToken", parsed.token);
        localStorage.setItem("token", parsed.token);
      } else {
        localStorage.removeItem(KEY);
        localStorage.removeItem("adminToken");
        localStorage.removeItem("token");
      }
    } catch {}
  }, []);
  const signIn = (s: Session) => {
    localStorage.setItem(KEY, JSON.stringify(s));
    if (s.token) {
      localStorage.setItem("adminToken", s.token);
      localStorage.setItem("token", s.token);
    }
    setSession(s);
  };
  const signOut = () => {
    localStorage.removeItem(KEY);
    localStorage.removeItem("adminToken");
    localStorage.removeItem("token");
    setSession(null);
  };
  const setRole = (role: Role) => {
    if (!session) return;
    const next = { ...session, role };
    localStorage.setItem(KEY, JSON.stringify(next));
    setSession(next);
  };
  return <Ctx.Provider value={{ session, signIn, signOut, setRole }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside provider");
  return c;
}