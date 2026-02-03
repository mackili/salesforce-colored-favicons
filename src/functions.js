/*
	Shared helper functions for the Salesforce Colored Favicons extension.

	Important:
	- This file is loaded as a classic (non-module) content script.
	- It exposes a single global namespace: globalThis.SFCF
	- Content scripts run in an isolated world, so this will not leak to the page itself.
*/

(function () {
	"use strict";

	/**
	 * Returns the WebExtension API object.
	 *
	 * @returns {typeof browser | typeof chrome}
	 */
	function getWebExtensionApi() {
		// Firefox provides `browser`, Chrome provides `chrome`.
		// In Firefox, `chrome` may also exist, so prefer `browser`.
		return typeof browser !== "undefined" ? browser : chrome;
	}

	/**
	 * Produces a stable "org key" for a Salesforce hostname.
	 *
	 * Examples:
	 * - "acme.lightning.force.com" -> "acme"
	 * - "acme--sandbox.my.salesforce.com" -> "acme--sandbox"
	 *
	 * @param {string} hostname The full hostname (e.g. window.location.hostname).
	 * @param {string[]} [knownSuffixes] Salesforce hostname suffixes to strip.
	 * @returns {string} The extracted org key, or "unknown".
	 */
	function getOrgKeyFromHostname(hostname, knownSuffixes) {
		const normalizedHostname = String(hostname || "")
			.toLowerCase()
			.trim();
		if (!normalizedHostname) return "unknown";

		const suffixes =
			Array.isArray(knownSuffixes) && knownSuffixes.length
				? knownSuffixes
				: [
						".my.salesforce.com",
						".lightning.force.com",
						".my.salesforce-setup.com",
					];

		for (const suffix of suffixes) {
			if (normalizedHostname.endsWith(suffix)) {
				const prefix = normalizedHostname.slice(0, -suffix.length);
				return prefix || normalizedHostname;
			}
		}

		return normalizedHostname;
	}

	/**
	 * Detects whether a hostname is a Salesforce sandbox domain.
	 *
	 * This targets the common sandbox host patterns:
	 * - *.sandbox.my.salesforce.com
	 * - *.sandbox.lightning.force.com
	 * - *.sandbox.my.salesforce-setup.com
	 *
	 * @param {string} hostname The hostname to check (e.g. window.location.hostname).
	 * @returns {boolean} True if this looks like a sandbox hostname.
	 */
	function isSalesforceSandboxHostname(hostname) {
		const normalizedHostname = String(hostname || "")
			.toLowerCase()
			.trim();
		if (!normalizedHostname) return false;
		return (
			normalizedHostname.endsWith(".sandbox.my.salesforce.com") ||
			normalizedHostname.endsWith(".sandbox.lightning.force.com") ||
			normalizedHostname.endsWith(".sandbox.my.salesforce-setup.com")
		);
	}

	/**
	 * Detects whether a hostname is a Salesforce scratch org domain.
	 *
	 * This targets the common scratch org host patterns:
	 * - *.scratch.my.salesforce.com
	 * - *.scratch.lightning.force.com
	 * - *.scratch.my.salesforce-setup.com
	 *
	 * @param {string} hostname The hostname to check (e.g. window.location.hostname).
	 * @returns {boolean} True if this looks like a scratch org hostname.
	 */
	function isSalesforceScratchHostname(hostname) {
		const normalizedHostname = String(hostname || "")
			.toLowerCase()
			.trim();
		if (!normalizedHostname) return false;
		return (
			normalizedHostname.endsWith(".scratch.my.salesforce.com") ||
			normalizedHostname.endsWith(".scratch.lightning.force.com") ||
			normalizedHostname.endsWith(".scratch.my.salesforce-setup.com")
		);
	}

	/**
	 * Classifies a Salesforce hostname into an environment kind.
	 *
	 * Intended usage: decide which favicon template to use.
	 *
	 * @param {string} hostname The hostname to classify.
	 * @returns {"scratch" | "sandbox" | "prod"} The environment kind.
	 */
	function getSalesforceEnvironmentKindFromHostname(hostname) {
		if (isSalesforceScratchHostname(hostname)) return "scratch";
		if (isSalesforceSandboxHostname(hostname)) return "sandbox";
		return "prod";
	}

	/**
	 * Computes an FNV-1a 32-bit hash for a string.
	 *
	 * @param {string} inputText Text to hash.
	 * @returns {number} Unsigned 32-bit hash.
	 */
	function hashStringFNV1a32(inputText) {
		const text = String(inputText || "");
		let hash = 0x811c9dc5;
		for (let index = 0; index < text.length; index++) {
			hash ^= text.charCodeAt(index);
			// 32-bit FNV-1a prime: 16777619
			hash =
				(hash +
					(hash << 1) +
					(hash << 4) +
					(hash << 7) +
					(hash << 8) +
					(hash << 24)) >>>
				0;
		}
		return hash >>> 0;
	}

	/**
	 * Converts an HSL color to a hex string ("#rrggbb").
	 *
	 * @param {number} hueDegrees Hue in degrees (0..360).
	 * @param {number} saturationPercent Saturation percentage (0..100).
	 * @param {number} lightnessPercent Lightness percentage (0..100).
	 * @returns {string} Hex color string.
	 */
	function convertHslToHexColor(
		hueDegrees,
		saturationPercent,
		lightnessPercent,
	) {
		let saturation = Number(saturationPercent);
		let lightness = Number(lightnessPercent);
		const hue = Number(hueDegrees);

		saturation /= 100;
		lightness /= 100;
		const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
		const huePrime = (((hue % 360) + 360) % 360) / 60;
		const x = chroma * (1 - Math.abs((huePrime % 2) - 1));

		let r1 = 0;
		let g1 = 0;
		let b1 = 0;
		if (huePrime >= 0 && huePrime < 1) {
			r1 = chroma;
			g1 = x;
		} else if (huePrime >= 1 && huePrime < 2) {
			r1 = x;
			g1 = chroma;
		} else if (huePrime >= 2 && huePrime < 3) {
			g1 = chroma;
			b1 = x;
		} else if (huePrime >= 3 && huePrime < 4) {
			g1 = x;
			b1 = chroma;
		} else if (huePrime >= 4 && huePrime < 5) {
			r1 = x;
			b1 = chroma;
		} else if (huePrime >= 5 && huePrime < 6) {
			r1 = chroma;
			b1 = x;
		}

		const m = lightness - chroma / 2;
		const red = Math.round((r1 + m) * 255);
		const green = Math.round((g1 + m) * 255);
		const blue = Math.round((b1 + m) * 255);

		return (
			"#" +
			[red, green, blue]
				.map((value) => {
					const hex = value.toString(16);
					return hex.length === 1 ? "0" + hex : hex;
				})
				.join("")
		);
	}

	/**
	 * Computes a stable hex color for a key.
	 *
	 * @param {string} keyText Stable key (e.g. org key).
	 * @param {number} [saturationPercent=78] Saturation percentage.
	 * @param {number} [lightnessPercent=44] Lightness percentage.
	 * @returns {string} Hex color string.
	 */
	function getDeterministicHexColorForKey(
		keyText,
		saturationPercent = 78,
		lightnessPercent = 44,
	) {
		const hash = hashStringFNV1a32(String(keyText || ""));
		const hueDegrees = hash % 360;
		return convertHslToHexColor(
			hueDegrees,
			saturationPercent,
			lightnessPercent,
		);
	}

	/**
	 * Validates a hex color ("#rrggbb").
	 *
	 * @param {string | null | undefined} hexColor Candidate hex color string.
	 * @returns {boolean} True if valid.
	 */
	function isValidHexColor(hexColor) {
		return /^#[0-9a-fA-F]{6}$/.test(String(hexColor || "").trim());
	}

	/**
	 * Reads a value from extension storage.local.
	 *
	 * @template T
	 * @param {typeof browser | typeof chrome} api WebExtension API.
	 * @param {string} key Storage key to retrieve.
	 * @returns {Promise<Record<string, T>>} The object returned from storage.get.
	 */
	function getFromStorageLocal(api, key) {
		return new Promise((resolve) => {
			try {
				api.storage.local.get(key, (result) => resolve(result || {}));
			} catch {
				resolve({});
			}
		});
	}

	/**
	 * Ensures `document.head` exists (useful at document_start).
	 *
	 * @returns {Promise<HTMLHeadElement>} Resolved document.head.
	 */
	function ensureDocumentHeadExists() {
		if (document.head) return Promise.resolve(document.head);
		return new Promise((resolve) => {
			const observer = new MutationObserver(() => {
				if (document.head) {
					observer.disconnect();
					resolve(document.head);
				}
			});
			observer.observe(document.documentElement, {
				childList: true,
				subtree: true,
			});
		});
	}

	/**
	 * Removes common favicon link elements (rel="icon" / "shortcut icon"),
	 * excluding any whose id is in `elementIdsToKeep`.
	 *
	 * @param {string[]} elementIdsToKeep IDs of favicon links to preserve.
	 * @returns {void}
	 */
	function removeStandardFavicons(elementIdsToKeep) {
		const keepIds = new Set(
			Array.isArray(elementIdsToKeep) ? elementIdsToKeep : [],
		);
		const linkElements = Array.from(document.querySelectorAll("link[rel]"));
		for (const linkElement of linkElements) {
			const rel = String(
				linkElement.getAttribute("rel") || "",
			).toLowerCase();
			if (!rel) continue;
			if (!rel.includes("icon")) continue;

			if (keepIds.has(linkElement.id)) continue;
			if (rel.includes("apple-touch")) continue;
			if (rel.includes("mask-icon")) continue;

			if (
				rel === "icon" ||
				rel === "shortcut icon" ||
				rel === "shortcut-icon"
			) {
				linkElement.remove();
			}
		}
	}

	/**
	 * Creates or updates a `<link rel="icon">` element.
	 *
	 * @param {{
	 *  elementId: string,
	 *  href: string,
	 *  mimeType?: string,
	 *  sizes?: string
	 * }} params Parameters for the favicon link.
	 * @returns {HTMLLinkElement} The updated link element.
	 */
	function upsertFaviconLinkElement(params) {
		const elementId = params.elementId;
		let linkElement = document.getElementById(elementId);
		if (!(linkElement instanceof HTMLLinkElement)) {
			linkElement = document.createElement("link");
			linkElement.id = elementId;
			linkElement.rel = "icon";
			(document.head || document.documentElement).appendChild(
				linkElement,
			);
		}

		if (params.mimeType) linkElement.type = params.mimeType;
		if (params.sizes) linkElement.sizes = params.sizes;
		linkElement.href = params.href;
		return linkElement;
	}

	/**
	 * Converts SVG markup into an SVG data URL.
	 *
	 * @param {string} svgText Raw SVG markup.
	 * @returns {string} Data URL suitable for a favicon href.
	 */
	function svgTextToDataUrl(svgText) {
		return (
			"data:image/svg+xml;charset=utf-8," +
			encodeURIComponent(String(svgText || ""))
		);
	}

	/**
	 * Converts SVG markup into a PNG data URL by drawing into a canvas.
	 *
	 * @param {string} svgText Raw SVG markup.
	 * @param {number} sizePixels Output size (e.g., 64).
	 * @returns {Promise<string>} PNG data URL.
	 */
	async function convertSvgTextToPngDataUrl(svgText, sizePixels) {
		const blob = new Blob([String(svgText || "")], {
			type: "image/svg+xml",
		});
		const objectUrl = URL.createObjectURL(blob);
		try {
			const image = new Image();
			image.decoding = "async";
			image.src = objectUrl;
			await new Promise((resolve, reject) => {
				image.onload = () => resolve(undefined);
				image.onerror = () => reject(new Error("Failed to decode SVG"));
			});

			const canvas = document.createElement("canvas");
			canvas.width = sizePixels;
			canvas.height = sizePixels;
			const ctx = canvas.getContext("2d");
			ctx.clearRect(0, 0, sizePixels, sizePixels);
			ctx.drawImage(image, 0, 0, sizePixels, sizePixels);
			return canvas.toDataURL("image/png");
		} finally {
			URL.revokeObjectURL(objectUrl);
		}
	}

	/**
	 * Creates a debounced wrapper function.
	 *
	 * @param {() => void} callback Function to run after the wait.
	 * @param {number} waitMilliseconds Debounce delay in ms.
	 * @returns {() => void} Debounced function.
	 */
	function createDebouncedFunction(callback, waitMilliseconds) {
		let timerId = null;
		return () => {
			if (timerId) clearTimeout(timerId);
			timerId = setTimeout(() => {
				timerId = null;
				callback();
			}, waitMilliseconds);
		};
	}

	globalThis.SFCF = {
		getWebExtensionApi,
		getOrgKeyFromHostname,
		isSalesforceSandboxHostname,
		isSalesforceScratchHostname,
		getSalesforceEnvironmentKindFromHostname,
		hashStringFNV1a32,
		convertHslToHexColor,
		getDeterministicHexColorForKey,
		isValidHexColor,
		getFromStorageLocal,
		ensureDocumentHeadExists,
		removeStandardFavicons,
		upsertFaviconLinkElement,
		svgTextToDataUrl,
		convertSvgTextToPngDataUrl,
		createDebouncedFunction,
	};
})();
