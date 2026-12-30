class Effect {
    /*
    static meshDataArrays = {
        positions: new Float32Array([
            0.0, 0.0, 0.0,
            2.0, 0.0, 0.0,
            0.0, 2.0, 0.0,
        ]),
        texCoords: new Float32Array([
            0.0, 0.0,
            2.0, 0.0,
            0.0, 2.0,
        ]),
        indices: new Uint32Array([
            0, 1, 2,
        ])
    }

    static meshDataBuffers = {
        positions: null,
        texCoords: null,
        indices: null
    }

    static buildBuffers(engine){
        if(!Effect.meshDataBuffers.positions){
            const device = engine.device;
            Effect.meshDataBuffers.positions = device.createBuffer({
                size: Effect.meshDataArrays.positions.byteLength,
                usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
                mappedAtCreation: true
            });
            new Float32Array(Effect.meshDataBuffers.positions.getMappedRange()).set(Effect.meshDataArrays.positions);
            Effect.meshDataBuffers.positions.unmap();

            Effect.meshDataBuffers.texCoords = device.createBuffer({
                size: Effect.meshDataArrays.texCoords.byteLength,
                usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
                mappedAtCreation: true
            });
            new Float32Array(Effect.meshDataBuffers.texCoords.getMappedRange()).set(Effect.meshDataArrays.texCoords);
            Effect.meshDataBuffers.texCoords.unmap();

            Effect.meshDataBuffers.indices = device.createBuffer({
                size: Effect.meshDataArrays.indices.byteLength,
                usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
                mappedAtCreation: true
            });
            new Uint32Array(Effect.meshDataBuffers.indices.getMappedRange()).set(Effect.meshDataArrays.indices);
            Effect.meshDataBuffers.indices.unmap();
        }
    }*/

    constructor(name, engine, shader) {
        this._engine = engine;
        this._shader = shader;
        this._name = name;

        this._bindGroup = null;
        this._bindGroupResources = new BindGroupResources();

        this.renderDescriptor = {
            label: this.name+'EffectRenderDescriptor',
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
                depthReadOnly: true,
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthClearValue: 1,
            //     depthLoadOp: 'clear',
            //     depthStoreOp: 'store',
            // },
        };
    }

    addTextureViewBinding(binding, view){
        this._bindGroupResources.addTextureView(binding, view);
    }
    addTextureSamplerBinding(binding, sampler){
        this._bindGroupResources.addTextureSampler(binding, sampler);
    }
    addUniformBinding(binding, uniform){
        this._bindGroupResources.addUniform(binding, uniform);
    }

    setTextureView(binding, texture){
        this._bindGroupResources.setTextureView(binding, texture);
    }
    setTextureSampler(binding, texture){
        this._bindGroupResources.setTextureSampler(binding, texture);
    }
    setUniform(binding, texture){
        this._bindGroupResources.setUniform(binding, texture);
    }

    update(){
        this._build();
    }
    setup(){ // Override this method in subclasses to set up uniforms and textures
        this._build();
    }
    _build(){
        this._buildBindGroup();
    }
    _buildBindGroup(){
        // console.log(this._bindGroupResources.getEntries());
        const entries = this._bindGroupResources.getEntries();
        for(let entry of entries){
            if(!entry?.resource){
                console.error("Entry missing resource for bind group:", entry, "Resource is:", entry?.resource)
            }
        }
        if(this._shader.localBindGroupLayout){
            this._bindGroup = this._engine.device.createBindGroup({
                label: `${this._name} Bind Group`,
                layout: this._shader.localBindGroupLayout,
                entries: entries
            });
        }else{
            console.warn(`${this._name}:Shader ${this._shader.name} does not have a local bind group layout. Bind group not created.`);
        }
    }

    render(commandEncoder, engine, vertexIndex=0, alterPass=null){
        this.onRender(engine);
        // if(this.name.includes("output") && !this.asbs){ console.log("descriptor", this.renderDescriptor); this.asbs = 1; }
        const passEncoder = commandEncoder.beginRenderPass(this.renderDescriptor);
        // passEncoder.setStencilReference(1);
        this.computeWithPass(passEncoder, engine, vertexIndex, alterPass, false);

        passEncoder.end();
    }

    setBindGroups(passEncoder){
        // This gets overridden to set whatever binding are needed for this effect!
        if(this._bindGroup){
            passEncoder.setBindGroup(0, this._bindGroup);
        }
    }

    computeWithPass(passEncoder, engine, vertexIndex=0, alterPass=null, callOnRender=true){
        if(callOnRender){
            this.onRender(engine);
        }

        passEncoder.setPipeline(this._shader.pipeline);
        // if(globalBindGroup){
        //     passEncoder.setBindGroup(0, globalBindGroup);
        //     passEncoder.setBindGroup(1, this._bindGroup);
        // }else{
        //     passEncoder.setBindGroup(0, this._bindGroup);
        // }

        this.setBindGroups(passEncoder); 

        if(alterPass){
            alterPass(passEncoder);
        }
        if(vertexIndex > 0){
            passEncoder.draw(3, 1, 0, vertexIndex);
        }else{
            passEncoder.draw(3);
        }
    }

    onRender(engine){
        
    }

    onResize(engine){
        this._build();
    }

    get bindGroup(){
        return this._bindGroup;
    }

    get shader(){
        return this._shader;
    }

    get name(){
        return this._name;
    }

}
