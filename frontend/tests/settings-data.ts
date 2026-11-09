import type { Settings } from "../src/api/settings";

export const settings: Settings = {
  mcp_enabled: false,
  mcp_command: "uv run tomorrowpath-mcp",
  sleep_enabled: false, sleep_window: {}, day_window: {}, short_night_min: 360,
  margin_pct: 30, sky_city: "Rio de Janeiro, RJ",
  reserve_goal_id: null,
  reminder_day_enabled: false, reminder_day_time: "22:00", reminder_week_enabled: false, reminder_week_time: "18:00",
  reminder_month_enabled: false, reminder_month_time: "09:00",
  reading_reader_id: 1, revision: 1, money_forecasts: [], theme: "light",
  keyboard_shortcuts: true, sidebar_state: "full", sidebar_side: "left", reserve_target_cents: null,
  integrations: ["b3", "inter", "google", "okx", "quotes", "band", "mcp"].map(name => ({
    name, status: "desligada", last_success_at: null, last_error_code: null, detail: null, position_as_of: null,
  })),
};
