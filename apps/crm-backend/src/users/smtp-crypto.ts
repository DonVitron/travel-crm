
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SmtpCryptoService {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const encryptionKey = config.get<string>('SMTP_ENCRYPTION_KEY');

    if (
      !encryptionKey ||
      !/^[0-9a-fA-F]{64}$/.test(encryptionKey)
    ) {
      throw new Error(
        'SMTP_ENCRYPTION_KEY must contain exactly 64 hexadecimal characters.',
      );
    }

    this.key = Buffer.from(encryptionKey, 'hex');
  }

  encrypt(password: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);

    const encrypted = Buffer.concat([
      cipher.update(password, 'utf8'),
      cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
      iv.toString('hex'),
      authTag.toString('hex'),
      encrypted.toString('hex'),
    ].join(':');
  }

  decrypt(value: string): string {
    try {
      const [ivHex, authTagHex, encryptedHex] = value.split(':');

      if (
        !ivHex ||
        !authTagHex ||
        !encryptedHex ||
        !/^[0-9a-f]+$/i.test(ivHex) ||
        !/^[0-9a-f]+$/i.test(authTagHex) ||
        !/^[0-9a-f]+$/i.test(encryptedHex)
      ) {
        throw new Error('Invalid encrypted credential.');
      }

      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.key,
        Buffer.from(ivHex, 'hex'),
      );

      decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

      return Buffer.concat([
        decipher.update(Buffer.from(encryptedHex, 'hex')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new Error('Unable to decrypt SMTP credentials.');
    }
  }
}
