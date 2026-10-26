import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, patchJson, request } from "./client";
import type { components } from "./types";

export type Settings = components["schemas"]["SettingsOut"];
export type SettingsChange = Omit<components["schemas"]["SettingsPatch"], "expected_revision">;
export const settingsKey = ["settings"] as const;

export function useSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: () => request<Settings>("/api/settings"), retry: false });
}

export function useSaveSettings() {
  const client = useQueryClient();
  const busy = useIsMutating({ mutationKey: settingsKey }) > 0;
  const mutation = useMutation({
    mutationKey: settingsKey,
    mutationFn: async (changes: SettingsChange) => {
      const current = client.getQueryData<Settings>(settingsKey);
      if (!current) throw new ApiError(0, "not_loaded", "Espere os ajustes carregarem.");
      return patchJson<Settings>("/api/settings", { ...changes, expected_revision: current.revision });
    },
    onSuccess: data => client.setQueryData(settingsKey, data),
    onError: () => { void client.invalidateQueries({ queryKey: settingsKey }); },
  });
  return { ...mutation, busy };
}
