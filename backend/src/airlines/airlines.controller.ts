
import {
  Body,
  Controller,
  Get,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AirlinesService } from './airlines.service.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller('airlines')
export class AirlinesController {
  constructor(private readonly airlinesService: AirlinesService) {}

  @Get()
  listAirlines() {
    return this.airlinesService.listAirlines();
  }

  @Patch('mapping')
  saveAirlineMapping(
    @Body() body: { code?: unknown; name?: unknown },
  ) {
    return this.airlinesService.saveAirlineMapping(body);
  }
}
