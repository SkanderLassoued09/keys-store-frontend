import { createAction, props } from '@ngrx/store';
import { EmployeeAnalytics, EmployeePrimes } from '@/layout/service/analytics.service';

export const loadEmployeeAnalytics = createAction('[Employee Dashboard] Load', props<{ startDate: string; endDate: string }>());
export const loadEmployeeAnalyticsSuccess = createAction('[Employee Dashboard] Load Success', props<{ employees: EmployeeAnalytics[] }>());
export const loadEmployeeAnalyticsFailure = createAction('[Employee Dashboard] Load Failure', props<{ error: string }>());

// Monthly primes + quarterly payout cycle (month is 1-12).
export const loadEmployeePrimes = createAction('[Employee Dashboard] Load Primes', props<{ year: number; month: number }>());
export const loadEmployeePrimesSuccess = createAction('[Employee Dashboard] Load Primes Success', props<{ primes: EmployeePrimes }>());
export const loadEmployeePrimesFailure = createAction('[Employee Dashboard] Load Primes Failure', props<{ error: string }>());
