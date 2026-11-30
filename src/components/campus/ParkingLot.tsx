"use client";

import { useMemo } from "react";

const CAR_COLORS = ["#c45c48", "#2f5d8c", "#d9d3c7", "#3a3f45", "#5b8c5a", "#8b6b3d", "#6a4c8c", "#2c2c2c"];

function ParkedCar({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[1.8, 0.5, 4.0]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.88, -0.1]} castShadow>
        <boxGeometry args={[1.6, 0.48, 2.05]} />
        <meshStandardMaterial color="#9ec4de" metalness={0.2} roughness={0.22} transparent opacity={0.82} />
      </mesh>
      {[
        [-0.72, 0.26, 1.15],
        [0.72, 0.26, 1.15],
        [-0.72, 0.26, -1.15],
        [0.72, 0.26, -1.15],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.2, 8]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Main west parking — OSM amenity=parking @ 36.356939, 59.514440 (capacity ~190)
 * + satellite: large asphalt west of Engineering/Architecture, east of Adib,
 * with a campus entrance gate on the east edge into the grounds.
 * Local: ~(-180, 165), size ~165×135 m.
 */
const LOT = {
  cx: -178,
  cz: 168,
  w: 165,
  d: 135,
};

/** Axis-aligned pads used to keep trees / clutter out of parking. */
export function parkingExclusionPads() {
  return [
    {
      minX: LOT.cx - LOT.w / 2 - 6,
      maxX: LOT.cx + LOT.w / 2 + 18,
      minZ: LOT.cz - LOT.d / 2 - 6,
      maxZ: LOT.cz + LOT.d / 2 + 8,
    },
  ];
}

function ParkingCampusGate() {
  // east edge of lot → into campus (toward engineering / architecture)
  const gx = LOT.cx + LOT.w / 2 + 1;
  const gz = LOT.cz + 8;
  return (
    <group position={[gx, 0, gz]}>
      {/* fence stubs either side of opening */}
      <mesh position={[0, 1.5, -11]} castShadow>
        <boxGeometry args={[0.45, 3.0, 8]} />
        <meshStandardMaterial color="#b8a88c" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.5, 11]} castShadow>
        <boxGeometry args={[0.45, 3.0, 8]} />
        <meshStandardMaterial color="#b8a88c" roughness={0.88} />
      </mesh>
      {/* pillars */}
      <mesh position={[0, 3.6, -6]} castShadow>
        <boxGeometry args={[1.6, 7.2, 1.6]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.6, 6]} castShadow>
        <boxGeometry args={[1.6, 7.2, 1.6]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      {/* lintel + sign */}
      <mesh position={[0, 7.0, 0]} castShadow>
        <boxGeometry args={[1.5, 1.2, 13.5]} />
        <meshStandardMaterial color="#2f6b4f" roughness={0.7} />
      </mesh>
      <mesh position={[0.85, 7.0, 0]}>
        <boxGeometry args={[0.1, 0.65, 10]} />
        <meshStandardMaterial color="#f2efe6" roughness={0.55} />
      </mesh>
      {/* open gate leaves */}
      <mesh position={[0.5, 2.3, -2.8]} rotation={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.12, 4.4, 5.2]} />
        <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
      </mesh>
      <mesh position={[0.5, 2.3, 2.8]} rotation={[0, -0.55, 0]} castShadow>
        <boxGeometry args={[0.12, 4.4, 5.2]} />
        <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
      </mesh>
      {/* approach asphalt into campus */}
      <mesh position={[10, 0.05, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 12]} />
        <meshStandardMaterial color="#4a4e54" roughness={0.92} />
      </mesh>
      {/* sidewalk strips */}
      <mesh position={[10, 0.07, -5.2]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 1.4]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      <mesh position={[10, 0.07, 5.2]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 1.4]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      {/* small booth */}
      <group position={[-3.5, 0, -8.5]}>
        <mesh position={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[2.2, 2.1, 2.0]} />
          <meshStandardMaterial color="#c9b896" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.25, 0]} castShadow>
          <boxGeometry args={[2.5, 0.28, 2.3]} />
          <meshStandardMaterial color="#5a4030" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

