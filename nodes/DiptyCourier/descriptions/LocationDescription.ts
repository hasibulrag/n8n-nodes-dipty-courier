import type { INodeProperties } from 'n8n-workflow';

import { cityField, returnAllAndLimit, zoneField } from './shared';

export const locationOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['location'] } },
		options: [
			{
				name: 'List Areas',
				value: 'listAreas',
				description: 'List the delivery areas inside a zone',
				action: 'List areas',
			},
			{
				name: 'List Cities',
				value: 'listCities',
				description: 'List the cities the courier delivers to',
				action: 'List cities',
			},
			{
				name: 'List Zones',
				value: 'listZones',
				description: 'List the zones inside a city',
				action: 'List zones',
			},
		],
		default: 'listCities',
	},
];

export const locationFields: INodeProperties[] = [
	cityField({ resource: ['location'], operation: ['listZones', 'listAreas'] }, true),
	zoneField({ resource: ['location'], operation: ['listAreas'] }, true),
	...returnAllAndLimit({ resource: ['location'] }),
];
