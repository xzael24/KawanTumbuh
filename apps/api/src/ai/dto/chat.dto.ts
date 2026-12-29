import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ChatDto {
  @IsString()
  @IsNotEmpty({ message: 'message wajib diisi' })
  @MaxLength(2000, { message: 'Pesan maksimal 2000 karakter' })
  message!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'session_id maksimal 100 karakter' })
  session_id?: string;
}
