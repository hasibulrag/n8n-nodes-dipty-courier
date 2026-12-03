import type { INodeProperties } from 'n8n-workflow';

import { returnAllAndLimit } from './shared';

export const storeOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['store'] } },
		options: [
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

export const storeFields: INodeProperties[] = [...returnAllAndLimit({ resource: ['store'] })];
