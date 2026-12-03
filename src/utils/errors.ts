import type { IDataObject } from 'n8n-workflow';

import { isTimeoutError, REQUEST_TIMEOUT_MS } from './network';

/** Input problem detected before anything is sent to the courier. */
export class CourierValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'CourierValidationError';
	}
}

/** Wrap any error as a CourierValidationError whose message starts with `prefix`. */
export function prefixedValidationError(error: unknown, prefix: string): CourierValidationError {
	const reason = error instanceof Error ? error.message : String(error);
	return new CourierValidationError(`${prefix}${reason}`);
}

/** Courier API call failed. `message` is already human readable. */
export class CourierApiError extends Error {
	readonly httpCode?: number;

	readonly description?: string;

	readonly responseBody?: IDataObject;

	constructor(
		message: string,
		options: { httpCode?: number; description?: string; responseBody?: IDataObject } = {},
	) {
		super(message);
		this.name = 'CourierApiError';
		this.httpCode = options.httpCode;
		this.description = options.description;
		this.responseBody = options.responseBody;
	}
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseMaybeJson(value: unknown): unknown {
	if (typeof value !== 'string') return value;
	try {
		return JSON.parse(value) as unknown;
	} catch {
		return value;
	}
}

/**
 * n8n wraps HTTP failures in different shapes depending on version
 * (NodeApiError with `cause`, axios errors, request-style errors).
 * Pull out the HTTP status and response body from whichever shape we get.
 */
export function extractHttpErrorDetails(error: unknown): { status?: number; body?: unknown } {
	const candidates: unknown[] = [error];
	if (isRecord(error) && error.cause !== undefined) candidates.push(error.cause);

	let status: number | undefined;
	let body: unknown;

	for (const candidate of candidates) {
		if (!isRecord(candidate)) continue;
		const response = isRecord(candidate.response) ? candidate.response : undefined;

		const statusValue =
			response?.status ?? response?.statusCode ?? candidate.httpCode ?? candidate.statusCode;
		if (status === undefined && statusValue !== undefined && !Number.isNaN(Number(statusValue))) {
			status = Number(statusValue);
		}

		const bodyValue = response?.data ?? response?.body ?? candidate.error;
		if (body === undefined && bodyValue !== undefined) {
			body = parseMaybeJson(bodyValue);
		}
	}

	return { status, body };
}

/**
 * Turn a validation `errors` object such as
 * `{ recipient_phone: ['The recipient phone must be 11 characters.'] }`
 * into `recipient_phone: The recipient phone must be 11 characters.` lines.
 */
export function formatFieldErrors(errors: unknown): string[] {
	if (!isRecord(errors)) {
		if (Array.isArray(errors)) return errors.map((entry) => String(entry));
		return [];
	}
	return Object.entries(errors).map(([field, value]) => {
		const messages = Array.isArray(value) ? value.map((entry) => String(entry)) : [String(value)];
		return `${field}: ${messages.join(' ')}`;
	});
}

/**
 * Build a clear, human-readable `CourierApiError` from a failed HTTP call.
 * `courierName` is used in messages, e.g. "Pathao".
 */
export function toCourierApiError(
	error: unknown,
	courierName: string,
	action: string,
): CourierApiError | CourierValidationError {
	if (error instanceof CourierApiError || error instanceof CourierValidationError) {
		return error;
	}

	const { status, body } = extractHttpErrorDetails(error);
	const bodyRecord = isRecord(body) ? body : undefined;
	const apiMessage =
		bodyRecord && typeof bodyRecord.message === 'string' ? bodyRecord.message.trim() : '';
	const fieldErrors = formatFieldErrors(bodyRecord?.errors);
	const details = fieldErrors.length > 0 ? fieldErrors.join('\n') : undefined;
	const responseBody = bodyRecord as IDataObject | undefined;

	if (status === 401 || status === 403) {
		return new CourierApiError(
			`${courierName} rejected the credentials while trying to ${action} (HTTP ${status}).`,
			{
				httpCode: status,
				description:
					'Check Client ID, Client Secret, Username (email) and Password, and make sure the ' +
					'Environment (Sandbox / Live) matches the account these credentials belong to.',
				responseBody,
			},
		);
	}

	if (status === 422 || status === 400) {
		return new CourierApiError(
			`${courierName} rejected the request to ${action}: ${apiMessage || 'validation failed'}.`,
			{
				httpCode: status,
				description: details ?? 'Check the field values you sent.',
				responseBody,
			},
		);
	}

	if (status === 404) {
		return new CourierApiError(
			`${courierName} could not find what was requested while trying to ${action} (HTTP 404).`,
			{
				httpCode: status,
				description:
					apiMessage || 'Check the ID you used (for example the consignment ID or store ID).',
				responseBody,
			},
		);
	}

	if (status === 429) {
		return new CourierApiError(`${courierName} is rate limiting requests (HTTP 429).`, {
			httpCode: status,
			description: 'Too many requests. Wait a little and try again, or slow the workflow down.',
			responseBody,
		});
	}

	if (status !== undefined && status >= 500) {
		return new CourierApiError(
			`${courierName} had a server error while trying to ${action} (HTTP ${status}).`,
			{
				httpCode: status,
				description: apiMessage || 'This is usually temporary. Try again in a few minutes.',
				responseBody,
			},
		);
	}

	if (status !== undefined) {
		return new CourierApiError(
			`${courierName} returned HTTP ${status} while trying to ${action}${apiMessage ? `: ${apiMessage}` : ''}.`,
			{ httpCode: status, description: details, responseBody },
		);
	}

	const rawMessage = error instanceof Error ? error.message : String(error);
	if (isTimeoutError(error)) {
		return new CourierApiError(
			`${courierName} did not respond in time while trying to ${action}, please try again.`,
			{
				description:
					`No answer within ${REQUEST_TIMEOUT_MS / 1000} seconds. ${courierName} may be slow right now. ` +
					'If you were creating orders, check the merchant panel before retrying so they are not created twice.',
			},
		);
	}
	return new CourierApiError(`Could not reach ${courierName} while trying to ${action}.`, {
		description: `Check your internet connection and the selected Environment. Details: ${rawMessage}`,
	});
}
