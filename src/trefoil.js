import { BufferGeometry, Curve, Float32BufferAttribute, Vector3, ShaderMaterial } from 'three';

class Trefoil extends Curve {
  getPoint(u, out = new Vector3()) {
    const t = u * 2 * Math.PI;
    return out.set(
      Math.sin(t) + 2 * Math.sin(2*t),
      Math.cos(t) - 2 * Math.cos(2*t),
      -1.06 * Math.sin(3*t)
    );
  }
}

// Sweep a lathed rib along a closed path. Equal arc lengths keep the spacing
// consistent even where the knot bends tightly.
export function metalKnot() {
  const path = new Trefoil();
  path.arcLengthDivisions = 1600;
  const ribs = 132, sides = 48;
  // Fractional arc position, radius, tilt of the normal and groove brightness.
  const profile = [
    [0, .66, 0, .09], [.095, .68, -.86, .24], [.215, .78, -.83, .65],
    [.28, .801, -.38, .94], [.36, .805, 0, 1], [.64, .805, 0, 1],
    [.72, .801, .38, .94], [.785, .78, .83, .65], [.905, .68, .86, .24]
  ];
  const frames = path.computeFrenetFrames(ribs, true);
  const centers = path.getSpacedPoints(ribs);
  const positions = [], normals = [], shading = [], indices = [], progress = [];
  const axis = new Vector3(), normal = new Vector3(), point = new Vector3();
  const tangent = new Vector3(), n = new Vector3(), b = new Vector3(), center = new Vector3();
  const rings = ribs * profile.length;

  // Estimate contact shadows from the other arcs once, in object space.
  const occlusion = Array.from({length: ribs + 1}, (_, i) => {
    const row = [];
    for (let j = 0; j < sides; j++) {
      const angle = j * Math.PI * 2 / sides;
      axis.copy(frames.normals[i]).multiplyScalar(Math.cos(angle))
          .addScaledVector(frames.binormals[i], Math.sin(angle));
      point.copy(centers[i]).addScaledVector(axis, .8);
      let nearest = 5;
      for (let k = 0; k < ribs; k += 2) {
        const d = Math.abs(i-k);
        if (Math.min(d,ribs-d) < 11) continue;
        nearest = Math.min(nearest, centers[k].distanceTo(point));
      }
      row.push(1 - .81 * Math.exp(-Math.max(0, nearest - .78) * 1.25));
    }
    return row;
  });

  // Duplicate the seam so the shader interpolates up to 1 on the last loop.
  for (let ring = 0; ring <= rings; ring++) {
    const i = Math.min(ribs - 1, Math.floor(ring / profile.length));
    const [offset, radius, tilt, brightness] = profile[ring % profile.length];
    const u = ring === rings ? 1 : offset;
    path.getPointAt((i + u) / ribs, center);
    n.lerpVectors(frames.normals[i], frames.normals[i+1], u).normalize();
    b.lerpVectors(frames.binormals[i], frames.binormals[i+1], u).normalize();
    tangent.lerpVectors(frames.tangents[i], frames.tangents[i+1], u).normalize();

    for (let j = 0; j < sides; j++) {
      const angle = j * Math.PI * 2 / sides;
      axis.copy(n).multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
      point.copy(center).addScaledVector(axis, radius);
      normal.copy(axis).multiplyScalar(Math.sqrt(1 - tilt * tilt)).addScaledVector(tangent, tilt);
      positions.push(point.x, point.y, point.z);
      progress.push((i + u) / ribs);
      normals.push(normal.x, normal.y, normal.z);
      shading.push(brightness * ((1-u) * occlusion[i][j] + u * occlusion[i+1][j]));
      if (ring === rings) continue;
      const next = ring + 1, col = (j + 1) % sides;
      const a = ring * sides + j, c = next * sides + col;
      indices.push(a, ring * sides + col, c, a, c, next * sides + j);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('shade', new Float32BufferAttribute(shading, 1));
  geometry.setAttribute('arc', new Float32BufferAttribute(progress, 1));
  geometry.setIndex(indices);
  return geometry;
}

// A procedural studio reflection in view space. Broad overhead panels,
// narrow edge lights, black flags and warm bounce from the orange floor.
export function brushedSteel() {
  return new ShaderMaterial({
    uniforms: { selected: { value: -1 } },
    vertexShader: `
      attribute float shade;
      attribute float arc;
      varying float vArc;
      varying float vShade;
      varying vec3 vNormal;
      void main() {
        vShade = shade;
        vArc = arc;
        vNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float selected;
      varying float vArc;
      varying float vShade;
      varying vec3 vNormal;
      float band(float v, float mid, float width, float feather) {
        return 1. - smoothstep(width, width + feather, abs(v - mid));
      }
      void main() {
        vec3 n = normalize(vNormal);
        vec3 r = reflect(vec3(0., 0., -1.), n);
        float h = r.y + .21*r.x - .08*r.z;
        float light = .12 + .42*smoothstep(-.2,.85,h);
        light += .64 * band(h,.63,.15,.27);
        light += .82 * band(h,-.38,.05,.2);
        light += .38 * band(h,.04,.018,.045);
        light += .71 * band(r.x-.33*r.y,-.84,.055,.14);
        light += .8 * band(r.x+.15*r.z,.89,.02,.085);
        light *= 1. - .8 * band(r.x+.28*r.z,.48,.042,.15);
        light *= 1. - .82 * band(h,-.14,.033,.07);
        light += .27 * pow(1. - clamp(n.z,0.,1.),3.);
        vec3 metal = vec3(.955,.976,1.)*light;
        metal = mix(metal, vec3(1.,.32,.085)*(.62 + light*.45),
                    .89*smoothstep(.48,1.,-r.y));
        metal += vec3(.23,.063,.004)*smoothstep(.68,1.,-r.z);
        metal *= vShade * (.85 + .15*n.y);
        metal += vec3(.035,.028,.025);
        // Each third of the path describes one loop. Keep the active loop
        // polished and darken the rest, so the contrast survives color blindness.
        if (selected >= 0.) {
          float part = vArc * 3.;
          if (floor(part) != selected) {
            metal = vec3(.05,.055,.062) + .19 * metal;
          } else {
            metal = mix(metal, vec3(1.,.97,.88), .1 * vShade);
          }
        }
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        gl_FragColor = vec4(metal + (grain - .5)*.042, 1.);
      }`
  });
}
