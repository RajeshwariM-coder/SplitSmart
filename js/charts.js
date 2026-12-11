/* ==========================================================================
   SplitSmart Interactive SVG Charts (Monthly Bar Chart & Category Donut Chart)
   ========================================================================== */

(function (global) {
  'use strict';

  const CATEGORY_COLORS = {
    Food: '#7C3AED',
    Travel: '#2563EB',
    Rent: '#5B21B6',
    Shopping: '#DB2777',
    Utilities: '#0D9488',
    Other: '#D97706'
  };

  let tooltipEl = null;

  function ensureTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.getElementById('chartTooltip');
      if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'chartTooltip';
        tooltipEl.className = 'chart-tooltip';
        document.body.appendChild(tooltipEl);
      }
    }
    return tooltipEl;
  }

  function showTooltip(evt, html) {
    const tip = ensureTooltip();
    tip.innerHTML = html;
    tip.classList.add('visible');
    const pad = 12;
    const x = Math.min(evt.clientX + pad, window.innerWidth - tip.offsetWidth - 14);
    const y = Math.max(10, evt.clientY - tip.offsetHeight - 10);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTooltip() {
    if (tooltipEl) {
      tooltipEl.classList.remove('visible');
    }
  }

  function formatCompactINR(val, sym) {
    if (val >= 100000) return sym + (val / 100000).toFixed(1) + 'L';
    if (val >= 1000) return sym + (val / 1000).toFixed(val % 1000 === 0 ? 0 : 1) + 'k';
    return sym + Math.round(val);
  }

  /**
   * Renders interactive Monthly Expense Overview bar chart.
   */
  function renderMonthlyBarChart(container, monthlyData, currencySymbol) {
    if (!container) return;
    const sym = currencySymbol || '₹';
    const hasSpend = monthlyData.some(function (m) { return m.total > 0; });

    if (!hasSpend) {
      container.innerHTML =
        '<div class="empty-state" style="padding:32px 16px;">' +
        '<div class="empty-state-icon">' + global.SplitSmart.Icons.icon('bar-chart-3', 24) + '</div>' +
        '<h4>No monthly spending yet</h4>' +
        '<p>Add expenses to see your month-over-month spending trend.</p>' +
        '</div>';
      return;
    }

    const width = 560;
    const height = 250;
    const pad = { top: 22, right: 16, bottom: 38, left: 54 };
    const chartW = width - pad.left - pad.right;
    const chartH = height - pad.top - pad.bottom;

    const maxVal = Math.max.apply(null, monthlyData.map(function (d) { return d.total; }));
    const niceMax = maxVal <= 0 ? 1000 : Math.ceil((maxVal * 1.18) / 500) * 500;

    let svg = '<svg viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="250" style="overflow:visible;">';
    svg += '<defs>' +
      '<linearGradient id="purpleBarGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#8B5CF6"/>' +
      '<stop offset="100%" stop-color="#5B21B6"/>' +
      '</linearGradient>' +
      '</defs>';

    // Horizontal gridlines
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const val = (niceMax / steps) * s;
      const y = pad.top + chartH - (chartH * s) / steps;
      svg += '<line x1="' + pad.left + '" y1="' + y + '" x2="' + (width - pad.right) + '" y2="' + y + '" stroke="#EDE9FE" stroke-dasharray="4 4" stroke-width="1"/>';
      svg += '<text x="' + (pad.left - 8) + '" y="' + (y + 4) + '" text-anchor="end" fill="#64748B" font-size="11" font-weight="600">' +
        formatCompactINR(val, sym) + '</text>';
    }

    const slotW = chartW / monthlyData.length;
    const barW = Math.min(44, slotW * 0.56);

    monthlyData.forEach(function (d, idx) {
      const barH = d.total > 0 ? Math.max(6, (d.total / niceMax) * chartH) : 0;
      const x = pad.left + idx * slotW + (slotW - barW) / 2;
      const y = pad.top + chartH - barH;

      // Subtle background track
      svg += '<rect x="' + x + '" y="' + pad.top + '" width="' + barW + '" height="' + chartH + '" rx="8" fill="#FAF8FF"/>';

      if (barH > 0) {
        svg += '<rect class="chart-bar" data-idx="' + idx + '" x="' + x + '" y="' + y + '" width="' + barW + '" height="' + barH + '" rx="8" fill="url(#purpleBarGrad)" style="cursor:pointer;transition:opacity 150ms;"/>';
      }

      svg += '<text x="' + (x + barW / 2) + '" y="' + (height - 12) + '" text-anchor="middle" fill="#475569" font-size="11.5" font-weight="700">' +
        d.label + '</text>';
    });

    svg += '</svg>';
    container.innerHTML = svg;

    const bars = container.querySelectorAll('.chart-bar');
    bars.forEach(function (bar) {
      const idx = parseInt(bar.getAttribute('data-idx'), 10);
      const item = monthlyData[idx];
      bar.addEventListener('mousemove', function (evt) {
        bar.style.opacity = '0.85';
        showTooltip(
          evt,
          '<strong>' + item.label + '</strong><br/>' +
          global.SplitSmart.Calc.formatINR(item.total, sym) +
          ' (' + item.count + ' expense' + (item.count === 1 ? '' : 's') + ')'
        );
      });
      bar.addEventListener('mouseleave', function () {
        bar.style.opacity = '1';
        hideTooltip();
      });
    });
  }

  /**
   * Renders interactive Category Breakdown Donut Pie Chart + Legend.
   */
  function renderCategoryPieChart(container, categoryData, currencySymbol) {
    if (!container) return;
    const sym = currencySymbol || '₹';

    if (!categoryData.length) {
      container.innerHTML =
        '<div class="empty-state" style="padding:32px 16px;">' +
        '<div class="empty-state-icon">' + global.SplitSmart.Icons.icon('pie-chart', 24) + '</div>' +
        '<h4>No category data yet</h4>' +
        '<p>Category breakdown appears automatically once expenses are added.</p>' +
        '</div>';
      return;
    }

    const total = categoryData.reduce(function (acc, c) { return acc + c.total; }, 0);
    const size = 210;
    const cx = size / 2;
    const cy = size / 2;
    const r = 74;
    const circumference = 2 * Math.PI * r;

    let cumulativePct = 0;
    let circlesSvg = '';

    categoryData.forEach(function (item, idx) {
      const frac = total > 0 ? item.total / total : 0;
      const dashLen = frac * circumference;
      const dashOffset = -cumulativePct * circumference;
      const color = CATEGORY_COLORS[item.category] || '#7C3AED';
      cumulativePct += frac;

      circlesSvg +=
        '<circle class="pie-slice" data-idx="' + idx + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" ' +
        'fill="transparent" stroke="' + color + '" stroke-width="28" ' +
        'stroke-dasharray="' + dashLen.toFixed(2) + ' ' + circumference.toFixed(2) + '" ' +
        'stroke-dashoffset="' + dashOffset.toFixed(2) + '" ' +
        'transform="rotate(-90 ' + cx + ' ' + cy + ')" ' +
        'style="cursor:pointer;transition:stroke-width 150ms, opacity 150ms;"/>';
    });

    const svg =
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" style="flex-shrink:0;">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="transparent" stroke="#F5F3FF" stroke-width="28"/>' +
      circlesSvg +
      '<text x="' + cx + '" y="' + (cy - 6) + '" text-anchor="middle" fill="#64748B" font-size="11" font-weight="700">TOTAL</text>' +
      '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" fill="#2E1065" font-size="14" font-weight="800">' +
      formatCompactINR(total, sym) + '</text>' +
      '</svg>';

    let legendHtml = '<div class="pie-legend">';
    categoryData.forEach(function (item) {
      const color = CATEGORY_COLORS[item.category] || '#7C3AED';
      legendHtml +=
        '<div class="pie-legend-item">' +
        '<div class="pie-legend-left">' +
        '<span class="pie-dot" style="background:' + color + ';"></span>' +
        '<span style="font-weight:600;color:var(--text-primary);">' + item.category + '</span>' +
        '</div>' +
        '<div style="text-align:right;">' +
        '<span style="font-weight:700;color:var(--purple-950);">' + global.SplitSmart.Calc.formatINR(item.total, sym, false) + '</span> ' +
        '<span class="text-muted" style="font-size:0.75rem;">(' + item.percentage.toFixed(1) + '%)</span>' +
        '</div>' +
        '</div>';
    });
    legendHtml += '</div>';

    container.innerHTML = '<div class="pie-layout">' + svg + legendHtml + '</div>';

    const slices = container.querySelectorAll('.pie-slice');
    slices.forEach(function (slice) {
      const idx = parseInt(slice.getAttribute('data-idx'), 10);
      const item = categoryData[idx];
      slice.addEventListener('mousemove', function (evt) {
        slice.setAttribute('stroke-width', '33');
        showTooltip(
          evt,
          '<strong>' + item.category + '</strong><br/>' +
          global.SplitSmart.Calc.formatINR(item.total, sym) + ' (' + item.percentage.toFixed(1) + '%)'
        );
      });
      slice.addEventListener('mouseleave', function () {
        slice.setAttribute('stroke-width', '28');
        hideTooltip();
      });
    });
  }

  global.SplitSmart = global.SplitSmart || {};
  global.SplitSmart.Charts = {
    CATEGORY_COLORS: CATEGORY_COLORS,
    renderMonthlyBarChart: renderMonthlyBarChart,
    renderCategoryPieChart: renderCategoryPieChart
  };
})(window);
