import type { IDataObject } from 'n8n-workflow';

import { requireBdPhone, normalizeBdPhone } from '../../utils/phone';
import { CourierValidationError } from '../../utils/errors';
import type { CourierListItem, CreateOrderInput, CreateStoreInput, PriceInput } from '../types';
import { PATHAO_DELIVERY_TYPE, PATHAO_ITEM_TYPE } from './endpoints';

/*
 * Conversion between courier-agnostic inputs and Pathao payloads.
 * Field names and limits come from the community SDKs listed in endpoints.ts.
 */

const LIMITS = {
	recipientName: { min: 3, max: 100 },
	recipientAddress: { min: 10, max: 220 },
	itemWeight: { min: 0.5, max: 10 },
	storeName: { min: 3, max: 50 },
	storeContactName: { min: 3, max: 50 },
	storeAddress: { min: 15, max: 120 },
} as const;

function isRecord(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requirePositiveInteger(value: unknown, label: string): number {
	const num = Number(value);
	if (!Number.isInteger(num) || num <= 0) {
		throw new CourierValidationError(
			`${label} must be a positive whole number (got "${String(value)}").`,
		);
	}
	return num;
}

function optionalPositiveInteger(value: unknown, label: string): number | undefined {
	if (value === undefined || value === null || value === '' || value === 0) return undefined;
	return requirePositiveInteger(value, label);
}

function requireTextLength(value: unknown, label: string, min: number, max: number): string {
	const text = String(value ?? '').trim();
	if (text.length < min || text.length > max) {
		throw new CourierValidationError(
			`${label} must be between ${min} and ${max} characters (got ${text.length}).`,
		);
	}
	return text;
}

function validateWeight(value: unknown): number {
	const weight = Number(value);
	const { min, max } = LIMITS.itemWeight;
	if (!Number.isFinite(weight) || weight < min || weight > max) {
		throw new CourierValidationError(
			`Item Weight must be between ${min} and ${max} kg (got "${String(value)}").`,
		);
	}
	return weight;
}

function optionalText(value: unknown): string | undefined {
	const text = String(value ?? '').trim();
	return text === '' ? undefined : text;
}

/** Remove undefined values so Pathao does not receive empty keys. */
function compact(payload: IDataObject): IDataObject {
	return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
}

export function toPathaoOrderPayload(input: CreateOrderInput): IDataObject {
	const amount = Number(input.amountToCollect);
	if (!Number.isInteger(amount) || amount < 0) {
		throw new CourierValidationError(
			`Amount to Collect must be a whole number of Taka, 0 or more (got "${String(input.amountToCollect)}").`,
		);
	}

	return compact({
		store_id: requirePositiveInteger(input.storeId, 'Store'),
		merchant_order_id: optionalText(input.merchantOrderId),
		recipient_name: requireTextLength(
			input.recipientName,
			'Recipient Name',
			LIMITS.recipientName.min,
			LIMITS.recipientName.max,
		),
		recipient_phone: requireBdPhone(input.recipientPhone, 'Recipient Phone'),
		recipient_secondary_phone: normalizeBdPhone(
			input.recipientSecondaryPhone,
			'Recipient Secondary Phone',
		),
		recipient_address: requireTextLength(
			input.recipientAddress,
			'Recipient Address',
			LIMITS.recipientAddress.min,
			LIMITS.recipientAddress.max,
		),
		recipient_city: optionalPositiveInteger(input.recipientCityId, 'Recipient City'),
		recipient_zone: optionalPositiveInteger(input.recipientZoneId, 'Recipient Zone'),
		recipient_area: optionalPositiveInteger(input.recipientAreaId, 'Recipient Area'),
		delivery_type: PATHAO_DELIVERY_TYPE[input.deliveryType],
		item_type: PATHAO_ITEM_TYPE[input.itemType],
		special_instruction: optionalText(input.specialInstruction),
		item_quantity: requirePositiveInteger(input.itemQuantity, 'Item Quantity'),
		item_weight: validateWeight(input.itemWeight),
		item_description: optionalText(input.itemDescription),
		amount_to_collect: amount,
	});
}

export function toPathaoStorePayload(input: CreateStoreInput): IDataObject {
	return compact({
		name: requireTextLength(input.name, 'Store Name', LIMITS.storeName.min, LIMITS.storeName.max),
		contact_name: requireTextLength(
			input.contactName,
			'Contact Name',
			LIMITS.storeContactName.min,
			LIMITS.storeContactName.max,
		),
		contact_number: requireBdPhone(input.contactNumber, 'Contact Number'),
		secondary_contact: normalizeBdPhone(input.secondaryContact, 'Secondary Contact'),
		otp_number: normalizeBdPhone(input.otpNumber, 'OTP Number'),
		address: requireTextLength(
			input.address,
			'Store Address',
			LIMITS.storeAddress.min,
			LIMITS.storeAddress.max,
		),
		city_id: requirePositiveInteger(input.cityId, 'City'),
		zone_id: requirePositiveInteger(input.zoneId, 'Zone'),
		area_id: requirePositiveInteger(input.areaId, 'Area'),
	});
}

export function toPathaoPricePayload(input: PriceInput): IDataObject {
	return {
		store_id: requirePositiveInteger(input.storeId, 'Store'),
		item_type: PATHAO_ITEM_TYPE[input.itemType],
		delivery_type: PATHAO_DELIVERY_TYPE[input.deliveryType],
		item_weight: validateWeight(input.itemWeight),
		recipient_city: requirePositiveInteger(input.recipientCityId, 'Recipient City'),
		recipient_zone: requirePositiveInteger(input.recipientZoneId, 'Recipient Zone'),
	};
}

/**
 * Pathao wraps payloads as `{ message, code, data }`; lists sit in `data.data`.
 * Accept a few shapes so a small envelope change does not break the node.
 */
export function extractList(body: unknown): IDataObject[] {
	if (Array.isArray(body)) return body.filter(isRecord);
	if (!isRecord(body)) return [];
	const data = body.data;
	if (Array.isArray(data)) return data.filter(isRecord);
	if (isRecord(data) && Array.isArray(data.data)) return data.data.filter(isRecord);
	return [];
}

export function extractObject(body: unknown): IDataObject {
	if (!isRecord(body)) return { result: body as IDataObject[keyof IDataObject] };
	return isRecord(body.data) ? body.data : body;
}

/** Pagination info for the store list (`data.current_page` / `data.last_page`). */
export function extractPagination(body: unknown): { currentPage?: number; lastPage?: number } {
	if (!isRecord(body) || !isRecord(body.data)) return {};
	const current = Number(body.data.current_page);
	const last = Number(body.data.last_page);
	return {
		currentPage: Number.isFinite(current) ? current : undefined,
		lastPage: Number.isFinite(last) ? last : undefined,
	};
}

/** Map a raw Pathao record to `{ id, name, raw }` using the given key names. */
export function toListItems(
	records: IDataObject[],
	idKey: string,
	nameKey: string,
): CourierListItem[] {
	return records
		.map((raw) => ({ id: Number(raw[idKey]), name: String(raw[nameKey] ?? ''), raw }))
		.filter((item) => Number.isFinite(item.id));
}
