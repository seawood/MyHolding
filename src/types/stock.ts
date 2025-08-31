/**
 * 股票相关的类型定义
 * 定义股票持仓信息和计算指标的数据结构
 */

export interface StockHolding {
  id: string;
  name: string;          // 股票名称
  code: string;          // 股票代码
  industry: string;      // 所属行业
  shares: number;        // 持有股数
  costPrice: number;     // 持有成本价
  dividendPer10Shares: number;  // 预计10股分红金额
  yearDividendReceived: number; // 本年已分红金额
  currentPrice: number;  // 当前股价（市价）
  
  // 计算指标
  marketDividendRate: number;    // 市价股息率
  costDividendRate: number;      // 成本价股息率
  holdingCost: number;           // 持仓成本
  marketValue: number;           // 持仓市值
  profitLoss: number;            // 盈亏金额
  profitLossRate: number;        // 盈亏比例
  costRatio: number;             // 持仓成本占整体持仓的比例
  expectedYearDividend: number;  // 预计年分红金额
}

export interface IndustryStats {
  industry: string;
  holdingCost: number;      // 行业持仓成本
  marketValue: number;      // 行业持仓市值
  profitLoss: number;       // 行业盈亏金额
  profitLossRate: number;   // 行业盈亏比例
  expectedYearDividend: number;  // 行业预计年分红总额
  totalYearDividendReceived: number; // 行业本年已分红总额
  stockCount: number;       // 行业股票个数
}

export interface StockFormData {
  name: string;
  code: string;
  industry: string;
  shares: number;
  costPrice: number;
  dividendPer10Shares: number;
  yearDividendReceived: number;
  currentPrice: number;
}