export const ACCOUNT_PLACEHOLDER = '{{AWS_ACCOUNT_ID}}';

/** Puts the AWS account id into the committed manifest template; the id never lives in the repo. */
export function fillManifest(manifestJson: string, accountId: string): string {
  if (!/^\d{12}$/.test(accountId)) throw new Error('AWS_ACCOUNT_ID must be 12 digits');
  if (!manifestJson.includes(ACCOUNT_PLACEHOLDER)) {
    throw new Error(`manifest has no ${ACCOUNT_PLACEHOLDER} placeholder`);
  }
  return manifestJson.split(ACCOUNT_PLACEHOLDER).join(accountId);
}
