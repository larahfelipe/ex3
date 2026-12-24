import { defineConfig } from 'prisma/config';

import { loadLocalEnvFile } from './src/config/LocalEnvFile';

if (process.env.NODE_ENV !== 'test') loadLocalEnvFile();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/infra/database/SeedDevelopmentCatalog.ts'
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL
  }
});
