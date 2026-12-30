class WebEngine {

    static sceneBindGroupLayout = null;
    static DEFERRED_TARGET_0 = 0;
    static DEFERRED_TARGET_1 = 1;
    static DEFERRED_TARGET_2 = 2;
    static DEFERRED_TARGET_D = 3;
    static EFFECT_PING = 4;
    static EFFECT_PONG = 5;
    static FORWARD_TARGET = 6;

    constructor (canvas){
        this._canvas = canvas;
        this._adapter = undefined;
        this._device = undefined;
        this._context = undefined;
        /** @type {HavokPlugin} */
        this._physics = undefined;

        this.renderScale = 1.0;//0.25;
        this.physicsEnabled = false;

        // this._initWebGPU();
        // this._setupCanvas();

        this._camera = new Camera();

        this.pipelines = {};
        this.nodes = [];
        this.meshes = [];
        this.deferredMeshes = [];
        this.forwardMeshes = [];
        this.lights = [];
        this.materials = [];
        this.meshData = [];

        this.vertexBufferSize = 100*1024; // 100KB  // 1024 * 1024; // 1MB
        this.objectDataStorageBufferSize = 20*1024; // 20KB  // 1024 * 1024; // 1MB
        this.objectDataStorageBufferBlockSize = 28; // must be multiple of 4
        this.globalUniformBufferSize = 16*4 * Float32Array.BYTES_PER_ELEMENT; // 32 floats for global uniforms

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
            label: "EngineDeferredRenderDescriptor",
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

        this.forwardRenderDescriptor = {
            label: "EngineForwardRenderDescriptor",
            colorAttachments: [
            { // deferredTarget0
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 0.0],
                loadOp: 'clear',
                storeOp: 'store',
            },
            ],
            depthStencilAttachment: {
                view: undefined,
                // depthClearValue: 1,
                depthLoadOp: 'load',
                depthStoreOp: 'store',

                stencilReadOnly: true,
            },
        };

        this.sceneBindGroup = null;

        this.renderProcesses = {
            "clearLightTarget": null,
        };
        this.effects = [];//new DeferredCompositeEffect("deferredComposite",this, ShaderStore.shaders['deferredCompositeShader'])];
        this.effectDst = undefined;
        this.effectSrc = undefined;

        this._lastDrawTime = performance.now();
        this._deltaTime = 1;
        this._frameTimes = [];
        this._fps = 0;

        this.resizeFreeze = false;
        this.resizeTimeout = null;

        // Events
        this.onBeforeRender = new Observable("onBeforeRender");
        this.onAfterRender = new Observable("onAfterRender");

        this.keyboardStates = {};
        this.mouseStates = {
            left: 0,
            right: 0,
            middle: 0,
        };
        this._mouseKeys = ['left', 'middle', 'right']

        this._currentEncoderDetails = {
            pipeline: null,
            material: null,
            bindings: null,
            meshData: null,
        }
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
    getPhysics(){
        return this._physics;
    }
    setPhysics(physics){
        if (this._physics){ console.warn("Physics should only be added once")}
        else{
            this._physics = physics;
            this.physicsEnabled = true;
        }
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

        document.addEventListener("keydown", ((e)=>{
            this.keyboardStates[e.key.toLowerCase()] = 1;
        }).bind(this));
        document.addEventListener("keyup", ((e)=>{
            this.keyboardStates[e.key.toLowerCase()] = -1;
        }).bind(this));

        document.addEventListener("mousedown", ((e)=>{
            this.mouseStates[this._mouseKeys[e.button]] = 1;
        }).bind(this));
        document.addEventListener("mouseup", ((e)=>{
            this.mouseStates[this._mouseKeys[e.button]] = -1;
        }).bind(this));
    }
    
    getRenderWidth(){
        return this._canvas.width
    }
    getRenderHeight(){
        return this._canvas.height;
    }
    getDeltaTime(){
        return this._deltaTime;
    }
    getKeyIsDown(key){
        return this.keyboardStates[key] > 0;
    }
    getKeyIsUp(key){
        return this.keyboardStates[key] <= 0;
    }
    getKeyJustPressed(key){
        return this.keyboardStates[key] == 1;
    }
    getKeyJustReleased(key){
        return this.keyboardStates[key] == -1;
    }

    getMouseIsDown(key){
        return this.mouseStates[key] > 0;
    }
    getMouseIsUp(key){
        return this.mouseStates[key] <= 0;
    }
    getMouseJustPressed(key){
        return this.mouseStates[key] == 1;
    }
    getMouseJustReleased(key){
        return this.mouseStates[key] == -1;
    }
    _updateKeys(){
        for(let key in this.keyboardStates){
            const value = this.keyboardStates[key];
            if(value == 1){ this.keyboardStates[key] = 2; }
            if(value == -1){ this.keyboardStates[key] = 0; }
        }
    }
    _updateMouse(){
        for(let key in this.mouseStates){
            const value = this.mouseStates[key];
            if(value == 1){ this.mouseStates[key] = 2; }
            if(value == -1){ this.mouseStates[key] = 0; }
        }
    }

    _onCanvasResize(){
        if(this.resizeTimeout !== null){
            window.clearTimeout(this.resizeTimeout);
        }

        this.resizeTimeout = window.setTimeout((() => {
            this._canvas.width = this._canvas.clientWidth * this.renderScale;
            this._canvas.height = this._canvas.clientHeight * this.renderScale;

            for(const renderTarget of this.deferredRenderTargets){
                renderTarget.resize(this.getRenderWidth(), this.getRenderHeight());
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
        this._addBuffer('positions', this.vertexBufferSize, Float32Array, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC);
        this._addBuffer('normals', this.vertexBufferSize, Float32Array, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST)| GPUBufferUsage.COPY_SRC;
        this._addBuffer('uvs', this.vertexBufferSize, Float32Array, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST| GPUBufferUsage.COPY_SRC);
        this._addBuffer('indices', this.vertexBufferSize, Uint16Array, GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST| GPUBufferUsage.COPY_SRC);
        this._addBuffer('uniforms', this.objectDataStorageBufferSize, Float32Array, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST| GPUBufferUsage.COPY_SRC);

        this.GPUBuffers['sceneUniforms'] = new StandardBuffer('sceneUniforms', this._device, this.globalUniformBufferSize, Float32Array, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);

        this.GPUBuffers['positions'].elementSize = 3;
        this.GPUBuffers['normals'].elementSize = 3;
        this.GPUBuffers['uvs'].elementSize = 2;
        this.GPUBuffers['indices'].elementSize = 1;
        this.GPUBuffers['uniforms'].elementSize = 4;
        // this.objectDataStorageBufferBlockSize = Math.max(64, this._device.limits.minStorageBufferOffsetAlignment);
    }

    _setupRenderTargets(){
        // this.deferredRenderTargets = [
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_0] = new RenderTexture("deferredTarget0", {width: this.getRenderWidth(), height: this.getRenderHeight()}, 'rgba8unorm', this),
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_1] = new RenderTexture("deferredTarget1", {width: this.getRenderWidth(), height: this.getRenderHeight()}, 'rgba16float', this),
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_2] = new RenderTexture("deferredTarget2", {width: this.getRenderWidth(), height: this.getRenderHeight()}, 'rgba8unorm', this),
        this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D] = new DepthTexture("deferredTargetD", {width: this.getRenderWidth(), height: this.getRenderHeight()}, this),

        this.deferredRenderTargets[WebEngine.EFFECT_PING] = new RenderTexture("effectPing", {width: this.getRenderWidth(), height: this.getRenderHeight()}, 'rgba16float', this),
        this.deferredRenderTargets[WebEngine.EFFECT_PONG] = new RenderTexture("effectPong", {width: this.getRenderWidth(), height: this.getRenderHeight()}, 'rgba16float', this),

        this.deferredRenderTargets[WebEngine.FORWARD_TARGET] = new RenderTexture("forwardTarget", {width: this.getRenderWidth(), height: this.getRenderHeight()}, 'rgba8unorm', this),
        // ]
        this.effectSrc = this.deferredRenderTargets[WebEngine.EFFECT_PING];
        this.effectDst = this.deferredRenderTargets[WebEngine.EFFECT_PONG];

        this._updateRenderTargetViews();
    }

    _updateRenderTargetViews(){
        this.deferredRenderDescriptor.colorAttachments[0].view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_0].view;
        this.deferredRenderDescriptor.colorAttachments[1].view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_1].view;
        this.deferredRenderDescriptor.colorAttachments[2].view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_2].view;
        this.deferredRenderDescriptor.depthStencilAttachment.view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;

        this.forwardRenderDescriptor.colorAttachments[0].view = this.deferredRenderTargets[WebEngine.FORWARD_TARGET].view;
        this.forwardRenderDescriptor.depthStencilAttachment.view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;
    }

    _setupSceneBindGroup(){
        if(!WebEngine.sceneBindGroupLayout){
            WebEngine.sceneBindGroupLayout = this._device.createBindGroupLayout({
                label: "Global Bind Group Layout",
                entries: [
                    BindGroupLayouts.Uniform(0),
                    BindGroupLayouts.GlobalUniformBuffer(1)
                ],
            });
        }

        const sceneBindGroupResources = new BindGroupResources();
        sceneBindGroupResources.addBuffer(0, this.GPUBuffers['sceneUniforms'].buffer);
        sceneBindGroupResources.addBuffer(1, this.GPUBuffers['uniforms'].buffer);

        this.sceneBindGroup = this._device.createBindGroup({
            label: "Global Bind Group",
            layout: WebEngine.sceneBindGroupLayout,
            entries: sceneBindGroupResources.getEntries()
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

        this._addEffect(
            (src, dst) => {
                const forwardMergeEffect = new AlphaOverEffect("forwardMerge",this);
                forwardMergeEffect.setup(src, this.deferredRenderTargets[WebEngine.FORWARD_TARGET], dst);
                return forwardMergeEffect;
            },
            (src, dst) => {
                this.baseTexture = src;
                this.destinationTexture = dst;
            }
        );

        this._addEffect(
            (src, dst) => {
                const ssaoEffect = new HBAOPEffect("hbao", this);
                ssaoEffect.setup(src, this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D], this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_1], dst);
                return ssaoEffect;
            },
            (src, dst) => {
                this.inputColorTexture = src;
                this.destinationTexture = dst;
            }
        );

        this._addEffect(
            (src, dst) => {
                const tonemapEffect = new TonemapEffect("tonemap",this);
                tonemapEffect.setup(src, dst);
                return tonemapEffect;
            },
            (src, dst) => {
                this.sourceTexture = src;
                this.destinationTexture = dst;
            }
        );

        // this._addEffect(
        //     (src, dst) => {
        //         const smaaEffect = new SMAAEffect("smaa", this);
        //         smaaEffect.setup(src, dst);
        //         return smaaEffect;
        //     },
        //     (src, dst) => {
        //         this.sourceTexture = src;
        //         this.destinationTexture = dst;
        //     }
        // );

        // This should be replaced with a copyTextureToTexture command;
        this._addEffect(
            (src, dst) => {
                const outputEffect = new OutputEffect("output",this);
                outputEffect.setup(src); //EFFECT_PONG EFFECT_PING
                return outputEffect;
            },
            (src, dst) => {
                this.sourceTexture = src;
            }
        );
    }

    _addEffect(createCallback, setSrcDstCallback){
        let effect = createCallback(this.effectSrc, this.effectDst);
        effect.setSrcDstCallback = setSrcDstCallback.bind(effect);
        this.effects.push(effect);

        let tmpDst = this.effectDst;
        this.effectDst = this.effectSrc;
        this.effectSrc = tmpDst;
    }

    _removeEffect(effect){
        let found = false;
        let src;
        let dst;
        for(let i = 0; i < this.effects.length; i++){
            if(!found){
                if(this.effects[i] == effect){
                    found = true;
                    this.effects.pop(effect);
                    i--;
                }
                continue;
            }

            if(i & 2 == 0){
                src = this.deferredRenderTargets[WebEngine.EFFECT_PING];
                dst = this.deferredRenderTargets[WebEngine.EFFECT_PONG];
            }else{
                src = this.deferredRenderTargets[WebEngine.EFFECT_PONG];
                dst = this.deferredRenderTargets[WebEngine.EFFECT_PING];
            }
            this.effects[i].setSrcDstCallback(src, dst);
            
        }
        if(src){
            let tmpSrc = src;
            this.effectSrc = dst;
            this.effectDst = tmpSrc;
        }
    }
