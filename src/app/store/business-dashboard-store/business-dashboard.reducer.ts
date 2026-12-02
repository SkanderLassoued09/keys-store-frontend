import { createReducer, on } from '@ngrx/store';
import { initialState } from './business-dashboard.state';
import * as BusinessActions from './business-dashboard.actions';

export const businessDashboardReducer = createReducer(
    initialState,

    on(BusinessActions.loadHanoutStats, (state, { period }) => ({
        ...state,
        loading: true,
        period,
        error: null
    })),
    on(BusinessActions.loadHanoutStatsSuccess, (state, { data }) => ({
        ...state,
        data,
        loading: false,
        error: null
    })),
    on(BusinessActions.loadHanoutStatsFailure, (state, { error }) => ({
        ...state,
        loading: false,
        error
    }))
);
