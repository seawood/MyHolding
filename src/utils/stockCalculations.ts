/**
 * 股票指标计算工具函数
 * 包含所有股票相关的计算逻辑，保持计算的一致性和准确性
 */

import { StockHolding, StockFormData } from '../types/stock';

/**
 * 判断是否为上海证券交易所的证券
 * 支持股票和ETF基金
 */
const isShanghai = (code: string): boolean => {
  return (
    code.startsWith('60') ||   // 上海A股：600xxx、601xxx、603xxx、605xxx等
    code.startsWith('68') ||   // 科创板：688xxx
    code.startsWith('90') ||   // 上海B股：900xxx
    code.startsWith('51') ||   // 上海ETF：510xxx、511xxx、512xxx、513xxx等
    code.startsWith('58')      // 上海债券ETF：580xxx等
  );
};

/**
 * 判断是否为深圳证券交易所的证券
 * 支持股票和ETF基金
 */
const isShenzhen = (code: string): boolean => {
  return (
    code.startsWith('00') ||   // 深圳主板：000xxx、001xxx、002xxx、003xxx等
    code.startsWith('30') ||   // 创业板：300xxx
    code.startsWith('20') ||   // 深圳B股：200xxx
    code.startsWith('15') ||   // 深圳ETF：159xxx
    code.startsWith('16') ||   // 深圳分级基金：160xxx、161xxx等
    code.startsWith('17') ||   // 深圳债券ETF：170xxx等
    code.startsWith('18')      // 深圳创新ETF：180xxx等
  );
};

/**
 * 真实股票价格获取函数 - 使用多API源策略
 */
export const fetchStockPrice = async (code: string): Promise<number> => {
  console.log(`🚀 开始获取股票 ${code} 的价格`);
  
  // 为整个获取过程设置总超时
  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('获取股价超时，请稍后重试')), 15000);
  });

  try {
    return await Promise.race([
      fetchStockPriceInternal(code),
      timeout
    ]);
  } catch (error) {
    console.error('❌ 股价获取失败:', error);
    throw error;
  }
};

/**
 * 内部股价获取函数 - 尝试多个API源
 */
const fetchStockPriceInternal = async (code: string): Promise<number> => {
  const apiSources = [
    { name: '新浪财经', fn: () => fetchFromSina(code) },
    { name: '东方财富', fn: () => fetchFromEastMoney(code) },
    { name: '腾讯财经', fn: () => fetchFromTencent(code) }
  ];

  let lastError: Error | null = null;

  for (const { name, fn } of apiSources) {
    try {
      console.log(`🔍 尝试 ${name} API...`);
      const price = await fn();
      if (price && price > 0) {
        console.log(`✅ ${name} 成功获取股价: ${price}`);
        return price;
      }
      console.log(`❌ ${name} 返回无效价格: ${price}`);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('API调用失败');
      console.warn(`❌ ${name} 失败:`, lastError.message);
    }
  }

  throw new Error(`所有API源都失败了，最后错误: ${lastError?.message || '未知错误'}`);
};

/**
 * 新浪财经API获取股价 - 支持ETF基金
 */
const fetchFromSina = async (code: string): Promise<number> => {
  const prefix = isShanghai(code) ? 'sh' : 'sz';
  const fullCode = `${prefix}${code}`;
  
  console.log(`📡 新浪API请求代码: ${fullCode} (${isShanghai(code) ? 'ETF/股票-上海' : 'ETF/股票-深圳'})`);
  
  return new Promise<number>((resolve, reject) => {
    const script = document.createElement('script');
    const timestamp = Date.now();
    
    // 设置超时
    const timeoutId = setTimeout(() => {
      if (document.head.contains(script)) {
        document.head.removeChild(script);
      }
      reject(new Error('新浪API请求超时'));
    }, 8000);
    
    // 监听数据加载
    script.onload = () => {
      try {
        // 新浪返回的是全局变量，格式为 hq_str_sh600000="股票名,今开,昨收,现价,最高,最低..."
        const dataVarName = `hq_str_${fullCode}`;
        const stockData = (window as any)[dataVarName];
        
        console.log(`📊 新浪API原始数据:`, stockData);
        
        if (stockData && typeof stockData === 'string') {
          const parts = stockData.split(',');
          console.log(`📋 数据分割结果:`, parts);
          
          if (parts.length >= 4) {
            // 新浪数据格式：[0]股票名 [1]今开 [2]昨收 [3]现价 [4]最高 [5]最低...
            let currentPrice = parseFloat(parts[3]);
            console.log(`💰 新浪原始解析价格: ${currentPrice}`);
            
            // 修复：对于某些ETF基金，新浪API可能返回10倍的价格，需要特殊处理
            // 510开头的ETF基金，如果价格异常高，可能需要除以10
            if (code.startsWith('51') && currentPrice > 100) {
              // 对于ETF基金，如果价格超过100元，很可能是格式问题，尝试除以10
              const adjustedPrice = currentPrice / 10;
              console.log(`🔧 ETF价格调整: ${currentPrice} → ${adjustedPrice} (除以10)`);
              currentPrice = adjustedPrice;
            }
            
            console.log(`💰 新浪最终股价: ${currentPrice}`);
            
            if (!isNaN(currentPrice) && currentPrice > 0) {
              clearTimeout(timeoutId);
              document.head.removeChild(script);
              resolve(currentPrice);
              return;
            }
          }
          
          reject(new Error(`新浪API数据格式错误，数据长度: ${parts.length}`));
        } else {
          reject(new Error('新浪API未返回有效数据'));
        }
      } catch (error) {
        reject(new Error(`解析新浪API数据失败: ${error instanceof Error ? error.message : '未知错误'}`));
      } finally {
        clearTimeout(timeoutId);
        if (document.head.contains(script)) {
          document.head.removeChild(script);
        }
      }
    };
    
    script.onerror = () => {
      clearTimeout(timeoutId);
      if (document.head.contains(script)) {
        document.head.removeChild(script);
      }
      reject(new Error('新浪API网络请求失败'));
    };
    
    script.src = `https://hq.sinajs.cn/list=${fullCode}&_=${timestamp}`;
    document.head.appendChild(script);
  });
};

