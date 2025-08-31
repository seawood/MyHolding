/**
 * 数据导出/导入工具函数
 * 实现股票持仓数据的备份和恢复功能，支持跨设备数据迁移
 */

import { StockHolding } from '../types/stock';

export interface ExportData {
  version: string;
  exportTime: string;
  totalStocks: number;
  data: StockHolding[];
  metadata: {
    appName: string;
    description: string;
  };
}

/**
 * 导出股票持仓数据到JSON文件
 */
export const exportStockData = (stockHoldings: StockHolding[]): void => {
  try {
    const exportData: ExportData = {
      version: '1.0.0',
      exportTime: new Date().toISOString(),
      totalStocks: stockHoldings.length,
      data: stockHoldings,
      metadata: {
        appName: '股票持仓信息统计系统',
        description: '个人股票持仓数据备份文件',
      },
    };

    const jsonString = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // 生成文件名（包含导出时间）
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const filename = `股票持仓数据_${timestamp}.json`;

    // 创建下载链接
    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = filename;
    downloadLink.style.display = 'none';

    // 触发下载
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

    // 清理资源
    URL.revokeObjectURL(url);

    console.log('📤 数据导出成功:', {
      filename,
      totalStocks: stockHoldings.length,
      fileSize: (jsonString.length / 1024).toFixed(2) + 'KB',
    });
  } catch (error) {
    console.error('❌ 数据导出失败:', error);
    throw new Error('数据导出失败，请重试');
  }
};

/**
 * 验证导入数据的格式
 */
export const validateImportData = (data: any): ExportData => {
  if (!data || typeof data !== 'object') {
    throw new Error('文件格式无效：不是有效的JSON对象');
  }

  if (!data.version) {
    throw new Error('文件格式无效：缺少版本信息');
  }

  if (!data.data || !Array.isArray(data.data)) {
    throw new Error('文件格式无效：数据部分不是数组格式');
  }

  if (!data.exportTime) {
    throw new Error('文件格式无效：缺少导出时间信息');
  }

  // 验证股票数据结构
  const requiredFields = [
    'id', 'name', 'code', 'industry', 'shares', 'costPrice', 
    'dividendPer10Shares', 'yearDividendReceived', 'currentPrice'
  ];

  for (const stock of data.data) {
    for (const field of requiredFields) {
      if (!(field in stock)) {
        throw new Error(`股票数据格式无效：缺少必需字段 "${field}"`);
      }
    }

    // 验证数据类型
    if (typeof stock.name !== 'string' || typeof stock.code !== 'string') {
      throw new Error('股票数据格式无效：股票名称或代码不是字符串类型');
    }

    if (typeof stock.shares !== 'number' || typeof stock.costPrice !== 'number') {
      throw new Error('股票数据格式无效：数字字段类型错误');
    }
  }

  return data as ExportData;
};

/**
 * 从文件读取并解析JSON数据
 */
export const readJsonFile = (file: File): Promise<any> => {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('未选择文件'));
      return;
    }

    if (!file.name.toLowerCase().endsWith('.json')) {
      reject(new Error('请选择JSON格式的文件'));
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB限制
      reject(new Error('文件太大，请选择小于10MB的文件'));
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const jsonString = event.target?.result as string;
        const data = JSON.parse(jsonString);
        resolve(data);
      } catch (error) {
        reject(new Error('文件内容不是有效的JSON格式'));
      }
    };

    reader.onerror = () => {
      reject(new Error('文件读取失败'));
    };

    reader.readAsText(file, 'utf-8');
  });
};

/**
 * 处理ID冲突，确保导入的数据ID唯一
 */
export const resolveIdConflicts = (
  importedData: StockHolding[], 
  existingData: StockHolding[]
): StockHolding[] => {
  const existingIds = new Set(existingData.map(stock => stock.id));
  
  return importedData.map(stock => {
    if (existingIds.has(stock.id)) {
      // 生成新的ID
      const newId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      console.log(`🔄 ID冲突解决: ${stock.name}(${stock.code}) ${stock.id} → ${newId}`);
      return { ...stock, id: newId };
    }
    return stock;
  });
};

/**
 * 获取导入数据的统计信息
 */
export const getImportStats = (importData: ExportData) => {
  const stats = {
    totalStocks: importData.totalStocks,
    exportTime: new Date(importData.exportTime).toLocaleString('zh-CN'),
    version: importData.version,
    industries: [...new Set(importData.data.map(stock => stock.industry))],
    totalValue: importData.data.reduce((sum, stock) => sum + stock.holdingCost, 0),
  };

  return stats;
};
