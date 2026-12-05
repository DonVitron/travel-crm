import {
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Validate,
  ValidateNested,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { Type } from 'class-transformer';

@ValidatorConstraint({ name: 'isUrlOrRelativePath', async: false })
export class IsUrlOrRelativePath implements ValidatorConstraintInterface {
  validate(value: unknown, _args: ValidationArguments): boolean {
    if (typeof value !== 'string') return false;
    if (value.startsWith('/')) return true;
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }
  defaultMessage(): string {
    return 'logo.url must be a valid URL or a relative path starting with /';
  }
}

export class BrandingSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(7)
  primaryColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(7)
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  emailSignature?: string;
}

export class QuoteTemplateSettingsDto {
  @IsOptional()
  @IsString()
  headerText?: string;

  @IsOptional()
  @IsString()
  footerText?: string;

  @IsOptional()
  @IsString()
  disclaimer?: string;
}

export class LogoSettingsDto {
  @IsOptional()
  @Validate(IsUrlOrRelativePath)
  url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  altText?: string;
}

export class WebSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  siteTitle?: string;

  @IsOptional()
  @Validate(IsUrlOrRelativePath)
  faviconUrl?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => LogoSettingsDto)
  logo?: LogoSettingsDto;
}

export class UpdateSettingsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => BrandingSettingsDto)
  branding?: BrandingSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => QuoteTemplateSettingsDto)
  quoteTemplate?: QuoteTemplateSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => LogoSettingsDto)
  logo?: LogoSettingsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => WebSettingsDto)
  web?: WebSettingsDto;
}

export class SettingsResponseDto {
  branding: BrandingSettingsDto;
  quoteTemplate: QuoteTemplateSettingsDto;
  logo: LogoSettingsDto;
  web: WebSettingsDto;
}