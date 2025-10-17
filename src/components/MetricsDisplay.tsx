import { useEffect, useRef, useState } from 'react';
import { TrendingUp } from 'lucide-react';

interface MetricsDisplayProps {
  selectedTopic: string | null;
  topicMessages: { [topic: string]: any[] };
}

interface DataPoint {
  timestamp: number;
  value: number;
}

export function MetricsDisplay({ selectedTopic, topicMessages }: MetricsDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataPoints, setDataPoints] = useState<DataPoint[]>([]);
  const [latestValue, setLatestValue] = useState<number | null>(null);
  const [unit, setUnit] = useState<string>('');
  const animationFrameRef = useRef<number | null>(null);

  // Extract numeric values from messages
  useEffect(() => {
    if (!selectedTopic || !topicMessages[selectedTopic]) {
      setDataPoints([]);
      setLatestValue(null);
      setUnit('');
      return;
    }

    const messages = topicMessages[selectedTopic];
    const points: DataPoint[] = [];

    messages.forEach((msg) => {
      try {
        let value: number | null = null;
        let payload = msg.payload;

        // Try to parse as JSON
        if (typeof payload === 'string') {
          try {
            const parsed = JSON.parse(payload);
            // Look for numeric fields
            if (typeof parsed === 'object' && parsed !== null) {
              // Try common field names
              const numericFields = ['value', 'val', 'measurement', 'data', 'reading'];
              for (const field of numericFields) {
                if (typeof parsed[field] === 'number') {
                  value = parsed[field];
                  break;
                }
              }
              // If no common field found, use the first numeric property
              if (value === null) {
                for (const key in parsed) {
                  if (typeof parsed[key] === 'number') {
                    value = parsed[key];
                    break;
                  }
                }
              }
            } else if (typeof parsed === 'number') {
              value = parsed;
            }
          } catch {
            // Not JSON, try to parse as number directly
            const num = parseFloat(payload);
            if (!isNaN(num)) {
              value = num;
            }
          }
        } else if (typeof payload === 'number') {
          value = payload;
        }

        if (value !== null) {
          points.push({
            timestamp: msg.timestamp,
            value: value
          });
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    });

    // Keep last 50 points and reverse so newest is on the right
    const recentPoints = points.slice(-50).reverse();
    setDataPoints(recentPoints);
    
    if (recentPoints.length > 0) {
      // Since we reversed the array, the last element is now the newest
      setLatestValue(recentPoints[recentPoints.length - 1].value);
    } else {
      setLatestValue(null);
    }
  }, [selectedTopic, topicMessages]);

  // Draw the chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || dataPoints.length === 0) {
      // Clear canvas if no data
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
      return;
    }

    const drawChart = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Set canvas size
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

      const width = rect.width;
      const height = rect.height;
      const padding = { top: 10, right: 10, bottom: 25, left: 40 };

      // Clear canvas
      ctx.clearRect(0, 0, width, height);

      // Calculate min/max values
      const values = dataPoints.map(p => p.value);
      const minValue = Math.min(...values);
      const maxValue = Math.max(...values);
      const valueRange = maxValue - minValue || 1;

      // Draw grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      
      const gridLines = 5;
      for (let i = 0; i <= gridLines; i++) {
        const y = padding.top + (height - padding.top - padding.bottom) * (i / gridLines);
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();

        // Draw y-axis labels
        const value = maxValue - (valueRange * i / gridLines);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.font = '10px system-ui';
        ctx.textAlign = 'right';
        ctx.fillText(value.toFixed(1), padding.left - 5, y + 3);
      }

      // Draw the line chart with smooth curves
      if (dataPoints.length > 1) {
        ctx.strokeStyle = 'rgb(99, 102, 241)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();

        // Calculate all points first
        const points = dataPoints.map((point, index) => ({
          x: padding.left + (width - padding.left - padding.right) * (index / (dataPoints.length - 1)),
          y: padding.top + (height - padding.top - padding.bottom) * (1 - (point.value - minValue) / valueRange)
        }));

        // Start at first point
        ctx.moveTo(points[0].x, points[0].y);

        // Draw smooth bezier curves between points
        if (points.length === 2) {
          // Just draw a straight line for 2 points
          ctx.lineTo(points[1].x, points[1].y);
        } else {
          // Use bezier curves for smooth lines
          for (let i = 0; i < points.length - 1; i++) {
            const current = points[i];
            const next = points[i + 1];
            
            // Calculate control points for bezier curve
            let cp1x, cp1y, cp2x, cp2y;
            
            if (i === 0) {
              // First segment
              cp1x = current.x + (next.x - current.x) / 3;
              cp1y = current.y;
              cp2x = current.x + 2 * (next.x - current.x) / 3;
              cp2y = next.y;
            } else if (i === points.length - 2) {
              // Last segment
              cp1x = current.x + (next.x - current.x) / 3;
              cp1y = current.y;
              cp2x = current.x + 2 * (next.x - current.x) / 3;
              cp2y = next.y;
            } else {
              // Middle segments - use tangent-based control points
              const prev = points[i - 1];
              const after = points[i + 2];
              
              // Calculate tangent at current point
              const t1x = (next.x - prev.x) / 2;
              const t1y = (next.y - prev.y) / 2;
              
              // Calculate tangent at next point
              const t2x = (after.x - current.x) / 2;
              const t2y = (after.y - current.y) / 2;
              
              // Control points
              cp1x = current.x + t1x / 3;
              cp1y = current.y + t1y / 3;
              cp2x = next.x - t2x / 3;
              cp2y = next.y - t2y / 3;
            }
            
            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, next.x, next.y);
          }
        }

        ctx.stroke();

        // Draw points
        ctx.fillStyle = 'rgb(99, 102, 241)';
        points.forEach((point) => {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 3, 0, 2 * Math.PI);
          ctx.fill();
        });
      }

      // Draw x-axis label
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Time', width / 2, height - 5);
    };

    // Draw once
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    animationFrameRef.current = requestAnimationFrame(drawChart);

    // Cleanup
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [dataPoints]);

  if (!selectedTopic) {
    return (
      <div className="metrics-display">
        <div className="metrics-empty">
          <TrendingUp size={32} strokeWidth={1.5} />
          <p>Select a topic to view metrics</p>
        </div>
      </div>
    );
  }

  return (
    <div className="metrics-display">
      <div className="metrics-header">
        <span className="metrics-topic">{selectedTopic.split('/').pop()}</span>
        {latestValue !== null && (
          <span className="metrics-value">
            {latestValue.toFixed(2)}
            {unit && <span className="value-unit">{unit}</span>}
          </span>
        )}
      </div>

      <div className="chart-container">
        {dataPoints.length > 0 ? (
          <canvas ref={canvasRef} className="metrics-chart"></canvas>
        ) : (
          <div className="chart-empty">
            <p>No numeric data available</p>
          </div>
        )}
      </div>

      {dataPoints.length > 0 && (
        <div className="metrics-stats">
          <div className="stat">
            <span className="stat-label">Min</span>
            <span className="stat-value">{Math.min(...dataPoints.map(p => p.value)).toFixed(2)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Max</span>
            <span className="stat-value">{Math.max(...dataPoints.map(p => p.value)).toFixed(2)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Avg</span>
            <span className="stat-value">
              {(dataPoints.reduce((sum, p) => sum + p.value, 0) / dataPoints.length).toFixed(2)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
