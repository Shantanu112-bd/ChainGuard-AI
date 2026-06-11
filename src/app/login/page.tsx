import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginClient } from "./client";

export default async function LoginPage() {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <div className="flex justify-center items-center space-x-2 font-bold text-3xl text-primary mb-4">
            <span className="text-emerald-500">🛡️</span>
            <span>ChainGuard AI</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="text-sm text-muted-foreground">Sign in to your account to continue</p>
        </div>
        
        <div className="p-6 rounded-lg border border-border/50 bg-card">
          <LoginClient />
        </div>
      </div>
    </div>
  );
}
