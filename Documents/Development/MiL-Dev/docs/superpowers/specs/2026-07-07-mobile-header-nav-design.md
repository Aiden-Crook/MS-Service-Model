# Mobile Header Navigation — Design Spec

**Author:** Aiden Crook
**Date:** 2026-07-07
**Status:** Approved

---

## Purpose

Fix the `milWexHeader` mobile navigation drawer, which is currently a flat list of ~13 rows (top-level links, the "Water Trades" group flattened with its children always visible, and every accessible account listed inline in the switcher). On typical mobile viewport heights this overflows, and with the drawer pushing down from a `position: sticky` header rather than scrolling independently, the result feels cramped and hard to use — both too long overall and too tight row-by-row.

---

## Scope

**In scope:**
- Mobile drawer becomes a fixed, independently-scrolling overlay with a dimming backdrop, instead of an inline block pushing down from the sticky header.
- "Water Trades" collapses to a tap-to-expand accordion in the mobile drawer, reusing the existing desktop toggle pattern.
- Mobile account switcher collapses to active-account-name + "Switch" button, reusing the existing desktop `accountMenuOpen` pattern, instead of always listing every account inline.
- Fix duplicate account entry: the currently active account no longer appears as a selectable item in its own switcher list. This is fixed at the data source (`switchableAccounts` getter) so it applies to **both** desktop and mobile switchers.
- Row padding increased on mobile links/buttons for touch-target sizing (~48px effective height).

**Deferred (not part of this change):**
- Hamburger icon morphing into an "X" when open — the backdrop dimming is sufficient visual feedback that the menu is open; icon animation is a separate polish item.
- Any change to desktop nav layout, colors, or the overall visual language.
- Auto-closing the mobile menu on viewport resize past the breakpoint (not currently reported as an issue).

---

## State & Interaction Model

No new tracked properties. Existing state is reused since desktop and mobile nav are mutually exclusive at any given viewport width:

- `openDropdown` (already drives the desktop "Water Trades" dropdown) also drives the mobile "Water Trades" accordion.
- `accountMenuOpen` (already drives the desktop "Switch" panel) also drives the mobile account switcher expansion.
- New getter `switchableAccounts`: `_accounts` filtered to exclude `_activeAccount`. Replaces raw `_accounts` in both the desktop and mobile switcher templates.
- New backdrop element's `onclick` calls the existing `closeMenu()` — no new handler needed. This also fixes the current gap where tapping outside the open hamburger drawer does nothing (unlike the two dropdowns, which already close on outside click via `handleOutsideClick`).
- `closeMenu()` additionally resets `openDropdown = null` and `accountMenuOpen = false` (currently it only sets `menuOpen = false`), so the drawer always reopens fully collapsed rather than remembering an expanded accordion from the previous time it was opened.

---

## Template Changes (`milWexHeader.html`)

- Mobile drawer renders alongside a new backdrop `<div class="mil-drawer-backdrop" onclick={closeMenu}>`, both conditional on `menuOpen`.
- "Water Trades" mobile row changes from a static group label + always-rendered children to a toggle button (label + chevron, same markup pattern as the desktop `mil-nav__toggle`) calling `toggleDropdown`. Children render conditionally on `item.isOpen`.
- `mobileNavItems` getter keeps children nested under their parent group (`item.children`) instead of flattening them into the top-level array, so the template can conditionally render them based on `item.isOpen`.
- Mobile account block changes to: active account name (bold, static) + `if:true={hasMultipleAccounts}` "Switch" button calling `toggleAccountMenu`, + `switchableAccounts` list rendered conditionally on `accountMenuOpen` — mirrors the desktop switcher markup instead of a separately-maintained mobile version.
- Default collapsed mobile view: Home, My Accounts, My Service Requests, Water Orders, Water Trades (collapsed), Invoices & Payments, Active account name + Switch, My Profile — 8 rows instead of 13.

---

## CSS Changes (`milWexHeader.css`)

- `.mil-drawer-backdrop`: `position: fixed; inset: 0; background: rgba(0,0,0,0.4);` with an opacity transition (~150ms) on open/close.
- `.mil-nav-mobile`: changes from static/inline flow to `position: fixed; top: 64px; left: 0; right: 0; max-height: calc(100vh - 64px); overflow-y: auto;` — the drawer scrolls independently of the sticky header instead of pushing it or overflowing the viewport.
- `.mil-nav-mobile__link`, `.mil-nav-mobile__account-item`, and the new mobile toggle button: padding increases from `0.75rem 0` to `0.9rem 0.25rem` for ~48px tap targets.
- Mobile toggle button reuses the existing `.mil-nav__toggle` chevron-rotation animation via a mobile-scoped class, rather than introducing new animation CSS.
- `.mil-nav-mobile__group` label styling is unchanged.

---

## Edge Cases

- Single account (`hasMultipleAccounts` false): "Switch" button is not rendered, matching current desktop behavior — no change needed there.
- Very short viewports: `max-height: calc(100vh - 64px)` with `overflow-y: auto` ensures the drawer never exceeds the visible area, regardless of how many rows are expanded at once.
- Both the "Water Trades" accordion and the account switcher can be open simultaneously in the mobile drawer (independent state), matching desktop where both dropdowns are likewise independent.
