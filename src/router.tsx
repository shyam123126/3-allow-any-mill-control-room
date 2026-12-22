import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  // Several people work on the same records from different devices, so every screen re-reads its
  // data every few seconds and whenever the window is opened again.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { refetchInterval: 10_000, refetchOnWindowFocus: true, refetchOnReconnect: true },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
