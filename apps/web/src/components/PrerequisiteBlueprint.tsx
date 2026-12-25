import { useMemo, useRef, useState } from 'react';
import { Maximize2, Network, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  compareTermRef,
  type Curriculum,
  type PlanEntry,
  type TermResult,
} from '@ctu-planner/schema';

interface PrerequisiteBlueprintProps {
  plan: PlanEntry[];
  terms: TermResult[];
  curriculum?: Curriculum;
}

type NodeStatus = 'passed' | 'in-progress' | 'ready' | 'blocked';

interface BlueprintNode {
  code: string;
  name: string;
  credits: number;
  termLabel: string;
  colIndex: number;
  rowIndex: number;
  x: number;
  y: number;
  status: NodeStatus;
  prerequisites: string[];
  corequisites: string[];
}

interface BlueprintEdge {
  id: string;
  from: string;
  to: string;
  kind: 'prereq' | 'coreq';
}

const NODE_W = 186;
const NODE_H = 68;
const COL_GAP = 74;
const ROW_GAP = 18;
const PAD_X = 28;
const PAD_Y = 48;

/**
 * [A1] Interactive Prerequisite Blueprint (inspired by 21st.dev Top Today #51 Interactive Workflow Blueprint)
 * Renders an interactive node-and-Bezier-wire DAG of courses with upstream prerequisite & downstream
 * dependent chain highlighting, zoom/pan, Fit-all, and major-chain filter.
 */
