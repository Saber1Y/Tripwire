"use client";

import type { Address } from "viem";
import { useBalance, useReadContracts } from "wagmi";
import { appChain } from "./chains";
import { deployment, erc20Abi } from "./contracts";

/** Balances refresh this often; transactions sent from the dashboard also invalidate them as soon as they confirm. */
const REFRESH_MS = 4_000;

export interface WalletBalances {
  token0: bigint | undefined;
  token1: bigint | undefined;
  eth: bigint | undefined;
  loading: boolean;
  error: boolean;
}

/** The connected wallet's demo-token and gas balances on Unichain Sepolia. */
export function useWalletBalances(owner: Address | undefined): WalletBalances {
  const enabled = owner !== undefined;
  const tokens = useReadContracts({
    contracts: owner
      ? ([deployment.token0, deployment.token1] as const).map((address) => ({
          address,
          abi: erc20Abi,
          functionName: "balanceOf" as const,
          args: [owner] as const,
          chainId: appChain.id,
        }))
      : [],
    query: { enabled, refetchInterval: REFRESH_MS },
  });
  const eth = useBalance({ address: owner, chainId: appChain.id, query: { enabled, refetchInterval: REFRESH_MS } });

  return {
    token0: tokens.data?.[0]?.result,
    token1: tokens.data?.[1]?.result,
    eth: eth.data?.value,
    loading: enabled && (tokens.isPending || eth.isPending),
    error: tokens.isError || eth.isError,
  };
}
