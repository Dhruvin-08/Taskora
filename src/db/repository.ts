import { and, asc, desc, eq, ilike, isNotNull, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { db } from './index.ts';
import { tasks, users, type TaskPriority, type TaskStatus } from './schema.ts';
import type { TaskSort, TaskStats } from '../shared/validation.ts';

function dbError(context: string, error: unknown): Error {
  console.error(`Database error (${context}):`, error);
  return new Error('A database error occurred. Please try again later.', { cause: error });
}

function escapeLikePattern(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

export async function syncUserAccount(params: {
  uid: string;
  email: string;
  fullName?: string;
}) {
  const safeEmail = params.email.trim().toLowerCase();
  const fallbackName = safeEmail.includes('@')
    ? safeEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'TaskFlow User';
  const providedName = params.fullName?.trim();
  const initialName = providedName || fallbackName;

  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextName = providedName ? providedName : current.fullName;
      const [updated] = await db
        .update(users)
        .set({
          email: safeEmail || current.email,
          fullName: nextName,
        })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated;
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: safeEmail,
        fullName: initialName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          ...(providedName ? { fullName: providedName } : {}),
        },
      })
      .returning();

    return inserted;
  } catch (error) {
    throw dbError('syncUserAccount', error);
  }
}

export async function updateUserFullName(uid: string, fullName: string) {
  try {
    const [updated] = await db
      .update(users)
      .set({ fullName: fullName.trim() })
      .where(eq(users.uid, uid))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw dbError('updateUserFullName', error);
  }
}

export interface TaskQueryOptions {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueSoon?: boolean;
  sort?: TaskSort;
}

export async function getTasksAndStatsForUser(userId: string, options: TaskQueryOptions = {}) {
  try {
    const conditions: SQL[] = [eq(tasks.userId, userId)];

    if (options.status) {
      conditions.push(eq(tasks.status, options.status));
    }

    if (options.priority) {
      conditions.push(eq(tasks.priority, options.priority));
    }

    if (options.dueSoon) {
      const today = new Date();
      const sevenDaysLater = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      const maxDate = sevenDaysLater.toISOString().slice(0, 10);
      conditions.push(ne(tasks.status, 'completed'));
      conditions.push(isNotNull(tasks.dueDate));
      conditions.push(lte(tasks.dueDate, maxDate));
    }

    if (options.search && options.search.trim().length > 0) {
      const escaped = `%${escapeLikePattern(options.search.trim())}%`;
      const searchCond = or(
        ilike(tasks.title, escaped),
        ilike(tasks.description, escaped),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    let orderByClause: SQL[];
    switch (options.sort) {
      case 'due_asc':
        orderByClause = [
          sql`${tasks.dueDate} IS NULL ASC`,
          asc(tasks.dueDate),
          desc(tasks.createdAt),
        ];
        break;
      case 'priority_desc':
        orderByClause = [
          sql`CASE ${tasks.priority} WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END ASC`,
          sql`${tasks.dueDate} IS NULL ASC`,
          asc(tasks.dueDate),
          desc(tasks.createdAt),
        ];
        break;
      case 'updated_desc':
        orderByClause = [desc(tasks.updatedAt), desc(tasks.createdAt)];
        break;
      case 'newest':
      default:
        orderByClause = [desc(tasks.createdAt)];
        break;
    }

    const [taskRows, statsRows] = await Promise.all([
      db
        .select()
        .from(tasks)
        .where(and(...conditions))
        .orderBy(...orderByClause),
      db
        .select({
          total: sql<number>`count(*)::int`,
          pending: sql<number>`count(*) filter (where ${tasks.status} = 'pending')::int`,
          inProgress: sql<number>`count(*) filter (where ${tasks.status} = 'in_progress')::int`,
          completed: sql<number>`count(*) filter (where ${tasks.status} = 'completed')::int`,
        })
        .from(tasks)
        .where(eq(tasks.userId, userId)),
    ]);

    const rawStats = statsRows[0];
    const stats: TaskStats = {
      total: Number(rawStats?.total ?? 0),
      pending: Number(rawStats?.pending ?? 0),
      inProgress: Number(rawStats?.inProgress ?? 0),
      completed: Number(rawStats?.completed ?? 0),
    };

    return { tasks: taskRows, stats };
  } catch (error) {
    throw dbError('getTasksAndStatsForUser', error);
  }
}

export async function getTaskByIdForUser(taskId: string, userId: string) {
  try {
    const [row] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .limit(1);
    return row ?? null;
  } catch (error) {
    throw dbError('getTaskByIdForUser', error);
  }
}

export async function createTaskForUser(
  userId: string,
  input: {
    title: string;
    description: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string | null | undefined;
  },
) {
  try {
    const [created] = await db
      .insert(tasks)
      .values({
        userId,
        title: input.title.trim(),
        description: input.description.trim(),
        priority: input.priority,
        status: input.status,
        dueDate: input.dueDate ?? null,
      })
      .returning();
    return created;
  } catch (error) {
    throw dbError('createTaskForUser', error);
  }
}

export async function updateTaskForUser(
  taskId: string,
  userId: string,
  patch: {
    title?: string;
    description?: string;
    priority?: TaskPriority;
    status?: TaskStatus;
    dueDate?: string | null;
  },
) {
  try {
    const updateValues: Partial<typeof tasks.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.title !== undefined) updateValues.title = patch.title.trim();
    if (patch.description !== undefined) updateValues.description = patch.description.trim();
    if (patch.priority !== undefined) updateValues.priority = patch.priority;
    if (patch.status !== undefined) updateValues.status = patch.status;
    if (patch.dueDate !== undefined) updateValues.dueDate = patch.dueDate;

    const [updated] = await db
      .update(tasks)
      .set(updateValues)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning();

    return updated ?? null;
  } catch (error) {
    throw dbError('updateTaskForUser', error);
  }
}

export async function deleteTaskForUser(taskId: string, userId: string) {
  try {
    const [deleted] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });
    return deleted ?? null;
  } catch (error) {
    throw dbError('deleteTaskForUser', error);
  }
}
