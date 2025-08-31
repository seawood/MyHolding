/**
 * 股票持仓表单组件
 * 负责股票信息的新增和编辑，包含表单验证和数据提交逻辑
 */

import React, { useState, useEffect } from 'react';
import { useAtom } from 'jotai';
import { X, Plus, Save, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

import { stockHoldingsAtom, selectedStockIdAtom, showStockFormAtom, totalHoldingCostAtom } from '../../store/stockAtoms';
import { StockFormData } from '../../types/stock';
import { calculateStockMetrics, fetchStockPrice, generateId, recalculateStockRatios } from '../../utils/stockCalculations';

const StockForm: React.FC = () => {
  const [stockHoldings, setStockHoldings] = useAtom(stockHoldingsAtom);
  const [selectedStockId, setSelectedStockId] = useAtom(selectedStockIdAtom);
  const [showForm, setShowForm] = useAtom(showStockFormAtom);
  const [totalHoldingCost] = useAtom(totalHoldingCostAtom);

  const [formData, setFormData] = useState<StockFormData>({
    name: '',
    code: '',
    industry: '',
    shares: 0,
    costPrice: 0,
    dividendPer10Shares: 0,
    yearDividendReceived: 0,
    currentPrice: 0,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);

  // 编辑模式下加载股票数据
  useEffect(() => {
    if (selectedStockId && showForm) {
      const stock = stockHoldings.find(s => s.id === selectedStockId);
      if (stock) {
        setFormData({
          name: stock.name,
          code: stock.code,
          industry: stock.industry,
          shares: stock.shares,
          costPrice: stock.costPrice,
          dividendPer10Shares: stock.dividendPer10Shares,
          yearDividendReceived: stock.yearDividendReceived,
          currentPrice: stock.currentPrice,
        });
      }
    } else if (showForm) {
      // 新增模式重置表单 - 数字字段为空字符串以便用户清空
      setFormData({
        name: '',
        code: '',
        industry: '',
        shares: '' as any,
        costPrice: '' as any,
        dividendPer10Shares: '' as any,
        yearDividendReceived: '' as any,
        currentPrice: '' as any,
      });
    }
  }, [selectedStockId, showForm, stockHoldings]);

  const handleInputChange = (field: keyof StockFormData, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const fetchCurrentPrice = async () => {
    if (!formData.code.trim()) {
      toast.error('请先输入证券代码');
      return;
    }

    // 验证股票代码格式 - 支持ETF基金
    const codePattern = /^[0-9]{6}$/;
    if (!codePattern.test(formData.code)) {
      toast.error('请输入6位数字的证券代码（支持股票和ETF基金）');
      return;
    }

    setFetchingPrice(true);
    
    const loadingToast = toast.loading('正在获取真实股价...', {
      style: {
        background: '#3B82F6',
        color: '#fff',
      }
    });
    
    try {
      const startTime = Date.now();
      const price = await fetchStockPrice(formData.code);
      const duration = Date.now() - startTime;
      
      setFormData(prev => ({ ...prev, currentPrice: price }));
      
      toast.dismiss(loadingToast);
      toast.success(`真实股价获取成功：${formatPrice(price)} (${(duration/1000).toFixed(1)}s)`, { 
        duration: 4000,
        style: {
          background: '#10B981',
          color: '#fff',
        }
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '获取股价失败';
      console.error('股价获取失败:', errorMessage);
      
      toast.dismiss(loadingToast);
      toast.error(`股价获取失败：${errorMessage}`, { 
        duration: 6000,
        style: {
          background: '#EF4444',
          color: '#fff',
        }
      });
      
      // 提供手动输入建议
      toast('💡 请手动输入准确的股票价格', {
        duration: 8000,
        style: {
          background: '#F59E0B',
          color: '#fff',
        }
      });
    } finally {
      setFetchingPrice(false);
    }
  };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) {
      toast.error('请输入股票名称');
      return false;
    }
    if (!formData.code.trim()) {
      toast.error('请输入股票代码');
      return false;
    }
    if (!formData.industry.trim()) {
      toast.error('请输入所属行业');
      return false;
    }
    if (!formData.shares || formData.shares <= 0) {
      toast.error('持有股数必须大于0');
      return false;
    }
    if (!formData.costPrice || formData.costPrice <= 0) {
      toast.error('成本价必须大于0');
      return false;
    }
    if (!formData.currentPrice || formData.currentPrice <= 0) {
      toast.error('当前股价必须大于0');
      return false;
    }
    if (formData.dividendPer10Shares < 0) {
      toast.error('预计10股分红金额不能为负数');
      return false;
    }
    if (formData.yearDividendReceived < 0) {
      toast.error('本年已分红金额不能为负数');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      // 确保数字字段为有效数字
      const processedFormData = {
        ...formData,
        shares: Number(formData.shares) || 0,
        costPrice: Number(formData.costPrice) || 0,
        dividendPer10Shares: Number(formData.dividendPer10Shares) || 0,
        yearDividendReceived: Number(formData.yearDividendReceived) || 0,
        currentPrice: Number(formData.currentPrice) || 0,
      };
      
      // 计算股票指标（占比暂时为0）
      const calculatedStock = calculateStockMetrics(processedFormData, totalHoldingCost);
      
      let updatedHoldings: any[];
      
      if (selectedStockId) {
        // 更新现有股票
        updatedHoldings = stockHoldings.map(stock => 
          stock.id === selectedStockId 
            ? { ...calculatedStock, id: selectedStockId }
            : stock
        );
        toast.success('股票信息更新成功');
      } else {
        // 新增股票
        const newStock = {
          ...calculatedStock,
          id: generateId(),
        };
        updatedHoldings = [...stockHoldings, newStock];
        toast.success('股票添加成功');
      }
      
      // 重新计算所有股票的持仓占比
      const finalHoldings = recalculateStockRatios(updatedHoldings);
      setStockHoldings(finalHoldings);
      
      handleClose();
    } catch (error) {
      toast.error('操作失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setShowForm(false);
    setSelectedStockId(null);
  };

  if (!showForm) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {selectedStockId ? '编辑股票持仓' : '新增股票持仓'}
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                股票名称 *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入股票名称"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                股票代码 *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => handleInputChange('code', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="请输入6位股票代码"
                />
                <button
                  type="button"
                  onClick={fetchCurrentPrice}
                  disabled={fetchingPrice}
                  className="px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 flex items-center gap-1 whitespace-nowrap"
                >
                  <TrendingUp size={16} />
                  {fetchingPrice ? (
                    <span className="flex items-center gap-1">
                      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      获取中...
                    </span>
                  ) : (
                    '获取真实股价'
                  )}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                🚀 获取真实股价，支持股票和ETF基金，最多等待15秒
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                所属行业 *
              </label>
              <input
                type="text"
                value={formData.industry}
                onChange={(e) => handleInputChange('industry', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入所属行业"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                持有股数 *
              </label>
              <input
                type="number"
                value={formData.shares === 0 && !selectedStockId ? '' : formData.shares}
                onChange={(e) => handleInputChange('shares', e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入持有股数"
                min="0"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                持有成本价 *
              </label>
              <input
                type="number"
                step="0.001"
                value={formData.costPrice === 0 && !selectedStockId ? '' : formData.costPrice}
                onChange={(e) => handleInputChange('costPrice', e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入成本价"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">
                💡 支持2位或3位小数，如4.599（ETF基金常见格式）
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                当前股价 * <span className="text-green-600 text-xs ml-1">（真实股价）</span>
              </label>
              <input
                type="number"
                step="0.001"
                value={formData.currentPrice === 0 && !selectedStockId ? '' : formData.currentPrice}
                onChange={(e) => handleInputChange('currentPrice', e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入当前股价"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">
                ✅ 自动获取真实股价（支持2-3位小数），如获取失败请手动输入
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                预计10股分红金额
                <span className="text-gray-500 text-xs ml-1">（可输入0）</span>
              </label>
              <input
                type="number"
                step="0.001"
                value={formData.dividendPer10Shares}
                onChange={(e) => handleInputChange('dividendPer10Shares', e.target.value === '' ? 0 : Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入预计10股分红金额，可输入0"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">
                💡 输入0表示该股票不分红，股息率将显示为0%
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                本年已分红金额
                <span className="text-gray-500 text-xs ml-1">（可输入0）</span>
              </label>
              <input
                type="number"
                step="0.001"
                value={formData.yearDividendReceived}
                onChange={(e) => handleInputChange('yearDividendReceived', e.target.value === '' ? 0 : Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="请输入本年已分红金额，可输入0"
                min="0"
              />
              <p className="text-xs text-gray-500 mt-1">
                💡 输入0表示本年尚未收到分红
              </p>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              <Save size={16} />
              {isLoading ? '保存中...' : '保存'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
            >
              取消
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockForm;

// Helper function to format price with 2 decimal places
function formatPrice(price: number): string {
  return price.toFixed(2);
}