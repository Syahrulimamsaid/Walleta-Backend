export interface MonthlyReportQuery {
  year?: number;
  month?: number;
}

export interface YearlyReportQuery {
  year?: number;
}

export interface DateRangeReportQuery {
  startDate?: Date;
  endDate?: Date;
  year?: number;
  month?: number;
}
