import type {
	ICredentialDataDecryptedObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

import { REQUEST_TIMEOUT_MS, shouldRetry } from '../utils/network';
import { getPathaoBaseUrl } from './pathao/endpoints';
import { PathaoAdapter } from './pathao/PathaoAdapter';
import type { CourierAdapter, CourierHttpClient } from './types';

type CourierContext = IExecuteFunctions | ILoadOptionsFunctions;

interface CourierDefinition {
	displayName: string;
	/** n8n credential type name used by this courier. */
	credentialType: string;
	getBaseUrl(credentials: ICredentialDataDecryptedObject): string;
	createAdapter(http: CourierHttpClient): CourierAdapter;
}

/**
 * All supported couriers. To add one (e.g. Steadfast, RedX):
 * 1. implement `CourierAdapter` in `src/couriers/<courier>/`
 * 2. add its credential in `credentials/`
 * 3. register it here and add it to the node's "Courier" option list.
 */
export const COURIERS: Record<string, CourierDefinition> = {
	pathao: {
		displayName: 'Pathao',
		credentialType: 'diptyCourierPathaoApi',
		getBaseUrl: (credentials) => getPathaoBaseUrl(credentials.environment),
		createAdapter: (http) => new PathaoAdapter(http),
	},
};

export async function getCourierAdapter(
	context: CourierContext,
	courierKey: string,
): Promise<CourierAdapter> {
	const definition = COURIERS[courierKey];
	if (definition === undefined) {
		throw new Error(`Courier "${courierKey}" is not supported.`);
	}

	const credentials = await context.getCredentials(definition.credentialType);
	const baseUrl = definition.getBaseUrl(credentials);

	const http: CourierHttpClient = {
		request: async ({ method, path, qs, body }) => {
			const options: IHttpRequestOptions = {
				method,
				url: `${baseUrl}${path}`,
				headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
				qs,
				body,
				json: true,
				timeout: REQUEST_TIMEOUT_MS,
			};
			const send = async () =>
				(await context.helpers.httpRequestWithAuthentication.call(
					context,
					definition.credentialType,
					options,
				)) as unknown;
			// One retry for network errors (see shouldRetry for which ones are safe).
			// The caller (adapter) turns any final error into a readable CourierApiError.
			return await send().catch(async (error: unknown) => {
				if (shouldRetry(method, error)) return await send();
				return await Promise.reject(error);
			});
		},
	};

	return definition.createAdapter(http);
}
