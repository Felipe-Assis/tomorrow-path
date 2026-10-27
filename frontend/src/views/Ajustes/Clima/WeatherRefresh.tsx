import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshOptions, weatherKey, weatherRefreshInterval } from "./api";

export default function WeatherRefresh() {
  const client = useQueryClient();
  // A busca segue de hora em hora mesmo desligada: se outro aparelho religar o clima, esta aba
  // volta a manter o cache (follow-up da 2.9). Desligado, o backend não chama o provedor.
  const query = useQuery({ ...refreshOptions, refetchInterval: weatherRefreshInterval });
  useEffect(() => {
    if (query.data) {
      client.setQueryData(weatherKey, query.data);
      void client.invalidateQueries({ queryKey: ["settings"] });
    }
  }, [client, query.data, query.dataUpdatedAt]);
  return null;
}
