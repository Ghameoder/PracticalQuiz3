AFRAME.registerComponent("orbit-motion", {
  schema: {
    radius: { type: "number", default: 1 },
    speed: { type: "number", default: 0.5 },
    startAngle: { type: "number", default: 0 },
    height: { type: "number", default: 0 }
  },

  init() {
    this.angle = THREE.MathUtils.degToRad(this.data.startAngle);
    this.updatePosition();
  },

  updatePosition() {
    const x = Math.cos(this.angle) * this.data.radius;
    const z = Math.sin(this.angle) * this.data.radius;
    this.el.object3D.position.set(x, this.data.height, z);
  },

  tick(timeDelta, delta) {
    this.angle += this.data.speed * (delta / 1000);
    this.updatePosition();
  }
});

AFRAME.registerComponent("self-spin", {
  schema: {
    speed: { type: "number", default: 0.5 }
  },

  tick(timeDelta, delta) {
    this.el.object3D.rotation.y += this.data.speed * (delta / 1000);
  }
});

AFRAME.registerComponent("mouse-wheel-zoom", {
  schema: {
    minDistance: { type: "number", default: 12 },
    maxDistance: { type: "number", default: 70 },
    step: { type: "number", default: 2.5 }
  },

  init() {
    this.onWheel = this.onWheel.bind(this);
    this.sceneEl = this.el.sceneEl;
    this.sceneEl.addEventListener("wheel", this.onWheel, { passive: false });
  },

  remove() {
    if (this.sceneEl) {
      this.sceneEl.removeEventListener("wheel", this.onWheel);
    }
  },

  onWheel(event) {
    event.preventDefault();

    const rig = this.el.object3D;
    const currentDistance = rig.position.length();
    const direction = event.deltaY < 0 ? -1 : 1;
    const nextDistance = THREE.MathUtils.clamp(
      currentDistance + direction * this.data.step,
      this.data.minDistance,
      this.data.maxDistance
    );

    if (nextDistance === currentDistance) {
      return;
    }

    rig.position.setLength(nextDistance);
  }
});

const PLANETS = [
  {
    name: "Mercury",
    texture: "#mercury-map",
    radius: 0.35,
    orbitRadius: 5,
    orbitSpeed: 1.35,
    spinSpeed: 0.8,
    startAngle: 12
  },
  {
    name: "Venus",
    texture: "#venus-map",
    atmosphereTexture: "#venus-atmosphere",
    radius: 0.55,
    orbitRadius: 7.2,
    orbitSpeed: 0.95,
    spinSpeed: 0.35,
    startAngle: 50
  },
  {
    name: "Earth",
    texture: "#earth-map",
    radius: 0.6,
    orbitRadius: 9.8,
    orbitSpeed: 0.75,
    spinSpeed: 1.6,
    startAngle: 95,
    moon: {
      texture: "#moon-map",
      radius: 0.16,
      orbitRadius: 1.1,
      orbitSpeed: 2.4,
      startAngle: 45
    }
  },
  {
    name: "Mars",
    texture: "#mars-map",
    radius: 0.45,
    orbitRadius: 12.6,
    orbitSpeed: 0.58,
    spinSpeed: 1.2,
    startAngle: 160
  },
  {
    name: "Jupiter",
    texture: "#jupiter-map",
    radius: 1.45,
    orbitRadius: 17.2,
    orbitSpeed: 0.35,
    spinSpeed: 2.1,
    startAngle: 220
  },
  {
    name: "Saturn",
    texture: "#saturn-map",
    radius: 1.2,
    orbitRadius: 22.8,
    orbitSpeed: 0.24,
    spinSpeed: 1.7,
    startAngle: 265,
    ring: {
      innerRadius: 1.6,
      outerRadius: 2.45,
      texture: "#saturn-ring",
      tilt: "76 0 18"
    }
  },
  {
    name: "Uranus",
    texture: "#uranus-map",
    radius: 0.9,
    orbitRadius: 27.6,
    orbitSpeed: 0.16,
    spinSpeed: 1.1,
    startAngle: 310
  },
  {
    name: "Neptune",
    texture: "#neptune-map",
    radius: 0.86,
    orbitRadius: 31.8,
    orbitSpeed: 0.12,
    spinSpeed: 1.05,
    startAngle: 345
  }
];

