import { Controller, Get, Query } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const ORDER: Record<string, number> = { 'P5':1, 'P6':2, 'P15':3, 'P16':4, 'P22':5, 'Leu A':6 }
function capacityForDormName(name: string): number {
  if (['P15','P16','P22'].includes(name)) return 2
  if (['P5','P6','Leu A'].includes(name)) return 4
  return 4
}

@Controller('public')
export class PublicController {
  @Get('dorms')
  async dorms() {
    const dorms = await prisma.dorm.findMany()
    dorms.sort((a,b)=>(ORDER[a.name]??999) - (ORDER[b.name]??999))
    return dorms.map(d => ({ id: d.id, name: d.name }))
  }

  @Get('rooms')
  async rooms(@Query('dormId') dormId: string, @Query('floor') floor?: string) {
    if (!dormId) return []
    const where: any = { dormId }
    if (floor) where.number = { startsWith: String(floor) }

    const rooms = await prisma.room.findMany({
      where,
      orderBy: { number: 'asc' },
      include: { dorm: true, allocations: { where: { status: 'assigned' }, select: { id: true } } },
    })

    // dedupe by room number (shouldn't be needed after migration, dar e safe)
    const byNumber = new Map<string, typeof rooms[0] & { occupied: number }>()
    for (const r of rooms) {
      const cap = capacityForDormName(r.dorm.name)
      const occupied = r.allocations.length
      if (!byNumber.has(r.number)) {
        byNumber.set(r.number, Object.assign({}, r, { occupied }))
      } else {
        const x = byNumber.get(r.number)!
        x.occupied += occupied
      }
    }

    return Array.from(byNumber.values()).map(r => {
      const cap = capacityForDormName(r.dorm.name)
      const occupied = r.occupied
      return {
        id: r.id,              // id-ul „primului” rămâne, dar numărul e unic
        number: r.number,
        capacity: cap,
        occupied,
        available: occupied < cap,
      }
    })
  }
}
