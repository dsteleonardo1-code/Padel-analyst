"use client";

import { useEffect, useState } from "react";
import { ACCOUNT_EVENT, loadAccount, type Account } from "@/lib/account";

export function useAccount(): { account: Account | null; ready: boolean } {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setAccount(loadAccount());
    read();
    setReady(true);
    window.addEventListener(ACCOUNT_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(ACCOUNT_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);

  return { account, ready };
}
