#!/usr/bin/env tsx
// ─────────────────────────────────────────────────────────────
// CLI: Create the first admin user for a new institution
// Usage:
//   Production build/container: npm run admin:create
//   Local dev before build:     npm run admin:create:dev
// ─────────────────────────────────────────────────────────────

import { PrismaClient, Role } from '@prisma/client';
import argon2 from 'argon2';
import { config } from 'dotenv';
import * as readline from 'readline';

config();
const prisma = new PrismaClient();

function ask(question: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); resolve(answer.trim()); });
  });
}

async function main() {
  console.log('\n🔧 ClinComm — Create Admin Account\n');

  const instName = await ask('Institution name (e.g. ClinComm Medical College): ');
  const shortCode = await ask('Institution short code (e.g. clincomm): ');
  const email = await ask('Admin email: ');
  const displayName = await ask('Admin display name: ');
  const password = await ask('Password (min 8 chars): ');

  if (!instName || !shortCode || !email || !password) {
    console.error('❌ All fields are required.');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('❌ Password must be at least 8 characters.');
    process.exit(1);
  }

  // Check if institution already exists
  let institution = await prisma.institution.findUnique({ where: { shortCode } });
  if (institution) {
    console.log(`  ℹ Institution "${institution.name}" (${shortCode}) already exists.`);
  } else {
    institution = await prisma.institution.create({
      data: { name: instName, shortCode },
    });
    console.log(`  ✓ Created institution: ${institution.name} (${shortCode})`);
  }

  // Check if user already exists
  const existing = await (prisma.user.findFirst as any)({
    where: { institutionId: institution.id, email },
  });
  if (existing) {
    console.error(`❌ User ${email} already exists in this institution.`);
    process.exit(1);
  }

  const passwordHash = await argon2.hash(password);
  const admin = await prisma.user.create({
    data: {
      institutionId: institution.id,
      email,
      passwordHash,
      displayName: displayName || email,
      role: Role.ADMIN,
    },
  });

  console.log(`  ✓ Created admin: ${admin.email} (${admin.displayName})`);
  console.log(`\n✅ Done. Login at your frontend URL with:`);
  console.log(`   Email: ${email}`);
  console.log(`   Password: (the one you just entered)\n`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
