import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'
const prisma = new PrismaClient()

async function main() {
  const pwd = await bcrypt.hash('Parola123!', 10)
  await prisma.user.upsert({
    where: { email: 'admin@uni.ro' },
    update: {},
    create: { email: 'admin@uni.ro', name: 'Admin', role: 'admin', password: pwd }
  })
  await prisma.user.upsert({
    where: { email: 'student@uni.ro' },
    update: {},
    create: { email: 'student@uni.ro', name: 'Student Demo', role: 'student', password: pwd }
  })
}
main().finally(() => prisma.$disconnect())