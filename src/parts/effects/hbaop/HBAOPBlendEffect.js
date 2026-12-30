class HBAOPBlendEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultHBAOPBlendEffectShader']);

        this.renderDescriptor = {
            label: 'HBAPBlendEffectRenderDescriptor',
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
            //     depthReadOnly: true,
            //     stencilReadOnly: true,
            // },
        };

        this.inputTexture;
        this.outputTexture;
        this.aoTexture;
    }

    setup(inputTexture, aoTexture, outputTexture){
        const device = this._engine.device;

        this.inputTexture = inputTexture;
        this.outputTexture = outputTexture;
        this.aoTexture = aoTexture;

        // this.paramsUniform = new Uniform('HBAO-Blur', device, this.params);
        // this.updateParams();
        // const linearSampler = device.createSampler({
        //     magFilter: 'linear',
        //     minFilter: 'linear',
        //     mipmapFilter: 'linear',
        // });

        this.addTextureViewBinding(0);
        this.addTextureViewBinding(1);
        // this.bindTextureSampler(1, linearSampler);

        this._build();
    }

    _build(){

        this.setTextureView(0, this.inputTexture.view);
        this.setTextureView(1, this.aoTexture.view);

        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;

        this._buildBindGroup();
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    onRender(engine){
        super.onRender(engine);
    }

    onResize(engine){
        this._build();
    }
}