import type { INodeProperties } from 'n8n-workflow';

import { areaField, cityField, returnAllAndLimit, zoneField } from './shared';

export const storeOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['store'] } },
		options: [
			{
				name: 'Create',
				value: 'createStore',
				description: 'Create a pickup store (the courier approves it, usually within about 1 hour)',
				action: 'Create a store',
			},
			{
				name: 'List',
				value: 'listStores',
				description: 'List the pickup stores in your merchant account',
				action: 'List stores',
			},
		],
		default: 'listStores',
	},
];

const CREATE = { resource: ['store'], operation: ['createStore'] };

export const storeFields: INodeProperties[] = [
	{
		displayName: 'Store Name',
		name: 'storeName',
		type: 'string',
		required: true,
		default: '',
		description: 'Name of the pickup store (3–50 characters)',
		displayOptions: { show: CREATE },
	},
	{
		displayName: 'Contact Name',
		name: 'contactName',
		type: 'string',
		required: true,
		default: '',
		description: 'Contact person at the store (3–50 characters)',
		displayOptions: { show: CREATE },
	},
	{
		displayName: 'Contact Number',
		name: 'contactNumber',
		type: 'string',
		required: true,
		default: '',
		placeholder: '01712345678',
		description: 'Bangladeshi mobile number, normalised to 01XXXXXXXXX',
		displayOptions: { show: CREATE },
	},
	{
		displayName: 'Store Address',
		name: 'storeAddress',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 2 },
		description: 'Full pickup address (15–120 characters)',
		displayOptions: { show: CREATE },
	},
	cityField(CREATE, true),
	zoneField(CREATE, true),
	areaField(CREATE, true),
	{
		displayName: 'Additional Fields',
		name: 'storeAdditionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: CREATE },
		options: [
			{
				displayName: 'OTP Number',
				name: 'otpNumber',
				type: 'string',
				default: '',
				placeholder: '01712345678',
				description: 'Bangladeshi mobile number that receives pickup OTPs',
			},
			{
				displayName: 'Secondary Contact',
				name: 'secondaryContact',
				type: 'string',
				default: '',
				placeholder: '01812345678',
				description: 'Alternative Bangladeshi mobile number',
			},
		],
	},
	...returnAllAndLimit({ resource: ['store'], operation: ['listStores'] }),
];
