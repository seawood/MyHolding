/**
 * 图片导出工具函数
 * 实现将网页内容导出为长图片的功能
 */

import html2canvas from 'html2canvas';

export interface ExportImageOptions {
  filename?: string;
  quality?: number;
  format?: 'png' | 'jpeg';
  width?: number;
  backgroundColor?: string;
}

/**
 * 转换oklch颜色函数为html2canvas兼容的颜色
 */
const convertOklchToRgb = (element: HTMLElement) => {
  const computedStyle = window.getComputedStyle(element);
  
  // 创建一个临时样式对象来存储转换后的颜色
  const tempStyles: { [key: string]: string } = {};
  
  // 需要检查的颜色属性
  const colorProperties = [
    'color', 'backgroundColor', 'borderColor', 'borderTopColor', 
    'borderRightColor', 'borderBottomColor', 'borderLeftColor',
    'boxShadow', 'textShadow', 'outline', 'caretColor'
  ];
  
  colorProperties.forEach(prop => {
    const value = computedStyle.getPropertyValue(prop);
    if (value && value.includes('oklch')) {
      // 如果包含oklch，获取计算后的颜色值
      const rgbValue = computedStyle.getPropertyValue(prop);
      tempStyles[prop] = rgbValue;
    }
  });
  
  return tempStyles;
};

/**
 * 递归处理所有元素的oklch颜色
 */
const processElementColors = (element: HTMLElement, clonedElement: HTMLElement) => {
  // 处理当前元素
  const convertedStyles = convertOklchToRgb(element);
  Object.entries(convertedStyles).forEach(([prop, value]) => {
    clonedElement.style.setProperty(prop, value);
  });
  
  // 递归处理子元素
  const children = element.children;
  const clonedChildren = clonedElement.children;
  
  for (let i = 0; i < children.length; i++) {
    if (children[i] instanceof HTMLElement && clonedChildren[i] instanceof HTMLElement) {
      processElementColors(children[i] as HTMLElement, clonedChildren[i] as HTMLElement);
    }
  }
};

/**
 * 导出网页内容为图片
 */
