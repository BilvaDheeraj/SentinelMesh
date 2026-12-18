import Cookies from "js-cookie";
import { z } from "zod";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function getAccessToken(): string | undefined {
  return Cookies.get("access_token");
}

export function setTokens(access: string, refresh: string): void {
  const isHttps =
    typeof window !== "undefined" && window.location.protocol === "https:";
  const opts = {
    sameSite: "strict" as const,
    secure: isHttps,
  };
  Cookies.set("access_token", access, opts);
  Cookies.set("refresh_token", refresh, opts);
}

export function clearTokens(): void {
  Cookies.remove("access_token");
  Cookies.remove("refresh_token");
}

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface ApiError {
  detail: string;
  trace_id?: string;
  path?: string;
  code?: string;
}

export class ApiException extends Error {
  status: number;
  body: ApiError;

  constructor(status: number, body: ApiError) {
    super(body.detail);
    this.status = status;
    this.body = body;
    this.name = "ApiException";
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.ok) return res.json() as Promise<T>;
  let body: ApiError;
  try {
    body = await res.json();
  } catch {
    body = { detail: res.statusText };
  }
  throw new ApiException(res.status, body);
}

const RegisterSchema = z.object({
  email: z.string().email(),
  username: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  password: z.string().min(8),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface UserPublic {
  id: string;
  email: string;
  username: string;
  is_active: boolean;
  is_verified: boolean;
}

export interface ChatSession {
  id: string;
  title?: string;
  created_at: string;
}

export interface WebCitation {
  title: string;
  url: string;
  snippet?: string;
}

export interface StreamEvent {
  event: string;
  agent?: string;
  step?: string;
  data?: Record<string, unknown> | string | null;
  status?: string;
}

export interface ConvertedDocument {
  filename: string;
  markdown: string;
  chunks: number;
  characters: number;
  mime_type?: string;
}

export interface DocumentConversionResponse {
  documents: ConvertedDocument[];
  combined_markdown: string;
}

export async function register(
  email: string,
  username: string,
  password: string,
): Promise<UserPublic> {
  const body = RegisterSchema.parse({ email, username, password });
  const res = await fetch(`${API}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handleResponse<UserPublic>(res);
}

export async function login(
  email: string,
  password: string,
): Promise<TokenResponse> {
  const body = LoginSchema.parse({ email, password });
  const res = await fetch(`${API}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const tokens = await handleResponse<TokenResponse>(res);
  setTokens(tokens.access_token, tokens.refresh_token);
  return tokens;
}

export async function refreshTokens(): Promise<TokenResponse> {
  const refreshToken = Cookies.get("refresh_token");
  if (!refreshToken) {
    throw new ApiException(401, { detail: "No refresh token" });
  }
  const res = await fetch(`${API}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const tokens = await handleResponse<TokenResponse>(res);
  setTokens(tokens.access_token, tokens.refresh_token);
  return tokens;
}

export async function getMe(): Promise<UserPublic> {
  const res = await fetch(`${API}/api/v1/auth/me`, {
    headers: { "Content-Type": "application/json", ...authHeaders() },
  });
  return handleResponse<UserPublic>(res);
}

export async function logout(): Promise<void> {
  clearTokens();
}

export async function createChat(title?: string): Promise<ChatSession> {
  const res = await fetch(`${API}/api/v1/chat/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ title }),
  });
  return handleResponse<ChatSession>(res);
}

export interface ChatMessageDTO {
  id: string;
  chat_id: string;
  role: string;
  content: string;
  timestamp: string;
}

