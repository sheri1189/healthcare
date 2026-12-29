import { useEffect, useReducer, useRef } from 'react';

import { getSupabase } from '@/lib/supabase';

import { useQueueToday } from './api';
import { liveTokenReducer, type LiveTokenState, type QueueToday } from './schema';

const initial: LiveTokenState = { currentNumber: null, waiting: [], lastEventAt: null };

export function useLiveQueue(clinicId: string | undefined) {
  const query = useQueueToday(clinicId, true);
  const [live, dispatch] = useReducer(liveTokenReducer, initial);
  const refetch = useRef(query.refetch);
  useEffect(() => {
    refetch.current = query.refetch;
  });

  useEffect(() => {
    if (query.data) {
      dispatch({
        type: 'snapshot',
        currentNumber: query.data.current_number ?? null,
        waiting: query.data.waiting,
        at: Date.now(),
      });
    }
  }, [query.data]);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !clinicId) return;
    const channel = supabase
      .channel(`clinic-${clinicId}-queue`)
      .on('broadcast', { event: 'token_update' }, ({ payload }) => {
        const data = payload as { current_number?: number | null; waiting?: number[] };
        dispatch({
          type: 'broadcast',
          currentNumber: data.current_number ?? null,
          waiting: data.waiting,
          at: Date.now(),
        });
        void refetch.current();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [clinicId]);

  const today: QueueToday | undefined = query.data
    ? {
        ...query.data,
        current_number: live.currentNumber ?? query.data.current_number,
        waiting: live.waiting.length > 0 ? live.waiting : query.data.waiting,
      }
    : undefined;

  return { ...query, today };
}
