// apps/backend/scripts/deleteDorm.ts
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function deleteDormByName(name: string) {
  const dorms = await prisma.dorm.findMany({ where: { name } })
  if (dorms.length === 0) {
    console.log(`Nu am găsit niciun cămin cu numele "${name}".`)
    return
  }

  for (const dorm of dorms) {
    console.log(`Găsit cămin: ${dorm.name} (id=${dorm.id}). Șterg alocări + camere...`)

    // 1) Ștergem alocările pentru camerele din acest cămin
    const delAlloc = await prisma.allocation.deleteMany({
      where: { room: { is: { dormId: dorm.id } } },
    })
    console.log(` - alocări șterse: ${delAlloc.count}`)

    // 2) Ștergem camerele din acest cămin
    const delRooms = await prisma.room.deleteMany({
      where: { dormId: dorm.id },
    })
    console.log(` - camere șterse: ${delRooms.count}`)

    // 3) Ștergem căminul
    await prisma.dorm.delete({ where: { id: dorm.id } })
    console.log(` - cămin șters: ${dorm.name} (id=${dorm.id})`)
  }
}

async function main() {
  // Poți trece numele ca argument: npx ts-node scripts/deleteDorm.ts "Cămin A"
  const nameFromArg = process.argv.slice(2).join(' ').trim()
  const targetName = nameFromArg || 'Cămin A'

  await deleteDormByName(targetName)

  // fallback opțional: încearcă și fără diacritice, dacă nu s-a găsit nimic
  if (targetName === 'Cămin A') {
    const stillExists = await prisma.dorm.findFirst({ where: { name: targetName } })
    if (!stillExists) return
    // dacă încă există cu altă scriere, de-comentează linia de mai jos:
    // await deleteDormByName('Camin A')
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
