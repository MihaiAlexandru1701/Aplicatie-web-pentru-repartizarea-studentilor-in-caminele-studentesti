import { PrismaClient, Faculty, StudyLevel } from '@prisma/client'
import * as bcrypt from 'bcrypt'
const prisma = new PrismaClient()

function range(n: number) { return Array.from({ length: n }, (_, i) => i) }

async function main() {
  const pwd = await bcrypt.hash('Parola123!', 10)
  const managerPwd = await bcrypt.hash('admin1234', 10)

  // admin
  await prisma.user.upsert({
    where: { email: 'admin@uni.ro' },
    update: {},
    create: {
      email: 'admin@uni.ro',
      password: pwd,
      role: 'admin',
      firstName: 'Admin',
      lastName: 'Demo',
      name: 'Admin Demo',
      faculty: Faculty.AC,
      year: StudyLevel.Y4,
      gpa: 10,
    },
  })

  // student demo
  await prisma.user.upsert({
    where: { email: 'student@uni.ro' },
    update: {},
    create: {
      email: 'student@uni.ro',
      password: pwd,
      role: 'student',
      firstName: 'Student',
      lastName: 'Demo',
      name: 'Student Demo',
      faculty: Faculty.AC,
      year: StudyLevel.Y2,
      gpa: 8.75,
    },
  })

  // șef de cămin
  await prisma.user.upsert({
    where: { email: 'sefdecamin@gmail.com' },
    update: {},
    create: {
      email: 'sefdecamin@gmail.com',
      password: managerPwd,
      role: 'manager',
      firstName: 'Sef',
      lastName: 'Camin',
      name: 'Șef de Cămin',
      faculty: Faculty.AC,
      year: StudyLevel.Y4,
      gpa: 0,
    },
  })

  // cămine
  const dormNames = ['P5','P6','P15','P16','P22','Leu A'] as const
  for (const name of dormNames) {
    const dorm = await prisma.dorm.upsert({
      where: { name },
      update: {},
      create: { name },
    })
    // camere 101..112, 201..212, ... 512
    for (let floor = 1; floor <= 5; floor++) {
      for (let idx = 1; idx <= 12; idx++) {
        const number = `${floor}${(100 + idx).toString().slice(1)}`
        const id = `seed-${name}-${number}`
        await prisma.room.upsert({
          where: { id },
          update: { number },
          create: { id, dormId: dorm.id, number },
        })
      }
    }
  }

  // curățăm orice alocare veche, lăsăm algoritmul să creeze când e rulat
  await prisma.allocation.deleteMany({})
}

main().catch(console.error).finally(() => prisma.$disconnect())
