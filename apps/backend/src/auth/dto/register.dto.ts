import { IsEmail, IsNotEmpty, IsString, IsEnum, IsNumber } from 'class-validator'
import { Faculty, StudyLevel, Gender } from '@prisma/client'

export class RegisterDto {
  @IsString() @IsNotEmpty() firstName: string
  @IsString() @IsNotEmpty() lastName: string
  @IsEmail() email: string
  @IsString() @IsNotEmpty() password: string

  @IsEnum(Faculty) faculty: Faculty
  @IsEnum(StudyLevel) year: StudyLevel
  @IsNumber() gpa: number

  @IsEnum(Gender) gender: Gender
}
