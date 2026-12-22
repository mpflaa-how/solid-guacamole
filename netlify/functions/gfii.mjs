import { getDatabase } from '@netlify/database';
import { getUser } from '@netlify/identity';

export const config = { path: '/api/:resource' };

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

function failure(status, message) {
  return json({ error: message }, status);
}

function value(input, key, limit) {
  const field = input?.[key];
  if (typeof field !== 'string') return '';
  const trimmed = field.trim();
  return trimmed.length <= limit ? trimmed : '';
}

function id(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= 2147483647 ? number : null;
}

async function readBody(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new Error('Expected JSON');
  }

  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    bytes += chunk.byteLength;
    if (bytes > 24000) {
      await reader.cancel();
      throw new Error('Request too large');
    }
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

const resources = new Set([
  'apply', 'applications', 'me', 'circle-requests', 'circle-next-step',
  'circle-replies', 'circle-session', 'profile', 'members', 'categories', 'threads', 'posts',
]);

export default async function handler(request, context) {
  const started = performance.now();
  const url = new URL(request.url);
  const path = url.pathname.split('/').at(-1);
  const resource = resources.has(path) ? path : 'unknown';
  const method = ['GET', 'POST'].includes(request.method) ? request.method : 'other';
  const telemetry = { event: 'gfii.api', resource, method };
  const requestId = context?.requestId;
  if (typeof requestId === 'string' && /^[a-z0-9-]{1,80}$/i.test(requestId)) {
    telemetry.requestId = requestId;
  }

  const response = await respond(request, url, resource, telemetry);
  telemetry.status = response.status;
  telemetry.durationMs = Math.round(performance.now() - started);
  if (telemetry.requestId) response.headers.set('X-GFII-Request-ID', telemetry.requestId);

  if (response.status >= 500) console.error(JSON.stringify(telemetry));
  else if (response.status === 403 || method === 'POST') console.info(JSON.stringify(telemetry));
  return response;
}

