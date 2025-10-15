import {
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
  Body,
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { PrismaClient, Role } from '@prisma/client'

const prisma = new PrismaClient()

function assertManager(req: any) {
  if (!req?.user || !['admin', 'manager'].includes(req.user.role as Role)) {
    throw new ForbiddenException('Doar managerii/adminii au acces')
  }
}

function capacityByDormName(name: string): number {
  if (['P15','P16','P22'].includes(name)) return 2
  if (['P5','P6','Leu A'].includes(name)) return 4
  return 4
}
function allowedDormsByFaculty(faculty: string): string[] {
  if (faculty === 'AC') return ['P5', 'P6', 'P16', 'P22']
  return ['P15', 'Leu A']
}
const DORM_ORDER: Record<string, number> = { P5: 1, P6: 2, P15: 3, P16: 4, P22: 5, 'Leu A': 6 }

@Controller('manager')
export class ManagerController {
  /** --- NOU: listă simplă cu preferințele tuturor studenților; suportă doar q --- */
  @Get('students-simple')
  @UseGuards(AuthGuard('jwt'))
  async studentsSimple(@Req() req: any, @Query('q') q?: string) {
    assertManager(req)

    const students = await prisma.user.findMany({
      where: { role: 'student' },
      select: {
        id: true, name: true, email: true, faculty: true, year: true, gpa: true,
        preference: {
          include: {
            desiredDorm: { select: { id: true, name: true } },
            desiredRoom: { select: { id: true, number: true } },
          },
        },
      },
      orderBy: [{ name: 'asc' }],
    })

    const qn = (q || '').trim().toLowerCase()
    let rows = students
    if (qn) {
      rows = rows.filter(s => {
        const hay = [
          s.name, s.email, s.faculty, s.year,
          s.preference?.desiredDorm?.name || '',
          s.preference?.desiredRoom?.number || '',
        ].join(' ').toLowerCase()
        return hay.includes(qn)
      })
    }

    // strângem numele colegilor într-un singur query
    const allEmails = new Set<string>()
    for (const s of rows) {
      const emails: string[] = (s.preference as any)?.roommateEmails || []
      for (const e of emails) {
        const ee = String(e || '').trim().toLowerCase()
        if (ee) allEmails.add(ee)
      }
    }
    const mates = allEmails.size
      ? await prisma.user.findMany({
          where: { email: { in: Array.from(allEmails) } },
          select: { email: true, name: true },
        })
      : []
    const email2name = new Map(mates.map(m => [m.email.toLowerCase(), m.name]))

    return rows.map(s => {
      const p: any = s.preference || null
      const roommates: string[] = p?.roommateEmails || []
      const roommateNames = roommates
        .map((e: string) => email2name.get(String(e || '').toLowerCase()) || '')
        .filter(Boolean)

      return {
        id: s.id,
        name: s.name,
        email: s.email,
        faculty: s.faculty,
        year: s.year,
        gpa: typeof s.gpa === 'number' ? s.gpa : null,
        desiredDormName: p?.desiredDorm?.name ?? null,
        desiredFloor: p?.desiredFloor ?? null,
        desiredRoomNumber: p?.desiredRoom?.number ?? null,
        roommateNames,
      }
    })
  }

  /** ORGANIGRAMA camere + ocupare */
  @Get('occupancy')
  @UseGuards(AuthGuard('jwt'))
  async occupancy(@Req() req: any, @Query('dormId') dormId?: string, @Query('floor') floor?: string) {
    assertManager(req)
    if (!dormId) throw new BadRequestException('dormId lipsă')

    const rooms = await prisma.room.findMany({
      where: { dormId, ...(floor ? { number: { startsWith: String(floor) } } : {}) },
      orderBy: [{ number: 'asc' }],
      include: {
        allocations: { where: { status: 'assigned' }, include: { student: { select: { id: true, name: true } } } },
      },
    })

    return {
      rooms: rooms.map((r) => ({
        id: r.id,
        number: r.number,
        students: r.allocations.map((a) => ({ id: a.student.id, name: a.student.name })),
      })),
    }
  }

  /** RESET alocări */
  @Post('reset')
  @UseGuards(AuthGuard('jwt'))
  async reset(@Req() req: any) {
    assertManager(req)
    const { count } = await prisma.allocation.deleteMany({})
    return { ok: true, deleted: count }
  }

  /** Preferințele unui student după email */
  @Get('student-preferences')
  @UseGuards(AuthGuard('jwt'))
  async studentPreferences(@Req() req: any, @Query('email') email: string) {
    assertManager(req)
    if (!email) throw new BadRequestException('email lipsă')

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } })
    if (!user || user.role !== 'student') throw new NotFoundException('Studentul nu a fost găsit')

    const pref = await prisma.preference.findUnique({
      where: { studentId: user.id },
      include: { desiredDorm: true, desiredRoom: true },
    })
    return { preference: pref }
  }

  /** STATISTICI cămine (ocupare) */
  @Get('stats')
  @UseGuards(AuthGuard('jwt'))
  async stats(@Req() req: any) {
    assertManager(req)

    const dorms = await prisma.dorm.findMany({
      include: {
        rooms: {
          include: { allocations: { where: { status: 'assigned' } } },
        },
      },
    })

    const rows = dorms.map((d) => {
      const capPerRoom = capacityByDormName(d.name)
      const totalRooms = d.rooms.length
      const capacity = capPerRoom * totalRooms
      const used = d.rooms.reduce((acc, r) => acc + r.allocations.length, 0)
      const pct = capacity > 0 ? Math.round((used / capacity) * 100) : 0
      return { id: d.id, name: d.name, used, capacity, pct }
    })

    rows.sort((a, b) => (DORM_ORDER[a.name] ?? 999) - (DORM_ORDER[b.name] ?? 999))
    return { dorms: rows }
  }

  /** RUN algoritm repartizare – păstrează separarea pe gen */
  @Post('run')
  @UseGuards(AuthGuard('jwt'))
  async run(@Req() req: any) {
    assertManager(req)

    const allStudents = await prisma.user.findMany({
      where: { role: 'student' },
      select: { id: true, email: true, name: true, faculty: true, gpa: true, role: true, gender: true },
    })
    const totalStudents = allStudents.length
    const emailToStudent = new Map(allStudents.map((s) => [s.email.toLowerCase(), s]))
    const genderOf = new Map(allStudents.map((s) => [s.id, s.gender]))

    const prefs = await prisma.preference.findMany({
      where: { studentId: { in: allStudents.map((s) => s.id) } },
      include: { desiredDorm: true, desiredRoom: true },
    })
    const prefByStudent = new Map(prefs.map((p) => [p.studentId, p]))

    const rooms = await prisma.room.findMany({
      include: { dorm: true, allocations: { where: { status: 'assigned' }, include: { student: { select: { id: true, gender: true } } } } },
      orderBy: [{ dorm: { name: 'asc' } }, { number: 'asc' }],
    })

    const roomCap = new Map<string, { capacity: number; taken: number; dormId: string; dormName: string; number: string }>()
    const roomGender = new Map<string, 'male'|'female'|'mixed'|null>()
    rooms.forEach((r) => {
      const gs = new Set((r.allocations || []).map(a => a.student?.gender).filter(Boolean) as ('male'|'female')[])
      roomGender.set(r.id, gs.size === 0 ? null : (gs.size === 1 ? Array.from(gs)[0] : 'mixed'))
      roomCap.set(r.id, {
        capacity: capacityByDormName(r.dorm.name),
        taken: r.allocations.length,
        dormId: r.dormId,
        dormName: r.dorm.name,
        number: r.number,
      })
    })

    const alreadyAssigned = new Set(
      (await prisma.allocation.findMany({ where: { status: 'assigned' }, select: { studentId: true } }))
      .map((a) => a.studentId),
    )

    type Group = {
      members: { id: string }[]
      leaderId: string
      leaderFaculty: string
      desiredDormId?: string | null
      desiredFloor?: number | null
      desiredRoomId?: string | null
      priority: number
    }

    const visited = new Set<string>()
    const groups: Group[] = []
    const avg = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / (ns.length || 1)

    for (const s of allStudents) {
      if (visited.has(s.id)) continue
      const p = prefByStudent.get(s.id)
      const roommateEmails: string[] = (p?.roommateEmails ?? []).map((e) => String(e || '').toLowerCase())
      const validMates = roommateEmails
        .map((e) => emailToStudent.get(e))
        .filter(Boolean)
        .filter((m) => m!.faculty === s.faculty && m!.gender === s.gender) as typeof allStudents

      const memberIds = [s.id, ...validMates.map((m) => m.id)].filter((id) => !visited.has(id))
      memberIds.forEach((id) => visited.add(id))
      const memberObjs = memberIds.map((id) => allStudents.find((x) => x.id === id)!).filter(Boolean)
      const priority = avg(memberObjs.map((m) => (typeof m.gpa === 'number' ? m.gpa! : 0)))

      groups.push({
        leaderId: s.id,
        leaderFaculty: s.faculty,
        members: memberObjs.map((m) => ({ id: m.id })),
        desiredDormId: p?.desiredDormId ?? null,
        desiredFloor: p?.desiredFloor ?? null,
        desiredRoomId: p?.desiredRoomId ?? null,
        priority,
      })
    }

    groups.sort((a, b) => b.priority - a.priority)

    const tryAssignGroupToRoom = async (g: Group, roomId: string) => {
      const r = roomCap.get(roomId)
      if (!r) return false
      const allowed = allowedDormsByFaculty(g.leaderFaculty)
      if (!allowed.includes(r.dormName)) return false
      const freeMembers = g.members.filter((m) => !alreadyAssigned.has(m.id))
      if (!freeMembers.length) return false
      const needed = freeMembers.length
      const free = r.capacity - r.taken
      if (free < needed) return false

      const gSet = new Set(freeMembers.map(m => genderOf.get(m.id)))
      if (gSet.size !== 1) return false
      const gGender = Array.from(gSet)[0] as 'male'|'female'
      const rGender = roomGender.get(roomId)
      if (rGender === 'mixed') return false
      if (rGender && rGender !== gGender) return false

      await prisma.$transaction(async (tx) => {
        for (const m of freeMembers) {
          await tx.allocation.create({ data: { studentId: m.id, roomId, status: 'assigned' } })
        }
      })
      r.taken += needed
      if (!roomGender.get(roomId)) roomGender.set(roomId, gGender)

      alreadyAssigned.add(g.leaderId)
      freeMembers.forEach((m) => alreadyAssigned.add(m.id))
      return true
    }

    let assignedCount = 0
    for (const g of groups) {
      if (g.desiredRoomId) {
        const ok = await tryAssignGroupToRoom(g, g.desiredRoomId)
        if (ok) { assignedCount += g.members.length; continue }
      }
      if (g.desiredDormId && g.desiredFloor != null) {
        const candidates = await prisma.room.findMany({
          where: { dormId: g.desiredDormId, number: { startsWith: String(g.desiredFloor) } },
          orderBy: [{ number: 'asc' }],
        })
        let ok = false
        for (const c of candidates) { if ((ok = await tryAssignGroupToRoom(g, c.id))) break }
        if (ok) { assignedCount += g.members.length; continue }
      }
      const allowedNamesForLeader = allowedDormsByFaculty(g.leaderFaculty)
      const fallback = await prisma.room.findMany({
        where: { dorm: { name: { in: allowedNamesForLeader } } },
        orderBy: [{ number: 'asc' }],
        include: { dorm: true },
      })
      let ok = false
      for (const c of fallback) { if ((ok = await tryAssignGroupToRoom(g, c.id))) break }
      if (ok) assignedCount += g.members.length
    }

    return { ok: true, assigned: assignedCount, total: totalStudents }
  }

  @Post('delete-student')
  @UseGuards(AuthGuard('jwt'))
  async deleteStudent(@Req() req: any, @Body() body: { email: string }) {
    assertManager(req)
    const email = (body?.email || '').trim().toLowerCase()
    if (!email) throw new BadRequestException('Email lipsă')

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } })
    if (!user || user.role !== 'student') throw new NotFoundException('Studentul nu a fost găsit')

    await prisma.allocation.deleteMany({ where: { studentId: user.id } })
    return { ok: true }
  }
}
