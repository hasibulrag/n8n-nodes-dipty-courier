import type { INodeProperties } from 'n8n-workflow';

import {
	areaField,
	cityField,
	deliveryTypeOptions,
	itemTypeOptions,
	storeField,
	zoneField,
} from './shared';

const CREATE_OPS = ['create', 'bulkCreate'];

export const orderOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['order'] } },
		options: [
			{
				name: 'Bulk Create',
				value: 'bulkCreate',
				description: 'Create one order per input item, sent to the courier in batches',
				action: 'Create orders in bulk',
			},
			{
				name: 'Calculate Price',
				value: 'calculatePrice',
				description: 'Calculate the delivery charge for a parcel',
				action: 'Calculate delivery price',
			},
			{
				name: 'Create',
				value: 'create',
				description: 'Create a delivery order',
				action: 'Create an order',
			},
			{
				name: 'Get Status',
				value: 'getStatus',
				description: 'Get the current status of an order by consignment ID',
				action: 'Get order status',
			},
		],
		default: 'create',
	},
];

const createFields: INodeProperties[] = [
	storeField({ resource: ['order'], operation: CREATE_OPS }),
	{
		displayName: 'Recipient Name',
		name: 'recipientName',
		type: 'string',
		required: true,
		default: '',
		description: 'Full name of the customer (3–100 characters)',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Recipient Phone',
		name: 'recipientPhone',
		type: 'string',
		required: true,
		default: '',
		placeholder: '01712345678',
		description:
			'Bangladeshi mobile number. Formats like +8801712345678, 8801712345678 or 01712-345678 are converted to 01712345678 automatically.',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Recipient Address',
		name: 'recipientAddress',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 2 },
		description: 'Full delivery address (10–220 characters)',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Delivery Type',
		name: 'deliveryType',
		type: 'options',
		options: deliveryTypeOptions,
		default: 'normal',
		description: 'Normal delivery or faster on-demand delivery',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Item Type',
		name: 'itemType',
		type: 'options',
		options: itemTypeOptions,
		default: 'parcel',
		description: 'Whether the shipment is a document or a parcel',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Item Quantity',
		name: 'itemQuantity',
		type: 'number',
		typeOptions: { minValue: 1, numberPrecision: 0 },
		required: true,
		default: 1,
		description: 'Number of items in the parcel',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Item Weight (Kg)',
		name: 'itemWeight',
		type: 'number',
		typeOptions: { minValue: 0.5, maxValue: 10, numberPrecision: 2 },
		required: true,
		default: 0.5,
		description: 'Parcel weight in kilograms (0.5–10)',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		displayName: 'Amount to Collect (BDT)',
		name: 'amountToCollect',
		type: 'number',
		typeOptions: { minValue: 0, numberPrecision: 0 },
		required: true,
		default: 0,
		description: 'Cash on delivery amount in Taka. Use 0 for prepaid orders.',
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
	},
	{
		...cityField({ resource: ['order'], operation: CREATE_OPS }, false),
		hint: 'Optional. If empty, the courier may detect it from the address.',
	},
	zoneField({ resource: ['order'], operation: CREATE_OPS }, false),
	areaField({ resource: ['order'], operation: CREATE_OPS }, false),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['order'], operation: CREATE_OPS } },
		options: [
			{
				displayName: 'Item Description',
				name: 'itemDescription',
				type: 'string',
				default: '',
				description: 'What is inside the parcel',
			},
			{
				displayName: 'Merchant Order ID',
				name: 'merchantOrderId',
				type: 'string',
				default: '',
				description: 'Your own order reference, e.g. the WooCommerce or Shopify order number',
			},
			{
				displayName: 'Recipient Secondary Phone',
				name: 'recipientSecondaryPhone',
				type: 'string',
				default: '',
				placeholder: '01812345678',
				description: 'Alternative Bangladeshi mobile number, normalised like the main phone',
			},
			{
				displayName: 'Special Instruction',
				name: 'specialInstruction',
				type: 'string',
				default: '',
				description: 'Note for the delivery agent',
			},
		],
	},
	{
		displayName: 'Batch Size',
		name: 'batchSize',
		type: 'number',
		typeOptions: { minValue: 1, numberPrecision: 0 },
		default: 50,
		description: 'How many orders to send to the courier in one bulk request',
		displayOptions: { show: { resource: ['order'], operation: ['bulkCreate'] } },
	},
];

const getStatusFields: INodeProperties[] = [
	{
		displayName: 'Consignment ID',
		name: 'consignmentId',
		type: 'string',
		required: true,
		default: '',
		description: 'The consignment ID returned when the order was created',
		displayOptions: { show: { resource: ['order'], operation: ['getStatus'] } },
	},
];

const priceFields: INodeProperties[] = [
	storeField({ resource: ['order'], operation: ['calculatePrice'] }),
	{
		displayName: 'Delivery Type',
		name: 'deliveryType',
		type: 'options',
		options: deliveryTypeOptions,
		default: 'normal',
		description: 'Normal delivery or faster on-demand delivery',
		displayOptions: { show: { resource: ['order'], operation: ['calculatePrice'] } },
	},
	{
		displayName: 'Item Type',
		name: 'itemType',
		type: 'options',
		options: itemTypeOptions,
		default: 'parcel',
		description: 'Whether the shipment is a document or a parcel',
		displayOptions: { show: { resource: ['order'], operation: ['calculatePrice'] } },
	},
	{
		displayName: 'Item Weight (Kg)',
		name: 'itemWeight',
		type: 'number',
		typeOptions: { minValue: 0.5, maxValue: 10, numberPrecision: 2 },
		required: true,
		default: 0.5,
		description: 'Parcel weight in kilograms (0.5–10)',
		displayOptions: { show: { resource: ['order'], operation: ['calculatePrice'] } },
	},
	cityField({ resource: ['order'], operation: ['calculatePrice'] }, true),
	zoneField({ resource: ['order'], operation: ['calculatePrice'] }, true),
];

export const orderFields: INodeProperties[] = [...createFields, ...getStatusFields, ...priceFields];
