import { Injectable, UnauthorizedException } from '@nestjs/common'
import { UsersService } from '../users/users.service'
import * as bcrypt from 'bcrypt'
import { JwtService } from '@nestjs/jwt'

@Injectable()
export class AuthService {
  constructor(private users: UsersService, private jwt: JwtService) {}

  async validateUser(email: string, password: string) {
    const user = await this.users.findByEmail(email)
    if (!user) throw new UnauthorizedException('Credențiale invalide')
    const ok = await bcrypt.compare(password, user.password)
    if (!ok) throw new UnauthorizedException('Credențiale invalide')
    return user
  }

  async login(email: string, password: string) {
    const user = await this.validateUser(email, password)
    const payload = { sub: user.id, role: user.role, email: user.email, name: user.name }
    const access_token = await this.jwt.signAsync(payload)
    return {
      access_token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    }
  }
}
