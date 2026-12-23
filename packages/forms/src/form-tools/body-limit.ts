const UNITS: Record<string, number> = { b: 1, k: 1024, kb: 1024, m: 1024 ** 2, mb: 1024 ** 2, g: 1024 ** 3, gb: 1024 ** 3 };
const DEFAULT_BODY_LIMIT = 15 * 1024 ** 2;

/** A size in bytes or as text like `"500kb"`, `"15mb"` (same as Express). `Infinity` means no limit. */
export type BodyLimit = number | string;

export function parseBodyLimit(limit: BodyLimit): number {
    if (typeof limit === 'number') {
        if (Number.isNaN(limit) || limit < 0) {
            throw new TypeError(`Invalid body limit ${limit}`);
        }
        return limit;
    }

    const match = /^\s*(\d+(?:\.\d+)?)\s*(b|kb?|mb?|gb?)?\s*$/i.exec(limit);
    if (!match) {
        throw new TypeError(`Invalid body limit "${limit}", use a number of bytes or text like "500kb" or "15mb"`);
    }
    return Math.floor(Number(match[1]) * UNITS[(match[2] ?? 'b').toLowerCase()]);
}

/** The `forms.bodyLimit` in bytes, set once by `astroForms()` */
export let formBodyLimit = DEFAULT_BODY_LIMIT;

export function setFormBodyLimit(limit?: BodyLimit) {
    return formBodyLimit = limit == null ? DEFAULT_BODY_LIMIT : parseBodyLimit(limit);
}
