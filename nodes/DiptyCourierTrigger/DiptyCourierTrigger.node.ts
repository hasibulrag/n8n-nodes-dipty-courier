import type {
	ICredentialDataDecryptedObject,
	ICredentialsDecrypted,
	ICredentialTestFunctions,
	IDataObject,
	IHookFunctions,
	INodeCredentialTestResult,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import {
	buildPathaoWebhookItem,
	isPathaoHandshake,
	isValidPathaoSignature,
	matchPathaoEvent,
	PATHAO_INTEGRATION_RESPONSE_HEADER,
	PATHAO_SIGNATURE_HEADER,
	PATHAO_WEBHOOK_ACCEPTED_STATUS,
	PATHAO_WEBHOOK_EVENT_VALUES,
	PATHAO_WEBHOOK_EVENTS,
} from '../../src/couriers/pathao/webhook';

/*
 * Programmatic style is required: declarative nodes cannot be triggers.
 */
export class DiptyCourierTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Dipty Courier Trigger',
		name: 'diptyCourierTrigger',
		icon: {
			light: 'file:../DiptyCourier/diptyCourier.svg',
			dark: 'file:../DiptyCourier/diptyCourier.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: 'Pathao webhook',
		description: 'Starts the workflow when Pathao sends an order or store status update',
		defaults: { name: 'Dipty Courier Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'diptyCourierPathaoWebhookApi',
				required: true,
				testedBy: 'diptyCourierPathaoWebhookApiTest',
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'pathao',
			},
		],
		properties: [
			{
				displayName:
					'Pathao has no API for registering webhooks. Copy the Production URL above into the Pathao merchant panel (Developer API → Webhook Integration). It must be a public HTTPS URL, not localhost.',
				name: 'setupNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				options: PATHAO_WEBHOOK_EVENTS.map((event) => ({ name: event.name, value: event.value })),
				default: [...PATHAO_WEBHOOK_EVENT_VALUES],
				description:
					'Events that start the workflow. Leave empty to accept all events. Tick the same events in the Pathao merchant panel.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Emit Handshake Event',
						name: 'emitHandshake',
						type: 'boolean',
						default: false,
						description:
							'Whether to start the workflow for the "webhook_integration" handshake Pathao sends when you save the webhook. It is always answered either way.',
					},
					{
						displayName: 'Emit Unknown Events',
						name: 'emitUnknown',
						type: 'boolean',
						default: true,
						description:
							'Whether to start the workflow for events that are missing or not in the list above. Pathao does not document its event payloads, so keeping this on avoids missing updates.',
					},
				],
			},
		],
	};

	methods = {
		credentialTest: {
			/**
			 * Pathao has no endpoint to check these secrets against, so this only
			 * checks that both are filled in. The real check happens when Pathao
			 * sends the integration handshake.
			 */
			async diptyCourierPathaoWebhookApiTest(
				this: ICredentialTestFunctions,
				credential: ICredentialsDecrypted<ICredentialDataDecryptedObject>,
			): Promise<INodeCredentialTestResult> {
				const data = credential.data ?? {};
				const filled = (value: unknown) => typeof value === 'string' && value.trim() !== '';
				if (!filled(data.webhookSecret) || !filled(data.integrationResponseSecret)) {
					return {
						status: 'Error',
						message: 'Fill in both the Webhook Secret and the Integration Response Secret',
					};
				}
				return {
					status: 'OK',
					message:
						'Saved. Pathao checks these when you save the webhook in the merchant panel.',
				};
			},
		},
	};

	/*
	 * Pathao has no API for registering webhooks: the merchant pastes the
	 * Production URL into the merchant panel by hand. These lifecycle methods
	 * are therefore intentionally no-ops.
	 */
	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				return true;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const res = this.getResponseObject();
		const credentials = await this.getCredentials('diptyCourierPathaoWebhookApi');
		const headers = this.getHeaderData() as IDataObject;

		// 1. Signature check. Reject before anything else, and emit nothing.
		if (!isValidPathaoSignature(headers[PATHAO_SIGNATURE_HEADER], credentials.webhookSecret)) {
			res.status(401).json({ message: 'Invalid signature' });
			return { noWebhookResponse: true };
		}

		// 2. Answer Pathao immediately: 202 + integration header, for every event.
		const integrationSecret =
			typeof credentials.integrationResponseSecret === 'string'
				? credentials.integrationResponseSecret.trim()
				: '';
		res
			.status(PATHAO_WEBHOOK_ACCEPTED_STATUS)
			.set(PATHAO_INTEGRATION_RESPONSE_HEADER, integrationSecret)
			.json({ message: 'Accepted' });

		// 3. Decide whether to start the workflow. Nothing slow happens before the reply.
		const body = this.getBodyData() as IDataObject;
		const options = this.getNodeParameter('options', {}) as IDataObject;
		const event = body?.event;

		if (isPathaoHandshake(event)) {
			if (options.emitHandshake !== true) return { noWebhookResponse: true };
		} else {
			const selected = this.getNodeParameter('events', []) as string[];
			const matched = matchPathaoEvent(event);
			if (matched === undefined) {
				if (options.emitUnknown === false) return { noWebhookResponse: true };
			} else if (selected.length > 0 && !selected.includes(matched.value)) {
				return { noWebhookResponse: true };
			}
		}

		const item = buildPathaoWebhookItem(body, new Date().toISOString());
		return {
			noWebhookResponse: true,
			workflowData: [this.helpers.returnJsonArray([item as IDataObject])],
		};
	}
}
