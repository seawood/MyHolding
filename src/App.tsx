import React, { useEffect, useRef } from 'react';
import { useAtom } from 'jotai';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import { Download, Upload, Trash2, Image } from 'lucide-react';

import StockForm from './components/StockForm';
import StockTable from './components/StockTable';
import IndustryTable from './components/IndustryTable';
import { stockHoldingsAtom, clearAllDataAtom } from './store/stockAtoms';
import { 
  exportStockData, 
  readJsonFile, 
  validateImportData, 
  resolveIdConflicts,
  getImportStats 
} from './utils/dataTransfer';
import { exportPageAsImage, checkImageExportSupport } from './utils/imageExport';

const App: React.FC = () => {
  const [stockHoldings, setStockHoldings] = useAtom(stockHoldingsAtom);
  const [, clearAllData] = useAtom(clearAllDataAtom);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 应用启动时显示数据加载状态
  useEffect(() => {
    if (stockHoldings.length > 0) {
      toast.success(`📥 已加载 ${stockHoldings.length} 只股票的持仓信息`, { 
        duration: 3000,
        style: {
          background: '#10B981',
          color: '#fff',
        }
      });
    }
  }, []);

  const handleClearAllData = () => {
    const confirmed = window.confirm(
      `确定要清空所有持仓数据吗？\n\n当前共有 ${stockHoldings.length} 只股票，此操作不可恢复！`
    );
    
    if (confirmed) {
      clearAllData();
      toast.success('🗑️ 所有持仓数据已清空', {
        duration: 4000,
        style: {
          background: '#EF4444',
          color: '#fff',
        }
      });
    }
  };

  const handleExportData = () => {
    if (stockHoldings.length === 0) {
      toast.error('暂无数据可导出');
      return;
    }

    try {
      exportStockData(stockHoldings);
      toast.success(
        `📤 数据导出成功！已下载包含 ${stockHoldings.length} 只股票的备份文件`, 
        { 
          duration: 5000,
          style: {
            background: '#059669',
            color: '#fff',
          }
        }
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '导出失败';
      toast.error(`❌ ${errorMessage}`, { duration: 5000 });
    }
  };

  const handleExportImage = async () => {
    if (stockHoldings.length === 0) {
      toast.error('暂无数据可导出图片');
      return;
    }

    // 检查浏览器支持
    if (!checkImageExportSupport()) {
      toast.error('您的浏览器不支持图片导出功能');
      return;
    }

    const loadingToast = toast.loading('🖼️ 正在生成长图片...', {
      style: {
        background: '#8B5CF6',
        color: '#fff',
      }
    });

    try {
      await exportPageAsImage('app-container', {
        format: 'png',
        quality: 0.95,
        backgroundColor: '#f3f4f6'
      });

      toast.dismiss(loadingToast);
      toast.success(
        `🎉 图片导出成功！\n\n📸 已保存包含所有持仓信息的长图片\n💡 可用于分享或打印备份`, 
        { 
          duration: 8000,
          style: {
            background: '#7C3AED',
            color: '#fff',
          }
        }
      );
    } catch (error) {
      toast.dismiss(loadingToast);
      const errorMessage = error instanceof Error ? error.message : '导出图片失败';
      toast.error(`❌ ${errorMessage}`, { 
        duration: 8000,
        style: {
          background: '#DC2626',
          color: '#fff',
        }
      });
    }
  };

  const handleImportData = () => {
    if (!fileInputRef.current) return;
    fileInputRef.current.click();
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const loadingToast = toast.loading('📥 正在导入数据...', {
      style: {
        background: '#3B82F6',
        color: '#fff',
      }
    });

    try {
      // 读取文件
      const rawData = await readJsonFile(file);
      
      // 验证数据格式
      const validatedData = validateImportData(rawData);
      
      // 获取导入统计信息
      const stats = getImportStats(validatedData);
      
      // 显示导入确认信息
      const confirmMessage = `确定要导入这些数据吗？

📊 导入文件信息：
• 股票数量：${stats.totalStocks} 只
• 导出时间：${stats.exportTime}
• 涉及行业：${stats.industries.join('、')}
• 总持仓成本：¥${stats.totalValue.toLocaleString()}

⚠️ 导入模式：
• 如果存在相同ID的股票，系统会自动生成新ID
• 导入后的数据会与现有数据合并
• 建议导入前先备份当前数据

当前已有 ${stockHoldings.length} 只股票，是否继续？`;

      const confirmed = window.confirm(confirmMessage);
      
      if (!confirmed) {
        toast.dismiss(loadingToast);
        toast('🔄 导入已取消', { duration: 3000 });
        return;
      }

      // 处理ID冲突
      const resolvedData = resolveIdConflicts(validatedData.data, stockHoldings);
      
      // 合并数据
      const newStockHoldings = [...stockHoldings, ...resolvedData];
      setStockHoldings(newStockHoldings);

      toast.dismiss(loadingToast);
      
      toast.success(
        `🎉 数据导入成功！\n\n📈 新增 ${resolvedData.length} 只股票\n📊 总计 ${newStockHoldings.length} 只股票`,
        { 
          duration: 8000,
          style: {
            background: '#059669',
            color: '#fff',
          }
        }
      );

      console.log('📥 数据导入详情:', {
        importedStocks: resolvedData.length,
        totalStocks: newStockHoldings.length,
        importTime: new Date().toISOString(),
      });

    } catch (error) {
      toast.dismiss(loadingToast);
      const errorMessage = error instanceof Error ? error.message : '导入失败';
      toast.error(`❌ 导入失败：${errorMessage}`, { 
        duration: 8000,
        style: {
          background: '#DC2626',
          color: '#fff',
        }
      });
    } finally {
      // 清空文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-100" id="app-container">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                股票持仓信息统计系统
              </h1>
              <p className="text-gray-600">
                管理和统计您的股票持仓情况，实时计算盈亏和分红信息
              </p>
              <p className="text-sm text-green-600 mt-1">
                💾 数据已自动保存到本地，支持跨设备数据迁移
              </p>
            </div>
            
            <div className="flex gap-3 flex-wrap">
              {/* 数据导出按钮 */}
              {stockHoldings.length > 0 && (
                <button
                  onClick={handleExportData}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
                  title="导出数据到文件，可在其他设备导入"
                >
                  <Download size={16} />
                  导出数据
                </button>
              )}
              
              {/* 图片导出按钮 */}
              {stockHoldings.length > 0 && (
                <button
                  onClick={handleExportImage}
                  className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm rounded-md hover:bg-purple-700 transition-colors"
                  title="导出页面为长图片，可用于分享或打印"
                >
                  <Image size={16} />
                  导出长图
                </button>
              )}
              
              {/* 数据导入按钮 */}
              <button
                onClick={handleImportData}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 transition-colors"
                title="从文件导入数据，支持数据迁移"
              >
                <Upload size={16} />
                导入数据
              </button>
              
              {/* 清空数据按钮 */}
              {stockHoldings.length > 0 && (
                <button
                  onClick={handleClearAllData}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition-colors"
                  title="清空所有持仓数据"
                >
                  <Trash2 size={16} />
                  清空数据
                </button>
              )}
            </div>
          </div>
          
          {/* 数据迁移提示 */}
          <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="text-sm font-medium text-blue-900 mb-2">💡 数据备份与分享指南</h3>
            <div className="text-sm text-blue-700 space-y-1">
              <p><strong>数据备份：</strong>点击"导出数据"可下载JSON文件，在其他设备导入恢复数据</p>
              <p><strong>图片分享：</strong>点击"导出长图"可保存完整的可视化图片，便于分享或打印</p>
              <p><strong>跨设备迁移：</strong>通过导出/导入功能可在不同设备间同步持仓信息</p>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <StockTable />
          <IndustryTable />
        </div>

        <StockForm />
        
        {/* 隐藏的文件输入元素 */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />
        
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#363636',
              color: '#fff',
            },
          }}
        />
      </div>
    </div>
  );
};

export default App;