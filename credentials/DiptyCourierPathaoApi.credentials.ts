import type {
	IAuthenticateGeneric,
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IDataObject,
	IHttpRequestHelper,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

import { getPathaoBaseUrl, PATHAO_BASE_URLS, PATHAO_PATHS } from '../src/couriers/pathao/endpoints';
import { isTimeoutError, REQUEST_TIMEOUT_MS } from '../src/utils/network';

/**
 * Pathao Courier Merchant API credentials.
 *
 * Token handling: `preAuthentication` issues an access token and stores it
 * in the hidden, expirable `accessToken` field (and the refresh token in the
 * hidden `refreshToken` field). It first tries `grant_type=refresh_token`
 * when a refresh token is stored, and falls back to `grant_type=password`
 * if that fails. When Pathao answers 401 (expired / revoked token), n8n calls
 * `preAuthentication` again and resends the request automatically.
 */
export class DiptyCourierPathaoApi implements ICredentialType {
	name = 'diptyCourierPathaoApi';

	displayName = 'Dipty Courier Pathao API';

	icon: Icon = {
		light: 'file:../nodes/DiptyCourier/diptyCourier.svg',
		dark: 'file:../nodes/DiptyCourier/diptyCourier.dark.svg',
	};

	documentationUrl = 'https://www.npmjs.com/package/n8n-nodes-dipty-courier#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Environment',
			name: 'environment',
			type: 'options',
			options: [
				{ name: 'Live', value: 'live', description: PATHAO_BASE_URLS.live },
				{ name: 'Sandbox', value: 'sandbox', description: PATHAO_BASE_URLS.sandbox },
			],
			default: 'sandbox',
			description: 'Use Sandbox for testing and Live for real orders',
		},
		{
			displayName: 'Client ID',
			name: 'clientId',
			type: 'string',
			default: '',
			required: true,
			description: 'From the Pathao merchant panel: Developer API → Merchant API Credentials',
		},
		{
			displayName: 'Client Secret',
			name: 'clientSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'From the Pathao merchant panel, next to the Client ID',
		},
		{
			displayName: 'Username (Email)',
			name: 'username',
			type: 'string',
			placeholder: 'name@email.com',
			default: '',
			required: true,
			description: 'The email you use to log in to the Pathao merchant panel',
		},
		{
			displayName: 'Password',
			name: 'password',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'The password you use to log in to the Pathao merchant panel',
		},
		{
			displayName: 'Access Token',
			name: 'accessToken',
			type: 'hidden',
			typeOptions: { expirable: true, password: true },
			default: '',
		},
		{
			displayName: 'Refresh Token',
			name: 'refreshToken',
			type: 'hidden',
			typeOptions: { password: true },
			default: '',
		},
	];

	async preAuthentication(
		this: IHttpRequestHelper,
		credentials: ICredentialDataDecryptedObject,
	): Promise<IDataObject> {
		const url = `${getPathaoBaseUrl(credentials.environment)}${PATHAO_PATHS.issueToken}`;
		const requestToken = async (grant: IDataObject): Promise<IDataObject> =>
			(await this.helpers.httpRequest({
				method: 'POST',
				url,
				headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
				body: {
					client_id: credentials.clientId,
					client_secret: credentials.clientSecret,
					...grant,
				},
				json: true,
				timeout: REQUEST_TIMEOUT_MS,
			})) as IDataObject;
		const toTokens = (response: IDataObject): IDataObject | undefined => {
			const accessToken = response?.access_token;
			if (typeof accessToken !== 'string' || accessToken === '') return undefined;
			const refreshToken = typeof response.refresh_token === 'string' ? response.refresh_token : '';
			return { accessToken, refreshToken };
		};

		// 1. Try the refresh_token grant when a refresh token is stored.
		const storedRefreshToken = credentials.refreshToken;
		if (typeof storedRefreshToken === 'string' && storedRefreshToken !== '') {
			try {
				const tokens = toTokens(
					await requestToken({ grant_type: 'refresh_token', refresh_token: storedRefreshToken }),
				);
				if (tokens !== undefined) return tokens;
			} catch {
				// Refresh token expired or revoked: fall back to the password grant below.
			}
		}

		// 2. Password grant.
		let response: IDataObject;
		try {
			response = await requestToken({
				grant_type: 'password',
				username: credentials.username,
				password: credentials.password,
			});
		} catch (error) {
			if (isTimeoutError(error)) {
				throw new Error(
					`Pathao did not respond in time to the token request (${REQUEST_TIMEOUT_MS / 1000}s), please try again.`,
				);
			}
			const reason = error instanceof Error ? error.message : String(error);
			throw new Error(
				'Pathao did not issue an access token. Check Client ID, Client Secret, Username (email), ' +
					`Password, and that the Environment matches these credentials. Details: ${reason}`,
			);
		}

		const tokens = toTokens(response);
		if (tokens === undefined) {
			throw new Error('Pathao answered the token request but did not return an access token.');
		}
		return tokens;
	}

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.accessToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: `={{$credentials.environment === "live" ? "${PATHAO_BASE_URLS.live}" : "${PATHAO_BASE_URLS.sandbox}"}}`,
			url: PATHAO_PATHS.stores,
			method: 'GET',
			headers: { Accept: 'application/json' },
		},
	};
}
