class Effect extends Material {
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
        super(name, engine, shader);
        // this._name = name;
        // this._engine = engine;
        // this._shader = shader;

        this.inputTextures = {};
        this.outputTextures = {};

        this._bindGroup = null;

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

    _addInputTexture(name, binding, texture=null, sampler=null, viewKey=null){
        this.inputTextures[name] = this.addTexture(name, binding, texture, sampler, viewKey);
    }

    _addOutputTexture(name, binding, texture=null, sampler=null, viewKey=null){
        this.outputTextures[name] = texture;
        // this.outputTextures[name] = this.addTexture(name, binding, texture, sampler, viewKey);
    }

    setInputTexture(name, texture){
        this.setTexture(name, texture);
    }

    setOutputTexture(name, texture){
        // this.setTexture(name, texture);
        this.outputTextures[name] = texture;
    }

    render(commandEncoder, engine, globalBindGroup=null, vertexIndex=0, alterPass=null){
        this.onRender(engine);
        // if(this.name.includes("output") && !this.asbs){ console.log("descriptor", this.renderDescriptor); this.asbs = 1; }
        const passEncoder = commandEncoder.beginRenderPass(this.renderDescriptor);
        // passEncoder.setStencilReference(1);
        this.renderWithPass(passEncoder, engine, globalBindGroup, vertexIndex, alterPass, false);

        passEncoder.end();
    }

    renderWithPass(passEncoder, engine, globalBindGroup=null, vertexIndex=0, alterPass=null, callOnRender=true){
        if(callOnRender){
            this.onRender(engine);
        }

        passEncoder.setPipeline(this._shader.pipeline);
        if(globalBindGroup){
            passEncoder.setBindGroup(0, globalBindGroup);
            passEncoder.setBindGroup(1, this._bindGroup);
        }else{
            passEncoder.setBindGroup(0, this._bindGroup);
        }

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

    // _buildBindGroup(){
    //     if(this._shader.localBindGroupLayout){
    //         this._bindGroup = this._engine.device.createBindGroup({
    //             layout: this._shader.localBindGroupLayout,
    //             entries: this._getBindGroupEntries()
    //         });
    //     }
    // }
}
