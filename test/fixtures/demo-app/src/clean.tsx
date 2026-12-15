import { useMemo } from 'react';

export function formatPrice(value: number): string {
  return useMemo(() => value.toFixed(2), [value]);
}
