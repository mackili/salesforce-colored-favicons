# Salesforce Colored Favicons for Firefox

A lightweight (**vibecoded**) Firefox WebExtension that recolors the Salesforce favicon based on the current org/custom-domain hostname.

It’s designed to make it easy to visually distinguish multiple Salesforce tabs (prod vs sandboxes vs scratch orgs) while keeping colors stable and predictable.

## Features

- **Deterministic color per org key**: the same hostname prefix always maps to the same color.
- **Per-org overrides**: set an explicit color (hex) for any org key via the Options page.
- **Sandbox & scratch variants**:
    - Sandbox pages use a “Sandbox” badge favicon template.
    - Scratch org pages use a “DX” badge favicon template.
- **SPA resilient**: Lightning frequently rewrites `<head>`; a `MutationObserver` reapplies the favicon when needed.
- **No background script required**: all logic runs in a content script.

## Supported Sites

The extension injects on:

- `https://*.lightning.force.com/*`
- `https://*.my.salesforce.com/*`
- `https://*.my.salesforce-setup.com/*`

If you need additional Salesforce hostnames, add them to `matches` and `host_permissions` in `manifest.json`.

## How It Chooses “Which Org” (org key)

We derive a stable **org key** from `window.location.hostname` by stripping known Salesforce suffixes:

- `acme.lightning.force.com` → org key: `acme`
- `acme--sandbox.my.salesforce.com` → org key: `acme--sandbox`

The org key is what drives:

- deterministic color generation
- looking up any user override in storage

Implementation:

- Org key parsing: `SFCF.getOrgKeyFromHostname()` in `src/functions.js`

## Sandbox vs Scratch Detection

The favicon template is selected by hostname “environment kind”:

- **Sandbox** (badge “Sandbox”) when hostname ends with:
    - `.sandbox.my.salesforce.com`
    - `.sandbox.lightning.force.com`
    - `.sandbox.my.salesforce-setup.com`
- **Scratch org** (badge “DX”) when hostname ends with:
    - `.scratch.my.salesforce.com`
    - `.scratch.lightning.force.com`
    - `.scratch.my.salesforce-setup.com`
- Otherwise it’s treated as **prod/normal**.

Implementation:

- Classification: `SFCF.getSalesforceEnvironmentKindFromHostname()` in `src/functions.js`
- Switch-based selection: `getFaviconTemplateConfigForHostname()` in `content_script.js`

If your sandbox/scratch hostnames follow a different pattern (e.g. `mydomain--dev.lightning.force.com`), you can extend the detection helpers.

## How Colors Are Generated

When no override is set for an org key, the extension generates a stable color:

1. Hash the org key with **FNV-1a 32-bit**
2. Map hash to a hue (0–359)
3. Convert HSL → RGB → hex `#rrggbb`

Implementation:

- Hash: `SFCF.hashStringFNV1a32()`
- HSL→hex: `SFCF.convertHslToHexColor()`
- Full mapping: `SFCF.getDeterministicHexColorForKey()`

## Overrides (Options UI)

Overrides are stored in **one** storage key:

- `storage.local.domainColors`: an object mapping `orgKey -> "#rrggbb"`

### Open the Options Page

In Firefox:

1. Open `about:addons`
2. Find “Salesforce Colored Favicons”
3. Click **Preferences** / **Options**

### Add / Update an Override

- Enter the org key (for example `acme` or `acme--sandbox`)
- Enter a hex color like `#ff8800`
- Save

The Options page also shows a table of your current overrides.

## How the Favicon Is Applied

At runtime, the content script:

1. Determines the org key and effective color
2. Selects a template (prod / sandbox / scratch)
3. Replaces `__COLOR__` in the SVG template
4. Injects a `<link rel="icon">` pointing at a **data URL**
5. Also generates a PNG data URL fallback via `<canvas>`

Files:

- Main orchestration: `content_script.js`
- Helpers/utilities: `src/functions.js`
- SVG templates:
    - `assets/base-favicon.svg`
    - `assets/sandbox-favicon.svg`
    - `assets/scratch-favicon.svg`

## Privacy

- Uses only `storage.local` to store your overrides.
- Does not send data anywhere.
- Does not capture page content.

## Development / Loading in Firefox

This repo is a plain WebExtension (no build step).

### Load Temporarily

1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Select `manifest.json` from this folder
4. Open a Salesforce page and observe the favicon

### Reload After Changes

In the same `about:debugging` page:

- Click **Reload** on the extension entry.

## Troubleshooting

### “The favicon doesn’t change”

- Make sure the page URL matches one of the supported host patterns.
- Reload the extension via `about:debugging`.
- Hard refresh the tab.
- Some Salesforce pages can momentarily reinsert their own icons; the observer should reapply within ~150ms.

### “Sandbox/scratch badge doesn’t show”

- Confirm the hostname ends with one of the `.sandbox.*` / `.scratch.*` suffixes listed above.
- If your org uses a different convention, extend detection in `src/functions.js`.

### “My override doesn’t apply”

- Overrides are keyed by **org key** (hostname prefix after stripping suffix).
- Ensure the override is in `#rrggbb` format.

## Extending (Add a New Variant)

The code is intentionally structured to make this easy.

1. Add a new SVG template to `assets/` with a `__COLOR__` placeholder.
2. Add the asset to `web_accessible_resources` in `manifest.json`.
3. Add hostname detection in `src/functions.js` (or expand `getSalesforceEnvironmentKindFromHostname()`).
4. Add a new `case` to `getFaviconTemplateConfigForHostname()` in `content_script.js`.

## Project Structure

- `manifest.json` – MV3 manifest and injection rules
- `src/functions.js` – shared helper functions (exposed as `globalThis.SFCF`)
- `content_script.js` – main logic (decides color + injects favicon)
- `options/` – Options UI for managing overrides
- `assets/` – favicon SVG templates
