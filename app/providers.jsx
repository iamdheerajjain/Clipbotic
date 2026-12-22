"use client";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useEffect,
} from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { authService } from "@/lib/auth-service";
import {
  endSession,
  setAuthTokenProvider,
  syncSession,
} from "@/lib/api-client";
import { ToastProvider } from "@/components/ui/toast";
const AuthContext = createContext();

// The API layer asks the auth service for a token instead of the other way round,
// so no component has to remember to pass credentials along.
setAuthTokenProvider((forceRefresh) => authService.getIdToken(forceRefresh));

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let unsubscribe;
    // The session exchange is fire-and-forget; a slow Google call must not block
    // the first paint, and every request also carries the bearer token.
    let pending = false;

    const exchange = (signedIn) => {
      if (pending) return;
      pending = true;
      Promise.resolve(signedIn ? syncSession() : endSession()).finally(() => {
        pending = false;
      });
    };

    const initializeAuth = async () => {
      try {
        // Initialize auth service
        await authService.initialize();

        // Set initial user
        setUser(authService.getCurrentUser());
        setLoading(false);

        // Listen for auth state changes
        unsubscribe = authService.onAuthStateChanged((user) => {
          setUser(user);
          setLoading(false);
          setSigningIn(false); // Reset signing in state when auth state changes
          exchange(!!user);
        });
      } catch (error) {
        setLoading(false);
        setSigningIn(false);
      }
    };

    initializeAuth();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      authService.cleanup();
    };
  }, []);

  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    try {
      await authService.signInWithGoogle();
    } catch (error) {
      setSigningIn(false);
      throw error;
    }
  }, []);

  const handleSignOut = useCallback(() => authService.signOut(), []);
  const getIdToken = useCallback(
    (forceRefresh = false) => authService.getIdToken(forceRefresh),
    [],
  );
  const isAuthenticated = useCallback(() => authService.isAuthenticated(), []);
  const hasPermission = useCallback(
    (permission) => authService.hasPermission(permission),
    [],
  );

  // A fresh object here re-renders every consumer of useAuthContext, which
  // includes the whole sidebar and header, on every provider state change.
  const value = useMemo(
    () => ({
      user,
      loading,
      signingIn,
      signIn: handleSignIn,
      signOut: handleSignOut,
      isAuthenticated,
      hasPermission,
      getIdToken,
    }),
    [
      user,
      loading,
      signingIn,
      handleSignIn,
      handleSignOut,
      isAuthenticated,
      hasPermission,
      getIdToken,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function Providers({ children }) {
  return (
    <AuthProvider>
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
        disableTransitionOnChange
      >
        <ToastProvider>{children}</ToastProvider>
      </NextThemesProvider>
    </AuthProvider>
  );
}

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthContext must be used within an AuthProvider");
  }
  return context;
};

export { AuthContext };
