import { abasDo, bandaMae, type Band, type ReportLayout, type TabDesign } from './relatorio';

export interface ItemPagina {
  band: Band;
  data: any;
  /** Linhas que o rodapé soma */
  detailRows?: any[];
}

/** Distribui as bandas e as linhas pelas páginas de cada aba */
export function paginar(report: ReportLayout, bandDataMap: Record<string, any[]>) {
  const paginateTab = (tabBands: Band[], tabWidth: number, tabHeight: number, tabMargins: TabDesign['margins']) => {
    const pages: ItemPagina[][] = [];
    
    const titleBand = tabBands.find((b: Band) => b.type === 'ReportTitle');
    const pageHeaderBand = tabBands.find((b: Band) => b.type === 'PageHeader');
    const colHeaderBand = tabBands.find((b: Band) => b.type === 'ColumnHeader');
    const groupHeaderBand = tabBands.find((b: Band) => b.type === 'GroupHeader');
    const groupFooterBand = tabBands.find((b: Band) => b.type === 'GroupFooter');
    const pageFooterBand = tabBands.find((b: Band) => b.type === 'PageFooter');
    const summaryBand = tabBands.find((b: Band) => b.type === 'ReportSummary');

    const H_title = (titleBand && titleBand.visible) ? titleBand.height : 0;
    const H_pageHeader = (pageHeaderBand && pageHeaderBand.visible) ? pageHeaderBand.height : 0;
    const H_colHeader = (colHeaderBand && colHeaderBand.visible) ? colHeaderBand.height : 0;
    const H_groupHeader = (groupHeaderBand && groupHeaderBand.visible) ? groupHeaderBand.height : 0;
    const H_groupFooter = (groupFooterBand && groupFooterBand.visible) ? groupFooterBand.height : 0;
    const H_summary = (summaryBand && summaryBand.visible) ? summaryBand.height : 0;
    const H_pageFooter = (pageFooterBand && pageFooterBand.visible) ? pageFooterBand.height : 0;

    const pageHeight = tabHeight || 1123;
    const alturaUtil = pageHeight - H_pageFooter - (tabMargins.bottom || 0);

    const rootDetailBands = tabBands.filter((b: Band) => 
      (b.type === 'Detail' || b.type === 'SubDetail') && 
      !b.parentBandName?.trim() && 
      !bandaMae(b, tabBands)
    );
    const mainRootBand = rootDetailBands[0];
    const detailRows = mainRootBand ? (bandDataMap[mainRootBand.id] || []) : [];

    let currentPageBands: ItemPagina[] = [];
    let currentPageY = 0;
    let pageIndex = 0;
    let hasContentOnPage = false;

    const startNewPage = (currentRow: any) => {
      currentPageBands = [];
      currentPageY = tabMargins.top || 0;
      hasContentOnPage = false;

      if (pageIndex === 0) {
        if (H_title > 0 && titleBand) {
          currentPageBands.push({ band: titleBand, data: currentRow });
          currentPageY += H_title;
        }
        if (H_pageHeader > 0 && pageHeaderBand) {
          currentPageBands.push({ band: pageHeaderBand, data: currentRow });
          currentPageY += H_pageHeader;
        }
      } else {
        if (H_pageHeader > 0 && pageHeaderBand) {
          currentPageBands.push({ band: pageHeaderBand, data: currentRow });
          currentPageY += H_pageHeader;
        }
      }

      if (H_colHeader > 0 && colHeaderBand) {
        currentPageBands.push({ band: colHeaderBand, data: currentRow });
        currentPageY += H_colHeader;
      }

      if (H_groupHeader > 0 && groupHeaderBand) {
        currentPageBands.push({ band: groupHeaderBand, data: currentRow });
        currentPageY += H_groupHeader;
      }
    };

    startNewPage(detailRows[0] || {});

    const renderBandWithChildren = (band: Band, row: any, rowIdx: number) => {
      const H_band = band.visible ? band.height : 0;
      if (H_band > 0) {
        if (currentPageY + H_band > alturaUtil && hasContentOnPage) {
          pages.push([...currentPageBands]);
          pageIndex++;
          startNewPage(row);
        }
        currentPageBands.push({ band, data: row });
        currentPageY += H_band;
        hasContentOnPage = true;
      }

      const childBands = tabBands.filter((b: Band) => 
        (b.type === 'Detail' || b.type === 'SubDetail') && 
        bandaMae(b, tabBands)?.id === band.id
      );

      childBands.forEach((childBand: Band) => {
        const childRowsKey = row._rowId !== undefined ? `${childBand.id}_${row._rowId}` : `${childBand.id}_${rowIdx}`;
        const childRows = bandDataMap[childRowsKey] || [];
        
        childRows.forEach((childRow: any, childIdx: number) => {
          renderBandWithChildren(childBand, childRow, childIdx);
        });

        // Imprimir DetailFooter relacionado a essa banda filha
        const relatedFooters = tabBands.filter((b: Band) => 
          b.type === 'DetailFooter' && (b.targetDetailBandId === childBand.id || (!b.targetDetailBandId && childBand.id === tabBands.find((x: Band) => x.type === 'Detail')?.id))
        );
        relatedFooters.forEach((footerBand: Band) => {
          const H_footer = footerBand.visible ? footerBand.height : 0;
          if (H_footer > 0) {
            if (currentPageY + H_footer > alturaUtil && hasContentOnPage) {
              pages.push([...currentPageBands]);
              pageIndex++;
              startNewPage(row);
            }
            currentPageBands.push({ 
              band: footerBand, 
              data: childRows[childRows.length - 1] || {}, 
              detailRows: childRows 
            });
            currentPageY += H_footer;
            hasContentOnPage = true;
          }
        });
      });
    };

    if (rootDetailBands.length > 0) {
      rootDetailBands.forEach((rootBand: Band) => {
        const rootRows = bandDataMap[rootBand.id] || [{}];
        rootRows.forEach((row: any, idx: number) => {
          renderBandWithChildren(rootBand, row, idx);
        });

        // Imprimir DetailFooter relacionado a essa banda principal
        const relatedFooters = tabBands.filter((b: Band) => 
          b.type === 'DetailFooter' && (b.targetDetailBandId === rootBand.id || (!b.targetDetailBandId && rootBand.id === tabBands.find((x: Band) => x.type === 'Detail')?.id))
        );
        relatedFooters.forEach((footerBand: Band) => {
          const H_footer = footerBand.visible ? footerBand.height : 0;
          if (H_footer > 0) {
            if (currentPageY + H_footer > alturaUtil && hasContentOnPage) {
              pages.push([...currentPageBands]);
              pageIndex++;
              startNewPage(rootRows[rootRows.length - 1] || {});
            }
            currentPageBands.push({ 
              band: footerBand, 
              data: rootRows[rootRows.length - 1] || {}, 
              detailRows: rootRows 
            });
            currentPageY += H_footer;
            hasContentOnPage = true;
          }
        });
      });
    }

    if (H_groupFooter > 0 && groupFooterBand) {
      if (currentPageY + H_groupFooter > alturaUtil && hasContentOnPage) {
        pages.push([...currentPageBands]);
        pageIndex++;
        startNewPage(detailRows[detailRows.length - 1] || {});
      }
      currentPageBands.push({ band: groupFooterBand, data: detailRows[detailRows.length - 1] || {} });
      currentPageY += H_groupFooter;
      hasContentOnPage = true;
    }

    if (H_summary > 0 && summaryBand) {
      if (currentPageY + H_summary > alturaUtil && hasContentOnPage) {
        pages.push([...currentPageBands]);
        pageIndex++;
        startNewPage(detailRows[detailRows.length - 1] || {});
      }
      currentPageBands.push({ band: summaryBand, data: detailRows[detailRows.length - 1] || {} });
      currentPageY += H_summary;
      hasContentOnPage = true;
    }

    if (currentPageBands.length > 0 || pages.length === 0) {
      pages.push([...currentPageBands]);
    }

    return {
      pages,
      pageFooterBand,
      pageHeight,
      pageWidth: tabWidth,
      margins: tabMargins
    };
  };

  return abasDo(report).map((t) => ({ tabId: t.id, bands: t.bands ?? [], ...paginateTab(t.bands ?? [], t.pageWidth, t.pageHeight, t.margins) }));
}
