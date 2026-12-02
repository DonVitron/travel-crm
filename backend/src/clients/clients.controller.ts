import {
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Delete,
  Body,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/authenticated-request.js';
import { parseClientId } from '../common/parse-id.js';
import { parsePage } from '../common/pagination.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import {
  ClientsService,
  type UpdateClientFromLeadInput,
  type CreateClientInput,
  type UpdateClientInput,
} from './clients.service.js';

@UseGuards(JwtAuthGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Query('page') pageParam?: string,
    @Query('search') searchParam?: string,
    @Query('createdAtFrom') createdAtFrom?: string,
    @Query('createdAtTo') createdAtTo?: string,
    @Query('leadCountBucket') leadCountBucket?: string,
    @Query('leadStatus') leadStatus?: string,
  ) {
    // Validate page first, then search, same order as before the refactor.
    const paging = parsePage(pageParam);
    const search = this.clientsService.normalizeSearch(searchParam);

    const filters = {
      createdAtFrom,
      createdAtTo,
      leadCountBucket,
      leadStatus,
    };

    return this.clientsService.list(req.user, paging, search, filters);
  }

  @Get('from-lead/:leadId')
  getFromLead(
    @Param('leadId') leadId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.getFromLead(
      req.user,
      parseClientId(leadId),
    );
  }

  @Get(':id')
  getById(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.clientsService.getById(req.user, parseClientId(id));
  }

  @Get('by-customer-id/:customerId')
  getByCustomerId(@Param('customerId') customerId: string, @Req() req: AuthenticatedRequest) {
    return this.clientsService.getByCustomerId(req.user, customerId);
  }

  @Patch('from-lead/:leadId')
  updateFromLead(
    @Param('leadId') leadId: string,
    @Body() body: UpdateClientFromLeadInput,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.updateFromLead(
      req.user,
      parseClientId(leadId),
      body,
    );
  }

  // Admin-only: Create a new customer
  @UseGuards(RolesGuard)
  @Roles('admin')
  @Post()
  create(@Body() body: CreateClientInput, @Req() req: AuthenticatedRequest) {
    return this.clientsService.create(req.user, body);
  }

  // Admin-only: Update a customer
  @UseGuards(RolesGuard)
  @Roles('admin')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: UpdateClientInput,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.clientsService.update(req.user, parseClientId(id), body);
  }

  // Admin-only: Delete a customer
  @UseGuards(RolesGuard)
  @Roles('admin')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.clientsService.remove(req.user, parseClientId(id));
  }
}