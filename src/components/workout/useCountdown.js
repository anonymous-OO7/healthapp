// src/components/workout/useCountdown.js
//
// 1-second countdown with tick / finish callbacks.
// Pass a negative `initialSeconds` to disable it completely.

import { useCallback, useEffect, useRef, useState } from 'react';

export const useCountdown = (
  initialSeconds,
  { running = true, onTick, onFinish } = {},
) => {
  const [remaining, setRemaining] = useState(initialSeconds);
  const tickRef = useRef(onTick);
  const finishRef = useRef(onFinish);
  const finishedRef = useRef(false);
  const firstRunRef = useRef(true);

  tickRef.current = onTick;
  finishRef.current = onFinish;

  // Advance one second at a time while running
  useEffect(() => {
    if (!running || remaining <= 0) return undefined;
    const id = setTimeout(() => setRemaining(r => r - 1), 1000);
    return () => clearTimeout(id);
  }, [running, remaining]);

  // Callbacks (skip the very first render so nothing fires on mount)
  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    if (remaining < 0) return;
    tickRef.current?.(remaining);
    if (remaining === 0 && !finishedRef.current) {
      finishedRef.current = true;
      finishRef.current?.();
    }
  }, [remaining]);

  const addSeconds = useCallback(seconds => {
    finishedRef.current = false;
    setRemaining(r => Math.max(r, 0) + seconds);
  }, []);

  return { remaining, addSeconds };
};

export default useCountdown;
