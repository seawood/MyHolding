/**
 * 行业统计表格组件
 * 展示按行业分组的持仓统计信息，包括行业盈亏情况
 */

import React from 'react';
import { useAtom } from 'jotai';
import { industryStatsAtom } from '../../store/stockAtoms';
import { formatCurrency, formatPercentage } from '../../utils/stockCalculations';

const IndustryTable: React.FC = () => {
  const [industryStats] = useAtom(industryStatsAtom);

  if (industryStats.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">行业持仓统计</h2>
        </div>
        <div className="p-8 text-center text-gray-500">
          暂无行业统计数据，请先添加股票持仓
        </div>
      </div>
    );
  }

  const totalStats = industryStats.reduce(
    (acc, industry) => ({
      holdingCost: acc.holdingCost + industry.holdingCost,
      marketValue: acc.marketValue + industry.marketValue,
      profitLoss: acc.profitLoss + industry.profitLoss,
      expectedYearDividend: acc.expectedYearDividend + industry.expectedYearDividend,
      totalYearDividendReceived: acc.totalYearDividendReceived + industry.totalYearDividendReceived,
      stockCount: acc.stockCount + industry.stockCount,
    }),
    { 
      holdingCost: 0, 
      marketValue: 0, 
      profitLoss: 0,
      expectedYearDividend: 0,
      totalYearDividendReceived: 0,
      stockCount: 0,
    }
  );

  const totalProfitLossRate = totalStats.holdingCost > 0 
    ? (totalStats.profitLoss / totalStats.holdingCost) * 100 
    : 0;

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-xl font-semibold text-gray-900">行业持仓统计</h2>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                行业名称
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                股票个数
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                持仓成本
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                持仓市值
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                盈亏金额
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                盈亏比例
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                行业占比
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {industryStats.map((industry) => {
              const industryRatio = totalStats.holdingCost > 0 
                ? (industry.holdingCost / totalStats.holdingCost) * 100 
                : 0;

              return (
                <tr key={industry.industry} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {industry.industry}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 font-medium">
                      {industry.stockCount} 只
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatCurrency(industry.holdingCost)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatCurrency(industry.marketValue)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`text-sm font-medium ${
                      industry.profitLoss >= 0 ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {formatCurrency(industry.profitLoss)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`text-sm font-medium ${
                      industry.profitLossRate >= 0 ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {formatPercentage(industry.profitLossRate)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatPercentage(industryRatio)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 行业汇总统计 */}
      <div className="p-6 border-t border-gray-200 bg-gray-50">
        <h3 className="text-lg font-medium text-gray-900 mb-4">行业汇总</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4">
          <div className="text-center">
            <div className="text-sm text-gray-500">总股票数量</div>
            <div className="text-lg font-semibold text-gray-900">{totalStats.stockCount} 只</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">总持仓成本</div>
            <div className="text-lg font-semibold text-gray-900">{formatCurrency(totalStats.holdingCost)}</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">总持仓市值</div>
            <div className="text-lg font-semibold text-gray-900">{formatCurrency(totalStats.marketValue)}</div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">总盈亏</div>
            <div className={`text-lg font-semibold ${totalStats.profitLoss >= 0 ? 'text-red-600' : 'text-green-600'}`}>
              {formatCurrency(totalStats.profitLoss)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">总盈亏比例</div>
            <div className={`text-lg font-semibold ${totalProfitLossRate >= 0 ? 'text-red-600' : 'text-green-600'}`}>
              {formatPercentage(totalProfitLossRate)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">预计年总分红</div>
            <div className="text-lg font-semibold text-blue-600">
              {formatCurrency(totalStats.expectedYearDividend)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">本年已分红总额</div>
            <div className="text-lg font-semibold text-green-600">
              {formatCurrency(totalStats.totalYearDividendReceived)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IndustryTable;