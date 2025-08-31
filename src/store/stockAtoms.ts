/**
 * 股票数据的全局状态管理
 * 使用 jotai 管理股票持仓数据和相关计算逻辑
 * 支持 localStorage 持久化存储
 */

import { atom } from 'jotai';
import { StockHolding, IndustryStats } from '../types/stock';

// 本地存储的键名
const STOCK_HOLDINGS_STORAGE_KEY = 'stock_holdings_data';

/**
 * 从 localStorage 读取股票持仓数据
 */
const loadStockHoldingsFromStorage = (): StockHolding[] => {
  try {
    const stored = localStorage.getItem(STOCK_HOLDINGS_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        console.log('📥 从本地存储成功加载股票数据:', parsed.length, '只股票');
        return parsed;
      }
    }
  } catch (error) {
    console.warn('⚠️ 读取本地存储的股票数据失败:', error);
  }
  
  console.log('📝 初始化空的股票持仓数据');
  return [];
};

/**
 * 保存股票持仓数据到 localStorage
 */
const saveStockHoldingsToStorage = (holdings: StockHolding[]) => {
  try {
    localStorage.setItem(STOCK_HOLDINGS_STORAGE_KEY, JSON.stringify(holdings));
    console.log('💾 股票数据已保存到本地存储:', holdings.length, '只股票');
  } catch (error) {
    console.error('❌ 保存股票数据到本地存储失败:', error);
  }
};

// 股票持仓数据的原子状态 - 从 localStorage 初始化
export const stockHoldingsAtom = atom<StockHolding[]>(loadStockHoldingsFromStorage());

// 监听股票持仓变化并自动保存到 localStorage
export const stockHoldingsPersistAtom = atom(
  (get) => get(stockHoldingsAtom),
  (get, set, newHoldings: StockHolding[]) => {
    set(stockHoldingsAtom, newHoldings);
    // 自动保存到 localStorage
    saveStockHoldingsToStorage(newHoldings);
  }
);

// 计算总持仓成本的派生状态
export const totalHoldingCostAtom = atom((get) => {
  const holdings = get(stockHoldingsAtom);
  return holdings.reduce((total, stock) => total + stock.holdingCost, 0);
});

// 计算行业统计数据的派生状态
export const industryStatsAtom = atom<IndustryStats[]>((get) => {
  const holdings = get(stockHoldingsAtom);
  
  const industryMap = holdings.reduce((acc, stock) => {
    if (!acc[stock.industry]) {
      acc[stock.industry] = {
        industry: stock.industry,
        holdingCost: 0,
        marketValue: 0,
        profitLoss: 0,
        profitLossRate: 0,
        expectedYearDividend: 0,
        totalYearDividendReceived: 0,
        stockCount: 0,
      };
    }
    
    acc[stock.industry].holdingCost += stock.holdingCost;
    acc[stock.industry].marketValue += stock.marketValue;
    acc[stock.industry].profitLoss += stock.profitLoss;
    acc[stock.industry].expectedYearDividend += stock.expectedYearDividend;
    acc[stock.industry].totalYearDividendReceived += stock.yearDividendReceived;
    acc[stock.industry].stockCount += 1; // 增加股票计数
    
    return acc;
  }, {} as Record<string, IndustryStats>);
  
  // 计算行业盈亏比例
  return Object.values(industryMap).map(industry => ({
    ...industry,
    profitLossRate: industry.holdingCost > 0 ? (industry.profitLoss / industry.holdingCost) * 100 : 0,
  }));
});

// 选中的股票ID（用于编辑）
export const selectedStockIdAtom = atom<string | null>(null);

// 表单显示状态
export const showStockFormAtom = atom<boolean>(false);

// 清空所有持仓数据的工具函数
export const clearAllDataAtom = atom(
  null,
  (get, set) => {
    set(stockHoldingsAtom, []);
    saveStockHoldingsToStorage([]);
    console.log('🗑️ 已清空所有股票持仓数据');
  }
);