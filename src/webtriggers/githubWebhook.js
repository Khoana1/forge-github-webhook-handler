import api, { route } from '@forge/api';
import { buildMentionCommentAdf } from '../lib/commentAdf.js';
import { log } from '../lib/logger.js';

const JIRA_KEY_PATTERN = /[A-Z]+-\d+/g;

const jsonResponse = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const getQueryParam = (request, name) => {
  const raw = request?.queryParameters?.[name];
  if (Array.isArray(raw)) return raw[0];
  return raw;
};

const extractIssueKeys = (message) => {
  if (!message || typeof message !== 'string') return [];
  return [...new Set(message.match(JIRA_KEY_PATTERN) ?? [])];
};

const addMentionComment = async (issueKey) => {
  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        body: buildMentionCommentAdf(),
      }),
    },
  );

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Comment thất bại: HTTP ${res.status} - ${errBody.slice(0, 200)}`);
  }
};

/**
 * Web trigger handler — Bài tập 6.4: GitHub Webhook
 */
export const run = async (request, context) => {
  if (request.method !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'text/plain' },
      body: 'Method Not Allowed',
    };
  }

  let payload;
  try {
    payload = JSON.parse(request.body || '{}');
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON' });
  }

  const eventType = getQueryParam(request, 'event');

  log('info', 'GitHub webhook received', {
    eventType,
    method: request.method,
    cloudId: context?.cloudId,
  });

  const issueKeys = extractIssueKeys(payload.message);
  const issuesFound = [];

  for (const issueKey of issueKeys) {
    try {
      await addMentionComment(issueKey);
      issuesFound.push(issueKey);
      log('info', 'Comment added', { issueKey, eventType });
    } catch (err) {
      log('warn', 'Could not comment on issue', {
        issueKey,
        error: err.message,
      });
    }
  }

  return jsonResponse(200, {
    processed: true,
    issuesFound,
    event: eventType ?? null,
  });
};
