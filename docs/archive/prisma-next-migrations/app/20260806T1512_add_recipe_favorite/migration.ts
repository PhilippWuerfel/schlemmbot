#!/usr/bin/env -S node
import { Migration, MigrationCLI, col, lit } from '@prisma-next/postgres/migration';

export default class M extends Migration {
  override describe() {
    return {
      from: 'sha256:0e548c6f247c89e51fbadc9d7c31db02113502c0b395d34f6ec74fa9eacc17fa',
      to: 'sha256:6d06c5db738f766301cb8616807700ddfdc0e12726f32dd6d6461d8d7cc5d8c7',
    };
  }

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'recipe',
        column: col('isFavorite', 'bool', { codecRef: { codecId: 'pg/bool@1' }, default: lit(false) }),
      }),
      this.setNotNull({ schema: 'public', table: 'recipe', column: 'isFavorite' }),
      this.dropDefault({ schema: 'public', table: 'recipe', column: 'isFavorite' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
