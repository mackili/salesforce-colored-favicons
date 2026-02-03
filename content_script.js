/*
	Salesforce Colored Favicons (Firefox)
	- Colors favicon based on Salesforce custom domain / org hostname
	- Stable (deterministic) color per org key via hashing
	- Optional per-domain overrides via storage
	- Re-applies on SPA/head mutations (Lightning often replaces favicons)
*/

(function () {
	"use strict";
	const SFCF = globalThis.SFCF;
	if (!SFCF) {
		// If helpers failed to load, do nothing (prevents breaking the page).
		return;
	}

	const API = SFCF.getWebExtensionApi();

	const STORAGE_KEY = "domainColors";
	const ICON_ID_SVG = "sfcf-favicon-svg";
	const ICON_ID_PNG = "sfcf-favicon-png";
	const BASE_FAVICON_PATH = "assets/base-favicon.svg";
	const SANDBOX_FAVICON_PATH = "assets/sandbox-favicon.svg";
	const SCRATCH_FAVICON_PATH = "assets/scratch-favicon.svg";

	const DEFAULT_SVG_TEMPLATE = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-opacity="0.25"/>
    </filter>
  </defs>

  <rect width="64" height="64" rx="14" fill="transparent"/>
  <g filter="url(#s)">
    <path
      fill="__COLOR__"
      d="M24.5 46c-6.2 0-11.2-4.8-11.2-10.8 0-5.4 4-9.9 9.3-10.7C24.6 19 29.4 15 35.3 15c7.1 0 12.9 5.6 13.2 12.6 3.2 1.6 5.3 4.9 5.3 8.7 0 5.6-4.7 9.7-10.4 9.7H24.5z"
    />
    <path
      fill="#ffffff"
      opacity="0.9"
      d="M25 40.6c-3.8 0-6.9-2.9-6.9-6.5 0-3.2 2.4-5.9 5.7-6.4.6-3.3 3.5-5.9 7.1-5.9 4.3 0 7.7 3.4 7.9 7.7 2 .9 3.2 2.9 3.2 5.2 0 3.3-2.8 5.9-6.3 5.9H25z"
    />
  </g>
</svg>
`;

	const DEFAULT_SANDBOX_SVG_TEMPLATE = `<?xml version="1.0" encoding="utf-8"?>
<svg fill="#000000" width="64" height="64" viewBox="0 0 32 32" version="1.1" xmlns="http://www.w3.org/2000/svg">
	<style>
		text {
			font-family: "Courier New", monospace;
			fill: #ffffff;
			font-weight: 800;
			font-size: 5px;
		}
	</style>
	<path fill="__COLOR__" d="M13.515 7.793c0.954-1.003 2.3-1.628 3.791-1.628 0.001 0 0.003 0 0.004 0h-0c1.971 0.026 3.681 1.116 4.585 2.721l0.014 0.027c0.749-0.354 1.627-0.561 2.553-0.561 0.023 0 0.045 0 0.067 0l-0.003-0c3.559 0.045 6.426 2.941 6.426 6.505 0 3.572-2.879 6.472-6.444 6.506l-0.003 0c-0.453-0.006-0.892-0.053-1.317-0.137l0.046 0.008c-0.81 1.459-2.342 2.43-4.1 2.43-0.004 0-0.009 0-0.013-0h0.001c-0.748-0.007-1.454-0.179-2.086-0.48l0.030 0.013c-0.84 1.943-2.74 3.278-4.952 3.278-2.304 0-4.269-1.448-5.036-3.484l-0.012-0.037c-0.279 0.061-0.599 0.096-0.927 0.096-0.035 0-0.071-0-0.106-0.001l0.005 0c-2.76-0.014-4.991-2.254-4.991-5.015 0-0.011 0-0.023 0-0.034v0.002c0-0.001 0-0.001 0-0.002 0-1.854 0.996-3.476 2.482-4.36l0.023-0.013c-0.307-0.674-0.486-1.461-0.486-2.29 0-0.004 0-0.008 0-0.011v0.001c0.003-3.199 2.596-5.792 5.795-5.795h0c0.006-0 0.014-0 0.021-0 1.867 0 3.531 0.872 4.605 2.231l0.009 0.012z"></path>
	<text x="16" y="16" text-anchor="middle" dominant-baseline="middle" paint-order="stroke" stroke="rgba(0,0,0,0.25)" stroke-width="0.8">Sandbox</text>
</svg>
`;

	const DEFAULT_SCRATCH_SVG_TEMPLATE = `<?xml version="1.0" encoding="utf-8"?>
<svg fill="#000000" width="64" height="64" viewBox="0 0 32 32" version="1.1" xmlns="http://www.w3.org/2000/svg">
	<style>
		text {
			font-family: "Courier New", monospace;
			fill: #ffffff;
			font-weight: 800;
			font-size: 10px;
		}
	</style>
	<path fill="__COLOR__" d="M13.515 7.793c0.954-1.003 2.3-1.628 3.791-1.628 0.001 0 0.003 0 0.004 0h-0c1.971 0.026 3.681 1.116 4.585 2.721l0.014 0.027c0.749-0.354 1.627-0.561 2.553-0.561 0.023 0 0.045 0 0.067 0l-0.003-0c3.559 0.045 6.426 2.941 6.426 6.505 0 3.572-2.879 6.472-6.444 6.506l-0.003 0c-0.453-0.006-0.892-0.053-1.317-0.137l0.046 0.008c-0.81 1.459-2.342 2.43-4.1 2.43-0.004 0-0.009 0-0.013-0h0.001c-0.748-0.007-1.454-0.179-2.086-0.48l0.030 0.013c-0.84 1.943-2.74 3.278-4.952 3.278-2.304 0-4.269-1.448-5.036-3.484l-0.012-0.037c-0.279 0.061-0.599 0.096-0.927 0.096-0.035 0-0.071-0-0.106-0.001l0.005 0c-2.76-0.014-4.991-2.254-4.991-5.015 0-0.011 0-0.023 0-0.034v0.002c0-0.001 0-0.001 0-0.002 0-1.854 0.996-3.476 2.482-4.36l0.023-0.013c-0.307-0.674-0.486-1.461-0.486-2.29 0-0.004 0-0.008 0-0.011v0.001c0.003-3.199 2.596-5.792 5.795-5.795h0c0.006-0 0.014-0 0.021-0 1.867 0 3.531 0.872 4.605 2.231l0.009 0.012z"></path>
	<text x="16" y="16" text-anchor="middle" dominant-baseline="middle" paint-order="stroke" stroke="rgba(0,0,0,0.25)" stroke-width="0.8">DX</text>
</svg>
`;

	/** @type {Map<string, Promise<string>>} */
	const cachedSvgTemplatePromisesByKind = new Map();
	let cachedOverrides = null;
	let lastAppliedSignature = null;

	/**
	 * Chooses which favicon template to use for a given hostname.
	 *
	 * This is intentionally switch-based to make adding new variants easy.
	 *
	 * @param {string} hostname
	 * @returns {{ kind: "prod" | "sandbox" | "scratch", assetPath: string, defaultTemplate: string }}
	 */
	function getFaviconTemplateConfigForHostname(hostname) {
		const kind =
			typeof SFCF.getSalesforceEnvironmentKindFromHostname === "function"
				? SFCF.getSalesforceEnvironmentKindFromHostname(hostname)
				: "prod";
		switch (kind) {
			case "scratch":
				return {
					kind,
					assetPath: SCRATCH_FAVICON_PATH,
					defaultTemplate: DEFAULT_SCRATCH_SVG_TEMPLATE,
				};
			case "sandbox":
				return {
					kind,
					assetPath: SANDBOX_FAVICON_PATH,
					defaultTemplate: DEFAULT_SANDBOX_SVG_TEMPLATE,
				};
			case "prod":
			default:
				return {
					kind: "prod",
					assetPath: BASE_FAVICON_PATH,
					defaultTemplate: DEFAULT_SVG_TEMPLATE,
				};
		}
	}

	/**
	 * Loads domain->color overrides from storage.local (cached).
	 *
	 * @returns {Promise<Record<string, string>>}
	 */
	async function loadDomainColorOverrides() {
		if (cachedOverrides) return cachedOverrides;
		const result = await SFCF.getFromStorageLocal(API, STORAGE_KEY);
		cachedOverrides =
			result && typeof result[STORAGE_KEY] === "object"
				? result[STORAGE_KEY]
				: {};
		return cachedOverrides;
	}

	/**
	 * Loads the correct SVG favicon template for this hostname.
	 *
	 * Cached per environment kind (prod/sandbox/scratch) to avoid the "first call wins" bug.
	 *
	 * @param {string} hostname
	 * @returns {Promise<string>}
	 */
	async function getSvgTemplate(hostname) {
		const config = getFaviconTemplateConfigForHostname(hostname);
		const existing = cachedSvgTemplatePromisesByKind.get(config.kind);
		if (existing) return existing;

		const promise = (async () => {
			try {
				const url = API.runtime.getURL(config.assetPath);
				const response = await fetch(url);
				if (!response.ok)
					throw new Error("Failed to load svg template");
				const text = await response.text();
				if (!text.includes("__COLOR__")) return config.defaultTemplate;
				return text;
			} catch {
				return config.defaultTemplate;
			}
		})();

		cachedSvgTemplatePromisesByKind.set(config.kind, promise);
		return promise;
	}

	async function applyFaviconNow() {
		const hostname = window.location.hostname;
		const templateConfig = getFaviconTemplateConfigForHostname(hostname);
		const orgKey = SFCF.getOrgKeyFromHostname(hostname);
		const overrides = await loadDomainColorOverrides();

		let color =
			overrides && typeof overrides[orgKey] === "string"
				? overrides[orgKey]
				: null;
		if (!SFCF.isValidHexColor(color)) {
			color = SFCF.getDeterministicHexColorForKey(orgKey);
		}

		const signature = `${templateConfig.kind}|${orgKey}|${color}`;
		if (
			signature === lastAppliedSignature &&
			document.getElementById(ICON_ID_SVG)
		) {
			return;
		}
		lastAppliedSignature = signature;

		await SFCF.ensureDocumentHeadExists();
		SFCF.removeStandardFavicons([ICON_ID_SVG, ICON_ID_PNG]);

		const template = await getSvgTemplate(hostname);
		const svgText = template.replace(/__COLOR__/g, color);
		const svgHref = SFCF.svgTextToDataUrl(svgText);
		SFCF.upsertFaviconLinkElement({
			elementId: ICON_ID_SVG,
			href: svgHref,
			mimeType: "image/svg+xml",
		});

		// PNG fallback (some contexts prefer it)
		try {
			const pngHref = await SFCF.convertSvgTextToPngDataUrl(svgText, 64);
			SFCF.upsertFaviconLinkElement({
				elementId: ICON_ID_PNG,
				href: pngHref,
				mimeType: "image/png",
				sizes: "64x64",
			});
		} catch {
			// Ignore; SVG still works in Firefox.
		}
	}

	const scheduleApply = SFCF.createDebouncedFunction(() => {
		applyFaviconNow().catch(() => {});
	}, 150);

	function attachObservers() {
		// Lightning / Salesforce frequently mutates <head> and rel=icon
		const attach = () => {
			if (!document.documentElement) return;
			const observer = new MutationObserver((mutations) => {
				for (const m of mutations) {
					if (m.type !== "childList" && m.type !== "attributes")
						continue;
					scheduleApply();
					break;
				}
			});
			observer.observe(document.documentElement, {
				subtree: true,
				childList: true,
				attributes: true,
				attributeFilter: ["href", "rel"],
			});
		};

		if (document.readyState === "loading") {
			document.addEventListener("DOMContentLoaded", attach, {
				once: true,
			});
		} else {
			attach();
		}
	}

	function attachStorageListener() {
		if (!API.storage || !API.storage.onChanged) return;
		try {
			API.storage.onChanged.addListener((changes, areaName) => {
				if (areaName !== "local") return;
				if (!changes || !changes[STORAGE_KEY]) return;
				cachedOverrides = changes[STORAGE_KEY].newValue || {};
				lastAppliedSignature = null;
				scheduleApply();
			});
		} catch {
			// ignore
		}
	}

	// Kick off
	applyFaviconNow().catch(() => {});
	attachObservers();
	attachStorageListener();
})();
