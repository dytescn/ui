# Frontend Data Integration Testing

This skill defines how to test a UI module against the shapes of data returned by
its backend modules before and after rendering. It is intentionally independent
of any single package in this repository.

The goal is not only "the happy path works", but:

1. every realistic response shape is handled;
2. every state has a defined rendering path;
3. pagination and mutations do not corrupt UI state;
4. missing modules/components are identified instead of hidden by ad-hoc code.

---

## 1. Scope

Use this checklist for every page/component that calls a module:

- `src/apis/*` — request wrappers, response envelopes, error mapping.
- `src/templates.ts` — page/component templates used for rendering.
- `src/rout/*` or `src/route/*` — state updates, event handlers, pagination.
- `test/` or `tests/` — automated tests; never put tests in `src/`.

The test must cover both sides:

```text
module response -> normalizer/API wrapper -> route state -> template render -> DOM
```

---

## 2. Response Shape Matrix

At minimum, test every applicable row. Mark rows as N/A with a reason when the
module cannot produce that shape.

### 2.1 Transport and envelope

| Case | Example | Expected UI |
| --- | --- | --- |
| Success envelope | `{ code: 200, data: ..., msg: "success" }` | Render data |
| Business error | `{ code: 400, data: null, msg: "..." }` | Error state + message |
| Server error | HTTP 500/503 | Error state, retry path if available |
| Network failure | `fetch` rejects | Error state, no uncaught exception |
| Timeout/abort | AbortError or timeout | Error state, request can be retried |
| Invalid JSON | Non-JSON body | Error state, no parser crash |
| Response envelope missing | Raw payload without `code` | Defined fallback or explicit error |
| `data` is `null` | `{ code: 200, data: null }` | Empty/undefined-safe state |

### 2.2 Empty and single-item

| Case | Expected UI |
| --- | --- |
| `[]` | Empty state, count 0 |
| `{ list: [] }` | Empty state, no pagination controls |
| `null` / `undefined` | Empty state, no crash |
| `{}` | Empty object state or explicit "no data" |
| One object | Single card/row/detail |
| One item in a list | Exactly one rendered item |
| A single item with missing optional fields | Defaults, no "undefined" text |

### 2.3 Multiple items and content variations

| Case | Expected UI |
| --- | --- |
| Multiple items | Correct count and order |
| Long names / long descriptions | Truncation or wrapping, no overflow |
| Unicode / emoji / RTL-ish text | Correct escaping and layout |
| HTML in text | Escaped; no XSS |
| Missing optional fields | Fallback text/icon, no crash |
| Null fields | Fallback, no `null`/`undefined` visible |
| Numeric string vs number | Normalized display |
| `0` / `false` values | Not treated as "missing" |
| Large list (100+) | Rendering and scrolling remain usable |
| Duplicate IDs | No duplicate-key behavior in DOM/events |

### 2.4 Pagination

Test the full lifecycle, not only page 1:

| Case | Expected UI |
| --- | --- |
| First page | Correct items, next enabled if `has_more`/cursor present |
| Middle page | Items appended in correct order, no duplicates |
| Last page | Next/load-more disabled |
| Empty page beyond last | Empty state or "no more", no crash |
| `total = 0` | Empty state, pagination hidden |
| `total` present but list empty | Empty state, total not misleading |
| `total` mismatch with page size | Defined behavior; do not render impossible count |
| `next_cursor = null` | Stop loading |
| Search/filter changes | Page resets to 1, old items cleared |
| Rapid scroll/load more | No duplicate requests, no duplicate items |
| Request failure on page N | Previous pages stay rendered, error is recoverable |

### 2.5 Mutations

| Case | Expected UI |
| --- | --- |
| Create success | New item appears or list refreshes |
| Update success | Item updates in place without full-page flicker |
| Delete success | Item disappears, empty state if last item |
| Mutation business error | Dialog/toast error, state unchanged |
| Mutation network error | Error message, retry possible |
| Double submit | Button disabled / single request |
| Stale response after filter change | Old response is ignored |

