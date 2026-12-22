import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router-dom";
import AppShell from "./AppShell";
import { createQueryClient } from "./queryClient";
import AppRoutes from "./routes";
import QuickCapture from "../components/QuickCapture";
import WeatherRefresh from "../views/Ajustes/Clima/WeatherRefresh";

const client = createQueryClient();

function Surface() {
  const { pathname } = useLocation();
  if (pathname === "/m" || pathname.startsWith("/m/")) return <AppRoutes />;
  return <><WeatherRefresh /><AppShell><QuickCapture /><AppRoutes /></AppShell></>;
}

const router = createBrowserRouter([{ path: "*", element: <Surface /> }]);

export default function App() {
  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
