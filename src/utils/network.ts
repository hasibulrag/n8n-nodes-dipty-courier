/** Timeout for every courier HTTP request, in milliseconds. */
export const REQUEST_TIMEOUT_MS = 30_000;

/** Network error codes where the connection was never established, so the request never reached the courier. */
const NOT_SENT_CODES = new Set([
	'ECONNREFUSED',
	'ENOTFOUND',
	'EAI_AGAIN',
	'ENETUNREACH',
	'EHOSTUNREACH',
]);

/** Other transient network error codes (the request may have reached the courier). */
const TRANSIENT_CODES = new Set([
	'ECONNRESET',
	'EPIPE',
	'ETIMEDOUT',
	'ESOCKETTIMEDOUT',
	'ECONNABORTED',
]);

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
	return typeof value === 'object' && value !== null;
}

/** The error and its `cause` chain (n8n wraps axios errors). */
function errorChain(error: unknown): UnknownRecord[] {
	const chain: UnknownRecord[] = [];
	let current: unknown = error;
	for (let depth = 0; depth < 4 && isRecord(current); depth++) {
		chain.push(current);
		current = current.cause;
	}
	return chain;
}

function errorCodes(error: unknown): string[] {
	return errorChain(error)
		.map((entry) => entry.code)
		.filter((code): code is string => typeof code === 'string');
}

/** True when the request was aborted because the courier did not answer in time. */
export function isTimeoutError(error: unknown): boolean {
	return errorChain(error).some((entry) => {
		const code = typeof entry.code === 'string' ? entry.code : '';
		const message = typeof entry.message === 'string' ? entry.message : '';
		return (
			code === 'ECONNABORTED' ||
			code === 'ETIMEDOUT' ||
			code === 'ESOCKETTIMEDOUT' ||
			/timeout|timed out/i.test(message)
		);
	});
}

/** True when the connection failed before the request was sent. */
export function isNotSentError(error: unknown): boolean {
	return errorCodes(error).some((code) => NOT_SENT_CODES.has(code));
}

/** True for any network-level failure (no HTTP response). */
export function isNetworkError(error: unknown): boolean {
	return (
		isTimeoutError(error) ||
		errorCodes(error).some((code) => NOT_SENT_CODES.has(code) || TRANSIENT_CODES.has(code))
	);
}

/**
 * Whether a failed request may be retried once.
 * - GET: retry on any network error or timeout.
 * - Other methods (e.g. creating an order): retry only when the request never
 *   reached the courier, so a retry cannot create a duplicate.
 */
export function shouldRetry(method: string, error: unknown): boolean {
	if (method.toUpperCase() === 'GET') return isNetworkError(error);
	return isNotSentError(error);
}
