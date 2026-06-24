function mergeStringFields(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): Record<string, unknown> {
  const merged = { ...incoming };
  for (const [key, oldVal] of Object.entries(existing)) {
    if (typeof oldVal !== 'string' || oldVal === '') continue;
    const newVal = merged[key];
    if (newVal === undefined || newVal === null || (typeof newVal === 'string' && newVal === '')) {
      merged[key] = oldVal;
    }
  }
  return merged;
}

export { mergeStringFields };
