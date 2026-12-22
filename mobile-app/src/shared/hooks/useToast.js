import { useCallback, useEffect, useRef, useState } from 'react';

export function useToast(durationMs = 2800) {
  const [message, setMessage] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showToast = useCallback(
    (nextMessage) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setMessage(nextMessage);
      timerRef.current = setTimeout(() => {
        setMessage('');
      }, durationMs);
    },
    [durationMs],
  );

  const clearToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setMessage('');
  }, []);

  return { toast: message, showToast, clearToast };
}
