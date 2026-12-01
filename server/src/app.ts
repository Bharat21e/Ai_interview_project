import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFound } from './middleware/error';
import { globalLimiter } from './middleware/rateLimit';
import routes from './routes';

const app = express();

app.set('trust proxy', 1); // needed behind Render/Vercel so rate limiting sees the real IP
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true })); // credentials: allow the auth cookie
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(globalLimiter);

app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

export default app;
