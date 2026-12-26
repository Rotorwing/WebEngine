class HBAOPDepthEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultHBAOPDepthEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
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

        this.depthTexture = depthTexture;
        this.outputTexture = outputTexture;

        this.params = new Float32Array(2);
        this.paramsUniform = new Uniform('HBAO-Depth', device, this.params);


        this.addTextureViewBinding(0);
        this.addUniformBinding(1, this.paramsUniform);

        this._build();
    }

    _build(){

        this.setTextureView(0, this.depthTexture.depthView);
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this.updateParams();

        this._buildBindGroup();
    }

    updateParams(){
        this.params[0] = this._engine.camera.near;
        this.params[1] = this._engine.camera.far;
        this.paramsUniform.writeBuffer(this._engine.device);
    }

    // setBindGroups(passEncoder){
    //     passEncoder.setBindGroup(0, this._bindGroup);
    // }

    
    // onRender(engine){
    //     super.onRender(engine);

    // }

    // onResize(engine){
    //     this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
    //     this._build();
    // }
}