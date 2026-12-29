import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { safeMessage } from './errors';

type Result<T> = { data: T | null; error: string | null; loading: boolean; reload: () => Promise<void> };

/**
 * Loads data for a screen and keeps loading / error / retry in one place, so each screen doesn't
 * re-write the same useState trio. `fetcher` returns Supabase's { data, error }.
 *
 *   const { data, error, loading, reload } = useQuery(() => supabase.rpc('my_follow_ups'), []);
 *
 * Options: refresh when the screen comes back into view (default true) and/or poll every N ms.
 */
export function useQuery<T>(
  fetcher: () => PromiseLike<{ data: T | null; error: { code?: string; message?: string } | null }>,
  deps: unknown[],
  opts: { onFocus?: boolean; pollMs?: number; fallback?: string } = {},
): Result<T> {
  const { onFocus = true, pollMs, fallback = 'Could not load. Check your network and try again.' } = opts;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    const { data: d, error: e } = await fetcher();
    if (!alive.current) return;
    setLoading(false);
    if (e) return setError(safeMessage(e, fallback));
    setError(null);
    setData(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    alive.current = true;
    if (!onFocus) reload();
    return () => {
      alive.current = false;
    };
  }, [reload, onFocus]);

  useFocusEffect(
    useCallback(() => {
      if (onFocus) reload();
      if (!pollMs) return;
      const t = setInterval(reload, pollMs);
      return () => clearInterval(t);
    }, [reload, onFocus, pollMs]),
  );

  return { data, error, loading, reload };
}
