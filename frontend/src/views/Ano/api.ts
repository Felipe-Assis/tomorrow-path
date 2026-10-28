// Dados do Ano (F-43; `/api/rituals/years/{year}`; chave ['ritual','year', ano], 03 §7). Só leitura.
import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { YearView } from "./model";

export const yearKey = (year: number) => ["ritual", "year", year] as const;

export function useYear(year: number) {
  return useQuery({ queryKey: yearKey(year), queryFn: () => request<YearView>(`/api/rituals/years/${year}`), retry: 1 });
}
