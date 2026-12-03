/**
 * Pathao Courier Merchant API endpoints.
 *
 * Checked against Pathao's official Merchant API documentation
 * (December 2026). Tested in Sandbox; Live testing pending.
 * Cross-checked: pathao-merchant-sdk (npm), routexpress-bd (npm),
 * enuenan/pathao-courier and codeboxr/pathao-courier (PHP).
 *
 * All paths below were confirmed against the Pathao sandbox.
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
	cityList: `${API}/city-list`,
	zoneList: (cityId: number) => `${API}/cities/${cityId}/zone-list`,
	areaList: (zoneId: number) => `${API}/zones/${zoneId}/area-list`,
	/** GET lists stores (paginated); POST creates a store (Pathao approves it, ~1 hour). */
	stores: `${API}/stores`,
	orders: `${API}/orders`,
	/** Body: `{ orders: [...] }`. Pathao answers 202 and processes the batch asynchronously. */
	bulkOrders: `${API}/orders/bulk`,
	orderInfo: (consignmentId: string) => `${API}/orders/${encodeURIComponent(consignmentId)}/info`,
	pricePlan: `${API}/merchant/price-plan`,
} as const;

/** Pathao numeric codes. */
export const PATHAO_DELIVERY_TYPE = { normal: 48, onDemand: 12 } as const;
export const PATHAO_ITEM_TYPE = { document: 1, parcel: 2 } as const;
