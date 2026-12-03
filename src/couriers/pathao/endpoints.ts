/**
 * Pathao Courier Merchant API endpoints.
 *
 * Endpoints sourced from community SDKs — verify against official Pathao
 * merchant API docs before Live use.
 * Cross-checked: pathao-merchant-sdk (npm), routexpress-bd (npm),
 * enuenan/pathao-courier and codeboxr/pathao-courier (PHP).
 *
 * Where the SDKs disagree, the path is a list: the first entry is tried
 * first and the next one is used only if the previous answered HTTP 404.
 * Remove the fallback once the correct path is confirmed on sandbox.
 */

export const PATHAO_BASE_URLS = {
	sandbox: 'https://courier-api-sandbox.pathao.com',
	live: 'https://api-hermes.pathao.com',
} as const;

export type PathaoEnvironment = keyof typeof PATHAO_BASE_URLS;

export function getPathaoBaseUrl(environment: unknown): string {
	return environment === 'live' ? PATHAO_BASE_URLS.live : PATHAO_BASE_URLS.sandbox;
}

const API = '/aladdin/api/v1';

export const PATHAO_PATHS = {
	issueToken: `${API}/issue-token`,
	/** SDKs disagree: `/city-list` (pathao-merchant-sdk, routexpress) vs `/countries/1/city-list` (codeboxr, enuenan). */
	cityList: [`${API}/city-list`, `${API}/countries/1/city-list`],
	zoneList: (cityId: number) => `${API}/cities/${cityId}/zone-list`,
	areaList: (zoneId: number) => `${API}/zones/${zoneId}/area-list`,
	stores: `${API}/stores`,
	orders: `${API}/orders`,
	/** Body: `{ orders: [...] }`. Pathao answers 202 and processes the batch asynchronously. */
	bulkOrders: `${API}/orders/bulk`,
	/** SDKs disagree: `/orders/{id}/info` (pathao-merchant-sdk, routexpress) vs `/orders/{id}` (codeboxr, enuenan). */
	orderInfo: (consignmentId: string) => [
		`${API}/orders/${encodeURIComponent(consignmentId)}/info`,
		`${API}/orders/${encodeURIComponent(consignmentId)}`,
	],
	pricePlan: `${API}/merchant/price-plan`,
} as const;

/** Pathao numeric codes. */
export const PATHAO_DELIVERY_TYPE = { normal: 48, onDemand: 12 } as const;
export const PATHAO_ITEM_TYPE = { document: 1, parcel: 2 } as const;
