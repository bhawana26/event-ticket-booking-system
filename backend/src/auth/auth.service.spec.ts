import {
  AuthService,
  PasswordHasher,
  UserRepository,
} from './auth.service';

describe('AuthService registration', () => {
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
});