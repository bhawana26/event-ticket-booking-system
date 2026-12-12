import { Logger } from '@nestjs/common';
import {
  AuthService,
  PasswordHasher,
  UserRepository,
} from './auth.service';

describe('AuthService registration', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a user with a hashed password, never the plain password', async () => {
    const email = 'reader@example.com';
    const password = 'correct-horse-battery';
    const passwordHash = 'hashed-password-value';
    const hash = jest.fn().mockResolvedValue(passwordHash);
    const create = jest.fn().mockResolvedValue({
      id: 'user-id',
      email,
      passwordHash,
      role: 'USER',
    });
    const service = new AuthService(
      { create } as unknown as UserRepository,
      { hash } as unknown as PasswordHasher,
    );

    await service.register({ email, password });

    expect(hash).toHaveBeenCalledWith(password);
    expect(create).toHaveBeenCalledWith({ email, passwordHash, role: 'USER' });
    expect(create).not.toHaveBeenCalledWith(
      expect.objectContaining({ password }),
    );
  });

  it('logs unexpected errors without logging the password', async () => {
    const password = 'private-test-password';
    const hash = jest.fn().mockResolvedValue('hashed-password-value');
    const databaseError = Object.assign(new Error(password), { code: 'P2022' });
    const create = jest.fn().mockRejectedValue(databaseError);
    const service = new AuthService(
      { create } as unknown as UserRepository,
      { hash } as unknown as PasswordHasher,
    );
    const logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    await expect(
      service.register({ email: 'reader@example.com', password }),
    ).rejects.toBe(databaseError);

    const loggedText = JSON.stringify(logError.mock.calls);
    expect(loggedText).toContain('P2022');
    expect(loggedText).not.toContain(password);
  });
});