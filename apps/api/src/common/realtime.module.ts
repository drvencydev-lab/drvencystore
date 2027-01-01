import { Global, Injectable, Module, Controller, Sse, MessageEvent } from '@nestjs/common';
import { Observable, Subject, map } from 'rxjs';

export interface RetailEvent {
  type: 'pos_sale' | 'online_order' | 'stock_update' | 'payment_verified' | 'payment_failed';
  payload: any;
  timestamp: string;
}

@Injectable()
export class RealtimeService {
  private readonly subject = new Subject<RetailEvent>();

  emit(type: RetailEvent['type'], payload: any) {
    this.subject.next({ type, payload, timestamp: new Date().toISOString() });
  }

  stream(): Observable<MessageEvent> {
    return this.subject.asObservable().pipe(
      map((ev) => ({ data: ev })),
    );
  }
}

@Controller('api/v1/events')
export class RealtimeController {
  constructor(private readonly realtime: RealtimeService) {}

  @Sse('stream')
  stream(): Observable<MessageEvent> {
    return this.realtime.stream();
  }
}

@Global()
@Module({
  providers: [RealtimeService],
  controllers: [RealtimeController],
  exports: [RealtimeService],
})
export class RealtimeModule {}
