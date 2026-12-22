import { queryOptions, useQuery } from "@tanstack/react-query";
import { postJson, putJson, request } from "../../../api/client";
import type { components } from "../../../api/types";

export type Weather = components["schemas"]["WeatherOut"];
export const weatherKey = ["weather"] as const;
export const refreshKey = ["weather-refresh"] as const;
// O backend considera fresco o cache com exatamente 60 min.
const interval = 60 * 60 * 1000 + 1000;
export const refreshOptions = queryOptions({
  queryKey: refreshKey,
  queryFn: () => postJson<Weather>("/api/weather/refresh"),
  // Depende da internet: uma busca offline voltaria com o cache velho e adiaria a próxima em 1 h.
  networkMode: "online",
  staleTime: interval,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export function useWeather() {
  return useQuery({ queryKey: weatherKey, queryFn: () => request<Weather>("/api/weather"), retry: false });
}

export function saveWeather(enabled: boolean) {
  return putJson<Weather>("/api/weather/settings", { enabled });
}

export { interval as weatherRefreshInterval };
