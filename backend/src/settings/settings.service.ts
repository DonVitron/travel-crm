import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

type SettingsRow = {
  id: number;
  key: string;
  value: string;
  description: string | null;
  updated_by: number | null;
  created_at: Date | string;
  updated_at: Date | string;
};

export type BrandingSettings = {
  companyName: string;
  tagline: string;
  address: string;
  primaryColor: string;
  secondaryColor: string;
  emailSignature: string;
};

export type QuoteTemplateSettings = {
  headerText: string;
  footerText: string;
  disclaimer: string;
};

export type LogoSettings = {
  url: string;
  altText: string;
};

export type AllSettings = {
  branding: BrandingSettings;
  quoteTemplate: QuoteTemplateSettings;
  logo: LogoSettings;
};

const DEFAULT_BRANDING: BrandingSettings = {
  companyName: 'BUSINESS-SKY',
  tagline: 'Executive Travel Management',
  address: '',
  primaryColor: '#D4AF37',
  secondaryColor: '#0A0A0A',
  emailSignature: '',
};

const DEFAULT_QUOTE_TEMPLATE: QuoteTemplateSettings = {
  headerText: '',
  footerText: '',
  disclaimer:
    'This quote is subject to availability and fare rules at the time of booking. Prices are not guaranteed until ticketed.',
};

const DEFAULT_LOGO: LogoSettings = {
  url: '',
  altText: 'Company Logo',
};

@Injectable()
export class SettingsService {
  constructor(private readonly dataSource: DataSource) {}

  async getAll(): Promise<AllSettings> {
    const rows = await this.dataSource.query(
      `SELECT \`key\`, \`value\` FROM global_settings WHERE \`key\` IN ('branding', 'quote_template', 'logo')`,
    );

    const settingsMap = new Map<string, unknown>();
    for (const row of rows) {
      // MySQL JSON columns return already-parsed objects, not strings
      const value = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      settingsMap.set(row.key, value);
    }

    return {
      branding: { ...DEFAULT_BRANDING, ...(settingsMap.get('branding') as object) },
      quoteTemplate: { ...DEFAULT_QUOTE_TEMPLATE, ...(settingsMap.get('quote_template') as object) },
      logo: { ...DEFAULT_LOGO, ...(settingsMap.get('logo') as object) },
    };
  }

  async getPublic(): Promise<AllSettings> {
    // Public settings (no auth needed) - for email templates
    return this.getAll();
  }

  async update(
    userId: number,
    dto: {
      branding?: Partial<BrandingSettings>;
      quoteTemplate?: Partial<QuoteTemplateSettings>;
      logo?: Partial<LogoSettings>;
    },
  ): Promise<AllSettings> {
    const current = await this.getAll();

    const updated: AllSettings = {
      branding: { ...current.branding, ...dto.branding },
      quoteTemplate: { ...current.quoteTemplate, ...dto.quoteTemplate },
      logo: { ...current.logo, ...dto.logo },
    };

    // Validate colors
    if (dto.branding?.primaryColor && !/^#[0-9A-Fa-f]{6}$/.test(dto.branding.primaryColor)) {
      throw new BadRequestException('primaryColor must be a valid hex color (e.g., #D4AF37)');
    }
    if (dto.branding?.secondaryColor && !/^#[0-9A-Fa-f]{6}$/.test(dto.branding.secondaryColor)) {
      throw new BadRequestException('secondaryColor must be a valid hex color (e.g., #0A0A0A)');
    }

    // Validate logo URL if provided - accept full URLs or relative paths starting with /
    if (dto.logo?.url && dto.logo.url !== '') {
      const url = dto.logo.url;
      const isValid = url.startsWith('/') || (() => {
        try {
          new URL(url);
          return true;
        } catch {
          return false;
        }
      })();
      if (!isValid) {
        throw new BadRequestException('logo.url must be a valid URL or a relative path starting with /');
      }
    }

    const updates = [
      {
        key: 'branding',
        value: JSON.stringify(updated.branding),
        description: 'Company branding settings',
      },
      {
        key: 'quote_template',
        value: JSON.stringify(updated.quoteTemplate),
        description: 'Quote email template customization',
      },
      {
        key: 'logo',
        value: JSON.stringify(updated.logo),
        description: 'Global logo settings',
      },
    ];

    for (const setting of updates) {
      await this.dataSource.query(
        `
        UPDATE global_settings
        SET \`value\` = ?, updated_by = ?, updated_at = NOW()
        WHERE \`key\` = ?
        `,
        [setting.value, userId, setting.key],
      );
    }

    return updated;
  }

  async getBranding(): Promise<BrandingSettings> {
    const all = await this.getAll();
    return all.branding;
  }

  async getQuoteTemplate(): Promise<QuoteTemplateSettings> {
    const all = await this.getAll();
    return all.quoteTemplate;
  }

  async getLogo(): Promise<LogoSettings> {
    const all = await this.getAll();
    return all.logo;
  }
}