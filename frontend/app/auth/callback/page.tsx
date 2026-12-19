"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { finishOAuth } from "../../lib/apis";

function CallbackHandler() {
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState("Completing OAuth handshake...");

  useEffect(() => {
    const code = params.get("code");
    const provider = (params.get("provider") || "github") as "google" | "github";
    if (!code) {
      setStatus("Missing authorization code.");
      return;
    }
    const redirectUri = `${window.location.origin}/auth/callback?provider=${provider}`;
    finishOAuth(provider, code, redirectUri)
      .then(() => router.replace("/chat"))
      .catch((err) =>
        setStatus(err instanceof Error ? err.message : "OAuth failed"),
      );
  }, [params, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-void text-chrome font-sans text-sm">
      <div className="glass-panel rounded-2xl p-6 border border-holo/40">
        {status}
      </div>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-void text-chrome font-sans text-sm">
          Authenticating...
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
