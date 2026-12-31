// Stands in for the terminology servers, using the real answers saved by `npm run record-live`.
import { readFile } from 'node:fs/promises';
import { LIVE_SERVERS } from '../js/providers/settings.js';

export const { answers } = JSON.parse(await readFile(new URL('recorded/live.json', import.meta.url), 'utf8'));

export const isServer = (url) => LIVE_SERVERS.some((server) => url.startsWith(`${server}/`));

// The recorded answer to one request. A request that was never recorded is an error, not an empty answer.
export function recordedAnswer(url) {
  const server = LIVE_SERVERS.find((address) => url.startsWith(`${address}/`));
  const answer = answers[url.slice(server?.length)];
  if (!answer) throw new Error(`No recorded answer for ${url}. Run npm run record-live.`);
  return answer;
}

// For tests without a browser.
export async function replayFetch(url) {
  const { status, body } = recordedAnswer(url);
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/fhir+json' } });
}

// For tests in the browser. No request reaches a real server.
export const replayIn = (page) => page.route((url) => isServer(url.href), (route) => {
  const { status, body } = recordedAnswer(route.request().url());
  return route.fulfill({
    status, body: JSON.stringify(body), contentType: 'application/fhir+json', headers: { 'access-control-allow-origin': '*' },
  });
});
