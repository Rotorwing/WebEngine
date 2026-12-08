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

    bindTextureView(binding, texture){
        this._bindGroupResources.addTextureView(binding, texture);
    }
    bindTextureSampler(binding, texture){
        this._bindGroupResources.addTextureSampler(binding, texture);
    }
    bindUniform(binding, buffer){
        this._bindGroupResources.addUniform(binding, buffer);
    }

    updateTextureView(binding, texture){
        this._bindGroupResources.updateTextureView(binding, texture);
    }
    updateTextureSampler(binding, texture){
        this._bindGroupResources.updateTextureSampler(binding, texture);
    }
    updateUniform(binding, texture){
        this._bindGroupResources.updateUniform(binding, texture);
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
        console.log(this._bindGroupResources.getEntries());
        this._bindGroup = this._engine.device.createBindGroup({
            label: `${this._name} Bind Group`,
            layout: this._shader.localBindGroupLayout,
            entries: this._bindGroupResources.getEntries()
        });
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
        passEncoder.setBindGroup(0, this._bindGroup);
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
