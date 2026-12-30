import { useEffect } from 'react';

const BASE = 'Lyceum: the open graduate seminar';

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Lyceum` : BASE;
    return () => { document.title = BASE; };
  }, [title]);
}
