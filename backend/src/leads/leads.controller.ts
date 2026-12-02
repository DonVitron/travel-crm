import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AdminOrManagerGuard } from '../auth/admin-or-manager.guard.js';
import type { AuthenticatedRequest } from '../common/authenticated-request.js';
import { parsePage, type ListQueryParams } from '../common/pagination.js';
import { parseLeadId } from '../common/parse-id.js';
import type { LeadFieldsBody } from './lead-fields.js';
import { LeadsService } from './leads.service.js';
import { parseStaleHours } from './stale-hours.js';

@UseGuards(JwtAuthGuard)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  // Fixed paths (count, pool, stale, agents) are declared before any `:id` route.

  @Get('count')
  count(@Req() req: AuthenticatedRequest) {
    return this.leadsService.count(req.user);
  }

  /** Unclaimed leads that any agent can claim. */
  @Get('pool')
  pool(@Query('page') pageParam?: string) {
    return this.leadsService.listPool(parsePage(pageParam));
  }

  /** Claimed leads nobody has touched for `hours` (default 24). Admin only. */
  @UseGuards(RolesGuard)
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
  @UseGuards(AdminOrManagerGuard)
  @Get('agents')
  async listAgents() {
    const agents = await this.leadsService.listActiveAgents();
    return { data: agents };
  }

  /** Dashboard analytics. Admin or Manager. */
  @UseGuards(AdminOrManagerGuard)
  @Get('analytics')
  async getAnalytics(
    @Req() req: AuthenticatedRequest,
    @Query('days') daysParam?: string,
  ) {
    const days = daysParam ? parseInt(daysParam, 10) : 30;
    return this.leadsService.getAnalytics(req.user, isNaN(days) ? 30 : days);
  }

  /** Export analytics to CSV. Admin or Manager. */
  @UseGuards(AdminOrManagerGuard)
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
  @UseGuards(AdminOrManagerGuard)
  @Get(':id/assignments')
  getAssignmentHistory(
    @Param('id') id: string,
  ) {
    return this.leadsService.getAssignmentHistory(parseLeadId(id));
  }

  /** Activity log for a lead. Admin or Manager. */
  @UseGuards(AdminOrManagerGuard)
  @Get(':id/activity')
  getActivityLog(
    @Param('id') id: string,
  ) {
    return this.leadsService.getActivityLog(parseLeadId(id));
  }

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

  @Get(':id')
  getById(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.getById(req.user, parseLeadId(id));
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: LeadFieldsBody) {
    return this.leadsService.create(req.user, body);
  }

  @Post(':id/claim')
  claim(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.leadsService.claim(req.user, parseLeadId(id));
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @Post(':id/release')
  release(@Param('id') id: string) {
    return this.leadsService.release(parseLeadId(id));
  }

  @UseGuards(AdminOrManagerGuard)
  @Post(':id/reassign')
  reassign(
    @Param('id') id: string,
    @Body() body: { agentId?: unknown },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.reassign(parseLeadId(id), body?.agentId, req.user);
  }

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

  @Patch(':id/details')
  updateDetails(
    @Param('id') id: string,
    @Body() body: LeadFieldsBody,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.leadsService.updateDetails(req.user, parseLeadId(id), body);
  }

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
}