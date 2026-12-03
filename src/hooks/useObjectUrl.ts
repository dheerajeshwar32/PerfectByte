import { useEffect, useState, useRef, useCallback } from 'react';

/**
 * Imperatively manages a single Blob/Object URL with guaranteed revocation
 * on replacement, reset, and component unmount.
 */
export function useManagedObjectUrl() {
  const [url, setUrl] = useState<string>('');
  const urlRef = useRef<string>('');

  const setManagedUrl = useCallback((blob: Blob | null): string => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = '';
    }
    if (!blob) {
      setUrl('');
      return '';
    }
    const nextUrl = URL.createObjectURL(blob);
    urlRef.current = nextUrl;
    setUrl(nextUrl);
    return nextUrl;
  }, []);

  const clearManagedUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = '';
    }
    setUrl('');
  }, []);

  useEffect(() => {
    return () => {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = '';
      }
    };
  }, []);

  return { url, setManagedUrl, clearManagedUrl };
}
