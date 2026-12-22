/**
 * Firebase is only needed once the user actually interacts with auth, so the
 * SDK is pulled in with dynamic imports instead of at module scope. That keeps
 * roughly 120 kB of JS out of the root chunk that every landing-page visitor
 * downloads. The returned promise is cached, so the SDK initialises once no
 * matter how many callers ask for it.
 */

let firebasePromise = null;

/** Firebase logs internal assertions and empty auth errors on every reload. */
function silenceFirebaseNoise() {
  if (typeof window === "undefined" || window.__firebaseNoiseMuted) return;
  window.__firebaseNoiseMuted = true;

  const originalConsoleError = console.error;

  console.error = (...args) => {
    const message = args?.[0];
    const obj = args?.[1];

    const isFirebaseInternalError =
      typeof message === "string" &&
      message.includes("INTERNAL ASSERTION FAILED");

    const isEmptyAuthError =
      typeof message === "string" &&
      message.includes("Auth error:") &&
      (obj === undefined ||
        (typeof obj === "object" && Object.keys(obj).length === 0));

    if (isFirebaseInternalError || isEmptyAuthError) return;

    originalConsoleError(...args);
  };
}

async function loadFirebase() {
  const [{ initializeApp }, authModule] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);

  silenceFirebaseNoise();

  const app = initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });

  const auth = authModule.getAuth(app);

  // Keep the session across reloads; fall back to the default on failure.
  await authModule
    .setPersistence(auth, authModule.browserLocalPersistence)
    .catch(() => {});

  return { auth, ...authModule };
}

/** Resolve to the initialised auth instance plus the firebase/auth exports. */
export function getFirebase() {
  if (!firebasePromise) firebasePromise = loadFirebase();
  return firebasePromise;
}
