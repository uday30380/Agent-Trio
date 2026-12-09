import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const PHASE_CAMERA = {
  planning: { theta: 0.72, phi: 0.92, dist: 14.5 },
  building: { theta: 0.42, phi: 1.04, dist: 13.4 },
  reviewing: { theta: -0.58, phi: 0.98, dist: 13.8 },
  fixing: { theta: 0.18, phi: 1.02, dist: 13.0 },
  approved: { theta: 0.62, phi: 0.96, dist: 13.5 },
  approved_with_warnings: { theta: 0.55, phi: 0.98, dist: 13.6 },
};

const STORY_CAPTIONS = {
  planning: {
    agent: 'Mastermind',
    color: 'bg-agent-mastermind text-on-primary',
    title: 'Chapter 1 · Architectural Blueprint',
    text: 'Mastermind lays out the venue footprint, stage truss, check-in plaza, and dependency zones.',
  },
  building: {
    agent: 'Workhorse',
    color: 'bg-agent-workhorse text-on-primary',
    title: 'Chapter 2 · Venue & Budget Assembly',
    text: 'Workhorse populates guest seating, catering counters, and QR check-in desks within your cap.',
  },
  reviewing: {
    agent: "Devil's Advocate",
    color: 'bg-agent-advocate text-on-primary',
    title: 'Chapter 3 · Risk Scan & Stress Test',
    text: "Devil's Advocate sweeps the 3D venue—flagging missing generator backup and lunch bottlenecks.",
  },
  fixing: {
    agent: 'Workhorse',
    color: 'bg-warning text-on-warning',
    title: 'Chapter 4 · Targeted Remediation',
    text: 'Only flagged modules rebuild: silent generator lands on power bay and 3rd lunch line opens.',
  },
  approved: {
    agent: 'Verified Plan',
    color: 'bg-approved text-on-approved',
    title: 'Chapter 5 · Checked & Ready to Deploy',
    text: 'All zones pass deterministic math, timing buffer, and safety checks with zero open risks.',
  },
  approved_with_warnings: {
    agent: 'Warnings Logged',
    color: 'bg-warning text-on-warning',
    title: 'Max Rounds Reached · Review Warnings',
    text: 'Venue plan saved with open risk beacons highlighted in the Risk Report.',
  },
};

function supportsWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Procedural Story-Based 3D Event Venue Diorama using Three.js.
 * Animates Mastermind's blueprint -> Workhorse's venue build -> Devil's Advocate's
 * 3D audit scan -> targeted generator/canopy/counter remediation -> Approved state.
 */
