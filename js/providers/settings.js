// The one place that holds the terminology server addresses. To use another server, change it here.
// Both work without sign-in. See /reference/terminology-server.md.
export const SERVERS = {
  tx: 'https://tx.ontoserver.csiro.au/fhir',
  r4: 'https://r4.ontoserver.csiro.au/fhir',
};

// The servers the live approach asks, in order. The next one is used only when the one before it cannot answer.
export const LIVE_SERVERS = [SERVERS.tx, SERVERS.r4];
