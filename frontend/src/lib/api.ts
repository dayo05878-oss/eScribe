// Thin API client for the FreeType Document Editor backend.
// Every backend route is prefixed with /api and reached through
// EXPO_PUBLIC_BACKEND_URL — never hard-code URLs.

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

if (!BASE) {
  console.warn("[api] EXPO_PUBLIC_BACKEND_URL is not set");
}

export type FontLicense = "OFL" | "APACHE" | "UBUNTU" | "MIT" | "PUBLIC";

export type FontItem = {
  family: string;
  license: FontLicense;
  license_name: string;
  category: string;
  description: string;
  ttf: string;
  min_tier: "blueprint" | "author" | "studio" | "carpet";
};

export type LicenseDetail = {
  code: FontLicense;
  name: string;
  description: string;
  url: string;
};

export type DocumentListItem = {
  id: string;
  title: string;
  updated_at: string;
  created_at: string;
  font_family: string;
  content_preview: string;
  word_count: number;
};

export type DocumentFull = {
  id: string;
  title: string;
  content_html: string;
  content_text: string;
  font_family: string;
  font_size: number;
  created_at: string;
  updated_at: string;
};

export type DocumentVersionSummary = {
  id: string;
  document_id: string;
  title: string;
  font_family: string;
  content_preview: string;
  word_count: number;
  created_at: string;
};

export type AuthUser = {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
};

// Bearer token held in module scope so every request can attach it.
// Setter is called by the auth context on sign-in / sign-out.
let bearerToken: string | null = null;

export function setBearerToken(token: string | null) {
  bearerToken = token;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string>) ?? {}),
  };
  if (bearerToken) headers["Authorization"] = `Bearer ${bearerToken}`;

  const res = await fetch(`${BASE}/api${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `Request failed: ${res.status}`;
    try {
      const body = await res.json();
      msg = body.detail ?? msg;
    } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json();
}

export const api = {
  listDocuments: () => request<DocumentListItem[]>("/documents"),
  getDocument: (id: string) => request<DocumentFull>(`/documents/${id}`),
  createDocument: (payload: Partial<DocumentFull>) =>
    request<DocumentFull>("/documents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDocument: (id: string, payload: Partial<DocumentFull>) =>
    request<DocumentFull>(`/documents/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteDocument: (id: string) =>
    request<{ success: boolean }>(`/documents/${id}`, { method: "DELETE" }),
  duplicateDocument: (id: string, title?: string) =>
    request<DocumentFull>(`/documents/${id}/duplicate`, {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  listVersions: (id: string) =>
    request<DocumentVersionSummary[]>(`/documents/${id}/versions`),
  restoreVersion: (docId: string, versionId: string) =>
    request<DocumentFull>(
      `/documents/${docId}/versions/${versionId}/restore`,
      { method: "POST" },
    ),
  listFonts: (license?: string) =>
    request<FontItem[]>(`/fonts${license && license !== "ALL" ? `?license=${license}` : ""}`),
  listLicenses: () => request<LicenseDetail[]>("/fonts/licenses"),
  searchFonts: (q: string) => request<FontItem[]>(`/fonts/search?q=${encodeURIComponent(q)}`),
  listTemplates: () =>
    request<Array<{ id: string; name: string; category: string; min_tier: string | null; icon: string; description: string; type?: string; attribution?: string; recreate_forward?: boolean; orientation?: "portrait" | "landscape"; legacy_ids?: string[] | null; slot?: number | null; pending_design?: boolean; archetype?: string | null; palette?: string | null }>>(
      "/templates",
    ),
  listTemplatesGallery: () =>
    request<Array<{ id: string; name: string; category: string; min_tier: string | null; icon: string; description: string; type?: string; attribution?: string; recreate_forward?: boolean; orientation?: "portrait" | "landscape"; legacy_ids?: string[] | null; slot?: number | null; pending_design?: boolean; archetype?: string | null; palette?: string | null }>>(
      "/templates/gallery",
    ),
  getTemplate: (id: string) =>
    request<{ id: string; name: string; category: string; min_tier: string | null; icon: string; description: string; html: string; type?: string; attribution?: string; recreate_forward?: boolean; orientation?: "portrait" | "landscape"; legacy_ids?: string[] | null; slot?: number | null; pending_design?: boolean; archetype?: string | null; palette?: string | null }>(
      `/templates/${id}`,
    ),
  listTemplatesFull: () =>
    request<Array<{ id: string; name: string; category: string; min_tier: string | null; icon: string; description: string; html: string; type?: string; attribution?: string; recreate_forward?: boolean; orientation?: "portrait" | "landscape"; legacy_ids?: string[] | null; slot?: number | null; pending_design?: boolean; archetype?: string | null; palette?: string | null }>>(
      "/templates-full",
    ),
  startTrial: (device_id: string, tier: string) =>
    request<{ tier: string; started_at: string; ends_at: string; already_used: boolean }>("/trials", {
      method: "POST",
      body: JSON.stringify({ device_id, tier }),
    }),
  getMyTrial: (device_id: string) =>
    request<{ tier: string; started_at: string; ends_at: string; already_used: boolean } | null>(
      `/trials/mine?device_id=${encodeURIComponent(device_id)}`,
    ),
};

export const authApi = {
  exchangeSession: (session_id: string) =>
    request<{ session_token: string; user: AuthUser }>("/auth/session", {
      method: "POST",
      body: JSON.stringify({ session_id }),
    }),
  me: () => request<AuthUser>("/auth/me"),
  logout: () => request<{ success: boolean }>("/auth/logout", { method: "POST" }),
};