export const exportPageAsImage = async (
  elementId: string = 'app-container',
  options: ExportImageOptions = {}
): Promise<void> => {
  const {
    filename = `股票持仓统计_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.png`,
    quality = 1,
    format = 'png',
    width,
    backgroundColor = '#ffffff'
  } = options;

  try {
    console.log('🖼️ 开始生成图片...');
    
    // 获取要导出的元素
    const element = document.getElementById(elementId);
    if (!element) {
      throw new Error(`找不到ID为 "${elementId}" 的元素`);
    }

    // 临时移除固定定位的toast容器，避免截图时包含
    const toastElements = document.querySelectorAll('[data-hot-toast]');
    const originalDisplay: string[] = [];
    toastElements.forEach((toast, index) => {
      const htmlElement = toast as HTMLElement;
      originalDisplay[index] = htmlElement.style.display;
      htmlElement.style.display = 'none';
    });

    // 确保页面完全渲染，特别是确保行业表格完全加载
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 计算实际内容高度，确保包含所有子元素
    const computeActualHeight = (el: HTMLElement): number => {
      // 获取元素的真实高度，包括所有子元素
      const rect = el.getBoundingClientRect();
      const computedStyle = window.getComputedStyle(el);
      
      // 考虑 margin 和 padding
      const marginTop = parseFloat(computedStyle.marginTop) || 0;
      const marginBottom = parseFloat(computedStyle.marginBottom) || 0;
      const paddingTop = parseFloat(computedStyle.paddingTop) || 0;
      const paddingBottom = parseFloat(computedStyle.paddingBottom) || 0;
      
      // 计算所有子元素的最大bottom值
      const children = Array.from(el.children) as HTMLElement[];
      let maxChildBottom = 0;
      
      children.forEach(child => {
        const childRect = child.getBoundingClientRect();
        const elementRect = el.getBoundingClientRect();
        const relativeBottom = childRect.bottom - elementRect.top;
        maxChildBottom = Math.max(maxChildBottom, relativeBottom);
      });
      
      // 返回更大的值：元素本身高度 vs 子元素覆盖的高度
      const elementHeight = rect.height + marginTop + marginBottom;
      const contentHeight = maxChildBottom + paddingBottom + marginBottom;
      
      const finalHeight = Math.max(elementHeight, contentHeight, el.scrollHeight);
      
      console.log('📏 高度计算详情:', {
        elementHeight,
        contentHeight,
        scrollHeight: el.scrollHeight,
        finalHeight,
        childrenCount: children.length,
        maxChildBottom
      });
      
      return finalHeight;
    };

    const actualHeight = computeActualHeight(element);
    const actualWidth = Math.max(element.scrollWidth, element.getBoundingClientRect().width);

    console.log('📐 导出尺寸信息:', {
      计算高度: actualHeight,
      滚动高度: element.scrollHeight,
      边界高度: element.getBoundingClientRect().height,
      实际宽度: actualWidth,
      子元素数量: element.children.length
    });

    // html2canvas 配置 - 使用更精确的高度计算
    const canvas = await html2canvas(element, {
      useCORS: true,
      allowTaint: true,
      backgroundColor,
      scale: 2, // 提高清晰度
      logging: false,
      width: width || actualWidth,
      height: actualHeight + 50, // 额外增加50px缓冲区，确保不遗漏内容
      scrollX: 0,
      scrollY: 0,
      windowWidth: window.innerWidth,
      windowHeight: Math.max(window.innerHeight, actualHeight + 100),
      // 重要：确保canvas能够捕获完整内容
      foreignObjectRendering: true,
      onclone: (clonedDoc) => {
        console.log('🔧 正在处理克隆文档的样式兼容性...');
        
        // 在克隆的文档中应用一些样式调整
        const clonedElement = clonedDoc.getElementById(elementId);
        if (clonedElement) {
          // 确保内容完整显示 - 关键修复
          clonedElement.style.minHeight = `${actualHeight}px`;
          clonedElement.style.height = 'auto';
          clonedElement.style.overflow = 'visible';
          
          // 确保所有子容器都能完整显示
          const containers = clonedElement.querySelectorAll('.bg-white, .rounded-lg, .shadow');
          containers.forEach(container => {
            const htmlContainer = container as HTMLElement;
            htmlContainer.style.height = 'auto';
            htmlContainer.style.minHeight = 'auto';
            htmlContainer.style.overflow = 'visible';
            htmlContainer.style.pageBreakInside = 'avoid';
          });
          
          // 特别处理行业表格，确保完整显示
          const industryTable = clonedElement.querySelector('[class*="IndustryTable"], table');
          if (industryTable) {
            const htmlTable = industryTable as HTMLElement;
            htmlTable.style.height = 'auto';
            htmlTable.style.overflow = 'visible';
            htmlTable.style.display = 'block';
            htmlTable.style.pageBreakInside = 'avoid';
            
            // 确保表格的父容器也完整显示
            let parent = htmlTable.parentElement;
            while (parent && parent !== clonedElement) {
              parent.style.height = 'auto';
              parent.style.overflow = 'visible';
              parent = parent.parentElement;
            }
          }
          
          // 移除可能影响截图的样式
          const buttons = clonedElement.querySelectorAll('button');
          buttons.forEach(button => {
            button.style.boxShadow = 'none';
          });
          
          // 处理oklch颜色兼容性
          try {
            processElementColors(element, clonedElement);
            console.log('✅ oklch颜色兼容性处理完成');
          } catch (colorError) {
            console.warn('⚠️ 颜色转换过程中出现问题:', colorError);
            
            // 如果颜色转换失败，使用备用方案：强制设置安全的颜色
            clonedElement.style.setProperty('--tw-text-opacity', '1');
            clonedElement.style.setProperty('color', 'rgb(0 0 0 / var(--tw-text-opacity))');
            clonedElement.style.setProperty('background-color', '#ffffff');
            
            // 为所有子元素应用安全颜色
            const allElements = clonedElement.querySelectorAll('*');
            allElements.forEach(el => {
              const htmlEl = el as HTMLElement;
              htmlEl.style.setProperty('color', 'inherit');
              
              // 移除可能包含oklch的类
              const classes = Array.from(htmlEl.classList);
              classes.forEach(cls => {
                if (cls.includes('text-') || cls.includes('bg-') || cls.includes('border-')) {
                  // 保持类但使用计算后的样式
                  const computedStyle = window.getComputedStyle(htmlEl);
                  htmlEl.style.color = computedStyle.color;
                  htmlEl.style.backgroundColor = computedStyle.backgroundColor;
                  htmlEl.style.borderColor = computedStyle.borderColor;
                }
              });
            });
          }
          
          // 添加CSS变量重置，确保没有oklch残留
          const style = clonedDoc.createElement('style');
          style.textContent = `
            * {
              --tw-ring-color: rgb(59 130 246 / 0.5) !important;
              --tw-ring-offset-color: #fff !important;
              --tw-ring-offset-shadow: 0 0 #0000 !important;
              --tw-ring-shadow: 0 0 #0000 !important;
              --tw-shadow: 0 0 #0000 !important;
              --tw-shadow-colored: 0 0 #0000 !important;
            }
            
            /* 确保表格和容器完整显示 */
            .bg-white, .rounded-lg, .shadow {
              height: auto !important;
              min-height: auto !important;
              overflow: visible !important;
              page-break-inside: avoid !important;
            }
            
            table, .table {
              height: auto !important;
              overflow: visible !important;
              page-break-inside: avoid !important;
            }
            
            .text-red-600 { color: #dc2626 !important; }
            .text-green-600 { color: #16a34a !important; }
            .text-blue-600 { color: #2563eb !important; }
            .text-purple-600 { color: #9333ea !important; }
            .text-gray-900 { color: #111827 !important; }
            .text-gray-600 { color: #4b5563 !important; }
            .text-gray-500 { color: #6b7280 !important; }
            
            .bg-gray-50 { background-color: #f9fafb !important; }
            .bg-gray-100 { background-color: #f3f4f6 !important; }
            .bg-white { background-color: #ffffff !important; }
            .bg-blue-50 { background-color: #eff6ff !important; }
            
            .border-gray-200 { border-color: #e5e7eb !important; }
            .border-blue-200 { border-color: #bfdbfe !important; }
          `;
          clonedDoc.head.appendChild(style);
          
          console.log('🎯 克隆元素最终高度:', clonedElement.scrollHeight);
        }
      }
    });

    // 恢复toast元素的显示
    toastElements.forEach((toast, index) => {
      const htmlElement = toast as HTMLElement;
      htmlElement.style.display = originalDisplay[index];
    });

    console.log('🎨 图片生成完成，开始下载...', {
      canvas尺寸: `${canvas.width} x ${canvas.height}`,
      预期高度: actualHeight,
      实际截取高度: canvas.height / 2 // scale=2，所以除以2
    });

    // 转换为图片并下载
    const imageDataUrl = canvas.toDataURL(`image/${format}`, quality);
    
    // 创建下载链接
    const downloadLink = document.createElement('a');
    downloadLink.href = imageDataUrl;
    downloadLink.download = filename;
    downloadLink.style.display = 'none';

    // 触发下载
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

    console.log('📥 图片下载成功:', {
      filename,
      format,
      quality,
      dimensions: `${canvas.width} x ${canvas.height}`,
      fileSize: Math.round(imageDataUrl.length * 0.75 / 1024) + 'KB'
    });

  } catch (error) {
    console.error('❌ 导出图片失败:', error);
    
    // 根据错误类型提供更详细的错误信息
    let errorMessage = '未知错误';
    if (error instanceof Error) {
      if (error.message.includes('oklch')) {
        errorMessage = '颜色格式兼容性问题，正在尝试修复...';
      } else if (error.message.includes('canvas')) {
        errorMessage = '图片生成失败，请重试';
      } else if (error.message.includes('memory') || error.message.includes('size')) {
        errorMessage = '页面内容过大，建议缩小浏览器窗口后重试';
      } else {
        errorMessage = error.message;
      }
    }
    
    throw new Error(`导出图片失败: ${errorMessage}`);
  }
};

/**
 * 获取页面内容的预估尺寸
 */
export const getPageDimensions = (elementId: string = 'app-container') => {
  const element = document.getElementById(elementId);
  if (!element) {
    return { width: 0, height: 0 };
  }

  return {
    width: element.scrollWidth,
    height: element.scrollHeight,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight
  };
};

/**
 * 检查浏览器是否支持图片导出功能
 */
export const checkImageExportSupport = (): boolean => {
  // 检查必要的API支持
  const hasCanvas = !!document.createElement('canvas').getContext;
  const hasBlob = typeof Blob !== 'undefined';
  const hasURL = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
  
  return hasCanvas && hasBlob && hasURL;
};