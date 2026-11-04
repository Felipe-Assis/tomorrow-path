import { describe, expect, it } from "vitest";
import { parseDateInput, parseMonthInput } from "../src/components/FormInput/parse";

describe("campos brasileiros", () => {
  it.each(["10/2026", "102026", "2026-10"])("normaliza competência %s", value => expect(parseMonthInput(value)).toBe("2026-10"));
  it.each(["24/10/2026", "24102026", "2026-10-24"])("normaliza data %s", value => expect(parseDateInput(value)).toBe("2026-10-24"));
  it.each(["24/10/2026", "2026-10-24", "00/2026", "13/2026", "10/26", "1", "000000"])("recusa competência %s sem truncar", value => expect(parseMonthInput(value)).toBeNull());
  it.each(["31/04/2026", "29/02/2025", "29/02/1900", "10/24/2026", "2026-02-30", "24/10", "00000000"])("recusa data %s", value => expect(parseDateInput(value)).toBeNull());
  it.each(["29/02/2024", "29/02/2000"])("aceita ano bissexto %s", value => expect(parseDateInput(value)).not.toBeNull());
});
