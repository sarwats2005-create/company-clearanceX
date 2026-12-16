"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { cx } from "@/utils/cx";

export const DEFAULT_STAMP_COLOR = "#1B3B6F";

export const STAMP_COLOR_PRESETS = [
    { label: "أزرق كربوني", value: "#1B3B6F" },
    { label: "أزرق", value: "#1D4ED8" },
    { label: "أسود", value: "#18181B" },
    { label: "أحمر", value: "#B91C1C" },
    { label: "أخضر", value: "#047857" },
] as const;

export interface StampPosition {
    /** Percentage (0-100) from the physical left edge of the document. */
    x: number;
    /** Percentage (0-100) from the top edge of the document. */
    y: number;
}

interface StampContextValue {
    position: StampPosition;
    setPosition: (pos: StampPosition) => void;
    color: string;
    setColor: (color: string) => void;
    visible: boolean;
    setVisible: (visible: boolean) => void;
    reset: () => void;
    tintedSrc: string;
}

const StampContext = createContext<StampContextValue | null>(null);

const COLOR_STORAGE_KEY = "clearancex:stamp:color";
const docStorageKey = (docKey: string) => `clearancex:stamp:doc:${docKey}`;

const tintCache = new Map<string, string>();
let baseImagePromise: Promise<HTMLImageElement> | null = null;

function loadBaseStamp(): Promise<HTMLImageElement> {
    if (!baseImagePromise) {
        baseImagePromise = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = "/stamp.png";
        });
    }
    return baseImagePromise;
}

async function renderTintedStamp(color: string): Promise<string> {
    const normalized = color.toLowerCase();
    if (normalized === DEFAULT_STAMP_COLOR.toLowerCase()) return "/stamp.png";
    const cached = tintCache.get(normalized);
    if (cached) return cached;

    const img = await loadBaseStamp();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "/stamp.png";

    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/png");
    tintCache.set(normalized, dataUrl);
    return dataUrl;
}

export function DocumentStampProvider({
    docKey,
    defaultPosition = { x: 50, y: 84 },
    children,
}: {
    docKey: string;
    defaultPosition?: StampPosition;
    children: React.ReactNode;
}) {
    const [position, setPositionState] = useState<StampPosition>(defaultPosition);
    const [color, setColorState] = useState<string>(DEFAULT_STAMP_COLOR);
    const [visible, setVisibleState] = useState<boolean>(true);
    const [tintedSrc, setTintedSrc] = useState<string>("/stamp.png");

    // Load saved stamp preferences on mount.
    useEffect(() => {
        try {
            const savedColor = localStorage.getItem(COLOR_STORAGE_KEY);
            if (savedColor && /^#[0-9a-fA-F]{6}$/.test(savedColor)) {
                setColorState(savedColor);
            }
            const rawDoc = localStorage.getItem(docStorageKey(docKey));
            if (rawDoc) {
                const parsed = JSON.parse(rawDoc) as Partial<{ x: number; y: number; visible: boolean }>;
                if (typeof parsed.x === "number" && typeof parsed.y === "number") {
                    setPositionState({
                        x: Math.min(95, Math.max(5, parsed.x)),
                        y: Math.min(95, Math.max(5, parsed.y)),
                    });
                }
                if (typeof parsed.visible === "boolean") {
                    setVisibleState(parsed.visible);
                }
            }
        } catch {
            // Ignore storage errors in restricted contexts.
        }
    }, [docKey]);

    useEffect(() => {
        let cancelled = false;
        renderTintedStamp(color)
            .then((src) => {
                if (!cancelled) setTintedSrc(src);
            })
            .catch(() => {
                if (!cancelled) setTintedSrc("/stamp.png");
            });
        return () => {
            cancelled = true;
        };
    }, [color]);

    const persistDoc = useCallback(
        (pos: StampPosition, vis: boolean) => {
            try {
                localStorage.setItem(docStorageKey(docKey), JSON.stringify({ x: pos.x, y: pos.y, visible: vis }));
            } catch {
                // Ignore storage errors.
            }
        },
        [docKey],
    );

    const setPosition = useCallback(
        (pos: StampPosition) => {
            setPositionState(pos);
            persistDoc(pos, visible);
        },
        [persistDoc, visible],
    );

    const setVisible = useCallback(
        (vis: boolean) => {
            setVisibleState(vis);
            persistDoc(position, vis);
        },
        [persistDoc, position],
    );

    const setColor = useCallback((nextColor: string) => {
        setColorState(nextColor);
        try {
            localStorage.setItem(COLOR_STORAGE_KEY, nextColor);
        } catch {
            // Ignore storage errors.
        }
    }, []);

    const reset = useCallback(() => {
        setPositionState(defaultPosition);
        setVisibleState(true);
        setColorState(DEFAULT_STAMP_COLOR);
        try {
            localStorage.removeItem(docStorageKey(docKey));
            localStorage.setItem(COLOR_STORAGE_KEY, DEFAULT_STAMP_COLOR);
        } catch {
            // Ignore storage errors.
        }
    }, [defaultPosition, docKey]);

    return (
        <StampContext.Provider value={{ position, setPosition, color, setColor, visible, setVisible, reset, tintedSrc }}>
            {children}
        </StampContext.Provider>
    );
}

