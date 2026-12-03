import type { IDataObject, IHttpRequestMethods } from 'n8n-workflow';

/**
 * Courier-agnostic types. Nothing in this file may mention a specific
 * courier's URLs or field names.
 */

export type DeliveryType = 'normal' | 'onDemand';

export type ItemType = 'document' | 'parcel';

/** A city, zone, area or store, normalised for dropdowns, with the courier's raw record kept. */
export interface CourierListItem {
	id: number;
	name: string;
	raw: IDataObject;
}

export interface CreateOrderInput {
	storeId: number;
	merchantOrderId?: string;
	recipientName: string;
	/** Any common BD format; adapters normalise it. */
	recipientPhone: string;
	recipientSecondaryPhone?: string;
	recipientAddress: string;
	recipientCityId?: number;
	recipientZoneId?: number;
	recipientAreaId?: number;
	deliveryType: DeliveryType;
	itemType: ItemType;
	itemQuantity: number;
	/** Kilograms. */
	itemWeight: number;
	itemDescription?: string;
	specialInstruction?: string;
	/** Cash on delivery amount in BDT. 0 for prepaid orders. */
	amountToCollect: number;
}

export interface CreateStoreInput {
	name: string;
	contactName: string;
	/** Any common BD format; adapters normalise it. */
	contactNumber: string;
	secondaryContact?: string;
	otpNumber?: string;
	address: string;
	cityId: number;
	zoneId: number;
	areaId: number;
}

export interface PriceInput {
	storeId: number;
	deliveryType: DeliveryType;
	itemType: ItemType;
	/** Kilograms. */
	itemWeight: number;
	recipientCityId: number;
	recipientZoneId: number;
}

/** Minimal HTTP client handed to adapters. Base URL and auth are already applied. */
export interface CourierHttpClient {
	request(options: {
		method: IHttpRequestMethods;
		path: string;
		qs?: IDataObject;
		body?: IDataObject;
	}): Promise<unknown>;
}

/**
 * Every courier implements this interface. The node only talks to it,
 * so adding Steadfast / RedX later means adding a new adapter, not
 * rewriting the node.
 */
export interface CourierAdapter {
	/** Human-readable courier name used in messages, e.g. "Pathao". */
	readonly displayName: string;

	listCities(): Promise<CourierListItem[]>;
	listZones(cityId: number): Promise<CourierListItem[]>;
	listAreas(zoneId: number): Promise<CourierListItem[]>;
	listStores(): Promise<CourierListItem[]>;
	/** Create a pickup store. The courier may need to approve it before use. */
	createStore(input: CreateStoreInput): Promise<IDataObject>;

	createOrder(input: CreateOrderInput): Promise<IDataObject>;
	/** Validates every order first, then sends them in one request. */
	bulkCreateOrders(inputs: CreateOrderInput[]): Promise<IDataObject>;
	getOrderStatus(consignmentId: string): Promise<IDataObject>;
	calculatePrice(input: PriceInput): Promise<IDataObject>;
}
