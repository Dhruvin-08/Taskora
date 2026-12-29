import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createTaskForUser,
  deleteTaskForUser,
  getTaskByIdForUser,
  getTasksAndStatsForUser,
  syncUserAccount,
  updateTaskForUser,
  updateUserFullName,
} from './src/db/repository.ts';
import {
  createTaskSchema,
  syncProfileSchema,
  TASK_PRIORITIES,
  TASK_SORTS,
  TASK_STATUSES,
  updateProfileSchema,
  updateTaskSchema,
  uuidParamSchema,
  type TaskPriority,
  type TaskSort,
  type TaskStatus,
} from './src/shared/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

async function resolveCurrentUser(req: AuthRequest) {
  const tokenUser = req.user;
  if (!tokenUser) {
    throw new Error('Missing authenticated user context.');
  }
  const email = tokenUser.email ?? '';
  const nameFromToken = typeof tokenUser.name === 'string' ? tokenUser.name : undefined;
  return syncUserAccount({
    uid: tokenUser.uid,
    email,
    fullName: nameFromToken,
  });
}

function formatZodIssues(issues: ReadonlyArray<{ message: string }>): string {
  return issues[0]?.message ?? 'Invalid request input.';
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON payload.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = syncProfileSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodIssues(parsed.error.issues) });
        return;
      }

      const tokenUser = req.user!;
      const email = tokenUser.email ?? '';
      const tokenName = typeof tokenUser.name === 'string' ? tokenUser.name : undefined;

      const user = await syncUserAccount({
        uid: tokenUser.uid,
        email,
        fullName: parsed.data.fullName ?? tokenName,
      });

      res.json({ user });
    } catch (error) {
      console.error('POST /api/auth/sync error:', error);
      res.status(500).json({ error: 'Failed to synchronize account profile.' });
    }
  });

  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveCurrentUser(req);
      res.json({ user });
    } catch (error) {
      console.error('GET /api/me error:', error);
      res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = updateProfileSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodIssues(parsed.error.issues) });
        return;
      }

      await resolveCurrentUser(req);
      const updated = await updateUserFullName(req.user!.uid, parsed.data.fullName);
      if (!updated) {
        res.status(404).json({ error: 'User profile not found.' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      console.error('PATCH /api/me error:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  app.get('/api/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveCurrentUser(req);

      const search = typeof req.query['search'] === 'string' ? req.query['search'].slice(0, 120) : undefined;
      const rawStatus = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
      const rawPriority = typeof req.query['priority'] === 'string' ? req.query['priority'] : undefined;
      const rawSort = typeof req.query['sort'] === 'string' ? req.query['sort'] : undefined;
      const dueSoon = req.query['dueSoon'] === 'true';

      let status: TaskStatus | undefined;
      if (rawStatus && rawStatus !== 'all') {
        if (!TASK_STATUSES.includes(rawStatus as TaskStatus)) {
          res.status(400).json({ error: 'Invalid status filter.' });
          return;
        }
        status = rawStatus as TaskStatus;
      }

      let priority: TaskPriority | undefined;
      if (rawPriority && rawPriority !== 'all') {
        if (!TASK_PRIORITIES.includes(rawPriority as TaskPriority)) {
          res.status(400).json({ error: 'Invalid priority filter.' });
          return;
        }
        priority = rawPriority as TaskPriority;
      }

      let sort: TaskSort = 'newest';
      if (rawSort) {
        if (!TASK_SORTS.includes(rawSort as TaskSort)) {
          res.status(400).json({ error: 'Invalid sort parameter.' });
          return;
        }
        sort = rawSort as TaskSort;
      }

      const data = await getTasksAndStatsForUser(user.id, {
        search,
        status,
        priority,
        dueSoon,
        sort,
      });

      res.json(data);
    } catch (error) {
      console.error('GET /api/tasks error:', error);
      res.status(500).json({ error: 'Failed to load tasks.' });
    }
  });

  app.get('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const idResult = uuidParamSchema.safeParse(req.params['id']);
      if (!idResult.success) {
        res.status(400).json({ error: 'Invalid task ID format.' });
        return;
      }

      const user = await resolveCurrentUser(req);
      const task = await getTaskByIdForUser(idResult.data, user.id);
      if (!task) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      res.json({ task });
    } catch (error) {
      console.error('GET /api/tasks/:id error:', error);
      res.status(500).json({ error: 'Failed to load task.' });
    }
  });

  app.post('/api/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = createTaskSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodIssues(parsed.error.issues) });
        return;
      }

      const user = await resolveCurrentUser(req);
      const created = await createTaskForUser(user.id, parsed.data);

      res.status(201).json({ task: created });
    } catch (error) {
      console.error('POST /api/tasks error:', error);
      res.status(500).json({ error: 'Failed to create task.' });
    }
  });

  app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const idResult = uuidParamSchema.safeParse(req.params['id']);
      if (!idResult.success) {
        res.status(400).json({ error: 'Invalid task ID format.' });
        return;
      }

      const parsed = updateTaskSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodIssues(parsed.error.issues) });
        return;
      }

      const user = await resolveCurrentUser(req);
      const updated = await updateTaskForUser(idResult.data, user.id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Task not found or you do not have permission to edit it.' });
        return;
      }

      res.json({ task: updated });
    } catch (error) {
      console.error('PATCH /api/tasks/:id error:', error);
      res.status(500).json({ error: 'Failed to update task.' });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const idResult = uuidParamSchema.safeParse(req.params['id']);
      if (!idResult.success) {
        res.status(400).json({ error: 'Invalid task ID format.' });
        return;
      }

      const user = await resolveCurrentUser(req);
      const deleted = await deleteTaskForUser(idResult.data, user.id);
      if (!deleted) {
        res.status(404).json({ error: 'Task not found or you do not have permission to delete it.' });
        return;
      }

      res.json({ deletedId: deleted.id });
    } catch (error) {
      console.error('DELETE /api/tasks/:id error:', error);
      res.status(500).json({ error: 'Failed to delete task.' });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TaskFlow server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TaskFlow server:', err);
  process.exit(1);
});
