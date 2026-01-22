import * as THREE from 'three';

// --- Configuration ---
const CONFIG = {
    turnSpeed: 1.0,  // Radians per second
    rollSpeed: 2.0,
    minSpeed: 0,
    maxSpeed: 200,   // "km/h" roughly mapping to units/sec
    accel: 50,       // Speed units per second
    decel: 10,       // Natural drag
    cameraDistance: 10,
    cameraHeight: 3
};

// --- Global State ---
const state = {
    input: {
        pitchUp: false,    // W
        pitchDown: false,  // S
        yawLeft: false,    // A
        yawRight: false,   // D
        rollLeft: false,   // Q
        rollRight: false,  // E
        throttleUp: false, // Shift
        throttleDown: false // Ctrl
    },
    speed: 0,
    planePosition: new THREE.Vector3(0, 50, 0), // Start in air
    maxTilt: Math.PI / 4
};

// --- Setup Three.js ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Sky Blue
scene.fog = new THREE.Fog(0x87CEEB, 100, 1000);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(50, 100, 50);
scene.add(dirLight);

// --- Environment ---
const gridHelper = new THREE.GridHelper(2000, 50, 0x555555, 0xbbbbbb);
scene.add(gridHelper);

const planeGeometry = new THREE.PlaneGeometry(2000, 2000);
const planeMaterial = new THREE.MeshBasicMaterial({ color: 0x228B22 }); // Grass Green
const ground = new THREE.Mesh(planeGeometry, planeMaterial);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.1; // Slightly below grid
scene.add(ground);

// --- Airplane Model ---
const airplane = new THREE.Group();
airplane.position.copy(state.planePosition);

// Fuselage
const fuselageGeo = new THREE.BoxGeometry(1, 1, 4);
const fuselageMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
const fuselage = new THREE.Mesh(fuselageGeo, fuselageMat);
airplane.add(fuselage);

// Wings
const wingGeo = new THREE.BoxGeometry(6, 0.2, 1.5);
const wingMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const wings = new THREE.Mesh(wingGeo, wingMat);
wings.position.set(0, 0, 0.5);
airplane.add(wings);

// Tail
const tailGeo = new THREE.BoxGeometry(2, 0.2, 1);
const tail = new THREE.Mesh(tailGeo, wingMat);
tail.position.set(0, 0.5, 1.8);
airplane.add(tail);

const rudderGeo = new THREE.BoxGeometry(0.2, 1, 1);
const rudder = new THREE.Mesh(rudderGeo, wingMat);
rudder.position.set(0, 0.5, 1.8);
airplane.add(rudder);

// Propeller
const propGeo = new THREE.BoxGeometry(2.5, 0.1, 0.2);
const propMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
const propeller = new THREE.Mesh(propGeo, propMat);
propeller.position.set(0, 0, -2.1);
airplane.add(propeller);

scene.add(airplane);


// --- Controls ---
window.addEventListener('keydown', (e) => {
    switch (e.key.toLowerCase()) {
        case 'w': state.input.pitchDown = true; break; // Inverted flight controls usually: W = Nose Down (Pitch Down) -> Actually effectively user said W/S Pitch (Up/Down). Let's stick to standard gaming: W = Forward/Down or Up? in flight sims W is often Pitch Down (control stick forward). Let's assume W = Pitch Down, S = Pitch Up. Wait, user said W/S: Pitch(Up/Down). Let's map W -> Pitch Down, S -> Pitch Up for stick logic. Or W -> Up. Let's do W = Pitch Down (Nose Down), S = Pitch Up (Nose Up).
        // Let's re-read user request: "W/S: 피치(위/아래)". Usually W means "Go Up" in simple games, but in Flight Sim "W" (Stick Push) is Nose Down.
        // Let's implement Gaming Standard: W = Pitch Down, S = Pitch Up.
        // Or Arcade Standard: W = Pitch Up, S = Pitch Down.
        // Let's try Arcade Standard as it's "beginner level". W = Nose Up (Pitch Up).
        case 'w': state.input.pitchUp = true; break;
        case 's': state.input.pitchDown = true; break;
        case 'a': state.input.yawLeft = true; break;
        case 'd': state.input.yawRight = true; break;
        case 'q': state.input.rollLeft = true; break;
        case 'e': state.input.rollRight = true; break;
        case 'shift': state.input.throttleUp = true; break;
        case 'control': state.input.throttleDown = true; break;
        case 'r': resetGame(); break;
    }
});

