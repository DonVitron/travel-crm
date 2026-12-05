import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'node:path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Public } from '../auth/public.decorator.js';
import type { AuthenticatedRequest } from '../common/authenticated-request.js';
import { SettingsService, AllSettings } from './settings.service.js';
import { UpdateSettingsDto, SettingsResponseDto, WebSettingsDto } from './settings.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  async getAll(@Req() req: AuthenticatedRequest): Promise<SettingsResponseDto> {
    // Admin sees all, agents see only public settings
    if (req.user.role === 'admin') {
      return this.settingsService.getAll();
    }
    return this.settingsService.getPublic();
  }

  @Public()
  @Get('public/web')
  async getPublicWeb(): Promise<WebSettingsDto> {
    const all = await this.settingsService.getPublic();
    return all.web;
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @Patch()
  async update(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateSettingsDto,
  ): Promise<SettingsResponseDto> {
    return this.settingsService.update(Number(req.user.id), dto);
  }

  @Get('branding')
  async getBranding(): Promise<AllSettings['branding']> {
    return this.settingsService.getBranding();
  }

  @Get('quote-template')
  async getQuoteTemplate(): Promise<AllSettings['quoteTemplate']> {
    return this.settingsService.getQuoteTemplate();
  }

  @Get('logo')
  async getLogo(): Promise<AllSettings['logo']> {
    return this.settingsService.getLogo();
  }

  @Get('web')
  async getWeb(): Promise<AllSettings['web']> {
    return this.settingsService.getWeb();
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @Post('logo/upload')
  @UseInterceptors(
    FileInterceptor('logo', {
      storage: diskStorage({
        destination: './public/uploads',
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `logo-${uniqueSuffix}${ext}`);
        },
      }),
      fileFilter: (req, file, callback) => {
        const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
        if (allowedMimes.includes(file.mimetype)) {
          callback(null, true);
        } else {
          callback(new Error('Only image files are allowed'), false);
        }
      },
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
      },
    }),
  )
  async uploadLogo(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<{ url: string; altText: string }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const logoUrl = `/uploads/${file.filename}`;
    const updated = await this.settingsService.update(Number(req.user.id), {
      logo: { url: logoUrl, altText: file.originalname },
    });

    return { url: updated.logo.url, altText: updated.logo.altText };
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @Post('favicon/upload')
  @UseInterceptors(
    FileInterceptor('favicon', {
      storage: diskStorage({
        destination: './public/uploads',
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          callback(null, `favicon-${uniqueSuffix}${ext}`);
        },
      }),
      fileFilter: (req, file, callback) => {
        const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/x-icon'];
        if (allowedMimes.includes(file.mimetype)) {
          callback(null, true);
        } else {
          callback(new Error('Only image files are allowed'), false);
        }
      },
      limits: {
        fileSize: 1 * 1024 * 1024, // 1MB
      },
    }),
  )
  async uploadFavicon(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<{ faviconUrl: string }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const faviconUrl = `/uploads/${file.filename}`;
    const updated = await this.settingsService.update(Number(req.user.id), {
      web: { faviconUrl },
    });

    return { faviconUrl: updated.web.faviconUrl };
  }
}