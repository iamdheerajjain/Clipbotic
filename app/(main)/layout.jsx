"use client";
import React, { useState } from "react";
import AppSidebar from "./_components/AppSidebar";
import { useAuthContext } from "@/app/providers";
import AuthLoading from "@/components/ui/auth-loading";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/LoadingSpinner";

function DashboardLayout({ children }) {
  const { user, loading, signingIn, signIn } = useAuthContext();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [signInError, setSignInError] = useState(null);

  const handleSignIn = async () => {
    setSignInError(null);
    try {
      await signIn();
    } catch (error) {
      setSignInError(error.message || "Google sign-in did not start");
    }
  };

  if (loading || signingIn) {
    return <AuthLoading />;
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="materialize flex w-[320px] flex-col items-center gap-2 text-center">
          <h1 className="text-[20px] leading-7 font-medium tracking-[-0.01em] text-foreground">
            Sign in to open the dashboard
          </h1>
          <p className="text-sm leading-6 text-text-secondary">
            Your videos live in the account you signed up with.
          </p>
          <Button
            className="mt-4 w-full"
            onClick={handleSignIn}
            disabled={signingIn}
          >
            {signingIn ? (
              <>
                <LoadingSpinner size="sm" />
                Signing in
              </>
            ) : (
              "Sign in with Google"
            )}
          </Button>
          <Link
            href="/"
            className="press mt-1 inline-flex h-8 items-center rounded-md text-sm text-text-secondary hover:text-foreground"
          >
            Back to home
          </Link>
          {signInError ? (
            <p role="alert" className="mt-1 text-sm leading-6 text-destructive">
              {signInError}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in flex h-screen bg-background">
      <AppSidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />
      <main className="flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-[1440px] px-6 py-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export default DashboardLayout;
