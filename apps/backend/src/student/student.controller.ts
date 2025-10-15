import {
  Body, Controller, Get, Post, Delete,
  UseGuards, Req, ForbiddenException, BadRequestException
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const ALLOWED_BY_FACULTY: Record<string, string[]> = {
  AC: ['P5', 'P6', 'P16', 'P22'],
  ETTI: ['Leu A', 'P15'],
}

@Controller('student')
export class StudentController {
  @Get('preferences')
  @UseGuards(AuthGuard('jwt'))
  async getPreferences(@Req() req: any) {
    if (req.user?.role !== 'student') throw new ForbiddenException('Numai studenții')
    const pref = await prisma.preference.findUnique({
      where: { studentId: req.user.sub },
      include: { desiredDorm: true, desiredRoom: true },
    })

    const dorms = await prisma.dorm.findMany({ orderBy: { name: 'asc' } })

    return {
      dorms: dorms.map(d => ({ id: d.id, name: d.name })),
      preference: pref ? {
        desiredDormId:  pref.desiredDormId,
        desiredFloor:   pref.desiredFloor,
        desiredRoomId:  pref.desiredRoomId,
        roommateEmails: pref.roommateEmails,
      } : null,
    }
  }

  @Post('preferences')
  @UseGuards(AuthGuard('jwt'))
  async savePreferences(@Req() req: any, @Body() body: {
    desiredDormId?: string | null
    desiredFloor?: number | null
    desiredRoomId?: string | null
    roommates?: string[] | null
  }) {
    if (req.user?.role !== 'student') throw new ForbiddenException('Numai studenții')

    const me = await prisma.user.findUnique({ where: { id: req.user.sub }, select: { faculty: true } })
    if (!me) throw new ForbiddenException('Utilizator inexistent')

    const desiredDormId = body?.desiredDormId || null
    const desiredFloor  = body?.desiredFloor ?? null
    const desiredRoomId = body?.desiredRoomId || null

    const roommateEmails = Array.isArray(body?.roommates)
      ? Array.from(new Set(body.roommates.map(e => String(e || '').trim().toLowerCase()).filter(Boolean)))
      : []

    if (desiredDormId) {
      const dorm = await prisma.dorm.findUnique({ where: { id: desiredDormId } })
      if (!dorm) throw new BadRequestException('Căminul selectat nu există')

      // validare cămin cu facultatea
      const allowed = ALLOWED_BY_FACULTY[me.faculty] || []
      if (!allowed.includes(dorm.name)) throw new BadRequestException('Căminul ales nu este disponibil pentru facultatea ta')
    }

    if (desiredRoomId) {
      const room = await prisma.room.findUnique({ where: { id: desiredRoomId }, include: { dorm: true } })
      if (!room) throw new BadRequestException('Camera selectată nu există')
      if (desiredDormId && room.dormId !== desiredDormId) throw new BadRequestException('Camera selectată nu aparține căminului ales')
      if (desiredFloor) {
        const floorFromNumber = Number(room.number[0])
        if (floorFromNumber !== desiredFloor) throw new BadRequestException('Camera selectată nu este pe etajul ales')
      }
    }

    // validare colegi – existență + aceeași facultate + același gen (blocant)
    if (roommateEmails.length) {
      const users = await prisma.user.findMany({
        where: { email: { in: roommateEmails } },
        select: { email: true, faculty: true, gender: true },
      })
      const meUser = await prisma.user.findUnique({ where: { id: req.user.sub }, select: { faculty: true, gender: true } })
      const map = new Map(users.map(u => [u.email.toLowerCase(), { faculty: u.faculty, gender: u.gender }]))
      const errors = roommateEmails.map(email => {
        const u = map.get(email)
        if (!u) return { email, reason: 'not_registered' as const }
        if (u.faculty !== meUser!.faculty) return { email, reason: 'other_faculty' as const }
        if (u.gender !== meUser!.gender) return { email, reason: 'other_gender' as const }
        return null
      }).filter(Boolean) as { email: string; reason: 'not_registered'|'other_faculty'|'other_gender' }[]
      if (errors.length) throw new BadRequestException({ message: 'Unele emailuri de colegi nu sunt valide', errors })
    }

    await prisma.preference.upsert({
      where:  { studentId: req.user.sub },
      update: { desiredDormId, desiredFloor: desiredFloor as number | null, desiredRoomId, roommateEmails },
      create: { studentId: req.user.sub, desiredDormId, desiredFloor: desiredFloor as number | null, desiredRoomId, roommateEmails },
    })

    return { ok: true }
  }

  // ➕ includem și numele în răspuns
  @Post('validate-roommates')
  @UseGuards(AuthGuard('jwt'))
  async validateRoommates(@Req() req: any, @Body() body: { emails: string[] }) {
    if (req.user?.role !== 'student') throw new ForbiddenException('Numai studenții')

    const me = await prisma.user.findUnique({
      where: { id: req.user.sub },
      select: { faculty: true, gender: true },
    })
    if (!me) throw new ForbiddenException('Utilizator inexistent')

    const emails = Array.isArray(body?.emails)
      ? Array.from(new Set(body.emails.map(e => String(e || '').trim().toLowerCase()).filter(Boolean)))
      : []
    if (emails.length === 0) return []

    const users = await prisma.user.findMany({
      where: { email: { in: emails } },
      select: { email: true, faculty: true, name: true, gender: true },
    })
    const map = new Map(users.map(u => [u.email.toLowerCase(), u]))

    return emails.map(email => {
      const u = map.get(email)
      return {
        email,
        exists: !!u,
        eligible: !!u && u.faculty === me.faculty,
        sameGender: !!u && u.gender === me.gender, // <-- NOU
        name: u?.name ?? null,
      }
    })
  }

  @Get('assignment')
  @UseGuards(AuthGuard('jwt'))
  async getAssignment(@Req() req: any) {
    if (req.user?.role !== 'student') throw new ForbiddenException('Numai studenții')

    const alloc = await prisma.allocation.findFirst({
      where: { studentId: req.user.sub, status: 'assigned' },
      include: {
        room: {
          include: { dorm: true, allocations: { where: { status: 'assigned' }, include: { student: true } } },
        },
      },
    })

    if (!alloc) return { assigned: false }

    const mates = (alloc.room.allocations || [])
      .filter(a => a.studentId !== req.user.sub)
      .map(a => ({ id: a.student.id, name: a.student.name, email: a.student.email }))

    return {
      assigned: true,
      dorm: { id: alloc.room.dorm.id, name: alloc.room.dorm.name },
      room: { id: alloc.room.id, number: alloc.room.number },
      roommates: mates,
    }
  }

  @Delete('assignment')
  @UseGuards(AuthGuard('jwt'))
  async dropAssignment(@Req() req: any) {
    if (req.user?.role !== 'student') throw new ForbiddenException('Numai studenții')
    await prisma.allocation.deleteMany({ where: { studentId: req.user.sub, status: 'assigned' } })
    return { ok: true }
  }
}
