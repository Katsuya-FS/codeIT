import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

export class EncryptedCredentialsDto {
  @IsString() @IsIn(['v1']) version!: 'v1';
  @IsString() @MinLength(8) @MaxLength(64) keyId!: string;
  @IsString() @MinLength(16) @MaxLength(1024) encryptedKey!: string;
  @IsString() @MinLength(12) @MaxLength(64) iv!: string;
  @IsString() @MinLength(24) @MaxLength(4096) ciphertext!: string;
}
