import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

/**
 * Memoized Chart.js analytics suite (Doughnut, Bar, Line) with React 18 StrictMode-safe
 * lifecycle cleanup and adaptive Dark / Light theme styling.
 */
export const BudgetCharts = React.memo(function BudgetCharts({
  metrics,
  currency,
  liveRates,
  transportType,
  days,
  theme = 'dark'
}) {
  const pieCanvasRef = useRef(null);
  const barCanvasRef = useRef(null);
  const lineCanvasRef = useRef(null);

  const pieChartInstance = useRef(null);
  const barChartInstance = useRef(null);
  const lineChartInstance = useRef(null);

  const cfg = liveRates[currency] || { rate: 1, symbol: '$' };
  const rate = cfg.rate;
  const sym = cfg.symbol;

  const isLight = theme === 'light';
  const legendColor = isLight ? '#1f2328' : '#e6edf3';
  const tickColor = isLight ? '#656d76' : '#8b949e';
  const gridColor = isLight ? 'rgba(31, 35, 40, 0.08)' : 'rgba(240, 246, 252, 0.08)';
  const sliceBorderColor = isLight ? '#ffffff' : '#161b22';
  const lineStrokeColor = isLight ? '#0969da' : '#58a6ff';
  const lineFillColor = isLight ? 'rgba(9, 105, 218, 0.1)' : 'rgba(88, 166, 255, 0.12)';

  // Cleanup all chart instances AND clear refs so StrictMode remounts create fresh instances
  useEffect(() => {
    return () => {
      if (pieChartInstance.current) {
        pieChartInstance.current.destroy();
        pieChartInstance.current = null;
      }
      if (barChartInstance.current) {
        barChartInstance.current.destroy();
        barChartInstance.current = null;
      }
      if (lineChartInstance.current) {
        lineChartInstance.current.destroy();
        lineChartInstance.current = null;
      }
    };
  }, []);

  // Chart 1: Expense Doughnut Breakdown
  useEffect(() => {
    const canvas = pieCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pieLabels = ['Transport', 'Lodging', 'Food & Meals', 'Activities', 'Shopping', 'Emergency'];
    const pieData = [
      metrics.transportTotal * rate,
      metrics.accommodationTotal * rate,
      metrics.foodTotal * rate,
      metrics.sightseeingTotal * rate,
      metrics.shoppingTotal * rate,
      metrics.emergencyTotal * rate
    ];
    const pieColors = isLight
      ? ['#0969da', '#1a7f37', '#8250df', '#bf3989', '#9a6700', '#6e7781']
      : ['#58a6ff', '#3fb950', '#a371f7', '#db61a2', '#d29922', '#8b949e'];

    if (metrics.customExpensesTotal > 0) {
      pieLabels.push('Custom Expenses');
      pieData.push(metrics.customExpensesTotal * rate);
      pieColors.push(isLight ? '#0e8a16' : '#56d4dd');
    }

    if (pieChartInstance.current && pieChartInstance.current.canvas === canvas) {
      const chart = pieChartInstance.current;
      chart.data.labels = pieLabels;
      chart.data.datasets[0].data = pieData;
      chart.data.datasets[0].backgroundColor = pieColors;
      chart.data.datasets[0].borderColor = sliceBorderColor;
      chart.options.plugins.legend.labels.color = legendColor;
      chart.options.plugins.tooltip.callbacks.label = (context) =>
        ` ${context.label}: ${sym}${Math.round(context.raw).toLocaleString()}`;
      chart.update();
    } else {
      if (pieChartInstance.current) {
        pieChartInstance.current.destroy();
        pieChartInstance.current = null;
      }
      pieChartInstance.current = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: pieLabels,
          datasets: [
            {
              data: pieData,
              backgroundColor: pieColors,
              borderColor: sliceBorderColor,
              borderWidth: 3,
              hoverOffset: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
              labels: { color: legendColor, font: { family: 'Plus Jakarta Sans', size: 11 }, padding: 12 }
            },
            tooltip: {
              callbacks: {
                label: (context) => ` ${context.label}: ${sym}${Math.round(context.raw).toLocaleString()}`
              }
            }
          },
          cutout: '68%'
        }
      });
    }
  }, [metrics, rate, sym, isLight, legendColor, sliceBorderColor]);

  // Chart 2: Transport Cost Comparison Bar
  useEffect(() => {
    const canvas = barCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const t = metrics.transportComparisons;
    const barData = [t.car * rate, t.bus * rate, t.train * rate, t.flight * rate];
    const activeBlue = isLight ? '#0969da' : '#58a6ff';
    const mutedBlue = isLight ? 'rgba(9, 105, 218, 0.25)' : 'rgba(88, 166, 255, 0.28)';
    const activeGreen = isLight ? '#1a7f37' : '#3fb950';
    const mutedGreen = isLight ? 'rgba(26, 127, 55, 0.25)' : 'rgba(63, 185, 80, 0.28)';

    const bgColors = [
      transportType === 'car' ? activeGreen : mutedGreen,
      transportType === 'bus' ? activeBlue : mutedBlue,
      transportType === 'train' ? (isLight ? '#8250df' : '#a371f7') : 'rgba(163, 113, 247, 0.28)',
      transportType === 'flight' ? (isLight ? '#bf3989' : '#db61a2') : 'rgba(219, 97, 162, 0.28)'
    ];

    if (barChartInstance.current && barChartInstance.current.canvas === canvas) {
      const chart = barChartInstance.current;
      chart.data.datasets[0].data = barData;
      chart.data.datasets[0].backgroundColor = bgColors;
      chart.options.scales.x.ticks.color = tickColor;
      chart.options.scales.y.ticks.color = tickColor;
      chart.options.scales.y.grid.color = gridColor;
      chart.options.plugins.tooltip.callbacks.label = (context) =>
        ` Total Transport: ${sym}${Math.round(context.raw).toLocaleString()}`;
      chart.update();
    } else {
      if (barChartInstance.current) {
        barChartInstance.current.destroy();
        barChartInstance.current = null;
      }
      barChartInstance.current = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: ['Rental Car', 'Express Bus', 'Train (AC)', 'Flights'],
          datasets: [
            {
              label: `Estimated Cost (${currency})`,
              data: barData,
              backgroundColor: bgColors,
              borderRadius: 8
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (context) => ` Total Transport: ${sym}${Math.round(context.raw).toLocaleString()}`
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: tickColor } },
            y: { grid: { color: gridColor }, ticks: { color: tickColor } }
          }
        }
      });
    }
  }, [metrics.transportComparisons, transportType, currency, rate, sym, isLight, tickColor, gridColor]);

  // Chart 3: Cumulative Spend Timeline Line
  useEffect(() => {
    const canvas = lineCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tripDays = Math.max(1, Number(days) || 1);
    const dailyAvg = (metrics.totalCost * rate) / tripDays;

    const labels = [];
    const cumulativeData = [];
    for (let i = 1; i <= tripDays; i++) {
      labels.push(`Day ${i}`);
      cumulativeData.push(Math.round(dailyAvg * i));
    }

    if (lineChartInstance.current && lineChartInstance.current.canvas === canvas) {
      const chart = lineChartInstance.current;
      chart.data.labels = labels;
      chart.data.datasets[0].data = cumulativeData;
      chart.data.datasets[0].borderColor = lineStrokeColor;
      chart.data.datasets[0].backgroundColor = lineFillColor;
      chart.options.scales.x.ticks.color = tickColor;
      chart.options.scales.x.grid.color = gridColor;
      chart.options.scales.y.ticks.color = tickColor;
      chart.options.scales.y.grid.color = gridColor;
      chart.options.plugins.tooltip.callbacks.label = (context) =>
        ` Cumulative: ${sym}${context.raw.toLocaleString()}`;
      chart.update();
    } else {
      if (lineChartInstance.current) {
        lineChartInstance.current.destroy();
        lineChartInstance.current = null;
      }
      lineChartInstance.current = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: `Cumulative Spend (${currency})`,
              data: cumulativeData,
              borderColor: lineStrokeColor,
              backgroundColor: lineFillColor,
              fill: true,
              tension: 0.35,
              pointBackgroundColor: '#ff2a85',
              pointRadius: 4,
              pointHoverRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (context) => ` Cumulative: ${sym}${context.raw.toLocaleString()}`
              }
            }
          },
          scales: {
            x: { grid: { color: gridColor }, ticks: { color: tickColor } },
            y: { grid: { color: gridColor }, ticks: { color: tickColor } }
          }
        }
      });
    }
  }, [metrics.totalCost, days, currency, rate, sym, lineStrokeColor, lineFillColor, tickColor, gridColor]);

  return (
    <>
      <div className="charts-grid">
        <div className="glass-card chart-card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-chart-pie" aria-hidden="true"></i> Expense Breakdown
            </h3>
          </div>
          <div className="chart-wrapper">
            <canvas ref={pieCanvasRef} aria-label="Expense breakdown doughnut chart"></canvas>
          </div>
        </div>

        <div className="glass-card chart-card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-chart-bar" aria-hidden="true"></i> Transport Cost Comparison
            </h3>
          </div>
          <div className="chart-wrapper">
            <canvas ref={barCanvasRef} aria-label="Transport cost comparison bar chart"></canvas>
          </div>
        </div>
      </div>

      <div className="glass-card chart-card" style={{ marginBottom: '1.75rem' }}>
        <div className="card-header">
          <h3 className="card-title">
            <i className="fa-solid fa-chart-line" aria-hidden="true"></i> Daily Spend Timeline Projection
          </h3>
        </div>
        <div className="chart-wrapper" style={{ height: '220px' }}>
          <canvas ref={lineCanvasRef} aria-label="Daily cumulative spend line chart"></canvas>
        </div>
      </div>
    </>
  );
});
