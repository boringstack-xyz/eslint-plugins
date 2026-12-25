# no-unsafe-csv

CSV files are written with formulas escaped.

## Why

A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@`. Papa Parse escapes those only when asked.

## Options

```ts
{
  safeOptions?: string[]; // imported option objects that set escapeFormulae
  writers?: string[];     // default: ["unparse"]
}
```

## Examples

Invalid:

```ts
Papa.unparse(rows);
```

Valid:

```ts
Papa.unparse(rows, { escapeFormulae: true });
```

## What it doesn't see

CSV text that is joined by hand.
