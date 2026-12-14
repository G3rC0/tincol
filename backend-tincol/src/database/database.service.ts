import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly api: Pool;
  readonly auth: Pool;

  constructor(private readonly config: ConfigService) {
    const base = {
      host: config.getOrThrow<string>('DB_HOST'),
      port: Number(config.getOrThrow<string>('DB_PORT')),
      database: config.getOrThrow<string>('DB_NAME'),
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };

    this.api = new Pool({
      ...base,
      user: config.getOrThrow<string>('DB_API_USER'),
      password: config.getOrThrow<string>('DB_API_PASSWORD'),
    });

    this.auth = new Pool({
      ...base,
      user: config.getOrThrow<string>('DB_AUTH_USER'),
      password: config.getOrThrow<string>('DB_AUTH_PASSWORD'),
    });
  }

  async verificarConexion() {
    await Promise.all([
      this.api.query('SELECT 1'),
      this.auth.query('SELECT 1'),
    ]);

    return {
      estado: 'ok',
      baseDatos: 'conectada',
      api: 'conectado',
      auth: 'conectado',
    };
  }

  async onModuleDestroy() {
    await Promise.all([this.api.end(), this.auth.end()]);
  }
}
