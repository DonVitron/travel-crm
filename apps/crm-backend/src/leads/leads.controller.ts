import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header as HeaderDec,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ApiKeyGuard } from '../auth/api-key.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AdminOrManagerGuard } from '../auth/admin-or-manager.guard.js';
import type { AuthenticatedRequest } from '../common/authenticated-request.js';
import { parsePage, type ListQueryParams } from '../common/pagination.js';
import { parseLeadId } from '../common/parse-id.js';
import type { LeadFieldsBody } from './lead-fields.js';
import { LeadsService } from './leads.service.js';
import { parseStaleHours } from './stale-hours.js';

@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  // Fixed paths (count, pool, stale, agents) are declared before any `:id` route.

  @UseGuards(JwtAuthGuard)
  @Get('count')
  count(@Req() req: AuthenticatedRequest) {
    return this.leadsService.count(req.user);
  }

  /** Unclaimed leads that any agent can claim. */
  @UseGuards(JwtAuthGuard)
  @Get('pool')
  pool(@Query('page') pageParam?: string) {
    return this.leadsService.listPool(parsePage(pageParam));
  }

  /** Claimed leads nobody has touched for `hours` (default 24). Admin only. */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Get('stale')
  stale(
    @Query('hours') hoursParam?: string,
    @Query('page') pageParam?: string,
  ) {
    return this.leadsService.listStale(
      parseStaleHours(hoursParam),
      parsePage(pageParam),
    );
  }

  /** Active agents for reassignment. Admin or Manager. */
  @UseGuards(JwtAuthGuard, AdminOrManagerGuard)
  @Get('agents')
  async listAgents() {
    const agents = await this.leadsService.listActiveAgents();
    return { data: agents };
  }

  /** Dashboard analytics. Admin or Manager. */
  @UseGuards(JwtAuthGuard, AdminOrManagerGuard)
  @Get('analytics')
  async getAnalytics(
    @Req() req: AuthenticatedRequest,
    @Query('days') daysParam?: string,
  ) {
    const days = daysParam ? parseInt(daysParam, 10) : 30;
    return this.leadsService.getAnalytics(req.user, isNaN(days) ? 30 : days);
  }

  /** Export analytics to CSV. Admin or Manager. */
  @UseGuards(JwtAuthGuard, AdminOrManagerGuard)
  @Get('analytics/export')
  async exportAnalytics(
    @Req() req: AuthenticatedRequest,
    @Query('days') daysParam?: string,
    @Res() res?: any,
  ) {
    const days = daysParam ? parseInt(daysParam, 10) : 30;
    const csv = await this.leadsService.exportAnalyticsCsv(req.user, isNaN(days) ? 30 : days);

    const filename = `analytics-export-${new Date().toISOString().split('T')[0]}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  }

  /** Assignment history for a lead. Admin or Manager. */
  @UseGuards(JwtAuthGuard, AdminOrManagerGuard)
  @Get(':id/assignments')
  getAssignmentHistory(
    @Param('id') id: string,
  ) {
    return this.leadsService.getAssignmentHistory(parseLeadId(id));
  }

  /** Activity log for a lead. Admin or Manager. */
  @UseGuards(JwtAuthGuard, AdminOrManagerGuard)
  @Get(':id/activity')
  getActivityLog(
    @Param('id') id: string,
  ) {
    return this.leadsService.getActivityLog(parseLeadId(id));
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Query('page') pageParam?: string,
    @Query('workflowStatus') workflowStatus?: string,
    @Query('search') search?: string,
    @Query('agentId') agentId?: string,
    @Query('departureDate') departureDate?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: 'ASC' | 'DESC',
  ) {
    const params: ListQueryParams = {
      ...parsePage(pageParam, undefined), // Use default page size, will be overridden by service for status views
      workflowStatus,
      search,
      agentId,
      departureDate,
      sort,
      order,
    };
    return this.leadsService.list(req.user, params);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/flight-options')
  listFlightOptions(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.listFlightOptions(
      req.user,
      parseLeadId(id),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/flight-options')
  createFlightOption(
    @Param('id') id: string,
    @Body()
    body: {
      jsonText?: unknown;
      adultNetPrice?: unknown;
      adultSellingPrice?: unknown;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.createFlightOption(
      req.user,
      parseLeadId(id),
      body,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/flight-options/:optionId')
  updateFlightOption(
    @Param('id') id: string,
    @Param('optionId') optionId: string,
    @Body()
    body: {
      jsonText?: unknown;
      adultNetPrice?: unknown;
      adultSellingPrice?: unknown;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.updateFlightOption(
      req.user,
      parseLeadId(id),
      parseLeadId(optionId),
      body,
    );
  }

    @UseGuards(JwtAuthGuard)
  @Get(':id/flight-options/:optionId/preview-quote')
  async previewFlightOptionQuote(
    @Param('id') id: string,
    @Param('optionId') optionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.previewFlightOptionQuote(
      req.user,
      parseLeadId(id),
      parseLeadId(optionId),
    );
  }

    @UseGuards(JwtAuthGuard)
  @Post(':id/flight-options/:optionId/send-quote')
  sendFlightOptionQuote(
    @Param('id') id: string,
    @Param('optionId') optionId: string,
    @Body()
    body: {
      recipientEmail?: unknown;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.sendFlightOptionQuote(
      req.user,
      parseLeadId(id),
      parseLeadId(optionId),
      body,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/flight-options/:optionId/status')
  updateFlightOptionStatus(
    @Param('id') id: string,
    @Param('optionId') optionId: string,
    @Body() body: { status: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    const status = body?.status;
    if (!status || typeof status !== 'string') {
      throw new BadRequestException('Status is required and must be a string.');
    }
    return this.leadsService.updateFlightOptionStatus(
      req.user,
      parseLeadId(id),
      parseLeadId(optionId),
      status as 'new' | 'sent' | 'viewed' | 'sold' | 'rejected',
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/flight-options/:optionId/primary')
  toggleFlightOptionPrimary(
    @Param('id') id: string,
    @Param('optionId') optionId: string,
    @Body() body: { isPrimary: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    const isPrimary = body?.isPrimary;
    if (typeof isPrimary !== 'boolean') {
      throw new BadRequestException('isPrimary is required and must be a boolean.');
    }
    return this.leadsService.toggleFlightOptionPrimary(
      req.user,
      parseLeadId(id),
      parseLeadId(optionId),
      isPrimary,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getById(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.getById(req.user, parseLeadId(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: LeadFieldsBody) {
    return this.leadsService.create(req.user, body);
  }

  /**
   * Public intake endpoint for website flight request form.
   * Uses X-Api-Key authentication (no JWT).
   * Creates a lead with source='website', unassigned (goes to pool).
   * Requires Idempotency-Key header in format: web-{timestamp}-{random}
   */
  @UseGuards(ApiKeyGuard)
  @Post('public')
  createPublic(
    @Req() req: { headers: Record<string, string | undefined>; body: unknown },
    @Body() body: LeadFieldsBody,
  ) {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      throw new BadRequestException('Missing Idempotency-Key header.');
    }
    console.log('[createPublic] Received body:', JSON.stringify(body, null, 2));
    return this.leadsService.createFromPublicIntake(body, idempotencyKey);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/claim')
  claim(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.leadsService.claim(req.user, parseLeadId(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post(':id/release')
  release(@Param('id') id: string) {
    return this.leadsService.release(parseLeadId(id));
  }

  @UseGuards(JwtAuthGuard, AdminOrManagerGuard)
  @Post(':id/reassign')
  reassign(
    @Param('id') id: string,
    @Body() body: { agentId?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.reassign(parseLeadId(id), body?.agentId, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.updateStatus(
      req.user,
      parseLeadId(id),
      body?.status,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/details')
  updateDetails(
    @Param('id') id: string,
    @Body() body: LeadFieldsBody,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.updateDetails(req.user, parseLeadId(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/flight-details')
  updateFlightDetails(
    @Param('id') id: string,
    @Body() body: { flightDetails?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.updateFlightDetails(
      req.user,
      parseLeadId(id),
      body?.flightDetails,
    );
  }

  /**
   * Close a lead with a mandatory closing reason and optional explanation.
   * Agents, Managers, and Admins can close leads they have access to.
   */
  @UseGuards(JwtAuthGuard)
  @Post(':id/close')
  closeLead(
    @Param('id') id: string,
    @Body() body: { closingReason: unknown; closingExplanation?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.closeLead(req.user, parseLeadId(id), body);
  }

  /**
   * Reopen a closed lead - Admin only.
   * Sets status back to 'processing'.
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post(':id/reopen')
  reopenLead(
    @Param('id') id: string,
    @Body() body: { assignedAgentId?: number | null },
    @Req() req: AuthenticatedRequest,
  ) {
    // undefined = not provided (keep previous), null = explicit pool, number = specific agent
    const assignedAgentId = body?.assignedAgentId ?? undefined;
    return this.leadsService.reopenLead(req.user, parseLeadId(id), assignedAgentId);
  }
}