class HBAOPDepthEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['hbaopDepthEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'load',
                storeOp: 'store',
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthReadOnly: true,
            //     stencilReadOnly: true,
            // },
        };

        this.depthTexture;
        this.outputTexture;

        this.params;
        this.paramsUniform;

    }

    setup(depthTexture, outputTexture){
        const device = this._engine.device;


        this.params = new Float32Array(2);
        this.updateParams();
        this.paramsUniform = new Uniform('HBAO-Depth', device, this.params);

        this.depthTexture = depthTexture;
        this.outputTexture = outputTexture;

        this.bindTextureView(0, deferredDepth.depthView);
        device.queue.writeBuffer(this.paramsUniform, 0, new Float32Array());
        this.bindUniform(1, this.paramsUniform);

        this._build();
    }

    updateParams(){
        this.params[0] = this._engine.camera.near;
        this.params[1] = this._engine.camera.far
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    onRender(engine){
        super.onRender(engine);

        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
    }

    onResize(engine){
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._build();
    }
}