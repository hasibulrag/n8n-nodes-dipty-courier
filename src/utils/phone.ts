import { CourierValidationError } from './errors';

/** Bangladeshi mobile number in local format: 01 + operator digit (3-9) + 8 digits. */
const BD_MOBILE_REGEX = /^01[3-9]\d{8}$/;

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';

function toAsciiDigits(value: string): string {
	return value.replace(/[০-৯]/g, (digit) => String(BENGALI_DIGITS.indexOf(digit)));
}

/**
 * Normalise a Bangladeshi mobile number to the 11-digit local format `01XXXXXXXXX`.
 *
 * Accepts, for example: `+8801712345678`, `8801712345678`, `008801712345678`,
 * `01712-345678`, `+880 1712 345 678`, `1712345678` and Bengali digits.
 *
 * Returns `undefined` for empty input. Throws `CourierValidationError` when the
 * value cannot be turned into a valid Bangladeshi mobile number.
 */
export function normalizeBdPhone(input: unknown, fieldLabel = 'Phone number'): string | undefined {
	if (input === undefined || input === null) return undefined;
	const original = String(input).trim();
	if (original === '') return undefined;

	let digits = toAsciiDigits(original).replace(/[\s\-().]/g, '');

	if (digits.startsWith('+')) digits = digits.slice(1);
	if (!/^\d+$/.test(digits)) {
		throw new CourierValidationError(
			`${fieldLabel} "${original}" contains invalid characters. Use digits only, e.g. 01712345678.`,
		);
	}

	if (digits.startsWith('00880')) digits = digits.slice(4);
	else if (digits.startsWith('880')) digits = digits.slice(2);
	else if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`;

	if (!BD_MOBILE_REGEX.test(digits)) {
		throw new CourierValidationError(
			`${fieldLabel} "${original}" is not a valid Bangladeshi mobile number. ` +
				'Expected 11 digits starting with 013–019, e.g. 01712345678 or +8801712345678.',
		);
	}

	return digits;
}

/** Same as `normalizeBdPhone`, but fails when the value is empty. */
export function requireBdPhone(input: unknown, fieldLabel = 'Phone number'): string {
	const phone = normalizeBdPhone(input, fieldLabel);
	if (phone === undefined) {
		throw new CourierValidationError(`${fieldLabel} is required.`);
	}
	return phone;
}
