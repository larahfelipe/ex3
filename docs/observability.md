# Observability

How the backend reports what happened in production: what is written, with
which fields, and why none of it goes through `console`.

## Format

One line, one JSON object, with no internal break. `INFO` and `WARNING` go to
`stdout`; `ERROR` goes to `stderr`. It is the shape a log collector ingests with
no agent at all: `severity` and `timestamp` are read from the object itself, and
the rest becomes a structured payload.

```json
{"timestamp":"2026-09-19T14:32:07.123Z","severity":"INFO","event":"http_request","requestId":"b7c1d2e3-f4a5-4b6c-8d9e-0f1a2b3c4d5e","method":"GET","route":"/v1/portfolio/positions","status":200,"durationMs":37,"userId":"0f2f5a3c-2c1c-4f2a-9a1a-7c6f5d4e3b2a"}
```

| Field | Source |
| --- | --- |
| `timestamp` | ISO 8601 in UTC, taken at write time |
| `severity` | `INFO`, `WARNING` or `ERROR` |
| `event` | typed discriminator; it is what a query groups by |

`JSON.stringify` escapes `\n`, `\r` and the other control characters, so no
data coming from the request can forge a second log line. `formatLogEntry` is a
pure function and the destination is injectable (`LogSink`), which makes the
content testable without capturing `stdout`.

## Event catalog

| `event` | Severity | Own fields | Where |
| --- | --- | --- | --- |
| `server_started` | INFO | `port` | `Server.ts` |
| `server_listen_failed` | ERROR | `port`, `reason` | `Server.ts`, when the port cannot be bound, before `exit(1)` |
| `server_shutdown_started` | INFO | `signal` | `GracefulShutdown.ts`, on the first SIGTERM or SIGINT |
| `server_shutdown_completed` | INFO | `durationMs` | `GracefulShutdown.ts`, after the connections drained and the database pool closed, before `exit(0)` |
| `server_shutdown_failed` | ERROR | `reason` | `GracefulShutdown.ts`, when releasing a resource fails or the sequence outlives its 9 s deadline, before `exit(1)` |
| `process_crashed` | ERROR | `origin` (`uncaughtException` or `unhandledRejection`), `reason`, `stack` when the value thrown is an `Error` | `FatalErrors.ts`, in place of Node's multi-line report, before `exit(1)` |
| `database_connected` | INFO | — | `PrismaClient.ts` |
| `database_unreachable` | ERROR | `reason` | `Server.ts`, before `exit(1)` |
| `database_connection_lost` | WARNING | `reason` | `PrismaClient.ts`, when an idle pooled connection fails, as on a restart of the database or of its pooler; the pool discards it and opens another on the next query |
| `quote_provider_key_missing` | WARNING | — | `Server.ts` |
| `quote_provider_unavailable` | WARNING | `reason`, `retryInMs`, and `limit` on a `429` whose body names it: `rate` for `Too Many Requests`, `quota` for `Limit Exceeded`, the messages an AWS API Gateway answers with (assumed, not documented by the provider) | `YahooFinanceProvider.ts`, on each failure that pauses the provider; `retryInMs` is the `Retry-After` of a `429`, kept between 1 s and 1 h, else 30 s |
| `quote_provider_request_failed` | WARNING | `reason` | `YahooFinanceProvider.ts`, on the sector and fundamentals lookups, which fail without pausing quotes, except with a `429` |
| `valuation_incomplete` | WARNING | `portfolioId`, `heldPositionCount`, `valuedPositionCount`, `missingQuotes` (`symbol`, `reason`), `missingRates` (`currency`, `reason`) | `GetPortfolioOverviewService.ts`, on each overview whose totals cannot be calculated because a held position has no price or no exchange rate; a fallback or stale price alone writes nothing, since the totals still stand |
| `quote_provider_fallback_served` | WARNING | `count`, the quotes and rates answered with the last one received | `YahooFinanceProvider.ts`, on each answer to a failed or paused quote request that serves one |
| `worker_aborted` | WARNING | `worker` (`transaction-import`), `limit`: `time` or `memory` | `SerialWorker.ts`, when a worker thread runs past its time or heap and is ended; for the import, past `ImportLimits.READ_TIMEOUT_MS` or `READ_HEAP_MB`, answered `422` as a file too large |
| `dependency_unavailable` | WARNING on readiness, ERROR on a request | `dependency`, `reason`, `requestId?` | readiness, in `HealthControllerHandlers.ts`; `ErrorHandlerMiddleware.ts`, for a request the database could not serve — unreachable, no pooled connection within `DatabaseLimits.CONNECTION_TIMEOUT_MS`, no answer to a query within `DatabaseLimits.QUERY_TIMEOUT_MS`, or a connection dropped mid-query — which is answered with `503` (`DatabaseErrors.ts` tells these apart) |
| `foreign_key_conflict` | WARNING | `constraint?`, `requestId?` | `ErrorHandlerMiddleware.ts`, for a write a foreign key refused, answered `409`: a row whose parent a concurrent request deleted, or the delete of a parent still referenced. `constraint` is the key's name, never a row's data; a name that recurs outside a race points at a service that links to a parent without checking it |
| `rate_limit_store_failed` | ERROR | `operation`, `reason` | `RateLimitStore.ts`, on each query the store could not run; a hit it could not count is refused with `503` |
| `bot_challenge_not_enforced` | WARNING | — | `Server.ts`, at boot without `TURNSTILE_SECRET_KEY`, which only happens outside production |
| `bot_challenge_unavailable` | ERROR | `reason` | `TurnstileVerifier.ts`, on each verdict Cloudflare could not give; the request is refused with `503` |
| `http_request` | follows the status; a served probe produces no line | `requestId`, `method`, `route`, `status`, `durationMs`, `userId?`, `errorCode?` | `RequestLogMiddleware.ts` |
| `request_failed` | ERROR | `requestId?`, `errorName`, `errorMessage`, `stack?` | `ErrorHandlerMiddleware.ts`, for an exception outside `ApplicationError` only; an early `503`, such as an unavailable provider, was already recorded by the dependency, and an unavailable database is recorded as `dependency_unavailable` |

