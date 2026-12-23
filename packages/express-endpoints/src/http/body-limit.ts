const UNITS: Record<string, number> = { b: 1, k: 1024, kb: 1024, m: 1024 ** 2, mb: 1024 ** 2, g: 1024 ** 3, gb: 1024 ** 3 };

/** The body size limit, in bytes or as text like `"500kb"`, `"1mb"` (same as Express). `Infinity` means no limit. */
export type BodyLimit = number | string;

const MB = 1024 ** 2;

export const DEFAULT_BODY_LIMIT = {
    json: MB,
    urlencoded: MB,
    text: MB,
    multipart: 15 * MB,
    raw: 15 * MB
} as const;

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
