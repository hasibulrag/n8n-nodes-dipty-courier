import type {
	IDataObject,
	IExecuteFunctions,
	INode,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { COURIERS, getCourierAdapter } from '../../src/couriers/registry';
import type {
	CourierAdapter,
	CourierListItem,
	CreateOrderInput,
	CreateStoreInput,
	DeliveryType,
	ItemType,
	PriceInput,
} from '../../src/couriers/types';
import { CourierApiError, CourierValidationError } from '../../src/utils/errors';
import { locationFields, locationOperations } from './descriptions/LocationDescription';
import { orderFields, orderOperations } from './descriptions/OrderDescription';
import { storeFields, storeOperations } from './descriptions/StoreDescription';
import {
	getAreas,
	getAreasOptional,
	getCities,
	getCitiesOptional,
	getStores,
	getZones,
	getZonesOptional,
} from './methods/loadOptions';

/*
 * Programmatic style is needed (not declarative) because of: token
 * pre-authentication shared with dependent dropdowns,
 * batching for bulk orders, phone normalisation and custom error shaping.
 */

function toNodeError(node: INode, error: unknown, itemIndex?: number): Error {
	if (error instanceof CourierApiError) {
		return new NodeApiError(
			node,
			(error.responseBody ?? { message: error.message }) as JsonObject,
			{
				message: error.message,
				description: error.description,
				httpCode: error.httpCode !== undefined ? String(error.httpCode) : undefined,
				itemIndex,
			},
		);
	}
	if (error instanceof CourierValidationError) {
		return new NodeOperationError(node, error.message, { itemIndex });
	}
	if (error instanceof NodeApiError || error instanceof NodeOperationError) return error;
	return new NodeOperationError(node, error as Error, { itemIndex });
}

function optionalId(value: unknown): number | undefined {
	const num = Number(value);
	return value === '' || value === undefined || !Number.isFinite(num) || num <= 0 ? undefined : num;
}

function readCreateInput(context: IExecuteFunctions, i: number): CreateOrderInput {
	const additional = context.getNodeParameter('additionalFields', i, {}) as IDataObject;
	return {
		storeId: Number(context.getNodeParameter('storeId', i)),
		recipientName: context.getNodeParameter('recipientName', i) as string,
		recipientPhone: context.getNodeParameter('recipientPhone', i) as string,
		recipientAddress: context.getNodeParameter('recipientAddress', i) as string,
		deliveryType: context.getNodeParameter('deliveryType', i) as DeliveryType,
		itemType: context.getNodeParameter('itemType', i) as ItemType,
		itemQuantity: context.getNodeParameter('itemQuantity', i) as number,
		itemWeight: context.getNodeParameter('itemWeight', i) as number,
		amountToCollect: context.getNodeParameter('amountToCollect', i) as number,
		recipientCityId: optionalId(context.getNodeParameter('cityId', i, '')),
		recipientZoneId: optionalId(context.getNodeParameter('zoneId', i, '')),
		recipientAreaId: optionalId(context.getNodeParameter('areaId', i, '')),
		merchantOrderId: additional.merchantOrderId as string | undefined,
		recipientSecondaryPhone: additional.recipientSecondaryPhone as string | undefined,
		itemDescription: additional.itemDescription as string | undefined,
		specialInstruction: additional.specialInstruction as string | undefined,
	};
}

function readStoreInput(context: IExecuteFunctions, i: number): CreateStoreInput {
	const additional = context.getNodeParameter('storeAdditionalFields', i, {}) as IDataObject;
	return {
		name: context.getNodeParameter('storeName', i) as string,
		contactName: context.getNodeParameter('contactName', i) as string,
		contactNumber: context.getNodeParameter('contactNumber', i) as string,
		address: context.getNodeParameter('storeAddress', i) as string,
		cityId: Number(context.getNodeParameter('cityId', i)),
		zoneId: Number(context.getNodeParameter('zoneId', i)),
		areaId: Number(context.getNodeParameter('areaId', i)),
		secondaryContact: additional.secondaryContact as string | undefined,
		otpNumber: additional.otpNumber as string | undefined,
	};
}

function readPriceInput(context: IExecuteFunctions, i: number): PriceInput {
	return {
		storeId: Number(context.getNodeParameter('storeId', i)),
		deliveryType: context.getNodeParameter('deliveryType', i) as DeliveryType,
		itemType: context.getNodeParameter('itemType', i) as ItemType,
		itemWeight: context.getNodeParameter('itemWeight', i) as number,
		recipientCityId: Number(context.getNodeParameter('cityId', i)),
		recipientZoneId: Number(context.getNodeParameter('zoneId', i)),
	};
}

function limitList(context: IExecuteFunctions, i: number, list: CourierListItem[]): IDataObject[] {
	const returnAll = context.getNodeParameter('returnAll', i, false) as boolean;
	const limited = returnAll
		? list
		: list.slice(0, context.getNodeParameter('limit', i, 50) as number);
	return limited.map((item) => item.raw);
}

async function runListOperation(
	context: IExecuteFunctions,
	adapter: CourierAdapter,
	operation: string,
	i: number,
): Promise<IDataObject[]> {
	switch (operation) {
		case 'listCities':
			return limitList(context, i, await adapter.listCities());
		case 'listZones':
			return limitList(
				context,
				i,
				await adapter.listZones(Number(context.getNodeParameter('cityId', i))),
			);
		case 'listAreas':
			return limitList(
				context,
				i,
				await adapter.listAreas(Number(context.getNodeParameter('zoneId', i))),
			);
		case 'listStores':
			return limitList(context, i, await adapter.listStores());
		default:
			throw new NodeOperationError(context.getNode(), `Unsupported operation "${operation}".`, {
				itemIndex: i,
			});
	}
}

async function runBulkCreate(
	context: IExecuteFunctions,
	adapter: CourierAdapter,
	itemCount: number,
): Promise<INodeExecutionData[]> {
	const returnData: INodeExecutionData[] = [];
	const batchSize = Math.max(1, Math.floor(context.getNodeParameter('batchSize', 0, 50) as number));

	for (let start = 0; start < itemCount; start += batchSize) {
		const indexes = Array.from(
			{ length: Math.min(batchSize, itemCount - start) },
			(_, k) => start + k,
		);
		const pairedItem = indexes.map((item) => ({ item }));
		try {
			const inputs = indexes.map((i) => readCreateInput(context, i));
			const result = await adapter.bulkCreateOrders(inputs);
			returnData.push({
				json: { ...result, firstInputItem: start + 1, lastInputItem: start + indexes.length },
				pairedItem,
			});
		} catch (error) {
			if (error instanceof Error && /^Order \d+:/.test(error.message)) {
				error.message = `${error.message} (batch starting at input item ${start + 1})`;
			}
			if (context.continueOnFail()) {
				returnData.push({ json: { error: (error as Error).message }, pairedItem });
				continue;
			}
			throw toNodeError(context.getNode(), error, start);
		}
	}
	return returnData;
}

export class DiptyCourier implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Dipty Courier',
		name: 'diptyCourier',
		icon: { light: 'file:diptyCourier.svg', dark: 'file:diptyCourier.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Create and track deliveries with Bangladeshi courier services (Pathao)',
		defaults: { name: 'Dipty Courier' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'diptyCourierPathaoApi',
				required: true,
				displayOptions: { show: { courier: ['pathao'] } },
			},
		],
		properties: [
			{
				displayName: 'Courier',
				name: 'courier',
				type: 'options',
				noDataExpression: true,
				options: Object.entries(COURIERS).map(([value, def]) => ({ name: def.displayName, value })),
				default: 'pathao',
				description: 'The courier service to use',
			},
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Location', value: 'location' },
					{ name: 'Order', value: 'order' },
					{ name: 'Store', value: 'store' },
				],
				default: 'order',
			},
			...orderOperations,
			...orderFields,
			...locationOperations,
			...locationFields,
			...storeOperations,
			...storeFields,
		],
	};

	methods = {
		loadOptions: {
			getCities,
			getCitiesOptional,
			getZones,
			getZonesOptional,
			getAreas,
			getAreasOptional,
			getStores,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const courier = this.getNodeParameter('courier', 0) as string;
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		let adapter: CourierAdapter;
		try {
			adapter = await getCourierAdapter(this, courier);
		} catch (error) {
			throw toNodeError(this.getNode(), error);
		}

		if (resource === 'order' && operation === 'bulkCreate') {
			return [await runBulkCreate(this, adapter, items.length)];
		}

		// Store and city lists do not depend on the input item, so fetch them once.
		// Running them per item multiplied the output (e.g. 3 input items x Limit 3 = 9).
		if (
			(resource === 'store' && operation === 'listStores') ||
			(resource === 'location' && operation === 'listCities')
		) {
			try {
				const results = await runListOperation(this, adapter, operation, 0);
				return [results.map((json) => ({ json, pairedItem: { item: 0 } }))];
			} catch (error) {
				if (this.continueOnFail()) {
					return [[{ json: { error: (error as Error).message }, pairedItem: { item: 0 } }]];
				}
				throw toNodeError(this.getNode(), error, 0);
			}
		}

		const returnData: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				let results: IDataObject[];
				if (resource === 'order' && operation === 'create') {
					results = [await adapter.createOrder(readCreateInput(this, i))];
				} else if (resource === 'order' && operation === 'getStatus') {
					const consignmentId = String(this.getNodeParameter('consignmentId', i)).trim();
					if (consignmentId === '') {
						throw new NodeOperationError(this.getNode(), 'Consignment ID is required.', {
							itemIndex: i,
						});
					}
					results = [await adapter.getOrderStatus(consignmentId)];
				} else if (resource === 'store' && operation === 'createStore') {
					results = [await adapter.createStore(readStoreInput(this, i))];
				} else if (resource === 'order' && operation === 'calculatePrice') {
					results = [await adapter.calculatePrice(readPriceInput(this, i))];
				} else {
					results = await runListOperation(this, adapter, operation, i);
				}
				returnData.push(...results.map((json) => ({ json, pairedItem: { item: i } })));
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw toNodeError(this.getNode(), error, i);
			}
		}
		return [returnData];
	}
}
