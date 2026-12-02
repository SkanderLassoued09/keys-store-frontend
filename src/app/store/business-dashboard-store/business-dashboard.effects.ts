import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { AnalyticsService } from '@/layout/service/analytics.service';
import * as BusinessActions from './business-dashboard.actions';

const extractBackendMessage = (error: any, fallback: string): string => error?.error?.message || error?.message || fallback;

export const loadHanoutStats$ = createEffect(
    (actions$ = inject(Actions), analyticsService = inject(AnalyticsService)) =>
        actions$.pipe(
            ofType(BusinessActions.loadHanoutStats),
            switchMap(({ period }) =>
                analyticsService.getHanout(period).pipe(
                    map((data) => BusinessActions.loadHanoutStatsSuccess({ data })),
                    catchError((error) => of(BusinessActions.loadHanoutStatsFailure({ error: extractBackendMessage(error, 'Échec du chargement de Statistique Hanout') })))
                )
            )
        ),
    { functional: true }
);