async function respond(request, url, resource, telemetry) {
  const write = request.method === 'POST';
  if (!write && request.method !== 'GET') return failure(405, 'Method unavailable.');
  if (write && request.headers.get('origin') !== url.origin) {
    telemetry.reason = 'origin_denied';
    return failure(403, 'Request origin denied.');
  }

  let input;
  if (write) {
    try {
      input = await readBody(request);
    } catch {
      return failure(400, 'Invalid request body.');
    }
  }

  try {
    if (resource === 'apply' && write) {
      const name = value(input, 'name', 120);
      const email = value(input, 'email', 254).toLowerCase();
      const intent = value(input, 'intent', 2000);
      if (!name || !intent || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return failure(400, 'Enter a valid name, email, and application response.');
      }
      const { sql } = getDatabase();
      await sql`INSERT INTO applications (name, email, intent) VALUES (${name}, ${email}, ${intent})
        ON CONFLICT (email) DO NOTHING`;
      return json({ received: true }, 202);
    }

    const user = await getUser();
    if (!user?.id || !user.email) return failure(401, 'Please sign in.');
    const admin = user.roles?.includes('admin') === true;
    const email = user.email.trim().toLowerCase();
    const { sql } = getDatabase();

    if (resource === 'applications') {
      if (!admin) return failure(403, 'Administrator access required.');
      if (!write) return json(await sql`SELECT id, name, email, intent, created_at
        FROM applications WHERE status = 'pending' ORDER BY id LIMIT 100`);
      const application = id(input?.id);
      const decision = input?.decision;
      if (!application || !['approved', 'rejected'].includes(decision)) return failure(400, 'Invalid decision.');
      const rows = await sql`UPDATE applications SET status = ${decision}, reviewed_at = now(), reviewed_by = ${user.id}
        WHERE id = ${application} AND status = 'pending' RETURNING id, email, status`;
      return rows[0] ? json(rows[0]) : failure(409, 'This application has already been reviewed or removed.');
    }

    if (!admin) {
      const approved = await sql`UPDATE applications SET identity_id = ${user.id}
        WHERE email = ${email} AND status = 'approved' AND identity_id IS NULL RETURNING id`;
      if (!approved.length) {
        const membership = await sql`SELECT id FROM applications
          WHERE identity_id = ${user.id} AND status = 'approved'`;
        if (!membership.length) return failure(403, 'Membership approval required.');
      }
    }

    if (resource === 'me' && !write) return json({ id: user.id, email: user.email, admin });

    if (resource === 'circle-requests') {
      if (!write) return json(await sql`
        SELECT r.id, r.project, r.question, r.created_at, r.next_step,
          to_char(r.next_step_by, 'YYYY-MM-DD') AS next_step_by, r.next_step_done, (r.member_id = ${user.id}) AS mine,
          EXISTS (SELECT 1 FROM circle_replies p WHERE p.request_id = r.id AND p.is_host) AS answered
        FROM circle_requests r
        WHERE ${admin} OR r.member_id = ${user.id}
        ORDER BY r.id DESC LIMIT 100`);
      const project = value(input, 'project', 160);
      const question = value(input, 'question', 2000);
      if (!project || !question) return failure(400, 'Enter what you’re working on and where you need a hand.');
      const [created] = await sql`INSERT INTO circle_requests (member_id, project, question)
        VALUES (${user.id}, ${project}, ${question}) RETURNING id`;
      return json(created, 201);
    }

    if (resource === 'circle-next-step' && write) {
      const requestId = id(input?.requestId);
      const step = value(input, 'step', 300);
      const by = value(input, 'by', 10);
      const parsed = new Date(by + 'T00:00:00Z');
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(by) && Number.isFinite(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === by && !by.startsWith('0000');
      if (!requestId || !step || (input?.by && !validDate) || typeof input?.done !== 'boolean') {
        return failure(400, 'Enter a next step and a valid date if you choose one.');
      }
      const [updated] = await sql`UPDATE circle_requests
        SET next_step = ${step}, next_step_by = ${by || null}, next_step_done = ${input.done}
        WHERE id = ${requestId} AND member_id = ${user.id}
        RETURNING id`;
      return updated ? json({ saved: true }) : failure(404, 'Request unavailable.');
    }

    if (resource === 'circle-replies') {
      const requestId = id(write ? input?.requestId : url.searchParams.get('requestId'));
      if (!requestId) return failure(400, 'Choose a request.');
      const [thread] = await sql`SELECT id FROM circle_requests
        WHERE id = ${requestId} AND (${admin} OR member_id = ${user.id})`;
      if (!thread) return failure(404, 'Request unavailable.');
      if (!write) return json(await sql`SELECT is_host, body, created_at FROM circle_replies
        WHERE request_id = ${requestId} ORDER BY id`);
      const body = value(input, 'body', 2000);
      if (!body) return failure(400, 'Enter a reply or follow-up.');
      await sql`INSERT INTO circle_replies (request_id, is_host, body) VALUES (${requestId}, ${admin}, ${body})`;
      return json({ saved: true }, 201);
    }

    if (resource === 'circle-session') {
      if (!write) {
        const [session] = await sql`SELECT starts_at, meeting_url FROM circle_session
          WHERE starts_at > now() - interval '2 hours'`;
        return json(session ?? null);
      }
      if (!admin) return failure(403, 'Administrator access required.');
      const startsAt = new Date(value(input, 'startsAt', 40));
      const meetingUrl = URL.parse(value(input, 'meetingUrl', 1500));
      if (!(startsAt.getTime() > Date.now()) || meetingUrl?.protocol !== 'https:' ||
          meetingUrl.username || meetingUrl.password) {
        return failure(400, 'Enter a future date and a valid HTTPS meeting link.');
      }
      await sql`INSERT INTO circle_session (starts_at, meeting_url) VALUES (${startsAt.toISOString()}, ${meetingUrl.href})
        ON CONFLICT (singleton) DO UPDATE SET starts_at = EXCLUDED.starts_at, meeting_url = EXCLUDED.meeting_url`;
      return json({ saved: true });
    }

    if (resource === 'profile') {
      if (!write) {
        const [profile] = await sql`SELECT name, statement, focus FROM profiles WHERE identity_id = ${user.id}`;
        return json(profile ?? null);
      }
      const name = value(input, 'name', 120);
      const statement = value(input, 'statement', 2000);
      const focus = value(input, 'focus', 160);
      if (!name || !statement || !focus) return failure(400, 'Enter your name, bio, and focus area.');
      await sql`INSERT INTO profiles (identity_id, name, statement, focus)
        VALUES (${user.id}, ${name}, ${statement}, ${focus})
        ON CONFLICT (identity_id) DO UPDATE SET name = EXCLUDED.name, statement = EXCLUDED.statement, focus = EXCLUDED.focus`;
      return json({ saved: true });
    }

    if (resource === 'members' && !write) return json(await sql`SELECT p.name, p.focus
      FROM profiles p WHERE p.identity_id <> ${user.id} AND EXISTS (
        SELECT 1 FROM applications a WHERE a.identity_id = p.identity_id AND a.status = 'approved'
      ) ORDER BY p.name, p.identity_id LIMIT 100`);

    if (resource === 'categories' && !write) return json(await sql`SELECT id, name FROM categories ORDER BY name`);

    if (resource === 'threads') {
      const category = id(write ? input?.category : url.searchParams.get('category'));
      if (!category) return failure(400, 'Choose a category.');
      if (!write) return json(await sql`SELECT id, title FROM threads WHERE category = ${category} ORDER BY id DESC LIMIT 100`);
      const title = value(input, 'title', 120);
      const body = value(input, 'body', 5000);
      if (!title || !body) return failure(400, 'Enter a title and an opening post.');
      const [thread] = await sql`WITH created AS (
        INSERT INTO threads (category, title, author)
        SELECT id, ${title}, ${user.id} FROM categories WHERE id = ${category} RETURNING id
      ) INSERT INTO posts (thread, author, body)
        SELECT id, ${user.id}, ${body} FROM created RETURNING thread AS id`;
      return thread ? json(thread, 201) : failure(404, 'Category unavailable.');
    }

    if (resource === 'posts') {
      const thread = id(write ? input?.thread : url.searchParams.get('thread'));
      if (!thread) return failure(400, 'Choose a thread.');
      if (!write) return json(await sql`SELECT body, created_at FROM (
        SELECT id, body, created_at FROM posts WHERE thread = ${thread} ORDER BY id DESC LIMIT 100
      ) recent ORDER BY id`);
      const body = value(input, 'body', 5000);
      if (!body) return failure(400, 'Enter a reply.');
      const [post] = await sql`INSERT INTO posts (thread, author, body)
        SELECT id, ${user.id}, ${body} FROM threads WHERE id = ${thread} RETURNING id`;
      return post ? json(post, 201) : failure(404, 'Thread unavailable.');
    }

    return failure(404, 'Resource unavailable.');
  } catch (error) {
    telemetry.reason = 'internal_error';
    if (typeof error?.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code)) {
      telemetry.databaseCode = error.code;
    }
    return failure(503, 'This service is temporarily unavailable. Please try again.');
  }
}
