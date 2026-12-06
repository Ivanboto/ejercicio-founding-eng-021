import { Module } from '@nestjs/common';
import { SharedModule } from '../shared/shared.module';
import { ClassifierController } from './classifier.controller';
import { ClassifierService } from './classifier.service';

@Module({
  imports: [SharedModule],
  controllers: [ClassifierController],
  providers: [ClassifierService],
})
export class ClassifierModule {}