`LogEvent` is a discriminated union: a new line is a new member of the type,
never a free-form message. The severity of `http_request` comes from the status
— `< 400` is `INFO`, `4xx` is `WARNING`, `5xx` is `ERROR`.

### What a failed refresh leaves

The Overview's refresh button refetches the portfolio's queries from the
browser, which writes no log of its own: the web sends no telemetry. Each
request that fails is still recorded twice, by the Next.js proxy, as one
`api.upstream_request_failed` line on its server's `stderr` (method, URL,
status, error code and message, built field by field so the bearer token never
reaches it), and by the backend, as the request's `http_request` line, beside
the dependency's own event, such as `quote_provider_unavailable`. A refresh that
succeeds but still leaves a total uncalculated is the `valuation_incomplete`
above; the browser tells the person apart, with a warning instead of the
success toast.

## The six fields of a request

* **request id** — `x-request-id`. An id that arrives on the request is reused
  only if it has the shape the service itself generates
  (`[A-Za-z0-9-]{8,64}`); otherwise it is replaced by a `randomUUID`. Always
  returned in the response header, so the client can correlate whatever it
  reports.
* **user id** — the id of whoever is authenticated, and nothing else. Never an
  email, never a token, never the request body: a log is read by more people
  and lives longer than the session.
* **route** — the registered pattern, not the path:
  `/v1/portfolio/positions/:symbol` groups, `/v1/portfolio/positions/AAPL`
  would not. A request that matched no route is recorded as `unmatched`.
* **status** — the code the response finished with.
* **duration** — `performance.now()` on entry and on response finish, rounded
  to milliseconds.
* **error code** — the error envelope's `code`, written into `req.errorCode` by
  the error handler (and by the 404) and read afterwards by the request log.

The log is written on the response's `finish` event, that is, after the error
boundary. That is what guarantees that `status` and `errorCode` describe what
the client actually received.

## Middleware order

`RequestLogMiddleware` is the first one registered in `App.ts`, ahead of
`helmet`. That way the id exists for any request — including the ones that die
in CORS, in the payload limit or in the rate limiter — and the `finish`
listener is already installed when any layer responds.

## Known limits

* The rate limiter answers without going through the error boundary, so the
  line's `errorCode` is written by the limiter's own `handler`: a blocked
  request goes out with `status: 429` and `errorCode: INFRASTRUCTURE`. See
  [`errors.md`](errors.md).
* Under `NODE_ENV=test` nothing is written: a suite's output belongs to the test
  runner, and a server line in the middle of it reports nothing. What the tests
  verify is the entry handed to `LogSink`, not what reached the descriptor.
* There is no distributed tracing: the service is a single process, and
  `requestId` already stitches the lines of one request together. Named metrics
  are left to the runtime platform (latency, count, instances), with no
  instrumentation of our own.

## Health and readiness

Two unauthenticated routes, outside `/v1`, answer the orchestrator:

| Route | Answers | Touches the database | Means |
| --- | --- | --- | --- |
| `GET /health` | `200 {"status":"alive"}` | no | the process is up and the event loop responds |
| `GET /ready` | `200 {"status":"ready","database":"up"}` | one `SELECT 1` per call | the instance can serve a request that reads |

They are distinct on purpose. Liveness queries no dependency because restarting
the process does not fix a database that is down: reading database
unavailability as a liveness failure would restart a healthy instance.
Readiness queries on every call — an in-memory flag would report the state the
last request happened to observe.

When the database does not answer, `/ready` goes out with 503 and the
`INFRASTRUCTURE` error envelope ([`errors.md`](errors.md)), without telling the
caller what failed; the reason goes to the log only, in the
`dependency_unavailable` event. Both routes stay outside the API's rate limit: a
limiter that refused a probe would report a healthy instance as down, and the
counters' failure is the database's, which `/ready` already reports.

A served probe (`/health` or `/ready` with status `< 400`) produces no
`http_request` line: the orchestrator repeats the call at a fixed interval, and
each line said only that the instance was still up, which the orchestrator
already records. A failing probe is still recorded, with the status's severity
(`/ready` while down goes out as `ERROR`, beside `dependency_unavailable`). The
routes come from `ProbeRoutes`, in `Constants.ts`, the same constant that
mounts them.

In `compose.yaml`, the `backend` service's `healthcheck` calls `/ready` every
10s and `web` waits for `service_healthy`. `compose.prod.yaml` does the same in
production, every 30s, and `up --wait` fails while it does not pass. Docker
restarts a container that exits, not one that turns unhealthy, so nothing
calls `/health` there and an unhealthy backend shows only in `ps`
([`deployment.md`](deployment.md#operating)).

## How regression is prevented

`no-console` is `error` in the backend's ESLint config, with an exception for
`src/test/**` only. Any diagnostic `console.log` that escapes into production
code breaks the lint before it becomes an unstructured line in production.
