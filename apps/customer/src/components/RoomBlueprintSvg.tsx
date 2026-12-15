type Props = {
  coverage: "floor" | "walls" | "ceiling";
  lengthM: number;
  widthM: number;
  heightM: number;
  colorHex: string;
};

type Pt = { x: number; y: number };

function isoProject(x: number, y: number, z: number): Pt {
  const cos30 = 0.8660254;
  const sin30 = 0.5;
  return {
    x: (x - y) * cos30,
    y: (x + y) * sin30 - z,
  };
}

function ptsAttr(points: Pt[]) {
  return points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

function hexToRgba(hex: string, alpha: number) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(166, 101, 59, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function RoomBlueprintSvg({ coverage, lengthM, widthM, heightM, colorHex }: Props) {
  const rawL = Number.isFinite(lengthM) && lengthM > 0 ? lengthM : 5;
  const rawW = Number.isFinite(widthM) && widthM > 0 ? widthM : 4;
  const rawH = Number.isFinite(heightM) && heightM > 0 ? heightM : 2.8;

  // Keep extreme aspect ratios legible while reflecting real proportions
  const maxHoriz = Math.max(rawL, rawW, 0.5);
  const L = Math.max(rawL, maxHoriz * 0.15);
  const W = Math.max(rawW, maxHoriz * 0.15);
  const H = Math.min(Math.max(rawH, maxHoriz * 0.12), maxHoriz * 2.2);

  const rawPts = {
    B: isoProject(0, 0, 0),
    FR: isoProject(L, 0, 0),
    FL: isoProject(0, W, 0),
    FF: isoProject(L, W, 0),
    CB: isoProject(0, 0, H),
    CR: isoProject(L, 0, H),
    CL: isoProject(0, W, H),
    CF: isoProject(L, W, H),
  };

  const all = Object.values(rawPts);
  const minX = Math.min(...all.map(p => p.x));
  const maxX = Math.max(...all.map(p => p.x));
  const minY = Math.min(...all.map(p => p.y));
  const maxY = Math.max(...all.map(p => p.y));

  const viewW = 260;
  const viewH = 170;
  const padX = 36;
  const padY = 26;
  const spanX = Math.max(0.01, maxX - minX);
  const spanY = Math.max(0.01, maxY - minY);
  const scale = Math.min((viewW - padX * 2) / spanX, (viewH - padY * 2) / spanY);
  const offsetX = (viewW - spanX * scale) / 2 - minX * scale;
  const offsetY = (viewH - spanY * scale) / 2 - minY * scale;

  const map = (p: Pt): Pt => ({
    x: p.x * scale + offsetX,
    y: p.y * scale + offsetY,
  });

  const B = map(rawPts.B);
  const FR = map(rawPts.FR);
  const FL = map(rawPts.FL);
  const FF = map(rawPts.FF);
  const CB = map(rawPts.CB);
  const CR = map(rawPts.CR);
  const CL = map(rawPts.CL);
  const CF = map(rawPts.CF);

  // Subtle architectural panel lines inside the active surface
  const panelLines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const lineCount = 5;
  for (let i = 1; i < lineCount; i++) {
    const t = i / lineCount;
    if (coverage === "ceiling") {
      panelLines.push({
        x1: CB.x + (CR.x - CB.x) * t,
        y1: CB.y + (CR.y - CB.y) * t,
        x2: CL.x + (CF.x - CL.x) * t,
        y2: CL.y + (CF.y - CL.y) * t,
      });
    } else if (coverage === "floor") {
      panelLines.push({
        x1: B.x + (FR.x - B.x) * t,
        y1: B.y + (FR.y - B.y) * t,
        x2: FL.x + (FF.x - FL.x) * t,
        y2: FL.y + (FF.y - FL.y) * t,
      });
    } else {
      panelLines.push(
        {
          x1: CB.x + (CL.x - CB.x) * t,
          y1: CB.y + (CL.y - CB.y) * t,
          x2: B.x + (FL.x - B.x) * t,
          y2: B.y + (FL.y - B.y) * t,
        },
        {
          x1: CB.x + (CR.x - CB.x) * t,
          y1: CB.y + (CR.y - CB.y) * t,
          x2: B.x + (FR.x - B.x) * t,
          y2: B.y + (FR.y - B.y) * t,
        },
      );
    }
  }

  const lengthLabelPos = { x: (FL.x + FF.x) / 2, y: (FL.y + FF.y) / 2 + 14 };
  const widthLabelPos = { x: (FR.x + FF.x) / 2 + 4, y: (FR.y + FF.y) / 2 + 14 };
  const heightLabelPos = { x: CR.x + 8, y: (CR.y + FR.y) / 2 + 3 };

  const activeFill = hexToRgba(colorHex, 0.72);
  const activeWallSecondary = hexToRgba(colorHex, 0.52);
  const activeStroke = colorHex;
  const mutedFill = "rgba(255, 255, 255, 0.04)";
  const mutedStroke = "rgba(247, 244, 239, 0.34)";

  return (
    <svg viewBox={`0 0 ${viewW} ${viewH}`} width="100%" height="150" fill="none" role="img" aria-label={`3D room preview: ${rawL}m by ${rawW}m by ${rawH}m`}>
      {/* Floor plane */}
      <polygon
        points={ptsAttr([B, FL, FF, FR])}
        fill={coverage === "floor" ? activeFill : mutedFill}
        stroke={coverage === "floor" ? activeStroke : mutedStroke}
        strokeWidth={coverage === "floor" ? 1.8 : 1.1}
      />

      {/* Back-left & back-right walls */}
      <polygon
        points={ptsAttr([CB, CL, FL, B])}
        fill={coverage === "walls" ? activeFill : "rgba(255, 255, 255, 0.03)"}
        stroke={coverage === "walls" ? activeStroke : mutedStroke}
        strokeWidth={coverage === "walls" ? 1.6 : 1.1}
      />
      <polygon
        points={ptsAttr([CB, CR, FR, B])}
        fill={coverage === "walls" ? activeWallSecondary : "rgba(255, 255, 255, 0.02)"}
        stroke={coverage === "walls" ? activeStroke : mutedStroke}
        strokeWidth={coverage === "walls" ? 1.6 : 1.1}
      />

      {/* Front translucent walls when Four Walls coverage is active */}
      {coverage === "walls" && (
        <>
          <polygon
            points={ptsAttr([CL, CF, FF, FL])}
            fill={hexToRgba(colorHex, 0.2)}
            stroke={hexToRgba(colorHex, 0.65)}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <polygon
            points={ptsAttr([CR, CF, FF, FR])}
            fill={hexToRgba(colorHex, 0.14)}
            stroke={hexToRgba(colorHex, 0.65)}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        </>
      )}

      {/* Ceiling plane */}
      <polygon
        points={ptsAttr([CB, CL, CF, CR])}
        fill={coverage === "ceiling" ? activeFill : "rgba(255, 255, 255, 0.03)"}
        stroke={coverage === "ceiling" ? activeStroke : mutedStroke}
        strokeWidth={coverage === "ceiling" ? 1.8 : 1.1}
      />

      {/* Panel / slat guide lines on the active surface */}
      {panelLines.map((line, index) => (
        <line
          key={index}
          x1={line.x1}
          y1={line.y1}
          x2={line.x2}
          y2={line.y2}
          stroke="rgba(255, 255, 255, 0.35)"
          strokeWidth="0.9"
        />
      ))}

      {/* Front vertical corner edge */}
      <line x1={CF.x} y1={CF.y} x2={FF.x} y2={FF.y} stroke={mutedStroke} strokeWidth="1" strokeDasharray="3 3" />

      {/* Live dimension labels */}
      <text x={lengthLabelPos.x} y={lengthLabelPos.y} textAnchor="middle" fill="#e8c7ab" fontSize="9.5" fontFamily="monospace">
        L: {rawL}m
      </text>
      <text x={widthLabelPos.x} y={widthLabelPos.y} textAnchor="start" fill="#e8c7ab" fontSize="9.5" fontFamily="monospace">
        W: {rawW}m
      </text>
      <text x={heightLabelPos.x} y={heightLabelPos.y} textAnchor="start" fill="rgba(247,244,239,0.85)" fontSize="9.5" fontFamily="monospace">
        H: {rawH}m
      </text>
    </svg>
  );
}
