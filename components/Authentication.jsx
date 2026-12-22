"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { useAuthContext } from "@/app/providers";
import { withErrorHandling } from "@/lib/error-handler";

export default function Authentication({ children }) {
  const [error, setError] = useState(null);
  const router = useRouter();
  const { signIn, signingIn } = useAuthContext();

  const handleSignIn = withErrorHandling(async () => {
    setError(null);

    try {
      await signIn();
      // Navigate to dashboard after successful sign-in
      router.push("/dashboard");
    } catch (error) {
      setError(error.message);
    }
  });

  return (
    <div className="relative">
      {React.cloneElement(children, {
        onClick: handleSignIn,
        disabled: signingIn,
        children: signingIn ? (
          <>
            <LoadingSpinner size="sm" />
            <span>Signing in</span>
          </>
        ) : (
          children.props.children
        ),
      })}

      {error && (
        <div
          role="alert"
          className="pop-in absolute top-full left-0 right-0 mt-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}
    </div>
  );
}
