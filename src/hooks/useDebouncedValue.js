import { useState, useEffect } from "react";

/**
 * Returns a debounced copy of `value` after `delay` ms.
 * Prevents spamming backend search APIs on every keystroke.
 */
export default function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