export function useDocumentStamp() {
    return useContext(StampContext);
}

/** Screen-only controls to toggle, recolor, and reset the company stamp. */
export function StampControls({ className }: { className?: string }) {
    const ctx = useDocumentStamp();
    if (!ctx) return null;

    const { color, setColor, visible, setVisible, reset } = ctx;

    return (
        <div
            className={cx(
                "no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-secondary bg-primary px-3.5 py-2.5 text-sm shadow-xs",
                className,
            )}
        >
            <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-semibold text-primary">ختم الشركة:</span>

                <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    className={cx(
                        "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                        visible
                            ? "border-brand bg-brand-primary_alt text-brand-secondary"
                            : "border-secondary bg-secondary text-tertiary hover:text-primary",
                    )}
                >
                    {visible ? "ظاهر" : "مخفي"}
                </button>

                <div className="flex items-center gap-1.5" role="group" aria-label="لون الختم">
                    {STAMP_COLOR_PRESETS.map((preset) => {
                        const active = color.toLowerCase() === preset.value.toLowerCase();
                        return (
                            <button
                                key={preset.value}
                                type="button"
                                title={preset.label}
                                aria-label={preset.label}
                                onClick={() => setColor(preset.value)}
                                className={cx(
                                    "size-5 rounded-full border transition-transform hover:scale-110",
                                    active ? "ring-2 ring-brand ring-offset-2" : "border-black/15",
                                )}
                                style={{ backgroundColor: preset.value }}
                            />
                        );
                    })}
                    <label
                        title="اختيار لون مخصص"
                        className="relative flex cursor-pointer items-center gap-1 rounded-lg border border-secondary bg-secondary px-2 py-1 text-xs font-medium text-secondary hover:text-primary"
                    >
                        <span className="size-3.5 rounded-full border border-black/15" style={{ backgroundColor: color }} />
                        <span>لون مخصص</span>
                        <input
                            type="color"
                            aria-label="اختيار لون مخصص للختم"
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                            className="sr-only"
                        />
                    </label>
                </div>
            </div>

            <div className="flex items-center gap-2">
                <span className="hidden text-xs text-tertiary sm:inline">اسحب الختم لتحريكه</span>
                <button
                    type="button"
                    onClick={reset}
                    className="rounded-lg border border-secondary px-2.5 py-1 text-xs font-medium text-secondary transition-colors hover:bg-secondary hover:text-primary"
                >
                    إعادة ضبط
                </button>
            </div>
        </div>
    );
}

/**
 * Draggable company stamp placed inside a `relative` document `<article>`.
 * Uses percentage coordinates relative to its parent element so screen, WhatsApp JPEG, and A5/A4 print match.
 */
export function StampOverlay({ sizeClass = "w-24 sm:w-28" }: { sizeClass?: string }) {
    const ctx = useDocumentStamp();
    const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number; rect: DOMRect } | null>(null);
    const [dragging, setDragging] = useState(false);

    if (!ctx || !ctx.visible) return null;

    const { position, setPosition, tintedSrc } = ctx;

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        const parent = e.currentTarget.parentElement;
        if (!parent) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = parent.getBoundingClientRect();
        const centerX = rect.left + (position.x / 100) * rect.width;
        const centerY = rect.top + (position.y / 100) * rect.height;
        dragRef.current = {
            pointerId: e.pointerId,
            offsetX: e.clientX - centerX,
            offsetY: e.clientY - centerY,
            rect,
        };
        setDragging(true);
    };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        const rawX = ((e.clientX - drag.offsetX - drag.rect.left) / drag.rect.width) * 100;
        const rawY = ((e.clientY - drag.offsetY - drag.rect.top) / drag.rect.height) * 100;
        setPosition({
            x: Math.round(Math.min(94, Math.max(6, rawX)) * 10) / 10,
            y: Math.round(Math.min(94, Math.max(6, rawY)) * 10) / 10,
        });
    };

    const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (dragRef.current?.pointerId === e.pointerId) {
            dragRef.current = null;
            setDragging(false);
        }
    };

    return (
        <div
            role="img"
            aria-label="ختم الشركة"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            style={{
                left: `${position.x}%`,
                top: `${position.y}%`,
                transform: "translate(-50%, -50%)",
            }}
            className={cx(
                "absolute z-20 touch-none select-none rounded-full p-1 transition-shadow print:ring-0",
                sizeClass,
                dragging
                    ? "cursor-grabbing ring-2 ring-brand/60 ring-dashed"
                    : "cursor-grab hover:ring-2 hover:ring-brand/40 hover:ring-dashed",
            )}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tintedSrc} alt="ختم الشركة" draggable={false} className="pointer-events-none block aspect-square w-full object-contain opacity-90 mix-blend-multiply" />
        </div>
    );
}
