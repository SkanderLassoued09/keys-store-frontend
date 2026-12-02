import { createReducer, on } from '@ngrx/store';
import { initialState } from './employee-dashboard.state';
import * as DashboardActions from './employee-dashboard.actions';

export const employeeDashboardReducer = createReducer(
    initialState,

    on(DashboardActions.loadEmployeeAnalytics, (state, { startDate, endDate }) => ({
        ...state,
        loading: true,
        dateRange: { startDate, endDate },
        error: null
    })),
    on(DashboardActions.loadEmployeeAnalyticsSuccess, (state, { employees }) => ({
        ...state,
        employees,
        loading: false,
        error: null
    })),
    on(DashboardActions.loadEmployeeAnalyticsFailure, (state, { error }) => ({
        ...state,
        loading: false,
        error
    })),
    on(DashboardActions.loadEmployeePrimes, (state) => ({ ...state, primesLoading: true, primesError: null })),
    on(DashboardActions.loadEmployeePrimesSuccess, (state, { primes }) => ({ ...state, primes, primesLoading: false })),
    on(DashboardActions.loadEmployeePrimesFailure, (state, { error }) => ({ ...state, primesLoading: false, primesError: error }))
);
