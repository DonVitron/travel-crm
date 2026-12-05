import { Module } from '@nestjs/common';
import { SmtpCryptoService } from './smtp-crypto.js';
import { SmtpMailService } from './smtp-mail.service.js';

@Module({
  providers: [
    SmtpCryptoService,
    SmtpMailService,
  ],
  exports: [
    SmtpCryptoService,
    SmtpMailService,
  ],
})
export class SmtpModule {}