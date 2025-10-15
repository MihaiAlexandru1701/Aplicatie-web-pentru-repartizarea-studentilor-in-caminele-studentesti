import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { AuthModule } from './auth/auth.module'
import { UsersModule } from './users/users.module'
import { StudentModule } from './student/student.module'
import { PublicModule } from './public/public.module'
import { ManagerModule } from './manager/manager.module'

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'dev_secret',
      signOptions: { expiresIn: '7d' },
    }),
    UsersModule,
    AuthModule,
    StudentModule,
    PublicModule,
    ManagerModule,
  ],
})
export class AppModule {}
