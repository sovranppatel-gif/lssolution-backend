const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Recursively clones & strips MongoDB operator keys ($...) and prototype-pollution keys.
 */
export function sanitizeValue(input) {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeValue(item));
  }

  if (input && typeof input === "object" && !(input instanceof Date)) {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (FORBIDDEN_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
        continue;
      }
      clean[key] = sanitizeValue(value);
    }
    return clean;
  }

  if (typeof input === "string") {
    return input.replace(/\0/g, "").trim();
  }

  return input;
}

/**
 * Mutates an existing Express query/params object safely in-place (Express 5 compatible).
 */
export function sanitizeObjectInPlace(target) {
  if (!target || typeof target !== "object") return target;
  for (const key of Object.keys(target)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
      delete target[key];
      continue;
    }
    const val = target[key];
    if (typeof val === "string") {
      target[key] = val.replace(/\0/g, "").trim();
    } else if (val && typeof val === "object") {
      target[key] = sanitizeValue(val);
    }
  }
  return target;
}

/**
 * Escapes user input for safe usage inside MongoDB $regex filters.
 */
export function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
