import type { INodeProperties } from 'n8n-workflow';

type Show = NonNullable<NonNullable<INodeProperties['displayOptions']>['show']>;

/** "Return All" + "Limit" pair for list operations. */
export function returnAllAndLimit(show: Show): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			displayOptions: { show },
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			typeOptions: { minValue: 1 },
			default: 50,
			description: 'Max number of results to return',
			displayOptions: { show: { ...show, returnAll: [false] } },
		},
	];
}

export function cityField(show: Show, required: boolean): INodeProperties {
	return {
		displayName: 'City Name or ID',
		name: 'cityId',
		type: 'options',
		typeOptions: { loadOptionsMethod: required ? 'getCities' : 'getCitiesOptional' },
		required,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show },
	};
}

export function zoneField(show: Show, required: boolean): INodeProperties {
	return {
		displayName: 'Zone Name or ID',
		name: 'zoneId',
		type: 'options',
		typeOptions: {
			loadOptionsMethod: required ? 'getZones' : 'getZonesOptional',
			loadOptionsDependsOn: ['cityId'],
		},
		required,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'Select a city first',
		displayOptions: { show },
	};
}

export function areaField(show: Show, required: boolean): INodeProperties {
	return {
		displayName: 'Area Name or ID',
		name: 'areaId',
		type: 'options',
		typeOptions: {
			loadOptionsMethod: required ? 'getAreas' : 'getAreasOptional',
			loadOptionsDependsOn: ['zoneId'],
		},
		required,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'Select a zone first',
		displayOptions: { show },
	};
}

export function storeField(show: Show): INodeProperties {
	return {
		displayName: 'Store Name or ID',
		name: 'storeId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getStores' },
		required: true,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'The pickup store registered in your courier merchant panel',
		displayOptions: { show },
	};
}

export const deliveryTypeOptions = [
	{ name: 'Normal Delivery', value: 'normal' },
	{ name: 'On-Demand Delivery', value: 'onDemand' },
];

export const itemTypeOptions = [
	{ name: 'Document', value: 'document' },
	{ name: 'Parcel', value: 'parcel' },
];
