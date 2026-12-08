/**
 * @import * as glMatrix from 'gl-matrix';
 */



async function main() {
canvas = document.getElementById("renderCanvas");
engine = new WebEngine(canvas);

player = new Player(engine);
player.bindMouseEvents(canvas);
engine.camera = player.camera;

havok = await PhysicsLoader.loadHavok();

await engine.setup();
await SMAAEffect.loadTextures(engine);

// const glbNodes = await GLBLoader.loadBase64Async(window.demoMeshv2Glb, engine);
// const glbNodes = await GLBLoader.loadZLibAsync(window.assets['demoMesh'], engine);
const [buttonModes, cubeNodes, doorNodes] = await Promise.all([
    ButtonEntity.load(engine),
    CubeEntity.load(engine),
    DoorEntity.load(engine),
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
level = new Level1(engine);
await level.load();

engine.camera.position = glMatrix.vec3.fromValues(1, 4, 5);
engine.camera.lookAt(glMatrix.vec3.fromValues(0, 0, 0));


light = new PointLight("pointLight1", engine, {intensity: 1.5, color: [1.0, 1.0, 1.0], range: 15.0});
light.setup();
light.position = glMatrix.vec3.fromValues(0, 4, 0);
engine.addLight(light);

colored = [];
for (let i = 0; i < 5; i++) {
  let light2 = new PointLight("pointLight"+(i+1), engine, {intensity: 0.5, color: [Math.random(), Math.random(), Math.random()], range: 5.0});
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
