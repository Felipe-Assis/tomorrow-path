import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";

export type Band = components["schemas"]["BandOut"];
export const bandKey = ["band"] as const;

export function useBand() {
  return useQuery({ queryKey: bandKey, queryFn: () => request<Band>("/api/time/band"), retry: false });
}

// Toda mudança na pulseira também muda o estado da fonte e as noites.
export function useBandMutation<T>(fn: (input: T) => Promise<Band>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: data => {
      client.setQueryData(bandKey, data);
      void client.invalidateQueries({ queryKey: ["settings"] });
      void client.invalidateQueries({ queryKey: ["sleep-today"] });
      // A leitura e o desfazer mexem nas noites e nas marcas automáticas dos hábitos.
      void client.invalidateQueries({ queryKey: ["sleep"] });
      void client.invalidateQueries({ queryKey: ["time", "habits"] });
    },
  });
}

export const saveBand = (body: { folder: string | null; device_id: number | null; daily_metrics_enabled?: boolean }) => putJson<Band>("/api/time/band", body);
export const readBand = () => postJson<Band>("/api/time/band/read");
export const undoBatch = (id: number) => postJson<Band>(`/api/time/band/batches/${id}/undo`);
