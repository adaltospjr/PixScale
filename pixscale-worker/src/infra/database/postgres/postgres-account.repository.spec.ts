import type { ConfigService } from '@nestjs/config';
import { PostgresAccountRepository } from './postgres-account.repository';

const poolMock = {
  query: jest.fn(),
  connect: jest.fn(),
  end: jest.fn(),
};

jest.mock('pg', () => ({
  Pool: jest.fn(() => poolMock),
}));

describe('PostgresAccountRepository', () => {
  let repository: PostgresAccountRepository;
  let client: { query: jest.Mock; release: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    repository = new PostgresAccountRepository({
      get: jest.fn(),
    } as unknown as ConfigService);
    client = { query: jest.fn(), release: jest.fn() };
    poolMock.connect.mockResolvedValue(client);
  });

  it('creates and closes the connection pool', async () => {
    repository.onModuleInit();
    await repository.onModuleDestroy();

    expect(poolMock.end).toHaveBeenCalledTimes(1);
  });

  it('finds an account by number', async () => {
    repository.onModuleInit();
    poolMock.query.mockResolvedValueOnce({
      rows: [{ id: 'account-id', balance: '100.00' }],
    });

    await expect(repository.findAccountByNumber('123456-7')).resolves.toEqual({
      id: 'account-id',
      balance: 100,
    });
    expect(poolMock.query).toHaveBeenCalledWith(
      'SELECT * FROM accounts WHERE number_account = $1',
      ['123456-7'],
    );
  });

  it('returns null when the account does not exist', async () => {
    repository.onModuleInit();
    poolMock.query.mockResolvedValueOnce({ rows: [] });

    await expect(repository.findAccountByNumber('missing')).resolves.toBeNull();
  });

  describe('executeLiquidation', () => {
    let errorSpy: jest.SpyInstance;

    beforeEach(() => {
      repository.onModuleInit();
      errorSpy = jest.spyOn(console, 'error').mockImplementation();
    });

    afterEach(() => {
      errorSpy.mockRestore();
    });

    const sqlCalls = () =>
      client.query.mock.calls.map(([sql]: [string]) => sql.trim());

    it('debits, credits and approves a new payment', async () => {
      client.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'tx-1' }] }) // INSERT transaction
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'origin-id' }] }) // debit
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'dest-id' }] }) // credit
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE status APPROVED
        .mockResolvedValueOnce(undefined); // COMMIT

      await expect(
        repository.executeLiquidation('123456-7', '998877-6', 10, 'key-1'),
      ).resolves.toEqual({ status: 'PROCESSED', transactionId: 'tx-1' });

      expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
      expect(client.query).toHaveBeenNthCalledWith(2, expect.any(String), [
        'key-1',
        '123456-7',
        '998877-6',
        10,
      ]);
      expect(client.query).toHaveBeenNthCalledWith(3, expect.any(String), [
        10,
        '123456-7',
      ]);
      expect(client.query).toHaveBeenNthCalledWith(4, expect.any(String), [
        10,
        '998877-6',
      ]);
      expect(client.query).toHaveBeenNthCalledWith(5, expect.any(String), [
        'tx-1',
      ]);
      expect(client.query).toHaveBeenNthCalledWith(6, 'COMMIT');
      expect(client.query).not.toHaveBeenCalledWith('ROLLBACK');
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it('returns the existing transaction without touching balances for a duplicate key', async () => {
      client.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // INSERT hits ON CONFLICT
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'tx-existing' }] }) // SELECT existing
        .mockResolvedValueOnce(undefined); // ROLLBACK

      await expect(
        repository.executeLiquidation('123456-7', '998877-6', 10, 'key-1'),
      ).resolves.toEqual({ status: 'DUPLICATE', transactionId: 'tx-existing' });

      expect(client.query).toHaveBeenNthCalledWith(3, expect.any(String), [
        'key-1',
      ]);
      expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
      expect(client.query).toHaveBeenCalledTimes(4);
      expect(sqlCalls().some((sql) => sql.startsWith('UPDATE accounts'))).toBe(
        false,
      );
      expect(client.query).not.toHaveBeenCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it('rolls back and throws when the origin account has insufficient funds', async () => {
      client.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'tx-2' }] }) // INSERT transaction
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // debit blocked by balance >= $1
        .mockResolvedValueOnce(undefined); // ROLLBACK

      await expect(
        repository.executeLiquidation('123456-7', '998877-6', 10, 'key-2'),
      ).rejects.toThrow('Saldo insuficiente ou conta de origem inválida.');

      expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
      expect(client.query).toHaveBeenCalledTimes(4);
      expect(client.query).not.toHaveBeenCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it('rolls back and throws when the destination account is not credited', async () => {
      client.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'tx-3' }] }) // INSERT transaction
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'origin-id' }] }) // debit
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // credit finds no account
        .mockResolvedValueOnce(undefined); // ROLLBACK

      await expect(
        repository.executeLiquidation('123456-7', '998877-6', 10, 'key-3'),
      ).rejects.toThrow('Conta de destino não encontrada.');

      expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
      expect(client.query).toHaveBeenCalledTimes(5);
      expect(client.query).not.toHaveBeenCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it('rolls back and throws when an account does not exist', async () => {
      client.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // CROSS JOIN finds no account pair
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // no existing transaction either
        .mockResolvedValueOnce(undefined); // ROLLBACK

      await expect(
        repository.executeLiquidation('123456-7', 'missing', 10, 'key-4'),
      ).rejects.toThrow('Não foi possível determinar o estado da transação.');

      expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
      expect(client.query).not.toHaveBeenCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it('throws without rollback or release when the connection fails', async () => {
      poolMock.connect.mockRejectedValueOnce(new Error('database unavailable'));

      await expect(
        repository.executeLiquidation('123456-7', '998877-6', 10, 'key-5'),
      ).rejects.toThrow('database unavailable');

      expect(client.query).not.toHaveBeenCalled();
      expect(client.release).not.toHaveBeenCalled();
    });
  });
});
