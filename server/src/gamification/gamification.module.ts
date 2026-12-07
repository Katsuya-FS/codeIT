import { Module } from '@nestjs/common';
import { AuthModule } from '../identity/auth.module';
import { LeaderboardsController, LeaderboardsService } from './leaderboards';

@Module({ imports: [AuthModule], controllers: [LeaderboardsController], providers: [LeaderboardsService] })
export class GamificationModule {}
