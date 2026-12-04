export function extractErrorMessage(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { detail?: string; message?: string } };
      message?: string;
    };
    if (maybeAxios.response?.data?.detail) return maybeAxios.response.data.detail;
    if (maybeAxios.response?.data?.message) return maybeAxios.response.data.message;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}

export function formatIntentLabel(intent?: string | null): string {
  if (!intent) return 'General Query';
  return intent
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
