import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class ProvisionUserDto {
  @ApiProperty({ example: 'ketabuser' })
  @IsString()
  @Matches(/^[A-Za-z0-9._-]{3,32}$/)
  username!: string;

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
