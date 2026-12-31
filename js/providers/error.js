// A question that a server could not answer. `reason` is one of:
//   unreachable  no reply at all, or a reply the browser is not allowed to read
//   timeout      no reply in time
//   busy         HTTP 429, and still busy after waiting
//   missing      the server does not hold the list or code system
//   refused      any other HTTP error
//   unusable     a reply that is not the answer asked for
export class TerminologyError extends Error {
  constructor(reason, server, options) {
    super(`${server}: ${reason}`, options);
    this.name = 'TerminologyError';
    this.reason = reason;
    this.server = server;
  }
}
