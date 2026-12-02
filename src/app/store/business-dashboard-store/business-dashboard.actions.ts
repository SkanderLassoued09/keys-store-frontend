import { createAction, props } from '@ngrx/store';
import { HanoutPeriod, HanoutStats } from '@/layout/service/analytics.service';

// "Statistique Hanout" dashboard.
export const loadHanoutStats = createAction('[Statistique Hanout] Load', props<{ period: HanoutPeriod }>());
export const loadHanoutStatsSuccess = createAction('[Statistique Hanout] Load Success', props<{ data: HanoutStats }>());
export const loadHanoutStatsFailure = createAction('[Statistique Hanout] Load Failure', props<{ error: string }>());
