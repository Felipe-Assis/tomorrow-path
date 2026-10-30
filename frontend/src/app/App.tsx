import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, useLocation } from "react-router-dom";
import AppShell from "./AppShell";
import AppRoutes from "./routes";
import QuickCapture from "../components/QuickCapture";
import WeatherRefresh from "../views/Ajustes/Clima/WeatherRefresh";

const client = new QueryClient();

function Surface() {
  const { pathname } = useLocation();
  if (pathname === "/m" || pathname.startsWith("/m/")) return <AppRoutes />;
  return <><WeatherRefresh /><AppShell><QuickCapture /><AppRoutes /></AppShell></>;
}

export default function App() {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Surface />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
