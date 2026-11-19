class LightBase extends Mesh {
    constructor(name, engine, lightData){
        super(name, engine, null, null);
        this._engine = engine;
        this.lightData = lightData;
        this.lightData.intensity = this.lightData.intensity ?? 1.0;
        this.lightData.color = this.lightData.color ?? [1.0, 1.0, 1.0];

        // this.uniformLength = 16 + (3+1) + (1+3); // matrix + ( color + intensity) + (range + padding)


        this.effect = null;

        this._volumeMeshData = null;
        this._volumeBindGroup = null;
        this._volumeShader = ShaderStore.getShader("volumeMaskShader");
        this.volumeRenderDescriptor = {
            colorAttachments: [],
            depthStencilAttachment: {
                view: undefined,
                // depthClearValue: 1,
                // depthLoadOp: 'load',
                // depthStoreOp: 'store',
                depthReadOnly: true,

                stencilClearValue: 0,
                stencilLoadOp: "clear",
                stencilStoreOp: "store",
            },
        };
    }

    _buildVolumeBindGroup(){
        /*
        const device = this._engine.device;
        this._volumeBindGroup = device.createBindGroup({
            layout: WebEngine.globalBindGroupLayout, // 'auto' ,//this._volumeShader.localBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: {
                        buffer: this.uniformBuffer
                    }
                }
            ]
        });
        */
    }

    getUniformBuffer(){
        const wMatrix = this.getWorldMatrix();
        return [
            // this.position[0], this.position[1], this.position[2], 1.0,
            ...wMatrix,
            this.lightData.color[0], this.lightData.color[1], this.lightData.color[2], this.lightData.intensity,
            this.lightData.range*0.95, 0.0, 0.0, 0.0
        ];
    }

    setup(){
        const deferred0 = this._engine.deferredRenderTargets[WebEngine.DEFERRED_TARGET_0];
        const deferred1 = this._engine.deferredRenderTargets[WebEngine.DEFERRED_TARGET_1];
        const deferred2 = this._engine.deferredRenderTargets[WebEngine.DEFERRED_TARGET_2];
        const deferredDepth = this._engine.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D];
        this.effect.setup(deferred0, deferred1, deferred2, deferredDepth);
        // this._buildVolumeBindGroup();
    }

    set targetView(view){
        this.effect.targetView = view;
    }

    set stencilView(view){
        this.volumeRenderDescriptor.depthStencilAttachment.view = view;
        this.effect.stencilView = view;
    }

    _renderVolume(commandEncoder, engine, globalBindGroup){
        const GPUBuffers = engine.GPUBuffers;
        const passEncoder = commandEncoder.beginRenderPass(this.volumeRenderDescriptor);
        passEncoder.setPipeline(this._volumeShader.pipeline);
        passEncoder.setBindGroup(0, globalBindGroup);

        passEncoder.setVertexBuffer(0, GPUBuffers['positions'].buffer, this._volumeMeshData.indexes.positions * Float32Array.BYTES_PER_ELEMENT);
        passEncoder.setIndexBuffer(GPUBuffers['indices'].buffer, 'uint16', this._volumeMeshData.indexes.indices * Uint16Array.BYTES_PER_ELEMENT);


        passEncoder.drawIndexed(this._volumeMeshData.indexCount, 1, 0, 0, this.uniformIndex/4);
        passEncoder.end();

    }

    render(commandEncoder, engine, globalBindGroup){
        if(this._volumeMeshData){
            this._renderVolume(commandEncoder, engine, globalBindGroup);
        }

        this.effect.render(commandEncoder, engine, globalBindGroup, this.uniformIndex/4);
    }

    renderWithPass(passEncoder, engine, globalBindGroup){
        this.effect.renderWithPass(passEncoder, engine, globalBindGroup, this.uniformIndex/4);
    }

    onResize(engine){
        this.effect.onResize(engine);
    }
}