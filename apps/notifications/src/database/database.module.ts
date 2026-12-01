import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import {
  kyselyConnectivityAlertLog,
  SystemErrorReporter,
  withPgPoolAlerts,
} from '@opden-data-layer/system-alerts';
import type { OdlDatabase } from '@opden-data-layer/odl-db-types';

export const KYSELY = Symbol('KYSELY');

@Global()
@Module({
  providers: [
    {
      provide: KYSELY,
      inject: [ConfigService, SystemErrorReporter],
      useFactory: (config: ConfigService, reporter: SystemErrorReporter) => {
        const postgres = config.get<{
          host: string;
          port: number;
          database: string;
          user: string;
          password?: string;
          poolMax: number;
        }>('postgres');
        if (!postgres) {
          throw new Error('Database module: postgres config is missing');
        }
        const pool = new Pool({
          host: postgres.host,
          port: postgres.port,
          database: postgres.database,
          user: postgres.user,
          password: postgres.password,
          max: postgres.poolMax,
        });
        return new Kysely<OdlDatabase>({
          dialect: new PostgresDialect({
            pool: withPgPoolAlerts(pool, reporter),
          }),
          log: kyselyConnectivityAlertLog(reporter),
        });
      },
    },
  ],
  exports: [KYSELY],
})
export class DatabaseModule {}
