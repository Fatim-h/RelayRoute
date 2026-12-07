import type { NodeView } from '../../shared/api';
import { useAppTheme } from '../game';

interface TransitMapProps {
  layoutId: number;
  nodes: NodeView[];
  frontier: number;
  selectedNodeIndex: number | null;
  onSelectNode: (nodeIndex: number) => void;
}

const LAYOUT_POINTS: Record<number, [number, number][]> = {
  1: [
    [54, 214],
    [112, 168],
    [172, 118],
    [234, 164],
    [304, 88],
  ],
  2: [
    [52, 82],
    [114, 134],
    [176, 188],
    [238, 132],
    [304, 204],
  ],
  3: [
    [52, 174],
    [114, 114],
    [176, 174],
    [238, 114],
    [304, 148],
  ],
  4: [
    [58, 206],
    [118, 152],
    [178, 96],
    [240, 156],
    [304, 92],
  ],
  5: [
    [54, 92],
    [114, 152],
    [178, 112],
    [240, 172],
    [304, 208],
  ],
  6: [
    [54, 196],
    [114, 136],
    [174, 188],
    [236, 128],
    [304, 76],
  ],
};

const DAILY_MAP_STYLES: Record<
  number,
  {
    lineLabel: string;
    gridOpacity: string;
    accentDash?: string;
  }
> = {
  1: { lineLabel: 'RELAY LINE', gridOpacity: '0.16' },
  2: { lineLabel: 'HARBOR LINE', gridOpacity: '0.12', accentDash: '6 4' },
  3: { lineLabel: 'SWITCH LINE', gridOpacity: '0.2' },
  4: { lineLabel: 'EXPRESS LINE', gridOpacity: '0.14' },
  5: { lineLabel: 'LOOP LINE', gridOpacity: '0.18', accentDash: '4 4' },
  6: { lineLabel: 'NIGHT LINE', gridOpacity: '0.22' },
};

function getCompactCalloutLabel(name: string, index: number): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return `Stop ${index}`;
  const first = words[0]!;
  return first.length > 10 ? `${first.slice(0, 9)}…` : first;
}