window.addEventListener('keyup', (e) => {
    switch (e.key.toLowerCase()) {
        case 'w': state.input.pitchUp = false; break;
        case 's': state.input.pitchDown = false; break;
        case 'a': state.input.yawLeft = false; break;
        case 'd': state.input.yawRight = false; break;
        case 'q': state.input.rollLeft = false; break;
        case 'e': state.input.rollRight = false; break;
        case 'shift': state.input.throttleUp = false; break;
        case 'control': state.input.throttleDown = false; break;
    }
});

function resetGame() {
    state.speed = 0;
    airplane.position.set(0, 50, 0);
    airplane.rotation.set(0, 0, 0);
}

// --- Game Loop ---
const clock = new THREE.Clock();
const hudSpeed = document.getElementById('speed');

function update(dt) {
    if (dt > 0.1) dt = 0.1; // Cap dt for lagging

    // Throttle
    if (state.input.throttleUp) state.speed += CONFIG.accel * dt;
    if (state.input.throttleDown) state.speed -= CONFIG.accel * dt;
    // Natural drag
    // state.speed -= CONFIG.decel * dt; 
    
    // Clamp speed
    state.speed = Math.max(CONFIG.minSpeed, Math.min(CONFIG.maxSpeed, state.speed));

    // Rotation
    // Local rotation axes
    // We want to rotate the airplane around its local X, Y, Z axes
    // Pitch (X), Yaw (Y), Roll (Z)
    
    const moveRot = dt * CONFIG.turnSpeed;
    const moveRoll = dt * CONFIG.rollSpeed;

    if (state.input.pitchUp) airplane.rotateX(-moveRot);
    if (state.input.pitchDown) airplane.rotateX(moveRot);
    
    if (state.input.yawLeft) airplane.rotateY(moveRot);
    if (state.input.yawRight) airplane.rotateY(-moveRot);

    if (state.input.rollLeft) airplane.rotateZ(moveRoll);
    if (state.input.rollRight) airplane.rotateZ(-moveRoll);

    // Auto-level Roll (simple stability) when not rolling
    // optional, maybe too complex for simple sim. Skipping.

    // Move Forward
    // Get forward vector
    const forward = new THREE.Vector3(0, 0, -1);
    forward.applyQuaternion(airplane.quaternion);
    
    airplane.position.addScaledVector(forward, state.speed * dt); // Speed is units/sec? 
    // If 200 km/h ~ 55 m/s. Let's say 1 unit = 1 meter. 
    // So 50 units/sec is fast. We'll stick to arbitrary units.

    // Boundary Floor
    if (airplane.position.y < 2) {
        airplane.position.y = 2;
        // Crash logic could go here, for now just slice along ground
    }

    // Propeller Animation
    propeller.rotation.z += state.speed * dt * 0.5;

    // Camera Chase
    // Calculate ideal camera position (behind and above)
    // Relative offset
    const relativeCameraOffset = new THREE.Vector3(0, CONFIG.cameraHeight, CONFIG.cameraDistance);
    
    // Convert to world coordinates
    const cameraOffset = relativeCameraOffset.applyMatrix4(airplane.matrixWorld);
    
    // Smooth camera follow
    camera.position.lerp(cameraOffset, 0.1);
    
    // Camera look target (ahead of plane)
    const relativeTarget = new THREE.Vector3(0, 0, -10);
    const target = relativeTarget.applyMatrix4(airplane.matrixWorld);
    camera.lookAt(target);

    // Update HUD
    hudSpeed.innerText = `Speed: ${Math.round(state.speed)} km/h`;
}

function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    update(dt);
    renderer.render(scene, camera);
}

// Window Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start
animate();
