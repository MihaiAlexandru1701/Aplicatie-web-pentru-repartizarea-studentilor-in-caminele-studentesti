import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const rooms = await prisma.room.findMany({ orderBy: { id: 'asc' } })
  const map = new Map<string, string>() // key -> keeperId
  const dupes: { keeper: string; dup: string }[] = []

  for (const r of rooms) {
    const key = `${r.dormId}:${r.number}`
    if (!map.has(key)) {
      map.set(key, r.id)
    } else {
      dupes.push({ keeper: map.get(key)!, dup: r.id })
    }
  }

  console.log(`Found ${dupes.length} duplicate rooms`)
  for (const { keeper, dup } of dupes) {
    await prisma.allocation.updateMany({ where: { roomId: dup }, data: { roomId: keeper } })
    await prisma.preference.updateMany({ where: { desiredRoomId: dup }, data: { desiredRoomId: keeper } })
    await prisma.room.delete({ where: { id: dup } })
  }
  console.log('Done.')
}

main().catch(e => { console.error(e); process.exit(1) }).finally(()=>prisma.$disconnect())
