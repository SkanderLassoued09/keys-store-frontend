import { HanoutPeriod, HanoutStats } from '@/layout/service/analytics.service';

export interface BusinessDashboardState {
    loading: boolean;
    period: HanoutPeriod;
    data: HanoutStats | null;
    error: string | null;
}

export const initialState: BusinessDashboardState = {
    loading: false,
    period: 'month',
    data: null,
    error: null
};
