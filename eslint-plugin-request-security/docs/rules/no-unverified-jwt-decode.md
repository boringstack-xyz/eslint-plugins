# no-unverified-jwt-decode

Tokens are verified, never only decoded.

## Why

`decode` reads a token without checking who signed it. Covers `jsonwebtoken` and `jose`.

## Examples

Invalid:

```ts
import jwt from "jsonwebtoken";

const user = jwt.decode(token);
```

Valid:

```ts
import jwt from "jsonwebtoken";

const user = jwt.verify(token, key);
```
