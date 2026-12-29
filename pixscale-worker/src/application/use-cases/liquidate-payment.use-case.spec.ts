import type { AccountRepository } from '../../domain/repository/account-repository.interface';
import type { PaymentInput } from '../dto/payment-input';
import { LiquidatePaymentUseCase } from './liquidate-payment.use-case';

describe('LiquidatePaymentUseCase', () => {
  const payment: PaymentInput = {
    idempotency_key: 'payment-key',
    origin_account_number: '123456-7',
    destination_account_number: '998877-6',
    amount: 12.5,
  };

  let executeLiquidation: jest.MockedFunction<
    AccountRepository['executeLiquidation']
  >;
  let useCase: LiquidatePaymentUseCase;
  let logSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    executeLiquidation = jest.fn();
    useCase = new LiquidatePaymentUseCase({
      ping: jest.fn(),
      findAccountByNumber: jest.fn(),
      executeLiquidation,
    });
    logSpy = jest.spyOn(console, 'log').mockImplementation();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation();
  });

  afterEach(() => {
    logSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('liquidates a new payment', async () => {
    executeLiquidation.mockResolvedValue({
      status: 'PROCESSED',
      transactionId: 'tx-1',
    });

    await expect(useCase.execute(payment)).resolves.toEqual({ success: true });

    expect(executeLiquidation).toHaveBeenCalledWith(
      '123456-7',
      '998877-6',
      12.5,
      'payment-key',
    );
  });

  it('reports a duplicated payment detected by the repository', async () => {
    executeLiquidation.mockResolvedValue({
      status: 'DUPLICATE',
      transactionId: 'tx-existing',
    });

    await expect(useCase.execute(payment)).resolves.toEqual({
      success: false,
      reason: 'DUPLICATE_TRANSACTION',
    });
  });

  it('lets a repository failure reach the caller', async () => {
    executeLiquidation.mockRejectedValue(
      new Error('Saldo insuficiente ou conta de origem inválida.'),
    );

    await expect(useCase.execute(payment)).rejects.toThrow(
      'Saldo insuficiente ou conta de origem inválida.',
    );
  });
});
