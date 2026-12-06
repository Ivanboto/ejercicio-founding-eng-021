import { Injectable } from '@nestjs/common';
import { Channel } from './types';

/** A message for the requester. It goes out through the channel they used. */
export interface OutgoingMessage {
  channel: Channel;
  to: string;
  text: string;
}

/**
 * Where the system leaves the messages it sends. It stands in for the Legal
 * mailbox and the chat bot, which are not connected here: a message is kept
 * in memory with its channel and recipient, and nothing leaves the process.
 */
@Injectable()
export class Outbox {
  private readonly messages: OutgoingMessage[] = [];

  send(message: OutgoingMessage): void {
    this.messages.push(message);
  }

  all(): readonly OutgoingMessage[] {
    return this.messages;
  }
}
