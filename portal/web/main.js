/**
 * @import * as glMatrix from 'gl-matrix';
 */



async function main() {
canvas = document.getElementById("renderCanvas");

const engine = new PortalEngine(canvas);
window.engine = engine;

const havok = await PhysicsLoader.loadHavok();
window.havok = havok;

console.log(havok);
const physics = new HavokPlugin(havok);
window.physics = physics;
engine.setPhysics(physics);
physics.setGravity(glMatrix.vec3.fromValues(0, -9.8, 0));



await engine.setup();
await SMAAEffect.loadTextures(engine);

const player = new Player(engine);
window.player = player;
player.bindMouseEvents(canvas);
engine.camera = player.camera;
// player.setPosition(-5, -1, -12);
player.setPosition(0, 2.6, 0);
player.camera.setCameraRotation(-0.08, -2.64);

// console.log("Setting up Physics")
// testBody = new PhysicsBody(new TransformNode(), PhysicsMotionType.DYNAMIC, false, physics);
// console.log("Physics test ready")

// const glbNodes = await GLBLoader.loadBase64Async(window.demoMeshv2Glb, engine);
// const glbNodes = await GLBLoader.loadZLibAsync(window.assets['demoMesh'], engine);
const [buttonModes, cubeNodes, doorNodes, portalNodes] = await Promise.all([
    ButtonEntity.load(engine),
    CubeEntity.load(engine),
    DoorEntity.load(engine),
    PortalEntity.load(engine),
]);
// for (const node of buttonModes) {
//     engine.addMesh(node);
// }
// for (const node of cubeNodes) {
//     engine.addMesh(node);
// }
// for (const node of doorNodes) {
//     engine.addMesh(node);
// }
// for (const node of level1Nodes) {
//   if(node.name.includes("Spawner") || 
//      node.name.includes("gi-") || 
//      node.name.includes("Collider")){
//     continue;
//   }
//     engine.addMesh(node);
// }
const level = new Level1(engine);
window.level = level;
await level.load();


light = new PointLight("pointLight1", engine, {intensity: 1.5, color: [1.0, 1.0, 1.0], range: 15.0}); // 2.1
light.setup();
light.position = glMatrix.vec3.fromValues(0, 4, 0);
engine.addLight(light);

portalLight = new RingLight('tpl', engine, {intensity: 0.05, color: [1,0,0], range: 8, volumeResolution: 3});
portalLight.setRotation(glMatrix.quat.fromEuler(glMatrix.quat.create(),-90,90,0));
portalLight.setPosition(8.5,1.8,1);
portalLight.setup();
engine.addLight(portalLight);


colored = [];
for (let i = 0; i < 5; i++) {
  let light2 = new PointLight("pointLight"+(i+1), engine, {intensity: 0.6, color: [Math.random(), Math.random(), Math.random()], range: 5.0});
  light2.position = glMatrix.vec3.fromValues(1.5, 0, 1.0);
  light2.setup();
  engine.addLight(light2);
  colored.push(light2);
}

debugPanel = new DebugPanel(document.body);
performanceSection = debugPanel.addSection(new DebugSection("Performance"));
performanceSection.addItem(new DebugNumber("FPS", () => engine.getFPS().toFixed(2)));
performanceSection.addItem(new DebugNumber("Mesh Draws", () => {return engine.debugInfo.meshDraws+"/"+engine.debugInfo.meshCount}));
performanceSection.addItem(new DebugNumber("Light Draws", () => {return engine.debugInfo.lightDraws+"/"+engine.debugInfo.lightCount}));

memorySection = debugPanel.addSection(new DebugSection("Memory"));
memorySection.addItem(engine.debugInfo.debugMemoryBuffers.normals);
memorySection.addItem(engine.debugInfo.debugMemoryBuffers.positions);
memorySection.addItem(engine.debugInfo.debugMemoryBuffers.uvs);
memorySection.addItem(engine.debugInfo.debugMemoryBuffers.indices);
memorySection.addItem(engine.debugInfo.debugMemoryBuffers.uniforms);

const lightRange = 5;
function render() {
    const time = performance.now() / 1000;

    // light.position = glMatrix.vec3.fromValues(Math.sin(time*0.7) * lightRange, Math.cos(time*1.3) * lightRange, Math.cos(time) * lightRange);

    for (let i = 0; i < colored.length; i++) {
        const light2 = colored[i];
        light2.position = glMatrix.vec3.fromValues(Math.sin(time*0.7 + i) * lightRange, Math.cos(time*1.3 + i) * lightRange, Math.cos(time + i) * lightRange);
    }
    

    // boxMaterial.setUniform("VSUniforms", vsUniforms);
    // boxMaterial.setUniform("FSUniforms", fsUniforms);


    engine.render();
    requestAnimationFrame(render);
}

requestAnimationFrame(render);
}

main().catch((error) => {
  console.error(error);
});
