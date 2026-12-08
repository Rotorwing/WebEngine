class HBAOPBlendEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['HBAOPBlendEffectShader']);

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

        this.bindTextureView(0, inputTexture.view);
        this.bindTextureView(1, aoTexture.view);
        // this.bindTextureSampler(1, linearSampler);

        this._build();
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