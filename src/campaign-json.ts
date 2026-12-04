import type { CampaignDefinition } from './campaign';
import { CampaignFormatError, object, validateCampaignDefinition } from './campaign-validation';

export const CAMPAIGN_FORMAT_VERSION = 1;

export function importCampaignJson(source: string): CampaignDefinition {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch (error) {
    const detail = error instanceof SyntaxError ? ` ${error.message}` : '';
    throw new CampaignFormatError('$', `Invalid JSON.${detail}`);
  }
  const document = object(parsed, '$');
  if (document.version !== CAMPAIGN_FORMAT_VERSION) {
    throw new CampaignFormatError('$.version', `Expected campaign format version ${CAMPAIGN_FORMAT_VERSION}.`);
  }
  object(parsed, '$', ['version', 'campaign']);
  const campaign = document.campaign;
  validateCampaignDefinition(campaign, '$.campaign', true);
  return campaign;
}

export function exportCampaignJson(campaign: CampaignDefinition): string {
  validateCampaignDefinition(campaign, '$.campaign', true);
  return JSON.stringify({ version: CAMPAIGN_FORMAT_VERSION, campaign }, null, 2) + '\n';
}