export function ParkingLot() {
  const stallW = 2.55;
  const stallD = 5.1;
  const aisle = 6.0;

  const { lines, cars, lamps } = useMemo(() => {
    let s = 73;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    const rows = 8;
    const cols = 22;
    const totalDepth = rows * stallD + (rows - 1) * aisle;
    const totalWidth = cols * stallW;
    const ox = -totalWidth / 2;
    const oz = -totalDepth / 2;

    const linePts: [number, number, number, number][] = [];
    const carList: { x: number; z: number; rot: number; color: string }[] = [];
    const lampList: [number, number][] = [];

    for (let r = 0; r < rows; r++) {
      const z0 = oz + r * (stallD + aisle);
      for (let c = 0; c < cols; c++) {
        // leave a clear aisle toward the east campus gate
        if (r >= 3 && r <= 4 && c >= cols - 4) continue;
        const x0 = ox + c * stallW;
        linePts.push([x0 + 0.08, z0 + 0.12, stallW - 0.16, 0.08]);
        linePts.push([x0 + 0.08, z0 + stallD - 0.2, stallW - 0.16, 0.08]);
        linePts.push([x0 + 0.08, z0 + 0.12, 0.08, stallD - 0.24]);
        if (c === cols - 1 || (r >= 3 && r <= 4 && c === cols - 5)) {
          linePts.push([x0 + stallW - 0.16, z0 + 0.12, 0.08, stallD - 0.24]);
        }
        if (rnd() < 0.7) {
          carList.push({
            x: x0 + stallW / 2 + (rnd() - 0.5) * 0.12,
            z: z0 + stallD / 2 + (rnd() - 0.5) * 0.15,
            rot: rnd() > 0.5 ? 0 : Math.PI,
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          });
        }
      }
      if (r < rows - 1) {
        const az = z0 + stallD + aisle / 2;
        for (let m = 0; m < 8; m++) {
          linePts.push([ox + (m + 0.5) * (totalWidth / 8) - 0.55, az - 0.12, 1.1, 0.16]);
        }
      }
    }

    for (let i = 0; i < 10; i++) {
      lampList.push([ox - 2.2, oz + 6 + i * ((totalDepth - 12) / 9)]);
      lampList.push([ox + totalWidth + 2.2, oz + 6 + i * ((totalDepth - 12) / 9)]);
    }

    return { lines: linePts, cars: carList, lamps: lampList };
  }, []);

  return (
    <group>
      <group position={[LOT.cx, 0, LOT.cz]}>
        {/* asphalt pad */}
        <mesh position={[0, 0.04, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[LOT.w, LOT.d]} />
          <meshStandardMaterial color="#3a3d42" roughness={0.92} metalness={0.05} />
        </mesh>
        {/* outer curb */}
        <mesh position={[0, 0.12, -LOT.d / 2 + 0.28]}>
          <boxGeometry args={[LOT.w, 0.22, 0.55]} />
          <meshStandardMaterial color="#6a6e74" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.12, LOT.d / 2 - 0.28]}>
          <boxGeometry args={[LOT.w, 0.22, 0.55]} />
          <meshStandardMaterial color="#6a6e74" roughness={0.85} />
        </mesh>
        <mesh position={[-LOT.w / 2 + 0.28, 0.12, 0]}>
          <boxGeometry args={[0.55, 0.22, LOT.d]} />
          <meshStandardMaterial color="#6a6e74" roughness={0.85} />
        </mesh>
        {/* west street entrance from Adib */}
        <mesh position={[-LOT.w / 2 - 6, 0.05, 12]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[14, 14]} />
          <meshStandardMaterial color="#3a3d42" roughness={0.92} />
        </mesh>
        <mesh position={[-LOT.w / 2 - 4, 0.9, 5]} castShadow>
          <boxGeometry args={[0.4, 1.8, 0.4]} />
          <meshStandardMaterial color="#4a4e55" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[-LOT.w / 2 - 4, 0.9, 19]} castShadow>
          <boxGeometry args={[0.4, 1.8, 0.4]} />
          <meshStandardMaterial color="#4a4e55" metalness={0.35} roughness={0.55} />
        </mesh>

        {lines.map(([x, z, w, d], i) => (
          <mesh key={i} position={[x + w / 2, 0.055, z + d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w, d]} />
            <meshStandardMaterial color="#e8e4d8" roughness={0.95} />
          </mesh>
        ))}

        {cars.map((c, i) => (
          <group key={i} position={[c.x, 0.05, c.z]} rotation={[0, c.rot, 0]}>
            <ParkedCar color={c.color} />
          </group>
        ))}

        {lamps.map(([x, z], i) => (
          <group key={`lamp-${i}`} position={[x, 0, z]}>
            <mesh position={[0, 2.5, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.1, 5.0, 8]} />
              <meshStandardMaterial color="#4a4e55" roughness={0.6} metalness={0.4} />
            </mesh>
            <mesh position={[0, 5.1, 0]}>
              <boxGeometry args={[0.55, 0.18, 0.55]} />
              <meshStandardMaterial color="#f0e6c8" emissive="#ffe9a8" emissiveIntensity={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      <ParkingCampusGate />
    </group>
  );
}
