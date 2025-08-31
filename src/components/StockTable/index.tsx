/**
 * 股票持仓统计表格组件
 * 展示所有股票的详细信息和计算指标，支持编辑和删除操作
 */

import React, { useState } from 'react';
import { useAtom } from 'jotai';
import { Edit, Trash2, Plus, RefreshCw, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import toast from 'react-hot-toast';

import { stockHoldingsAtom, selectedStockIdAtom, showStockFormAtom, totalHoldingCostAtom } from '../../store/stockAtoms';
import { formatCurrency, formatPercentage, formatPrice, fetchStockPrice, calculateStockMetrics, recalculateStockRatios } from '../../utils/stockCalculations';

const StockTable: React.FC = () => {
  const [stockHoldings, setStockHoldings] = useAtom(stockHoldingsAtom);
  const [, setSelectedStockId] = useAtom(selectedStockIdAtom);
  const [, setShowForm] = useAtom(showStockFormAtom);
  const [totalHoldingCost] = useAtom(totalHoldingCostAtom);
  
  const [updating, setUpdating] = useState(false);
  const [updateProgress, setUpdateProgress] = useState({ current: 0, total: 0 });
  
  // 新增：控制投资建议说明的展开/收起状态
  const [showAdviceExplanation, setShowAdviceExplanation] = useState(false);

  const handleAddStock = () => {
    setSelectedStockId(null);
    setShowForm(true);
  };

  const handleEditStock = (stockId: string) => {
    setSelectedStockId(stockId);
    setShowForm(true);
  };

  const handleDeleteStock = (stockId: string) => {
    if (window.confirm('确定要删除这只股票吗？')) {
      const updatedHoldings = stockHoldings.filter(stock => stock.id !== stockId);
      // 删除股票后重新计算占比
      const finalHoldings = recalculateStockRatios(updatedHoldings);
      setStockHoldings(finalHoldings);
      toast.success('股票删除成功');
    }
  };

  const handleUpdateAllPrices = async () => {
    if (stockHoldings.length === 0) {
      toast.error('暂无持仓股票需要更新');
      return;
    }

    if (updating) {
      toast.error('正在更新中，请等待完成');
      return;
    }

    setUpdating(true);
    setUpdateProgress({ current: 0, total: stockHoldings.length });

    const loadingToast = toast.loading('正在批量更新股价...', {
      style: {
        background: '#3B82F6',
        color: '#fff',
      }
    });

    const results = {
      success: [] as string[],
      failed: [] as { name: string; code: string; error: string }[],
    };

    try {
      const startTime = Date.now();
      
      // 并行更新所有股票价格
      const updatePromises = stockHoldings.map(async (stock, index) => {
        try {
          console.log(`🔄 开始更新第 ${index + 1}/${stockHoldings.length} 只股票: ${stock.name}(${stock.code})`);
          
          const currentPrice = await fetchStockPrice(stock.code);
          
          // 重新计算股票指标
          const formData = {
            name: stock.name,
            code: stock.code,
            industry: stock.industry,
            shares: stock.shares,
            costPrice: stock.costPrice,
            dividendPer10Shares: stock.dividendPer10Shares,
            yearDividendReceived: stock.yearDividendReceived,
            currentPrice: currentPrice,
          };
          
          const updatedStock = calculateStockMetrics(formData, totalHoldingCost);
          
          // 使用智能价格格式化
          results.success.push(`${stock.name}(${stock.code}): ${formatPrice(currentPrice)}`);
          setUpdateProgress(prev => ({ ...prev, current: prev.current + 1 }));
          
          return { ...updatedStock, id: stock.id };
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : '获取失败';
          results.failed.push({
            name: stock.name,
            code: stock.code,
            error: errorMessage,
          });
          
          setUpdateProgress(prev => ({ ...prev, current: prev.current + 1 }));
          
          // 保持原有股票信息不变
          return stock;
        }
      });

      const updatedStocks = await Promise.all(updatePromises);
      
      // 重新计算所有股票的持仓占比
      const finalStocks = recalculateStockRatios(updatedStocks);
      
      // 更新状态
      setStockHoldings(finalStocks);
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      
      toast.dismiss(loadingToast);
      
      // 显示详细结果
      if (results.success.length > 0 && results.failed.length === 0) {
        toast.success(
          `🎉 全部更新成功！共更新 ${results.success.length} 只股票，耗时 ${duration}s`, 
          { duration: 5000 }
        );
      } else if (results.success.length > 0 && results.failed.length > 0) {
        toast.success(
          `✅ 部分更新成功！成功 ${results.success.length} 只，失败 ${results.failed.length} 只`, 
          { duration: 5000 }
        );
        toast.error(
          `❌ 失败股票：${results.failed.map(f => `${f.name}(${f.code})`).join(', ')}`, 
          { duration: 8000 }
        );
      } else {
        toast.error(
          `❌ 全部更新失败！请检查网络连接或稍后重试`, 
          { duration: 6000 }
        );
      }
      
    } catch (error) {
      toast.dismiss(loadingToast);
      toast.error('批量更新过程中发生错误，请重试');
      console.error('批量更新股价失败:', error);
    } finally {
      setUpdating(false);
      setUpdateProgress({ current: 0, total: 0 });
    }
  };

  const totalStats = stockHoldings.reduce(
    (acc, stock) => ({
      holdingCost: acc.holdingCost + stock.holdingCost,
      marketValue: acc.marketValue + stock.marketValue,
      profitLoss: acc.profitLoss + stock.profitLoss,
      expectedYearDividend: acc.expectedYearDividend + stock.expectedYearDividend,
      totalYearDividendReceived: acc.totalYearDividendReceived + stock.yearDividendReceived,
    }),
    { 
      holdingCost: 0, 
      marketValue: 0, 
      profitLoss: 0, 
      expectedYearDividend: 0,
      totalYearDividendReceived: 0,
    }
  );

  const totalProfitLossRate = totalStats.holdingCost > 0 
    ? (totalStats.profitLoss / totalStats.holdingCost) * 100 
    : 0;

  // 根据股息率和盈亏情况判断股票名称颜色
  const getStockNameColor = (stock: any) => {
    const { costDividendRate, marketDividendRate, profitLoss } = stock;
    
    // 条件1：股息率都低于3%且盈利 → 绿色（考虑卖出）
    if (costDividendRate < 3 && marketDividendRate < 3 && profitLoss >= 0) {
      return 'text-green-600';
    }
    
    // 条件2：股息率都低于3%且亏损 → 蓝色（考虑回本后卖出）
    if (costDividendRate < 3 && marketDividendRate < 3 && profitLoss < 0) {
      return 'text-blue-600';
    }
    
    // 条件3：高股息率且适合加仓 → 红色（考虑加仓）
    if (costDividendRate > 4 && marketDividendRate > 4.5 && (marketDividendRate - costDividendRate) > 0.5) {
      return 'text-red-600';
    }
    
    // 默认颜色
    return 'text-gray-900';
  };

  // 获取股票投资建议提示
  const getStockAdvice = (stock: any) => {
    const { costDividendRate, marketDividendRate, profitLoss } = stock;
    
    if (costDividendRate < 3 && marketDividendRate < 3 && profitLoss >= 0) {
      return '💚 股息率偏低，考虑卖出';
    }
    
    if (costDividendRate < 3 && marketDividendRate < 3 && profitLoss < 0) {
      return '💙 股息率偏低，考虑回本后卖出';
    }
    
    if (costDividendRate > 4 && marketDividendRate > 4.5 && (marketDividendRate - costDividendRate) > 0.5) {
      return '❤️ 高股息率，考虑加仓';
    }
    
    return '⚪ 持续观察';
  };

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">股票持仓统计</h2>
          <div className="flex gap-3">
            {stockHoldings.length > 0 && (
              <button
                onClick={handleUpdateAllPrices}
                disabled={updating}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                <RefreshCw size={16} className={updating ? 'animate-spin' : ''} />
                {updating ? (
                  <span className="flex items-center gap-1">
                    更新中 ({updateProgress.current}/{updateProgress.total})
                  </span>
                ) : (
                  '一键更新股价'
                )}
              </button>
            )}
            <button
              onClick={handleAddStock}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              <Plus size={16} />
              新增股票
            </button>
          </div>
        </div>
        {stockHoldings.length > 0 && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-gray-500">
              💡 点击"一键更新股价"可批量获取所有股票的最新价格并重新计算指标
            </p>
            
            {/* 投资建议说明区域 */}
            <div className="border border-blue-200 rounded-lg bg-blue-50">
              <button
                onClick={() => setShowAdviceExplanation(!showAdviceExplanation)}
                className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-blue-100 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-2">
                  <HelpCircle size={16} className="text-blue-600" />
                  <span className="font-medium text-blue-800">投资建议判断标准说明</span>
                </div>
                {showAdviceExplanation ? (
                  <ChevronUp size={16} className="text-blue-600" />
                ) : (
                  <ChevronDown size={16} className="text-blue-600" />
                )}
              </button>
              
              {showAdviceExplanation && (
                <div className="px-4 pb-4 text-sm text-blue-800 space-y-3">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="bg-white p-3 rounded border-l-4 border-green-500">
                        <div className="font-semibold text-green-700 mb-1">💚 股息率偏低，考虑卖出</div>
                        <div className="text-gray-700 text-xs">
                          <strong>判断条件：</strong><br/>
                          • 成本股息率 &lt; 3%<br/>
                          • 市价股息率 &lt; 3%<br/>
                          • 当前处于盈利状态 (≥0元)<br/>
                          <strong>建议理由：</strong>股息收益偏低且已盈利，可考虑卖出获利了结
                        </div>
                      </div>
                      
                      <div className="bg-white p-3 rounded border-l-4 border-blue-500">
                        <div className="font-semibold text-blue-700 mb-1">💙 股息率偏低，考虑回本后卖出</div>
                        <div className="text-gray-700 text-xs">
                          <strong>判断条件：</strong><br/>
                          • 成本股息率 &lt; 3%<br/>
                          • 市价股息率 &lt; 3%<br/>
                          • 当前处于亏损状态 (&lt;0元)<br/>
                          <strong>建议理由：</strong>股息收益偏低且亏损，建议等待回本后再考虑卖出
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="bg-white p-3 rounded border-l-4 border-red-500">
                        <div className="font-semibold text-red-700 mb-1">❤️ 高股息率，考虑加仓</div>
                        <div className="text-gray-700 text-xs">
                          <strong>判断条件：</strong><br/>
                          • 成本股息率 &gt; 4%<br/>
                          • 市价股息率 &gt; 4.5%<br/>
                          • 股息率差值 &gt; 0.5% (市价股息率 - 成本股息率)<br/>
                          <strong>建议理由：</strong>高股息率且股价下跌提供更高收益率，值得加仓
                        </div>
                      </div>
                      
                      <div className="bg-white p-3 rounded border-l-4 border-gray-400">
                        <div className="font-semibold text-gray-700 mb-1">⚪ 持续观察</div>
                        <div className="text-gray-700 text-xs">
                          <strong>判断条件：</strong><br/>
                          • 不满足以上任何条件的情况<br/>
                          <strong>建议理由：</strong>当前状态处于合理范围，建议持续观察市场变化
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-yellow-50 border border-yellow-200 rounded p-3 mt-4">
                    <div className="text-yellow-800 text-xs">
                      <strong>📋 重要说明：</strong><br/>
                      • 股息率计算公式：(每10股分红金额 ÷ (10 × 股价)) × 100%<br/>
                      • 成本股息率：基于买入成本价计算的股息率<br/>
                      • 市价股息率：基于当前市价计算的股息率<br/>
                      • 以上建议仅供参考，投资决策请结合个人风险承受能力和市场状况
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {stockHoldings.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-gray-500 mb-4">暂无股票持仓数据</p>
          <button
            onClick={handleAddStock}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <Plus size={16} />
            添加第一只股票
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">股票信息</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">持仓信息</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">价格信息</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">盈亏情况</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">分红信息</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {stockHoldings.map((stock) => (
                  <tr key={stock.id} className="hover:bg-gray-50">
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div>
                        <div className={`text-sm font-medium ${getStockNameColor(stock)}`}>
                          {stock.name}
                        </div>
                        <div className="text-sm text-gray-500">{stock.code}</div>
                        <div className="text-sm text-gray-500">{stock.industry}</div>
                        <div className="text-xs mt-1 font-medium">
                          {getStockAdvice(stock)}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        <div>持股：{stock.shares.toLocaleString()}股</div>
                        <div>成本：{formatPrice(stock.costPrice)}</div>
                        <div>占比：{formatPercentage(stock.costRatio)}</div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        <div>现价：{formatPrice(stock.currentPrice)}</div>
                        <div>持仓成本：{formatCurrency(stock.holdingCost)}</div>
                        <div>持仓市值：{formatCurrency(stock.marketValue)}</div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="text-sm">
                        <div className={stock.profitLoss >= 0 ? 'text-red-600' : 'text-green-600'}>
                          盈亏：{formatCurrency(stock.profitLoss)}
                        </div>
                        <div className={stock.profitLossRate >= 0 ? 'text-red-600' : 'text-green-600'}>
                          比例：{formatPercentage(stock.profitLossRate)}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        <div>预计年分红：{formatCurrency(stock.expectedYearDividend)}</div>
                        <div>已分红：{formatCurrency(stock.yearDividendReceived)}</div>
                        <div>市价股息率：{formatPercentage(stock.marketDividendRate)}</div>
                        <div>成本股息率：{formatPercentage(stock.costDividendRate)}</div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEditStock(stock.id)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteStock(stock.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 汇总统计 */}
          <div className="p-6 border-t border-gray-200 bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900 mb-4">总计统计</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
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
            
            {(totalStats.expectedYearDividend > 0 || totalStats.totalYearDividendReceived > 0) && (
              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="text-sm text-blue-800 space-y-1">
                  {totalStats.expectedYearDividend > 0 && (
                    <p>
                      💰 <strong>年化分红收益率：</strong>
                      {totalStats.holdingCost > 0 
                        ? formatPercentage((totalStats.expectedYearDividend / totalStats.holdingCost) * 100)
                        : '0.00%'
                      } （预计年分红 ÷ 总持仓成本）
                    </p>
                  )}
                  {totalStats.totalYearDividendReceived > 0 && totalStats.expectedYearDividend > 0 && (
                    <p>
                      📈 <strong>分红完成度：</strong>
                      {formatPercentage((totalStats.totalYearDividendReceived / totalStats.expectedYearDividend) * 100)}
                      （已分红 ÷ 预计年分红）
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default StockTable;