function createEntity(tagName, attributes = {}) {
  const entity = document.createElement(tagName);
  Object.entries(attributes).forEach(([name, value]) => {
    entity.setAttribute(name, value);
  });
  return entity;
}

function createOrbitGuide(radius) {
  return createEntity("a-entity", {
    geometry: `primitive: ring; radiusInner: ${radius - 0.03}; radiusOuter: ${radius + 0.03}; segmentsTheta: 128`,
    material: "color: #8fa6bf; shader: flat; side: double; transparent: true; opacity: 0.16",
    rotation: "-90 0 0",
    position: "0 0.01 0"
  });
}

function createPlanetMesh(config) {
  const planet = createEntity("a-entity", {
    geometry: `primitive: sphere; radius: ${config.radius}; segmentsWidth: 48; segmentsHeight: 32`,
    material: `src: ${config.texture}; shader: standard; roughness: 1; metalness: 0`
  });

  if (config.spinSpeed) {
    planet.setAttribute("self-spin", `speed: ${config.spinSpeed}`);
  }

  if (config.name === "Sun") {
    planet.setAttribute("material", `src: ${config.texture}; shader: standard; emissive: #ffb347; emissiveIntensity: 1.8; roughness: 1`);
  }

  if (config.atmosphereTexture) {
    const atmosphere = createEntity("a-entity", {
      geometry: `primitive: sphere; radius: ${config.radius + 0.03}; segmentsWidth: 48; segmentsHeight: 32`,
      material: `src: ${config.atmosphereTexture}; shader: standard; transparent: true; opacity: 0.32; side: double`
    });
    atmosphere.setAttribute("self-spin", `speed: ${config.spinSpeed * 0.8}`);
    planet.appendChild(atmosphere);
  }

  if (config.ring) {
    const ring = createEntity("a-entity", {
      geometry: `primitive: ring; radiusInner: ${config.ring.innerRadius}; radiusOuter: ${config.ring.outerRadius}; segmentsTheta: 96`,
      material: `src: ${config.ring.texture}; color: #d4c7a4; side: double; transparent: true; alphaTest: 0.05; opacity: 0.95`,
      rotation: config.ring.tilt
    });
    planet.appendChild(ring);
  }

  return planet;
}

function createMoon(config) {
  const moonOrbit = createEntity("a-entity", {
    "orbit-motion": `radius: ${config.orbitRadius}; speed: ${config.orbitSpeed}; startAngle: ${config.startAngle}`
  });

  const moon = createEntity("a-entity", {
    geometry: `primitive: sphere; radius: ${config.radius}; segmentsWidth: 32; segmentsHeight: 24`,
    material: `src: ${config.texture}; shader: standard; roughness: 1; metalness: 0`,
    "self-spin": "speed: 0.55"
  });

  moonOrbit.appendChild(moon);
  return moonOrbit;
}

function buildScene() {
  const universe = document.querySelector("#universe");
  if (!universe) {
    return;
  }

  const starfield = createEntity("a-entity", {
    geometry: "primitive: sphere; radius: 90; segmentsWidth: 64; segmentsHeight: 64",
    material: "src: #stars; shader: flat; side: back"
  });
  universe.appendChild(starfield);

  const ambientLight = createEntity("a-entity", {
    light: "type: ambient; color: #ffffff; intensity: 0.2"
  });
  universe.appendChild(ambientLight);

  const sunlight = createEntity("a-entity", {
    light: "type: point; color: #fff2c4; intensity: 2.8; distance: 140; decay: 1.2",
    position: "0 0 0"
  });
  universe.appendChild(sunlight);

  const sun = createPlanetMesh({
    name: "Sun",
    texture: "#sun-map",
    radius: 2.6,
    spinSpeed: 0.25
  });
  universe.appendChild(sun);

  PLANETS.forEach((planetConfig) => {
    const orbitAnchor = createEntity("a-entity", {
      "orbit-motion": `radius: ${planetConfig.orbitRadius}; speed: ${planetConfig.orbitSpeed}; startAngle: ${planetConfig.startAngle}`
    });

    const planet = createPlanetMesh(planetConfig);
    orbitAnchor.appendChild(planet);

    if (planetConfig.moon) {
      orbitAnchor.appendChild(createMoon(planetConfig.moon));
    }

    universe.appendChild(orbitAnchor);
  });
}

window.addEventListener("DOMContentLoaded", buildScene);
