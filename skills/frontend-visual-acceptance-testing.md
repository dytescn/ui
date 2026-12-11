# Frontend Visual Acceptance Testing

This skill defines the human-in-the-loop visual acceptance workflow for UI
changes. Visual quality is not decided only by automated tests: a reviewer must
open the page, inspect it, and confirm PASS or FAIL.

This document is intentionally lightweight and can be expanded over time.

---

## 1. Roles and Principle

- **Implementer**: prepares the build, fixture data, preview URL, and a checklist.
- **Reviewer/user**: opens the page and clicks PASS or FAIL with notes.
- **No silent pass**: if no reviewer has confirmed, the visual result is
  unverified, even when build/tests are green.

Visual acceptance is required for changes affecting:

- layout/spacing/width/sidebar;
- responsive behavior;
- templates/components/classes;
- empty/error/loading states;
- icons/fonts/colors;
- interactions that change visible state.

---

## 2. Preconditions

Before asking for review:

1. Build succeeds (`deno task pack` where applicable).
2. Preview is running (`deno task view` or the project-specific preview).
3. Required web dependencies are available:
   - `/stylesheet/funxui.css`;
   - `/icons/ic.css`;
   - `/pages/browser.js` and `/pages/router.js`.
4. Fixture data is ready for empty, single, multiple, error, and pagination
   states when the change touches them.
5. The reviewer knows the expected result and viewport(s).

Preview note: `deno task view` does not automatically provide dytes web
dependencies; copy them from `.dytes/env/web/` or use a production-like host.
Temporary preview assets must not be committed.

---

## 3. Review Viewports

At minimum, review:

| Viewport | Size | Focus |
| --- | --- | --- |
| Desktop | 1280 × 900 | main layout, sidebar, content width |
| Tablet | 768 × 1024 | breakpoint transition |
| Mobile | 390 × 844 | stacking, overflow, touch targets |

For sidebar changes, also check the collapsed/expanded states and persisted
state after reload.

---

## 4. Visual Checklist

### Layout

- [ ] Content starts at the expected top edge; no unexplained gap.
- [ ] Sidebar/nav items align left where intended.
- [ ] User/avatar/collapse controls sit in the intended corner.
- [ ] No overlap with header/footer/content.
- [ ] No horizontal scrollbar.

### Navigation

- [ ] Logo, menu labels, icons align.
- [ ] Active item is visually distinct.
- [ ] Collapse/expand control works and has a hover title.
- [ ] Collapsed mode shows icons only and remains usable.

### Content states

- [ ] Empty state is centered and readable.
- [ ] Error state is visible and actionable.
- [ ] Loading state does not jump the layout.
- [ ] Long text wraps/truncates without breaking cards.

### Responsive

- [ ] Desktop / tablet / mobile layouts are usable.
- [ ] Sidebar behavior at the breakpoint is intentional.
- [ ] Touch targets are large enough.

### Visual consistency

- [ ] Uses stylesheet/template classes instead of local ad-hoc styles.
- [ ] Icons render (no missing glyph/blank box).
- [ ] Fonts, colors, borders, radii are consistent with the template.
- [ ] No debug outlines, placeholder text, or TODO labels remain.

### Console/network

- [ ] No unexpected console errors.
- [ ] No 404 for CSS/icons/pages assets.
- [ ] Expected backend errors are clearly marked as environment-related.

---

## 5. Reviewer Feedback Template

Ask the reviewer to copy this into the issue/PR/chat:

```text
Visual acceptance
- Page/URL:
- Viewport:
- Result: PASS / FAIL
- Severity if FAIL: blocker / major / minor
- What looks wrong:
- Screenshot (optional):
- Notes:
```

Examples:

```text
- Result: FAIL
- Severity: major
- What looks wrong: the nav items are pushed to the bottom; there is a large
  empty gap between the logo and the first menu item.
```

```text
- Result: PASS
- Notes: 12rem sidebar, collapse button in the user area, hover title works.
```

---

## 6. Recording Results

For each review round, record:

| Date | Page | Viewport | Result | Reviewer | Notes |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

Suggested location: `todo/visual-acceptance-<date>.md` in the affected package,
or the issue/PR thread. Do not claim visual PASS without a reviewer's explicit
confirmation.

---

## 7. Pass / Fail Gate

- **PASS**: reviewer confirms the expected result at all required viewports.
- **FAIL**: fix the issue and request another review; do not mark the task done.
- Blockers/major issues must be fixed before release.
- Minor issues may be deferred with a recorded follow-up, but the reviewer must
  still confirm the final state.

---

## 8. Issue Routing

Visual findings should be filed in the repository that owns the capability, not
worked around locally. Use [issue-routing.md](issue-routing.md):

- visual/style/layout/spacing/responsive -> `funxdata/stylesheet`;
- page structure/template/component gap -> `funxdata/template`;
- icons/icon font -> `funxdata/icons`;
- data client/HTTP/WebSocket framework -> `funxdata/webdx`;
- renderer/router/template engine -> `funxdata/pages`;
- business logic or package-specific data mapping -> this repository.

## 9. Future Automation

Automated screenshots can help detect regressions, but do not replace the
reviewer decision. When adding automation later:

- capture baseline screenshots per page/viewport/state;
- compare layout bounds and key selectors before image diff;
- store only reviewed baselines;
- keep the final PASS/FAIL decision with the user.