export default function StoryScene3D({
  storyPhase = 'approved',
  venueType = 'Hybrid',
  guests = 300,
  eventName = 'TechNova College Fest',
  heightClass = 'h-[340px] sm:h-[390px]',
  showCaption = true,
  interactiveHint = true,
  showBudgetOverlay = false,
}) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    storyPhase,
    venueType,
    guests,
    dragThetaOffset: 0,
    dragPhiOffset: 0,
  });
  const [webglReady, setWebglReady] = useState(() => supportsWebGL());
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    stateRef.current.storyPhase = storyPhase;
    stateRef.current.venueType = venueType;
    stateRef.current.guests = Number(guests) || 100;
  }, [storyPhase, venueType, guests]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !webglReady) return undefined;

    let renderer;
    let frameId;
    const disposables = [];
    const track = (item) => {
      disposables.push(item);
      return item;
    };

    try {
      const width = container.clientWidth || 640;
      const height = container.clientHeight || 380;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0F172A');
      scene.fog = new THREE.Fog('#0F172A', 18, 34);

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(8, 7.5, 9);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Studio Lighting
      const hemi = new THREE.HemisphereLight('#E2E8F0', '#1E293B', 1.15);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.65);
      keyLight.position.set(8, 14, 9);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      scene.add(keyLight);

      const indigoFill = new THREE.PointLight('#6366F1', 1.2, 18);
      indigoFill.position.set(-5, 5, -4);
      scene.add(indigoFill);

      const tealFill = new THREE.PointLight('#14B8A6', 0.95, 16);
      tealFill.position.set(5, 4, 5);
      scene.add(tealFill);

      // Base Architectural Plinth + Blueprint Grid
      const plinthMat = track(
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.78, metalness: 0.15 })
      );
      const plinthGeo = track(new THREE.BoxGeometry(11.6, 0.45, 9.6));
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = -0.24;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const borderMat = track(
        new THREE.LineBasicMaterial({ color: '#334155', transparent: true, opacity: 0.7 })
      );
      const grid = new THREE.GridHelper(11.4, 18, '#4F46E5', '#334155');
      grid.position.y = 0.005;
      track(grid.geometry);
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.35;
          track(m);
        });
      } else if (grid.material) {
        track(grid.material);
      }
      scene.add(grid);

      // Zone Pad helper
      const makePad = (w, d, x, z, color) => {
        const geo = track(new THREE.BoxGeometry(w, 0.06, d));
        const mat = track(
          new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, transparent: true, opacity: 0.85 })
        );
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, 0.03, z);
        mesh.receiveShadow = true;
        scene.add(mesh);
        return mesh;
      };

      makePad(4.4, 2.5, 0, -2.7, '#312E81'); // Stage zone (Indigo)
      makePad(5.2, 3.0, -0.3, 0.4, '#1E293B'); // Guest seating plaza
      makePad(2.4, 3.2, 3.8, 0.3, '#134E4A'); // Catering pavilion (Teal)
      makePad(2.1, 2.1, -4.0, -2.5, '#431407'); // Backup power bay (Orange-slate)
      makePad(4.8, 1.3, 0, 3.3, '#1E293B'); // Check-in entrance plaza

      // --- GROUP 1: MASTERMIND STAGE & TRUSS ---
      const stageGroup = new THREE.Group();
      scene.add(stageGroup);

      const stageMat = track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.25 }));
      const accentIndigo = track(
        new THREE.MeshStandardMaterial({ color: '#4F46E5', emissive: '#3730A3', emissiveIntensity: 0.35, roughness: 0.35 })
      );
      const screenMat = track(
        new THREE.MeshStandardMaterial({ color: '#EEF2FF', emissive: '#6366F1', emissiveIntensity: 0.45, roughness: 0.2 })
      );

      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, 0.36, 2.1)), stageMat);
      deck.position.set(0, 0.2, -2.7);
      deck.castShadow = true;
      deck.receiveShadow = true;
      stageGroup.add(deck);

      const stageTrim = new THREE.Mesh(track(new THREE.BoxGeometry(4.06, 0.08, 2.16)), accentIndigo);
      stageTrim.position.set(0, 0.36, -2.7);
      stageGroup.add(stageTrim);

      // Podium
      const podium = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.55, 0.35)), accentIndigo);
      podium.position.set(0, 0.65, -2.15);
      podium.castShadow = true;
      stageGroup.add(podium);

      // Truss pillars & beam
      const pillarGeo = track(new THREE.BoxGeometry(0.16, 2.35, 0.16));
      const leftPillar = new THREE.Mesh(pillarGeo, stageMat);
      leftPillar.position.set(-1.9, 1.35, -3.45);
      leftPillar.castShadow = true;
      const rightPillar = new THREE.Mesh(pillarGeo, stageMat);
      rightPillar.position.set(1.9, 1.35, -3.45);
      rightPillar.castShadow = true;
      const topBeam = new THREE.Mesh(track(new THREE.BoxGeometry(4.1, 0.18, 0.18)), accentIndigo);
      topBeam.position.set(0, 2.52, -3.45);
      stageGroup.add(leftPillar, rightPillar, topBeam);

      // Center + Flanking Stage LED Screens
      const scrCenter = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.92, 0.08)), screenMat);
      scrCenter.position.set(0, 1.56, -3.35);
      const scrSideGeo = track(new THREE.BoxGeometry(0.95, 0.66, 0.08));
      const scrLeft = new THREE.Mesh(scrSideGeo, screenMat);
      scrLeft.position.set(-1.38, 1.48, -3.32);
      const scrRight = new THREE.Mesh(scrSideGeo, screenMat);
      scrRight.position.set(1.38, 1.48, -3.32);
      stageGroup.add(scrCenter, scrLeft, scrRight);

      // --- GROUP 2: WORKHORSE GUEST CLUSTERS, CHECK-IN DESKS & CATERING ---
      const workhorseGroup = new THREE.Group();
      scene.add(workhorseGroup);

      const tealMat = track(
        new THREE.MeshStandardMaterial({ color: '#14B8A6', roughness: 0.45, metalness: 0.2 })
      );
      const tableMat = track(
        new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.55, metalness: 0.15 })
      );
      const seatMat = track(
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.65 })
      );

      // 12 seating/table pods (scaled dynamically by guest count)
      const guestClusters = [];
      const tableGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 16));
      const seatGeo = track(new THREE.BoxGeometry(0.14, 0.18, 0.14));
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          const pod = new THREE.Group();
          const tMesh = new THREE.Mesh(tableGeo, tableMat);
          tMesh.position.y = 0.16;
          tMesh.castShadow = true;
          pod.add(tMesh);

          for (let s = 0; s < 4; s += 1) {
            const angle = (s * Math.PI) / 2 + Math.PI / 4;
            const chair = new THREE.Mesh(seatGeo, seatMat);
            chair.position.set(Math.cos(angle) * 0.44, 0.1, Math.sin(angle) * 0.44);
            pod.add(chair);
          }
          pod.position.set(-2.1 + c * 1.2, 0, -0.5 + r * 0.95);
          workhorseGroup.add(pod);
          guestClusters.push(pod);
        }
      }

      // 4 QR Check-in desks
      const deskGeo = track(new THREE.BoxGeometry(0.68, 0.36, 0.34));
      for (let i = 0; i < 4; i += 1) {
        const desk = new THREE.Mesh(deskGeo, tealMat);
        desk.position.set(-1.65 + i * 1.1, 0.2, 3.3);
        desk.castShadow = true;
        workhorseGroup.add(desk);
      }

      // Catering Counters (2 base + 1 express counter unlocked on fix/approval)
      const counterGeo = track(new THREE.BoxGeometry(0.8, 0.45, 0.7));
      const counter1 = new THREE.Mesh(counterGeo, tealMat);
      counter1.position.set(3.8, 0.24, -0.75);
      counter1.castShadow = true;
      const counter2 = new THREE.Mesh(counterGeo, tealMat);
      counter2.position.set(3.8, 0.24, 0.25);
      counter2.castShadow = true;
      const expressCounterMat = track(
        new THREE.MeshStandardMaterial({ color: '#22C55E', emissive: '#166534', emissiveIntensity: 0.25, roughness: 0.4 })
      );
      const expressCounter = new THREE.Mesh(counterGeo, expressCounterMat);
      expressCounter.position.set(3.8, 0.24, 1.25);
      expressCounter.castShadow = true;
      workhorseGroup.add(counter1, counter2, expressCounter);

      // --- GROUP 3: OUTDOOR / HYBRID CANOPY & SILENT GENERATOR REMEDIATION ---
      const canopyGroup = new THREE.Group();
      scene.add(canopyGroup);
      const canopyMat = track(
        new THREE.MeshStandardMaterial({
          color: '#E2E8F0',
          transparent: true,
          opacity: 0.34,
          roughness: 0.4,
          side: THREE.DoubleSide,
        })
      );
      const canopyRoof = new THREE.Mesh(track(new THREE.ConeGeometry(4.2, 1.0, 4)), canopyMat);
      canopyRoof.rotation.y = Math.PI / 4;
      canopyRoof.position.set(-0.3, 3.15, 0.4);
      canopyGroup.add(canopyRoof);

      const canopyPoleGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 2.75, 8));
      const poleMat = track(new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.5 }));
      [
        [-2.8, -1.9],
        [2.2, -1.9],
        [-2.8, 2.7],
        [2.2, 2.7],
      ].forEach(([px, pz]) => {
        const pole = new THREE.Mesh(canopyPoleGeo, poleMat);
        pole.position.set(px, 1.38, pz);
        canopyGroup.add(pole);
      });

      // Silent Generator Unit (remediation asset in Backup Power Bay)
      const genGroup = new THREE.Group();
      scene.add(genGroup);
      const genMat = track(
        new THREE.MeshStandardMaterial({ color: '#14B8A6', roughness: 0.35, metalness: 0.4 })
      );
      const genBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.68, 0.8)), genMat);
      genBody.position.set(-4.0, 0.36, -2.5);
      genBody.castShadow = true;
      const genLedMat = track(
        new THREE.MeshStandardMaterial({ color: '#22C55E', emissive: '#22C55E', emissiveIntensity: 0.9 })
      );
      const genLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.12, 0.84)), genLedMat);
      genLed.position.set(-4.0, 0.52, -2.5);
      genGroup.add(genBody, genLed);

      // Devil's Advocate Audit Scanner Ring + Risk Beacon
      const scanMat = track(
        new THREE.MeshBasicMaterial({ color: '#EA580C', transparent: true, opacity: 0.75 })
      );
      const scanRing = new THREE.Mesh(track(new THREE.TorusGeometry(4.6, 0.045, 12, 72)), scanMat);
      scanRing.rotation.x = Math.PI / 2;
      scanRing.position.y = 0.4;
      scene.add(scanRing);

      const alertBeaconMat = track(
        new THREE.MeshStandardMaterial({
          color: '#EA580C',
          emissive: '#EA580C',
          emissiveIntensity: 0.8,
          wireframe: true,
        })
      );
      const alertBeacon = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42, 0)), alertBeaconMat);
      alertBeacon.position.set(-4.0, 1.15, -2.5);
      scene.add(alertBeacon);

      const alertBeacon2 = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.36, 0)), alertBeaconMat);
      alertBeacon2.position.set(3.8, 1.1, 1.25);
      scene.add(alertBeacon2);

      // Local glowing scan rings targeting the backup generator bay
      const genRingMat = track(
        new THREE.MeshBasicMaterial({ color: '#EA580C', transparent: true, opacity: 0.78 })
      );
      const genScanRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.98, 0.032, 10, 48)), genRingMat);
      genScanRing.rotation.x = Math.PI / 2;
      genScanRing.position.set(-4.0, 0.42, -2.5);
      scene.add(genScanRing);

      // Camera orbit state
      let currTheta = PHASE_CAMERA.approved.theta;
      let currPhi = PHASE_CAMERA.approved.phi;
      let currDist = PHASE_CAMERA.approved.dist;
      const clock = new THREE.Clock();

      // Pointer drag handlers
      let dragging = false;
      let prevX = 0;
      let prevY = 0;
      const domEl = renderer.domElement;

      const onPointerDown = (e) => {
        dragging = true;
        setIsDragging(true);
        prevX = e.clientX;
        prevY = e.clientY;
      };
      const onPointerMove = (e) => {
        if (!dragging) return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        prevX = e.clientX;
        prevY = e.clientY;
        stateRef.current.dragThetaOffset -= dx * 0.008;
        stateRef.current.dragPhiOffset = Math.max(
          -0.32,
          Math.min(0.28, stateRef.current.dragPhiOffset - dy * 0.006)
        );
      };
      const onPointerUp = () => {
        dragging = false;
        setIsDragging(false);
      };

      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 640;
        const h = container.clientHeight || 380;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);
      let resizeObserver;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(onResize);
        resizeObserver.observe(container);
      }

      // Keep borderMat referenced cleanly for disposal tracking
      void borderMat;

      let inViewport = true;
      let frameRequested = false;

      const scheduleFrame = () => {
        if (frameRequested || document.hidden || !inViewport) return;
        frameRequested = true;
        frameId = requestAnimationFrame(animate);
      };

      const animate = () => {
        frameRequested = false;
        if (document.hidden || !inViewport) return;
        const t = clock.getElapsedTime();
        const { storyPhase: phase, venueType: vt, guests: gCount, dragThetaOffset, dragPhiOffset } =
          stateRef.current;

        const targetCam = PHASE_CAMERA[phase] || PHASE_CAMERA.approved;
        const idleSpin = dragging ? 0 : Math.sin(t * 0.35) * 0.08;
        currTheta += (targetCam.theta + dragThetaOffset + idleSpin - currTheta) * 0.06;
        currPhi += (targetCam.phi + dragPhiOffset - currPhi) * 0.06;
        currDist += (targetCam.dist - currDist) * 0.06;

        camera.position.set(
          currDist * Math.sin(currPhi) * Math.sin(currTheta),
          currDist * Math.cos(currPhi),
          currDist * Math.sin(currPhi) * Math.cos(currTheta)
        );
        camera.lookAt(0, 0.55, 0);

        // Story-driven visibility & smooth assembly transitions
        const stageScaleTarget = 1;
        stageGroup.scale.y += (stageScaleTarget - stageGroup.scale.y) * 0.1;

        const showWorkhorse = phase !== 'planning';
        const whTarget = showWorkhorse ? 1 : 0.02;
        workhorseGroup.scale.y += (whTarget - workhorseGroup.scale.y) * 0.1;
        workhorseGroup.visible = workhorseGroup.scale.y > 0.04;

        // Scale visible table clusters dynamically by guest count (4..12 clusters)
        const activePods = Math.max(3, Math.min(12, Math.ceil(gCount / 25)));
        guestClusters.forEach((pod, idx) => {
          pod.visible = idx < activePods;
        });

        // Express 3rd lunch counter & Silent Generator appear during fixing / approved
        const hasFixes = phase === 'fixing' || phase === 'approved';
        expressCounter.visible = hasFixes;
        genGroup.visible = hasFixes;
        if (hasFixes) {
          genGroup.position.y += (0 - genGroup.position.y) * 0.12;
        } else {
          genGroup.position.y = 1.6;
        }

        // Outdoor / Hybrid weather canopy appears during reviewing / fixing / approved
        const needsCanopy = vt === 'Outdoor' || vt === 'Hybrid';
        canopyGroup.visible = needsCanopy && phase !== 'planning';

        // Audit Scanner Ring sweeps vertically during reviewing
        if (phase === 'reviewing') {
          scanRing.visible = true;
          scanRing.position.y = 0.25 + ((Math.sin(t * 2.4) + 1) * 0.5) * 2.2;
          scanMat.color.set('#EA580C');
          scanMat.opacity = 0.85;
        } else if (phase === 'approved') {
          scanRing.visible = true;
          scanRing.position.y = 0.08;
          scanMat.color.set('#22C55E');
          scanMat.opacity = 0.45;
        } else {
          scanRing.visible = false;
        }

        // Risk beacons pulse during reviewing / fixing / warnings
        const showRiskBeacons =
          phase === 'reviewing' || phase === 'fixing' || phase === 'approved_with_warnings';
        alertBeacon.visible = showRiskBeacons;
        alertBeacon2.visible = showRiskBeacons;
        if (showRiskBeacons) {
          alertBeacon.rotation.y = t * 2.2;
          alertBeacon.position.y = 1.1 + Math.sin(t * 4) * 0.14;
          alertBeacon2.rotation.y = -t * 2.2;
          alertBeacon2.position.y = 1.05 + Math.cos(t * 4) * 0.14;
        }

        // Focused generator bay inspection ring
        if (phase === 'reviewing' || phase === 'fixing' || phase === 'approved_with_warnings') {
          genScanRing.visible = true;
          genScanRing.position.y = 0.25 + ((Math.sin(t * 3.1) + 1) * 0.5) * 0.55;
          genRingMat.color.set('#EA580C');
          genRingMat.opacity = 0.85;
        } else if (phase === 'approved') {
          genScanRing.visible = true;
          genScanRing.position.y = 0.14;
          genRingMat.color.set('#22C55E');
          genRingMat.opacity = 0.6;
        } else {
          genScanRing.visible = false;
        }

        // Projector glow intensifies when approved
        screenMat.emissiveIntensity = phase === 'approved' ? 0.65 : 0.3;

        renderer.render(scene, camera);
        scheduleFrame();
      };

      let visibilityObserver;
      if (typeof IntersectionObserver !== 'undefined') {
        visibilityObserver = new IntersectionObserver(
          (entries) => {
            inViewport = Boolean(entries[0]?.isIntersecting);
            if (inViewport) scheduleFrame();
          },
          { threshold: 0.05 }
        );
        visibilityObserver.observe(container);
      }

      const onVisibilityChange = () => {
        if (!document.hidden && inViewport) {
          scheduleFrame();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      scheduleFrame();

      return () => {
        cancelAnimationFrame(frameId);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        visibilityObserver?.disconnect();
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
        resizeObserver?.disconnect();
        disposables.forEach((item) => {
          if (typeof item?.dispose === 'function') item.dispose();
        });
        renderer?.dispose();
      };
    } catch (err) {
      console.warn('3D scene fallback activated:', err);
      queueMicrotask(() => setWebglReady(false));
      return undefined;
    }
  }, [webglReady]);

  const caption = STORY_CAPTIONS[storyPhase] || STORY_CAPTIONS.approved;

  return (
    <div className="bg-sidebar border border-sidebar-surface rounded-lg overflow-hidden shadow-lg flex flex-col">
      {/* Top Architectural Telemetry Header */}
      <div className="px-gutter-md py-gutter-sm border-b border-sidebar-surface flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${caption.color}`}>
            {caption.agent}
          </span>
          <span className="font-mono text-[12px] text-on-sidebar truncate">{eventName}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-sidebar-muted tabular-nums">
          <span>{venueType}</span>
          <span>·</span>
          <span>{Number(guests || 0).toLocaleString('en-IN')} guests</span>
          {interactiveHint && webglReady && (
            <span className="hidden sm:inline text-primary-container bg-sidebar-surface px-2 py-0.5 rounded-full">
              {isDragging ? 'Orbiting…' : 'Drag 3D view'}
            </span>
          )}
        </div>
      </div>

      {/* 3D WebGL Viewport (or clean SVG fallback) */}
      <div className={`relative w-full ${heightClass} bg-sidebar select-none`}>
        {webglReady ? (
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            role="img"
            aria-label={`Interactive 3D event venue model for ${eventName}: ${caption.title}`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-gutter-lg text-center text-on-sidebar">
            <span className="material-symbols-outlined text-4xl text-primary mb-2" aria-hidden="true">
              view_in_ar
            </span>
            <p className="font-headline text-title-md">{caption.title}</p>
            <p className="font-body text-body-md text-sidebar-muted max-w-md mt-1">{caption.text}</p>
          </div>
        )}

        {/* Color Legend + Optional Floating Donut Telemetry Card */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-3 px-2.5 py-1 rounded-md bg-sidebar/85 border border-sidebar-surface backdrop-blur-sm text-[11px] font-mono text-sidebar-muted">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-agent-mastermind" /> Stage
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-agent-workhorse" /> Ops &amp; Catering
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-agent-advocate" /> Risk Scan
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-approved" /> Backup &amp; Verified
            </span>
          </div>

          {showBudgetOverlay && (
            <div className="hidden sm:flex items-center gap-3 px-3 py-2.5 rounded-lg bg-surface-container-lowest/95 border border-outline-variant shadow-xl backdrop-blur-sm text-on-surface shrink-0">
              <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true" className="shrink-0">
                <circle cx="23" cy="23" r="16" fill="none" stroke="#E2E8F0" strokeWidth="7" />
                <circle
                  cx="23"
                  cy="23"
                  r="16"
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="7"
                  strokeDasharray="38 101"
                  strokeDashoffset="25"
                />
                <circle
                  cx="23"
                  cy="23"
                  r="16"
                  fill="none"
                  stroke="#14B8A6"
                  strokeWidth="7"
                  strokeDasharray="35 101"
                  strokeDashoffset="-14"
                />
                <circle
                  cx="23"
                  cy="23"
                  r="16"
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth="7"
                  strokeDasharray="24 101"
                  strokeDashoffset="-50"
                />
              </svg>
              <div className="flex flex-col gap-1 min-w-[106px]">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-on-surface-variant tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-agent-mastermind" />
                  <span>₹80,000 cap</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-on-surface-variant tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-agent-workhorse" />
                  <span>5% reserve</span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-full font-label text-[10px] ${
                    storyPhase === 'approved'
                      ? 'bg-success-container text-on-success-container'
                      : storyPhase === 'reviewing' || storyPhase === 'approved_with_warnings'
                      ? 'bg-agent-advocate-container text-on-agent-advocate-container'
                      : 'bg-primary-container text-on-primary-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                    {storyPhase === 'approved'
                      ? 'check_circle'
                      : storyPhase === 'reviewing'
                      ? 'policy'
                      : 'autorenew'}
                  </span>
                  {storyPhase === 'approved'
                    ? 'Approved'
                    : storyPhase === 'reviewing'
                    ? 'Risk Scan'
                    : storyPhase === 'fixing'
                    ? 'Fixing Step'
                    : storyPhase === 'building'
                    ? 'Building Ops'
                    : 'Architecting'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {showCaption && (
        <div className="px-gutter-md py-gutter-sm bg-sidebar-surface/70 border-t border-sidebar-surface">
          <p className="font-label text-label-md text-on-sidebar">{caption.title}</p>
          <p className="font-body text-xs text-sidebar-muted mt-0.5">{caption.text}</p>
        </div>
      )}
    </div>
  );
}
