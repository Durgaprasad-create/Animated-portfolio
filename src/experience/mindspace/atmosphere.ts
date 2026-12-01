import type { MeshStandardMaterial, Vector3Tuple } from 'three';

export const MODES = ['Morning', 'Midday', 'Golden hour', 'Dusk', 'Night'] as const;
export type Atmosphere = (typeof MODES)[number];
interface LightStudy {
  sun: Vector3Tuple;
  direct: number;
  sunlight: string;
  sky: string;
  ground: string;
  fill: number;
  ambient: number;
  fog: string;
  far: number;
  reflection: number;
  lamps: number;
}
export const LIGHT: Record<Atmosphere, LightStudy> = {
  Morning: {
    sun: [460, 135, -180],
    direct: 2.05,
    sunlight: '#ffe3bd',
    sky: '#c5dedf',
    ground: '#9c907f',
    fill: 1.28,
    ambient: 0.21,
    fog: '#d9d9c9',
    far: 1930,
    reflection: 0.43,
    lamps: 0,
  },
  Midday: {
    sun: [-410, 285, -245],
    direct: 2.6,
    sunlight: '#fff0d4',
    sky: '#d2e8f9',
    ground: '#a29575',
    fill: 1.4,
    ambient: 0.24,
    fog: '#becfd3',
    far: 2850,
    reflection: 0.48,
    lamps: 0,
  },
  'Golden hour': {
    sun: [-495, 90, 75],
    direct: 2.45,
    sunlight: '#ffbc76',
    sky: '#e1ced1',
    ground: '#a78168',
    fill: 1.02,
    ambient: 0.16,
    fog: '#e0b99d',
    far: 2200,
    reflection: 0.33,
    lamps: 0.08,
  },
  Dusk: {
    sun: [-490, 35, 60],
    direct: 0.58,
    sunlight: '#ffa58b',
    sky: '#b6b8dd',
    ground: '#807680',
    fill: 0.85,
    ambient: 0.11,
    fog: '#a194ab',
    far: 1850,
    reflection: 0.23,
    lamps: 0.66,
  },
  Night: {
    sun: [210, 350, -220],
    direct: 0.38,
    sunlight: '#adbff3',
    sky: '#879ac8',
    ground: '#5a6071',
    fill: 0.46,
    ambient: 0.046,
    fog: '#243552',
    far: 1680,
    reflection: 0.14,
    lamps: 1,
  },
};

// World-space bays keep windows aligned across the Blender material batches.
export function officeGlazing(material: MeshStandardMaterial, light: { value: number }) {
  material.customProgramCacheKey = () => 'mindspace-office-bays-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.occupancyLight = light;
    shader.vertexShader =
      'varying vec3 officePoint; varying vec3 officeNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nofficePoint=(modelMatrix*vec4(position,1.)).xyz; officeNormal=mat3(modelMatrix)*normal;',
      );
    shader.fragmentShader =
      'varying vec3 officePoint; varying vec3 officeNormal; uniform float occupancyLight;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      vec2 tangent = normalize(vec2(officeNormal.z,-officeNormal.x)+vec2(.00001));
      vec2 bay = vec2(dot(officePoint.xz,tangent)/2.65,officePoint.y/3.7);
      vec2 cell = floor(bay);
      float room = fract(sin(dot(cell,vec2(15.73,32.61)))*17324.25);
      vec2 uv = fract(bay);
      float frame = smoothstep(.015,.055,uv.x)*(1.-smoothstep(.955,.99,uv.x));
      float blinds = smoothstep(.14,.22,uv.y)*(1.-smoothstep(.87,.97,uv.y));
      float office = frame*blinds*step(.39,room)*step(abs(officeNormal.y),.5);
      diffuseColor.rgb *= .89+.11*frame;
      // A recessed sill, an interior partition and alternating blind heights break up the office ribbons.
      float shadeHeight = .30+.61*fract(room*7.31);
      float shade = mix(.38,1.,smoothstep(shadeHeight-.025,shadeHeight+.025,uv.y));
      float dividerShade = mix(.42,1.,smoothstep(.01,.045,abs(uv.x-fract(room*4.73))));
      float tint = fract(room*11.4);
      vec3 interior = mix(vec3(.24,.43,.56),vec3(.96,.58,.23),tint);
      totalEmissiveRadiance += occupancyLight*office*interior*(.23+.66*room)*shade*dividerShade;
      float daylight = 1.-occupancyLight;
      diffuseColor.rgb *= mix(vec3(1.),mix(vec3(.65,.78,.82),vec3(1.08,1.10,1.12),uv.y),daylight*.72);
    `,
      );
  };
}