// 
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
        this.camera.updateAspectRatio(this._canvas.clientWidth, this._canvas.clientHeight);
    }

    get camera(){
        return this._camera;
    }

    _writeToBuffer(name, data, offset = 0){
        const length = data.length;
        const roundedLength = this._toMultipleOf4(length);
        if(length == roundedLength){
            this.GPUBuffers[name].write(data, offset);
        }else{
            const newBuffer = new data.constructor(roundedLength);
            if(data.constructor.name == "Array"){
                for(let i = 0; i < data.length;i++){
                    newBuffer[i] = data[i];
                }
            }else{
                newBuffer.set(data, 0);
            }
            this.GPUBuffers[name].write(newBuffer, offset);
        }
    }

    addNode(node){
        const index = this.nodes.indexOf(node);
        if(index != -1){return -1;}

        this.nodes.push(node);

        // Add mesh data to buffers if the node has it
        if(node.meshData && !this.getMeshDataLoaded(node.meshData)){

            // if(node.material instanceof StandardLineMaterial){
            //     this.addMeshData(node.getWireframeMeshData?.());
            // }else{
            this.addMeshData(node.meshData);
            // }
        }

        // allocate the room the node wants for uniforms
        node.uniformIndex = this._allocateDataBuffer(node.name, node.uniformLength);

        // this._writeNodeDataToBuffer(node);
        node.dirtyTransform?.();
        node.dirtyUniforms?.();
    }

    removeNode(node){
        this._deallocateDataBuffer(node.uniformIndex, node.uniformLength);
        const index = this.meshes.indexOf(node);
        if (index > -1) {
            this.nodes.splice(index, 1);
        }

        if(node.meshData){
            if(!this.nodes.some(m => m.meshData === node.meshData)){
                this.removeMeshData(node.meshData);
            }
        }
    }

    addMesh(mesh){
        if(this.addNode(mesh) == -1){ return -1; }
        this.meshes.push(mesh);

        if(mesh.material){
            this.addMaterial(mesh.material);
        }
        if(mesh.material?.isDeferred){
            this.deferredMeshes.push(mesh);
        }else{
            this.forwardMeshes.push(mesh);
        }

        this.sortMeshes();
    }

    removeMesh(mesh){
        const index = this.meshes.indexOf(mesh);
        if (index > -1) {
            this.meshes.splice(index, 1);
        }

        this.removeNode(mesh);
    }
    
    addMaterial(material){
        if(this.addNode(material) == -1){ return -1; }
        this.materials.push(material);
    }
    
    addLight(light){
        if(this.addNode(light) == -1){ return -1; }
        this.lights.push(light);

        light.targetView = this.deferredRenderTargets[WebEngine.EFFECT_PING].view;
        light.stencilView = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;
    }

    removeLight(light){
        const index = this.lights.indexOf(light);
        if (index > -1) {
            this.lights.splice(index, 1);
        }

        this.removeNode(light);
    }

    getMeshDataLoaded(meshData){
        return this.meshData.includes(meshData);
    }

    sortMeshes(){
        this.meshes.sort(this._meshSortFunction);
        this.forwardMeshes.sort(this._meshSortFunction);
        this.deferredMeshes.sort(this._meshSortFunction);
    }

    _meshSortFunction(a, b){
        return a.renderPriority - b.renderPriority + (a.meshData.id - b.meshData.id) * 0.0001; // Sort by renderPriority, then by meshData id
    }

    _toMultipleOf4(length){
        return (length + 3) & ~3; // Round up to the nearest multiple of 4
    }

    addMeshData(meshData){
        this.meshData.push(meshData);

        const positions = meshData._positions;
        const indices = meshData._indices;
        const normals = meshData._normals;
        const uvs = meshData._uvs;

        let positionsLength = this._toMultipleOf4(Math.max(128, positions.length));
        let normalLength = this._toMultipleOf4(normals ? Math.max(128, normals.length) : 0);
        let uvLength = this._toMultipleOf4(uvs ? Math.max(128, uvs.length) : 0);
        let indexLength = this._toMultipleOf4(Math.max(128, indices.length));
        
        positionsLength = this._toMultipleOf4(positions.length);//this._toMultipleOf4(positions.length);
        normalLength = positionsLength;
        indexLength = this._toMultipleOf4(indices.length);//this._toMultipleOf4(indices.length);
        uvLength = positionsLength/3*2;

        // new method does not support different sized vertex buffers!
        // positionsLength = Math.max(positionsLength, normalLength, uvLength);
        // normalLength = positionsLength;
        // uvLength = positionsLength/2;

        const positionIndex = this.GPUBuffers.positions.allocate(positionsLength, meshData.name);
        // const normalIndex = normals ? this.GPUBuffers.normals.allocate(normalLength, meshData.name) : null;
        // const uvIndex = uvs ? this.GPUBuffers.uvs.allocate(uvLength, meshData.name) : null;
        const normalIndex = this.GPUBuffers.normals.allocate(normalLength, meshData.name);
        const uvIndex = this.GPUBuffers.uvs.allocate(uvLength, meshData.name);
        // const normalIndex = positionIndex;
        // const uvIndex = positionIndex*2/3;
        const indexIndex = this.GPUBuffers.indices.allocate(indexLength, meshData.name);

        if(positionIndex == -1 || indexIndex == -1 || (normals && normalIndex == -1) || (uvs && uvIndex == -1)){
            throw new Error("Not enough space in buffer to allocate mesh data.");
        }

        console.log(`Adding mesh data: ${meshData.name}. Position index: ${positionIndex}, position Length: ${positionsLength}`);
        console.log(`Position index. count ${this.GPUBuffers.positions.packer.emptyBlocks.length}, start ${this.GPUBuffers.positions.packer.emptyBlocks[0].start}, start ${this.GPUBuffers.positions.packer.emptyBlocks[0].end}, length ${this.GPUBuffers.positions.packer.emptyBlocks[0].length}`);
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

    _writeNodeDataToBuffer(node){
        if(node.isDirtyUniforms()){
            this._writeToBuffer('uniforms', node.getUniformBuffer(), node.uniformIndex);
            node.cleanUniforms();
        }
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
        if(this.physicsEnabled){
            this._updatePhysics();
        }

        this.onBeforeRender.trigger();

        this._updateGlobalUniforms();
        // this._updateRenderTargetViews();

        // const colorTexture = this._context.getCurrentTexture();
        // renderPassDescriptor.colorAttachments[3].view = colorTexture.createView();

        const commandEncoder = this._device.createCommandEncoder({label:"mainEncoder"});


        this.debugInfo.meshCount = this.meshes.length;
        this.debugInfo.meshDraws = 0;

        this._renderMeshes(commandEncoder, this.deferredMeshes, this.deferredRenderDescriptor);
        this._renderMeshes(commandEncoder, this.forwardMeshes, this.forwardRenderDescriptor);
        // console.log(`Drew: ${drawn}/${this.meshes.length}`);


        this._renderLights(commandEncoder);

        this._renderEffects(commandEncoder);

        this._device.queue.submit([commandEncoder.finish()]);

        this.onAfterRender.trigger();

        // FPS calculation
        this._updatePerformanceStats();

        this._updateKeys();
        this._updateMouse();
    }

    _updateGlobalUniforms(){
        const globalUniformData = new Float32Array(16*4); // Assuming we need 16 floats for the viewProj matrix
        const viewProj = this._camera.getViewProjectionMatrix();
        globalUniformData.set(viewProj, 0);

        const worldInverse = this._camera.getInverseViewProjectionMatrix();
        globalUniformData.set(worldInverse, 16);

        const proj = this._camera.getProjectionMatrix();
        const invProj = glMatrix.mat4.create();
        glMatrix.mat4.invert(invProj, proj);
        // globalUniformData.set(invProj, 32); 
        globalUniformData.set(proj, 32); 

        const view = this._camera.getViewMatrix();
        // globalUniformData.set(invProj, 32); 
        globalUniformData.set(view, 48); 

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

    _renderMeshes(commandEncoder, meshes, renderPassDescriptor){
        // const renderPassDescriptor = this.deferredRenderDescriptor;
        const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);

        this._bindSceneData(passEncoder);

        this._currentEncoderDetails.meshData = null;
        this._currentEncoderDetails.material = null;
        this._currentEncoderDetails.pipeline = null;

        passEncoder.setVertexBuffer(0, this.GPUBuffers['positions'].buffer);
        passEncoder.setVertexBuffer(1, this.GPUBuffers['normals'].buffer);
        passEncoder.setVertexBuffer(2, this.GPUBuffers['uvs'].buffer);
        passEncoder.setIndexBuffer(this.GPUBuffers['indices'].buffer, 'uint16');

        for(const mesh of meshes){
            if(this._shouldCull(mesh)){
                continue;
            }
            this.debugInfo.meshDraws ++;
            this._renderMesh(mesh, passEncoder);
        }
        passEncoder.end();
    }

    _renderMesh(mesh, passEncoder){
        const material = mesh.material;
        if(!material){ return -1; }
        const pipeline = material.pipeline; //this.pipelines['testPipeline'];//this.getPipeline(mesh.material.pipelineLabel);
        
        // Don't set the pipeline if the last mesh used the same material
        if(this._currentEncoderDetails.pipeline != pipeline){
            passEncoder.setPipeline(pipeline);
            this._currentEncoderDetails.pipeline = pipeline;
        }

        // mesh.rotation = glMatrix.quat.fromEuler(glMatrix.quat.create(), performance.now() / 1000 * 22, performance.now() / 1000 * 30, 0);
        // mesh.scale = glMatrix.vec3.fromValues(0.2, 0.2, 0.2);
        // mesh.dirtyTransform();
        // if(material.isDirtyUniforms()) { this._writeNodeDataToBuffer(material); }
        this._writeNodeDataToBuffer(material);
        this._writeNodeDataToBuffer(mesh);

        // material.updateUniforms();
        // material._buildBindGroup();

        if(this._currentEncoderDetails.material != material){
            if(material.bindGroup){
                passEncoder.setBindGroup(1, material.bindGroup);
            }
            this._currentEncoderDetails.material = material;
        }

        passEncoder.drawIndexed(
            mesh.meshData.indexCount, // number of vert-indexes
            1, // # instances to draw
            mesh.meshData.indexes.indices,// * Uint16Array.BYTES_PER_ELEMENT, // index offset
            mesh.meshData.indexes.positions/3,//* 4 * Float32Array.BYTES_PER_ELEMENT, // vertex buffer offset
            mesh.uniformIndex/4 // Divide by 4 because it is indexed by blocks of vec4s
        ); 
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
            this._writeNodeDataToBuffer(light);
            // light.renderWithPass(passEncoder, this, this.globalBindGroup);
            light.render(commandEncoder, this);
            this.debugInfo.lightDraws ++;
        }
        // passEncoder.end();

        // Every light triggers a stencil -> fullscreen.  This has to be changed
        // before any binding/pipeline optimizations can happen
        this._currentEncoderDetails.pipeline = null;
        this._currentEncoderDetails.bindings = 'light_draw'
    }

    _renderEffects(commandEncoder){

        for(const effect of this.effects){
            // console.log('SCENE BIND GROUP', this.sceneBindGroup);
            effect.render(commandEncoder, this);
            // effect.onRender(this);
            
            // const passEncoder = commandEncoder.beginRenderPass(effect.renderDescriptor);
            // const pipeline = effect.pipeline;

            // passEncoder.setPipeline(pipeline);

            // passEncoder.setBindGroup(0, effect.bindGroup);


            // passEncoder.draw(3);

            // passEncoder.end();

        }
        // Every effect will have it's own binds a pipelines, its not worth
        // trying to optimize those calls
        this._currentEncoderDetails.pipeline = null;
        this._currentEncoderDetails.bindings = 'light_draw'
    }

    _updatePhysics(){
        const dt = this.getDeltaTime();
        if(dt > 300){ // Lag spikes / load it time can cause HUGE problems, just freeze physics during those
            console.warn("Physics frozen for "+dt+"ms lag spike")
            return 
        }  
        this._physics.step(dt*0.001);
    }

    _updatePerformanceStats(){
        const now = performance.now();
        const deltaTime = now - this._lastDrawTime;
        this._lastDrawTime = now;
        this._deltaTime = deltaTime;

        this._frameTimes.push(deltaTime);
        if (this._frameTimes.length > 5) {
            this._frameTimes.shift(); // Keep only the last 5 frame times
        }

        // Calculate the average frame time
        const avgFrameTime = this._frameTimes.reduce((sum, time) => sum + time, 0) / this._frameTimes.length;
        this._fps = 1000 / avgFrameTime;
    }

    getFPS(){
        return this._fps;
    }

}