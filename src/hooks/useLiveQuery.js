import { useState, useEffect, useRef } from 'react';
import { subscribeToDbChanges } from '../services/cloudDb';
import { isSupabaseConfigured } from '../services/supabaseClient';

export function useLiveQuery(querier, deps = []) {
  const [data, setData] = useState(undefined);
  const querierRef = useRef(querier);
  querierRef.current = querier;

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setData(undefined);
      return;
    }

    let isMounted = true;

    const runQuery = async () => {
      try {
        const result = await querierRef.current();
        if (isMounted) {
          setData(result);
        }
      } catch (err) {
        console.error('Cloud liveQuery error:', err);
      }
    };

    runQuery();
    const unsubscribe = subscribeToDbChanges(runQuery);

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, deps);

  return data;
}