---

## 3. Rendering Assertions

For each data case, assert the rendered DOM, not only the API return value:

- page/component root exists;
- state-specific block is rendered (empty, error, loading, content);
- item count matches the response;
- pagination controls are present/disabled correctly;
- template classes/components from `@funxdata/template` are used where expected;
- raw HTML is escaped unless explicitly marked as trusted;
- no `undefined`, `null`, `NaN`, or `[object Object]` leaks into visible text;
- event handlers still work after re-render (cards, pagination, retry, actions).

Recommended selectors:

```text
[data-page]          page root
.tpl-page-header     page header
.tpl-empty           empty state
.tpl-grid            card grid
.tpl-card            card
.tpl-setting-list    setting list
[data-chat-messages] chat message container
```

---

## 4. Module and Component Gap Audit

During the tests, record missing modules/components instead of writing one-off
markup. Check at least:

| Need | Existing candidate | Missing? |
| --- | --- | --- |
| API response normalizer | per-package `src/apis/*` | |
| Error-code to message mapper | per-package API wrapper | |
| Loading state | `loading_tpl` / `tpl_chat_loading` | |
| Empty state | `tpl_page_empty` | |
| Error state | `tpl_page_empty`, `tpl_message` | |
| List grid | `tpl_media_grid`, `tpl_project_grid`, `tpl_design_grid` | |
| Table | `tpl_table` | |
| Pagination | `pagination` / `tpl_pagination` | |
| Search/filter | `tpl_search`, `tpl_dropdown` | |
| Dialog/toast | `tpl_dialog_*`, `message` | |
| Date/number formatting | `DxDate`, package utilities | |
| File URL/cover fallback | package utilities | |
| XSS escaping | `escapeHtml` in `chat_ui` | |
| Retry/abort | request wrapper | |
| Schema normalization | per-package `src/apis/*` | |

If a component is missing:

1. prefer an existing template/component with a small adapter;
2. route the gap to the correct upstream repository using
   [issue-routing.md](issue-routing.md): template/structure -> `funxdata/template`,
   visual styles -> `funxdata/stylesheet`, icons -> `funxdata/icons`,
   data client -> `funxdata/webdx`, renderer/router -> `funxdata/pages`;
3. if it is package-specific, add it to that package and document the data
   contract.

Do not add ad-hoc HTML in routes when a template component already exists.

---

## 5. Test Implementation Pattern

Mock the transport and render through the real template path.

HTTP example:

```ts
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (_input, init) => {
  const symbol = new Headers(init?.headers).get("FFI-Symbol");
  if (symbol !== "get_plugins") throw new Error(`unexpected symbol: ${symbol}`);
  return new Response(JSON.stringify({
    code: 200,
    data: { list: [], total: 0 },
    msg: "success",
  }));
}) as typeof fetch;

try {
  // call src/apis + render src/templates + assert DOM
} finally {
  globalThis.fetch = originalFetch;
}
```

WebSocket example:

- mock `DxSocket` instead of connecting to `/soket`;
- resolve with each response shape;
- reject with network/close/timeout errors;
- assert callbacks update state exactly once.

Template rendering example:

```ts
const tpl = new Tpl();
registerTemplates(tpl);
const html = await tpl.renderString(card_tpl, { lists: [] });
// assert the empty-state path or the item count
```

Test location:

- use the package's existing `test/` or `tests/`;
- name automated cases `*.test.ts`;
- keep mocks/fixtures in the test directory;
- use `.dytes/` only for temporary package/build fixtures, never commit it.

---

## 6. Exit Criteria

A module passes data integration testing when:

- all applicable response-shape rows have an asserted UI behavior;
- empty, error, single, multiple, and pagination states are visible in tests;
- no uncaught exception/console error occurs for the edge cases;
- mutation failures do not leave the UI in an inconsistent state;
- missing shared components are filed or documented;
- tests run without a real backend unless explicitly marked as integration.
