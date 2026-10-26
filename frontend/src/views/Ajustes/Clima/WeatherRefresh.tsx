import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshOptions, weatherKey, weatherRefreshInterval } from "./api";

export default function WeatherRefresh() {
  const client = useQueryClient();
  const query = useQuery({
    ...refreshOptions,
    refetchInterval: current => current.state.data?.enabled === false ? false : weatherRefreshInterval,
  });
  useEffect(() => {
    if (query.data) {
      client.setQueryData(weatherKey, query.data);
      void client.invalidateQueries({ queryKey: ["settings"] });
    }
  }, [client, query.data, query.dataUpdatedAt]);
  return null;
}
