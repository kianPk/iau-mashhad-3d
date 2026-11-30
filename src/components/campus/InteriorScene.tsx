"use client";

import { useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Html } from "@react-three/drei";
import * as THREE from "three";
import { getBuilding, getInterior } from "@/lib/campusData";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";
import { useCampusStore } from "@/store/campusStore";
import { CameraRig } from "./CameraRig";
import type { Room, Vec2 } from "@/lib/types";

function roomColor(room: Room, active: boolean) {
  if (active) return "#c9a227";
  switch (room.kind) {
    case "classroom":
      return "#dfe8ef";
    case "lab":
      return "#d7e6dc";
    case "office":
      return "#ebe4d8";
    case "hall":
      return "#e8e0ef";
    case "service":
      return "#e5e5e5";
    case "stairs":
      return "#d0d4d8";
    case "entrance":
      return "#cdd9d2";
    default:
      return "#eef2f4";
  }
}

function PathLine({ points }: { points: Vec2[] }) {
  const obj = useMemo(() => {
    if (points.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0.35, z)));
    const geo = new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), 0.35, 6, false);
    return geo;
  }, [points]);
  if (!obj) return null;
  return (
    <mesh geometry={obj}>
      <meshStandardMaterial color="#1f6f5b" emissive="#0d3d32" emissiveIntensity={0.35} />
    </mesh>
  );
}

function InteriorFloor() {
  const buildingId = useCampusStore((s) => s.selectedBuildingId);
  const floor = useCampusStore((s) => s.interiorFloor);
  const targetRoomId = useCampusStore((s) => s.targetRoomId);
  const pathPoints = useCampusStore((s) => s.pathPoints);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);
  const focusWorld = useCampusStore((s) => s.focusWorld);

  const building = buildingId ? getBuilding(buildingId) : undefined;
  const interior = buildingId ? getInterior(buildingId) : undefined;

  const rooms = useMemo(
    () => (interior ? interior.rooms.filter((r) => r.floor === floor) : []),
    [interior, floor],
  );

  useEffect(() => {
    if (!interior) return;
    if (!targetRoomId) {
      focusWorld([interior.size.w / 2, 2, interior.size.d / 2]);
      return;
    }
    const door = doorNodeForRoom(interior, targetRoomId);
    const start = nearestEntrance(interior, floor);
    if (!door || !start || door.floor !== floor) {
      focusWorld([interior.size.w / 2, 2, interior.size.d / 2]);
      return;
    }
    const path = findPath(interior, floor, start.id, door.id);
    if (pathPoints.length === 0) {
      setTargetRoom(targetRoomId, path);
      focusWorld([door.position[0], 2, door.position[1]]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interior, targetRoomId, floor]);

  if (!building || !interior) {
    return (
      <Html center>
        <div className="campus-empty">نقشهٔ داخلی این ساختمان هنوز بارگذاری نشده است.</div>
      </Html>
    );
  }

  const { w, d } = interior.size;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[w / 2, 0, d / 2]} receiveShadow>
        <planeGeometry args={[w + 8, d + 8]} />
        <meshStandardMaterial color="#f2efe8" />
      </mesh>

      {/* outer walls */}
      <mesh position={[w / 2, 1.6, -0.2]}>
        <boxGeometry args={[w + 0.4, 3.2, 0.4]} />
        <meshStandardMaterial color={building.color} />
      </mesh>
      <mesh position={[w / 2, 1.6, d + 0.2]}>
        <boxGeometry args={[w + 0.4, 3.2, 0.4]} />
        <meshStandardMaterial color={building.color} />
      </mesh>
      <mesh position={[-0.2, 1.6, d / 2]}>
        <boxGeometry args={[0.4, 3.2, d]} />
        <meshStandardMaterial color={building.color} />
      </mesh>
      <mesh position={[w + 0.2, 1.6, d / 2]}>
        <boxGeometry args={[0.4, 3.2, d]} />
        <meshStandardMaterial color={building.color} />
      </mesh>

      {/* corridor band */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[w / 2, 0.03, d * 0.48]} receiveShadow>
        <planeGeometry args={[w * 0.92, Math.max(4, d * 0.12)]} />
        <meshStandardMaterial color="#cfc8bb" />
      </mesh>

      {rooms.map((room) => {
        const active = room.id === targetRoomId;
        const cx = room.rect.x + room.rect.w / 2;
        const cz = room.rect.z + room.rect.d / 2;
        return (
          <group key={room.id}>
            <mesh
              position={[cx, 1.35, cz]}
              castShadow
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                const door = doorNodeForRoom(interior, room.id);
                const start = nearestEntrance(interior, floor);
                if (!door || !start) {
                  setTargetRoom(room.id, []);
                  return;
                }
                const path = findPath(interior, floor, start.id, door.id);
                setTargetRoom(room.id, path);
                focusWorld([cx, 2, cz]);
              }}
            >
              <boxGeometry args={[room.rect.w * 0.92, 2.7, room.rect.d * 0.92]} />
              <meshStandardMaterial
                color={roomColor(room, active)}
                transparent
                opacity={active ? 0.95 : 0.82}
                roughness={0.85}
              />
            </mesh>
            {(active || room.kind === "classroom" || room.kind === "lab") && (
              <Html position={[cx, 3.2, cz]} center distanceFactor={28} style={{ pointerEvents: "none" }}>
                <div className={`campus-room-label ${active ? "is-on" : ""}`}>
                  {room.code}
                  <span>{room.nameFa}</span>
                </div>
              </Html>
            )}
          </group>
        );
      })}

      <PathLine points={pathPoints} />
      <ContactShadows position={[w / 2, 0.01, d / 2]} opacity={0.28} scale={Math.max(w, d) + 20} blur={2} far={20} />
    </group>
  );
}

export function InteriorScene() {
  return (
    <div className="campus-canvas">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [30, 28, 30], fov: 45, near: 0.5, far: 300 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#eef2f4"]} />
        <ambientLight intensity={0.7} />
        <directionalLight castShadow position={[40, 50, 20]} intensity={1.05} shadow-mapSize={[1024, 1024]} />
        <CameraRig interior />
        <InteriorFloor />
      </Canvas>
    </div>
  );
}
