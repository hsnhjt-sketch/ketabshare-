import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class ProvisionUserDto {
  @ApiProperty({ example: '00123456' })
  @IsString()
  @Matches(/^[0-9A-Za-z-]{3,32}$/)
  employeeCode!: string;

  @ApiProperty()
  @IsString()
  displayName!: string;

  @ApiProperty({ minLength: 12 })
  @IsString()
  @MinLength(12)
  initialPassword!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;
}
