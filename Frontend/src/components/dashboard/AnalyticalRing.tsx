import { useLayoutEffect, useRef } from 'react';
import * as am5 from '@amcharts/amcharts5';
import * as am5percent from '@amcharts/amcharts5/percent';
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated';

interface Props {
  value: number;
  label: string;
  color: string;
  size?: number;
}

const AnalyticalRing: React.FC<Props> = ({ value, label, color, size = 120 }) => {
  const chartRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!chartRef.current) return;

    // Create root element
    const root = am5.Root.new(chartRef.current);

    // Set themes
    root.setThemes([am5themes_Animated.new(root)]);

    // Create chart
    const chart = root.container.children.push(
      am5percent.PieChart.new(root, {
        layout: root.verticalLayout,
        radius: am5.percent(90)
      })
    );

    // Create series (outer ring)
    const series0 = chart.series.push(
      am5percent.PieSeries.new(root, {
        valueField: 'value',
        categoryField: 'category',
        alignLabels: false,
        radius: am5.percent(100),
        innerRadius: am5.percent(80)
      })
    );

    series0.states.create('hidden', {
      startAngle: 180,
      endAngle: 180
    });

    series0.slices.template.setAll({
      fillOpacity: 0.5,
      strokeOpacity: 0,
      templateField: 'settings'
    });

    series0.slices.template.states.create('hover', { scale: 1 });
    series0.slices.template.states.create('active', { shiftRadius: 0 });

    series0.labels.template.setAll({
      forceHidden: true
    });

    series0.ticks.template.setAll({
      forceHidden: true
    });

    // Set data
    series0.data.setAll([
      {
        category: 'Used',
        value: value
      },
      {
        category: 'Unused',
        value: 100 - value,
        settings: { fill: am5.color(0xf5f5f5) }
      }
    ]);

    // Create inner series for the colored ring
    const series1 = chart.series.push(
      am5percent.PieSeries.new(root, {
        radius: am5.percent(95),
        innerRadius: am5.percent(85),
        valueField: 'value',
        categoryField: 'category',
        alignLabels: false
      })
    );

    series1.states.create('hidden', {
      startAngle: 180,
      endAngle: 180
    });

    series1.slices.template.setAll({
      templateField: 'sliceSettings',
      strokeOpacity: 0
    });

    series1.labels.template.setAll({
      forceHidden: true
    });

    series1.ticks.template.setAll({
      forceHidden: true
    });

    series1.slices.template.states.create('hover', { scale: 1 });
    series1.slices.template.states.create('active', { shiftRadius: 0 });

    // Set data with custom color
    series1.data.setAll([
      {
        category: 'Value',
        value: value,
        sliceSettings: { fill: am5.color(color) }
      },
      {
        category: 'Remaining',
        value: 100 - value,
        sliceSettings: { fill: am5.color(0xe5e5e5) }
      }
    ]);

    // Cleanup
    return () => {
      root.dispose();
    };
  }, [value, color]);

  return (
    <div className="flex flex-col items-center justify-center relative" style={{ width: size, height: size }}>
      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-xl font-black text-neutral-primary leading-none">{value}%</span>
        <span className="text-[8px] font-bold text-neutral-muted uppercase tracking-tighter mt-1">{label}</span>
      </div>
    </div>
  );
};

export default AnalyticalRing;
