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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed: ${res.status}`;
    try {
      const body = await res.json();
      msg = body.detail ?? msg;
    } catch {}
    throw new Error(msg);
  }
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
  listFonts: (license?: string) =>
    request<FontItem[]>(`/fonts${license && license !== "ALL" ? `?license=${license}` : ""}`),
  listLicenses: () => request<LicenseDetail[]>("/fonts/licenses"),
  searchFonts: (q: string) => request<FontItem[]>(`/fonts/search?q=${encodeURIComponent(q)}`),
};
