class HBAOPInterleaveEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultHBAOPInterleaveEffectShader']);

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
        // this.updateParams();

        this.addTextureViewBinding(0);
        this.addUniformBinding(1, this.paramsUniform.buffer);

        this._build();
    }

    _build(){

        this.setTextureView(0, this.aoTextureArray.view);
        // this.setUniform(1, this.paramsUniform.buffer);

        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this.updateParams();
        this._buildBindGroup();
    }


    updateParams(){
        this.params[0] = this.outputTexture.width;
        this.params[1] = this.outputTexture.height;
        this.paramsUniform?.writeBuffer(this._engine.device);
    }


    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    // onRender(engine){
    //     super.onRender(engine);
    // }

    // onResize(engine){
    //     this._build();
    // }
}