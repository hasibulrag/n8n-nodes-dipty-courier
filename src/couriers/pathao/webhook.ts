/**
 * Pathao webhook helpers used by the "Dipty Courier Trigger" node.
 *
 * Facts from Pathao's official merchant panel docs (Developer API → Webhook
 * Integration), copied by the user on 2026-12-04:
 * - The merchant sets a Callback URL and a Secret and ticks the events.
 * - Integration handshake: Pathao POSTs `{"event":"webhook_integration"}` and
 *   expects HTTP 202 with the response header
 *   `X-Pathao-Merchant-Webhook-Integration-Secret: <value shown in the panel>`.
 * - Every request carries `X-PATHAO-Signature` = the Secret the merchant typed
 *   (a plain value, not an HMAC), with `Content-Type: application/json`.
 * - The endpoint must answer within 10 seconds.
 *
 * NOT documented: the per-event payload schema and the exact `event` strings.
 * Matching is therefore lenient (see `matchPathaoEvent`), and the raw body is
 * always passed through untouched. Verify against the first real event.
 */

/** Request header carrying the merchant's Secret (lower-cased, as Node.js delivers it). */
export const PATHAO_SIGNATURE_HEADER = 'x-pathao-signature';

/** Response header Pathao expects on every reply. */
export const PATHAO_INTEGRATION_RESPONSE_HEADER = 'X-Pathao-Merchant-Webhook-Integration-Secret';

/** HTTP status Pathao expects on every reply. */
export const PATHAO_WEBHOOK_ACCEPTED_STATUS = 202;

export interface PathaoWebhookEventDefinition {
	/** Display name, exactly as listed in the merchant panel. */
	name: string;
	/** Stable option value: the display name, compacted. */
	value: string;
	/**
	 * Extra compact keys that also mean this event. These come from the
	 * community `pathao-merchant-sdk` event list (for example `order.picked`)
	 * and are unverified.
	 */
	aliases?: string[];
}

/** Lower-case and remove spaces, underscores, dashes and dots. */
export function compactEventName(value: string): string {
	return value.toLowerCase().replace(/[\s_.-]+/g, '');
}

const define = (name: string, aliases?: string[]): PathaoWebhookEventDefinition => ({
	name,
	value: compactEventName(name),
	aliases,
});

/** Events listed in the merchant panel, in the panel's order. */
export const PATHAO_WEBHOOK_EVENTS: PathaoWebhookEventDefinition[] = [
	define('Order Created'),
	define('Order Updated'),
	define('Pickup Requested'),
	define('Assigned For Pickup'),
	define('Pickup', ['picked']),
	define('Pickup Failed'),
	define('Pickup Cancelled'),
	define('At the Sorting Hub'),
	define('In Transit'),
	define('Received at Last Mile Hub'),
	define('Assigned for Delivery'),
	define('Delivered'),
	define('Partial Delivery'),
	define('Return', ['returned']),
	define('Delivery Failed'),
	define('On Hold'),
	define('Payment Invoice', ['paid']),
	define('Paid Return'),
	define('Exchange', ['exchanged']),
	define('Store Created'),
	define('Store Updated'),
	define('Return Id Created'),
	define('Return In Transit'),
	define('Returned To Merchant'),
];

/** Option values of every panel event (the trigger's default: all events). */
export const PATHAO_WEBHOOK_EVENT_VALUES: string[] = PATHAO_WEBHOOK_EVENTS.map(
	(definition) => definition.value,
);

const HANDSHAKE_EVENT = compactEventName('webhook_integration');

export function isPathaoHandshake(event: unknown): boolean {
	return typeof event === 'string' && compactEventName(event) === HANDSHAKE_EVENT;
}

/**
 * Find the panel event for a raw `event` value. Case, spaces, underscores,
 * dashes and dots are ignored, and an `order` prefix is optional, so
 * `order.delivered`, `Delivered` and `delivered` all match "Delivered".
 */
export function matchPathaoEvent(event: unknown): PathaoWebhookEventDefinition | undefined {
	if (typeof event !== 'string' || event.trim() === '') return undefined;
	const compact = compactEventName(event);
	const candidates = [compact];
	if (compact.startsWith('order') && compact.length > 'order'.length) {
		candidates.push(compact.slice('order'.length));
	}
	for (const candidate of candidates) {
		const found = PATHAO_WEBHOOK_EVENTS.find(
			(definition) => definition.value === candidate || definition.aliases?.includes(candidate),
		);
		if (found !== undefined) return found;
	}
	return undefined;
}

/**
 * Constant-time string comparison, so the time taken does not reveal how
 * many leading characters of a guessed signature were right.
 */
export function constantTimeEquals(a: string, b: string): boolean {
	const length = Math.max(a.length, b.length);
	let diff = a.length ^ b.length;
	for (let i = 0; i < length; i++) {
		diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
	}
	return diff === 0;
}

/** True when the request's signature header equals the configured secret. */
export function isValidPathaoSignature(headerValue: unknown, secret: unknown): boolean {
	const expected = typeof secret === 'string' ? secret.trim() : '';
	if (expected === '') return false;
	const received = Array.isArray(headerValue) ? headerValue[0] : headerValue;
	if (typeof received !== 'string') return false;
	return constantTimeEquals(received.trim(), expected);
}

/** Helper fields lifted to the top level of the output item when found. */
export const PATHAO_WEBHOOK_HELPER_FIELDS = [
	'event',
	'consignment_id',
	'merchant_order_id',
	'order_status',
	'updated_at',
] as const;

/** Wrappers a payload might nest its data under (schema not documented). */
const NESTED_KEYS = ['data', 'payload', 'order'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Build the output item: the full raw body (nothing dropped or overwritten),
 * plus helper fields copied up from a nested wrapper when they are not
 * already at the top level, plus `eventName` and `receivedAt`.
 */
export function buildPathaoWebhookItem(
	body: unknown,
	receivedAt: string,
): Record<string, unknown> {
	const raw: Record<string, unknown> = isPlainObject(body) ? body : { body };
	const item: Record<string, unknown> = { ...raw };

	for (const field of PATHAO_WEBHOOK_HELPER_FIELDS) {
		if (item[field] !== undefined) continue;
		for (const key of NESTED_KEYS) {
			const nested = raw[key];
			if (isPlainObject(nested) && nested[field] !== undefined) {
				item[field] = nested[field];
				break;
			}
		}
	}

	if (item.eventName === undefined) item.eventName = matchPathaoEvent(item.event)?.name ?? null;
	if (item.receivedAt === undefined) item.receivedAt = receivedAt;
	return item;
}
