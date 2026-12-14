import type { AccountRepository } from '../../domain/repository/account-repository.interface';
import type { CacheService } from '../../domain/cache/cache-service.interface';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports liveness', () => {
    const controller = new HealthController(
      { ping: jest.fn() } as unknown as AccountRepository,
      { ping: jest.fn() } as unknown as CacheService,
    );
    expect(controller.live()).toEqual({ status: 'ok' });
  });

  it('reports readiness when Redis and PostgreSQL are available', async () => {
    const repository = { ping: jest.fn().mockResolvedValue(undefined) };
    const cache = { ping: jest.fn().mockResolvedValue(undefined) };
    await expect(
      new HealthController(
        repository as unknown as AccountRepository,
        cache as unknown as CacheService,
      ).ready(),
    ).resolves.toEqual({
      status: 'ready',
      dependencies: { postgres: 'ok', redis: 'ok' },
    });
  });
});
