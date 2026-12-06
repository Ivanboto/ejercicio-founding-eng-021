import { Body, Controller, HttpStatus, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ClassifierService } from './classifier.service';
import { parseIncomingMessage } from './parse-message';
import type { ClassifierResult } from './types';

/**
 * The entry point the intake agent calls with the data of each message. In a
 * real deployment only the agent can call it, with its own credential. That
 * check is not built here.
 */
@Controller('classifier')
export class ClassifierController {
  constructor(private readonly classifier: ClassifierService) {}

  @Post('messages')
  handleMessage(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): ClassifierResult {
    const result = this.classifier.handleMessage(parseIncomingMessage(body));
    response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
    return result;
  }
}
