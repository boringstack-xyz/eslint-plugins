# external-call-needs-timeout

Every direct `fetch` or axios call ends after a set time.

## Why

Neither gives up by itself. A service that stops answering then holds the request until a restart.

## Options

```ts
{
  axiosNames?: string[]; // default: ["axios"]
}
```

## Examples

Invalid:

```ts
fetch(url);
axios.post(url, body);
```

Valid:

```ts
fetch(url, { signal: AbortSignal.timeout(10_000) });
axios.post(url, body, { timeout: 10_000 });
```

## What it doesn't see

Calls on a client from `axios.create()`: its `create` call is checked instead.
