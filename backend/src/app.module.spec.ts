import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './app.module';
import { USER_REPOSITORY } from './auth/auth.service';
import { InMemoryUserRepository } from './auth/in-memory-user.repository';
import { PrismaService } from './prisma/prisma.service';

describe('AppModule', () => {
  let testingModule: TestingModule;

  beforeEach(async () => {
    testingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(USER_REPOSITORY)
      .useClass(InMemoryUserRepository)
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
  });

  afterEach(async () => {
    await testingModule.close();
  });

  it('compiles without application features', () => {
    expect(testingModule).toBeDefined();
  });
});
