(function () {
	"use strict";

	const API = typeof browser !== "undefined" ? browser : chrome;
	const STORAGE_KEY = "domainColors";

	const domainEl = document.getElementById("domain");
	const colorEl = document.getElementById("color");
	const colorPickerEl = document.getElementById("colorPicker");
	const saveEl = document.getElementById("save");
	const clearEl = document.getElementById("clear");
	const overridesBodyEl = document.getElementById("overridesBody");
	const overridesEmptyEl = document.getElementById("overridesEmpty");
	const statusEl = document.getElementById("status");

	function setStatus(text) {
		statusEl.textContent = text;
		if (!text) return;
		setTimeout(() => {
			if (statusEl.textContent === text) statusEl.textContent = "";
		}, 2000);
	}

	function normalizeDomainKey(value) {
		return String(value || "")
			.trim()
			.toLowerCase();
	}

	function normalizeHexColor(value) {
		const v = String(value || "").trim();
		return v;
	}

	function isValidHexColor(value) {
		return /^#[0-9a-fA-F]{6}$/.test(String(value || "").trim());
	}

	function storageGet(key) {
		return new Promise((resolve) => {
			API.storage.local.get(key, (result) => resolve(result || {}));
		});
	}

	function storageSet(obj) {
		return new Promise((resolve) => {
			API.storage.local.set(obj, () => resolve());
		});
	}

	async function loadOverrides() {
		const result = await storageGet(STORAGE_KEY);
		const overrides =
			result && typeof result[STORAGE_KEY] === "object"
				? result[STORAGE_KEY]
				: {};
		return overrides || {};
	}

	function renderOverridesTable(overrides) {
		overridesBodyEl.innerHTML = "";
		const entries = Object.entries(overrides).sort((a, b) =>
			a[0].localeCompare(b[0]),
		);
		if (entries.length === 0) {
			overridesEmptyEl.hidden = false;
			return;
		}
		overridesEmptyEl.hidden = true;

		for (const [domain, color] of entries) {
			const tr = document.createElement("tr");

			const tdDomain = document.createElement("td");
			tdDomain.className = "tdDomain";
			tdDomain.textContent = domain;

			const tdSwatch = document.createElement("td");
			const swatch = document.createElement("span");
			swatch.className = "swatch";
			swatch.style.background = color;
			swatch.title = color;
			tdSwatch.appendChild(swatch);

			const tdHex = document.createElement("td");
			tdHex.className = "tdHex";
			tdHex.textContent = color;

			const tdActions = document.createElement("td");
			tdActions.className = "tdActions";

			const editBtn = document.createElement("button");
			editBtn.className = "btn small";
			editBtn.type = "button";
			editBtn.textContent = "Edit";
			editBtn.addEventListener("click", () => {
				domainEl.value = domain;
				colorEl.value = color;
				if (isValidHexColor(color)) colorPickerEl.value = color;
				setStatus("Ready to save");
			});

			const del = document.createElement("button");
			del.className = "btn small";
			del.type = "button";
			del.textContent = "Remove";
			del.addEventListener("click", async () => {
				const next = await loadOverrides();
				delete next[domain];
				await storageSet({ [STORAGE_KEY]: next });
				renderOverridesTable(next);
				setStatus("Removed");
			});

			tdActions.appendChild(editBtn);
			tdActions.appendChild(del);

			tr.appendChild(tdDomain);
			tr.appendChild(tdSwatch);
			tr.appendChild(tdHex);
			tr.appendChild(tdActions);
			overridesBodyEl.appendChild(tr);
		}
	}

	function escapeHtml(str) {
		return String(str)
			.replaceAll("&", "&amp;")
			.replaceAll("<", "&lt;")
			.replaceAll(">", "&gt;")
			.replaceAll('"', "&quot;")
			.replaceAll("'", "&#039;");
	}

	async function refresh() {
		const overrides = await loadOverrides();
		console.log(overrides);
		renderOverridesTable(overrides);
	}

	colorPickerEl.addEventListener("input", () => {
		colorEl.value = colorPickerEl.value;
	});

	colorEl.addEventListener("input", () => {
		const v = normalizeHexColor(colorEl.value);
		if (isValidHexColor(v)) colorPickerEl.value = v;
	});

	saveEl.addEventListener("click", async () => {
		const domain = normalizeDomainKey(domainEl.value);
		const color = normalizeHexColor(colorEl.value);
		if (!domain) {
			setStatus("Enter a domain key");
			return;
		}
		if (!isValidHexColor(color)) {
			setStatus("Enter a valid hex color");
			return;
		}

		const overrides = await loadOverrides();
		overrides[domain] = color;
		await storageSet({ [STORAGE_KEY]: overrides });
		await refresh();
		setStatus("Saved");
	});

	clearEl.addEventListener("click", async () => {
		await storageSet({ [STORAGE_KEY]: {} });
		await refresh();
		setStatus("Cleared");
	});

	refresh().catch(() => {});
})();
