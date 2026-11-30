/**
 * Phase 1 technical calibration lighting and reference ground stage.
 * Not a placeholder city — establishes morning-sunlight color temperature
 * and shadow baseline for asset inspection and future environment scenes.
 */
export function EnvironmentPlaceholder() {
  return (
    <group name="Phase1CalibrationEnvironment">
      <color attach="background" args={['#eef3f8']} />
      <ambientLight intensity={0.7} color="#fff7eb" />
      <hemisphereLight args={['#dff0ff', '#c9c2b8', 0.65]} />
      <directionalLight
        position={[4.5, 6.5, 3.5]}
        intensity={1.75}
        color="#ffe8c4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#e5e9ef" roughness={0.92} metalness={0.02} />
      </mesh>
      <gridHelper args={[14, 14, '#9fb0c4', '#cfd8e3']} position={[0, 0.005, 0]} />
    </group>
  );
}