export function TransitMap({
  layoutId,
  nodes,
  frontier,
  selectedNodeIndex,
  onSelectNode,
}: TransitMapProps) {
  const { theme, colorMode, palette } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';
  const mapStyle = DAILY_MAP_STYLES[layoutId] ?? DAILY_MAP_STYLES[1]!;

  const pts = LAYOUT_POINTS[layoutId] ?? LAYOUT_POINTS[1]!;
  const p0 = pts[0] ?? [54, 214];
  const p2 = pts[2] ?? [172, 118];
  const p3 = pts[3] ?? [234, 164];
  const p4 = pts[4] ?? [304, 88];

  const litCount = nodes.filter((n) => n.lit).length;
  const frontierNode = nodes.find((n) => n.index === frontier) ?? nodes[0];
  const selectedNode =
    nodes.find((n) => n.index === selectedNodeIndex) ?? frontierNode;

  const calloutIndices = Array.from(
    new Set([
      0,
      Math.min(nodes.length - 1, Math.max(1, frontier - 1)),
      nodes.length - 1,
    ])
  );

  const glowFilterId = `pixel-schematic-${theme}-${colorMode}`;

  return (
    <section
      className="pixel-frame w-full max-w-full overflow-hidden p-3 transition-colors sm:p-4 xl:p-5"
      style={{
        backgroundColor: palette.cardBg,
        color: palette.text,
        borderColor: outlineInk,
      }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-block h-3 w-3 shrink-0 border-2"
            style={{
              backgroundColor: palette.lineLit,
              borderColor: outlineInk,
            }}
          />
          <span
            className="truncate text-xs font-bold uppercase tracking-wider"
            style={{ color: palette.muted }}
          >
            Route Schematic • {litCount}/{nodes.length} Lit
          </span>
        </div>

        <span
          className="border-2 px-2.5 py-1 text-[11px] font-bold uppercase"
          style={{
            backgroundColor: palette.badgeBg,
            color: palette.accent,
            borderColor: outlineInk,
          }}
        >
          Frontier #{frontier}
        </span>
      </div>

      <div
        className="w-full overflow-hidden border-3 p-1.5 sm:p-2.5"
        style={{
          borderColor: outlineInk,
          background: isLight
            ? 'linear-gradient(180deg, #93a5f5 0%, #c7b8f5 46%, #fbcfe8 78%, #fde68a 100%)'
            : 'linear-gradient(180deg, #2d3678 0%, #4d478f 46%, #8f5c8d 78%, #c98665 100%)',
        }}
      >
        <svg
          viewBox="0 0 360 268"
          className="block aspect-[4/3] max-h-[270px] w-full max-w-full select-none overflow-hidden sm:max-h-[340px] lg:max-h-[400px]"
          role="img"
          aria-label="Pixel twilight subway street schematic map"
        >
          <defs>
            <filter
              id={glowFilterId}
              x="-25%"
              y="-25%"
              width="150%"
              height="150%"
            >
              <feGaussianBlur stdDeviation="2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <pattern
              id={`pixel-grid-${theme}-${colorMode}`}
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke={outlineInk}
                strokeWidth="0.75"
                opacity={mapStyle.gridOpacity}
              />
            </pattern>
          </defs>

          <rect
            x="0"
            y="0"
            width="360"
            height="268"
            fill={`url(#pixel-grid-${theme}-${colorMode})`}
          />
          <rect x="24" y="18" width="4" height="4" fill="#fef08a" opacity="0.85" />
          <rect x="112" y="14" width="3" height="3" fill="#ffffff" opacity="0.75" />
          <rect x="268" y="16" width="4" height="4" fill="#fef08a" opacity="0.85" />
          <rect x="334" y="34" width="3" height="3" fill="#f9a8d4" opacity="0.85" />

          <g
            stroke={palette.lineDim}
            strokeWidth="2"
            strokeLinecap="square"
            opacity={isLight ? '0.65' : '0.42'}
          >
            <line x1="16" y1="78" x2="184" y2="246" />
            <line x1="66" y1="28" x2="254" y2="216" />
            <line x1="138" y1="18" x2="326" y2="206" />
            <line x1="214" y1="18" x2="346" y2="150" />

            <line x1="18" y1="196" x2="178" y2="36" />
            <line x1="48" y1="246" x2="248" y2="46" />
            <line x1="124" y1="248" x2="318" y2="54" />
            <line x1="204" y1="248" x2="344" y2="108" />
          </g>

          <line
            x1={p0[0] - 18}
            y1={p0[1] + 18}
            x2={p4[0] - 14}
            y2={p4[1] - 28}
            stroke={palette.lineLit}
            strokeWidth="12"
            strokeLinecap="square"
            opacity={isLight ? '0.28' : '0.22'}
          />

          <line
            x1={p3[0] + 34}
            y1="244"
            x2={p3[0] + 34}
            y2="46"
            stroke={palette.accent}
            strokeWidth="8"
            strokeLinecap="square"
            opacity={isLight ? '0.28' : '0.22'}
          />

          <text
            x="92"
            y="148"
            transform="rotate(-45 92 148)"
            fontSize="7.5"
            fontWeight="700"
            letterSpacing="1.2"
            fill={palette.text}
            opacity="0.88"
            fontFamily="'Silkscreen', monospace"
          >
            {mapStyle.lineLabel}
          </text>
          <text
            x="64"
            y="214"
            transform="rotate(45 64 214)"
            fontSize="7"
            fontWeight="700"
            letterSpacing="1"
            fill={palette.text}
            opacity="0.78"
            fontFamily="'Silkscreen', monospace"
          >
            TRANSIT ST.
          </text>

          {pts.slice(0, -1).map((start, idx) => {
            const end = pts[idx + 1]!;
            const segmentLit = Boolean(nodes[idx]?.lit && nodes[idx + 1]?.lit);
            const segmentActive = Boolean(
              nodes[idx]?.lit && idx + 1 === frontier - 1
            );
            const activeColor = segmentLit
              ? palette.lineLit
              : segmentActive
                ? palette.accent
                : palette.lineDim;

            return (
              <g key={`seg-${idx}`}>
                <line
                  x1={start[0]}
                  y1={start[1]}
                  x2={end[0]}
                  y2={end[1]}
                  stroke={outlineInk}
                  strokeWidth={segmentLit || segmentActive ? 8.5 : 7}
                  strokeLinecap="square"
                />
                <line
                  x1={start[0]}
                  y1={start[1]}
                  x2={end[0]}
                  y2={end[1]}
                  stroke={activeColor}
                  strokeWidth={segmentLit || segmentActive ? 5 : 4}
                  strokeLinecap="square"
                  strokeDasharray={
                    segmentLit || segmentActive ? mapStyle.accentDash : undefined
                  }
                  filter={
                    segmentLit && !isLight ? `url(#${glowFilterId})` : undefined
                  }
                />
              </g>
            );
          })}

          <g fill={palette.text}>
            <rect
              x={p2[0] - 21}
              y={p2[1] + 5}
              width="7"
              height="7"
              fill={palette.accent}
              stroke={outlineInk}
              strokeWidth="1.5"
            />
            <text
              x={p2[0] - 25}
              y={p2[1] + 11.5}
              textAnchor="end"
              fontSize="7"
              fontWeight="700"
              fill={palette.text}
              fontFamily="'Silkscreen', monospace"
            >
              E1
            </text>
            <rect
              x={p3[0] + 14}
              y={p3[1] + 6}
              width="7"
              height="7"
              fill={palette.accent}
              stroke={outlineInk}
              strokeWidth="1.5"
            />
            <text
              x={p3[0] + 25}
              y={p3[1] + 12.5}
              textAnchor="start"
              fontSize="7"
              fontWeight="700"
              fill={palette.text}
              fontFamily="'Silkscreen', monospace"
            >
              E2
            </text>
          </g>

          <g
            transform={`translate(${p2[0] - 28}, ${p2[1] + 42})`}
            pointerEvents="none"
          >
            <path
              d="M -9 -12 H 9 V -4 H 5 V 3 H 2 V 10 H -2 V 3 H -5 V -4 H -9 Z"
              fill={palette.lineLit}
              stroke={outlineInk}
              strokeWidth="2"
            />
            <rect x="-3" y="-9" width="6" height="5" fill={palette.bg} />
          </g>

          <g
            transform={`translate(${p2[0] - 32}, ${p2[1] + 74})`}
            pointerEvents="none"
          >
            <rect x="-16" y="-16" width="34" height="34" fill={outlineInk} />
            <rect
              x="-18"
              y="-18"
              width="34"
              height="34"
              fill={palette.cardBg}
              stroke={palette.lineLit}
              strokeWidth="3"
            />
            <text
              textAnchor="middle"
              x="-1"
              y="1"
              fontSize="8.5"
              fontWeight="700"
              fill={palette.text}
              fontFamily="'Press Start 2P', monospace"
            >
              R{frontier}
            </text>
            <line
              x1="-10"
              y1="6"
              x2="8"
              y2="6"
              stroke={palette.accent}
              strokeWidth="2"
            />
          </g>

          {nodes.map((node, idx) => {
            const [rawX, rawY] = pts[idx] ?? [54 + idx * 58, 134];
            const x = Math.min(326, Math.max(34, rawX));
            const y = Math.min(234, Math.max(34, rawY));
            const isFrontier = node.index === frontier && !node.lit;
            const isSelected = selectedNodeIndex === node.index;
            const badgeFill = node.lit
              ? '#ffffff'
              : isFrontier
                ? palette.accent
                : palette.cardBg;
            const iconColor = node.lit
              ? palette.lineLit
              : isFrontier
                ? outlineInk
                : palette.text;

            const showCallout = calloutIndices.includes(idx);
            const placeBubbleLeft = x > 210;
            const bubbleW = 70;
            const bubbleH = 24;
            const bubbleX = placeBubbleLeft ? x - bubbleW - 18 : x + 18;
            const bubbleY = Math.min(228, Math.max(12, y - bubbleH / 2));
            const labelText = getCompactCalloutLabel(node.name, node.index);

            return (
              <g key={node.index}>
                <g
                  transform={`translate(${x}, ${y})`}
                  className="cursor-pointer"
                  onClick={() => onSelectNode(node.index)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Station ${node.index}: ${node.name}, ${
                    node.lit ? 'lit' : isFrontier ? 'active frontier' : 'upcoming'
                  }, ${node.solves} of ${node.required} solves`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNode(node.index);
                    }
                  }}
                >
                  {isSelected && (
                    <rect
                      x={-16}
                      y={-16}
                      width={32}
                      height={32}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      strokeDasharray="4 2"
                    />
                  )}

                  <rect
                    x={-10}
                    y={-10}
                    width={24}
                    height={24}
                    fill={outlineInk}
                  />

                  <rect
                    x={-12}
                    y={-12}
                    width={24}
                    height={24}
                    fill={badgeFill}
                    stroke={outlineInk}
                    strokeWidth="2.5"
                    filter={
                      (node.lit || isFrontier) && !isLight
                        ? `url(#${glowFilterId})`
                        : undefined
                    }
                  />

                  <rect
                    x={-5.5}
                    y={-7.5}
                    width={11}
                    height={9.5}
                    fill="none"
                    stroke={iconColor}
                    strokeWidth="1.6"
                  />
                  <line
                    x1="-3.5"
                    y1="-3.5"
                    x2="3.5"
                    y2="-3.5"
                    stroke={iconColor}
                    strokeWidth="1.5"
                  />
                  <rect x="-4" y="-1.5" width="2" height="2" fill={iconColor} />
                  <rect x="2" y="-1.5" width="2" height="2" fill={iconColor} />
                  <line
                    x1="-4"
                    y1="4.5"
                    x2="-6.5"
                    y2="7.5"
                    stroke={iconColor}
                    strokeWidth="1.6"
                    strokeLinecap="square"
                  />
                  <line
                    x1="4"
                    y1="4.5"
                    x2="6.5"
                    y2="7.5"
                    stroke={iconColor}
                    strokeWidth="1.6"
                    strokeLinecap="square"
                  />

                  <rect
                    x="4"
                    y="-15"
                    width="12"
                    height="12"
                    fill={node.lit ? '#ffffff' : palette.bg}
                    stroke={outlineInk}
                    strokeWidth="1.8"
                  />
                  <text
                    x="10"
                    y="-8.5"
                    textAnchor="middle"
                    dy="0.35em"
                    fontSize="6.5"
                    fontWeight="700"
                    fill={node.lit ? palette.lineLit : palette.text}
                    fontFamily="'Silkscreen', monospace"
                  >
                    {node.index}
                  </text>
                </g>

                {showCallout && (
                  <g
                    className="cursor-pointer"
                    onClick={() => onSelectNode(node.index)}
                  >
                    <rect
                      x={bubbleX + 2}
                      y={bubbleY + 2}
                      width={bubbleW}
                      height={bubbleH}
                      fill={outlineInk}
                    />
                    <rect
                      x={bubbleX}
                      y={bubbleY}
                      width={bubbleW}
                      height={bubbleH}
                      fill={palette.cardBg}
                      stroke={outlineInk}
                      strokeWidth="2"
                    />
                    {placeBubbleLeft ? (
                      <polygon
                        points={`${bubbleX + bubbleW},${bubbleY + 8} ${bubbleX + bubbleW + 6},${bubbleY + 12} ${bubbleX + bubbleW},${bubbleY + 16}`}
                        fill={palette.cardBg}
                        stroke={outlineInk}
                        strokeWidth="1.75"
                      />
                    ) : (
                      <polygon
                        points={`${bubbleX},${bubbleY + 8} ${bubbleX - 6},${bubbleY + 12} ${bubbleX},${bubbleY + 16}`}
                        fill={palette.cardBg}
                        stroke={outlineInk}
                        strokeWidth="1.75"
                      />
                    )}
                    <text
                      x={bubbleX + bubbleW / 2}
                      y={bubbleY + 10.5}
                      textAnchor="middle"
                      fontSize="6.8"
                      fontWeight="700"
                      fill={palette.lineLit}
                      fontFamily="'Silkscreen', monospace"
                    >
                      #{node.index} {labelText}
                    </text>
                    <text
                      x={bubbleX + bubbleW / 2}
                      y={bubbleY + 19.5}
                      textAnchor="middle"
                      fontSize="6"
                      fontWeight="700"
                      fill={palette.muted}
                      fontFamily="'Silkscreen', monospace"
                    >
                      {node.lit
                        ? 'LIT'
                        : isFrontier
                          ? 'FRONTIER'
                          : `${node.solves}/${node.required}`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {selectedNode && (
        <div
          className="pixel-frame mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: outlineInk,
          }}
        >
          <div className="min-w-0">
            <span className="font-bold uppercase" style={{ color: palette.accent }}>
              Stop {selectedNode.index}:
            </span>{' '}
            <span className="font-bold">{selectedNode.name}</span>
          </div>
          <span
            className="shrink-0 border-2 px-2.5 py-0.5 text-[10px] font-bold uppercase"
            style={{
              backgroundColor: selectedNode.lit
                ? '#ffffff'
                : selectedNode.index === frontier
                  ? palette.accent
                  : palette.badgeBg,
              borderColor: outlineInk,
              color: selectedNode.lit
                ? palette.lineLit
                : selectedNode.index === frontier
                  ? outlineInk
                  : palette.text,
            }}
          >
            {selectedNode.lit
              ? 'LIT'
              : `${selectedNode.solves}/${selectedNode.required} SOLVES`}
          </span>
        </div>
      )}

      <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs min-[420px]:grid-cols-2 md:grid-cols-5">
        {nodes.map((node) => {
          const isFrontier = node.index === frontier && !node.lit;
          return (
            <button
              key={node.index}
              type="button"
              onClick={() => onSelectNode(node.index)}
              className="pixel-btn flex min-h-[44px] min-w-0 cursor-pointer items-center justify-between px-2.5 py-1.5 text-left"
              style={{
                backgroundColor: palette.badgeBg,
                borderColor:
                  selectedNodeIndex === node.index
                    ? palette.lineLit
                    : outlineInk,
              }}
            >
              <div className="min-w-0 flex-1 pr-1.5">
                <div className="truncate font-bold">
                  {node.index}. {node.name}
                </div>
                <div
                  className="truncate text-[10px]"
                  style={{ color: palette.muted }}
                >
                  {node.lit
                    ? 'Lit'
                    : isFrontier
                      ? `Frontier • ${node.solves}/${node.required}`
                      : `Queued • ${node.solves}/${node.required}`}
                </div>
              </div>
              <span
                className="shrink-0 border-2 px-2 py-0.5 text-[10px] font-bold uppercase"
                style={{
                  backgroundColor: node.lit
                    ? '#ffffff'
                    : isFrontier
                      ? palette.accent
                      : palette.lineDim,
                  borderColor: outlineInk,
                  color: node.lit
                    ? palette.lineLit
                    : isFrontier
                      ? outlineInk
                      : palette.text,
                }}
              >
                {node.lit ? 'DONE' : `${node.solves}/${node.required}`}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}