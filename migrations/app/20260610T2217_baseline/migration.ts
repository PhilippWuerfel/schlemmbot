#!/usr/bin/env -S node
import { Migration, MigrationCLI, col, createExtension, fn, lit, primaryKey, rawSql } from '@prisma-next/postgres/migration';

export default class M extends Migration {
  override describe() {
    return {
      from: null,
      to: 'sha256:f360f32e4d763975d2a8c5731d68ca769329ec4142071105dad712253c6af0aa',
    };
  }

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'account',
        columns: [
          col('accessToken', 'text'),
          col('accessTokenExpiresAt', 'timestamptz'),
          col('accountId', 'text', { notNull: true }),
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('idToken', 'text'),
          col('password', 'text'),
          col('providerId', 'text', { notNull: true }),
          col('refreshToken', 'text'),
          col('refreshTokenExpiresAt', 'timestamptz'),
          col('scope', 'text'),
          col('updatedAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('userId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'conversation',
        columns: [
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('recipeId', 'text', { notNull: true }),
          col('updatedAt', 'timestamptz', { notNull: true }),
          col('userId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ingredient',
        columns: [
          col('blsCode', 'text', { notNull: true }),
          col('blsGroup', 'text'),
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('isRaw', 'bool', { notNull: true }),
          col('nameDe', 'text', { notNull: true }),
          col('nameEn', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'inventoryItem',
        columns: [
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('name', 'text', { notNull: true }),
          col('quantity', 'float8'),
          col('unit', 'text'),
          col('updatedAt', 'timestamptz', { notNull: true }),
          col('userId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'message',
        columns: [
          col('content', 'text', { notNull: true }),
          col('conversationId', 'text', { notNull: true }),
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('role', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'recipe',
        columns: [
          col('category', 'text'),
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('id', 'text', { notNull: true }),
          col('prepMinutes', 'int4'),
          col('servings', 'int4', { notNull: true, default: lit(2) }),
          col('steps', 'jsonb'),
          col('summary', 'text'),
          col('title', 'text', { notNull: true }),
          col('updatedAt', 'timestamptz', { notNull: true }),
          col('userId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'recipeIngredient',
        columns: [
          col('amount', 'float8'),
          col('id', 'text', { notNull: true }),
          col('name', 'text', { notNull: true }),
          col('position', 'int4', { notNull: true, default: lit(0) }),
          col('recipeId', 'text', { notNull: true }),
          col('unit', 'text'),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'session',
        columns: [
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('expiresAt', 'timestamptz', { notNull: true }),
          col('id', 'text', { notNull: true }),
          col('ipAddress', 'text'),
          col('token', 'text', { notNull: true }),
          col('updatedAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('userAgent', 'text'),
          col('userId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'user',
        columns: [
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('email', 'text', { notNull: true }),
          col('emailVerified', 'bool', { notNull: true }),
          col('id', 'text', { notNull: true }),
          col('image', 'text'),
          col('name', 'text', { notNull: true }),
          col('updatedAt', 'timestamptz', { notNull: true, default: fn('now()') }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'userPreferences',
        columns: [
          col('allergies', 'jsonb'),
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('dietary', 'text'),
          col('householdSize', 'int4'),
          col('id', 'text', { notNull: true }),
          col('language', 'text'),
          col('timeBudget', 'text'),
          col('updatedAt', 'timestamptz', { notNull: true }),
          col('userId', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'verification',
        columns: [
          col('createdAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('expiresAt', 'timestamptz', { notNull: true }),
          col('id', 'text', { notNull: true }),
          col('identifier', 'text', { notNull: true }),
          col('updatedAt', 'timestamptz', { notNull: true, default: fn('now()') }),
          col('value', 'text', { notNull: true }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'conversation',
        constraint: 'conversation_userId_recipeId_key',
        columns: ['userId', 'recipeId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ingredient',
        constraint: 'ingredient_blsCode_key',
        columns: ['blsCode'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'session',
        constraint: 'session_token_key',
        columns: ['token'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'user',
        constraint: 'user_email_key',
        columns: ['email'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'userPreferences',
        constraint: 'userPreferences_userId_key',
        columns: ['userId'],
      }),
      this.createIndex({ schema: 'public', table: 'account', index: 'account_userId_idx', columns: ['userId'] }),
      this.createIndex({ schema: 'public', table: 'conversation', index: 'conversation_recipeId_idx', columns: ['recipeId'] }),
      this.createIndex({ schema: 'public', table: 'conversation', index: 'conversation_userId_idx', columns: ['userId'] }),
      this.createIndex({ schema: 'public', table: 'inventoryItem', index: 'inventoryItem_userId_idx', columns: ['userId'] }),
      this.createIndex({ schema: 'public', table: 'message', index: 'message_conversationId_idx', columns: ['conversationId'] }),
      this.createIndex({ schema: 'public', table: 'recipe', index: 'recipe_userId_idx', columns: ['userId'] }),
      this.createIndex({ schema: 'public', table: 'recipeIngredient', index: 'recipeIngredient_recipeId_idx', columns: ['recipeId'] }),
      this.createIndex({ schema: 'public', table: 'session', index: 'session_userId_idx', columns: ['userId'] }),
      this.createIndex({ schema: 'public', table: 'userPreferences', index: 'userPreferences_userId_idx', columns: ['userId'] }),
      this.createIndex({ schema: 'public', table: 'verification', index: 'verification_identifier_idx', columns: ['identifier'] }),
      this.addForeignKey({ schema: 'public', table: 'account', foreignKey: {
        name: 'account_userId_fkey',
        columns: ['userId'],
        references: { schema: 'public', table: 'user', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'conversation', foreignKey: {
        name: 'conversation_userId_fkey',
        columns: ['userId'],
        references: { schema: 'public', table: 'user', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'conversation', foreignKey: {
        name: 'conversation_recipeId_fkey',
        columns: ['recipeId'],
        references: { schema: 'public', table: 'recipe', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'inventoryItem', foreignKey: {
        name: 'inventoryItem_userId_fkey',
        columns: ['userId'],
        references: { schema: 'public', table: 'user', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'message', foreignKey: {
        name: 'message_conversationId_fkey',
        columns: ['conversationId'],
        references: { schema: 'public', table: 'conversation', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'recipe', foreignKey: {
        name: 'recipe_userId_fkey',
        columns: ['userId'],
        references: { schema: 'public', table: 'user', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'recipeIngredient', foreignKey: {
        name: 'recipeIngredient_recipeId_fkey',
        columns: ['recipeId'],
        references: { schema: 'public', table: 'recipe', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'session', foreignKey: {
        name: 'session_userId_fkey',
        columns: ['userId'],
        references: { schema: 'public', table: 'user', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      this.addForeignKey({ schema: 'public', table: 'userPreferences', foreignKey: {
        name: 'userPreferences_userId_fkey',
        columns: ['userId'],
        references: { schema: 'public', table: 'user', columns: ['id'] },
        onDelete: 'cascade',
      } }),
      // --- HAND-ADDED pg_trgm search (NOT in the PSL contract) -------------------
      // These ops carry the trigram extension + GIN indexes that PSL cannot express
      // (gin_trgm_ops). They live on the baseline edge on purpose: a standalone
      // migration would be a from==to self-edge, which Prisma Next 0.13 rejects with
      // PN-MIG-5002 ("true no-op self-edge") for any non-dataTransform migration.
      // Riding the null->contract baseline edge is a valid non-noop edge, so they
      // apply cleanly here. The SQL is byte-identical to ensureTrigramSearch() in
      // src/lib/server/models/ingredient.ts, which stays the idempotent fallback that
      // re-applies these if this baseline is ever regenerated. If you re-emit the
      // baseline, re-add this block. See docs/decisions/0008 + learning notes.
      createExtension('pg_trgm'),
      rawSql({
        id: 'index.ingredient.ingredient_nameDe_trgm_idx',
        label: 'Create GIN trigram index on ingredient.nameDe',
        operationClass: 'additive',
        target: { id: 'postgres', schema: 'public', table: 'ingredient' },
        precheck: [],
        execute: [{ description: 'Create GIN trigram index on ingredient.nameDe', sql: `CREATE INDEX IF NOT EXISTS "ingredient_nameDe_trgm_idx" ON ingredient USING gin ("nameDe" gin_trgm_ops)` }],
        postcheck: [],
      }),
      rawSql({
        id: 'index.ingredient.ingredient_nameEn_trgm_idx',
        label: 'Create GIN trigram index on ingredient.nameEn',
        operationClass: 'additive',
        target: { id: 'postgres', schema: 'public', table: 'ingredient' },
        precheck: [],
        execute: [{ description: 'Create GIN trigram index on ingredient.nameEn', sql: `CREATE INDEX IF NOT EXISTS "ingredient_nameEn_trgm_idx" ON ingredient USING gin ("nameEn" gin_trgm_ops)` }],
        postcheck: [],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
