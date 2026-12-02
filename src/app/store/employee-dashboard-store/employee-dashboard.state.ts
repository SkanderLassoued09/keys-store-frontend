import { EmployeeAnalytics, EmployeePrimes } from '@/layout/service/analytics.service';

export interface EmployeeDashboardState {
    loading: boolean;
    dateRange: { startDate: string | null; endDate: string | null };
    employees: EmployeeAnalytics[];
    error: string | null;
    primes: EmployeePrimes | null;
    primesLoading: boolean;
    primesError: string | null;
}

export const initialState: EmployeeDashboardState = {
    loading: false,
    dateRange: { startDate: null, endDate: null },
    employees: [],
    error: null,
    primes: null,
    primesLoading: false,
    primesError: null
};