/**
 * 东方财富API获取股价 - 修复不同证券类型的价格单位问题
 */
const fetchFromEastMoney = async (code: string): Promise<number> => {
  const market = isShanghai(code) ? '1' : '0';
  const fullCode = `${market}.${code}`;
  
  console.log(`📡 东方财富API请求代码: ${fullCode} (${isShanghai(code) ? 'ETF/股票-上海' : 'ETF/股票-深圳'})`);
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  
  try {
    const response = await fetch(
      `https://push2.eastmoney.com/api/qt/stock/get?secid=${fullCode}&fields=f43`,
      {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Referer': 'https://quote.eastmoney.com'
        },
        signal: controller.signal
      }
    );
    
    console.log(`📡 东方财富API响应状态: ${response.status}`);
    
    if (!response.ok) {
      throw new Error(`东方财富API响应错误: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(`📊 东方财富API返回数据:`, data);
    
    if (data && data.data && data.data.f43) {
      const rawPrice = parseFloat(data.data.f43);
      console.log(`💰 东方财富原始数据: ${rawPrice}`);
      
      if (!isNaN(rawPrice) && rawPrice > 0) {
        // 根据证券类型确定价格单位转换规则
        let finalPrice: number;
        let divisor: number;
        let securityType: string;
        
        if (code.startsWith('159')) {
          // 深圳ETF基金（159xxx）：除以1000
          divisor = 1000;
          securityType = 'ETF(深圳)';
          finalPrice = rawPrice / divisor;
        } else if (code.startsWith('51')) {
          // 上海ETF基金（51xxxx）：可能需要除以1000，先测试
          divisor = 1000;
          securityType = 'ETF(上海)';
          finalPrice = rawPrice / divisor;
        } else {
          // 普通股票：除以100
          divisor = 100;
          securityType = '股票';
          finalPrice = rawPrice / divisor;
        }
        
        console.log(`🔧 东方财富价格转换: ${rawPrice} → ${finalPrice} (${securityType}，除以${divisor})`);
        
        return finalPrice;
      }
    }
    
    throw new Error('东方财富API返回无效数据');
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('东方财富API请求超时');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * 腾讯财经API获取股价 - 支持ETF基金
 */
const fetchFromTencent = async (code: string): Promise<number> => {
  const prefix = isShanghai(code) ? 'sh' : 'sz';
  const fullCode = `${prefix}${code}`;
  
  console.log(`📡 腾讯API请求代码: ${fullCode} (${isShanghai(code) ? 'ETF/股票-上海' : 'ETF/股票-深圳'})`);
  
  return new Promise<number>((resolve, reject) => {
    const script = document.createElement('script');
    const callbackName = `tencentCallback_${Date.now()}`;
    
    // 设置超时
    const timeoutId = setTimeout(() => {
      if (document.head.contains(script)) {
        document.head.removeChild(script);
      }
      delete (window as any)[callbackName];
      reject(new Error('腾讯API请求超时'));
    }, 6000);
    
    // 全局回调函数
    (window as any)[callbackName] = (data: string) => {
      try {
        console.log(`📊 腾讯API原始数据:`, data);
        
        // 腾讯数据格式：股票名~现价~涨跌额~涨跌幅~...
        const parts = data.split('~');
        console.log(`📋 腾讯数据分割结果:`, parts);
        
        if (parts.length >= 4) {
          let currentPrice = parseFloat(parts[3]); // 腾讯的现价在第3个位置
          console.log(`💰 腾讯原始解析价格: ${currentPrice}`);
          
          // 修复：对于某些ETF基金，腾讯API可能返回10倍的价格
          if (code.startsWith('51') && currentPrice > 100) {
            const adjustedPrice = currentPrice / 10;
            console.log(`🔧 ETF价格调整: ${currentPrice} → ${adjustedPrice} (除以10)`);
            currentPrice = adjustedPrice;
          }
          
          console.log(`💰 腾讯最终股价: ${currentPrice}`);
          
          if (!isNaN(currentPrice) && currentPrice > 0) {
            resolve(currentPrice);
          } else {
            reject(new Error('腾讯API返回无效价格'));
          }
        } else {
          reject(new Error(`腾讯API数据格式错误，数据长度: ${parts.length}`));
        }
      } catch (error) {
        reject(new Error(`解析腾讯API数据失败: ${error instanceof Error ? error.message : '未知错误'}`));
      } finally {
        clearTimeout(timeoutId);
        if (document.head.contains(script)) {
          document.head.removeChild(script);
        }
        delete (window as any)[callbackName];
      }
    };
    
    script.onerror = () => {
      clearTimeout(timeoutId);
      if (document.head.contains(script)) {
        document.head.removeChild(script);
      }
      delete (window as any)[callbackName];
      reject(new Error('腾讯API网络请求失败'));
    };
    
    script.src = `https://qt.gtimg.cn/q=${fullCode}&callback=${callbackName}`;
    document.head.appendChild(script);
  });
};

