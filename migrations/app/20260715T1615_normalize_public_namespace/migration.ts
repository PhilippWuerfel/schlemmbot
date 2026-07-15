#!/usr/bin/env -S node
import { Migration, MigrationCLI } from '@prisma-next/postgres/migration';

export default class M extends Migration {
  override describe() {
    return {
      from: 'sha256:df89afb8914c31e59fb11faca3c2fc1d95161ce07a321cb239453abeab2cd57b',
      to: 'sha256:0e548c6f247c89e51fbadc9d7c31db02113502c0b395d34f6ec74fa9eacc17fa',
    };
  }

  override get operations() {
    return [];
  }
}

MigrationCLI.run(import.meta.url, M);
