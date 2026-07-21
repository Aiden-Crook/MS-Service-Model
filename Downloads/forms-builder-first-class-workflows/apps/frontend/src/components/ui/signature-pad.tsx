'use client';

import { useState, useRef, useEffect } from 'react';
import { PenTool, RotateCcw } from 'lucide-react';
import { FormField as FormFieldType } from '@/types/form-builder';
import { cn } from '@/lib/utils';

interface SignaturePadProps {
  field: FormFieldType;
  value: string;
  onChange: (value: string) => void;
  required: boolean;
  className?: string;
  disabled?: boolean;
  errors?: string[] | Record<string, string>;
}

export function SignaturePad({ field, value, onChange, required, className, disabled, errors }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  
  const hasError = errors && (Array.isArray(errors) ? errors.length > 0 : Object.keys(errors).length > 0);
  
  useEffect(() => {
    // Initialize canvas with existing signature if any
    if (value && canvasRef.current) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvasRef.current!.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvasRef.current!.width, canvasRef.current!.height);
          setHasSignature(true);
        }
      };
      img.src = value;
    }
  }, [value]);

  const getPoint = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      clientX = touch.clientX;
      clientY = touch.clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    // Prevent scrolling on touch devices
    if (e.cancelable && e.type.startsWith('touch')) {
       // e.preventDefault(); // Commented out as it might block some interactions, relying on touch-none class
    }
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const { x, y } = getPoint(e);

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    
    // Use theme variable for stroke color
    const style = getComputedStyle(canvas);
    const foreground = style.getPropertyValue('--foreground') || '0 0% 0%';
    ctx.strokeStyle = `hsl(${foreground})`;
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (e.cancelable && e.type.startsWith('touch')) {
        e.preventDefault(); // Prevent scrolling while dragging
    }

    if (!isDrawing || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getPoint(e);

    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    if (isDrawing && canvasRef.current) {
      const canvas = canvasRef.current;
      const signatureData = canvas.toDataURL('image/png');
      onChange(signatureData);
    }
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    onChange('');
  };

  return (
    <div className={cn("space-y-1", className)}>
      <div className={cn(
        "border rounded-md p-2 bg-background transition-colors",
        hasError ? "border-destructive" : "border-input"
      )}>
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <PenTool className={cn("h-4 w-4", hasError ? "text-destructive" : "text-muted-foreground")} />
            <span className={cn("text-sm", hasError ? "text-destructive" : "text-muted-foreground")}>
              Please sign below
            </span>
          </div>
          {hasSignature && !disabled && (
            <button
              type="button"
              onClick={clearSignature}
              className="flex items-center space-x-1 text-xs text-destructive hover:text-destructive/80"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className={cn(
          "border rounded bg-background overflow-hidden",
          hasError ? "border-destructive/50" : "border-border"
        )}>
          <canvas
            ref={canvasRef}
            width={600}
            height={150}
            className={cn(
              "w-full h-auto touch-none",
              disabled ? "cursor-not-allowed opacity-70" : "cursor-crosshair"
            )}
            onMouseDown={disabled ? undefined : startDrawing}
            onMouseMove={disabled ? undefined : draw}
            onMouseUp={disabled ? undefined : stopDrawing}
            onMouseLeave={disabled ? undefined : stopDrawing}
            onTouchStart={disabled ? undefined : startDrawing}
            onTouchMove={disabled ? undefined : draw}
            onTouchEnd={disabled ? undefined : stopDrawing}
            style={{ touchAction: 'none' }}
          />
        </div>

        {!hasSignature && (
          <p className={cn(
            "text-xs mt-1 text-center",
            hasError ? "text-destructive" : "text-muted-foreground"
          )}>
            Sign above
          </p>
        )}
      </div>
    </div>
  );
}
