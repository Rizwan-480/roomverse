import { useEffect, useRef, useState } from 'react';
import { Eraser, Trash2, Undo2, Download } from 'lucide-react';
import type { DrawStroke } from '../types/roomverse';

const COLORS = ['#fdf6ec', '#f5b553', '#f43f5e', '#34d399', '#60a5fa', '#c084fc', '#fb923c'];

export function WhiteboardPanel({
  strokes,
  onAddStroke,
  onClear,
  onUndo,
  readOnly = false,
  title = 'Collaborative Whiteboard',
}: {
  strokes: DrawStroke[];
  onAddStroke: (stroke: DrawStroke) => void;
  onClear: () => void;
  onUndo: () => void;
  readOnly?: boolean;
  title?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState('#f5b553');
  const [width, setWidth] = useState(4);
  const [isEraser, setIsEraser] = useState(false);
  const drawingRef = useRef<number[][] | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0e0c14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const s of strokes) {
      if (s.points.length < 2) continue;
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.isEraser ? '#0e0c14' : s.color;
      ctx.lineWidth = s.isEraser ? s.width * 3.5 : s.width;
      ctx.moveTo(s.points[0][0] * canvas.width, s.points[0][1] * canvas.height);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i][0] * canvas.width, s.points[i][1] * canvas.height);
      }
      ctx.stroke();
    }
  }, [strokes]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>): number[] {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    ];
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (readOnly) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = [getPoint(e)];
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (readOnly || !drawingRef.current) return;
    const pt = getPoint(e);
    drawingRef.current.push(pt);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && drawingRef.current.length >= 2) {
      const prev = drawingRef.current[drawingRef.current.length - 2];
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.strokeStyle = isEraser ? '#0e0c14' : color;
      ctx.lineWidth = isEraser ? width * 3.5 : width;
      ctx.moveTo(prev[0] * canvas.width, prev[1] * canvas.height);
      ctx.lineTo(pt[0] * canvas.width, pt[1] * canvas.height);
      ctx.stroke();
    }
  }

  function handlePointerUp() {
    if (readOnly || !drawingRef.current) return;
    const pts = drawingRef.current;
    drawingRef.current = null;
    if (pts.length >= 2) {
      onAddStroke({
        id: crypto.randomUUID(),
        color,
        width,
        isEraser,
        points: pts,
        drawerName: '',
      });
    }
  }

  function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'roomverse-whiteboard.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  return (
    <div className="glass-soft" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span className="font-ui" style={{ fontWeight: 600, fontSize: '0.9rem' }}>{title}</span>
        {!readOnly && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => { setColor(c); setIsEraser(false); }}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: c,
                  border: !isEraser && color === c ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                  cursor: 'pointer',
                }}
              />
            ))}
            <input
              type="range"
              min={2}
              max={12}
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
              aria-label="Brush size"
              style={{ width: 64 }}
            />
            <button type="button" className={`btn btn-sm ${isEraser ? 'btn-primary' : ''}`} onClick={() => setIsEraser(!isEraser)} title="Eraser">
              <Eraser size={14} />
            </button>
            <button type="button" className="btn btn-sm" onClick={onUndo} title="Undo">
              <Undo2 size={14} />
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={onClear} title="Clear">
              <Trash2 size={14} />
            </button>
            <button type="button" className="btn btn-sm" onClick={exportPng} title="Save PNG">
              <Download size={14} />
            </button>
          </div>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={900}
        height={440}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{
          width: '100%',
          height: 300,
          borderRadius: 12,
          border: '1px solid var(--border-subtle)',
          touchAction: 'none',
          cursor: readOnly ? 'not-allowed' : isEraser ? 'cell' : 'crosshair',
        }}
      />
    </div>
  );
}
