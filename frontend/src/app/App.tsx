import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import AppShell from "./AppShell";
import AppRoutes from "./routes";
import QuickCapture from "../components/QuickCapture";
import WeatherRefresh from "../views/Ajustes/Clima/WeatherRefresh";

const client = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={client}>
      <WeatherRefresh />
      <BrowserRouter>
        <AppShell>
          <QuickCapture />
          <AppRoutes />
        </AppShell>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
