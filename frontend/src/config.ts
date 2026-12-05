// Where the Spring Boot backend runs. Set VITE_API_URL when building for production
// (e.g. https://crochet-backend.onrender.com); it is read at build time, not at runtime.
const backend = (import.meta.env.VITE_API_URL || 'http://localhost:8080').trim().replace(/\/+$/, '')

export const API_BASE = `${backend}/api`
