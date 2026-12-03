import type { IDataObject, IHttpRequestMethods } from 'n8n-workflow';

import { prefixedValidationError, toCourierApiError } from '../../utils/errors';
import type {
	CourierAdapter,
	CourierHttpClient,
	CourierListItem,
	CreateOrderInput,
	CreateStoreInput,
	PriceInput,
} from '../types';
import { PATHAO_PATHS } from './endpoints';
import {
	extractList,
	extractObject,
	extractPagination,
	toListItems,
	toPathaoOrderPayload,
	toPathaoPricePayload,
	toPathaoStorePayload,
} from './mappers';

/** Safety net for store pagination. */
const MAX_STORE_PAGES = 50;

export class PathaoAdapter implements CourierAdapter {
	readonly displayName = 'Pathao';

	constructor(private readonly http: CourierHttpClient) {}

	/** Call Pathao and convert any failure into a readable CourierApiError. */
	private async call(
		action: string,
		method: IHttpRequestMethods,
		path: string,
		options: { qs?: IDataObject; body?: IDataObject } = {},
	): Promise<unknown> {
		try {
			return await this.http.request({ method, path, ...options });
		} catch (error) {
			throw toCourierApiError(error, this.displayName, action);
		}
	}

	async listCities(): Promise<CourierListItem[]> {
		const body = await this.call('list cities', 'GET', PATHAO_PATHS.cityList);
		return toListItems(extractList(body), 'city_id', 'city_name');
	}

	async listZones(cityId: number): Promise<CourierListItem[]> {
		const body = await this.call('list zones', 'GET', PATHAO_PATHS.zoneList(cityId));
		return toListItems(extractList(body), 'zone_id', 'zone_name');
	}

	async listAreas(zoneId: number): Promise<CourierListItem[]> {
		const body = await this.call('list areas', 'GET', PATHAO_PATHS.areaList(zoneId));
		return toListItems(extractList(body), 'area_id', 'area_name');
	}

	async listStores(): Promise<CourierListItem[]> {
		const records: IDataObject[] = [];
		for (let page = 1; page <= MAX_STORE_PAGES; page++) {
			const body = await this.call('list stores', 'GET', PATHAO_PATHS.stores, { qs: { page } });
			const pageRecords = extractList(body);
			records.push(...pageRecords);
			const { currentPage, lastPage } = extractPagination(body);
			if (pageRecords.length === 0 || lastPage === undefined || (currentPage ?? page) >= lastPage) {
				break;
			}
		}
		return toListItems(records, 'store_id', 'store_name');
	}

	async createStore(input: CreateStoreInput): Promise<IDataObject> {
		const payload = toPathaoStorePayload(input);
		const body = await this.call('create the store', 'POST', PATHAO_PATHS.stores, {
			body: payload,
		});
		const record = typeof body === 'object' && body !== null ? (body as IDataObject) : {};
		return {
			...extractObject(body),
			message: record.message ?? 'Store creation request sent to Pathao.',
			note: 'Pathao reviews new stores. Approval usually takes about 1 hour; the store cannot be used for orders until then.',
		};
	}

	async createOrder(input: CreateOrderInput): Promise<IDataObject> {
		const payload = toPathaoOrderPayload(input);
		const body = await this.call('create the order', 'POST', PATHAO_PATHS.orders, {
			body: payload,
		});
		return extractObject(body);
	}

	async bulkCreateOrders(inputs: CreateOrderInput[]): Promise<IDataObject> {
		// Validate everything first so a bad row is reported before anything is sent.
		const orders = inputs.map((input, index) => {
			try {
				return toPathaoOrderPayload(input);
			} catch (error) {
				throw prefixedValidationError(error, `Order ${index + 1}: `);
			}
		});
		const body = await this.call('create the orders in bulk', 'POST', PATHAO_PATHS.bulkOrders, {
			body: { orders: orders as unknown as IDataObject[] },
		});
		const record = typeof body === 'object' && body !== null ? (body as IDataObject) : {};
		return {
			accepted: true,
			orderCount: orders.length,
			message: record.message ?? 'Bulk order request accepted by Pathao.',
			note: 'Pathao processes bulk orders asynchronously. Consignment IDs are not returned here.',
			response: record,
		};
	}

	async getOrderStatus(consignmentId: string): Promise<IDataObject> {
		const body = await this.call(
			`get the status of consignment ${consignmentId}`,
			'GET',
			PATHAO_PATHS.orderInfo(consignmentId),
		);
		return extractObject(body);
	}

	async calculatePrice(input: PriceInput): Promise<IDataObject> {
		const payload = toPathaoPricePayload(input);
		const body = await this.call('calculate the price', 'POST', PATHAO_PATHS.pricePlan, {
			body: payload,
		});
		return extractObject(body);
	}
}
