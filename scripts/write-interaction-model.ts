/** Regenerates the voice model for every locale from the catalog. Run: yarn model */
import { writeFileSync } from 'fs';
import { join } from 'path';
import { DUAS } from '../src/catalog/duas';
import {
  buildInteractionModel,
  LOCALES,
  serialiseModel,
} from '../src/model/build-interaction-model';

const json = serialiseModel(buildInteractionModel(DUAS));
for (const locale of LOCALES) {
  const file = join(
    __dirname,
    '..',
    'skill-package',
    'interactionModels',
    'custom',
    `${locale}.json`,
  );
  writeFileSync(file, json);
  console.log(`wrote ${file}`);
}
