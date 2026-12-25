# no-unsafe-url

Every dynamic part of a URL is encoded.

## Why

A value written into the URL of another service can hold `../`, `/` or `?`, and so change which resource the request reaches.

## Options

```ts
{
  baseUrls?: string[];         // constants that hold a service's address
  encoders?: string[];         // default: ["encodeURIComponent"]
  requestFunctions?: string[]; // default: ["delete", "fetch", "get", "patch", "post", "put", "request"]
  urlBuilders?: string[];      // functions that return a finished URL or query
}
```

## Examples

Invalid:

```ts
client.get(`/v1/accounts/${accountId}/status`);
const url = `/v1/reports?stage=${stage}`;
```

Valid:

```ts
client.get(`/v1/accounts/${encodeURIComponent(accountId)}/status`);
const url = `/v1/reports?${new URLSearchParams({ stage })}`;
```

## What it doesn't see

`encodeURIComponent` leaves `.` and `..` as they are. Where a whole path segment comes from outside, use a helper that refuses those, and name it in `encoders`.

Values joined with `array.join("/")` or `new URL(value, base)` aren't checked.
