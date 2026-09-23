// Auth context — Emergent Google Sign-in for the FreeType editor.
// On sign-in, all subsequent API calls attach an Authorization bearer
// token stored via secureSet (or localStorage on web via the same
// helper). AuthState is one of "loading" (checking existing session),
// "authenticated" (has user) or "unauthenticated" (null).

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";

import { authApi, setBearerToken } from "@/src/lib/api";
import { storage } from "@/src/utils/storage";

// Complete auth sessions triggered via WebBrowser on iOS/Android.
WebBrowser.maybeCompleteAuthSession();

const SESSION_TOKEN_KEY = "auth.session_token";

export type AuthUser = {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function extractSessionId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/[?#&]session_id=([^&#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const consumedSessionIds = useRef<Set<string>>(new Set());

  const consumeSessionId = useCallback(async (sid: string) => {
    if (consumedSessionIds.current.has(sid)) return;
    consumedSessionIds.current.add(sid);
    try {
      const res = await authApi.exchangeSession(sid);
      await storage.secureSet(SESSION_TOKEN_KEY, res.session_token);
      setBearerToken(res.session_token);
      setUser(res.user);
      // Web: strip the session_id from the URL.
      if (Platform.OS === "web" && typeof window !== "undefined") {
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete("session_id");
          const cleanHash = url.hash.replace(/([?#&])session_id=[^&#]*/g, "$1").replace(/[#&?]$/, "");
          window.history.replaceState(
            window.history.state,
            "",
            `${url.pathname}${url.search}${cleanHash}`,
          );
        } catch {}
      }
    } catch (e) {
      console.warn("[auth] exchange failed", e);
    }
  }, []);

  // On mount: check existing session_token; process any pending session_id.
  useEffect(() => {
    let unsub: (() => void) | null = null;

    (async () => {
      try {
        // 0. Web: check URL for a session_id first (race-free).
        if (Platform.OS === "web" && typeof window !== "undefined") {
          const sid =
            extractSessionId(window.location.hash) ?? extractSessionId(window.location.search);
          if (sid) {
            await consumeSessionId(sid);
            setLoading(false);
            return;
          }
        } else {
          // Mobile: check initial deep link.
          const initial = await Linking.getInitialURL();
          const sid = extractSessionId(initial);
          if (sid) {
            await consumeSessionId(sid);
            setLoading(false);
            return;
          }
        }

        // 1. Try existing token.
        const token = await storage.secureGet<string>(SESSION_TOKEN_KEY, "");
        if (token) {
          setBearerToken(token);
          try {
            const me = await authApi.me();
            setUser(me);
          } catch {
            // 401 or network — clear.
            await storage.secureRemove(SESSION_TOKEN_KEY);
            setBearerToken(null);
            setUser(null);
          }
        }
      } finally {
        setLoading(false);
      }
    })();

    // Mobile: hot deep link listener.
    if (Platform.OS !== "web") {
      const sub = Linking.addEventListener("url", async ({ url }) => {
        const sid = extractSessionId(url);
        if (sid) await consumeSessionId(sid);
      });
      unsub = () => sub.remove();
    }

    return () => {
      if (unsub) unsub();
    };
  }, [consumeSessionId]);

  const signIn = useCallback(async () => {
    const redirectUrl =
      Platform.OS === "web" && typeof window !== "undefined"
        ? window.location.origin + "/"
        : Linking.createURL("");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.href = authUrl;
      return;
    }
    try {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      let url: string | null | undefined =
        result.type === "success" ? result.url : (result as any).url;
      let sid = extractSessionId(url);
      if (!sid) {
        // Fall back to initial URL — Android often drops the URL from
        // openAuthSessionAsync but delivers it via deep-link.
        const initial = await Linking.getInitialURL();
        sid = extractSessionId(initial);
      }
      if (sid) await consumeSessionId(sid);
    } catch (e) {
      console.warn("[auth] signIn error", e);
    }
  }, [consumeSessionId]);

  const signOut = useCallback(async () => {
    await storage.secureRemove(SESSION_TOKEN_KEY);
    setBearerToken(null);
    setUser(null);
    try {
      await authApi.logout();
    } catch {}
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, signIn, signOut }),
    [user, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
