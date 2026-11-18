class WebEngine {

    static sceneBindGroupLayout = null;
    static DEFERRED_TARGET_0 = 0;
    static DEFERRED_TARGET_1 = 1;
    static DEFERRED_TARGET_2 = 2;
    static DEFERRED_TARGET_D = 3;
    static EFFECT_PING = 4;
    static EFFECT_PONG = 5;

    constructor (canvas){
        this._canvas = canvas;
        this._adapter = undefined;
        this._device = undefined;
        this._context = undefined;

        this.renderScale = 1.0;//0.25;

        // this._initWebGPU();
        // this._setupCanvas();

        this._camera = new Camera();

        this.pipelines = {};
        this.meshes = [];
        this.meshData = [];

        this.vertexBufferSize = 20*1024; // 20KB  // 1024 * 1024; // 1MB
        this.objectDataStorageBufferSize = 20*1024; // 20KB  // 1024 * 1024; // 1MB
        this.objectDataStorageBufferBlockSize = 24; // must be multiple of 4
        this.globalUniformBufferSize = 32 * Float32Array.BYTES_PER_ELEMENT; // 32 floats for global uniforms

        this.GPUBuffers = {};
        this.debugInfo = {
            debugMemoryBuffers: {},
            meshDraws: 0,
            meshCount: 0,
            lightDraws: 0,
            lightCount: 0,
        }
        // this._setupBuffers();

        this.deferredRenderTargets = [];
        this.deferredRenderTargetDescriptors = [
            {name:'diffuse', targetIndex: 0, channels: 'rgb' },
            {name:'roughness', targetIndex: 0, channels: 'a' },

            {name:'normal', targetIndex: 1, channels: 'rg' },
            {name:'displacement', targetIndex: 1, channels: 'ba' },

            {name:'emissive', targetIndex: 2, channels: 'r' },
            {name:'metallic', targetIndex: 2, channels: 'g' },
            {name:'specular', targetIndex: 2, channels: 'b' },
            {name:'depth', targetIndex: 3, channels: 'r' },
        ];
        // this.outputDepthTargetView = null; //this.outputDepthTarget.texture.createView();

        // this.objectDataStorageBuffer = null;
        // this.objectDataStorageBufferPacker = new MemoryAutopacker(this.objectDataStorageBufferSize);
        // this.objectDataStorageBufferBlockSize = 256;

        this.deferredRenderDescriptor = {
            colorAttachments: [
            { // deferredTarget0
                view: undefined,
                clearValue: [1.0, 1.0, 1.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
            },
            { // deferredTarget1
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
            },
            { // deferredTarget2
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
            },
            ],
            depthStencilAttachment: {
                view: undefined,
                depthClearValue: 1,
                depthLoadOp: 'clear',
                depthStoreOp: 'store',

                stencilReadOnly: true,
            },
        };

        this.sceneBindGroup = null;

        this.lights = [];
        this.renderProcesses = {
            "clearLightTarget": null,
        };
        this.effects = [];//new DeferredCompositeEffect("deferredComposite",this, ShaderStore.shaders['deferredCompositeShader'])];

        this._lastDrawTime = performance.now();
        this._frameTimes = [];
        this._fps = 0;

        this.resizeFreeze = false;
        this.resizeTimeout = null;
    }


    async setup(){
        await this._initWebGPU();
        this._setupCanvas();
        this._setupBuffers();

        this._canvas.width = this._canvas.clientWidth * this.renderScale;
        this._canvas.height = this._canvas.clientHeight * this.renderScale;

        this._setupRenderTargets();

        this._setupSceneBindGroup();

        // this.outputDepthTargetView = this.outputDepthTarget.texture.createView();
        ShaderStore.loadAllShaders(this);
        PlaceholderTextures.buildPlaceholderTextures(this);

        this._setupLights();
        this._setupRenderProcesses();
        this._setupEffects();


        // for(const effect of this.effects){
        //     console.log('effect', effect.name, effect);
        //     effect.build(); // Hacky fix, need to rework setup so stuff work in the right order.
        // }
    }

    _enlargeObjectDataStorageBuffer(){
        const newSize = this.objectDataStorageBufferSize * 2;
        const newBuffer = this._device.createBuffer({
            label: `Global Object Storage Buffer`,
            size: Math.max(128, newSize),
            usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        });

        // Copy data from the old buffer to the new buffer
        const commandEncoder = this._device.createCommandEncoder();
        commandEncoder.copyBufferToBuffer(this.objectDataStorageBuffer, 0, newBuffer, 0, this.objectDataStorageBufferSize);
        this._device.queue.submit([commandEncoder.finish()]);

        // Update the reference to the new buffer and its size
        this.objectDataStorageBuffer.destroy();
        this.objectDataStorageBuffer = newBuffer;
        this.objectDataStorageBufferSize = newSize;

        // expand packer with the new size
        this.objectDataStorageBufferPacker.expand(newSize);
    }


    async _initWebGPU(){
        this._adapter = await navigator.gpu?.requestAdapter();
        this._device = await this._adapter?.requestDevice();
        if (!this._device) {
            throw new Error('Browser does not support WebGPU');
            return;
        }
        this._presentationFormat = navigator.gpu.getPreferredCanvasFormat();
    }

    _setupCanvas(){
        this._context = this._canvas.getContext('webgpu');
        this._context.configure({
            device: this._device,
            format: this._presentationFormat,
        });

        this.camera.updateAspectRatio(this._canvas.clientWidth, this._canvas.clientHeight);

        window.addEventListener('resize', () => this._onCanvasResize());
    }
    
    renderWidth(){
        return this._canvas.width
    }
    renderHeight(){
        return this._canvas.height;
    }

    _onCanvasResize(){
        if(this.resizeTimeout !== null){
            window.clearTimeout(this.resizeTimeout);
        }

        this.resizeTimeout = window.setTimeout((() => {
            this._canvas.width = this._canvas.clientWidth * this.renderScale;
            this._canvas.height = this._canvas.clientHeight * this.renderScale;

            for(const renderTarget of this.deferredRenderTargets){
                renderTarget.resize(this.renderWidth(), this.renderHeight());
            }

            this._updateRenderTargetViews();

            this.camera.updateAspectRatio(this._canvas.clientWidth, this._canvas.clientHeight);

            for(let effect of this.effects){
                effect.onResize(this);
            }
            for(let light of this.lights){
                light.effect.onResize(this);
                light.targetView = this.deferredRenderTargets[WebEngine.EFFECT_PING].view;
                light.stencilView = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;
            }

            for (let process in this.renderProcesses) {
                this.renderProcesses[process].onResize(this);
            }

            window.clearTimeout(this.resizeTimeout);
            window.setTimeout((() => { this.resizeFreeze = false; }).bind(this), 10);
        }).bind(this), 200);
        

        this.resizeFreeze = true;
    }

    _setupBuffers(){
        this._addBuffer('positions', this.vertexBufferSize, Float32Array, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST);
        this._addBuffer('normals', this.vertexBufferSize, Float32Array, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST);
        this._addBuffer('uvs', this.vertexBufferSize, Float32Array, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST);
        this._addBuffer('indices', this.vertexBufferSize, Uint16Array, GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST);
        this._addBuffer('uniforms', this.objectDataStorageBufferSize, Float32Array, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);

        this.GPUBuffers['sceneUniforms'] = new StandardBuffer('sceneUniforms', this._device, this.globalUniformBufferSize, Float32Array, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);

        // this.objectDataStorageBufferBlockSize = Math.max(64, this._device.limits.minStorageBufferOffsetAlignment);
    }

    _setupRenderTargets(){
        // this.deferredRenderTargets = [
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_0] = new RenderTexture("deferredTarget0", {width: this.renderWidth(), height: this.renderHeight()}, 'rgba8unorm', this),
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_1] = new RenderTexture("deferredTarget1", {width: this.renderWidth(), height: this.renderHeight()}, 'rgba16float', this),
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_2] = new RenderTexture("deferredTarget2", {width: this.renderWidth(), height: this.renderHeight()}, 'rgba8unorm', this),
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D] = new DepthTexture("deferredTargetD", {width: this.renderWidth(), height: this.renderHeight()}, this),

        this.deferredRenderTargets[WebEngine.EFFECT_PING] = new RenderTexture("effectPing", {width: this.renderWidth(), height: this.renderHeight()}, 'rgba16float', this),
        this.deferredRenderTargets[WebEngine.EFFECT_PONG] = new RenderTexture("effectPong", {width: this.renderWidth(), height: this.renderHeight()}, 'rgba16float', this),
        // ]

        this._updateRenderTargetViews();
    }

    _updateRenderTargetViews(){
        this.deferredRenderDescriptor.colorAttachments[0].view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_0].view;
        this.deferredRenderDescriptor.colorAttachments[1].view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_1].view;
        this.deferredRenderDescriptor.colorAttachments[2].view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_2].view;
        this.deferredRenderDescriptor.depthStencilAttachment.view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;
    }

    _setupSceneBindGroup(){
        if(!WebEngine.sceneBindGroupLayout){
            WebEngine.sceneBindGroupLayout = this._device.createBindGroupLayout({
                label: "Global Bind Group Layout",
                entries: [
                    {
                        binding: 0,
                        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                        buffer: { type: "uniform" }
                    },
                    {
                        binding: 1,
                        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                        buffer: { type: "read-only-storage" }
                    }
                ],
            });
        }

        this.sceneBindGroup = this._device.createBindGroup({
            layout: WebEngine.sceneBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: { buffer: this.GPUBuffers['sceneUniforms'].buffer }
                },
                {
                    binding: 1,
                    resource: { buffer: this.GPUBuffers['uniforms'].buffer }
                }
            ]
        });
    }

    _setupRenderProcesses(){
        this.renderProcesses["clearLightTarget"] = new ClearEffect("clearLightTarget", this, this.deferredRenderTargets[WebEngine.EFFECT_PING]);
    }

    _setupEffects(){
        // Effect.buildBuffers(this);

        for(const effect of this.effects){
            effect.setup();
        }

        const smaaEffect = new SMAAEffect("smaa", this, ShaderStore.shaders['SMAAEffectShader']);
        smaaEffect.setup(this.deferredRenderTargets[WebEngine.EFFECT_PING], this.deferredRenderTargets[WebEngine.EFFECT_PONG]);
        this.effects.push(smaaEffect);

        const outputEffect = new OutputEffect("output",this, ShaderStore.shaders['outputEffectShader'])
        outputEffect.setup(this.deferredRenderTargets[WebEngine.EFFECT_PONG]);
        this.effects.push(outputEffect);
    }

    _setupLights(){
        console.log("Setting up lights", this.deferredRenderTargets);
        for(const light of this.lights){
            light.setup();
        }
    }

    _addBuffer(name, size, Type, usage){
        this.GPUBuffers[name] = new AutopackBuffer(name, this._device, size, Type, usage);
        const debug = new DebugMemoryBuffer(name, size);
        this.GPUBuffers[name].debugger = debug;
        this.debugInfo.debugMemoryBuffers[name] = debug;
    }

    get presentationFormat(){
        return this._presentationFormat;
    }

    get device(){
        return this._device;
    }

    get context(){
        return this._context;
    }

    get canvas(){
        return this._canvas;
    }

    set canvas(canvas){
        this._canvas = canvas;
        this._setupCanvas();
    }

    set camera(camera){
        this._camera = camera;
    }

    get camera(){
        return this._camera;
    }

    _writeToBuffer(name, data, offset = 0){
        this.GPUBuffers[name].write(data, offset);
    }

    addMesh(mesh){
        this.meshes.push(mesh);
        if(!this.getMeshDataLoaded(mesh.meshData)){
            this.addMeshData(mesh.meshData);
        }

        mesh.uniformIndex = this._allocateDataBuffer(mesh.name, mesh.uniformLength);
        this._writeMeshTransformToDataBuffer(mesh);

        this.sortMeshes();
    }

    removeMesh(mesh){
        this._deallocateDataBuffer(mesh.uniformIndex, mesh.uniformLength);
        const index = this.meshes.indexOf(mesh);
        if (index > -1) {
            this.meshes.splice(index, 1);
            if(!this.meshes.some(m => m.meshData === mesh.meshData)){
                this.removeMeshData(mesh.meshData);
            }
        }
    }
    
    addLight(light){
        light.uniformIndex = this._allocateDataBuffer(light.name, light.uniformLength);
        this._writeLightTransformToDataBuffer(light);
        if(!this.getMeshDataLoaded(light.meshData)){
            this.addMeshData(light.meshData);
        }
        light.targetView = this.deferredRenderTargets[WebEngine.EFFECT_PING].view;
        light.stencilView = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;
        this.lights.push(light);
    }

    removeLight(light){
        this._deallocateDataBuffer(light.uniformIndex, light.uniformLength);
        const index = this.lights.indexOf(light);
        if (index > -1) {
            this.lights.splice(index, 1);
        }
    }

    getMeshDataLoaded(meshData){
        return this.meshData.includes(meshData);
    }

    sortMeshes(){
        this.meshes.sort(this._meshSortFunction);
    }

    _meshSortFunction(a, b){
        return a.renderPriority - b.renderPriority + (a.meshData.id - b.meshData.id) * 0.0001; // Sort by renderPriority, then by meshData id
    }

    addMeshData(meshData){
        this.meshData.push(meshData);

        const positions = meshData._positions;
        const indices = meshData._indices;
        const normals = meshData._normals;
        const uvs = meshData._uvs;

        const positionIndex = this.GPUBuffers.positions.allocate(Math.max(128, positions.length), meshData.name);
        const normalIndex = normals ? this.GPUBuffers.normals.allocate(Math.max(128, normals.length), meshData.name) : null;
        const uvIndex = uvs ? this.GPUBuffers.uvs.allocate(Math.max(128, uvs.length), meshData.name) : null;
        const indexIndex = this.GPUBuffers.indices.allocate(Math.max(128, indices.length), meshData.name);

        if(positionIndex == -1 || indexIndex == -1 || (normals && normalIndex == -1) || (uvs && uvIndex == -1)){
            throw new Error("Not enough space in buffer to allocate mesh data.");
        }

        console.log(`Adding mesh data: ${meshData.name}. Position index: ${positionIndex}, position Length: ${positions.length}`);
        this._writeToBuffer('positions', positions, positionIndex);
        meshData.indexes.positions = positionIndex;

        if(normals){
            this._writeToBuffer('normals', normals, normalIndex);
            meshData.indexes.normals = normalIndex;
        }
        if(uvs){
            this._writeToBuffer('uvs', uvs, uvIndex);
            meshData.indexes.uvs = uvIndex;
        }

        this._writeToBuffer('indices', indices, indexIndex);
        meshData.indexes.indices = indexIndex;

        console.log(`Mesh ${meshData.name} added. Position index: ${positionIndex}, Normal index: ${normalIndex}, UV index: ${uvIndex}, Index index: ${indexIndex}`);
        
    }

    removeMeshData(meshData){
        const index = this.meshData.indexOf(meshData);
        if (index > -1) {
            this.meshData.splice(index, 1);

            const positions = meshData._positions;
            const indices = meshData._indices;
            const normals = meshData._normals;
            const uvs = meshData._uvs;

            this.GPUBuffers.positions.deallocate(meshData.indexes.positions, positions.length);
            if(normals){
                this.GPUBuffers.normals.deallocate(meshData.indexes.normals, normals.length);
            }
            if(uvs){
                this.GPUBuffers.uvs.deallocate(meshData.indexes.uvs, uvs.length);
            }
            this.GPUBuffers.indices.deallocate(meshData.indexes.indices, indices.length);
        }
    }

    _allocateDataBuffer(name, length=0){
        const size = length || this.objectDataStorageBufferBlockSize;
        return this.GPUBuffers.uniforms.allocate(size, name);
    }

    _deallocateDataBuffer(index, length=0){
        const size = length || this.objectDataStorageBufferBlockSize;
        return this.GPUBuffers.uniforms.deallocate(index, size);
    }

    _writeMeshTransformToDataBuffer(mesh){
        const index = mesh.uniformIndex;
        const world = mesh.getWorldMatrix();
        const worldNormal = glMatrix.mat4.create();
        glMatrix.mat4.invert(worldNormal, world);
        glMatrix.mat4.transpose(worldNormal, worldNormal);
        // last row of world matrix is always just [0,0,0,1], and normal matrix is 3x3 anyway
        // const data = new Float32Array([...world.subarray(0, 12), ...worldNormal.subarray(0, 12)]);
        // const data = new Float32Array([...world, ...worldNormal.subarray(0, 12)]);
        this._writeToBuffer('uniforms', [...world, ...worldNormal.subarray(0, 12)], index);
    }

    _writeLightTransformToDataBuffer(light){
        const index = light.uniformIndex;
        // const data = new Float32Array(light.getUniformBuffer());
        this._writeToBuffer('uniforms', light.getUniformBuffer(), index);
    }

    createPipeline(label, configuration){
        configuration.label = label;
        const pipeline = this._device.createRenderPipeline(configuration);
        this.pipelines[label] = pipeline;
        return pipeline;
    }

    getPipeline(label){
        return this.pipelines[label];
    }

    render(){
        if(this.resizeFreeze){
            return;
        }
        this._updateGlobalUniforms();
        // this._updateRenderTargetViews();

        // const colorTexture = this._context.getCurrentTexture();
        const renderPassDescriptor = this.deferredRenderDescriptor;
        // renderPassDescriptor.colorAttachments[3].view = colorTexture.createView();

        const commandEncoder = this._device.createCommandEncoder();
        const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);


        this._bindSceneData(passEncoder);

        this.debugInfo.meshCount = this.meshes.length;
        this.debugInfo.meshDraws = 0;
        for(const mesh of this.meshes){
            if(this._shouldCull(mesh)){
                continue;
            }
            this.debugInfo.meshDraws ++;
            this._renderMesh(mesh, passEncoder);
        }
        // console.log(`Drew: ${drawn}/${this.meshes.length}`);

        passEncoder.end();

        this._renderLights(commandEncoder);

        this._renderEffects(commandEncoder);

        this._device.queue.submit([commandEncoder.finish()]);

        // FPS calculation
        const now = performance.now();
        const deltaTime = now - this._lastDrawTime;
        this._lastDrawTime = now;

        this._frameTimes.push(deltaTime);
        if (this._frameTimes.length > 5) {
            this._frameTimes.shift(); // Keep only the last 5 frame times
        }

        // Calculate the average frame time
        const avgFrameTime = this._frameTimes.reduce((sum, time) => sum + time, 0) / this._frameTimes.length;
        this._fps = 1000 / avgFrameTime;

    }

    _updateGlobalUniforms(){
        const globalUniformData = new Float32Array(32); // Assuming we need 16 floats for the viewProj matrix
        const viewProj = this._camera.getViewProjectionMatrix();
        globalUniformData.set(viewProj, 0);

        const worldInverse = this._camera.getInverseViewProjectionMatrix();
        globalUniformData.set(worldInverse, 16); 

        // this._device.queue.writeBuffer(this.globalUniformBuffer, 0, globalUniformData);
        this.GPUBuffers['sceneUniforms'].write(globalUniformData, 0);
    }

    _bindSceneData(passEncoder){
        // Bind the global data buffer to the pipeline
        passEncoder.setBindGroup(0, this.sceneBindGroup);
    }

    _shouldCull(mesh){
        const frustum = this.camera.frustum;
        const bounds = mesh.bounds;
        if(!bounds){ return false; }
        const intersects = BoundingIntersections.FrustumIntersection(bounds, frustum);
        return !intersects; // If the mesh intersects the frustum, it should not be rendered
    }

    _renderMesh(mesh, passEncoder){
        const material = mesh.material;
        const pipeline = material.pipeline; //this.pipelines['testPipeline'];//this.getPipeline(mesh.material.pipelineLabel);
        passEncoder.setPipeline(pipeline);

        // mesh.rotation = glMatrix.quat.fromEuler(glMatrix.quat.create(), performance.now() / 1000 * 22, performance.now() / 1000 * 30, 0);
        // mesh.scale = glMatrix.vec3.fromValues(0.2, 0.2, 0.2);
        // mesh.dirtyTransform();
        this._writeMeshTransformToDataBuffer(mesh);

        // material.updateUniforms();
        // material._buildBindGroup();
        

        passEncoder.setBindGroup(1, material.bindGroup);
        // Set vertex buffers
        passEncoder.setVertexBuffer(0, this.GPUBuffers['positions'].buffer, mesh.meshData.indexes.positions * Float32Array.BYTES_PER_ELEMENT);
        if(mesh.meshData._normals){
            passEncoder.setVertexBuffer(1, this.GPUBuffers['normals'].buffer, mesh.meshData.indexes.normals * Float32Array.BYTES_PER_ELEMENT);
        }
        if(mesh.meshData._uvs){
            passEncoder.setVertexBuffer(2, this.GPUBuffers['uvs'].buffer, mesh.meshData.indexes.uvs * Float32Array.BYTES_PER_ELEMENT);
        }

        // Set index buffer
        passEncoder.setIndexBuffer(this.GPUBuffers['indices'].buffer, 'uint16', mesh.meshData.indexes.indices * Uint16Array.BYTES_PER_ELEMENT);

        // Draw the mesh
        // passEncoder.drawIndexed(mesh.meshData._indices.length);
        // passEncoder.draw(mesh.meshData._indices.length, 1, 0, mesh.uniformIndex);

        passEncoder.drawIndexed(mesh.meshData.indexCount, 1, 0, 0, mesh.uniformIndex/4); // Divide by 4 because it is indexed by blocks of vec4s
    }

    _renderLights(commandEncoder){
        this.renderProcesses["clearLightTarget"].render(commandEncoder, this);
        // const passEncoder = commandEncoder.beginRenderPass(
        // {
        //     colorAttachments: [
        //     { // renderView
        //         view: this.deferredRenderTargets[4].view,
        //         clearValue: [0.0, 0.0, 0.0, 1.0],
        //         loadOp: 'clear',
        //         storeOp: 'store',
        //     }
        //     ]
        // }
        // );
        this.debugInfo.lightCount = this.lights.length;
        this.debugInfo.lightDraws = 0;
        for(const light of this.lights){
            // light.effect.updateUniforms();
            this._writeLightTransformToDataBuffer(light);
            // light.renderWithPass(passEncoder, this, this.globalBindGroup);
            light.render(commandEncoder, this, this.sceneBindGroup);
            this.debugInfo.lightDraws ++;
        }
        // passEncoder.end();
    }

    _renderEffects(commandEncoder){

        for(const effect of this.effects){
            effect.render(commandEncoder, this, this.sceneBindGroup);
            // effect.onRender(this);
            
            // const passEncoder = commandEncoder.beginRenderPass(effect.renderDescriptor);
            // const pipeline = effect.pipeline;

            // passEncoder.setPipeline(pipeline);

            // passEncoder.setBindGroup(0, effect.bindGroup);


            // passEncoder.draw(3);

            // passEncoder.end();

        }
    }

    getFPS(){
        return this._fps;
    }

}