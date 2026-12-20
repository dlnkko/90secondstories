import { AsyncLocalStorage } from "node:async_hooks";

export type VideoProvider = "kie" | "revana";

export type VideoAccount = {
  provider: VideoProvider;
  apiKey: string;
};

const store = new AsyncLocalStorage<VideoAccount>();

export function withVideoAccount<T>(account: VideoAccount, run: () => Promise<T>) {
  return store.run(account, run);
}

// Every story runs on the studio's own account, unless a caller sets another one.
export function currentVideoAccount(): VideoAccount | undefined {
  const apiKey = (process.env.VIDEO_API_KEY || "").trim();
  return store.getStore() ?? (apiKey ? { provider: process.env.VIDEO_PROVIDER === "kie" ? "kie" : "revana", apiKey } : undefined);
}

export function videoProvider(): VideoProvider {
  return currentVideoAccount()?.provider === "revana" ? "revana" : "kie";
}

export function isRevanaContentUrl(value?: string) {
  return Boolean(value && /api\.revana\.si\/v1\/generations\//i.test(value));
}

export function revanaDownloadHeaders(remoteUrl: string) {
  if (!isRevanaContentUrl(remoteUrl)) return undefined;
  const account = currentVideoAccount();
  if (account?.provider !== "revana" || !account.apiKey) return undefined;
  return { Authorization: `Bearer ${account.apiKey}` };
}
