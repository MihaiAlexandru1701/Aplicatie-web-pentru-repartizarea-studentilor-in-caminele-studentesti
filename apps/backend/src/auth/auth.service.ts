import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'
import { JwtService } from '@nestjs/jwt'
import { RegisterDto } from './dto/register.dto'

const prisma = new PrismaClient()

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const existing = await prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } })
    if (existing) throw new BadRequestException('Emailul este deja folosit')

    const hashed = await bcrypt.hash(dto.password, 10)
    const user = await prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        password: hashed,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        name: `${dto.firstName.trim()} ${dto.lastName.trim()}`,
        faculty: dto.faculty,
        year: dto.year,
        role: 'student',
        gpa: dto.gpa,
        gender: dto.gender, // nou
      },
    })

    const token = await this.jwt.signAsync({ sub: user.id, role: user.role })
    const { password, ...safe } = user
    return { token, user: safe }
  }

  private async validate(email: string, password: string) {
    // apărare împotriva body invalid (altfel aruncă 500 pe toLowerCase/compare)
    if (!email || !password) throw new UnauthorizedException('Credențiale invalide')

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    if (!user) throw new UnauthorizedException('Credențiale invalide')
    const ok = await bcrypt.compare(password, user.password)
    if (!ok) throw new UnauthorizedException('Credențiale invalide')
    return user
  }

  async login(email: string, password: string) {
    const user = await this.validate(email, password)
    const token = await this.jwt.signAsync({ sub: user.id, role: user.role })
    const { password: _p, ...safe } = user
    return { token, user: safe }
  }

  async me(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new UnauthorizedException()
    const { password, ...safe } = user
    return { user: safe }
  }
}
