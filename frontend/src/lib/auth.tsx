// Auth — retired in the Sep 2026 offline-first cleanup.
//
// MEE is device-local only. Nothing on the write path phones home,
// no Google Sign-in, no user_id scoping. This shim stays in place so
// any lingering `import { useAuth }` or `<AuthProvider>` from an
// external branch keeps compiling; both simply pass through with
// null user state.

import React from "react";

export type AuthUser = null;

export type AuthContextValue = {
  user: null;
  loading: false;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const NOOP_AUTH: AuthContextValue = {
  user: null,
  loading: false,
  signIn: async () => {},
  signOut: async () => {},
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useAuth(): AuthContextValue {
  return NOOP_AUTH;
}
