import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabaseService } from "@/lib/supabase-service";

// Cache for storing query results
const queryCache = new Map();
const cacheTimeout = 5 * 60 * 1000; // 5 minutes

// Hook for queries (similar to useQuery)
export function useSupabaseQuery(queryFn, dependencies = [], options = {}) {
  const {
    enabled = true,
    cacheTime = cacheTimeout,
    staleTime = 0,
    refetchOnWindowFocus = false,
  } = options;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastFetched, setLastFetched] = useState(null);
  // Same moment as lastFetched, kept where an event handler can read it without
  // rendering against a clock
  const lastFetchedAt = useRef(0);

  const queryKey = useMemo(() => {
    return JSON.stringify({ queryFn: queryFn.toString(), dependencies });
  }, [queryFn, dependencies]);

  const cacheKey = useMemo(() => {
    return `query_${queryKey}`;
  }, [queryKey]);

  // Call sites pass inline arrows, so the function's identity changes on every
  // render while its key does not. Holding it in a ref keeps fetchData, and with
  // it the fetching effect, stable instead of re-running on each render.
  const queryFnRef = useRef(queryFn);
  useEffect(() => {
    queryFnRef.current = queryFn;
  }, [queryFn]);

  const fetchData = useCallback(
    async (force = false) => {
      try {
        // Check cache first
        const cached = queryCache.get(cacheKey);
        const now = Date.now();

        if (!force && cached && now - cached.timestamp < cacheTime) {
          setData(cached.data);
          setLastFetched(cached.timestamp);
          lastFetchedAt.current = cached.timestamp;
          setLoading(false);
          return;
        }

        setLoading(true);
        setError(null);

        const result = await queryFnRef.current();

        // Cache the result
        queryCache.set(cacheKey, {
          data: result,
          timestamp: now,
        });

        setData(result);
        setLastFetched(now);
        lastFetchedAt.current = now;
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [cacheKey, cacheTime],
  );

  // Memoized refetch function
  const refetch = useCallback(() => {
    fetchData(true);
  }, [fetchData]);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    // Handed to a microtask rather than called in the effect body: a cache hit
    // would otherwise set state during the same commit that mounted this, and a
    // query that resolves after an unmount would land on a dead component
    Promise.resolve().then(() => {
      if (!cancelled) fetchData();
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, fetchData]);

  // Window focus refetch
  useEffect(() => {
    if (!refetchOnWindowFocus) return undefined;

    const handleFocus = () => {
      // Staleness is only ever asked at the moment of the event, so the clock
      // read lives here instead of in a value computed on every render
      const stamp = lastFetchedAt.current;
      if (staleTime > 0 && stamp && Date.now() - stamp > staleTime) {
        refetch();
      }
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refetchOnWindowFocus, staleTime, refetch]);

  // Cleanup cache on unmount
  useEffect(() => {
    const timer = setTimeout(() => {
      queryCache.delete(cacheKey);
    }, cacheTime);
    // Re-running this effect must not leave a timer that deletes a cache entry
    // the remounted query is still serving from.
    return () => clearTimeout(timer);
  }, [cacheKey, cacheTime]);

  return {
    data,
    loading,
    error,
    refetch,
    lastFetched,
  };
}

// Hook for mutations (similar to useMutation)
export function useSupabaseMutation(mutationFn, options = {}) {
  // Same reasoning as the query: the function and the callbacks come from the
  // render scope, so they are read through a ref to keep mutate stable.
  const mutationFnRef = useRef(mutationFn);
  const optionsRef = useRef(options);
  useEffect(() => {
    mutationFnRef.current = mutationFn;
    optionsRef.current = options;
  }, [mutationFn, options]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const mutate = useCallback(async (...args) => {
    const { onSuccess, onError, onSettled, optimisticUpdate } =
      optionsRef.current;
    // Tracked locally rather than read back out of state: by the time the
    // finally block runs, the state still holds the previous call's result
    let outcome = null;
    let failure = null;

    try {
      setLoading(true);
      setError(null);

      // Apply optimistic update if provided
      if (optimisticUpdate) {
        optimisticUpdate(...args);
      }

      const result = await mutationFnRef.current(...args);
      setData(result);
      outcome = result;

      if (onSuccess) {
        onSuccess(result, ...args);
      }

      return result;
    } catch (err) {
      setError(err);
      failure = err;

      if (onError) {
        onError(err, ...args);
      }

      throw err;
    } finally {
      setLoading(false);

      if (onSettled) {
        onSettled(outcome, failure, ...args);
      }
    }
  }, []);

  return { mutate, loading, error, data };
}

// Specific hooks for common operations with better caching
export function useUsers() {
  return useSupabaseQuery(() => supabaseService.getAllUsers(), [], {
    cacheTime: 10 * 60 * 1000, // 10 minutes
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useUserByEmail(email) {
  return useSupabaseQuery(
    () => supabaseService.getUserByEmail(email),
    [email],
    {
      enabled: !!email,
      cacheTime: 10 * 60 * 1000,
      staleTime: 5 * 60 * 1000,
    },
  );
}

export function useVideosByEmail(email) {
  return useSupabaseQuery(
    () => supabaseService.getVideosByEmail(email),
    [email],
    {
      enabled: !!email,
      cacheTime: 2 * 60 * 1000, // 2 minutes for videos
      staleTime: 1 * 60 * 1000, // 1 minute
    },
  );
}

export function useAllVideos() {
  return useSupabaseQuery(() => supabaseService.getAllVideos(), [], {
    cacheTime: 2 * 60 * 1000,
    staleTime: 1 * 60 * 1000,
  });
}

export function useVideoById(videoId) {
  return useSupabaseQuery(
    () => supabaseService.getVideoById(videoId),
    [videoId],
    {
      enabled: !!videoId,
      cacheTime: 5 * 60 * 1000,
      staleTime: 2 * 60 * 1000,
    },
  );
}

export function useCreateUser() {
  return useSupabaseMutation(
    supabaseService.createNewUser.bind(supabaseService),
  );
}

export function useCreateVideo() {
  return useSupabaseMutation(
    supabaseService.createVideoData.bind(supabaseService),
  );
}

export function useUpdateVideo() {
  return useSupabaseMutation(
    supabaseService.updateVideoData.bind(supabaseService),
  );
}

export function useDeleteVideo() {
  return useSupabaseMutation(
    supabaseService.deleteVideoData.bind(supabaseService),
  );
}

export function useTestDatabase() {
  return useSupabaseMutation(
    supabaseService.testDatabaseConnection.bind(supabaseService),
  );
}

export function useCreateTestVideo() {
  return useSupabaseMutation(
    supabaseService.createSimpleTestVideo.bind(supabaseService),
  );
}

// Utility function to clear cache
export function clearQueryCache(pattern = null) {
  if (pattern) {
    for (const [key] of queryCache) {
      if (key.includes(pattern)) {
        queryCache.delete(key);
      }
    }
  } else {
    queryCache.clear();
  }
}

// Utility function to get cache stats
export function getCacheStats() {
  return {
    size: queryCache.size,
    keys: Array.from(queryCache.keys()),
  };
}
