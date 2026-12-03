import 'reflect-metadata';
import 'dotenv/config';
import * as argon2 from 'argon2';
import { isEmail } from 'class-validator';
import { randomUUID } from 'node:crypto';
import dataSource from './data-source';
import { Role } from './identity/entities/role.entity';
import { UserAccount } from './identity/entities/user-account.entity';

async function createAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const displayName = process.env.ADMIN_DISPLAY_NAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!email) throw new Error('ADMIN_EMAIL is required.');
  if (!isEmail(email)) throw new Error('ADMIN_EMAIL must be a valid email address.');
  if (!displayName) throw new Error('ADMIN_DISPLAY_NAME is required.');
  if (displayName.length < 2 || displayName.length > 80) {
    throw new Error('ADMIN_DISPLAY_NAME must be between 2 and 80 characters.');
  }
  if (!password) throw new Error('ADMIN_PASSWORD is required.');
  if (password.length < 16 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD must be between 16 and 128 characters.');
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  process.env.ADMIN_PASSWORD = '';

  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      const role = await manager.getRepository(Role).findOneBy({ name: 'Admin' });
      if (!role) {
        throw new Error('Admin role is missing. Run the database migrations first.');
      }

      const users = manager.getRepository(UserAccount);
      if (await users.findOneBy({ email })) {
        throw new Error('An account with this email already exists.');
      }

      await users.save(
        users.create({
          id: randomUUID(),
          email,
          displayName,
          roleName: role.name,
          status: 'active',
          passwordHash,
        }),
      );
    });
    process.stdout.write(`Admin account created for ${email}.\n`);
  } finally {
    await dataSource.destroy();
  }
}

void createAdmin().catch((error: unknown) => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code?: string }).code
      : undefined;
  process.stderr.write(
    code === 'ER_DUP_ENTRY'
      ? 'An account with this email already exists.\n'
      : `${error instanceof Error ? error.message : 'Admin creation failed.'}\n`,
  );
  process.exitCode = 1;
});