/**
 * 备用方案 - 手动输入提示
 */
export const promptManualInput = (code: string): Promise<number> => {
  return new Promise((resolve, reject) => {
    const price = window.prompt(`请手动输入股票 ${code} 的当前价格：`);
    
    if (price === null) {
      reject(new Error('用户取消输入'));
      return;
    }
    
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      reject(new Error('输入的价格无效'));
      return;
    }
    
    resolve(numPrice);
  });
};

/**
 * 计算股票的所有指标
 */
export const calculateStockMetrics = (
  formData: StockFormData,
  totalHoldingCost: number
): Omit<StockHolding, 'id'> => {
  const {
    name,
    code,
    industry,
    shares,
    costPrice,
    dividendPer10Shares,
    yearDividendReceived,
    currentPrice,
  } = formData;

  // 市价股息率 = 预计10股分红金额 / (10*市价)
  // 当分红为0时，股息率为0
  const marketDividendRate = dividendPer10Shares === 0 || currentPrice === 0 
    ? 0 
    : (dividendPer10Shares / (10 * currentPrice)) * 100;

  // 成本价股息率 = 预计10股分红金额 / (10*成本价)
  // 当分红为0时，股息率为0
  const costDividendRate = dividendPer10Shares === 0 || costPrice === 0 
    ? 0 
    : (dividendPer10Shares / (10 * costPrice)) * 100;

  // 持仓成本 = 持有股数 * 成本价
  const holdingCost = shares * costPrice;

  // 持仓市值 = 持有股数 * 市价
  const marketValue = shares * currentPrice;

  // 盈亏金额 = 持仓市值 - 持仓成本
  const profitLoss = marketValue - holdingCost;

  // 盈亏比例 = 盈亏金额 / 持仓成本
  const profitLossRate = holdingCost > 0 ? (profitLoss / holdingCost) * 100 : 0;

  // 预计年分红金额 = (预计10股分红金额/10) * 持有股数
  // 当分红为0时，预计年分红也为0
  const expectedYearDividend = dividendPer10Shares === 0 
    ? 0 
    : (dividendPer10Shares / 10) * shares;

  return {
    name,
    code,
    industry,
    shares,
    costPrice,
    dividendPer10Shares,
    yearDividendReceived,
    currentPrice,
    marketDividendRate,
    costDividendRate,
    holdingCost,
    marketValue,
    profitLoss,
    profitLossRate,
    costRatio: 0, // 临时设置为0，后续统一重新计算
    expectedYearDividend,
  };
};

/**
 * 重新计算所有股票的持仓占比
 */
export const recalculateStockRatios = (stockHoldings: StockHolding[]): StockHolding[] => {
  // 计算新的总持仓成本
  const totalHoldingCost = stockHoldings.reduce((total, stock) => total + stock.holdingCost, 0);
  
  // 重新计算每只股票的占比
  return stockHoldings.map(stock => ({
    ...stock,
    costRatio: totalHoldingCost > 0 ? (stock.holdingCost / totalHoldingCost) * 100 : 0,
  }));
};

/**
 * 格式化数字为货币格式 - 智能支持2位或3位小数
 */
export const formatCurrency = (amount: number): string => {
  // 检查是否需要显示3位小数（对于小于100且有3位有效小数的情况）
  const shouldShow3Decimals = amount < 100 && (amount * 1000) % 10 !== 0;
  
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: shouldShow3Decimals ? 3 : 2,
    maximumFractionDigits: shouldShow3Decimals ? 3 : 2,
  }).format(amount);
};

/**
 * 格式化价格 - 专门用于价格显示，智能处理小数位
 */
export const formatPrice = (price: number): string => {
  // 对于ETF等可能有3位小数的价格，智能显示
  if (price < 100 && (price * 1000) % 10 !== 0) {
    // 有3位有效小数，显示3位
    return `¥${price.toFixed(3)}`;
  } else {
    // 显示2位小数
    return `¥${price.toFixed(2)}`;
  }
};

/**
 * 格式化百分比
 */
export const formatPercentage = (value: number): string => {
  return `${value.toFixed(2)}%`;
};

/**
 * 生成唯一ID
 */
export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};