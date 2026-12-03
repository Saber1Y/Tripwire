"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { WagmiProvider, useConfig } from "wagmi";
import { reconnect } from "wagmi/actions";
import { WalletPickerProvider } from "@/components/WalletPickerProvider";
import { wagmiConfig } from "@/lib/chains";

/**
 * Restores the previous wallet session on load. wagmi's built-in version checks every connector in turn, and the
 * WalletConnect check first opens a connection to its relay; on a slow or blocked network that never settles and the
 * app sits in "connecting". WalletConnect is therefore only re-checked when it was the wallet used last time.
 */
function Reconnect() {
  const config = useConfig();
  useEffect(() => {
    void (async () => {
      let recent: string | null | undefined;
      try {
        recent = await config.storage?.getItem("recentConnectorId");
      } catch {
        recent = null;
      }
      const connectors = config.connectors.filter((c) => c.id !== "walletConnect" || recent === "walletConnect");
      await reconnect(config, { connectors });
    })();
  }, [config]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }),
  );
  return (
    <WagmiProvider config={wagmiConfig} reconnectOnMount={false}>
      <Reconnect />
      <QueryClientProvider client={queryClient}>
        <WalletPickerProvider>{children}</WalletPickerProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
