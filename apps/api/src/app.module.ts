import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { RealtimeModule } from './common/realtime.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { PosModule } from './modules/pos/pos.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { OrdersModule } from './modules/orders/orders.module';
import { CrmModule } from './modules/crm/crm.module';
import { CmsModule } from './modules/cms/cms.module';
import { AiModule } from './modules/ai/ai.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';

@Module({
  imports: [
    DatabaseModule,
    RealtimeModule,
    AuthModule,
    CatalogModule,
    InventoryModule,
    PosModule,
    ProcurementModule,
    OrdersModule,
    CrmModule,
    CmsModule,
    AiModule,
    AnalyticsModule,
  ],
})
export class AppModule {}
