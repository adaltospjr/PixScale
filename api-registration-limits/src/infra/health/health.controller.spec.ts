import type { AccountLimitsRepository } from '../../domain/repository/account-limits-repository.interface';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports liveness', () => {
    const controller = new HealthController({
      ping: jest.fn(),
    } as unknown as AccountLimitsRepository);
    expect(controller.live()).toEqual({ status: 'ok' });
  });

  it('reports database readiness', async () => {
    const repository = { ping: jest.fn().mockResolvedValue(undefined) };
    await expect(
      new HealthController(
        repository as unknown as AccountLimitsRepository,
      ).ready(),
    ).resolves.toEqual({ status: 'ready' });
  });
});
