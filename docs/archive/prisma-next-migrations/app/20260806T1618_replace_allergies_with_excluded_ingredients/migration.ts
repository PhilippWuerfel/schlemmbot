#!/usr/bin/env -S node
import { Migration, MigrationCLI, col } from '@prisma-next/postgres/migration';

export default class M extends Migration {
  override describe() {
    return {
      from: 'sha256:6d06c5db738f766301cb8616807700ddfdc0e12726f32dd6d6461d8d7cc5d8c7',
      to: 'sha256:2a586d727d35791e1e450865d5c1342256a335d09ff85ba15c023ebb4e6e5dc1',
    };
  }

  override get operations() {
    return [
      this.dropColumn({ schema: 'public', table: 'userPreferences', column: 'allergies' }),
      this.addColumn({
        schema: 'public',
        table: 'userPreferences',
        column: col('excludedIngredients', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
