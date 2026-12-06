import { Module } from '@nestjs/common';
import { ClassifierModule } from './classifier/classifier.module';
import { PermissionsModule } from './permissions/permissions.module';

@Module({ imports: [PermissionsModule, ClassifierModule] })
export class AppModule {}