export function PrerequisiteBlueprint({
  plan,
  terms,
  curriculum,
}: PrerequisiteBlueprintProps) {
  const [filterMode, setFilterMode] = useState<'linked' | 'major' | 'all'>('linked');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  const focusCode = hoveredCode ?? selectedCode;

  const { nodes, edges, canvasWidth, canvasHeight, columnHeaders, linkedCount } = useMemo(() => {
    const passedSet = new Set<string>();
    const activeSet = new Set<string>();
    const termOfCourse = new Map<string, { academicYear: number; term: 1 | 2 | 3 }>();

    for (const t of [...terms].sort(compareTermRef)) {
      for (const e of t.enrollments) {
        if (e.credits <= 0) continue;
        termOfCourse.set(e.courseCode, { academicYear: t.academicYear, term: t.term });
        if (e.specialGrade === 'M' || (e.letter && e.letter !== 'F')) {
          passedSet.add(e.courseCode);
          activeSet.delete(e.courseCode);
        } else if (!e.letter && e.specialGrade !== 'W') {
          activeSet.add(e.courseCode);
        }
      }
    }

    for (const p of plan) {
      if (!termOfCourse.has(p.courseCode)) {
        termOfCourse.set(p.courseCode, { academicYear: p.academicYear, term: p.term });
      }
    }

    const currMap = new Map<
      string,
      { name: string; credits: number; prerequisites: string[]; corequisites: string[] }
    >();
    for (const c of curriculum?.courses ?? []) {
      currMap.set(c.code, {
        name: c.name,
        credits: c.credits,
        prerequisites: c.prerequisites ?? [],
        corequisites: c.corequisites ?? [],
      });
    }
    for (const p of plan) {
      if (!currMap.has(p.courseCode)) {
        currMap.set(p.courseCode, {
          name: p.courseName,
          credits: p.credits,
          prerequisites: [],
          corequisites: [],
        });
      }
    }
    for (const t of terms) {
      for (const e of t.enrollments) {
        if (e.credits > 0 && !currMap.has(e.courseCode)) {
          currMap.set(e.courseCode, {
            name: e.courseName,
            credits: e.credits,
            prerequisites: [],
            corequisites: [],
          });
        }
      }
    }

    // Determine which courses participate in at least one prerequisite/corequisite link
    const connectedCodes = new Set<string>();
    for (const [code, meta] of currMap.entries()) {
      if (meta.prerequisites.length > 0 || meta.corequisites.length > 0) {
        connectedCodes.add(code);
        meta.prerequisites.forEach((p) => connectedCodes.add(p));
        meta.corequisites.forEach((c) => connectedCodes.add(c));
      }
    }

    const candidateCodes = [...currMap.keys()].filter((code) => {
      if (filterMode === 'linked') {
        return connectedCodes.size > 0 ? connectedCodes.has(code) : code.startsWith('CT');
      }
      if (filterMode === 'major') {
        return code.startsWith('CT');
      }
      return true;
    });

    // Group by semester column
    const colMap = new Map<string, { ref: { academicYear: number; term: 1 | 2 | 3 }; codes: string[] }>();
    for (const code of candidateCodes) {
      const ref = termOfCourse.get(code) ?? { academicYear: 2027, term: 1 };
      const key = `${ref.academicYear}-T${ref.term}`;
      if (!colMap.has(key)) colMap.set(key, { ref, codes: [] });
      colMap.get(key)!.codes.push(code);
    }

    const sortedCols = [...colMap.values()].sort((a, b) => compareTermRef(a.ref, b.ref));
    const nodeList: BlueprintNode[] = [];
    const nodeByCode = new Map<string, BlueprintNode>();
    const headers: Array<{ label: string; x: number }> = [];
    let maxRows = 1;

    sortedCols.forEach((col, colIdx) => {
      col.codes.sort((a, b) => a.localeCompare(b));
      maxRows = Math.max(maxRows, col.codes.length);
      const colX = PAD_X + colIdx * (NODE_W + COL_GAP);
      headers.push({
        label: `HK${col.ref.term} ${String(col.ref.academicYear).slice(2)}–${String(col.ref.academicYear + 1).slice(2)}`,
        x: colX,
      });

      col.codes.forEach((code, rowIdx) => {
        const meta = currMap.get(code)!;
        let status: NodeStatus = 'ready';
        if (passedSet.has(code)) {
          status = 'passed';
        } else if (activeSet.has(code)) {
          status = 'in-progress';
        } else {
          const missingPrereq = meta.prerequisites.some(
            (pr) => !passedSet.has(pr) && !activeSet.has(pr)
          );
          status = missingPrereq ? 'blocked' : 'ready';
        }

        const node: BlueprintNode = {
          code,
          name: meta.name,
          credits: meta.credits,
          termLabel: `HK${col.ref.term} ${col.ref.academicYear}–${col.ref.academicYear + 1}`,
          colIndex: colIdx,
          rowIndex: rowIdx,
          x: colX,
          y: PAD_Y + rowIdx * (NODE_H + ROW_GAP),
          status,
          prerequisites: meta.prerequisites,
          corequisites: meta.corequisites,
        };
        nodeList.push(node);
        nodeByCode.set(code, node);
      });
    });

    const edgeList: BlueprintEdge[] = [];
    for (const node of nodeList) {
      for (const pre of node.prerequisites) {
        if (nodeByCode.has(pre)) {
          edgeList.push({ id: `pre:${pre}->${node.code}`, from: pre, to: node.code, kind: 'prereq' });
        }
      }
      for (const co of node.corequisites) {
        if (nodeByCode.has(co)) {
          edgeList.push({ id: `co:${co}->${node.code}`, from: co, to: node.code, kind: 'coreq' });
        }
      }
    }

    const width = Math.max(780, PAD_X * 2 + sortedCols.length * NODE_W + Math.max(0, sortedCols.length - 1) * COL_GAP);
    const height = Math.max(360, PAD_Y + maxRows * NODE_H + Math.max(0, maxRows - 1) * ROW_GAP + 32);

    return {
      nodes: nodeList,
      edges: edgeList,
      canvasWidth: width,
      canvasHeight: height,
      columnHeaders: headers,
      linkedCount: connectedCodes.size,
    };
  }, [plan, terms, curriculum, filterMode]);

  // Compute full transitive upstream (prerequisites) and downstream (dependents) sets for focusCode
  const { upstreamSet, downstreamSet } = useMemo(() => {
    const up = new Set<string>();
    const down = new Set<string>();
    if (!focusCode) return { upstreamSet: up, downstreamSet: down };

    const qUp = [focusCode];
    while (qUp.length > 0) {
      const cur = qUp.shift()!;
      for (const e of edges) {
        if (e.to === cur && !up.has(e.from)) {
          up.add(e.from);
          qUp.push(e.from);
        }
      }
    }

    const qDown = [focusCode];
    while (qDown.length > 0) {
      const cur = qDown.shift()!;
      for (const e of edges) {
        if (e.from === cur && !down.has(e.to)) {
          down.add(e.to);
          qDown.push(e.to);
        }
      }
    }

    return { upstreamSet: up, downstreamSet: down };
  }, [focusCode, edges]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.code, n])), [nodes]);
  const focusedNode = focusCode ? nodeMap.get(focusCode) ?? null : null;

  const statusStyles: Record<
    NodeStatus,
    { bg: string; border: string; badgeBg: string; badgeFg: string; label: string }
  > = {
    passed: {
      bg: 'var(--bg-card)',
      border: 'var(--positive)',
      badgeBg: 'var(--positive-soft)',
      badgeFg: 'var(--positive)',
      label: 'Đã đạt',
    },
    'in-progress': {
      bg: 'var(--bg-card)',
      border: 'var(--warning)',
      badgeBg: 'var(--warning-soft)',
      badgeFg: 'var(--warning)',
      label: 'Đang học',
    },
    ready: {
      bg: 'var(--bg-card)',
      border: 'var(--accent)',
      badgeBg: 'var(--accent-soft)',
      badgeFg: 'var(--accent)',
      label: 'Đủ ĐK học',
    },
    blocked: {
      bg: 'var(--bg-card-subtle)',
      border: 'var(--hairline-strong)',
      badgeBg: 'var(--bg-raised)',
      badgeFg: 'var(--text-muted)',
      label: 'Chờ môn trước',
    },
  };

  return (
    <section
      className="overflow-hidden rounded-[18px] border"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--hairline)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Top Blueprint Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--text-primary)]">
            <Network className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.85} />
            Sơ đồ mạch học phần tiên quyết
          </span>

          <div
            className="inline-flex items-center rounded-[9px] border p-0.5 text-[12px]"
            style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
          >
            {(
              [
                { id: 'linked', label: `Chuỗi có tiên quyết (${linkedCount || nodes.length})` },
                { id: 'major', label: 'Chuyên ngành CT*' },
                { id: 'all', label: 'Toàn bộ KHHT' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFilterMode(opt.id);
                  setPan({ x: 0, y: 0 });
                }}
                className="rounded-[7px] px-2.5 py-1 font-semibold transition-colors"
                style={
                  filterMode === opt.id
                    ? { backgroundColor: 'var(--bg-card)', color: 'var(--accent)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Legend */}
          <div className="hidden items-center gap-3 pr-2 text-[11.5px] text-[var(--text-secondary)] xl:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--positive)' }} />
              Đã đạt
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
              Đủ điều kiện
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--warning)' }} />
              Đang học / Bị chặn sau
            </span>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Math.round((z - 0.12) * 100) / 100))}
              aria-label="Thu nhỏ sơ đồ"
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
            <span className="font-mono-num min-w-[44px] text-center text-[11.5px] font-semibold text-[var(--text-secondary)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.35, Math.round((z + 0.12) * 100) / 100))}
              aria-label="Phóng to sơ đồ"
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setSelectedCode(null);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-[8px] border px-2.5 text-[11.5px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--hairline)' }}
            >
              <Maximize2 className="h-3 w-3" strokeWidth={1.8} />
              Khớp khung
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Pan/Zoom Blueprint Stage */}
      <div
        data-lenis-prevent
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('[data-bp-node]')) return;
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            baseX: pan.x,
            baseY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPan({
            x: dragRef.current.baseX + (e.clientX - dragRef.current.startX),
            y: dragRef.current.baseY + (e.clientY - dragRef.current.startY),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
        className="relative h-[490px] w-full cursor-grab overflow-auto active:cursor-grabbing"
        style={{
          backgroundColor: 'var(--bg-page)',
          backgroundImage:
            'radial-gradient(circle, var(--hairline-strong) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      >
        <div
          style={{
            width: canvasWidth,
            height: canvasHeight,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="relative select-none"
        >
          {/* Semester Column Headers */}
          {columnHeaders.map((col) => (
            <div
              key={col.label}
              style={{ left: col.x, top: 12, width: NODE_W }}
              className="font-mono-num absolute rounded-[8px] border px-2.5 py-1 text-center text-[11px] font-bold"
            >
              <span style={{ color: 'var(--text-secondary)' }}>{col.label}</span>
            </div>
          ))}

          {/* Bezier Prerequisite & Corequisite Wires */}
          <svg
            width={canvasWidth}
            height={canvasHeight}
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            {edges.map((edge) => {
              const fromNode = nodeMap.get(edge.from);
              const toNode = nodeMap.get(edge.to);
              if (!fromNode || !toNode) return null;

              const x1 = fromNode.x + NODE_W;
              const y1 = fromNode.y + NODE_H / 2;
              const x2 = toNode.x;
              const y2 = toNode.y + NODE_H / 2;
              const dx = Math.max(36, Math.abs(x2 - x1) * 0.48);
              const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

              const isUpstreamEdge =
                Boolean(focusCode) &&
                (edge.to === focusCode || upstreamSet.has(edge.to)) &&
                upstreamSet.has(edge.from);
              const isDownstreamEdge =
                Boolean(focusCode) &&
                (edge.from === focusCode || downstreamSet.has(edge.from)) &&
                downstreamSet.has(edge.to);
              const isHighlighted = isUpstreamEdge || isDownstreamEdge;
              const dimmed = Boolean(focusCode) && !isHighlighted;

              const strokeColor = isUpstreamEdge
                ? 'var(--accent)'
                : isDownstreamEdge
                ? 'var(--warning)'
                : fromNode.status === 'passed'
                ? 'var(--positive)'
                : 'var(--hairline-strong)';

              return (
                <g key={edge.id} style={{ opacity: dimmed ? 0.16 : 1, transition: 'opacity 160ms ease-out' }}>
                  <path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isHighlighted ? 2.5 : 1.5}
                    strokeDasharray={edge.kind === 'coreq' ? '4 4' : undefined}
                  />
                  <circle cx={x2} cy={y2} r={isHighlighted ? 3.6 : 2.6} fill={strokeColor} />
                </g>
              );
            })}
          </svg>

          {/* Course Nodes */}
          {nodes.map((node) => {
            const st = statusStyles[node.status];
            const isFocused = focusCode === node.code;
            const isUp = upstreamSet.has(node.code);
            const isDown = downstreamSet.has(node.code);
            const dimmed = Boolean(focusCode) && !isFocused && !isUp && !isDown;

            let ringBorder = st.border;
            if (isFocused) ringBorder = 'var(--accent)';
            else if (isUp) ringBorder = 'var(--accent)';
            else if (isDown) ringBorder = 'var(--warning)';

            return (
              <button
                key={node.code}
                type="button"
                data-bp-node
                onMouseEnter={() => setHoveredCode(node.code)}
                onMouseLeave={() => setHoveredCode(null)}
                onClick={() => setSelectedCode((cur) => (cur === node.code ? null : node.code))}
                style={{
                  left: node.x,
                  top: node.y,
                  width: NODE_W,
                  height: NODE_H,
                  backgroundColor: st.bg,
                  borderColor: ringBorder,
                  borderLeftWidth: 4,
                  opacity: dimmed ? 0.24 : 1,
                  transform: isFocused ? 'translateY(-1px) scale(1.02)' : 'none',
                  boxShadow: isFocused || isUp || isDown ? 'var(--shadow-md)' : 'var(--shadow-xs)',
                }}
                className="absolute flex flex-col justify-between rounded-[12px] border p-2.5 text-left transition-[opacity,transform,border-color] duration-150"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono-num text-[12px] font-bold text-[var(--text-primary)]">
                    {node.code}
                  </span>
                  <span
                    className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: isDown ? 'var(--warning-soft)' : isUp ? 'var(--accent-soft)' : st.badgeBg,
                      color: isDown ? 'var(--warning)' : isUp ? 'var(--accent)' : st.badgeFg,
                    }}
                  >
                    {isUp ? 'Tiên quyết' : isDown ? 'Mở khóa sau' : `${node.credits} TC`}
                  </span>
                </div>
                <div className="line-clamp-2 text-[11.5px] font-medium leading-tight text-[var(--text-secondary)]">
                  {node.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Inspector Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[12px]"
        style={{ borderColor: 'var(--hairline)', backgroundColor: 'var(--bg-card-subtle)' }}
      >
        {focusedNode ? (
          <div className="flex flex-wrap items-center gap-2 text-[var(--text-primary)]">
            <span className="font-mono-num font-bold text-[var(--accent)]">{focusedNode.code}</span>
            <span className="font-semibold">{focusedNode.name}</span>
            <span className="text-[var(--text-muted)]">•</span>
            <span className="font-mono-num text-[var(--text-secondary)]">
              Cần trước: <strong>{upstreamSet.size}</strong> môn
            </span>
            <span className="text-[var(--text-muted)]">•</span>
            <span className="font-mono-num text-[var(--warning)]">
              Ảnh hưởng phía sau: <strong>{downstreamSet.size}</strong> môn
            </span>
            {selectedCode ? (
              <button
                type="button"
                onClick={() => setSelectedCode(null)}
                className="ml-1 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.8} />
                Bỏ ghim
              </button>
            ) : null}
          </div>
        ) : (
          <span className="text-[var(--text-muted)]">
            Di chuột hoặc bấm vào một học phần để làm sáng toàn bộ chuỗi môn tiên quyết đứng trước và các môn bị khóa phía sau.
          </span>
        )}
        <span className="font-mono-num text-[11.5px] text-[var(--text-muted)]">
          {nodes.length} học phần • {edges.length} liên kết tiên quyết
        </span>
      </div>
    </section>
  );
}
