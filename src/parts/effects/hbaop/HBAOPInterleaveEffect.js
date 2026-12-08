class HBAOPInterleaveEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['HBAOPInterleaveEffectShader']);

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

        this.aoTextureArray;
        this.outputTexture;

        this.params = new Float32Array(2);
        this.paramsUniform;
    }

    setup(aoTextureArray, outputTexture){
        const device = this._engine.device;

        this.aoTextureArray = aoTextureArray;
        this.outputTexture = outputTexture;

        this.paramsUniform = new Uniform('HBAO-Depth', device, this.params);
        this.updateParams();

        this.bindTextureView(0, aoTextureArray.view);
        this.bindUniform(1, this.paramsUniform.buffer);

        this._build();
    }


    updateParams(){
        this.params[0] = this.outputTexture.width;
        this.params[1] = this.outputTexture.height;
        this.paramsUniform?.writeBuffer(this._engine.device);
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