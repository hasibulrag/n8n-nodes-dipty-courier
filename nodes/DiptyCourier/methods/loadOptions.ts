import type { ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { getCourierAdapter } from '../../../src/couriers/registry';
import type { CourierAdapter, CourierListItem } from '../../../src/couriers/types';

async function adapterFor(context: ILoadOptionsFunctions): Promise<CourierAdapter> {
	const courier = (context.getCurrentNodeParameter('courier') as string | undefined) ?? 'pathao';
	return await getCourierAdapter(context, courier);
}

function toOptions(items: CourierListItem[]): INodePropertyOptions[] {
	return items
		.map((item) => ({ name: item.name || `#${item.id}`, value: item.id }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

function parentId(context: ILoadOptionsFunctions, parameter: string): number | undefined {
	const value = Number(context.getCurrentNodeParameter(parameter));
	return Number.isInteger(value) && value > 0 ? value : undefined;
}

async function run(
	context: ILoadOptionsFunctions,
	load: (adapter: CourierAdapter) => Promise<CourierListItem[]>,
): Promise<INodePropertyOptions[]> {
	try {
		return toOptions(await load(await adapterFor(context)));
	} catch (error) {
		const err = error as Error & { description?: string };
		throw new NodeOperationError(context.getNode(), err.message, { description: err.description });
	}
}

export async function getCities(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	return await run(this, async (adapter) => await adapter.listCities());
}

export async function getZones(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const cityId = parentId(this, 'cityId');
	if (cityId === undefined) return [];
	return await run(this, async (adapter) => await adapter.listZones(cityId));
}

export async function getAreas(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const zoneId = parentId(this, 'zoneId');
	if (zoneId === undefined) return [];
	return await run(this, async (adapter) => await adapter.listAreas(zoneId));
}

export async function getStores(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	return await run(this, async (adapter) => await adapter.listStores());
}

/*
 * Variants for optional fields (Order Create / Bulk Create): the first option
 * has the empty value, so an empty field is valid and is left out of the payload.
 */
const AUTO_DETECT: INodePropertyOptions = { name: 'Auto-Detect From Address', value: '' };

export async function getCitiesOptional(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	return [AUTO_DETECT, ...(await getCities.call(this))];
}

export async function getZonesOptional(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	return [AUTO_DETECT, ...(await getZones.call(this))];
}

export async function getAreasOptional(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	return [AUTO_DETECT, ...(await getAreas.call(this))];
}
