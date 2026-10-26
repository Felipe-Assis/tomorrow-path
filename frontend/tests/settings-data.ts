import type { Settings } from "../src/api/settings";

export const settings: Settings = {
  reserve_goal_id: null,
  reading_reader_id: 1, revision: 1, money_forecasts: [], theme: "light",
  keyboard_shortcuts: true, sidebar_state: "full", sidebar_side: "left", reserve_target_cents: null,
  integrations: ["b3", "inter", "google", "okx", "quotes", "band", "mcp"].map(name => ({
    name, status: "desligada", last_success_at: null, last_error_code: null, detail: null, position_as_of: null,
  })),
};
