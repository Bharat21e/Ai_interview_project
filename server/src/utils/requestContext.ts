import { AsyncLocalStorage } from 'node:async_hooks';

// Lets deep code (e.g. AI usage logging) know which user triggered the request without passing userId everywhere.
export const requestContext = new AsyncLocalStorage<{ userId?: string }>();
