/**
 * PHASE 2 — NOT IMPLEMENTED YET.
 *
 * Placeholder types for the future "Dipty Courier Trigger" node that will
 * receive Pathao order status webhooks. Nothing imports this file yet.
 *
 * Community SDKs disagree on webhook details, so these must be verified
 * against the official Pathao merchant docs before building the trigger:
 * - Handshake event `webhook_integration`, expected to be answered with HTTP 202.
 * - `X-Pathao-Merchant-Webhook-Integration-Secret`: request header vs response header.
 * - `X-PATHAO-Signature`: plain secret vs HMAC-SHA256 of the body.
 */

/** Event names listed by the pathao-merchant-sdk (unverified). */
export type PathaoWebhookEvent =
	| 'webhook_integration'
	| 'order.created'
	| 'order.updated'
	| 'order.pickup-requested'
	| 'order.assigned-for-pickup'
	| 'order.picked'
	| 'order.pickup-failed'
	| 'order.pickup-cancelled'
	| 'order.at-the-sorting-hub'
	| 'order.in-transit'
	| 'order.received-at-last-mile-hub'
	| 'order.assigned-for-delivery'
	| 'order.delivered'
	| 'order.partial-delivery'
	| 'order.returned'
	| 'order.delivery-failed'
	| 'order.on-hold'
	| 'order.paid'
	| 'order.paid-return'
	| 'order.exchanged'
	| 'order.return-id-created'
	| 'order.return-in-transit'
	| 'order.returned-to-merchant'
	| 'store.created'
	| 'store.updated';

/** Payload fields seen in community SDK docs (unverified). */
export interface PathaoWebhookPayload {
	event: PathaoWebhookEvent;
	consignment_id?: string;
	merchant_order_id?: string;
	store_id?: number;
	order_status?: string;
	order_status_slug?: string;
	delivery_fee?: number;
	collected_amount?: number;
	invoice_id?: string;
	reason?: string;
	updated_at?: string;
	timestamp?: string;
	[key: string]: unknown;
}
