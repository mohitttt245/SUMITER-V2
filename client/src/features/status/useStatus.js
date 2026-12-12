import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api.js';

const initial = { loading: true, checkedAt: null, health: null, database: null };

export function useStatus() {
  const [status, setStatus] = useState(initial);
  const current = useRef(null);
  const check = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setStatus(initial);
    const options = { signal: controller.signal };
    const [health, ready] = await Promise.allSettled([
      api.get('/health', options),
      api.get('/ready', options),
    ]);
    if (controller.signal.aborted) return;

    const reachable = health.value?.success === true && health.value.data?.status === 'ok';
    const connected =
      ready.value?.success === true &&
      ready.value.data?.ready === true &&
      ready.value.data.database === 'connected';
    const notReady = ready.reason?.status === 503 && ready.reason.code === 'NOT_READY';
    setStatus({
      loading: false,
      checkedAt: new Date(),
      health: reachable,
      database: connected ? true : notReady ? false : null,
    });
  }, []);

  useEffect(() => {
    void check();
    return () => current.current?.abort();
  }, [check]);

  return { status, check };
}
