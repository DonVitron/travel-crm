
import { Module } from '@nestjs/common';
import { AirlinesController } from './airlines.controller.js';
import { AirlinesService } from './airlines.service.js';

@Module({
  controllers: [AirlinesController],
  providers: [AirlinesService],
})
export class AirlinesModule {}
