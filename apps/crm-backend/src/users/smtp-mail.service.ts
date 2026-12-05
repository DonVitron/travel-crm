import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class SmtpMailService {
  constructor(private readonly config: ConfigService) {}

  async sendMail(options: {
    fromName: string;
    fromEmail: string;
    password: string;
    to: string;
    subject: string;
    html: string;
    text: string;
  }) {
    const host = this.config.get<string>('SMTP_HOST');
    const portValue = this.config.get<string>('SMTP_PORT');
    const secureValue = this.config.get<string>('SMTP_SECURE');

    const port = Number(portValue);

    if (
      !host ||
      !portValue ||
      !Number.isInteger(port) ||
      port <= 0 ||
      port > 65535 ||
      !secureValue
    ) {
      throw new ServiceUnavailableException(
        'SMTP server configuration is incomplete. Contact the administrator.',
      );
    }

    const secure = secureValue.toLowerCase() === 'true';

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user: options.fromEmail,
        pass: options.password,
      },
    });

    return transporter.sendMail({
      from: {
        name: options.fromName,
        address: options.fromEmail,
      },
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
  }
}