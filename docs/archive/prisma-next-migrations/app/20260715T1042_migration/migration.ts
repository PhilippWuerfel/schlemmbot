#!/usr/bin/env -S node
import { Migration, MigrationCLI, col, fn, primaryKey } from '@prisma-next/postgres/migration';

export default class M extends Migration {
  override describe() {
    return {
      from: 'sha256:f360f32e4d763975d2a8c5731d68ca769329ec4142071105dad712253c6af0aa',
      to: 'sha256:df89afb8914c31e59fb11faca3c2fc1d95161ce07a321cb239453abeab2cd57b',
    };
  }

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'recipeShare',
        columns: [
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('recipeId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'recipeShare',
        constraint: 'recipeShare_recipeId_key',
        columns: ['recipeId'],
      }),
      this.createIndex({ schema: 'public', table: 'recipeShare', index: 'recipeShare_recipeId_idx', columns: ['recipeId'] }),
      this.addForeignKey({ schema: 'public', table: 'recipeShare', foreignKey: {
        name: 'recipeShare_recipeId_fkey',
        columns: ['recipeId'],
        references: { schema: 'public', table: 'recipe', columns: ['id'] },
        onDelete: 'cascade',
      } }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
