import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, patchJson, request } from "./client";
import { applyKeys } from "../app/theme";
import type { components } from "./types";

export type Settings = components["schemas"]["SettingsOut"];
export type SettingsChange = Omit<components["schemas"]["SettingsPatch"], "expected_revision"> & { expected_revision?: number };
export const settingsKey = ["settings"] as const;

export function useSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: () => request<Settings>("/api/settings"), retry: false });
}

export function useSaveSettings() {
  const client = useQueryClient();
  const busy = useIsMutating({ mutationKey: settingsKey }) > 0;
  const mutation = useMutation({
    mutationKey: settingsKey,
    onMutate: () => client.cancelQueries({ queryKey: settingsKey }),
    mutationFn: async (changes: SettingsChange) => {
      const current = client.getQueryData<Settings>(settingsKey);
      if (!current) throw new ApiError(0, "not_loaded", "Espere os ajustes carregarem.");
      return patchJson<Settings>("/api/settings", { ...changes, expected_revision: changes.expected_revision ?? current.revision });
    },
    onSuccess: async data => {
      // Uma atualização iniciada durante o PATCH também pode trazer o snapshot anterior.
      await client.cancelQueries({ queryKey: settingsKey });
      client.setQueryData(settingsKey, data);
      // Os atalhos leem data-keys no document. O botão de Ajustes e a casca renderizam em commits
      // separados, então o atributo muda aqui, junto com o cache, e não no efeito da casca.
      applyKeys(data.keyboard_shortcuts);
    },
    onError: () => client.invalidateQueries({ queryKey: settingsKey }),
  });
  return { ...mutation, busy };
}
