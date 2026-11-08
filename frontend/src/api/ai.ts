// IA remota para entender planilha (ADR-13, WP A-1). Tipos do types.ts gerado de app/models/ai.py.
// A chave nunca passa por aqui depois do PUT: não vai para cache, estado global nem armazenamento.
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, patchJson, postJson, putJson, request } from "./client";
import type { components } from "./types";

type S = components["schemas"];
export type AISettings = S["AISettingsOut"];
export type AISettingsPatch = S["AISettingsPatch"];
export type KeySaved = S["KeySaved"];
export type KeyImported = S["KeyImported"];
export type FileKind = S["ImportSample"]["file_kind"];
export type Delimiter = NonNullable<S["ImportSample"]["delimiter"]> | null;
export type Encoding = NonNullable<S["ImportSample"]["encoding"]> | null;
/** A tela manda sempre todos os campos, inclusive os que têm padrão no servidor. */
export type ImportSample = Required<S["ImportSample"]>;
export type MappingPreview = S["MappingPreview"];
export type MappingSuggestion = S["MappingSuggestion"];
export type AIRequest = S["AIRequestOut"];
export type AIRequestPage = S["AIRequestPage"];

export const aiSettingsKey = ["ai-settings"] as const;
export const aiRequestsKey = ["ai-requests"] as const;

export function useAISettings() {
  // Sem retry: 404 (versão sem A-1) e 403 (celular) são respostas definitivas para a tela.
  return useQuery({ queryKey: aiSettingsKey, queryFn: () => request<AISettings>("/api/settings/ai"), retry: false });
}

export function useAIRequests(limit: number, offset: number, enabled = true) {
  return useQuery({
    queryKey: [...aiRequestsKey, limit, offset], enabled, retry: false, placeholderData: keepPreviousData,
    queryFn: () => request<AIRequestPage>(`/api/ai/requests?${new URLSearchParams({ limit: String(limit), offset: String(offset) })}`),
  });
}

export const patchAISettings = (body: AISettingsPatch) => patchJson<AISettings>("/api/settings/ai", body);
/** A chave vai direto do campo para o cofre; quem chama limpa o campo em sucesso e em erro. */
export const putAIKey = (key: string) => putJson<KeySaved>("/api/settings/ai/key", { key });
export const deleteAIKey = () => del<KeySaved>("/api/settings/ai/key");
export const importAIKeyFromEnv = () => postJson<KeyImported>("/api/settings/ai/key/import-env");
export const previewMapping = (sample: ImportSample) => postJson<MappingPreview>("/api/ai/import-mapping/preview", sample);
export const sendMapping = (sample: ImportSample, payloadSha256: string) =>
  postJson<MappingSuggestion>("/api/ai/import-mapping/send", { ...sample, payload_sha256: payloadSha256 });

export function useRefreshAI() {
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries({ queryKey: aiSettingsKey }), client.invalidateQueries({ queryKey: aiRequestsKey })]);
}
