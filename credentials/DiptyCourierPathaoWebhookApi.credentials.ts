import type { ICredentialType, Icon, INodeProperties } from 'n8n-workflow';

/**
 * Secrets for receiving Pathao webhooks with the Dipty Courier Trigger node.
 * Both values come from the Pathao merchant panel:
 * Developer API → Webhook Integration. Nothing is sent to Pathao with them;
 * the trigger only compares and echoes them.
 */
export class DiptyCourierPathaoWebhookApi implements ICredentialType {
	name = 'diptyCourierPathaoWebhookApi';

	displayName = 'Dipty Courier Pathao Webhook API';

	icon: Icon = {
		light: 'file:../nodes/DiptyCourier/diptyCourier.svg',
		dark: 'file:../nodes/DiptyCourier/diptyCourier.dark.svg',
	};

	documentationUrl =
		'https://github.com/hasibulrag/n8n-nodes-dipty-courier#dipty-courier-trigger-pathao-webhooks';

	properties: INodeProperties[] = [
		{
			displayName: 'Webhook Secret',
			name: 'webhookSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'The Secret you typed in the Pathao merchant panel (Developer API → Webhook Integration). Requests whose X-PATHAO-Signature header does not match are rejected with 401.',
		},
		{
			displayName: 'Integration Response Secret',
			name: 'integrationResponseSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'The value Pathao shows for your account on the Webhook Integration page. It is sent back in the X-Pathao-Merchant-Webhook-Integration-Secret response header.',
		},
	];
}
