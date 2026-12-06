import { Body, Controller, Post } from '@nestjs/common';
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
  handleMessage(@Body() body: unknown): ClassifierResult {
    return this.classifier.handleMessage(parseIncomingMessage(body));
  }
}
