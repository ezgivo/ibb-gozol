// EXPO_PUBLIC_* values are inlined into the bundle and public: never put a key here.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