export async function listChats(): Promise<ChatSession[]> {
  const res = await fetch(`${API}/api/v1/chat/`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

export async function getChatMessages(
  sessionId: string,
): Promise<ChatMessageDTO[]> {
  const res = await fetch(`${API}/api/v1/chat/${sessionId}/messages`, {
    headers: authHeaders(),
  });
  if (!res.ok) return [];
  return res.json();
}

export async function deleteChat(sessionId: string): Promise<void> {
  await fetch(`${API}/api/v1/chat/${sessionId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
}

export async function uploadDocuments(
  files: File[],
): Promise<DocumentConversionResponse> {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));

  const res = await fetch(`${API}/api/v1/documents/convert`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });

  return handleResponse<DocumentConversionResponse>(res);
}

/**
 * Fetch-based SSE streaming via POST /api/v1/stream/incident.
 * Avoids URL length limits for large document contexts and keeps JWT Bearer
 * tokens in Authorization headers rather than query strings.
 */
export function streamIncident(
  query: string,
  sessionId: string | null,
  documentContext: string,
  enabledAgents: string[],
  onEvent: (e: StreamEvent) => void,
  onDone: (sessionId: string) => void,
  onError: (err: Error | ApiException) => void,
  attachmentFilenames?: string[],
): () => void {
  const controller = new AbortController();

  (async () => {
    try {
      const res = await fetch(`${API}/api/v1/stream/incident`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          ...authHeaders(),
        },
        body: JSON.stringify({
          query,
          session_id: sessionId,
          document_context: documentContext.trim() || null,
          document_filenames: attachmentFilenames ?? [],
          enabled_agents: enabledAgents,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        let detail = res.statusText || "SSE connection failed";
        try {
          const errJson = await res.json();
          detail = errJson.detail || detail;
        } catch {
          // ignore
        }
        onError(new ApiException(res.status || 503, { detail }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "message";
      let dataLines: string[] = [];

      const flushEvent = () => {
        if (dataLines.length === 0) return;
        const rawData = dataLines.join("\n");
        dataLines = [];
        const evType = currentEvent || "message";
        currentEvent = "message";

        if (evType === "error_event") {
          try {
            const parsed = JSON.parse(rawData) as ApiError;
            onError(new ApiException(422, parsed));
          } catch {
            onError(new Error("Unknown stream error"));
          }
          controller.abort();
          return;
        }

        if (evType === "done") {
          try {
            onDone(JSON.parse(rawData).session_id ?? "");
          } catch {
            onDone("");
          }
          return;
        }

        try {
          const parsed = JSON.parse(rawData);
          onEvent({ ...parsed, event: evType } as StreamEvent);
        } catch {
          onEvent({ event: evType, data: rawData });
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          flushEvent();
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line === "") {
            flushEvent();
          } else if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trimStart());
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      onError(
        err instanceof ApiException
          ? err
          : new ApiException(503, {
              detail:
                "SSE stream connection failed. Verify SentinelMesh backend is running.",
            }),
      );
    }
  })();

  return () => controller.abort();
}

export async function startOAuth(
  provider: "google" | "github",
  redirectUri: string,
): Promise<string> {
  const params = new URLSearchParams({ redirect_uri: redirectUri });
  const res = await fetch(
    `${API}/api/v1/auth/oauth/${provider}/start?${params.toString()}`,
  );
  const body = await handleResponse<{ url: string }>(res);
  return body.url;
}

export async function finishOAuth(
  provider: "google" | "github",
  code: string,
  redirectUri: string,
): Promise<TokenResponse> {
  const res = await fetch(`${API}/api/v1/auth/oauth/${provider}/callback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, redirect_uri: redirectUri }),
  });
  const tokens = await handleResponse<TokenResponse>(res);
  setTokens(tokens.access_token, tokens.refresh_token);
  return tokens;
}

export async function getBackendSettings(): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/api/v1/settings/`);
  return handleResponse<Record<string, unknown>>(res);
}

export async function updateRuntimeLLM(payload: {
  provider: string;
  api_key: string;
  base_url: string;
  model_name: string;
  temperature: number;
  max_retries: number;
}): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API}/api/v1/settings/llm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function updateRuntimeGitHub(payload: {
  github_token: string;
  github_repo: string;
  github_use_oauth?: boolean;
}): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API}/api/v1/settings/github`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function updateRuntimeTerraform(payload: {
  terraform_token: string;
  terraform_workspace: string;
}): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API}/api/v1/settings/terraform`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function getUserPreferences(): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/api/v1/settings/preferences`, {
    headers: authHeaders(),
  });
  return handleResponse(res);
}

export async function saveUserPreferences(payload: {
  llm: Record<string, unknown>;
  github: Record<string, unknown>;
  terraform: Record<string, unknown>;
  hindsight?: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/api/v1/settings/preferences`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export interface HindsightMemoryItem {
  type: string;
  text: string;
  context?: string | null;
  timestamp?: string | null;
}

export interface HindsightStatusResponse {
  enabled: boolean;
  connected: boolean;
  base_url: string;
  bank_id: string;
  api_key_set: boolean;
  sdk_available: boolean;
  message: string;
}

export async function updateRuntimeHindsight(payload: {
  enabled: boolean;
  base_url: string;
  api_key: string;
  bank_id: string;
  recall_budget: string;
}): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API}/api/v1/settings/hindsight`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function getHindsightStatus(): Promise<HindsightStatusResponse> {
  const res = await fetch(`${API}/api/v1/memory/status`);
  return handleResponse<HindsightStatusResponse>(res);
}

export async function recallHindsight(
  query: string,
  bankId?: string,
): Promise<{ bank_id: string; query: string; results: HindsightMemoryItem[] }> {
  const res = await fetch(`${API}/api/v1/memory/recall`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, bank_id: bankId }),
  });
  return handleResponse(res);
}

export async function reflectHindsight(
  query: string,
  bankId?: string,
): Promise<{ bank_id: string; query: string; reflection: string }> {
  const res = await fetch(`${API}/api/v1/memory/reflect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, bank_id: bankId }),
  });
  return handleResponse(res);
}

export async function retainHindsight(
  content: string,
  tags: string[] = [],
  bankId?: string,
): Promise<{ status: string; bank_id: string; detail: string }> {
  const res = await fetch(`${API}/api/v1/memory/retain`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, tags, bank_id: bankId }),
  });
  return handleResponse(res);
}
